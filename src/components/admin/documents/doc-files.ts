// A document picked in Send New Documents (pdf, docx, xlsx, jpg, png). There is no file server: as the
// Dispute Center keeps its files, a picture is shrunk to a JPEG kept with the record so it previews and
// downloads, and another file is kept whole when it is small enough for this browser's storage. A bigger
// one is sent by its name and size only, and its row says it can't be opened here. Browser only.

import { asDataUrl, shrink } from "@/components/manufacturing/orders/dispute-files";
import { fileProblem, type DocFile } from "@/lib/admin/documents";

/** What the file picker offers. */
export const DOC_ACCEPT = [
  ".pdf",
  ".docx",
  ".xlsx",
  ".jpg",
  ".jpeg",
  ".png",
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "image/jpeg",
  "image/png",
].join(",");

/** A file kept whole up to this size (localStorage holds the record). */
export const KEEP_BYTES_MAX = 1_000_000;

/** A picked file as one to send, or why it can't be added. */
export async function docFileOf(file: File): Promise<DocFile | string> {
  const problem = fileProblem({ name: file.name, size: file.size });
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
