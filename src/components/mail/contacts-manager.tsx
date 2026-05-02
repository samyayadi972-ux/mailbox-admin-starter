"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Trash2, Search, Check, X, Mail } from "lucide-react";
import { toast } from "sonner";
import { Avatar } from "@/components/mail/avatar";
import type { MailContact } from "@/lib/mail-db";

function timeAgo(iso: string): string {
  const d = new Date(iso);
  const diff = Date.now() - d.getTime();
  const day = 86400000;
  if (diff < day) return "aujourd'hui";
  if (diff < 2 * day) return "hier";
  if (diff < 7 * day) return `il y a ${Math.floor(diff / day)}j`;
  if (diff < 31 * day) return `il y a ${Math.floor(diff / (7 * day))}sem`;
  if (diff < 365 * day) return `il y a ${Math.floor(diff / (30 * day))}mois`;
  return `il y a ${Math.floor(diff / (365 * day))}an${diff > 2 * 365 * day ? "s" : ""}`;
}

export function ContactsManager({ initial }: { initial: MailContact[] }) {
  const router = useRouter();
  const [contacts, setContacts] = useState(initial);
  const [q, setQ] = useState("");
  const [editing, setEditing] = useState<string | null>(null);
  const [editName, setEditName] = useState("");

  const filtered = contacts.filter((c) => {
    if (!q.trim()) return true;
    const t = q.toLowerCase();
    return c.email.toLowerCase().includes(t) || (c.name ?? "").toLowerCase().includes(t);
  });

  async function save(email: string) {
    const trimmed = editName.trim();
    try {
      const res = await fetch(
        `/api/admin/mail/contacts/${encodeURIComponent(email)}`,
        {
          method: "PATCH",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ name: trimmed }),
        },
      );
      if (!res.ok) throw new Error();
      setContacts((prev) =>
        prev.map((c) => (c.email === email ? { ...c, name: trimmed || null } : c)),
      );
      setEditing(null);
      toast.success("Contact mis à jour");
    } catch {
      toast.error("Échec de la mise à jour");
    }
  }

  async function remove(email: string) {
    if (!window.confirm(`Supprimer ${email} de la liste de contacts ?`)) return;
    try {
      const res = await fetch(
        `/api/admin/mail/contacts/${encodeURIComponent(email)}`,
        { method: "DELETE" },
      );
      if (!res.ok) throw new Error();
      setContacts((prev) => prev.filter((c) => c.email !== email));
      toast.success("Contact supprimé");
    } catch {
      toast.error("Échec de la suppression");
    }
  }

  return (
    <div className="max-w-4xl">
      <div className="relative mb-5">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-fg-tertiary" />
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Rechercher par email ou nom"
          className="w-full pl-10 pr-3 py-2 text-sm rounded-md bg-bg-raised border border-transparent focus:border-accent-brand/40 focus:bg-white focus:outline-none transition"
        />
      </div>

      {filtered.length === 0 ? (
        <div className="text-center text-sm text-fg-tertiary py-12">
          {q ? "Aucun contact correspondant." : "Aucun contact pour le moment."}
        </div>
      ) : (
        <div className="border border-border-subtle rounded-lg overflow-hidden bg-white">
          <table className="w-full">
            <thead className="bg-bg-raised border-b border-border-subtle">
              <tr className="text-left text-[11px] uppercase tracking-wider text-fg-tertiary font-mono">
                <th className="px-4 py-2 font-normal">Contact</th>
                <th className="px-4 py-2 font-normal">Échanges</th>
                <th className="px-4 py-2 font-normal">Vu</th>
                <th className="px-4 py-2 font-normal text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle/50">
              {filtered.map((c) => (
                <tr key={c.email} className="hover:bg-bg-raised/30 transition">
                  <td className="px-4 py-2.5">
                    <div className="flex items-center gap-3">
                      <Avatar name={c.name} email={c.email} size="md" />
                      <div className="min-w-0">
                        {editing === c.email ? (
                          <div className="flex items-center gap-2">
                            <input
                              type="text"
                              value={editName}
                              onChange={(e) => setEditName(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === "Enter") save(c.email);
                                if (e.key === "Escape") setEditing(null);
                              }}
                              autoFocus
                              className="text-sm bg-bg-raised border border-accent-brand/40 px-2 py-1 rounded focus:outline-none"
                            />
                            <button
                              type="button"
                              onClick={() => save(c.email)}
                              className="p-1 rounded hover:bg-emerald-50 text-emerald-600"
                              aria-label="Enregistrer"
                            >
                              <Check className="size-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditing(null)}
                              className="p-1 rounded hover:bg-rose-50 text-rose-600"
                              aria-label="Annuler"
                            >
                              <X className="size-4" />
                            </button>
                          </div>
                        ) : (
                          <>
                            <div className="text-sm font-medium text-fg-primary truncate">
                              {c.name || <span className="text-fg-tertiary italic">(sans nom)</span>}
                            </div>
                            <div className="text-[11px] text-fg-tertiary truncate font-mono">
                              {c.email}
                            </div>
                          </>
                        )}
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-2.5 text-xs text-fg-secondary">
                    <span className="inline-flex items-center gap-1">
                      <span className="text-accent-brand font-medium">↑ {c.send_count}</span>
                      <span className="text-fg-tertiary">·</span>
                      <span className="font-medium">↓ {c.recv_count}</span>
                    </span>
                  </td>
                  <td className="px-4 py-2.5 text-xs text-fg-tertiary font-mono">
                    {timeAgo(c.last_seen_at)}
                  </td>
                  <td className="px-4 py-2.5 text-right">
                    <div className="inline-flex items-center gap-0.5">
                      <button
                        type="button"
                        onClick={() => {
                          router.push(
                            `/admin/mail?q=${encodeURIComponent(c.email)}`,
                          );
                        }}
                        className="p-1.5 rounded text-fg-tertiary hover:text-accent-brand hover:bg-bg-raised transition"
                        aria-label="Voir les conversations"
                        title="Voir les conversations"
                      >
                        <Mail className="size-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditing(c.email);
                          setEditName(c.name ?? "");
                        }}
                        className="p-1.5 rounded text-fg-tertiary hover:text-accent-brand hover:bg-bg-raised transition"
                        aria-label="Éditer"
                        title="Éditer le nom"
                      >
                        <Pencil className="size-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => remove(c.email)}
                        className="p-1.5 rounded text-fg-tertiary hover:text-rose-600 hover:bg-rose-50 transition"
                        aria-label="Supprimer"
                        title="Supprimer"
                      >
                        <Trash2 className="size-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
