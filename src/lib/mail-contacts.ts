import { sql } from "@/lib/db";
import { ensureMailSchema, type MailContact } from "@/lib/mail-db";

export type ContactInput = { email: string; name?: string | null };

/**
 * Upsert un contact suite à un envoi (incrémente send_count).
 */
export async function recordSend(contacts: ContactInput[]): Promise<void> {
  if (contacts.length === 0) return;
  await ensureMailSchema();
  for (const c of contacts) {
    const email = c.email.trim().toLowerCase();
    if (!email || !email.includes("@")) continue;
    const name = c.name?.trim() || null;
    await sql`
      INSERT INTO mail_contacts (email, name, send_count, recv_count, last_seen_at)
      VALUES (${email}, ${name}, 1, 0, now())
      ON CONFLICT (email) DO UPDATE SET
        send_count = mail_contacts.send_count + 1,
        last_seen_at = now(),
        name = COALESCE(EXCLUDED.name, mail_contacts.name)
    `;
  }
}

/**
 * Upsert un contact suite à une réception (incrémente recv_count).
 */
export async function recordReceive(contact: ContactInput): Promise<void> {
  await ensureMailSchema();
  const email = contact.email.trim().toLowerCase();
  if (!email || !email.includes("@")) return;
  const name = contact.name?.trim() || null;
  await sql`
    INSERT INTO mail_contacts (email, name, send_count, recv_count, last_seen_at)
    VALUES (${email}, ${name}, 0, 1, now())
    ON CONFLICT (email) DO UPDATE SET
      recv_count = mail_contacts.recv_count + 1,
      last_seen_at = now(),
      name = COALESCE(EXCLUDED.name, mail_contacts.name)
  `;
}

/**
 * Suggestions d'autocomplétion : filtre par email/name LIKE q,
 * trie par fréquence d'envoi puis récence.
 */
export async function searchContacts(q: string, limit = 10): Promise<MailContact[]> {
  await ensureMailSchema();
  const trimmed = q.trim().toLowerCase();
  if (!trimmed) {
    // Pas de query = top par usage
    return (await sql`
      SELECT * FROM mail_contacts
      ORDER BY (send_count * 3 + recv_count) DESC, last_seen_at DESC
      LIMIT ${limit}
    `) as MailContact[];
  }
  const pat = `%${trimmed}%`;
  return (await sql`
    SELECT * FROM mail_contacts
    WHERE LOWER(email) LIKE ${pat} OR LOWER(COALESCE(name, '')) LIKE ${pat}
    ORDER BY
      (CASE WHEN LOWER(email) LIKE ${trimmed + "%"} THEN 0 ELSE 1 END),
      (send_count * 3 + recv_count) DESC,
      last_seen_at DESC
    LIMIT ${limit}
  `) as MailContact[];
}

export async function listAllContacts(): Promise<MailContact[]> {
  await ensureMailSchema();
  return (await sql`
    SELECT * FROM mail_contacts
    ORDER BY (send_count * 3 + recv_count) DESC, last_seen_at DESC
  `) as MailContact[];
}

export async function updateContactName(email: string, name: string): Promise<void> {
  await ensureMailSchema();
  const trimmed = name.trim() || null;
  await sql`UPDATE mail_contacts SET name = ${trimmed} WHERE email = ${email.toLowerCase()}`;
}

export async function deleteContact(email: string): Promise<void> {
  await ensureMailSchema();
  await sql`DELETE FROM mail_contacts WHERE email = ${email.toLowerCase()}`;
}

export async function getContactByEmail(email: string): Promise<MailContact | null> {
  await ensureMailSchema();
  const rows = (await sql`SELECT * FROM mail_contacts WHERE email = ${email.toLowerCase()}`) as MailContact[];
  return rows[0] ?? null;
}
