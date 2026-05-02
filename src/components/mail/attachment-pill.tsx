"use client";

import { Paperclip, FileText, ImageIcon, FileArchive, Download } from "lucide-react";

function iconFor(mime: string | null) {
  if (!mime) return Paperclip;
  if (mime.startsWith("image/")) return ImageIcon;
  if (mime.includes("pdf") || mime.includes("text")) return FileText;
  if (mime.includes("zip") || mime.includes("rar") || mime.includes("7z")) return FileArchive;
  return Paperclip;
}

function fmtSize(bytes: number | null): string {
  if (bytes === null || bytes === undefined) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export function AttachmentPill({
  id,
  filename,
  mime,
  size,
  removable,
  onRemove,
}: {
  id: string;
  filename: string;
  mime: string | null;
  size: number | null;
  removable?: boolean;
  onRemove?: () => void;
}) {
  const Icon = iconFor(mime);
  return (
    <div className="inline-flex items-center gap-2 rounded-lg border border-border-subtle bg-white pr-2 pl-3 py-1.5 text-sm max-w-full">
      <Icon className="size-4 text-fg-tertiary shrink-0" />
      <span className="truncate text-fg-primary text-xs font-medium" title={filename}>
        {filename}
      </span>
      <span className="text-[10px] text-fg-tertiary font-mono">{fmtSize(size)}</span>
      <a
        href={`/api/admin/mail/attachments/${id}/download`}
        className="ml-1 inline-flex items-center justify-center size-6 rounded-md hover:bg-bg-raised text-fg-secondary"
        aria-label={`Télécharger ${filename}`}
      >
        <Download className="size-3.5" />
      </a>
      {removable ? (
        <button
          type="button"
          onClick={onRemove}
          className="inline-flex items-center justify-center size-6 rounded-md hover:bg-rose-50 text-fg-tertiary hover:text-rose-600"
          aria-label="Retirer"
        >
          ×
        </button>
      ) : null}
    </div>
  );
}
