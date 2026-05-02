import { put, del } from "@vercel/blob";

export type UploadResult = { url: string; pathname: string };

export async function uploadAttachmentToBlob(
  buffer: Buffer | Uint8Array,
  filename: string,
  mimeType?: string,
): Promise<UploadResult> {
  const safe = filename.replace(/[^a-zA-Z0-9._-]+/g, "_").slice(0, 120) || "attachment";
  const pathname = `mail/attachments/${Date.now()}-${safe}`;
  const buf = Buffer.isBuffer(buffer) ? buffer : Buffer.from(buffer);
  const blob = await put(pathname, buf, {
    access: "public",
    contentType: mimeType ?? "application/octet-stream",
    addRandomSuffix: true,
  });
  return { url: blob.url, pathname: blob.pathname };
}

export async function deleteAttachmentFromBlob(pathname: string): Promise<void> {
  try {
    await del(pathname);
  } catch {
    // best-effort
  }
}
