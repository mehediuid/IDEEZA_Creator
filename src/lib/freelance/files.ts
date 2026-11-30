// Files people add to a job, a dispute or a revision (A09, C37). There is no file server: a picture
// is shrunk to a small JPEG kept with the record so it can open large; any other file is kept by
// its name, type and size. Browser only.

import { newId } from "./rules";
import type { Attachment } from "./types";

/** What the drop zone takes (A09: PNG, JPG, PDF, DOC, GIF, Video or DOCX). */
export const ACCEPT = ".png,.jpg,.jpeg,.gif,.pdf,.doc,.docx,video/*,image/png,image/jpeg,image/gif,application/pdf";
export const FILE_BYTES_MAX = 25 * 1024 * 1024;

const OK_TYPE = /^(image\/(png|jpe?g|gif)|application\/pdf|application\/msword|application\/vnd\.openxmlformats-officedocument\.wordprocessingml\.document|video\/.+)$/;
const OK_NAME = /\.(png|jpe?g|gif|pdf|docx?|mp4|mov|webm)$/i;

/** Why a file can't be added, or null. */
export function fileProblem(file: { name: string; type: string; size: number }): string | null {
  if (!OK_TYPE.test(file.type) && !OK_NAME.test(file.name)) return `${file.name} isn't a PNG, JPG, PDF, DOC, GIF, video or DOCX.`;
  if (file.size > FILE_BYTES_MAX) return `${file.name} is over 25 MB.`;
  return null;
}

function shrink(file: File, max = 960): Promise<string | undefined> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, max / Math.max(img.width, img.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(img.width * scale));
      canvas.height = Math.max(1, Math.round(img.height * scale));
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        URL.revokeObjectURL(url);
        resolve(undefined);
        return;
      }
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL("image/jpeg", 0.8));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(undefined);
    };
    img.src = url;
  });
}

/** A file as an attachment: a picture keeps a small copy that opens large. */
export async function attachmentOf(file: File): Promise<Attachment> {
  const isImage = /^image\/(png|jpe?g|gif)$/.test(file.type);
  const url = isImage ? await shrink(file) : undefined;
  return { id: newId("file"), name: file.name, type: file.type || "application/octet-stream", size: file.size, ...(url ? { url } : null) };
}

/** "412 KB", "2.6 MB". */
export function sizeText(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
