// A project's app, read for the project page's "App" block (dev team's gap list, item 3). The App Builder
// (project ⋯ Add App, its own branch) keeps one record per project at `ideeza:app:<projectId>` (its
// lib/app-builder/store.ts); this reads only what the block shows — the name, whether it was built, when —
// and never writes the builder's record. Version and size are the build's `release` when it carries one (the
// demo app below); otherwise "1.0" and the size of the file the block hands out.
//
// The App Builder makes no installable Android app yet, so what "Download app (.apk)" gives is a small file
// that says what it is (Prototype only). The Smart Plant Pot demo project gets a built sample app, PlantPal 1.0,
// once per account (`plantDemoApp`, its own version flag), so the block can be seen.
// Pure apart from the injected storage; relative imports only (node:test).

export const APP_KEY_PREFIX = "ideeza:app:";
export const appKey = (projectId: string) => `${APP_KEY_PREFIX}${projectId}`;

/** The demo app's planting, once per account (part of the account's work: an `ideeza:` key). */
export const DEMO_APP_KEY = "ideeza:demo:app";
export const DEMO_APP_VERSION = 1;
export const DEMO_APP_PROJECT = "proj_demo_plant";

export type ProjectApp = {
  name: string;
  version: string;
  builtAt: number;
  /** The demo's sample app (Prototype only). */
  sample: boolean;
  /** What the download is named. */
  filename: string;
  /** What the download holds. */
  text: string;
  /** Its size in bytes (UTF-8). */
  bytes: number;
};

const isRec = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || "app";
const utf8Bytes = (s: string) => new TextEncoder().encode(s).length;

/** The app the block shows, or null when the project has none, or none built yet. */
export function projectAppOf(raw: unknown, projectId: string): ProjectApp | null {
  if (!isRec(raw) || raw.v !== 1 || raw.projectId !== projectId || typeof raw.name !== "string" || !raw.name.trim()) return null;
  const build = isRec(raw.lastBuild) ? raw.lastBuild : null;
  if (!build || typeof build.id !== "string") return null;
  const release = isRec(raw.release) ? raw.release : {};
  const name = raw.name.trim();
  const version = typeof release.version === "string" && release.version.trim() ? release.version.trim() : "1.0";
  const sample = release.sample === true;
  const builtAt = typeof build.at === "number" && Number.isFinite(build.at) ? build.at : 0;
  const screens = Array.isArray(raw.screens) ? raw.screens.length : 0;
  const text = [
    `${name} ${version}`,
    sample ? "Sample app · Prototype only" : "Made with the IDEEZA App Builder · Prototype only",
    "",
    "This file stands in for the Android app. The App Builder doesn't make an installable app yet.",
    `Screens: ${screens}`,
    `Built: ${builtAt ? new Date(builtAt).toISOString() : "not recorded"}`,
    "",
  ].join("\n");
  return { name, version, builtAt, sample, filename: `${slug(name)}-${slug(version)}${sample ? "-sample" : ""}.apk`, text, bytes: utf8Bytes(text) };
}

/** "Version 1.0 · 1 KB" — the block's line under the name. */
export function appLineOf(app: Pick<ProjectApp, "version" | "bytes">): string {
  const size = app.bytes < 1024 ? `${app.bytes} bytes` : `${Math.round(app.bytes / 1024).toLocaleString("en-GB")} KB`;
  return `Version ${app.version} · ${size}`;
}

/** The message a visitor's "Ask the owner for the app" starts with. */
export const askForAppText = (projectName: string) => `Could you share the ${projectName.trim() || "project"} app?`;

/** The demo's built sample app, in the App Builder's own record shape (so the builder opens it), with a
 *  `release` it doesn't read: the version and the sample mark. */
export function demoAppRecord(now: number): Record<string, unknown> {
  return {
    v: 1,
    id: "app_demo_plantpal",
    projectId: DEMO_APP_PROJECT,
    name: "PlantPal",
    createdAt: now,
    updatedAt: now,
    rev: 2,
    device: "android-compact",
    screens: [{ id: "scr_demo_home", name: "Home", items: [] }],
    blocks: {},
    settings: { icon: null, author: "", android: "Android 14", ios: "iOS 18" },
    style: { font: "inter", theme: "violet-light", button: "2" },
    lastBuild: { id: "build_demo_plantpal", at: now, rev: 2 },
    templateId: null,
    release: { version: "1.0", sample: true },
  };
}

type Store = Pick<Storage, "getItem" | "setItem">;

/** Plants the demo app on the Smart Plant Pot once per account: only while the project is there and has no app
 *  of its own. True when it wrote. */
export function plantDemoApp(storage: Store, now: number, hasProject: (id: string) => boolean): boolean {
  try {
    const raw = storage.getItem(DEMO_APP_KEY);
    const v = raw ? (JSON.parse(raw) as { v?: unknown }).v : 0;
    if (typeof v === "number" && v >= DEMO_APP_VERSION) return false;
  } catch {
    // A flag that doesn't read is planted over.
  }
  try {
    const wrote = hasProject(DEMO_APP_PROJECT) && storage.getItem(appKey(DEMO_APP_PROJECT)) === null;
    if (wrote) storage.setItem(appKey(DEMO_APP_PROJECT), JSON.stringify(demoAppRecord(now)));
    storage.setItem(DEMO_APP_KEY, JSON.stringify({ v: DEMO_APP_VERSION, at: now }));
    return wrote;
  } catch {
    return false;
  }
}
