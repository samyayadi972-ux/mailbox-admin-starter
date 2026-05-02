"use client";

import { useEffect } from "react";

const KEY = "mailbox_density";

export type Density = "compact" | "comfortable";

export function loadDensity(): Density {
  if (typeof window === "undefined") return "comfortable";
  const v = localStorage.getItem(KEY);
  return v === "compact" ? "compact" : "comfortable";
}

export function saveDensity(d: Density) {
  try {
    localStorage.setItem(KEY, d);
    document.documentElement.dataset.mailDensity = d;
  } catch {
    // noop
  }
}

/** Applique la density côté client au mount. À mettre dans MailShell. */
export function DensityController() {
  useEffect(() => {
    document.documentElement.dataset.mailDensity = loadDensity();
    return () => {
      delete document.documentElement.dataset.mailDensity;
    };
  }, []);
  return null;
}
