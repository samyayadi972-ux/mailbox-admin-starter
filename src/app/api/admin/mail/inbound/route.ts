import { NextResponse } from "next/server";
import { Webhook } from "svix";
import { sql } from "@/lib/db";
import { ensureMailSchema } from "@/lib/mail-db";
import {
  buildPreview,
  normalizeSubject,
  uniqueAddresses,
} from "@/lib/mail-helpers";
import {
  findThreadIdByMessageId,
  findThreadIdByReferences,
  refreshThreadAfterInsert,
} from "@/lib/mail-queries";
import { uploadAttachmentToBlob } from "@/lib/mail-attachments";
import { recordReceive } from "@/lib/mail-contacts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

type ResendAddress = string | { email: string; name?: string | null };

type ResendInboundEvent = {
  type: "email.received" | string;
  data: {
    id: string;
    email_id?: string;
    object?: string;
    from?: ResendAddress;
    to?: ResendAddress[];
    cc?: ResendAddress[];
    bcc?: ResendAddress[];
    subject?: string;
    raw?: string;
    html?: string;
    text?: string;
    headers?: Array<[string, string]> | Record<string, string>;
    message_id?: string;
    in_reply_to?: string;
    references?: string[];
    attachments?: { filename: string; content_type?: string; content?: string; url?: string; size?: number; content_id?: string }[];
    created_at?: string;
  };
};

function parseAddr(input: ResendAddress | undefined | null): { addr: string; name: string | null } | null {
  if (!input) return null;
  if (typeof input === "object" && input.email) {
    return { addr: input.email.toLowerCase(), name: input.name?.trim() || null };
  }
  if (typeof input !== "string") return null;
  const s = input.trim();
  // Format "Name <email@host>" : on extrait l'email entre <...>
  const angleMatch = s.match(/<\s*([^\s<>@]+@[^\s<>]+)\s*>/);
  if (angleMatch) {
    const addr = angleMatch[1].toLowerCase();
    let name = s.slice(0, s.indexOf("<")).trim();
    name = name.replace(/^"(.*)"$/, "$1").trim();
    return { addr, name: name || null };
  }
  // Format "email@host" tout simple
  const emailMatch = s.match(/[^\s<>@]+@[^\s<>@]+\.[^\s<>@]+/);
  if (emailMatch) {
    return { addr: emailMatch[0].toLowerCase(), name: null };
  }
  return null;
}

function parseAddrList(input: ResendAddress[] | undefined | null): { addr: string; name: string | null }[] {
  if (!input || !Array.isArray(input)) return [];
  return input.map(parseAddr).filter(Boolean) as { addr: string; name: string | null }[];
}

function extractHeaderValue(
  headers: Array<[string, string]> | Record<string, string> | undefined,
  key: string,
): string | null {
  if (!headers) return null;
  const lkey = key.toLowerCase();
  if (Array.isArray(headers)) {
    for (const [k, v] of headers) {
      if (k?.toLowerCase() === lkey) return v;
    }
    return null;
  }
  for (const [k, v] of Object.entries(headers)) {
    if (k.toLowerCase() === lkey) return String(v);
  }
  return null;
}

export async function POST(req: Request) {
  try {
    return await handleInbound(req);
  } catch (err) {
    console.error("[mail/inbound] FATAL", err);
    return NextResponse.json(
      { error: "internal", message: (err as Error).message, stack: (err as Error).stack?.split("\n").slice(0, 5) },
      { status: 500 },
    );
  }
}

