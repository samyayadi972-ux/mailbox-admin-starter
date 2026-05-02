import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/admin-auth";
import { bulkAction, type BulkAction } from "@/lib/mail-queries";

export const runtime = "nodejs";

export async function POST(req: Request) {
  if (!(await isAdmin())) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const body = (await req.json().catch(() => null)) as
    | { ids: string[]; action: BulkAction }
    | null;
  if (!body || !Array.isArray(body.ids) || body.ids.length === 0 || !body.action) {
    return NextResponse.json({ error: "bad_request" }, { status: 400 });
  }
  await bulkAction(body.ids, body.action);
  return NextResponse.json({ ok: true, count: body.ids.length });
}
