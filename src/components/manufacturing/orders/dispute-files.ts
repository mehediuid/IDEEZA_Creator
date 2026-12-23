// Files added to a Dispute Center reply (H05: jpg, png, csv, docx). There is no file server: a
// picture is shrunk to a small JPEG kept with the record so it previews and downloads; a csv or
// docx is kept whole when it is small enough to live in this browser's storage. Browser only.

import type { DisputeFile } from "@/lib/manufacturing/rules";

/** What the file picker offers (the Figma's "(File type: jpg, png, csv, docx)"). */
export const DISPUTE_ACCEPT = ".jpg,.jpeg,.png,.csv,.docx,image/jpeg,image/png,text/csv,application/vnd.openxmlformats-officedocument.wordprocessingml.document";
/** A csv or docx kept whole up to this size (localStorage holds the record). */
export const KEEP_BYTES_MAX = 1024 * 1024;

export function asDataUrl(file: Blob): Promise<string | undefined> {
  return new Promise((resolve) => {
    const r = new FileReader();
    r.onload = () => resolve(typeof r.result === "string" ? r.result : undefined);
    r.onerror = () => resolve(undefined);
    r.readAsDataURL(file);
  });
}

export function shrink(file: File, max = 1280): Promise<string | undefined> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    const done = (v: string | undefined) => {
      URL.revokeObjectURL(url);
      resolve(v);
    };
    img.onload = () => {
      const scale = Math.min(1, max / Math.max(img.width, img.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(img.width * scale));
      canvas.height = Math.max(1, Math.round(img.height * scale));
      const ctx = canvas.getContext("2d");
      if (!ctx) return done(undefined);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      done(canvas.toDataURL("image/jpeg", 0.82));
    };
    img.onerror = () => done(undefined);
    img.src = url;
  });
}

/** A picked file as a reply's file, or why it can't be added. */
export async function disputeFileOf(file: File): Promise<DisputeFile | string> {
  const isImage = /^image\/(png|jpe?g)$/.test(file.type) || /\.(png|jpe?g)$/i.test(file.name);
  if (isImage) {
    const url = await shrink(file);
    return url ? { name: file.name, size: file.size, type: file.type || "image/jpeg", url } : `${file.name} couldn't be read as a picture.`;
  }
  if (file.size > KEEP_BYTES_MAX) return `${file.name} is over 1 MB, too big to keep in this browser.`;
  const url = await asDataUrl(file);
  return { name: file.name, size: file.size, type: file.type || "application/octet-stream", ...(url ? { url } : null) };
}
