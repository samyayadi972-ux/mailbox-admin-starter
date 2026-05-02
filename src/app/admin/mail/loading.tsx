import { InboxListSkeleton, ThreadViewSkeleton } from "@/components/mail/skeletons";

export default function MailLoading() {
  return (
    <>
      <InboxListSkeleton />
      <ThreadViewSkeleton />
    </>
  );
}
