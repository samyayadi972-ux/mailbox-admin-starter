import { InboxListSkeleton, ThreadViewSkeleton } from "@/components/mail/skeletons";

export default function FolderLoading() {
  return (
    <>
      <InboxListSkeleton />
      <ThreadViewSkeleton />
    </>
  );
}
