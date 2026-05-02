"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState, useRef } from "react";
import {
  Search, RefreshCw, Star, ArrowUpDown, MailOpen, Mail,
  Archive, Trash2, RotateCcw, X, Check,
} from "lucide-react";
import { toast } from "sonner";
import { Avatar } from "@/components/mail/avatar";
import { useCompose, type ComposeDraftData } from "@/components/mail/compose-context";
import { useMailShortcuts } from "@/components/mail/use-mail-shortcuts";
import type { ThreadListItem } from "@/lib/mail-queries";
import type { MailFilter, MailFolder, MailSort } from "@/lib/mail-db";

function formatDate(iso: string): string {
  const d = new Date(iso);
  const now = new Date();
  const diffMs = now.getTime() - d.getTime();
  const sameDay =
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate();
  if (sameDay) return d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
  if (diffMs < 7 * 24 * 60 * 60 * 1000) return d.toLocaleDateString("fr-FR", { weekday: "short" });
  return d.toLocaleDateString("fr-FR", { day: "2-digit", month: "short" });
}

const FOLDER_TITLE: Record<MailFolder, string> = {
  inbox: "Boîte de réception",
  starred: "Suivis",
  sent: "Envoyés",
  drafts: "Brouillons",
  archive: "Archives",
  trash: "Corbeille",
};

const FILTER_LABELS: Record<MailFilter, string> = {
  all: "Tous",
  unread: "Non lus",
  starred: "Étoilés",
  with_attachments: "Avec PJ",
};

const SORT_LABELS: Record<MailSort, string> = {
  date_desc: "Plus récents",
  from_asc: "Expéditeur (A-Z)",
  subject_asc: "Sujet (A-Z)",
};

