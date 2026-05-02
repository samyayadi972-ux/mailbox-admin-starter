import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/admin-auth";
import { setSetting } from "@/lib/mail-queries";

export const runtime = "nodejs";

export async function POST(req: Request) {
  if (!(await isAdmin())) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const body = (await req.json().catch(() => ({}))) as { html?: string };
  const html = (body.html ?? "").trim();
  await setSetting("signature_html", html);
  return NextResponse.json({ ok: true });
}
