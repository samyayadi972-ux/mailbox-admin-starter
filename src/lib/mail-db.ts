import { sql } from "@/lib/db";

let bootstrapped = false;

export async function ensureMailSchema() {
  if (bootstrapped) return;

  await sql`
    CREATE TABLE IF NOT EXISTS mail_threads (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      subject TEXT NOT NULL,
      participants TEXT[] NOT NULL DEFAULT '{}',
      last_message_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      last_message_preview TEXT,
      last_direction TEXT NOT NULL DEFAULT 'in' CHECK (last_direction IN ('in','out','draft')),
      last_from_name TEXT,
      last_from_addr TEXT,
      message_count INTEGER NOT NULL DEFAULT 0,
      unread_count INTEGER NOT NULL DEFAULT 0,
      is_starred BOOLEAN NOT NULL DEFAULT false,
      is_archived BOOLEAN NOT NULL DEFAULT false,
      is_trashed BOOLEAN NOT NULL DEFAULT false,
      trashed_at TIMESTAMPTZ,
      search_vector TSVECTOR,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS mail_messages (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      thread_id UUID NOT NULL REFERENCES mail_threads(id) ON DELETE CASCADE,
      message_id TEXT UNIQUE,
      in_reply_to TEXT,
      refs TEXT[] NOT NULL DEFAULT '{}',
      direction TEXT NOT NULL CHECK (direction IN ('in','out','draft')),
      from_addr TEXT NOT NULL,
      from_name TEXT,
      to_addrs TEXT[] NOT NULL DEFAULT '{}',
      cc_addrs TEXT[] NOT NULL DEFAULT '{}',
      bcc_addrs TEXT[] NOT NULL DEFAULT '{}',
      subject TEXT NOT NULL,
      body_html TEXT,
      body_text TEXT,
      raw_size_bytes INTEGER,
      read_at TIMESTAMPTZ,
      resend_id TEXT,
      resend_inbound_id TEXT,
      received_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS mail_attachments (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      message_id UUID REFERENCES mail_messages(id) ON DELETE CASCADE,
      filename TEXT NOT NULL,
      mime_type TEXT,
      size_bytes INTEGER,
      blob_url TEXT NOT NULL,
      blob_pathname TEXT NOT NULL,
      inline_cid TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS mail_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS mail_contacts (
      email TEXT PRIMARY KEY,
      name TEXT,
      send_count INTEGER NOT NULL DEFAULT 0,
      recv_count INTEGER NOT NULL DEFAULT 0,
      last_seen_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `;
  await sql`CREATE INDEX IF NOT EXISTS idx_mail_contacts_seen ON mail_contacts(last_seen_at DESC)`;
  await sql`CREATE INDEX IF NOT EXISTS idx_mail_contacts_send_count ON mail_contacts(send_count DESC)`;

  await sql`CREATE INDEX IF NOT EXISTS idx_mail_threads_last_msg ON mail_threads(last_message_at DESC) WHERE NOT is_trashed`;
  await sql`CREATE INDEX IF NOT EXISTS idx_mail_threads_starred ON mail_threads(is_starred, last_message_at DESC) WHERE is_starred`;
  await sql`CREATE INDEX IF NOT EXISTS idx_mail_threads_archived ON mail_threads(is_archived, last_message_at DESC)`;
  await sql`CREATE INDEX IF NOT EXISTS idx_mail_threads_trashed ON mail_threads(is_trashed, trashed_at DESC) WHERE is_trashed`;
  await sql`CREATE INDEX IF NOT EXISTS idx_mail_threads_search ON mail_threads USING GIN (search_vector)`;
  await sql`CREATE INDEX IF NOT EXISTS idx_mail_messages_thread ON mail_messages(thread_id, received_at)`;
  await sql`CREATE INDEX IF NOT EXISTS idx_mail_messages_msg_id ON mail_messages(message_id)`;
  await sql`CREATE INDEX IF NOT EXISTS idx_mail_messages_unread ON mail_messages(read_at) WHERE read_at IS NULL AND direction = 'in'`;
  await sql`CREATE INDEX IF NOT EXISTS idx_mail_messages_drafts ON mail_messages(created_at DESC) WHERE direction = 'draft'`;

  bootstrapped = true;
}

export type MailDirection = "in" | "out" | "draft";

export type MailThread = {
  id: string;
  subject: string;
  participants: string[];
  last_message_at: string;
  last_message_preview: string | null;
  last_direction: MailDirection;
  last_from_name: string | null;
  last_from_addr: string | null;
  message_count: number;
  unread_count: number;
  is_starred: boolean;
  is_archived: boolean;
  is_trashed: boolean;
  trashed_at: string | null;
  created_at: string;
};

export type MailMessage = {
  id: string;
  thread_id: string;
  message_id: string | null;
  in_reply_to: string | null;
  refs: string[];
  direction: MailDirection;
  from_addr: string;
  from_name: string | null;
  to_addrs: string[];
  cc_addrs: string[];
  bcc_addrs: string[];
  subject: string;
  body_html: string | null;
  body_text: string | null;
  raw_size_bytes: number | null;
  read_at: string | null;
  resend_id: string | null;
  resend_inbound_id: string | null;
  received_at: string;
  created_at: string;
};

export type MailAttachment = {
  id: string;
  message_id: string | null;
  filename: string;
  mime_type: string | null;
  size_bytes: number | null;
  blob_url: string;
  blob_pathname: string;
  inline_cid: string | null;
  created_at: string;
};

export type MailFolder = "inbox" | "starred" | "sent" | "drafts" | "archive" | "trash";

export type MailContact = {
  email: string;
  name: string | null;
  send_count: number;
  recv_count: number;
  last_seen_at: string;
  created_at: string;
};

export type MailFilter = "all" | "unread" | "starred" | "with_attachments";
export type MailSort = "date_desc" | "from_asc" | "subject_asc";
