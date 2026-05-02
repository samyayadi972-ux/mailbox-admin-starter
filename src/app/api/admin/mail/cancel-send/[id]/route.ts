import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/admin-auth";
import { sql } from "@/lib/db";
import { ensureMailSchema } from "@/lib/mail-db";
import { getResend } from "@/lib/resend";

export const runtime = "nodejs";

/**
 * Annule un envoi programmé. `id` = id du mail_messages local (pas le resend_id).
 * Tente d'annuler côté Resend et supprime la ligne locale si succès.
 */
export async function POST(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  if (!(await isAdmin())) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  await ensureMailSchema();
  const { id } = await params;

  const rows = (await sql`
    SELECT resend_id, thread_id::text AS thread_id
    FROM mail_messages
    WHERE id = ${id} AND direction = 'out'
    LIMIT 1
  `) as { resend_id: string | null; thread_id: string }[];

  if (rows.length === 0) {
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  }
  const { resend_id, thread_id } = rows[0];

  if (!resend_id) {
    // Pas de resend_id, on supprime juste localement
    await sql`DELETE FROM mail_messages WHERE id = ${id} AND direction = 'out'`;
    return NextResponse.json({ ok: true, localOnly: true });
  }

  const resend = getResend();
  if (!resend) {
    return NextResponse.json({ error: "resend_not_configured" }, { status: 500 });
  }

  try {
    await resend.emails.cancel(resend_id);
  } catch (err) {
    // Si l'annulation Resend échoue (déjà envoyé par exemple), on garde le mail local
    return NextResponse.json(
      { error: "already_sent", detail: (err as Error).message },
      { status: 409 },
    );
  }

  // Annulation OK : on supprime le message local et on rafraîchit le thread
  await sql`DELETE FROM mail_messages WHERE id = ${id} AND direction = 'out'`;

  // Si plus aucun message dans le thread, on le supprime
  const remaining = (await sql`
    SELECT count(*)::int AS c FROM mail_messages WHERE thread_id = ${thread_id}
  `) as { c: number }[];
  if (remaining[0].c === 0) {
    await sql`DELETE FROM mail_threads WHERE id = ${thread_id}`;
  }

  return NextResponse.json({ ok: true });
}
