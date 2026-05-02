import { getDefaultSignature } from "@/lib/mail-queries";
import { SignatureEditor } from "@/components/mail/signature-editor";
import { MAILBOX_CONFIG } from "@/lib/mailbox-config";
import { DensityToggle } from "@/components/mail/density-toggle";
import { PreferencesToggles } from "@/components/mail/preferences-toggles";

export const dynamic = "force-dynamic";

export default async function MailSettingsPage() {
  const sig = await getDefaultSignature();
  return (
    <div className="flex-1 flex flex-col bg-white overflow-hidden">
      <header className="px-6 py-4 border-b border-border-subtle">
        <h1 className="font-serif text-xl text-fg-primary">Paramètres mail</h1>
        <p className="text-xs text-fg-tertiary mt-1">
          Adresse d&apos;envoi : <code className="font-mono">{MAILBOX_CONFIG.ownAddress}</code>
        </p>
      </header>
      <div className="flex-1 overflow-y-auto p-6 max-w-3xl flex flex-col gap-10">
        <DensityToggle />
        <div className="border-t border-border-subtle pt-8">
          <PreferencesToggles />
        </div>
        <div className="border-t border-border-subtle pt-8">
          <SignatureEditor initialHtml={sig} />
        </div>
      </div>
    </div>
  );
}
