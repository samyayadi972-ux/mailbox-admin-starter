import { InboxListSkeleton, ThreadViewSkeleton } from "@/components/mail/skeletons";

export default function ThreadLoading() {
  return (
    <>
      <InboxListSkeleton />
      <ThreadViewSkeleton />
    </>
  );
}
