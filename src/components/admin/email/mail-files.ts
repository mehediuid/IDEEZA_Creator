// A file attached to a mail or a template. There is no mail server: as Service Provider › Documents keeps
// its files (documents/doc-files.ts), a picture is shrunk to a JPEG kept with the record so it opens and
// downloads, another file is kept whole when it is small enough for this browser's storage, and a bigger
// one is kept by its name and size only. Browser only.

import { asDataUrl, shrink } from "@/components/manufacturing/orders/dispute-files";
import { attachProblemOf, type MailFile } from "@/lib/admin/email";

/** A file kept whole up to this size (localStorage holds the record). */
export const KEEP_BYTES_MAX = 1_000_000;

/** A picked file as one to attach, or why it can't be. `count`: files the mail holds already. */
export async function mailFileOf(file: File, count: number): Promise<MailFile | string> {
  const problem = attachProblemOf(file.name, file.size, count);
  if (problem) return problem;
  const isImage = /^image\/(png|jpe?g)$/.test(file.type) || /\.(png|jpe?g)$/i.test(file.name);
  if (isImage) {
    const url = await shrink(file);
    return url ? { name: file.name, size: file.size, type: file.type || "image/jpeg", url } : `${file.name} couldn't be read as a picture.`;
  }
  const type = file.type || "application/octet-stream";
  if (file.size > KEEP_BYTES_MAX) return { name: file.name, size: file.size, type };
  const url = await asDataUrl(file);
  return { name: file.name, size: file.size, type, ...(url ? { url } : null) };
}

/** Every picked file in turn: the ones that fit, and the first reason one didn't. */
export async function mailFilesOf(list: FileList | File[], count: number): Promise<{ files: MailFile[]; problem: string | null }> {
  const files: MailFile[] = [];
  let problem: string | null = null;
  for (const f of Array.from(list)) {
    const got = await mailFileOf(f, count + files.length);
    if (typeof got === "string") problem ??= got;
    else files.push(got);
  }
  return { files, problem };
}
