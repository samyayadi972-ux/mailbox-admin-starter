"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Star,
  Archive,
  Trash2,
  Reply,
  CornerUpRight,
  ChevronDown,
  ChevronUp,
  RotateCcw,
  Send,
  Loader2,
  Maximize2,
} from "lucide-react";
import { toast } from "sonner";
import { Avatar } from "@/components/mail/avatar";
import { AttachmentPill } from "@/components/mail/attachment-pill";
import { useCompose } from "@/components/mail/compose-context";
import { useMailShortcuts } from "@/components/mail/use-mail-shortcuts";
import type { MailMessage, MailAttachment, MailThread } from "@/lib/mail-db";
import { sanitizeMailHtml } from "@/lib/mail-sanitize";
import { MAILBOX_CONFIG } from "@/lib/mailbox-config";

type MessageWithAtts = MailMessage & { attachments: MailAttachment[] };

export function ThreadView({
  thread,
  messages,
}: {
  thread: MailThread;
  messages: MessageWithAtts[];
}) {
  const router = useRouter();
  const compose = useCompose();
  const [expanded, setExpanded] = useState<Record<string, boolean>>(() => {
    const last = messages[messages.length - 1];
    return last ? { [last.id]: true } : {};
  });

  // Auto mark-read au mount
  const didAutoRead = useRef(false);
  useEffect(() => {
    if (didAutoRead.current) return;
    didAutoRead.current = true;
    const unread = messages.filter((m) => m.direction === "in" && !m.read_at);
    if (unread.length === 0) return;
    fetch(`/api/admin/mail/threads/${thread.id}/read-all`, {
      method: "POST",
    }).then(() => router.refresh());
  }, [thread.id, messages, router]);

  async function action(path: string, successMsg: string, body?: object) {
    try {
      const res = await fetch(path, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: body ? JSON.stringify(body) : undefined,
      });
      if (!res.ok) throw new Error();
      toast.success(successMsg);
      router.refresh();
    } catch {
      toast.error("Action échouée");
    }
  }

  const lastMessage = messages[messages.length - 1] ?? null;

  // Raccourcis clavier sur la page thread
  const threadShortcuts = useMemo(
    () => ({
      r: () => {
        if (lastMessage && lastMessage.direction !== "draft") {
          compose.open({ mode: "reply", thread, replyToMessage: lastMessage });
        }
      },
      a: () => {
        if (lastMessage && lastMessage.direction !== "draft") {
          compose.open({ mode: "replyAll", thread, replyToMessage: lastMessage });
        }
      },
      f: () => {
        if (lastMessage && lastMessage.direction !== "draft") {
          compose.open({ mode: "forward", thread, replyToMessage: lastMessage });
        }
      },
      e: async () => {
        await action(
          `/api/admin/mail/threads/${thread.id}/archive`,
          thread.is_archived ? "Désarchivée" : "Archivée",
          { archived: !thread.is_archived },
        );
        router.push("/admin/mail");
      },
      "#": async () => {
        await action(
          `/api/admin/mail/threads/${thread.id}/trash`,
          "Envoyé à la corbeille",
          { trashed: true },
        );
        router.push("/admin/mail");
      },
      s: () =>
        action(
          `/api/admin/mail/threads/${thread.id}/star`,
          thread.is_starred ? "Suivi retiré" : "Conversation suivie",
          { starred: !thread.is_starred },
        ),
      u: async () => {
        const isUnread = thread.unread_count > 0;
        const path = isUnread ? "read-all" : "mark-unread";
        await action(
          `/api/admin/mail/threads/${thread.id}/${path}`,
          isUnread ? "Marqué comme lu" : "Marqué comme non lu",
        );
      },
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [thread.id, thread.is_archived, thread.is_starred, thread.unread_count, lastMessage?.id],
  );
  useMailShortcuts(threadShortcuts);

  return (
    <>
      <div className="flex-1 min-w-0 flex flex-col bg-bg-base overflow-hidden">
        {/* Header */}
        <header className="px-6 py-4 border-b border-border-subtle bg-white flex items-start gap-4">
          <div className="flex-1 min-w-0">
            <h1 className="font-serif text-xl text-fg-primary leading-tight truncate">
              {thread.subject}
            </h1>
            <div className="mt-1 flex flex-wrap gap-1.5">
              {thread.participants.slice(0, 5).map((p) => (
                <span
                  key={p}
                  className="inline-flex items-center gap-1.5 text-[11px] text-fg-secondary bg-bg-raised px-2 py-0.5 rounded-full"
                >
                  {p}
                </span>
              ))}
              {thread.participants.length > 5 ? (
                <span className="text-[11px] text-fg-tertiary px-2 py-0.5">
                  +{thread.participants.length - 5}
                </span>
              ) : null}
            </div>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <IconBtn
              onClick={() =>
                action(
                  `/api/admin/mail/threads/${thread.id}/star`,
                  thread.is_starred ? "Suivi retiré" : "Conversation suivie",
                  { starred: !thread.is_starred },
                )
              }
              label={thread.is_starred ? "Retirer du suivi" : "Suivre"}
            >
              <Star
                className={`size-4 ${thread.is_starred ? "fill-amber-400 text-amber-500" : ""}`}
              />
            </IconBtn>
            {thread.is_trashed ? (
              <IconBtn
                onClick={async () => {
                  await action(
                    `/api/admin/mail/threads/${thread.id}/trash`,
                    "Conversation restaurée",
                    { trashed: false },
                  );
                  router.push("/admin/mail/trash");
                }}
                label="Restaurer"
              >
                <RotateCcw className="size-4" />
              </IconBtn>
            ) : (
              <>
                <IconBtn
                  onClick={async () => {
                    await action(
                      `/api/admin/mail/threads/${thread.id}/archive`,
                      thread.is_archived ? "Désarchivée" : "Archivée",
                      { archived: !thread.is_archived },
                    );
                    router.push("/admin/mail");
                  }}
                  label={thread.is_archived ? "Désarchiver" : "Archiver"}
                >
                  <Archive className="size-4" />
                </IconBtn>
                <IconBtn
                  onClick={async () => {
                    await action(
                      `/api/admin/mail/threads/${thread.id}/trash`,
                      "Envoyé à la corbeille",
                      { trashed: true },
                    );
                    router.push("/admin/mail");
                  }}
                  label="Mettre à la corbeille"
                >
                  <Trash2 className="size-4" />
                </IconBtn>
              </>
            )}
          </div>
        </header>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto px-6 py-6 flex flex-col gap-3">
          {messages.map((m) => (
            <MessageCard
              key={m.id}
              message={m}
              expanded={Boolean(expanded[m.id])}
              onToggle={() =>
                setExpanded((prev) => ({ ...prev, [m.id]: !prev[m.id] }))
              }
            />
          ))}
        </div>

        {/* Inline quick reply */}
        {lastMessage && lastMessage.direction !== "draft" ? (
          <InlineReply thread={thread} replyToMessage={lastMessage} />
        ) : null}
      </div>
    </>
  );
}

function InlineReply({
  thread,
  replyToMessage,
}: {
  thread: MailThread;
  replyToMessage: MailMessage;
}) {
  const router = useRouter();
  const compose = useCompose();
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);

  async function send() {
    const body = text.trim();
    if (!body) return;
    setSending(true);
    try {
      const refs = [...(replyToMessage.refs ?? []), replyToMessage.message_id].filter(Boolean) as string[];
      const subjBase = thread.subject.replace(/^(re|fwd|fw|tr)\s*:\s*/i, "");
      const res = await fetch("/api/admin/mail/send", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          to: [replyToMessage.from_addr],
          subject: `Re: ${subjBase}`,
          text: body,
          html: `<p>${body.replace(/\n/g, "<br/>")}</p>`,
          threadId: thread.id,
          replyToMessageId: replyToMessage.message_id,
          replyToReferences: refs,
        }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!data.ok) throw new Error(data.error ?? "send_failed");
      toast.success("Réponse envoyée");
      setText("");
      router.refresh();
    } catch (err) {
      toast.error("Échec de l'envoi : " + (err as Error).message);
    } finally {
      setSending(false);
    }
  }

  function onKey(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
      e.preventDefault();
      send();
    }
  }

  return (
    <div className="border-t border-border-subtle bg-white">
      <div className="px-6 py-3 flex items-start gap-3">
        <Avatar name={MAILBOX_CONFIG.brandName} email={MAILBOX_CONFIG.ownAddress} size="md" />
        <div className="flex-1 flex flex-col gap-2">
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={onKey}
            placeholder={`Réponse rapide à ${replyToMessage.from_name || replyToMessage.from_addr}…`}
            rows={2}
            className="w-full resize-none px-3 py-2 text-sm rounded-md border border-border-subtle bg-bg-raised focus:bg-white focus:border-accent-brand/40 focus:ring-1 focus:ring-accent-brand/20 focus:outline-none transition"
          />
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={send}
              disabled={sending || !text.trim()}
              className="inline-flex items-center gap-2 px-4 py-1.5 rounded-md bg-accent-brand text-white text-sm font-medium hover:brightness-110 disabled:opacity-50 transition"
            >
              {sending ? <Loader2 className="size-3.5 animate-spin" /> : <Send className="size-3.5" />}
              Envoyer
              <span className="text-[10px] opacity-70 font-mono ml-1">⌘↵</span>
            </button>
            <button
              type="button"
              onClick={() => compose.open({ mode: "reply", thread, replyToMessage })}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-border-subtle hover:bg-bg-raised text-xs text-fg-secondary hover:text-fg-primary transition"
              title="Ouvrir l'éditeur complet"
            >
              <Maximize2 className="size-3" />
              Éditeur complet
            </button>
            {(replyToMessage.cc_addrs.length > 0 || replyToMessage.to_addrs.length > 1) && (
              <button
                type="button"
                onClick={() => compose.open({ mode: "replyAll", thread, replyToMessage })}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-border-subtle hover:bg-bg-raised text-xs text-fg-secondary hover:text-fg-primary transition"
              >
                <Reply className="size-3" />
                Répondre à tous
              </button>
            )}
            <button
              type="button"
              onClick={() => compose.open({ mode: "forward", thread, replyToMessage })}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-border-subtle hover:bg-bg-raised text-xs text-fg-secondary hover:text-fg-primary transition"
            >
              <CornerUpRight className="size-3" />
              Transférer
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function IconBtn({
  onClick,
  label,
  children,
}: {
  onClick: () => void;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={label}
      aria-label={label}
      className="p-2 rounded-md text-fg-secondary hover:bg-bg-raised hover:text-fg-primary transition-colors"
    >
      {children}
    </button>
  );
}

function MessageCard({
  message,
  expanded,
  onToggle,
}: {
  message: MessageWithAtts;
  expanded: boolean;
  onToggle: () => void;
}) {
  const compose = useCompose();
  const isOut = message.direction === "out";
  const isDraft = message.direction === "draft";
  const dateStr = new Date(message.received_at).toLocaleString("fr-FR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
  const html = message.body_html ? sanitizeMailHtml(message.body_html) : null;

  async function editDraft() {
    const res = await fetch(`/api/admin/mail/drafts/${message.id}`);
    if (!res.ok) return;
    const data = await res.json();
    compose.open({ mode: "draft", draft: data });
  }

  return (
    <article className="rounded-xl border border-border-subtle bg-white overflow-hidden">
      <button
        type="button"
        onClick={onToggle}
        className="w-full flex items-start gap-3 px-4 py-3 text-left hover:bg-bg-raised/50"
      >
        <Avatar name={message.from_name} email={message.from_addr} />
        <div className="flex-1 min-w-0">
          <div className="flex items-baseline gap-2">
            <span className="text-sm font-semibold text-fg-primary truncate">
              {message.from_name || message.from_addr}
              {isOut && <span className="ml-2 text-[10px] font-normal text-fg-tertiary">(envoyé)</span>}
              {isDraft && <span className="ml-2 text-[10px] font-normal text-amber-600">(brouillon)</span>}
            </span>
            <span className="ml-auto text-[11px] text-fg-tertiary font-mono shrink-0">
              {dateStr}
            </span>
          </div>
          <div className="text-[11px] text-fg-tertiary truncate">
            À : {message.to_addrs.join(", ")}
            {message.cc_addrs.length > 0 ? ` · Cc : ${message.cc_addrs.join(", ")}` : ""}
          </div>
          {!expanded ? (
            <div className="text-xs text-fg-secondary truncate mt-1">
              {(message.body_text ?? "").slice(0, 140)}
            </div>
          ) : null}
        </div>
        {expanded ? <ChevronUp className="size-4 text-fg-tertiary" /> : <ChevronDown className="size-4 text-fg-tertiary" />}
      </button>

      {expanded ? (
        <div className="px-5 pb-5 pt-1 border-t border-border-subtle/50">
          {html ? (
            <div
              className="mail-html prose prose-sm max-w-none text-fg-primary"
              // eslint-disable-next-line react/no-danger
              dangerouslySetInnerHTML={{ __html: html }}
            />
          ) : (
            <pre className="text-sm text-fg-primary whitespace-pre-wrap font-sans">
              {message.body_text}
            </pre>
          )}
          {message.attachments.length > 0 ? (
            <div className="mt-4 pt-4 border-t border-border-subtle/50 flex flex-wrap gap-2">
              {message.attachments.map((a) => (
                <AttachmentPill
                  key={a.id}
                  id={a.id}
                  filename={a.filename}
                  mime={a.mime_type}
                  size={a.size_bytes}
                />
              ))}
            </div>
          ) : null}
          {isDraft ? (
            <div className="mt-4 pt-4 border-t border-border-subtle/50 flex gap-2">
              <button
                type="button"
                onClick={editDraft}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-accent-brand text-white text-sm hover:brightness-110 transition"
              >
                Modifier et envoyer
              </button>
            </div>
          ) : null}
        </div>
      ) : null}
    </article>
  );
}
