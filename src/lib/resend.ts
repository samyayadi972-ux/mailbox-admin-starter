import { Resend } from "resend";
import { MAILBOX_CONFIG } from "@/lib/mailbox-config";

export { RESEND_FROM } from "@/lib/mailbox-config";

export const CONTACT_EMAIL = process.env.CONTACT_EMAIL ?? MAILBOX_CONFIG.ownAddress;

let _client: Resend | null = null;

export function getResend(): Resend | null {
  const key = process.env.RESEND_API_KEY;
  if (!key) return null;
  if (!_client) _client = new Resend(key);
  return _client;
}
