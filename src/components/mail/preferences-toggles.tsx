"use client";

import { useEffect, useState } from "react";
import { Volume2, VolumeX } from "lucide-react";

const SOUND_KEY = "mailbox_sound";
const PER_PAGE_KEY = "mailbox_per_page";

export function loadSoundEnabled(): boolean {
  if (typeof window === "undefined") return false;
  return localStorage.getItem(SOUND_KEY) === "1";
}

export function loadPerPage(): number {
  if (typeof window === "undefined") return 50;
  const v = parseInt(localStorage.getItem(PER_PAGE_KEY) ?? "50", 10);
  return Number.isFinite(v) && v > 0 ? v : 50;
}

export function PreferencesToggles() {
  const [sound, setSound] = useState(false);
  const [perPage, setPerPage] = useState(50);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setSound(loadSoundEnabled());
    setPerPage(loadPerPage());
    setMounted(true);
  }, []);

  function setSoundPref(v: boolean) {
    setSound(v);
    try {
      localStorage.setItem(SOUND_KEY, v ? "1" : "0");
    } catch {
      // noop
    }
  }

  function setPerPagePref(v: number) {
    setPerPage(v);
    try {
      localStorage.setItem(PER_PAGE_KEY, String(v));
    } catch {
      // noop
    }
  }

  if (!mounted) return null;

  return (
    <div className="flex flex-col gap-8">
      {/* Notifications sonores */}
      <div>
        <label className="block text-sm font-medium text-fg-primary mb-2">
          Notifications sonores
        </label>
        <p className="text-xs text-fg-tertiary mb-3">
          Joue un petit son discret quand un nouveau message arrive (compteur non-lus
          augmente).
        </p>
        <div className="inline-flex border border-border-subtle rounded-md overflow-hidden">
          <button
            type="button"
            onClick={() => setSoundPref(false)}
            className={`px-4 py-2 text-sm flex items-center gap-2 transition ${
              !sound ? "bg-accent-brand text-white" : "bg-white text-fg-secondary hover:bg-bg-raised"
            }`}
          >
            <VolumeX className="size-4" />
            Désactivé
          </button>
          <button
            type="button"
            onClick={() => setSoundPref(true)}
            className={`px-4 py-2 text-sm flex items-center gap-2 transition ${
              sound ? "bg-accent-brand text-white" : "bg-white text-fg-secondary hover:bg-bg-raised"
            }`}
          >
            <Volume2 className="size-4" />
            Activé
          </button>
        </div>
      </div>

      {/* Mails par page */}
      <div>
        <label className="block text-sm font-medium text-fg-primary mb-2">
          Messages par page
        </label>
        <p className="text-xs text-fg-tertiary mb-3">
          Nombre de conversations chargées d&apos;un coup dans la liste. Plus = scroll plus
          long sans recharger, mais initialisation plus lente.
        </p>
        <div className="inline-flex border border-border-subtle rounded-md overflow-hidden">
          {[50, 100, 200].map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => setPerPagePref(n)}
              className={`px-4 py-2 text-sm transition ${
                perPage === n ? "bg-accent-brand text-white" : "bg-white text-fg-secondary hover:bg-bg-raised"
              }`}
            >
              {n}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
