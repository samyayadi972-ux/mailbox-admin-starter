import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/admin-auth";
import { sql } from "@/lib/db";
import { ensureMailSchema } from "@/lib/mail-db";
import { uploadAttachmentToBlob } from "@/lib/mail-attachments";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const MAX_BYTES = 25 * 1024 * 1024; // 25 MB

export async function POST(req: Request) {
  if (!(await isAdmin())) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  await ensureMailSchema();

  const form = await req.formData();
  const file = form.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "file_required" }, { status: 400 });
  }
  if (file.size > MAX_BYTES) {
    return NextResponse.json({ error: "file_too_large" }, { status: 413 });
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const { url, pathname } = await uploadAttachmentToBlob(buffer, file.name, file.type);

  // Crée une row attachment "orphan" — le client renverra l'id à /send pour la rattacher
  const inserted = (await sql`
    INSERT INTO mail_attachments (
      message_id, filename, mime_type, size_bytes, blob_url, blob_pathname
    )
    VALUES (
      NULL, ${file.name}, ${file.type}, ${file.size}, ${url}, ${pathname}
    )
    RETURNING id::text AS id
  `) as { id: string }[];

  return NextResponse.json({
    ok: true,
    id: inserted[0].id,
    filename: file.name,
    mimeType: file.type,
    size: file.size,
    url,
  });
}
