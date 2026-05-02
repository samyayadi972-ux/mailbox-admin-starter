import { sql } from "@/lib/db";
import {
  ensureMailSchema,
  type MailFilter,
  type MailFolder,
  type MailMessage,
  type MailSort,
  type MailThread,
  type MailAttachment,
} from "@/lib/mail-db";

import { MAILBOX_CONFIG } from "@/lib/mailbox-config";
const OWN_ADDR = MAILBOX_CONFIG.ownAddress;

export type ThreadListItem = MailThread & {
  preview_addr: string | null;
  preview_name: string | null;
  /** Pour les drafts uniquement : id du message draft à éditer */
  draft_message_id?: string | null;
};

export async function getUnreadCount(): Promise<number> {
  await ensureMailSchema();
  const rows = (await sql`
    SELECT count(*)::int AS c
    FROM mail_threads
    WHERE NOT is_trashed AND NOT is_archived AND unread_count > 0
  `) as { c: number }[];
  return rows[0]?.c ?? 0;
}

export async function getDraftsCount(): Promise<number> {
  await ensureMailSchema();
  const rows = (await sql`
    SELECT count(*)::int AS c FROM mail_messages WHERE direction = 'draft'
  `) as { c: number }[];
  return rows[0]?.c ?? 0;
}

export async function listThreads(opts: {
  folder: MailFolder;
  limit?: number;
  offset?: number;
  search?: string;
  filter?: MailFilter;
  sort?: MailSort;
}): Promise<ThreadListItem[]> {
  await ensureMailSchema();
  const limit = Math.min(Math.max(opts.limit ?? 50, 1), 200);
  const offset = Math.max(opts.offset ?? 0, 0);
  const folder = opts.folder;
  const search = (opts.search ?? "").trim();
  const filter = opts.filter ?? "all";
  const sort = opts.sort ?? "date_desc";

  if (folder === "drafts") {
    const rows = (await sql`
      SELECT m.id::text AS id,
             m.thread_id::text AS thread_id,
             m.subject,
             m.body_text,
             m.body_html,
             m.created_at,
             m.to_addrs
      FROM mail_messages m
      WHERE m.direction = 'draft'
      ORDER BY m.created_at DESC
      LIMIT ${limit} OFFSET ${offset}
    `) as Array<{
      id: string;
      thread_id: string | null;
      subject: string;
      body_text: string | null;
      body_html: string | null;
      created_at: string;
      to_addrs: string[];
    }>;
    return rows.map((r) => ({
      id: r.thread_id ?? r.id,
      subject: r.subject || "(sans objet)",
      participants: r.to_addrs ?? [],
      last_message_at: r.created_at,
      last_message_preview: (r.body_text ?? r.body_html ?? "").slice(0, 200),
      last_direction: "draft" as const,
      last_from_name: null,
      last_from_addr: OWN_ADDR,
      message_count: 1,
      unread_count: 0,
      is_starred: false,
      is_archived: false,
      is_trashed: false,
      trashed_at: null,
      created_at: r.created_at,
      preview_addr: r.to_addrs?.[0] ?? null,
      preview_name: null,
      draft_message_id: r.id,
    }));
  }

  // Récupère un sur-ensemble plus large pour filtrer/trier en JS ensuite.
  // Volume max attendu = quelques centaines, OK pour mémoire.
  const fetchLimit = Math.min(limit + offset + 200, 500);

  let rows: ThreadListItem[] = [];

  if (search) {
    const tsQuery = search
      .replace(/[^\p{L}\p{N}@.\-_\s]/gu, " ")
      .split(/\s+/)
      .filter(Boolean)
      .map((t) => `${t}:*`)
      .join(" & ");
    if (tsQuery) {
      rows = (await sql`
        SELECT t.*,
               t.last_from_addr AS preview_addr,
               t.last_from_name AS preview_name,
               ts_rank(t.search_vector, to_tsquery('simple', ${tsQuery})) AS rank
        FROM mail_threads t
        WHERE NOT t.is_trashed
          AND t.search_vector @@ to_tsquery('simple', ${tsQuery})
        ORDER BY rank DESC, t.last_message_at DESC
        LIMIT ${fetchLimit}
      `) as ThreadListItem[];
    }
  } else if (folder === "inbox") {
    rows = (await sql`
      SELECT t.*, t.last_from_addr AS preview_addr, t.last_from_name AS preview_name
      FROM mail_threads t
      WHERE NOT t.is_trashed AND NOT t.is_archived
      ORDER BY t.last_message_at DESC
      LIMIT ${fetchLimit}
    `) as ThreadListItem[];
  } else if (folder === "starred") {
    rows = (await sql`
      SELECT t.*, t.last_from_addr AS preview_addr, t.last_from_name AS preview_name
      FROM mail_threads t
      WHERE NOT t.is_trashed AND t.is_starred
      ORDER BY t.last_message_at DESC
      LIMIT ${fetchLimit}
    `) as ThreadListItem[];
  } else if (folder === "sent") {
    rows = (await sql`
      SELECT t.*, t.last_from_addr AS preview_addr, t.last_from_name AS preview_name
      FROM mail_threads t
      WHERE NOT t.is_trashed
        AND EXISTS (
          SELECT 1 FROM mail_messages m
          WHERE m.thread_id = t.id AND m.direction = 'out'
        )
      ORDER BY t.last_message_at DESC
      LIMIT ${fetchLimit}
    `) as ThreadListItem[];
  } else if (folder === "archive") {
    rows = (await sql`
      SELECT t.*, t.last_from_addr AS preview_addr, t.last_from_name AS preview_name
      FROM mail_threads t
      WHERE t.is_archived AND NOT t.is_trashed
      ORDER BY t.last_message_at DESC
      LIMIT ${fetchLimit}
    `) as ThreadListItem[];
  } else if (folder === "trash") {
    rows = (await sql`
      SELECT t.*, t.last_from_addr AS preview_addr, t.last_from_name AS preview_name
      FROM mail_threads t
      WHERE t.is_trashed
      ORDER BY t.trashed_at DESC NULLS LAST, t.last_message_at DESC
      LIMIT ${fetchLimit}
    `) as ThreadListItem[];
  }

  // Filtre rapide
  if (filter === "unread") {
    rows = rows.filter((r) => r.unread_count > 0);
  } else if (filter === "starred") {
    rows = rows.filter((r) => r.is_starred);
  } else if (filter === "with_attachments") {
    // Marqueur — on enrichit ensuite avec une requête séparée si besoin
    const ids = rows.map((r) => r.id);
    if (ids.length > 0) {
      const withAtt = (await sql`
        SELECT DISTINCT m.thread_id::text AS thread_id
        FROM mail_attachments a
        JOIN mail_messages m ON m.id = a.message_id
        WHERE m.thread_id = ANY(${ids})
      `) as { thread_id: string }[];
      const set = new Set(withAtt.map((x) => x.thread_id));
      rows = rows.filter((r) => set.has(r.id));
    }
  }

  // Tri
  if (sort === "from_asc") {
    rows.sort((a, b) =>
      (a.last_from_name ?? a.last_from_addr ?? "").localeCompare(
        b.last_from_name ?? b.last_from_addr ?? "",
        "fr",
        { sensitivity: "base" },
      ),
    );
  } else if (sort === "subject_asc") {
    rows.sort((a, b) => (a.subject ?? "").localeCompare(b.subject ?? "", "fr", { sensitivity: "base" }));
  }
  // date_desc : déjà trié par SQL

  // Pagination
  return rows.slice(offset, offset + limit);
}

