"use client";

import { useEffect } from "react";

type Handler = (e: KeyboardEvent) => void;

/**
 * Hook qui enregistre des raccourcis clavier globaux. Les handlers sont matchés
 * sur `e.key` (sensible à la casse). Désactivés automatiquement quand le focus
 * est dans un input/textarea/contenteditable (sauf si la touche est Escape).
 */
export function useMailShortcuts(map: Record<string, Handler | undefined>) {
  useEffect(() => {
    function isEditable(el: EventTarget | null): boolean {
      if (!(el instanceof HTMLElement)) return false;
      const tag = el.tagName.toLowerCase();
      if (tag === "input" || tag === "textarea" || tag === "select") return true;
      if (el.isContentEditable) return true;
      return false;
    }

    function handler(e: KeyboardEvent) {
      // Ignore les modifiers qui ouvrent des actions OS/navigateur
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      // Quand on tape dans un champ, ignore (sauf Escape)
      if (isEditable(e.target) && e.key !== "Escape") return;
      const fn = map[e.key];
      if (fn) {
        fn(e);
      }
    }

    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [map]);
}
