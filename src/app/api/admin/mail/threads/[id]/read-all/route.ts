import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/admin-auth";
import { markAllReadInThread } from "@/lib/mail-queries";

export const runtime = "nodejs";

export async function POST(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  if (!(await isAdmin())) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const { id } = await params;
  await markAllReadInThread(id);
  return NextResponse.json({ ok: true });
}