async function handleInbound(req: Request) {
  const secret = process.env.RESEND_WEBHOOK_SECRET;
  if (!secret) {
    console.error("[mail/inbound] no RESEND_WEBHOOK_SECRET");
    return NextResponse.json({ error: "webhook_not_configured" }, { status: 500 });
  }

  const payload = await req.text();
  const headers = {
    "svix-id": req.headers.get("svix-id") ?? "",
    "svix-timestamp": req.headers.get("svix-timestamp") ?? "",
    "svix-signature": req.headers.get("svix-signature") ?? "",
  };

  let event: ResendInboundEvent;
  try {
    const wh = new Webhook(secret);
    event = wh.verify(payload, headers) as ResendInboundEvent;
  } catch (err) {
    console.warn("[mail/inbound] invalid signature", (err as Error).message);
    return NextResponse.json({ error: "invalid_signature" }, { status: 401 });
  }

  if (event.type !== "email.received") {
    return NextResponse.json({ ok: true, ignored: event.type });
  }

  await ensureMailSchema();
  const data = event.data;

  // Lazy-import mailparser uniquement si on a un raw MIME — évite de charger
  // la lib lourde au cold start si Resend nous envoie déjà des champs structurés.
  type ParsedAtt = { filename: string; mime: string | null; size: number; cid: string | null; buffer: Buffer };
  type Parsed = {
    messageId: string | null;
    inReplyTo: string | null;
    references: string[];
    from: { addr: string; name: string | null };
    to: { addr: string }[];
    cc: { addr: string }[];
    bcc: { addr: string }[];
    subject: string;
    bodyHtml: string | null;
    bodyText: string | null;
    rawSizeBytes: number;
    attachments: ParsedAtt[];
  } | null;
  let parsed: Parsed = null;
  if (data.raw) {
    try {
      const mod = await import("@/lib/mail-mime");
      const p = await mod.parseInbound(data.raw);
      parsed = {
        messageId: p.messageId,
        inReplyTo: p.inReplyTo,
        references: p.references,
        from: p.from,
        to: p.to,
        cc: p.cc,
        bcc: p.bcc,
        subject: p.subject,
        bodyHtml: p.bodyHtml,
        bodyText: p.bodyText,
        rawSizeBytes: p.rawSizeBytes,
        attachments: p.attachments.map((a) => ({
          filename: a.filename,
          mime: a.contentType,
          size: a.size,
          cid: a.contentId,
          buffer: a.content,
        })),
      };
    } catch (err) {
      console.warn("[mail/inbound] mailparser failed, falling back to structured fields", (err as Error).message);
    }
  }

  // Fallback aux headers si absents des champs structurés
  const headerMessageId = extractHeaderValue(data.headers, "Message-ID") ?? extractHeaderValue(data.headers, "Message-Id");
  const headerInReplyTo = extractHeaderValue(data.headers, "In-Reply-To");
  const headerReferences = extractHeaderValue(data.headers, "References");
  const refsFromHeader = headerReferences ? headerReferences.split(/\s+/).filter(Boolean) : [];

  const fromParsed = parseAddr(data.from);
  const toParsed = parseAddrList(data.to);
  const ccParsed = parseAddrList(data.cc);
  const bccParsed = parseAddrList(data.bcc);

  const messageId = parsed?.messageId ?? data.message_id ?? headerMessageId ?? `<${data.id}@inbound.resend>`;
  const inReplyTo = parsed?.inReplyTo ?? data.in_reply_to ?? headerInReplyTo ?? null;
  const references = parsed?.references ?? data.references ?? refsFromHeader;
  const fromAddr = (parsed?.from.addr ?? fromParsed?.addr ?? "unknown@unknown.invalid").toLowerCase();
  const fromName = parsed?.from.name ?? fromParsed?.name ?? null;
  const toAddrs = (parsed?.to.map((a) => a.addr) ?? toParsed.map((a) => a.addr)).filter(Boolean);
  const ccAddrs = parsed?.cc.map((a) => a.addr) ?? ccParsed.map((a) => a.addr);
  const bccAddrs = parsed?.bcc.map((a) => a.addr) ?? bccParsed.map((a) => a.addr);
  const subject = parsed?.subject ?? data.subject ?? "(sans objet)";
  const bodyHtml = parsed?.bodyHtml ?? data.html ?? null;
  const bodyText = parsed?.bodyText ?? data.text ?? null;
  const rawSize = parsed?.rawSizeBytes ?? Buffer.byteLength(data.raw ?? data.html ?? data.text ?? "", "utf8");

  // Idempotency : si un message_id existe déjà, ignore
  if (messageId) {
    const dup = (await sql`
      SELECT id::text AS id FROM mail_messages WHERE message_id = ${messageId} LIMIT 1
    `) as { id: string }[];
    if (dup.length > 0) {
      return NextResponse.json({ ok: true, deduped: true, messageId: dup[0].id });
    }
  }

  // Threading
  let threadId: string | null = null;
  if (inReplyTo) threadId = await findThreadIdByMessageId(inReplyTo);
  if (!threadId && references.length > 0) threadId = await findThreadIdByReferences(references);

  if (!threadId) {
    const normalized = normalizeSubject(subject);
    const participants = uniqueAddresses([fromAddr], toAddrs, ccAddrs);
    const newThread = (await sql`
      INSERT INTO mail_threads (
        subject, participants, last_message_at, last_message_preview,
        last_direction, last_from_addr, last_from_name, message_count, unread_count
      )
      VALUES (
        ${normalized}, ${participants}, now(),
        ${buildPreview(bodyText, bodyHtml)}, 'in', ${fromAddr}, ${fromName}, 0, 0
      )
      RETURNING id::text AS id
    `) as { id: string }[];
    threadId = newThread[0].id;
  } else {
    const existing = (await sql`
      SELECT participants FROM mail_threads WHERE id = ${threadId}
    `) as { participants: string[] }[];
    const merged = uniqueAddresses(existing[0]?.participants ?? [], [fromAddr], toAddrs, ccAddrs);
    await sql`
      UPDATE mail_threads
      SET participants = ${merged},
          is_archived = false,
          is_trashed = false,
          trashed_at = NULL
      WHERE id = ${threadId}
    `;
  }

  // Insert message
  const inserted = (await sql`
    INSERT INTO mail_messages (
      thread_id, message_id, in_reply_to, refs, direction,
      from_addr, from_name, to_addrs, cc_addrs, bcc_addrs,
      subject, body_html, body_text, raw_size_bytes, resend_inbound_id, received_at
    )
    VALUES (
      ${threadId}, ${messageId}, ${inReplyTo}, ${references}, 'in',
      ${fromAddr}, ${fromName}, ${toAddrs}, ${ccAddrs}, ${bccAddrs},
      ${subject}, ${bodyHtml}, ${bodyText}, ${rawSize}, ${data.id}, now()
    )
    RETURNING id::text AS id
  `) as { id: string }[];
  const newMessageDbId = inserted[0].id;

  // Attachements : 2 sources possibles (parsed mailparser ou data.attachments)
  type Att = { filename: string; mime: string | null; size: number; cid: string | null; buffer: Buffer };
  const atts: Att[] = [];
  if (parsed?.attachments) {
    for (const a of parsed.attachments) {
      atts.push({
        filename: a.filename,
        mime: a.mime,
        size: a.size,
        cid: a.cid,
        buffer: a.buffer,
      });
    }
  } else if (data.attachments) {
    for (const a of data.attachments) {
      let buf: Buffer | null = null;
      if (a.content) {
        buf = Buffer.from(a.content, "base64");
      } else if (a.url) {
        try {
          const r = await fetch(a.url);
          if (r.ok) buf = Buffer.from(await r.arrayBuffer());
        } catch {
          // skip
        }
      }
      if (buf) {
        atts.push({
          filename: a.filename ?? "attachment",
          mime: a.content_type ?? null,
          size: buf.length,
          cid: a.content_id ?? null,
          buffer: buf,
        });
      }
    }
  }

  for (const a of atts) {
    try {
      const { url, pathname } = await uploadAttachmentToBlob(a.buffer, a.filename, a.mime ?? undefined);
      await sql`
        INSERT INTO mail_attachments (
          message_id, filename, mime_type, size_bytes, blob_url, blob_pathname, inline_cid
        )
        VALUES (
          ${newMessageDbId}, ${a.filename}, ${a.mime}, ${a.size},
          ${url}, ${pathname}, ${a.cid}
        )
      `;
    } catch (err) {
      console.error("[mail/inbound] attachment upload failed", a.filename, err);
    }
  }

  await refreshThreadAfterInsert(threadId);

  // Mémorise l'expéditeur comme contact (best-effort)
  try {
    await recordReceive({ email: fromAddr, name: fromName });
  } catch (err) {
    console.warn("[mail/inbound] recordReceive failed", err);
  }

  return NextResponse.json({ ok: true, threadId, messageId: newMessageDbId });
}
