// Super Admin › Avatars (Figma Super Admin V2 › "Avatars", 601:191644): IDEEZA's library of ready-made
// profile pictures, each meant for one kind of user (Avatar Type) and one Category, shown or hidden with
// its Visibility switch.
//
// The Figma's dialog asks for no name but its table shows one: an avatar's name is its picture file's name
// without the extension ("Ideeza logo.png" → "Ideeza logo"). Samples (Prototype only) are the people
// pictures the IDEEZA website already uses (public/landing), named by their files. Nothing on the creator
// side offers these avatars yet (Prototype only: creators don't pick from this list yet), so Visibility and
// Delete change only this list.
//
// The record `ideeza:admin:avatars` holds only the admin's changes: avatars added here (their picture
// resized in the browser, kept as a data address in this browser), Visibility switched, deletions.
// Pure; relative imports only (node:test loads this).

export type AvatarType = "user" | "technician" | "super-technician" | "manufacturer" | "admin" | "super-admin" | "freelancer";
/** The Figma's order (the dialog's and the filter's). */
export const AVATAR_TYPES: readonly AvatarType[] = ["user", "technician", "super-technician", "manufacturer", "admin", "super-admin", "freelancer"];
export const AVATAR_TYPE_WORD: Record<AvatarType, string> = {
  user: "User",
  technician: "Technician",
  "super-technician": "Super Technician",
  manufacturer: "Manufacturer",
  admin: "Admin",
  "super-admin": "Super Admin",
  freelancer: "Freelancer",
};
export const isAvatarType = (s: unknown): s is AvatarType => typeof s === "string" && (AVATAR_TYPES as readonly string[]).includes(s);

export type AvatarCategory = "male" | "female" | "others";
export const CATEGORIES: readonly AvatarCategory[] = ["male", "female", "others"];
export const CATEGORY_WORD: Record<AvatarCategory, string> = { male: "Male", female: "Female", others: "Others" };
export const isCategory = (s: unknown): s is AvatarCategory => typeof s === "string" && (CATEGORIES as readonly string[]).includes(s);

export type Avatar = {
  id: string;
  /** The picture file's name without its extension. */
  name: string;
  /** A site address (samples) or a data address (added here). */
  src: string;
  type: AvatarType;
  category: AvatarCategory;
  visible: boolean;
  /** When it was added (epoch ms; samples: 0, they came with the site). */
  addedAt: number;
};

/** The website's own people pictures (the landing page's creator community and manufacturing reviewer). */
const SAMPLES: readonly Omit<Avatar, "addedAt">[] = [
  { id: "AV-1001", name: "avatar-orbit-center", src: "/landing/creator-community/avatar-orbit-center.png", type: "user", category: "male", visible: true },
  { id: "AV-1002", name: "avatar-orbit-top", src: "/landing/creator-community/avatar-orbit-top.png", type: "freelancer", category: "male", visible: true },
  { id: "AV-1003", name: "reviewer-avatar", src: "/landing/manufacturing/reviewer-avatar.png", type: "manufacturer", category: "male", visible: true },
  { id: "AV-1004", name: "avatar-orbit-right", src: "/landing/creator-community/avatar-orbit-right.png", type: "technician", category: "male", visible: false },
  { id: "AV-1005", name: "avatar-orbit-left", src: "/landing/creator-community/avatar-orbit-left.png", type: "user", category: "male", visible: true },
  { id: "AV-1006", name: "john-snow", src: "/landing/creator-community/john-snow.webp", type: "admin", category: "male", visible: true },
  {
    id: "AV-1007",
    name: "avatar-orbit-bottom",
    src: "/landing/creator-community/avatar-orbit-bottom.png",
    type: "super-technician",
    category: "male",
    visible: false,
  },
];
export const SAMPLE_AVATARS: readonly Avatar[] = SAMPLES.map((a) => ({ ...a, addedAt: 0 }));

// ── The admin's record ───────────────────────────────────────────────────────

export const AVATARS_KEY = "ideeza:admin:avatars";
export type AvatarsStore = { v: 1; added: Avatar[]; visible: Record<string, boolean>; deleted: string[] };
export const EMPTY_AVATARS: AvatarsStore = { v: 1, added: [], visible: {}, deleted: [] };

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
export const NAME_MAX = 80;

function avatarOf(v: unknown): Avatar | null {
  if (!isObj(v) || typeof v.id !== "string" || !isAvatarType(v.type) || !isCategory(v.category)) return null;
  if (typeof v.src !== "string" || !(v.src.startsWith("data:image/") || v.src.startsWith("/"))) return null;
  const name = typeof v.name === "string" ? v.name.trim().slice(0, NAME_MAX) : "";
  if (!name) return null;
  return {
    id: v.id,
    name,
    src: v.src,
    type: v.type,
    category: v.category,
    visible: v.visible !== false,
    addedAt: typeof v.addedAt === "number" ? v.addedAt : 0,
  };
}

