"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Link from "@tiptap/extension-link";
import {
  Paperclip, Send, X, Bold, Italic, List, ListOrdered, Link as LinkIcon, Loader2,
  Maximize2, Minimize2, PanelRightOpen, Trash2, FileUp,
} from "lucide-react";
import { toast } from "sonner";
import { Dialog as DialogPrim } from "@base-ui/react/dialog";
import { AttachmentPill } from "@/components/mail/attachment-pill";
import { RecipientInput } from "@/components/mail/recipient-input";
import { useCompose, type ComposeSize } from "@/components/mail/compose-context";

type Att = {
  id: string;
  filename: string;
  mimeType: string;
  size: number;
};

const SIZE_KEY = "mailbox_compose_size";
import { MAILBOX_CONFIG } from "@/lib/mailbox-config";
const OWN_ADDR = MAILBOX_CONFIG.ownAddress;

function loadInitialSize(): ComposeSize {
  if (typeof window === "undefined") return "centered";
  const v = localStorage.getItem(SIZE_KEY);
  if (v === "side" || v === "centered" || v === "fullscreen") return v;
  return "centered";
}

export function ComposeModal() {
  const router = useRouter();
  const compose = useCompose();
  const open = compose.state.open;

  const fileInputRef = useRef<HTMLInputElement>(null);
  const dropZoneRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<ComposeSize>(() => loadInitialSize());
  const [to, setTo] = useState("");
  const [cc, setCc] = useState("");
  const [showCc, setShowCc] = useState(false);
  const [bcc, setBcc] = useState("");
  const [showBcc, setShowBcc] = useState(false);
  const [subject, setSubject] = useState("");
  const [attachments, setAttachments] = useState<Att[]>([]);
  const [uploading, setUploading] = useState(false);
  const [sending, setSending] = useState(false);
  const [draftId, setDraftId] = useState<string | null>(null);
  const [lastSavedAt, setLastSavedAt] = useState<Date | null>(null);
  const [savingNow, setSavingNow] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  // pour reply / forward
  const [replyToMessageId, setReplyToMessageId] = useState<string | null>(null);
  const [replyToReferences, setReplyToReferences] = useState<string[]>([]);
  const [threadId, setThreadId] = useState<string | null>(null);

  const editor = useEditor({
    extensions: [
      StarterKit.configure({}),
      Link.configure({ openOnClick: false, autolink: true }),
    ],
    content: "",
    immediatelyRender: false,
    editorProps: {
      attributes: {
        class:
          "prose prose-sm max-w-none focus:outline-none min-h-[240px] py-3 text-fg-primary",
      },
    },
  });

  function changeSize(next: ComposeSize) {
    setSize(next);
    try {
      localStorage.setItem(SIZE_KEY, next);
    } catch {
      // noop
    }
  }

  function resetState() {
    setTo("");
    setCc("");
    setShowCc(false);
    setBcc("");
    setShowBcc(false);
    setSubject("");
    setAttachments([]);
    setDraftId(null);
    setLastSavedAt(null);
    setReplyToMessageId(null);
    setReplyToReferences([]);
    setThreadId(null);
    editor?.commands.setContent("");
  }

  // Hydrate state when opening based on context state
  useEffect(() => {
    if (!open || !editor) return;
    resetState();

    const s = compose.state;
    if (!s.open) return;

    if (s.mode === "new") {
      // état déjà reset
      return;
    }

    if (s.mode === "draft") {
      const d = s.draft;
      setDraftId(d.id);
      setThreadId(d.threadId);
      setTo(d.to.join(", "));
      setCc(d.cc.join(", "));
      setBcc(d.bcc.join(", "));
      setShowCc(d.cc.length > 0);
      setShowBcc(d.bcc.length > 0);
      setSubject(d.subject);
      setReplyToMessageId(d.replyToMessageId);
      setReplyToReferences(d.replyToReferences);
      const html = d.html ?? (d.text ? `<p>${escapeHtml(d.text).replace(/\n/g, "<br/>")}</p>` : "");
      editor.commands.setContent(html);
      return;
    }

    // reply / replyAll / forward
    const { thread, replyToMessage } = s;
    setThreadId(thread.id);
    const subjBase = thread.subject.replace(/^(re|fwd|fw|tr)\s*:\s*/i, "");
    const newSubject = s.mode === "forward" ? `Fwd: ${subjBase}` : `Re: ${subjBase}`;
    let recipients: string[];
    if (s.mode === "reply") {
      recipients = [replyToMessage.from_addr];
    } else if (s.mode === "replyAll") {
      const all = new Set<string>([
        replyToMessage.from_addr,
        ...replyToMessage.to_addrs,
        ...replyToMessage.cc_addrs,
      ]);
      all.delete(OWN_ADDR);
      recipients = Array.from(all);
    } else {
      recipients = [];
    }
    setTo(recipients.join(", "));
    setSubject(newSubject);
    setReplyToMessageId(replyToMessage.message_id);
    setReplyToReferences(
      [...(replyToMessage.refs ?? []), replyToMessage.message_id].filter(Boolean) as string[],
    );

    const quotedDate = new Date(replyToMessage.received_at).toLocaleString("fr-FR");
    const quotedHtml =
      s.mode === "forward"
        ? `<p>---------- Message transféré ----------</p><p><strong>De :</strong> ${escapeHtml(
            replyToMessage.from_name ?? replyToMessage.from_addr,
          )} &lt;${replyToMessage.from_addr}&gt;<br/><strong>Date :</strong> ${quotedDate}<br/><strong>Objet :</strong> ${escapeHtml(
            replyToMessage.subject,
          )}<br/><strong>À :</strong> ${replyToMessage.to_addrs.join(", ")}</p><blockquote>${
            replyToMessage.body_html ?? `<p>${escapeHtml(replyToMessage.body_text ?? "")}</p>`
          }</blockquote>`
        : `<p></p><p></p><blockquote><p>Le ${quotedDate}, ${escapeHtml(
            replyToMessage.from_name ?? replyToMessage.from_addr,
          )} a écrit :</p>${
            replyToMessage.body_html ?? `<p>${escapeHtml(replyToMessage.body_text ?? "")}</p>`
          }</blockquote>`;
    editor.commands.setContent(quotedHtml);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, editor]);

  // Auto-save draft every 5s
  useEffect(() => {
    if (!open) return;
    const interval = setInterval(() => saveDraft(false), 5000);
    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, to, cc, bcc, subject, attachments, draftId]);

  async function saveDraft(notify = true): Promise<string | null> {
    if (!editor) return null;
    const html = editor.getHTML();
    const text = editor.getText();
    const hasContent = to.trim() || subject.trim() || (text.trim() && text.trim() !== "");
    if (!hasContent) return null;
    setSavingNow(true);
    try {
      const res = await fetch("/api/admin/mail/drafts", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          id: draftId ?? undefined,
          to: parseAddrs(to),
          cc: parseAddrs(cc),
          bcc: parseAddrs(bcc),
          subject,
          html,
          text,
          threadId: threadId ?? undefined,
          replyToMessageId: replyToMessageId ?? undefined,
          replyToReferences: replyToReferences.length ? replyToReferences : undefined,
        }),
      });
      if (!res.ok) throw new Error(`status ${res.status}`);
      const data = (await res.json()) as { id?: string; threadId?: string };
      if (data.id) setDraftId(data.id);
      if (data.threadId && !threadId) setThreadId(data.threadId);
      setLastSavedAt(new Date());
      if (notify) toast.success("Brouillon enregistré");
      return data.id ?? null;
    } catch {
      if (notify) toast.error("Échec sauvegarde brouillon");
      return null;
    } finally {
      setSavingNow(false);
    }
  }

  async function handleSend() {
    if (!editor) return;
    const toList = parseAddrs(to);
    if (toList.length === 0) {
      toast.error("Au moins un destinataire requis");
      return;
    }
    if (!subject.trim()) {
      const ok = window.confirm("Envoyer sans objet ?");
      if (!ok) return;
    }
    setSending(true);
    try {
      const res = await fetch("/api/admin/mail/send", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          to: toList,
          cc: parseAddrs(cc),
          bcc: parseAddrs(bcc),
          subject,
          html: editor.getHTML(),
          text: editor.getText(),
          threadId: threadId ?? undefined,
          replyToMessageId: replyToMessageId ?? undefined,
          replyToReferences: replyToReferences.length ? replyToReferences : undefined,
          attachmentIds: attachments.map((a) => a.id),
          draftId: draftId ?? undefined,
          delaySeconds: 5,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        threadId?: string;
        messageId?: string;
        cancelable?: boolean;
        error?: string;
      };
      if (!data.ok) throw new Error(data.error ?? "send_failed");

      // Toast avec bouton "Annuler" pendant 5s
      const localId = data.messageId;
      toast.success("Message envoyé", {
        description: data.cancelable ? "Tu peux encore l'annuler pendant 5 secondes" : undefined,
        duration: 5000,
        action: data.cancelable && localId
          ? {
              label: "Annuler",
              onClick: async () => {
                try {
                  const cancelRes = await fetch(
                    `/api/admin/mail/cancel-send/${localId}`,
                    { method: "POST" },
                  );
                  if (!cancelRes.ok) {
                    const err = (await cancelRes.json()) as { error?: string };
                    if (err.error === "already_sent") {
                      toast.warning("Trop tard — le message est déjà parti");
                    } else {
                      toast.error("Annulation échouée");
                    }
                    return;
                  }
                  toast.success("Envoi annulé");
                  router.refresh();
                } catch {
                  toast.error("Annulation échouée");
                }
              },
            }
          : undefined,
      });

      compose.close();
      if (data.threadId) router.push(`/admin/mail/thread/${data.threadId}`);
      else router.refresh();
    } catch (err) {
      toast.error("Échec de l'envoi : " + (err as Error).message);
    } finally {
      setSending(false);
    }
  }

  async function handleFiles(files: FileList | null) {
    if (!files || files.length === 0) return;
    setUploading(true);
    try {
      for (const file of Array.from(files)) {
        const fd = new FormData();
        fd.append("file", file);
        const res = await fetch("/api/admin/mail/attachments/upload", {
          method: "POST",
          body: fd,
        });
        const data = (await res.json()) as Att & { ok?: boolean; error?: string };
        if (data.ok) {
          setAttachments((prev) => [
            ...prev,
            { id: data.id, filename: data.filename, mimeType: data.mimeType, size: data.size },
          ]);
          toast.success(`${file.name} attaché`);
        } else {
          toast.error(`Échec upload : ${file.name}`);
        }
      }
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  async function handleDiscard() {
    if (draftId) {
      await fetch(`/api/admin/mail/drafts/${draftId}`, { method: "DELETE" });
      setDraftId(null);
    }
    setAttachments([]);
    compose.close();
    router.refresh();
  }

  // Drag & drop handlers
  function onDragOver(e: React.DragEvent) {
    if (e.dataTransfer.types.includes("Files")) {
      e.preventDefault();
      setDragOver(true);
    }
  }
  function onDragLeave(e: React.DragEvent) {
    if (e.target === dropZoneRef.current) setDragOver(false);
  }
  function onDrop(e: React.DragEvent) {
    e.preventDefault();
    setDragOver(false);
    if (e.dataTransfer.files?.length) handleFiles(e.dataTransfer.files);
  }

  // Position classes by size
  const popupClasses =
    size === "fullscreen"
      ? "fixed inset-3 sm:inset-6 rounded-xl"
      : size === "centered"
        ? "fixed top-[8vh] left-1/2 -translate-x-1/2 w-[min(900px,92vw)] h-[84vh] rounded-xl"
        : "fixed inset-y-0 right-0 w-full sm:max-w-2xl rounded-l-xl rounded-r-none";

  const sizeMode = compose.state.open ? compose.state.mode : "new";
  const headerLabel =
    sizeMode === "draft"
      ? "Modifier le brouillon"
      : sizeMode === "reply"
        ? "Répondre"
        : sizeMode === "replyAll"
          ? "Répondre à tous"
          : sizeMode === "forward"
            ? "Transférer"
            : "Nouveau message";

  return (
    <DialogPrim.Root open={open} onOpenChange={(v: boolean) => (v ? null : compose.close())}>
      <DialogPrim.Portal>
        <DialogPrim.Backdrop className="fixed inset-0 z-40 bg-fg-primary/15 supports-backdrop-filter:backdrop-blur-[1px] data-ending-style:opacity-0 data-starting-style:opacity-0 transition-opacity duration-150" />
        <DialogPrim.Popup
          className={`z-50 flex flex-col bg-white shadow-2xl border border-border-subtle overflow-hidden text-sm ${popupClasses} data-ending-style:opacity-0 data-starting-style:opacity-0 transition-opacity duration-150`}
        >
          {/* Header */}
          <header className="flex items-center justify-between px-5 py-3 border-b border-border-subtle bg-bg-elevated shrink-0">
            <DialogPrim.Title className="font-serif text-base text-fg-primary">{headerLabel}</DialogPrim.Title>
            <div className="flex items-center gap-0.5">
              <SizeBtn active={size === "side"} onClick={() => changeSize("side")} label="Mode côté"><PanelRightOpen className="size-4" /></SizeBtn>
              <SizeBtn active={size === "centered"} onClick={() => changeSize("centered")} label="Mode centré"><Minimize2 className="size-4" /></SizeBtn>
              <SizeBtn active={size === "fullscreen"} onClick={() => changeSize("fullscreen")} label="Plein écran"><Maximize2 className="size-4" /></SizeBtn>
              <button
                type="button"
                onClick={compose.close}
                className="ml-1 p-1.5 rounded-md hover:bg-bg-raised text-fg-secondary"
                aria-label="Fermer"
              >
                <X className="size-4" />
              </button>
            </div>
          </header>

          {/* Body — drop zone */}
          <div
            ref={dropZoneRef}
            onDragOver={onDragOver}
            onDragLeave={onDragLeave}
            onDrop={onDrop}
            className="flex-1 overflow-y-auto flex flex-col relative"
          >
            {/* Drop overlay */}
            {dragOver ? (
              <div className="absolute inset-0 z-10 bg-accent-brand/10 border-2 border-dashed border-accent-brand rounded-lg flex items-center justify-center pointer-events-none">
                <div className="text-center">
                  <FileUp className="size-10 text-accent-brand mx-auto mb-2" />
                  <p className="text-sm font-medium text-accent-brand">Déposer le fichier pour l&apos;attacher</p>
                </div>
              </div>
            ) : null}

            {/* Address fields */}
            <div className="px-5 pt-4 flex flex-col gap-2 border-b border-border-subtle pb-3">
              <div className="relative">
                <RecipientInput
                  label="À"
                  value={to}
                  onChange={setTo}
                  placeholder="email@exemple.com"
                />
                <div className="absolute right-0 top-0 flex items-center gap-2 text-[11px] pt-1">
                  {!showCc && (
                    <button
                      type="button"
                      onClick={() => setShowCc(true)}
                      className="text-fg-tertiary hover:text-fg-primary"
                    >
                      Cc
                    </button>
                  )}
                  {!showBcc && (
                    <button
                      type="button"
                      onClick={() => setShowBcc(true)}
                      className="text-fg-tertiary hover:text-fg-primary"
                    >
                      Cci
                    </button>
                  )}
                </div>
              </div>
              {showCc ? (
                <RecipientInput label="Cc" value={cc} onChange={setCc} />
              ) : null}
              {showBcc ? (
                <RecipientInput label="Cci" value={bcc} onChange={setBcc} />
              ) : null}
              <FieldRow label="Objet">
                <input
                  type="text"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className="flex-1 bg-transparent text-sm focus:outline-none"
                />
              </FieldRow>
            </div>

            {/* Toolbar */}
            <div className="flex items-center gap-1 px-5 py-2 border-b border-border-subtle bg-white">
              <ToolbarBtn
                active={editor?.isActive("bold")}
                onClick={() => editor?.chain().focus().toggleBold().run()}
                label="Gras (Ctrl+B)"
              >
                <Bold className="size-3.5" />
              </ToolbarBtn>
              <ToolbarBtn
                active={editor?.isActive("italic")}
                onClick={() => editor?.chain().focus().toggleItalic().run()}
                label="Italique (Ctrl+I)"
              >
                <Italic className="size-3.5" />
              </ToolbarBtn>
              <ToolbarBtn
                active={editor?.isActive("bulletList")}
                onClick={() => editor?.chain().focus().toggleBulletList().run()}
                label="Liste"
              >
                <List className="size-3.5" />
              </ToolbarBtn>
              <ToolbarBtn
                active={editor?.isActive("orderedList")}
                onClick={() => editor?.chain().focus().toggleOrderedList().run()}
                label="Liste numérotée"
              >
                <ListOrdered className="size-3.5" />
              </ToolbarBtn>
              <ToolbarBtn
                active={editor?.isActive("link")}
                onClick={() => {
                  const url = window.prompt("URL :");
                  if (url) editor?.chain().focus().toggleLink({ href: url }).run();
                }}
                label="Lien"
              >
                <LinkIcon className="size-3.5" />
              </ToolbarBtn>
            </div>

            {/* Editor */}
            <div className="flex-1 px-5">
              <EditorContent editor={editor} />
            </div>

            {/* Attachments */}
            {attachments.length > 0 ? (
              <div className="px-5 py-3 border-t border-border-subtle flex flex-wrap gap-2">
                {attachments.map((a) => (
                  <AttachmentPill
                    key={a.id}
                    id={a.id}
                    filename={a.filename}
                    mime={a.mimeType}
                    size={a.size}
                    removable
                    onRemove={() => setAttachments((prev) => prev.filter((x) => x.id !== a.id))}
                  />
                ))}
              </div>
            ) : null}
          </div>

          {/* Footer */}
          <footer className="flex items-center gap-2 px-5 py-3 border-t border-border-subtle bg-bg-elevated shrink-0">
            <button
              type="button"
              onClick={handleSend}
              disabled={sending}
              className="inline-flex items-center gap-2 px-5 py-2 rounded-md bg-accent-brand text-white font-medium text-sm hover:brightness-110 disabled:opacity-50 transition"
            >
              {sending ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
              Envoyer
            </button>
            <input
              ref={fileInputRef}
              type="file"
              multiple
              onChange={(e) => handleFiles(e.target.files)}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploading}
              className="p-2 rounded-md hover:bg-bg-raised text-fg-secondary transition"
              title="Joindre un fichier"
              aria-label="Joindre un fichier"
            >
              {uploading ? <Loader2 className="size-4 animate-spin" /> : <Paperclip className="size-4" />}
            </button>

            <span className="ml-auto text-[11px] text-fg-tertiary font-mono select-none">
              {savingNow ? (
                <span className="inline-flex items-center gap-1.5"><Loader2 className="size-3 animate-spin" /> Enregistrement…</span>
              ) : lastSavedAt ? (
                `Enregistré à ${formatTime(lastSavedAt)}`
              ) : (
                "Brouillon non sauvegardé"
              )}
            </span>

            <button
              type="button"
              onClick={() => saveDraft(true)}
              className="text-xs text-fg-tertiary hover:text-fg-primary transition"
            >
              Enregistrer
            </button>
            <button
              type="button"
              onClick={handleDiscard}
              className="inline-flex items-center gap-1.5 text-xs text-fg-tertiary hover:text-rose-600 transition"
              title="Supprimer le brouillon"
            >
              <Trash2 className="size-3.5" />
              Supprimer
            </button>
          </footer>
        </DialogPrim.Popup>
      </DialogPrim.Portal>
    </DialogPrim.Root>
  );
}

function FieldRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3 border-b border-border-subtle/30 pb-1.5">
      <span className="text-[11px] text-fg-tertiary font-mono w-12 shrink-0">{label}</span>
      {children}
    </div>
  );
}

function ToolbarBtn({
  active,
  onClick,
  label,
  children,
}: {
  active?: boolean;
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
      className={`p-1.5 rounded-md transition ${
        active ? "bg-accent-brand/10 text-accent-brand" : "text-fg-secondary hover:bg-bg-raised"
      }`}
    >
      {children}
    </button>
  );
}

function SizeBtn({
  active,
  onClick,
  label,
  children,
}: {
  active?: boolean;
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
      className={`p-1.5 rounded-md transition ${
        active ? "bg-accent-brand/15 text-accent-brand" : "text-fg-secondary hover:bg-bg-raised"
      }`}
    >
      {children}
    </button>
  );
}

function parseAddrs(input: string): string[] {
  return input
    .split(/[,;\s]+/)
    .map((s) => s.trim().toLowerCase())
    .filter((s) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s));
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatTime(d: Date): string {
  return d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
}
