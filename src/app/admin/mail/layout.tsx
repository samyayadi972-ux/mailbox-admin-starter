import { redirect } from "next/navigation";
import { isAdmin } from "@/lib/admin-auth";
import { getDraftsCount, getUnreadCount } from "@/lib/mail-queries";
import { MailShell } from "@/components/mail/mail-shell";

export const dynamic = "force-dynamic";
export const metadata = { title: `Boîte mail · Admin · ${process.env.MAIL_BRAND_NAME ?? "Admin"}` };

export default async function MailLayout({ children }: { children: React.ReactNode }) {
  if (!(await isAdmin())) redirect("/admin/login");
  const [unread, drafts] = await Promise.all([
    getUnreadCount().catch(() => 0),
    getDraftsCount().catch(() => 0),
  ]);
  return <MailShell unread={unread} drafts={drafts}>{children}</MailShell>;
}