export async function markUnread(threadId: string): Promise<void> {
  await ensureMailSchema();
  // Marque les messages 'in' du thread comme non-lus
  await sql`
    UPDATE mail_messages
    SET read_at = NULL
    WHERE thread_id = ${threadId} AND direction = 'in'
  `;
  // Recalcule unread_count
  await sql`
    UPDATE mail_threads
    SET unread_count = (
      SELECT count(*)::int FROM mail_messages
      WHERE thread_id = ${threadId} AND direction = 'in' AND read_at IS NULL
    )
    WHERE id = ${threadId}
  `;
}

export type BulkAction =
  | { type: "archive"; archived: boolean }
  | { type: "trash"; trashed: boolean }
  | { type: "star"; starred: boolean }
  | { type: "mark_read" }
  | { type: "mark_unread" };

export async function bulkAction(threadIds: string[], action: BulkAction): Promise<void> {
  await ensureMailSchema();
  if (threadIds.length === 0) return;

  if (action.type === "archive") {
    await sql`UPDATE mail_threads SET is_archived = ${action.archived} WHERE id = ANY(${threadIds})`;
  } else if (action.type === "trash") {
    if (action.trashed) {
      await sql`UPDATE mail_threads SET is_trashed = true, trashed_at = now() WHERE id = ANY(${threadIds})`;
    } else {
      await sql`UPDATE mail_threads SET is_trashed = false, trashed_at = NULL WHERE id = ANY(${threadIds})`;
    }
  } else if (action.type === "star") {
    await sql`UPDATE mail_threads SET is_starred = ${action.starred} WHERE id = ANY(${threadIds})`;
  } else if (action.type === "mark_read") {
    await sql`
      UPDATE mail_messages
      SET read_at = now()
      WHERE thread_id = ANY(${threadIds}) AND direction = 'in' AND read_at IS NULL
    `;
    await sql`UPDATE mail_threads SET unread_count = 0 WHERE id = ANY(${threadIds})`;
  } else if (action.type === "mark_unread") {
    for (const id of threadIds) {
      await markUnread(id);
    }
  }
}

