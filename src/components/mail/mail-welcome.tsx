"use client";

import { Inbox, Star, Send, FileEdit, Archive, Trash2, Mail, PenSquare } from "lucide-react";
import { useCompose } from "@/components/mail/compose-context";
import type { MailFolder } from "@/lib/mail-db";

type EmptyConfig = {
  Icon: React.ComponentType<{ className?: string }>;
  title: string;
  message: string;
  cta?: { label: string; action: "compose" | "go-inbox" };
};

const CONFIGS: Record<MailFolder | "selected" | "search", EmptyConfig> = {
  inbox: {
    Icon: Inbox,
    title: "Boîte vide",
    message: "Aucun nouveau message. Reviens plus tard ou écris à quelqu'un.",
    cta: { label: "Composer", action: "compose" },
  },
  starred: {
    Icon: Star,
    title: "Aucun mail suivi",
    message: "Étoile un message dans la liste pour le retrouver ici.",
  },
  sent: {
    Icon: Send,
    title: "Rien d'envoyé",
    message: "Tes mails envoyés s'afficheront ici. Lance-toi.",
    cta: { label: "Composer", action: "compose" },
  },
  drafts: {
    Icon: FileEdit,
    title: "Aucun brouillon",
    message: "Les messages en cours de rédaction s'enregistrent automatiquement ici.",
    cta: { label: "Nouveau message", action: "compose" },
  },
  archive: {
    Icon: Archive,
    title: "Archives vides",
    message: "Les conversations archivées sont rangées ici.",
  },
  trash: {
    Icon: Trash2,
    title: "Corbeille vide",
    message: "Les mails supprimés sont conservés 30 jours puis effacés.",
  },
  selected: {
    Icon: Mail,
    title: "Sélectionne une conversation",
    message: "Choisis un message dans la liste pour le lire en détail.",
  },
  search: {
    Icon: Mail,
    title: "Aucun résultat",
    message: "Essaie avec d'autres mots-clés.",
  },
};

export function MailWelcome({
  variant = "selected",
}: {
  variant?: MailFolder | "selected" | "search";
}) {
  const config = CONFIGS[variant];
  const compose = useCompose();
  const Icon = config.Icon;

  return (
    <div className="flex-1 flex flex-col items-center justify-center text-center px-8 py-16 bg-bg-base">
      <div className="relative mb-5">
        <div className="absolute inset-0 bg-accent-brand/10 rounded-full blur-2xl" aria-hidden />
        <div className="relative inline-flex items-center justify-center size-16 rounded-2xl bg-white border border-border-subtle shadow-sm">
          <Icon className="size-7 text-accent-brand" />
        </div>
      </div>
      <h3 className="font-serif text-lg text-fg-primary mb-2">{config.title}</h3>
      <p className="text-sm text-fg-tertiary max-w-md leading-relaxed">{config.message}</p>
      {config.cta ? (
        <button
          type="button"
          onClick={() => compose.open({ mode: "new" })}
          className="mt-5 inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-accent-brand text-white text-sm font-medium hover:brightness-110 transition shadow-sm"
        >
          <PenSquare className="size-4" />
          {config.cta.label}
        </button>
      ) : null}
    </div>
  );
}
