"use client";

import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import type { MailContact } from "@/lib/mail-db";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export type Recipient = {
  email: string;
  name?: string | null;
};

function parseRecipient(s: string): Recipient | null {
  const t = s.trim();
  if (!t) return null;
  const m = t.match(/^\s*"?([^"<]+?)"?\s*<\s*([^>\s]+)\s*>\s*$/);
  if (m && EMAIL_REGEX.test(m[2])) return { email: m[2].toLowerCase(), name: m[1].trim() };
  if (EMAIL_REGEX.test(t)) return { email: t.toLowerCase(), name: null };
  return null;
}

export function RecipientInput({
  value,
  onChange,
  label,
  placeholder,
  autoFocus,
}: {
  value: string;
  onChange: (next: string) => void;
  label: string;
  placeholder?: string;
  autoFocus?: boolean;
}) {
  // Le state interne est dérivé de la string `value` partagée avec le parent.
  // On affiche les emails parsables comme chips, et le reste comme texte editable.
  const recipients: Recipient[] = [];
  const segments = value.split(/[,;]+/);
  let pending = "";
  segments.forEach((seg, idx) => {
    const r = parseRecipient(seg);
    if (r && idx < segments.length - 1) {
      recipients.push(r);
    } else if (r && idx === segments.length - 1) {
      // Le dernier segment est-il "déjà committé" (terminé par , ou ; à la fin du value) ?
      const trailingPunct = /[,;]\s*$/.test(value);
      if (trailingPunct) recipients.push(r);
      else pending = seg;
    } else {
      // Last unparsable = pending
      if (idx === segments.length - 1) pending = seg;
    }
  });

  const inputRef = useRef<HTMLInputElement>(null);
  const [showSuggest, setShowSuggest] = useState(false);
  const [suggestions, setSuggestions] = useState<MailContact[]>([]);
  const [activeIdx, setActiveIdx] = useState(0);
  const debounceRef = useRef<number | null>(null);

  // Fetch suggestions debounced
  useEffect(() => {
    const trimmed = pending.trim();
    if (!showSuggest) return;
    if (debounceRef.current) window.clearTimeout(debounceRef.current);
    debounceRef.current = window.setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/admin/mail/contacts?q=${encodeURIComponent(trimmed)}`,
          { cache: "no-store" },
        );
        if (!res.ok) return;
        const data = (await res.json()) as { contacts: MailContact[] };
        setSuggestions(data.contacts);
        setActiveIdx(0);
      } catch {
        setSuggestions([]);
      }
    }, 150);
    return () => {
      if (debounceRef.current) window.clearTimeout(debounceRef.current);
    };
  }, [pending, showSuggest]);

  function commitChip(text: string) {
    const r = parseRecipient(text);
    if (!r) return;
    const newValue = [...recipients, r].map(formatRecipient).join(", ") + ", ";
    onChange(newValue);
  }

  function selectSuggestion(c: MailContact) {
    const newValue = [...recipients, { email: c.email, name: c.name }].map(formatRecipient).join(", ") + ", ";
    onChange(newValue);
    setShowSuggest(false);
    inputRef.current?.focus();
  }

  function removeChip(idx: number) {
    const next = recipients.filter((_, i) => i !== idx);
    const trail = pending ? pending : "";
    onChange(next.map(formatRecipient).join(", ") + (next.length > 0 ? ", " : "") + trail);
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter" || e.key === "Tab" || e.key === ",") {
      if (showSuggest && suggestions[activeIdx]) {
        e.preventDefault();
        selectSuggestion(suggestions[activeIdx]);
        return;
      }
      if (pending.trim()) {
        e.preventDefault();
        commitChip(pending);
      }
    } else if (e.key === "Backspace" && pending === "" && recipients.length > 0) {
      e.preventDefault();
      removeChip(recipients.length - 1);
    } else if (e.key === "ArrowDown" && showSuggest) {
      e.preventDefault();
      setActiveIdx((i) => Math.min(i + 1, suggestions.length - 1));
    } else if (e.key === "ArrowUp" && showSuggest) {
      e.preventDefault();
      setActiveIdx((i) => Math.max(i - 1, 0));
    } else if (e.key === "Escape") {
      setShowSuggest(false);
    }
  }

  function handleBlur() {
    // Délai pour permettre clic sur suggestion
    setTimeout(() => setShowSuggest(false), 150);
    if (pending.trim()) {
      const r = parseRecipient(pending);
      if (r) commitChip(pending);
    }
  }

  return (
    <div className="flex items-start gap-3 border-b border-border-subtle/30 pb-1.5 relative">
      <span className="text-[11px] text-fg-tertiary font-mono w-12 shrink-0 pt-1">{label}</span>
      <div className="flex-1 flex flex-wrap items-center gap-1 min-h-[28px]">
        {recipients.map((r, i) => (
          <span
            key={`${r.email}-${i}`}
            className="inline-flex items-center gap-1 bg-accent-brand/10 text-accent-brand text-[11px] font-medium px-2 py-0.5 rounded-full"
          >
            {r.name || r.email}
            <button
              type="button"
              onClick={() => removeChip(i)}
              className="hover:text-rose-600 -mr-0.5"
              aria-label={`Retirer ${r.email}`}
            >
              <X className="size-3" />
            </button>
          </span>
        ))}
        <input
          ref={inputRef}
          type="text"
          value={pending}
          onChange={(e) => {
            const newPart = e.target.value;
            const base = recipients.map(formatRecipient).join(", ");
            onChange(base + (recipients.length > 0 ? ", " : "") + newPart);
            setShowSuggest(true);
          }}
          onKeyDown={handleKeyDown}
          onFocus={() => setShowSuggest(true)}
          onBlur={handleBlur}
          autoFocus={autoFocus}
          placeholder={recipients.length === 0 ? placeholder : ""}
          className="flex-1 min-w-[120px] bg-transparent text-sm focus:outline-none"
        />
      </div>
      {showSuggest && suggestions.length > 0 ? (
        <div className="absolute left-12 right-0 top-full mt-1 z-30 bg-white border border-border-subtle rounded-md shadow-lg max-h-64 overflow-y-auto">
          {suggestions.map((c, i) => {
            const active = i === activeIdx;
            return (
              <button
                type="button"
                key={c.email}
                onMouseDown={(e) => {
                  e.preventDefault();
                  selectSuggestion(c);
                }}
                onMouseEnter={() => setActiveIdx(i)}
                className={`w-full text-left px-3 py-2 flex items-center gap-2 transition ${
                  active ? "bg-bg-raised" : "hover:bg-bg-raised/50"
                }`}
              >
                <div className="flex-1 min-w-0">
                  {c.name ? (
                    <div className="text-xs font-medium text-fg-primary truncate">{c.name}</div>
                  ) : null}
                  <div className="text-[11px] text-fg-tertiary truncate font-mono">{c.email}</div>
                </div>
                {c.send_count + c.recv_count > 1 ? (
                  <span className="text-[9px] text-fg-tertiary font-mono shrink-0">
                    ×{c.send_count + c.recv_count}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}

function formatRecipient(r: Recipient): string {
  return r.name ? `${r.name} <${r.email}>` : r.email;
}
