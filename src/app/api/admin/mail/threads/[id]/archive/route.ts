import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/admin-auth";
import { setThreadFlags } from "@/lib/mail-queries";

export const runtime = "nodejs";

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  if (!(await isAdmin())) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const { id } = await params;
  const body = (await req.json().catch(() => ({}))) as { archived?: boolean };
  const archived = body.archived !== false;
  await setThreadFlags(id, { archived });
  return NextResponse.json({ ok: true, archived });
}