export function InboxList({
  threads,
  folder,
  selectedId,
  filter = "all",
  sort = "date_desc",
}: {
  threads: ThreadListItem[];
  folder: MailFolder;
  selectedId?: string | null;
  filter?: MailFilter;
  sort?: MailSort;
}) {
  const router = useRouter();
  const sp = useSearchParams();
  const initialQ = sp?.get("q") ?? "";
  const [q, setQ] = useState(initialQ);
  const [refreshing, setRefreshing] = useState(false);
  const compose = useCompose();
  const [openingDraft, setOpeningDraft] = useState<string | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [sortOpen, setSortOpen] = useState(false);
  const [focusedIdx, setFocusedIdx] = useState<number>(-1);
  const listRef = useRef<HTMLDivElement>(null);

  // Keyboard navigation j/k/Enter dans la liste
  const navShortcuts = useMemo(
    () => ({
      j: () => {
        setFocusedIdx((i) => Math.min(i + 1, threads.length - 1));
      },
      k: () => {
        setFocusedIdx((i) => Math.max(i - 1, 0));
      },
      Enter: () => {
        if (focusedIdx >= 0 && focusedIdx < threads.length) {
          const t = threads[focusedIdx];
          if (folder === "drafts" && t.draft_message_id) {
            openDraft(t.draft_message_id);
          } else {
            router.push(`/admin/mail/thread/${t.id}?from=${folder}`);
          }
        }
      },
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [threads, focusedIdx, folder, router],
  );
  useMailShortcuts(navShortcuts);

  // Scroll focused into view
  useEffect(() => {
    if (focusedIdx < 0) return;
    const el = listRef.current?.querySelector<HTMLElement>(`[data-row-idx="${focusedIdx}"]`);
    el?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [focusedIdx]);

  // Sync selected with current threads (drop ids that no longer exist)
  useEffect(() => {
    const ids = new Set(threads.map((t) => t.id));
    setSelected((prev) => {
      const next = new Set<string>();
      prev.forEach((id) => {
        if (ids.has(id)) next.add(id);
      });
      return next;
    });
  }, [threads]);

  useEffect(() => {
    const t = setInterval(() => router.refresh(), 30000);
    return () => clearInterval(t);
  }, [router]);

  function buildHref(overrides: Record<string, string | null>): string {
    const url = new URL(window.location.href);
    for (const [k, v] of Object.entries(overrides)) {
      if (v === null) url.searchParams.delete(k);
      else url.searchParams.set(k, v);
    }
    return url.pathname + url.search;
  }

  function submitSearch(e: React.FormEvent) {
    e.preventDefault();
    router.push(buildHref({ q: q.trim() || null }));
  }

  function setFilter(f: MailFilter) {
    router.push(buildHref({ filter: f === "all" ? null : f }));
  }

  function setSort(s: MailSort) {
    setSortOpen(false);
    router.push(buildHref({ sort: s === "date_desc" ? null : s }));
  }

  async function refresh() {
    setRefreshing(true);
    router.refresh();
    setTimeout(() => setRefreshing(false), 600);
  }

  async function toggleStar(id: string, currentStarred: boolean) {
    await fetch(`/api/admin/mail/threads/${id}/star`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ starred: !currentStarred }),
    });
    toast.success(currentStarred ? "Suivi retiré" : "Conversation suivie");
    router.refresh();
  }

  async function toggleRead(id: string, isUnread: boolean) {
    const path = isUnread ? "read-all" : "mark-unread";
    await fetch(`/api/admin/mail/threads/${id}/${path}`, { method: "POST" });
    toast.success(isUnread ? "Marqué comme lu" : "Marqué comme non lu");
    router.refresh();
  }

  async function openDraft(messageId: string) {
    setOpeningDraft(messageId);
    try {
      const res = await fetch(`/api/admin/mail/drafts/${messageId}`);
      if (!res.ok) {
        toast.error("Brouillon introuvable");
        return;
      }
      const data = (await res.json()) as ComposeDraftData;
      compose.open({ mode: "draft", draft: data });
    } catch {
      toast.error("Erreur de chargement du brouillon");
    } finally {
      setOpeningDraft(null);
    }
  }

  // Multi-select helpers
  function toggleSelect(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }
  function selectAll() {
    setSelected(new Set(threads.map((t) => t.id)));
  }
  function clearSelection() {
    setSelected(new Set());
  }

  async function bulkAction(action: { type: string; [k: string]: unknown }, label: string) {
    if (selected.size === 0) return;
    const ids = Array.from(selected);
    try {
      const res = await fetch("/api/admin/mail/threads/bulk", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ids, action }),
      });
      if (!res.ok) throw new Error();
      toast.success(`${ids.length} ${label}`);
      clearSelection();
      router.refresh();
    } catch {
      toast.error("Action en lot échouée");
    }
  }

  const isFilterable = folder !== "drafts" && folder !== "trash";
  const allSelected = threads.length > 0 && selected.size === threads.length;
  const partialSelected = selected.size > 0 && !allSelected;

  return (
    <div className="w-[380px] shrink-0 border-r border-border-subtle bg-white flex flex-col">
      {/* Header */}
      <div className="px-4 py-3 border-b border-border-subtle flex flex-col gap-2.5">
        <div className="flex items-center justify-between">
          <h2 className="font-serif text-base text-fg-primary">{FOLDER_TITLE[folder]}</h2>
          <div className="flex items-center gap-0.5">
            {/* Sort dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setSortOpen((v) => !v)}
                className="p-1.5 rounded-md hover:bg-bg-raised text-fg-tertiary transition"
                aria-label="Trier"
                title={`Trier : ${SORT_LABELS[sort]}`}
              >
                <ArrowUpDown className="size-3.5" />
              </button>
              {sortOpen ? (
                <>
                  <div className="fixed inset-0 z-10" onClick={() => setSortOpen(false)} />
                  <div className="absolute right-0 top-full mt-1 z-20 bg-white border border-border-subtle rounded-md shadow-lg py-1 min-w-[180px]">
                    {(["date_desc", "from_asc", "subject_asc"] as MailSort[]).map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => setSort(s)}
                        className={`w-full text-left px-3 py-1.5 text-xs flex items-center gap-2 hover:bg-bg-raised transition ${
                          s === sort ? "text-accent-brand font-medium" : "text-fg-secondary"
                        }`}
                      >
                        {s === sort ? <Check className="size-3.5" /> : <span className="size-3.5" />}
                        {SORT_LABELS[s]}
                      </button>
                    ))}
                  </div>
                </>
              ) : null}
            </div>
            <button
              type="button"
              onClick={refresh}
              className="p-1.5 rounded-md hover:bg-bg-raised text-fg-tertiary transition"
              aria-label="Rafraîchir"
            >
              <RefreshCw className={`size-3.5 ${refreshing ? "animate-spin" : ""}`} />
            </button>
          </div>
        </div>
        <form onSubmit={submitSearch} className="relative">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 size-3.5 text-fg-tertiary" />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Rechercher dans la boîte"
            className="w-full pl-8 pr-3 py-1.5 text-xs rounded-md bg-bg-raised border border-transparent focus:border-accent-brand/50 focus:outline-none transition"
          />
        </form>

        {/* Filter chips */}
        {isFilterable ? (
          <div className="flex items-center gap-1 -mx-1 overflow-x-auto pb-0.5">
            {(["all", "unread", "starred", "with_attachments"] as MailFilter[]).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFilter(f)}
                className={`shrink-0 text-[11px] font-medium px-2.5 py-1 rounded-full transition ${
                  f === filter
                    ? "bg-accent-brand text-white"
                    : "bg-bg-raised text-fg-secondary hover:bg-bg-elevated hover:text-fg-primary"
                }`}
              >
                {FILTER_LABELS[f]}
              </button>
            ))}
          </div>
        ) : null}
      </div>

      {/* Bulk action bar */}
      {selected.size > 0 ? (
        <div className="px-3 py-2 border-b border-border-subtle bg-accent-brand/5 flex items-center gap-2">
          <button
            type="button"
            onClick={clearSelection}
            className="p-1 rounded hover:bg-white text-fg-secondary transition"
            aria-label="Désélectionner"
          >
            <X className="size-3.5" />
          </button>
          <span className="text-[11px] font-medium text-accent-brand">{selected.size} sélectionné{selected.size > 1 ? "s" : ""}</span>
          <div className="ml-auto flex items-center gap-0.5">
            <BulkBtn label="Marquer lu" onClick={() => bulkAction({ type: "mark_read" }, "marqués comme lus")}>
              <MailOpen className="size-3.5" />
            </BulkBtn>
            <BulkBtn label="Marquer non lu" onClick={() => bulkAction({ type: "mark_unread" }, "marqués comme non lus")}>
              <Mail className="size-3.5" />
            </BulkBtn>
            {folder !== "trash" ? (
              <>
                <BulkBtn label="Étoiler" onClick={() => bulkAction({ type: "star", starred: true }, "étoilés")}>
                  <Star className="size-3.5" />
                </BulkBtn>
                <BulkBtn label="Archiver" onClick={() => bulkAction({ type: "archive", archived: true }, "archivés")}>
                  <Archive className="size-3.5" />
                </BulkBtn>
                <BulkBtn label="Corbeille" onClick={() => bulkAction({ type: "trash", trashed: true }, "envoyés à la corbeille")}>
                  <Trash2 className="size-3.5" />
                </BulkBtn>
              </>
            ) : (
              <BulkBtn label="Restaurer" onClick={() => bulkAction({ type: "trash", trashed: false }, "restaurés")}>
                <RotateCcw className="size-3.5" />
              </BulkBtn>
            )}
          </div>
        </div>
      ) : threads.length > 0 ? (
        <div className="px-3 py-1.5 border-b border-border-subtle/40 flex items-center gap-2">
          <button
            type="button"
            onClick={allSelected ? clearSelection : selectAll}
            className="p-1 rounded hover:bg-bg-raised text-fg-tertiary transition"
            aria-label={allSelected ? "Tout désélectionner" : "Tout sélectionner"}
          >
            <CheckIndicator state={allSelected ? "all" : partialSelected ? "partial" : "none"} />
          </button>
          <span className="text-[10px] text-fg-tertiary font-mono">{threads.length} message{threads.length > 1 ? "s" : ""}</span>
        </div>
      ) : null}

      {/* List */}
      <div ref={listRef} className="flex-1 overflow-y-auto">
        {threads.length === 0 ? (
          <div className="p-8 text-center text-xs text-fg-tertiary">
            {initialQ ? "Aucun résultat." : "Aucun message dans ce dossier."}
          </div>
        ) : (
          <ul className="divide-y divide-border-subtle/50">
            {threads.map((t, idx) => (
              <ThreadRow
                key={t.draft_message_id ?? t.id}
                thread={t}
                folder={folder}
                isSelected={selectedId === t.id}
                isChecked={selected.has(t.id)}
                isFocused={focusedIdx === idx}
                rowIdx={idx}
                onToggleSelect={() => toggleSelect(t.id)}
                isLoading={Boolean(t.draft_message_id) && openingDraft === t.draft_message_id}
                onOpenDraft={openDraft}
                onToggleStar={toggleStar}
                onToggleRead={toggleRead}
              />
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function ThreadRow({
  thread: t,
  folder,
  isSelected,
  isChecked,
  isFocused,
  rowIdx,
  onToggleSelect,
  isLoading,
  onOpenDraft,
  onToggleStar,
  onToggleRead,
}: {
  thread: ThreadListItem;
  folder: MailFolder;
  isSelected: boolean;
  isChecked: boolean;
  isFocused: boolean;
  rowIdx: number;
  onToggleSelect: () => void;
  isLoading: boolean;
  onOpenDraft: (id: string) => void;
  onToggleStar: (id: string, current: boolean) => void;
  onToggleRead: (id: string, isUnread: boolean) => void;
}) {
  const isUnread = t.unread_count > 0;
  const isDraft = folder === "drafts";
  const senderName = isDraft
    ? `Pour : ${t.preview_addr ?? "(non spécifié)"}`
    : t.preview_name || t.preview_addr || "Inconnu";
  const senderEmail = isDraft
    ? t.preview_addr ?? "draft@local"
    : t.preview_addr ?? "unknown@example.com";

  const rowClasses = `block w-full text-left mail-row px-3 py-2.5 hover:bg-bg-raised transition-colors ${
    isSelected ? "bg-accent-brand/5 border-l-2 border-accent-brand pl-[10px]" : ""
  } ${isLoading ? "opacity-50 pointer-events-none" : ""} ${isChecked ? "bg-accent-brand/[0.04]" : ""} ${
    isFocused && !isSelected ? "ring-2 ring-inset ring-accent-brand/40 bg-accent-brand/[0.03]" : ""
  }`;

  const inner = (
    <div className="flex items-start gap-2.5">
      {/* Checkbox / Avatar swap au hover */}
      <div className="relative size-7 shrink-0">
        <div className={`absolute inset-0 transition-opacity ${isChecked ? "opacity-100" : "opacity-0 group-hover:opacity-100"}`}>
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onToggleSelect();
            }}
            className="size-7 rounded inline-flex items-center justify-center hover:bg-bg-raised transition"
            aria-label={isChecked ? "Désélectionner" : "Sélectionner"}
          >
            <CheckIndicator state={isChecked ? "all" : "none"} />
          </button>
        </div>
        <div className={`absolute inset-0 transition-opacity ${isChecked ? "opacity-0" : "opacity-100 group-hover:opacity-0"}`}>
          <Avatar name={senderName} email={senderEmail} size="sm" />
        </div>
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-baseline gap-2">
          <span className={`text-xs truncate ${isUnread ? "font-semibold text-fg-primary" : "text-fg-secondary"}`}>
            {senderName}
          </span>
          {isDraft ? (
            <span className="text-[9px] uppercase tracking-wider font-mono text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded">
              Brouillon
            </span>
          ) : null}
          <span className="text-[10px] text-fg-tertiary font-mono ml-auto shrink-0">
            {formatDate(t.last_message_at)}
          </span>
        </div>
        <div className={`text-xs truncate mt-0.5 ${isUnread ? "font-medium text-fg-primary" : "text-fg-secondary"}`}>
          {t.subject}
        </div>
        <div className="text-[11px] text-fg-tertiary truncate mt-0.5">
          {(t.last_message_preview ?? "").slice(0, 80)}
        </div>
      </div>
      {!isDraft ? (
        <div className="flex flex-col items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onToggleStar(t.id, t.is_starred);
            }}
            className="p-1 rounded text-fg-tertiary hover:text-amber-500 transition"
            aria-label={t.is_starred ? "Retirer du suivi" : "Suivre"}
          >
            <Star className={`size-3.5 ${t.is_starred ? "fill-amber-400 text-amber-500" : ""}`} />
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onToggleRead(t.id, isUnread);
            }}
            className="p-1 rounded text-fg-tertiary hover:text-accent-brand transition opacity-0 group-hover:opacity-100"
            aria-label={isUnread ? "Marquer comme lu" : "Marquer comme non lu"}
            title={isUnread ? "Marquer comme lu" : "Marquer comme non lu"}
          >
            {isUnread ? <MailOpen className="size-3.5" /> : <Mail className="size-3.5" />}
          </button>
        </div>
      ) : null}
    </div>
  );

  return (
    <li className="relative group" data-row-idx={rowIdx}>
      {isDraft && t.draft_message_id ? (
        <button
          type="button"
          onClick={() => onOpenDraft(t.draft_message_id!)}
          className={rowClasses}
          disabled={isLoading}
        >
          {inner}
        </button>
      ) : (
        <Link
          href={`/admin/mail/thread/${t.id}?from=${folder}`}
          className={rowClasses}
        >
          {inner}
        </Link>
      )}
    </li>
  );
}

function CheckIndicator({ state }: { state: "all" | "partial" | "none" }) {
  if (state === "all") {
    return (
      <span className="inline-flex items-center justify-center size-4 rounded bg-accent-brand text-white">
        <Check className="size-3" />
      </span>
    );
  }
  if (state === "partial") {
    return (
      <span className="inline-flex items-center justify-center size-4 rounded bg-accent-brand text-white">
        <span className="block w-2 h-0.5 bg-white" />
      </span>
    );
  }
  return <span className="inline-block size-4 rounded border border-border-subtle" />;
}

function BulkBtn({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={label}
      aria-label={label}
      className="p-1.5 rounded-md hover:bg-white text-fg-secondary hover:text-fg-primary transition"
    >
      {children}
    </button>
  );
}
