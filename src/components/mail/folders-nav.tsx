"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Inbox, Star, Send, FileEdit, Archive, Trash2, PenSquare, Settings, Users } from "lucide-react";
import type { MailFolder } from "@/lib/mail-db";

type FolderDef = {
  key: MailFolder;
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
};

const FOLDERS: FolderDef[] = [
  { key: "inbox", href: "/admin/mail", label: "Boîte de réception", icon: Inbox },
  { key: "starred", href: "/admin/mail/starred", label: "Suivis", icon: Star },
  { key: "sent", href: "/admin/mail/sent", label: "Envoyés", icon: Send },
  { key: "drafts", href: "/admin/mail/drafts", label: "Brouillons", icon: FileEdit },
  { key: "archive", href: "/admin/mail/archive", label: "Archives", icon: Archive },
  { key: "trash", href: "/admin/mail/trash", label: "Corbeille", icon: Trash2 },
];

export function FoldersNav({
  unread,
  drafts,
  onCompose,
  current,
}: {
  unread: number;
  drafts: number;
  onCompose: () => void;
  current: MailFolder;
}) {
  return (
    <nav className="flex flex-col gap-0.5 p-3 text-sm">
      <button
        type="button"
        onClick={onCompose}
        className="mb-3 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-accent-brand text-white font-medium text-sm hover:brightness-110 transition shadow-md"
      >
        <PenSquare className="size-4" />
        Nouveau message
      </button>

      {FOLDERS.map((f) => {
        const isCurrent = f.key === current;
        const count =
          f.key === "inbox" ? unread : f.key === "drafts" ? drafts : 0;
        return (
          <Link
            key={f.key}
            href={f.href}
            className={`px-3 py-2 rounded-md flex items-center gap-3 transition-colors ${
              isCurrent
                ? "bg-accent-brand/10 text-accent-brand font-medium"
                : "text-fg-secondary hover:bg-bg-raised hover:text-fg-primary"
            }`}
          >
            <f.icon className="size-4 shrink-0" />
            <span className="flex-1">{f.label}</span>
            {count > 0 ? (
              <span
                className={`text-[10px] font-mono px-1.5 py-0.5 rounded-full ${
                  isCurrent ? "bg-accent-brand text-white" : "bg-bg-raised text-fg-tertiary"
                }`}
              >
                {count > 99 ? "99+" : count}
              </span>
            ) : null}
          </Link>
        );
      })}

      <Link
        href="/admin/mail/contacts"
        className="mt-4 px-3 py-2 rounded-md flex items-center gap-3 text-fg-tertiary hover:bg-bg-raised hover:text-fg-primary text-xs transition"
      >
        <Users className="size-3.5" />
        Contacts
      </Link>
      <Link
        href="/admin/mail/settings"
        className="px-3 py-2 rounded-md flex items-center gap-3 text-fg-tertiary hover:bg-bg-raised hover:text-fg-primary text-xs transition"
      >
        <Settings className="size-3.5" />
        Paramètres
      </Link>
    </nav>
  );
}

export function useCurrentFolder(): MailFolder {
  const pathname = usePathname() ?? "";
  const sp = useSearchParams();
  if (pathname.endsWith("/mail/starred")) return "starred";
  if (pathname.endsWith("/mail/sent")) return "sent";
  if (pathname.endsWith("/mail/drafts")) return "drafts";
  if (pathname.endsWith("/mail/archive")) return "archive";
  if (pathname.endsWith("/mail/trash")) return "trash";
  if (sp?.get("folder")) return (sp.get("folder") as MailFolder) ?? "inbox";
  return "inbox";
}
