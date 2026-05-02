"use client";

import { useEffect, useState } from "react";
import { loadDensity, saveDensity, type Density } from "@/components/mail/density-controller";
import { Rows3, Rows4 } from "lucide-react";

export function DensityToggle() {
  const [density, setDensity] = useState<Density>("comfortable");
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setDensity(loadDensity());
    setMounted(true);
  }, []);

  function pick(d: Density) {
    setDensity(d);
    saveDensity(d);
  }

  if (!mounted) return null;

  return (
    <div>
      <label className="block text-sm font-medium text-fg-primary mb-2">Densité d&apos;affichage</label>
      <p className="text-xs text-fg-tertiary mb-3">
        Compact = lignes plus serrées, prévisualisation masquée. Confortable = espacement aéré.
      </p>
      <div className="inline-flex border border-border-subtle rounded-md overflow-hidden">
        <button
          type="button"
          onClick={() => pick("comfortable")}
          className={`px-4 py-2 text-sm flex items-center gap-2 transition ${
            density === "comfortable"
              ? "bg-accent-brand text-white"
              : "bg-white text-fg-secondary hover:bg-bg-raised"
          }`}
        >
          <Rows3 className="size-4" />
          Confortable
        </button>
        <button
          type="button"
          onClick={() => pick("compact")}
          className={`px-4 py-2 text-sm flex items-center gap-2 transition ${
            density === "compact"
              ? "bg-accent-brand text-white"
              : "bg-white text-fg-secondary hover:bg-bg-raised"
          }`}
        >
          <Rows4 className="size-4" />
          Compact
        </button>
      </div>
    </div>
  );
}
