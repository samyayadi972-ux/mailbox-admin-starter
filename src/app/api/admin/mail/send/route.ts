import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/admin-auth";
import { sql } from "@/lib/db";
import { ensureMailSchema, type MailDirection } from "@/lib/mail-db";
import { getResend, RESEND_FROM } from "@/lib/resend";
import {
  buildPreview,
  htmlToText,
  normalizeSubject,
  textToHtml,
  uniqueAddresses,
} from "@/lib/mail-helpers";
import {
  findThreadIdByMessageId,
  findThreadIdByReferences,
  getDefaultSignature,
  refreshThreadAfterInsert,
} from "@/lib/mail-queries";
import { recordSend } from "@/lib/mail-contacts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Body = {
  to: string[];
  cc?: string[];
  bcc?: string[];
  subject: string;
  html?: string;
  text?: string;
  threadId?: string;
  replyToMessageId?: string;
  replyToReferences?: string[];
  attachmentIds?: string[];
  draftId?: string;
  /** Délai d'envoi pour permettre l'annulation. Default 0 = envoi immédiat. */
  delaySeconds?: number;
};

export async function POST(req: Request) {
  if (!(await isAdmin())) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  await ensureMailSchema();

  const body = (await req.json().catch(() => null)) as Body | null;
  if (!body) return NextResponse.json({ error: "bad_json" }, { status: 400 });

  const to = (body.to ?? []).map((s) => s.trim().toLowerCase()).filter(Boolean);
  if (to.length === 0) return NextResponse.json({ error: "to_required" }, { status: 400 });

  const subject = (body.subject ?? "").trim() || "(sans objet)";
  const cc = (body.cc ?? []).map((s) => s.trim().toLowerCase()).filter(Boolean);
  const bcc = (body.bcc ?? []).map((s) => s.trim().toLowerCase()).filter(Boolean);

  const signatureHtml = await getDefaultSignature();
  let html = body.html?.trim() || (body.text ? textToHtml(body.text) : "");
  if (html && !html.includes(signatureHtml)) {
    html += `\n<br/><br/>${signatureHtml}`;
  }
  const text = body.text?.trim() || htmlToText(html);

  const resend = getResend();
  if (!resend) return NextResponse.json({ error: "resend_not_configured" }, { status: 500 });

  // Reply threading headers
  const headers: Record<string, string> = {};
  if (body.replyToMessageId) {
    headers["In-Reply-To"] = body.replyToMessageId;
    const refs = [...(body.replyToReferences ?? []), body.replyToMessageId].filter(Boolean);
    if (refs.length > 0) headers["References"] = refs.join(" ");
  }

  // Récupère les attachements en DB
  let attachmentsToSend: { filename: string; path: string }[] = [];
  if (body.attachmentIds?.length) {
    const rows = (await sql`
      SELECT id::text AS id, filename, blob_url
      FROM mail_attachments
      WHERE id = ANY(${body.attachmentIds})
    `) as { id: string; filename: string; blob_url: string }[];
    attachmentsToSend = rows.map((r) => ({ filename: r.filename, path: r.blob_url }));
  }

  // Envoi via Resend (avec délai optionnel pour permettre annulation)
  const delay = Math.max(0, Math.min(body.delaySeconds ?? 0, 60));
  const scheduledAt = delay > 0 ? new Date(Date.now() + delay * 1000).toISOString() : undefined;

  const sent = await resend.emails.send({
    from: RESEND_FROM,
    to,
    cc: cc.length ? cc : undefined,
    bcc: bcc.length ? bcc : undefined,
    subject,
    html,
    text,
    headers: Object.keys(headers).length ? headers : undefined,
    attachments: attachmentsToSend.length ? attachmentsToSend : undefined,
    scheduledAt,
  });

  if (sent.error) {
    return NextResponse.json({ error: "resend_failed", detail: sent.error }, { status: 502 });
  }
  const resendId = sent.data?.id ?? null;
  const sentMessageId = `<${resendId}@send.${MAILBOX_CONFIG.ownAddress.split("@")[1]}>`;

  // Détermine le thread (reply / nouveau)
  let threadId = body.threadId ?? null;
  if (!threadId && body.replyToMessageId) {
    threadId = await findThreadIdByMessageId(body.replyToMessageId);
  }
  if (!threadId && body.replyToReferences?.length) {
    threadId = await findThreadIdByReferences(body.replyToReferences);
  }
  if (!threadId) {
    const normalized = normalizeSubject(subject);
    const participants = uniqueAddresses(to, cc, bcc);
    const newThread = (await sql`
      INSERT INTO mail_threads (
        subject, participants, last_message_at, last_message_preview,
        last_direction, last_from_addr, last_from_name, message_count, unread_count
      )
      VALUES (
        ${normalized}, ${participants}, now(),
        ${buildPreview(text, html)}, 'out', ${RESEND_FROM_ADDR}, RESEND_FROM_NAME, 0, 0
      )
      RETURNING id::text AS id
    `) as { id: string }[];
    threadId = newThread[0].id;
  } else {
    // Update participants on existing thread
    const existing = (await sql`
      SELECT participants FROM mail_threads WHERE id = ${threadId}
    `) as { participants: string[] }[];
    const merged = uniqueAddresses(existing[0]?.participants ?? [], to, cc, bcc);
    await sql`
      UPDATE mail_threads
      SET participants = ${merged},
          is_archived = false,
          is_trashed = false,
          trashed_at = NULL
      WHERE id = ${threadId}
    `;
  }

  // Insert message direction='out'
  const inserted = (await sql`
    INSERT INTO mail_messages (
      thread_id, message_id, in_reply_to, refs, direction,
      from_addr, from_name, to_addrs, cc_addrs, bcc_addrs,
      subject, body_html, body_text, raw_size_bytes, resend_id, received_at
    )
    VALUES (
      ${threadId}, ${sentMessageId}, ${body.replyToMessageId ?? null},
      ${body.replyToReferences ?? []}, 'out',
      ${RESEND_FROM_ADDR}, RESEND_FROM_NAME, ${to}, ${cc}, ${bcc},
      ${subject}, ${html}, ${text}, ${Buffer.byteLength(html + text, "utf8")},
      ${resendId}, now()
    )
    RETURNING id::text AS id
  `) as { id: string }[];
  const newMessageId = inserted[0].id;

  // Migrate attachements DB rows vers le nouveau message
  if (body.attachmentIds?.length) {
    await sql`
      UPDATE mail_attachments
      SET message_id = ${newMessageId}
      WHERE id = ANY(${body.attachmentIds})
    `;
  }

  // Supprime le draft si on l'envoie
  if (body.draftId) {
    await sql`DELETE FROM mail_messages WHERE id = ${body.draftId} AND direction = 'draft'`;
  }

  await refreshThreadAfterInsert(threadId);

  // Mémorise les destinataires comme contacts (best-effort, ne fait pas planter l'envoi)
  try {
    await recordSend([...to, ...cc, ...bcc].map((e) => ({ email: e })));
  } catch (err) {
    console.warn("[mail/send] recordSend failed", err);
  }

  return NextResponse.json({
    ok: true,
    threadId,
    messageId: newMessageId,
    resendId,
    scheduledAt: scheduledAt ?? null,
    cancelable: Boolean(scheduledAt),
  });
}

import { MAILBOX_CONFIG } from "@/lib/mailbox-config";
const RESEND_FROM_ADDR = MAILBOX_CONFIG.ownAddress;
const RESEND_FROM_NAME = MAILBOX_CONFIG.brandName;

// Reusing draft helper for save without sending — handled in /drafts route.
export type _SendBody = Body & { _direction?: MailDirection };
