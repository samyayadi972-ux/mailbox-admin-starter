"use client";

import { Dialog as DialogPrim } from "@base-ui/react/dialog";
import { X } from "lucide-react";

const SHORTCUTS = [
  { keys: ["c"], label: "Composer un nouveau message" },
  { keys: ["j"], label: "Conversation suivante" },
  { keys: ["k"], label: "Conversation précédente" },
  { keys: ["⏎"], label: "Ouvrir la conversation focus" },
  { keys: ["r"], label: "Répondre" },
  { keys: ["a"], label: "Répondre à tous" },
  { keys: ["f"], label: "Transférer" },
  { keys: ["e"], label: "Archiver la conversation" },
  { keys: ["#"], label: "Mettre à la corbeille" },
  { keys: ["s"], label: "Étoiler / désétoiler" },
  { keys: ["u"], label: "Marquer lu / non lu" },
  { keys: ["/"], label: "Focus barre de recherche" },
  { keys: ["?"], label: "Afficher cette aide" },
  { keys: ["Esc"], label: "Fermer fenêtre/modal" },
];

export function ShortcutsHelp({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <DialogPrim.Root open={open} onOpenChange={(v: boolean) => (v ? null : onClose())}>
      <DialogPrim.Portal>
        <DialogPrim.Backdrop className="fixed inset-0 z-40 bg-fg-primary/15 supports-backdrop-filter:backdrop-blur-[1px] data-ending-style:opacity-0 data-starting-style:opacity-0 transition-opacity duration-150" />
        <DialogPrim.Popup className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-50 w-[min(560px,92vw)] max-h-[80vh] overflow-hidden bg-white border border-border-subtle shadow-2xl rounded-xl flex flex-col data-ending-style:opacity-0 data-starting-style:opacity-0 transition-opacity duration-150">
          <header className="flex items-center justify-between px-5 py-3 border-b border-border-subtle bg-bg-elevated">
            <DialogPrim.Title className="font-serif text-base text-fg-primary">
              Raccourcis clavier
            </DialogPrim.Title>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-md hover:bg-bg-raised text-fg-secondary transition"
              aria-label="Fermer"
            >
              <X className="size-4" />
            </button>
          </header>
          <div className="flex-1 overflow-y-auto p-5">
            <ul className="grid grid-cols-1 sm:grid-cols-2 gap-y-2 gap-x-4">
              {SHORTCUTS.map((s) => (
                <li key={s.keys.join("+")} className="flex items-center justify-between gap-3 py-1.5">
                  <span className="text-sm text-fg-secondary">{s.label}</span>
                  <span className="flex items-center gap-1 shrink-0">
                    {s.keys.map((k) => (
                      <kbd
                        key={k}
                        className="px-2 py-0.5 text-[11px] font-mono bg-bg-raised border border-border-subtle rounded"
                      >
                        {k}
                      </kbd>
                    ))}
                  </span>
                </li>
              ))}
            </ul>
          </div>
          <footer className="px-5 py-3 border-t border-border-subtle bg-bg-elevated text-[11px] text-fg-tertiary">
            Les raccourcis sont désactivés quand tu tapes dans un champ.
          </footer>
        </DialogPrim.Popup>
      </DialogPrim.Portal>
    </DialogPrim.Root>
  );
}