export function avatarsStoreOf(raw: unknown): AvatarsStore {
  if (!isObj(raw)) return EMPTY_AVATARS;
  const added = Array.isArray(raw.added) ? raw.added.map(avatarOf).filter((a): a is Avatar => !!a) : [];
  const visible: Record<string, boolean> = {};
  if (isObj(raw.visible)) for (const [k, v] of Object.entries(raw.visible)) if (typeof v === "boolean") visible[k] = v;
  const deleted = Array.isArray(raw.deleted) ? [...new Set(raw.deleted.filter((d): d is string => typeof d === "string"))] : [];
  return { v: 1, added, visible, deleted };
}

/** Every avatar the table lists: the newest added first, then the website's own, less the deleted. */
export function avatarsOf(s: AvatarsStore): Avatar[] {
  const gone = new Set(s.deleted);
  return [...[...s.added].sort((a, b) => b.addedAt - a.addedAt), ...SAMPLE_AVATARS]
    .filter((a) => !gone.has(a.id))
    .map((a) => (a.id in s.visible ? { ...a, visible: s.visible[a.id] } : a));
}

export const withVisible = (s: AvatarsStore, id: string, visible: boolean): AvatarsStore => ({ ...s, visible: { ...s.visible, [id]: visible } });
export const withoutAvatar = (s: AvatarsStore, id: string): AvatarsStore => (s.deleted.includes(id) ? s : { ...s, deleted: [...s.deleted, id] });

// ── Add New Avatar ───────────────────────────────────────────────────────────

/** The picture as the dialog holds it once chosen and resized. */
export type PickedFile = { fileName: string; src: string };
export type AvatarForm = { type: AvatarType | null; category: AvatarCategory | null; file: PickedFile | null };
export const EMPTY_AVATAR_FORM: AvatarForm = { type: null, category: null, file: null };
export type AvatarField = "type" | "category" | "file";

/** The pictures the dialog takes, and how big a file may be before it is resized. */
export const AVATAR_ACCEPT = ".png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp";
export const FILE_MAX_BYTES = 10 * 1024 * 1024;
/** The longest side an added avatar is kept at in this browser. */
export const AVATAR_SIDE = 512;

/** "Ideeza logo.png" → "Ideeza logo". */
export function nameOfFile(fileName: string): string {
  const base = fileName.split(/[\\/]/).pop() ?? fileName;
  const dot = base.lastIndexOf(".");
  return (dot > 0 ? base.slice(0, dot) : base).replace(/\s+/g, " ").trim().slice(0, NAME_MAX);
}

/** Why a chosen file can't be an avatar, or null. */
export function fileProblemOf(file: { name: string; type: string; size: number }): string | null {
  const ok = /^image\/(png|jpe?g|webp)$/.test(file.type) || /\.(png|jpe?g|webp)$/i.test(file.name);
  if (!ok) return "Choose a PNG, JPG or WebP picture.";
  if (file.size > FILE_MAX_BYTES) return "Choose a picture under 10 MB.";
  if (!nameOfFile(file.name)) return "The file needs a name: it becomes the avatar's name.";
  return null;
}

export function avatarProblemsOf(f: AvatarForm): Partial<Record<AvatarField, string>> {
  const out: Partial<Record<AvatarField, string>> = {};
  if (!f.type) out.type = "Choose who the avatar is for.";
  if (!f.category) out.category = "Choose a category.";
  if (!f.file) out.file = "Choose a picture.";
  return out;
}

/** The store with the new avatar (shown at once), or null while the form has a problem. */
export function addAvatarOf(s: AvatarsStore, f: AvatarForm, now: number): { store: AvatarsStore; avatar: Avatar } | null {
  if (!f.type || !f.category || !f.file) return null;
  const used = new Set([...SAMPLE_AVATARS.map((a) => a.id), ...s.added.map((a) => a.id)]);
  let n = 1001 + SAMPLE_AVATARS.length + s.added.length;
  while (used.has(`AV-${n}`)) n += 1;
  const avatar: Avatar = { id: `AV-${n}`, name: nameOfFile(f.file.fileName), src: f.file.src, type: f.type, category: f.category, visible: true, addedAt: now };
  return { store: { ...s, added: [...s.added, avatar] }, avatar };
}

// ── Search and filters ───────────────────────────────────────────────────────

export type AvatarFilters = { q: string; category: AvatarCategory | "all"; type: AvatarType | "all" };
export const NO_AVATAR_FILTERS: AvatarFilters = { q: "", category: "all", type: "all" };
export const isFiltered = (f: AvatarFilters) => f.q.trim() !== "" || f.category !== "all" || f.type !== "all";

/** Search reads the avatar's name. */
export function filterAvatars(list: readonly Avatar[], f: AvatarFilters): Avatar[] {
  const q = f.q.trim().toLowerCase();
  return list.filter(
    (a) => (!q || a.name.toLowerCase().includes(q)) && (f.category === "all" || a.category === f.category) && (f.type === "all" || a.type === f.type),
  );
}
