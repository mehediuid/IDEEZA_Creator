// The project's own pictures on its Media tab (dev team's gap list, item 24): pictures the owner uploads sit
// with the build pictures, and any picture can be deleted — an uploaded one is removed, a build picture is only
// hidden from Media (it stays in its build). Kept on the project record (`ManualProject.media`), so My
// projects, the marketplace page and the cover read the same thing.
//
// An uploaded picture is resized in the browser (longest side 1600 px) and kept where the app keeps uploaded
// images (the inspiration image's store, /api/concept/inspiration); the record holds its app URL. As a cover it
// is the source `{ buildId: "upload", productId: <picture id> }`, the cover field's own shape.
// Pure; relative imports only (node:test).

export const UPLOAD_BUILD_ID = "upload";
/** Pictures one pick takes; the rest are left out with a line saying so. */
export const PICTURES_PER_PICK = 10;
/** The longest side a picture is kept at, px. */
export const PICTURE_MAX_SIDE = 1600;
export const PICTURE_TYPES = ["image/png", "image/jpeg", "image/webp"] as const;
/** The largest file the picker takes before resizing. */
export const PICTURE_MAX_BYTES = 20 * 1024 * 1024;

export type ProjectPicture = { id: string; url: string; name: string; at: number };
export type ProjectMedia = {
  /** Uploaded, oldest first. */
  pictures: ProjectPicture[];
  /** Build pictures deleted from Media, by image URL: they stay in their build. */
  hidden: string[];
};

const isRec = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

/** A stored media record, field by field; undefined when there is nothing worth keeping. */
export function mediaIn(raw: unknown): ProjectMedia | undefined {
  if (!isRec(raw)) return undefined;
  const pictures = Array.isArray(raw.pictures)
    ? raw.pictures.filter(
        (p): p is ProjectPicture =>
          isRec(p) && typeof p.id === "string" && typeof p.url === "string" && p.url !== "" && typeof p.name === "string" && typeof p.at === "number",
      )
    : [];
  const hidden = Array.isArray(raw.hidden) ? raw.hidden.filter((u): u is string => typeof u === "string" && u !== "") : [];
  if (!pictures.length && !hidden.length) return undefined;
  const same =
    Array.isArray(raw.pictures) &&
    raw.pictures.length === pictures.length &&
    Array.isArray(raw.hidden) &&
    raw.hidden.length === hidden.length &&
    Object.keys(raw).length === 2;
  return same ? (raw as ProjectMedia) : { pictures, hidden };
}

const EMPTY: ProjectMedia = { pictures: [], hidden: [] };

export function withPictures(media: ProjectMedia | undefined, add: readonly ProjectPicture[]): ProjectMedia {
  const m = media ?? EMPTY;
  return { pictures: [...m.pictures, ...add.filter((a) => !m.pictures.some((p) => p.id === a.id))], hidden: m.hidden };
}

export function withoutPicture(media: ProjectMedia | undefined, id: string): ProjectMedia {
  const m = media ?? EMPTY;
  return { pictures: m.pictures.filter((p) => p.id !== id), hidden: m.hidden };
}

export function withHidden(media: ProjectMedia | undefined, url: string): ProjectMedia {
  const m = media ?? EMPTY;
  return m.hidden.includes(url) ? m : { pictures: m.pictures, hidden: [...m.hidden, url] };
}

export const isUploadSource = (src: { buildId: string } | null | undefined): boolean => src?.buildId === UPLOAD_BUILD_ID;

/** The uploaded picture a cover source names, or null. */
export function pictureOfSource(media: ProjectMedia | undefined, src: { buildId: string; productId: string } | null | undefined): ProjectPicture | null {
  if (!isUploadSource(src) || !src) return null;
  return media?.pictures.find((p) => p.id === src.productId) ?? null;
}

/** A picture's name from its file: the name without its extension, at most 60 characters. */
export function pictureNameOf(fileName: string): string {
  const base = fileName.replace(/\.[a-z0-9]+$/i, "").trim();
  return (base || "Picture").slice(0, 60);
}

export type PickCheck = { take: number; refused: { name: string; why: string }[]; tooMany: number };

/** Which picked files go ahead: PNG, JPG or WebP, under the size cap, the first ten. */
export function checkPicks(files: readonly { name: string; type: string; size: number }[]): PickCheck {
  const refused: PickCheck["refused"] = [];
  let take = 0;
  let tooMany = 0;
  for (const f of files) {
    if (!(PICTURE_TYPES as readonly string[]).includes(f.type)) refused.push({ name: f.name, why: "isn't a PNG, JPG or WebP" });
    else if (f.size > PICTURE_MAX_BYTES) refused.push({ name: f.name, why: "is larger than 20 MB" });
    else if (take >= PICTURES_PER_PICK) tooMany++;
    else take++;
  }
  return { take, refused, tooMany };
}

/** The line under the button after a pick: what didn't go in, and why. Null when everything did. */
export function pickLineOf(check: PickCheck, failed: number): string | null {
  const parts: string[] = [];
  if (check.tooMany) parts.push(`Only the first ${PICTURES_PER_PICK} were added. Pick up to ${PICTURES_PER_PICK} at a time.`);
  for (const r of check.refused.slice(0, 3)) parts.push(`${r.name} ${r.why}.`);
  if (check.refused.length > 3) parts.push(`${check.refused.length - 3} more couldn't be added.`);
  if (failed) parts.push(`${failed === 1 ? "1 picture" : `${failed} pictures`} couldn't be kept. Try again.`);
  return parts.length ? parts.join(" ") : null;
}
