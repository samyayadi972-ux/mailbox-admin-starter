export function normalizeSubject(subject: string): string {
  let s = (subject || "").trim();
  let prev = "";
  while (prev !== s) {
    prev = s;
    s = s.replace(/^(re|fwd|fw|tr)\s*:\s*/i, "").trim();
  }
  return s || "(sans objet)";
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
