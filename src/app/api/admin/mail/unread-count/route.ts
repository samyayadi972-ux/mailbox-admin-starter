import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/admin-auth";
import { getUnreadCount } from "@/lib/mail-queries";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  if (!(await isAdmin())) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const count = await getUnreadCount();
  return NextResponse.json({ count });
}