export async function getThread(id: string): Promise<{
  thread: MailThread;
  messages: (MailMessage & { attachments: MailAttachment[] })[];
} | null> {
  await ensureMailSchema();
  const threadRows = (await sql`
    SELECT * FROM mail_threads WHERE id = ${id}
  `) as MailThread[];
  if (threadRows.length === 0) return null;

  const messages = (await sql`
    SELECT * FROM mail_messages
    WHERE thread_id = ${id}
    ORDER BY received_at ASC, created_at ASC
  `) as MailMessage[];

  const ids = messages.map((m) => m.id);
  let attachments: MailAttachment[] = [];
  if (ids.length > 0) {
    attachments = (await sql`
      SELECT * FROM mail_attachments
      WHERE message_id = ANY(${ids})
      ORDER BY created_at ASC
    `) as MailAttachment[];
  }
  const byMsg = new Map<string, MailAttachment[]>();
  for (const a of attachments) {
    if (!a.message_id) continue;
    const arr = byMsg.get(a.message_id) ?? [];
    arr.push(a);
    byMsg.set(a.message_id, arr);
  }
  return {
    thread: threadRows[0],
    messages: messages.map((m) => ({ ...m, attachments: byMsg.get(m.id) ?? [] })),
  };
}

export async function markRead(messageId: string): Promise<void> {
  await ensureMailSchema();
  const rows = (await sql`
    UPDATE mail_messages
    SET read_at = now()
    WHERE id = ${messageId} AND read_at IS NULL AND direction = 'in'
    RETURNING thread_id
  `) as { thread_id: string }[];
  if (rows.length > 0) {
    await sql`
      UPDATE mail_threads
      SET unread_count = GREATEST(unread_count - 1, 0)
      WHERE id = ${rows[0].thread_id}
    `;
  }
}

export async function markAllReadInThread(threadId: string): Promise<void> {
  await ensureMailSchema();
  await sql`
    UPDATE mail_messages
    SET read_at = now()
    WHERE thread_id = ${threadId} AND read_at IS NULL AND direction = 'in'
  `;
  await sql`UPDATE mail_threads SET unread_count = 0 WHERE id = ${threadId}`;
}

