import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/admin-auth";
import { deleteContact, updateContactName } from "@/lib/mail-contacts";

export const runtime = "nodejs";

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ email: string }> },
) {
  if (!(await isAdmin())) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const { email } = await params;
  const body = (await req.json().catch(() => ({}))) as { name?: string };
  await updateContactName(decodeURIComponent(email), body.name ?? "");
  return NextResponse.json({ ok: true });
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ email: string }> },
) {
  if (!(await isAdmin())) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const { email } = await params;
  await deleteContact(decodeURIComponent(email));
  return NextResponse.json({ ok: true });
}
