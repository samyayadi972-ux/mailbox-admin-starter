import { notFound } from "next/navigation";
import { listThreads } from "@/lib/mail-queries";
import type { MailFilter, MailFolder, MailSort } from "@/lib/mail-db";
import { InboxList } from "@/components/mail/inbox-list";
import { MailWelcome } from "@/components/mail/mail-welcome";

export const dynamic = "force-dynamic";

const VALID: MailFolder[] = ["starred", "sent", "drafts", "archive", "trash"];
const VALID_FILTERS: MailFilter[] = ["all", "unread", "starred", "with_attachments"];
const VALID_SORTS: MailSort[] = ["date_desc", "from_asc", "subject_asc"];

export default async function FolderPage({
  params,
  searchParams,
}: {
  params: Promise<{ folder: string }>;
  searchParams: Promise<{ q?: string; filter?: string; sort?: string }>;
}) {
  const { folder } = await params;
  if (!VALID.includes(folder as MailFolder)) notFound();
  const sp = await searchParams;
  const filter = (VALID_FILTERS.includes(sp.filter as MailFilter) ? sp.filter : "all") as MailFilter;
  const sort = (VALID_SORTS.includes(sp.sort as MailSort) ? sp.sort : "date_desc") as MailSort;
  const threads = await listThreads({
    folder: folder as MailFolder,
    limit: 100,
    search: sp.q,
    filter,
    sort,
  });
  const isEmpty = threads.length === 0;
  const variant = sp.q ? "search" : isEmpty ? (folder as MailFolder) : "selected";
  return (
    <>
      <InboxList threads={threads} folder={folder as MailFolder} filter={filter} sort={sort} />
      <MailWelcome variant={variant} />
    </>
  );
}
