import { listAllContacts } from "@/lib/mail-contacts";
import { ContactsManager } from "@/components/mail/contacts-manager";

export const dynamic = "force-dynamic";

export default async function MailContactsPage() {
  const contacts = await listAllContacts();
  return (
    <div className="flex-1 flex flex-col bg-white overflow-hidden">
      <header className="px-6 py-4 border-b border-border-subtle">
        <h1 className="font-serif text-xl text-fg-primary">Contacts</h1>
        <p className="text-xs text-fg-tertiary mt-1">
          Mémorisés automatiquement à chaque envoi/réception. Éditer un nom permet d&apos;améliorer
          l&apos;autocomplétion lors de la rédaction.
        </p>
      </header>
      <div className="flex-1 overflow-y-auto p-6">
        <ContactsManager initial={contacts} />
      </div>
    </div>
  );
}
