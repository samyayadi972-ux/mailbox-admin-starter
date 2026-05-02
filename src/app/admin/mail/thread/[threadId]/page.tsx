import { notFound } from "next/navigation";
import { getThread, listThreads } from "@/lib/mail-queries";
import type { MailFolder } from "@/lib/mail-db";
import { InboxList } from "@/components/mail/inbox-list";
import { ThreadView } from "@/components/mail/thread-view";

export const dynamic = "force-dynamic";

export default async function ThreadPage({
  params,
  searchParams,
}: {
  params: Promise<{ threadId: string }>;
  searchParams: Promise<{ from?: string; q?: string }>;
}) {
  const { threadId } = await params;
  const { from, q } = await searchParams;
  const folder = (["inbox", "starred", "sent", "drafts", "archive", "trash"].includes(
    from ?? "",
  )
    ? (from as MailFolder)
    : "inbox") as MailFolder;

  const [data, threads] = await Promise.all([
    getThread(threadId),
    listThreads({ folder, limit: 100, search: q }),
  ]);
  if (!data) notFound();

  return (
    <>
      <InboxList threads={threads} folder={folder} selectedId={threadId} />
      <ThreadView thread={data.thread} messages={data.messages} />
    </>
  );
}
