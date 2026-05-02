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
    SELECT filename, mime_type, blob_url
    FROM mail_attachments
    WHERE id = ${id}
    LIMIT 1
  `) as { filename: string; mime_type: string | null; blob_url: string }[];

  if (rows.length === 0) {
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  }
  const att = rows[0];

  // Stream depuis Vercel Blob
  const upstream = await fetch(att.blob_url);
  if (!upstream.ok || !upstream.body) {
    return NextResponse.json({ error: "blob_unavailable" }, { status: 502 });
  }

  return new Response(upstream.body, {
    headers: {
      "content-type": att.mime_type ?? "application/octet-stream",
      "content-disposition": `attachment; filename="${att.filename.replace(/"/g, "")}"`,
      "cache-control": "private, no-store",
    },
  });
}
