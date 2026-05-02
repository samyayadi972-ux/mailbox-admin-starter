"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { sanitizeMailHtml } from "@/lib/mail-sanitize";

export function SignatureEditor({ initialHtml }: { initialHtml: string }) {
  const [html, setHtml] = useState(initialHtml);
  const [saving, setSaving] = useState(false);

  async function save() {
    setSaving(true);
    try {
      const res = await fetch("/api/admin/mail/settings/signature", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ html }),
      });
      if (!res.ok) throw new Error();
      toast.success("Signature enregistrée");
    } catch {
      toast.error("Échec de l'enregistrement");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div>
        <label className="block text-sm font-medium text-fg-primary mb-2">
          Signature (HTML)
        </label>
        <p className="text-xs text-fg-tertiary mb-2">
          Cette signature sera ajoutée automatiquement à la fin de chaque mail
          que tu envoies depuis cette boîte.
        </p>
        <textarea
          value={html}
          onChange={(e) => setHtml(e.target.value)}
          rows={10}
          className="w-full px-3 py-2 text-sm font-mono rounded-md border border-border-subtle bg-bg-raised focus:outline-none focus:ring-2 focus:ring-accent-brand/40"
        />
      </div>

      <div>
        <label className="block text-sm font-medium text-fg-primary mb-2">
          Aperçu
        </label>
        <div
          className="border border-border-subtle rounded-md bg-white p-4 prose prose-sm max-w-none"
          // eslint-disable-next-line react/no-danger
          dangerouslySetInnerHTML={{ __html: sanitizeMailHtml(html) }}
        />
      </div>

      <div>
        <button
          type="button"
          onClick={save}
          disabled={saving}
          className="inline-flex items-center gap-2 px-5 py-2 rounded-md bg-accent-brand text-white font-medium text-sm hover:brightness-110 disabled:opacity-50"
        >
          {saving ? <Loader2 className="size-4 animate-spin" /> : null}
          Enregistrer
        </button>
      </div>
    </div>
  );
}
