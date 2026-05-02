/**
 * Skeleton loaders pour les pages mail.
 * Doivent matcher la structure visuelle de InboxList et ThreadView.
 */
export function InboxListSkeleton() {
  return (
    <div className="w-[380px] shrink-0 border-r border-border-subtle bg-white flex flex-col">
      <div className="px-4 py-3 border-b border-border-subtle flex flex-col gap-2">
        <div className="h-5 w-40 rounded bg-bg-raised animate-pulse" />
        <div className="h-7 w-full rounded-md bg-bg-raised animate-pulse" />
      </div>
      <div className="flex-1 overflow-y-auto">
        <ul className="divide-y divide-border-subtle/50">
          {Array.from({ length: 8 }).map((_, i) => (
            <li key={i} className="px-3 py-2.5">
              <div className="flex items-start gap-2.5">
                <div className="size-7 rounded-full bg-bg-raised animate-pulse shrink-0" />
                <div className="flex-1 space-y-1.5">
                  <div className="h-2.5 w-2/5 rounded bg-bg-raised animate-pulse" />
                  <div className="h-3 w-3/4 rounded bg-bg-raised animate-pulse" />
                  <div className="h-2 w-full rounded bg-bg-raised animate-pulse opacity-60" />
                </div>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

export function ThreadViewSkeleton() {
  return (
    <div className="flex-1 min-w-0 flex flex-col bg-bg-base overflow-hidden">
      <header className="px-6 py-4 border-b border-border-subtle bg-white flex items-start gap-4">
        <div className="flex-1 space-y-2">
          <div className="h-5 w-2/3 rounded bg-bg-raised animate-pulse" />
          <div className="flex gap-1.5">
            <div className="h-4 w-24 rounded-full bg-bg-raised animate-pulse" />
            <div className="h-4 w-32 rounded-full bg-bg-raised animate-pulse" />
          </div>
        </div>
        <div className="flex items-center gap-1">
          <div className="size-8 rounded-md bg-bg-raised animate-pulse" />
          <div className="size-8 rounded-md bg-bg-raised animate-pulse" />
          <div className="size-8 rounded-md bg-bg-raised animate-pulse" />
        </div>
      </header>
      <div className="flex-1 overflow-y-auto px-6 py-6 flex flex-col gap-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="rounded-xl border border-border-subtle bg-white p-4">
            <div className="flex items-start gap-3">
              <div className="size-8 rounded-full bg-bg-raised animate-pulse shrink-0" />
              <div className="flex-1 space-y-2">
                <div className="h-3 w-1/3 rounded bg-bg-raised animate-pulse" />
                <div className="h-2.5 w-1/4 rounded bg-bg-raised animate-pulse opacity-60" />
                <div className="h-2.5 w-full rounded bg-bg-raised animate-pulse mt-3" />
                <div className="h-2.5 w-5/6 rounded bg-bg-raised animate-pulse" />
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
