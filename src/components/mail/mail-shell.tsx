"use client";

import { useState, useMemo } from "react";
import { FoldersNav, useCurrentFolder } from "@/components/mail/folders-nav";
import { ComposeModal } from "@/components/mail/compose-modal";
import { ComposeProvider, useCompose } from "@/components/mail/compose-context";
import { MailTitle } from "@/components/mail/mail-title";
import { DensityController } from "@/components/mail/density-controller";
import { ShortcutsHelp } from "@/components/mail/shortcuts-help";
import { useMailShortcuts } from "@/components/mail/use-mail-shortcuts";

export function MailShell({
  unread,
  drafts,
  children,
}: {
  unread: number;
  drafts: number;
  children: React.ReactNode;
}) {
  return (
    <ComposeProvider>
      <MailTitle initialUnread={unread} />
      <DensityController />
      <MailShellInner unread={unread} drafts={drafts}>{children}</MailShellInner>
    </ComposeProvider>
  );
}

function MailShellInner({
  unread,
  drafts,
  children,
}: {
  unread: number;
  drafts: number;
  children: React.ReactNode;
}) {
  const folder = useCurrentFolder();
  const compose = useCompose();
  const [helpOpen, setHelpOpen] = useState(false);

  const shortcuts = useMemo(
    () => ({
      c: () => compose.open({ mode: "new" }),
      "?": () => setHelpOpen(true),
      "/": (e: KeyboardEvent) => {
        const search = document.querySelector<HTMLInputElement>('input[type="search"]');
        if (search) {
          e.preventDefault();
          search.focus();
        }
      },
      Escape: () => setHelpOpen(false),
    }),
    [compose],
  );
  useMailShortcuts(shortcuts);

  return (
    <div className="flex h-screen overflow-hidden bg-bg-raised">
      <aside className="w-56 shrink-0 border-r border-border-subtle bg-white flex flex-col">
        <FoldersNav
          unread={unread}
          drafts={drafts}
          onCompose={() => compose.open({ mode: "new" })}
          current={folder}
        />
      </aside>
      <div className="flex-1 min-w-0 flex">{children}</div>
      <ComposeModal />
      <ShortcutsHelp open={helpOpen} onClose={() => setHelpOpen(false)} />
    </div>
  );
}
