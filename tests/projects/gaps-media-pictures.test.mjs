// The project's own pictures on its Media tab (dev team's gap list, item 24, 2026-12-13): upload PNG/JPG/WebP up
// to ten at a time, delete any picture (a build picture only leaves Media), the cover falls back to the next one.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const M = await import("../../.tmp-test/lib/manual/project-media.js");
const R = await import("../../.tmp-test/lib/manual/project-read.js");
const SRC = join(dirname(fileURLToPath(import.meta.url)), "../../src");
const code = (src) => src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
const read = (path) => code(readFileSync(join(SRC, path), "utf8"));

const pic = (id, url) => ({ id, url, name: id, at: 1 });

test("PIC-1: picks are checked: types, size, ten at a time", () => {
  const f = (name, type, size = 1000) => ({ name, type, size });
  const c = M.checkPicks([f("a.png", "image/png"), f("b.gif", "image/gif"), ...Array.from({ length: 11 }, (_, i) => f(`${i}.jpg`, "image/jpeg"))]);
  assert.equal(c.take, 10);
  assert.equal(c.tooMany, 2);
  assert.deepEqual(c.refused.map((r) => r.name), ["b.gif"]);
  assert.match(M.pickLineOf(c, 0), /Only the first 10 were added\..*b\.gif isn't a PNG, JPG or WebP\./);
  assert.equal(M.pickLineOf(M.checkPicks([f("a.webp", "image/webp")]), 0), null);
  assert.equal(M.pictureNameOf("Desk photo.final.JPG"), "Desk photo.final");
});

test("PIC-2: the record keeps uploads and hidden build pictures; the cover reads both", () => {
  let m = M.withPictures(undefined, [pic("a", "/u/a.jpg"), pic("b", "/u/b.jpg")]);
  m = M.withHidden(m, "/build/1.png");
  assert.deepEqual(M.mediaIn(m), m);
  assert.equal(M.mediaIn({ pictures: [], hidden: [] }), undefined);
  assert.deepEqual(M.withoutPicture(m, "a").pictures.map((p) => p.id), ["b"]);
  const project = { cover: { buildId: M.UPLOAD_BUILD_ID, productId: "b" }, media: m };
  assert.equal(R.coverOf(project, []), "/u/b.jpg", "an uploaded cover");
  assert.equal(R.coverOf({ cover: null, media: m }, []), "/u/b.jpg", "no build pictures: the newest upload");
  assert.equal(R.coverOf({ cover: null }, []), null);
});

test("PIC-3: the tab offers Upload pictures and Delete with its confirm, through the edit gate", () => {
  const tab = read("components/projects/details/media-tab.tsx");
  assert.match(tab, /pictureTilesOf\(project, refs\)/);
  assert.match(tab, /<UploadPictures edits=\{pictures\} \/>/);
  assert.match(tab, /onDelete=\{showCoverControl \? \(\) => pictures\.askDelete\(tile\) : undefined\}/);
  assert.match(tab, /`\$\{tile\.name\} · Uploaded`/);
  const p = read("components/projects/details/media-pictures.tsx");
  assert.match(p, /title="Delete this picture\?"/);
  assert.match(p, /gate\.guard\("cover", open\)/, "a lock refuses with its line");
  assert.match(p, /uploadInspiration\(data\)/, "kept where the app keeps uploaded images");
  assert.match(p, /PICTURE_MAX_SIDE/);
  assert.match(p, /pinnedGone \? \{ cover: next \?/, "deleting the cover falls back to the next picture");
  assert.match(read("lib/manual/projects.tsx"), /media: mediaIn,/);
});
