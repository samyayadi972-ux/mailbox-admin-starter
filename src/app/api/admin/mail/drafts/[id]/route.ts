import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/admin-auth";
import { sql } from "@/lib/db";
import { ensureMailSchema } from "@/lib/mail-db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  if (!(await isAdmin())) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  await ensureMailSchema();
  const { id } = await params;

  const rows = (await sql`
    SELECT id::text AS id,
           thread_id::text AS thread_id,
           to_addrs, cc_addrs, bcc_addrs,
           subject, body_html, body_text,
           in_reply_to, refs
    FROM mail_messages
    WHERE id = ${id} AND direction = 'draft'
    LIMIT 1
  `) as Array<{
    id: string;
    thread_id: string | null;
    to_addrs: string[];
    cc_addrs: string[];
    bcc_addrs: string[];
    subject: string;
    body_html: string | null;
    body_text: string | null;
    in_reply_to: string | null;
    refs: string[];
  }>;

  if (rows.length === 0) {
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  }
  const r = rows[0];
  return NextResponse.json({
    id: r.id,
    threadId: r.thread_id,
    to: r.to_addrs ?? [],
    cc: r.cc_addrs ?? [],
    bcc: r.bcc_addrs ?? [],
    subject: r.subject ?? "",
    html: r.body_html,
    text: r.body_text,
    replyToMessageId: r.in_reply_to,
    replyToReferences: r.refs ?? [],
  });
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  if (!(await isAdmin())) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  await ensureMailSchema();
  const { id } = await params;

  const rows = (await sql`
    DELETE FROM mail_messages
    WHERE id = ${id} AND direction = 'draft'
    RETURNING thread_id::text AS thread_id
  `) as { thread_id: string }[];

  if (rows.length > 0) {
    // Si le thread n'a plus aucun message non-draft, on le supprime aussi
    const remaining = (await sql`
      SELECT count(*)::int AS c FROM mail_messages WHERE thread_id = ${rows[0].thread_id}
    `) as { c: number }[];
    if (remaining[0].c === 0) {
      await sql`DELETE FROM mail_threads WHERE id = ${rows[0].thread_id}`;
    }
  }

  return NextResponse.json({ ok: true });
}
