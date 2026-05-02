"use client";

import { useEffect, useRef } from "react";
import { loadSoundEnabled } from "@/components/mail/preferences-toggles";

const BASE = `Boîte mail · ${process.env.NEXT_PUBLIC_MAIL_BRAND_NAME ?? "Admin"}`;

/**
 * Joue un petit "ping" synthétisé. Évite de packager un asset audio.
 */
function playPing() {
  try {
    const Ctx = (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext);
    if (!Ctx) return;
    const ctx = new Ctx();
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = "sine";
    o.frequency.setValueAtTime(880, ctx.currentTime);
    o.frequency.exponentialRampToValueAtTime(660, ctx.currentTime + 0.18);
    g.gain.setValueAtTime(0.001, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.18, ctx.currentTime + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.4);
    o.connect(g);
    g.connect(ctx.destination);
    o.start();
    o.stop(ctx.currentTime + 0.45);
  } catch {
    // noop
  }
}

export function MailTitle({ initialUnread }: { initialUnread: number }) {
  const lastTitle = useRef("");
  const lastCount = useRef<number>(initialUnread);

  useEffect(() => {
    function setTitle(n: number) {
      const t = n > 0 ? `(${n}) ${BASE}` : BASE;
      if (t !== lastTitle.current) {
        document.title = t;
        lastTitle.current = t;
      }
    }
    setTitle(initialUnread);
    let cancelled = false;
    async function poll() {
      try {
        const res = await fetch("/api/admin/mail/unread-count", { cache: "no-store" });
        if (!res.ok) return;
        const data = (await res.json()) as { count: number };
        if (cancelled) return;
        if (data.count > lastCount.current && loadSoundEnabled()) {
          playPing();
        }
        lastCount.current = data.count;
        setTitle(data.count);
      } catch {
        // noop
      }
    }
    const interval = setInterval(poll, 30000);
    return () => {
      cancelled = true;
      clearInterval(interval);
      document.title = `Admin · ${process.env.NEXT_PUBLIC_MAIL_BRAND_NAME ?? ""}`;
    };
  }, [initialUnread]);

  return null;
}
