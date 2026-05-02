import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/admin-auth";
import { sql } from "@/lib/db";
import { ensureMailSchema } from "@/lib/mail-db";
import { buildPreview, htmlToText, normalizeSubject } from "@/lib/mail-helpers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { MAILBOX_CONFIG } from "@/lib/mailbox-config";
const FROM_ADDR = MAILBOX_CONFIG.ownAddress;
const FROM_NAME = MAILBOX_CONFIG.brandName;

type Body = {
  id?: string;
  to?: string[];
  cc?: string[];
  bcc?: string[];
  subject?: string;
  html?: string;
  text?: string;
  threadId?: string;
  replyToMessageId?: string;
  replyToReferences?: string[];
};

export async function POST(req: Request) {
  if (!(await isAdmin())) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  await ensureMailSchema();

  const body = (await req.json().catch(() => ({}))) as Body;
  const subject = (body.subject ?? "").trim() || "(brouillon)";
  const html = body.html ?? null;
  const text = body.text ?? (html ? htmlToText(html) : null);
  const to = (body.to ?? []).map((s) => s.trim().toLowerCase()).filter(Boolean);
  const cc = (body.cc ?? []).map((s) => s.trim().toLowerCase()).filter(Boolean);
  const bcc = (body.bcc ?? []).map((s) => s.trim().toLowerCase()).filter(Boolean);

  // S'il y a un threadId existant on garde, sinon on n'en crée pas (drafts orphelins acceptés)
  let threadId = body.threadId ?? null;

  if (body.id) {
    // Update existant
    const rows = (await sql`
      UPDATE mail_messages
      SET subject = ${subject},
          to_addrs = ${to},
          cc_addrs = ${cc},
          bcc_addrs = ${bcc},
          body_html = ${html},
          body_text = ${text},
          in_reply_to = ${body.replyToMessageId ?? null},
          refs = ${body.replyToReferences ?? []},
          received_at = now()
      WHERE id = ${body.id} AND direction = 'draft'
      RETURNING id::text AS id, thread_id::text AS thread_id
    `) as { id: string; thread_id: string | null }[];
    if (rows.length === 0) {
      return NextResponse.json({ error: "draft_not_found" }, { status: 404 });
    }
    return NextResponse.json({ ok: true, id: rows[0].id, threadId: rows[0].thread_id });
  }

  // Création — si pas de thread, on crée un thread "draft only" pour pouvoir l'attacher
  if (!threadId) {
    const created = (await sql`
      INSERT INTO mail_threads (
        subject, participants, last_message_at, last_message_preview,
        last_direction, last_from_addr, last_from_name, message_count, unread_count
      )
      VALUES (
        ${normalizeSubject(subject)}, ${to.concat(cc, bcc)}, now(),
        ${buildPreview(text, html)}, 'draft', ${FROM_ADDR}, FROM_NAME, 0, 0
      )
      RETURNING id::text AS id
    `) as { id: string }[];
    threadId = created[0].id;
  }

  const inserted = (await sql`
    INSERT INTO mail_messages (
      thread_id, direction, from_addr, from_name, to_addrs, cc_addrs, bcc_addrs,
      subject, body_html, body_text, in_reply_to, refs
    )
    VALUES (
      ${threadId}, 'draft', ${FROM_ADDR}, FROM_NAME,
      ${to}, ${cc}, ${bcc}, ${subject}, ${html}, ${text},
      ${body.replyToMessageId ?? null}, ${body.replyToReferences ?? []}
    )
    RETURNING id::text AS id
  `) as { id: string }[];

  return NextResponse.json({ ok: true, id: inserted[0].id, threadId });
}