export async function setThreadFlags(
  threadId: string,
  flags: { starred?: boolean; archived?: boolean; trashed?: boolean },
): Promise<void> {
  await ensureMailSchema();
  if (flags.starred !== undefined) {
    await sql`UPDATE mail_threads SET is_starred = ${flags.starred} WHERE id = ${threadId}`;
  }
  if (flags.archived !== undefined) {
    await sql`UPDATE mail_threads SET is_archived = ${flags.archived} WHERE id = ${threadId}`;
  }
  if (flags.trashed !== undefined) {
    if (flags.trashed) {
      await sql`UPDATE mail_threads SET is_trashed = true, trashed_at = now() WHERE id = ${threadId}`;
    } else {
      await sql`UPDATE mail_threads SET is_trashed = false, trashed_at = NULL WHERE id = ${threadId}`;
    }
  }
}

export async function getSetting(key: string): Promise<string | null> {
  await ensureMailSchema();
  const rows = (await sql`SELECT value FROM mail_settings WHERE key = ${key}`) as { value: string }[];
  return rows[0]?.value ?? null;
}

export async function setSetting(key: string, value: string): Promise<void> {
  await ensureMailSchema();
  await sql`
    INSERT INTO mail_settings (key, value, updated_at)
    VALUES (${key}, ${value}, now())
    ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()
  `;
}

export async function getDefaultSignature(): Promise<string> {
  return (
    (await getSetting("signature_html")) ??
    `<p>—<br/>L'équipe ${MAILBOX_CONFIG.brandName}<br/><a href="https://${MAILBOX_CONFIG.ownAddress.split("@")[1]}">${MAILBOX_CONFIG.ownAddress.split("@")[1]}</a></p>`
  );
}

export async function findThreadIdByMessageId(messageId: string): Promise<string | null> {
  await ensureMailSchema();
  const rows = (await sql`
    SELECT thread_id::text AS thread_id FROM mail_messages WHERE message_id = ${messageId} LIMIT 1
  `) as { thread_id: string }[];
  return rows[0]?.thread_id ?? null;
}

export async function findThreadIdByReferences(refs: string[]): Promise<string | null> {
  await ensureMailSchema();
  if (refs.length === 0) return null;
  const rows = (await sql`
    SELECT thread_id::text AS thread_id
    FROM mail_messages
    WHERE message_id = ANY(${refs})
    ORDER BY received_at DESC LIMIT 1
  `) as { thread_id: string }[];
  return rows[0]?.thread_id ?? null;
}

export async function refreshThreadAfterInsert(threadId: string): Promise<void> {
  await sql`
    UPDATE mail_threads t
    SET last_message_at = sub.last_at,
        last_message_preview = sub.preview,
        last_direction = sub.direction,
        last_from_name = sub.from_name,
        last_from_addr = sub.from_addr,
        message_count = sub.cnt,
        unread_count = sub.unread,
        search_vector = setweight(to_tsvector('simple', coalesce(t.subject,'')), 'A')
                       || setweight(to_tsvector('simple', array_to_string(t.participants, ' ')), 'B')
                       || setweight(to_tsvector('simple', coalesce(sub.body_concat,'')), 'C')
    FROM (
      SELECT max(received_at) AS last_at,
             count(*)::int AS cnt,
             sum(case when direction='in' and read_at is null then 1 else 0 end)::int AS unread,
             (array_agg(coalesce(body_text, body_html, '') ORDER BY received_at DESC))[1] AS preview,
             (array_agg(direction ORDER BY received_at DESC))[1] AS direction,
             (array_agg(from_name ORDER BY received_at DESC))[1] AS from_name,
             (array_agg(from_addr ORDER BY received_at DESC))[1] AS from_addr,
             string_agg(coalesce(body_text,'') || ' ' || coalesce(subject,''), ' ') AS body_concat
      FROM mail_messages
      WHERE thread_id = ${threadId}
        AND direction <> 'draft'
    ) AS sub
    WHERE t.id = ${threadId}
  `;
}
