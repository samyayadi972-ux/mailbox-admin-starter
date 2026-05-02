import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/admin-auth";
import { searchContacts, listAllContacts } from "@/lib/mail-contacts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  if (!(await isAdmin())) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const url = new URL(req.url);
  const q = url.searchParams.get("q");
  const all = url.searchParams.get("all") === "1";

  if (all) {
    const contacts = await listAllContacts();
    return NextResponse.json({ contacts });
  }

  const contacts = await searchContacts(q ?? "", 12);
  return NextResponse.json({ contacts });
}
