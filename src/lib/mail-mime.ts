import { simpleParser, type ParsedMail, type AddressObject } from "mailparser";
import DOMPurify from "isomorphic-dompurify";

export type ParsedAddress = { addr: string; name: string | null };

export type ParsedInbound = {
  messageId: string | null;
  inReplyTo: string | null;
  references: string[];
  from: ParsedAddress;
  to: ParsedAddress[];
  cc: ParsedAddress[];
  bcc: ParsedAddress[];
  subject: string;
  bodyHtml: string | null;
  bodyText: string | null;
  date: Date;
  rawSizeBytes: number;
  attachments: ParsedAttachment[];
};

export type ParsedAttachment = {
  filename: string;
  contentType: string | null;
  size: number;
  contentId: string | null;
  content: Buffer;
};

export async function parseInbound(rawMime: string | Buffer): Promise<ParsedInbound> {
  const parsed = await simpleParser(rawMime);
  return normalizeParsed(parsed, rawMime);
}

function normalizeParsed(p: ParsedMail, raw: string | Buffer): ParsedInbound {
  const fromObj = (Array.isArray(p.from) ? p.from[0] : p.from) as AddressObject | undefined;
  const fromList = addressListFrom(fromObj);
  const fromOne: ParsedAddress = fromList[0] ?? { addr: "unknown@unknown.invalid", name: null };
  const refs = Array.isArray(p.references)
    ? p.references
    : p.references
      ? [p.references]
      : [];
  return {
    messageId: p.messageId ?? null,
    inReplyTo: typeof p.inReplyTo === "string" ? p.inReplyTo : null,
    references: refs,
    from: fromOne,
    to: addressListFrom(p.to),
    cc: addressListFrom(p.cc),
    bcc: addressListFrom(p.bcc),
    subject: (p.subject ?? "").trim() || "(sans objet)",
    bodyHtml: typeof p.html === "string" ? p.html : null,
    bodyText: p.text ?? null,
    date: p.date ?? new Date(),
    rawSizeBytes: typeof raw === "string" ? Buffer.byteLength(raw, "utf8") : raw.length,
    attachments: (p.attachments ?? []).map((a) => ({
      filename: a.filename ?? "attachment",
      contentType: a.contentType ?? null,
      size: typeof a.size === "number" ? a.size : (a.content?.length ?? 0),
      contentId: a.contentId ?? null,
      content: a.content as Buffer,
    })),
  };
}

function addressListFrom(input: unknown): ParsedAddress[] {
  if (!input) return [];
  const list = Array.isArray(input) ? input : [input];
  const out: ParsedAddress[] = [];
  for (const item of list) {
    const obj = item as AddressObject;
    if (obj?.value) {
      for (const v of obj.value) {
        if (v.address) out.push({ addr: v.address.toLowerCase(), name: v.name?.trim() || null });
      }
    }
  }
  return out;
}

export function normalizeSubject(subject: string): string {
  let s = (subject || "").trim();
  let prev = "";
  while (prev !== s) {
    prev = s;
    s = s.replace(/^(re|fwd|fw|tr)\s*:\s*/i, "").trim();
  }
  return s || "(sans objet)";
}

const SANITIZE_OPTS = {
  ALLOWED_TAGS: [
    "a", "abbr", "address", "area", "b", "bdi", "bdo", "blockquote", "br",
    "caption", "cite", "code", "col", "colgroup", "dd", "del", "details",
    "dfn", "div", "dl", "dt", "em", "figcaption", "figure", "footer", "h1",
    "h2", "h3", "h4", "h5", "h6", "header", "hr", "i", "img", "ins", "kbd",
    "li", "main", "mark", "nav", "ol", "p", "pre", "q", "s", "samp",
    "section", "small", "span", "strong", "sub", "summary", "sup", "table",
    "tbody", "td", "tfoot", "th", "thead", "time", "tr", "u", "ul", "var",
    "wbr",
  ],
  ALLOWED_ATTR: [
    "href", "title", "alt", "src", "srcset", "loading", "width", "height",
    "id", "name", "class", "style", "rel", "target", "colspan", "rowspan",
    "type", "start", "value", "datetime", "cite",
  ],
  ALLOWED_URI_REGEXP: /^(https?:|mailto:|tel:|cid:|data:image\/(?:png|jpe?g|gif|webp|svg\+xml);base64,)/i,
  FORBID_TAGS: ["script", "style", "iframe", "object", "embed", "form", "input", "button", "link", "meta"],
  FORBID_ATTR: ["onerror", "onload", "onclick", "onmouseover"],
};

export function sanitizeHtml(html: string): string {
  return DOMPurify.sanitize(html, SANITIZE_OPTS);
}

export function htmlToText(html: string): string {
  if (!html) return "";
  const stripped = html
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<\/(p|div|li|h[1-6]|tr|br)>/gi, "\n")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
  return stripped.replace(/\n{3,}/g, "\n\n").trim();
}

export function textToHtml(text: string): string {
  if (!text) return "";
  const escaped = text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
  return `<div style="white-space: pre-wrap; font-family: ui-sans-serif, system-ui, sans-serif;">${escaped}</div>`;
}

export function buildPreview(text: string | null, html: string | null, maxLen = 200): string {
  const src = (text && text.trim()) || (html ? htmlToText(html) : "");
  return src.replace(/\s+/g, " ").trim().slice(0, maxLen);
}

export function uniqueAddresses(...lists: (string | null | undefined)[][]): string[] {
  const set = new Set<string>();
  for (const list of lists) {
    if (!list) continue;
    for (const addr of list) {
      if (addr) set.add(addr.toLowerCase());
    }
  }
  return Array.from(set);
}
