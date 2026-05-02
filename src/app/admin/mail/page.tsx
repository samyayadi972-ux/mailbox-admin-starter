import { listThreads } from "@/lib/mail-queries";
import type { MailFilter, MailSort } from "@/lib/mail-db";
import { InboxList } from "@/components/mail/inbox-list";
import { MailWelcome } from "@/components/mail/mail-welcome";

export const dynamic = "force-dynamic";

const VALID_FILTERS: MailFilter[] = ["all", "unread", "starred", "with_attachments"];
const VALID_SORTS: MailSort[] = ["date_desc", "from_asc", "subject_asc"];

export default async function MailInboxPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; filter?: string; sort?: string }>;
}) {
  const sp = await searchParams;
  const filter = (VALID_FILTERS.includes(sp.filter as MailFilter) ? sp.filter : "all") as MailFilter;
  const sort = (VALID_SORTS.includes(sp.sort as MailSort) ? sp.sort : "date_desc") as MailSort;
  const threads = await listThreads({
    folder: "inbox",
    limit: 100,
    search: sp.q,
    filter,
    sort,
  });
  const isEmpty = threads.length === 0;
  return (
    <>
      <InboxList threads={threads} folder="inbox" filter={filter} sort={sort} />
      <MailWelcome variant={sp.q ? "search" : isEmpty ? "inbox" : "selected"} />
    </>
  );
}
