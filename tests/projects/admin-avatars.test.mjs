// Super Admin › Avatars (Figma Super Admin V2 › "Avatars", 601:191644): the website's own people pictures as
// samples, adding one (its name from the file), Visibility, Delete, the search and the two filters, and the
// page drawn from the panel's own parts.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";

const A = await import("../../.tmp-test/lib/admin/avatars.js");
const src = (p) => readFileSync(new URL(`../../src/${p}`, import.meta.url), "utf8");
const E = A.EMPTY_AVATARS;

test("AV-1 the samples are the site's own pictures, named by their files", () => {
  const list = A.avatarsOf(E);
  assert.equal(list.length, 7);
  for (const a of list) {
    assert.ok(existsSync(new URL(`../../public${a.src}`, import.meta.url)), a.src);
    assert.equal(a.name, A.nameOfFile(a.src));
  }
});

test("AV-2 a file's name without its extension is the avatar's name; only pictures are taken", () => {
  assert.equal(A.nameOfFile("Ideeza logo.png"), "Ideeza logo");
  assert.equal(A.nameOfFile("C:\\pics\\me.final.jpeg"), "me.final");
  assert.equal(A.fileProblemOf({ name: "a.png", type: "image/png", size: 1000 }), null);
  assert.ok(A.fileProblemOf({ name: "a.gif", type: "image/gif", size: 1000 }));
  assert.ok(A.fileProblemOf({ name: "a.png", type: "image/png", size: 11 * 1024 * 1024 }));
});

test("AV-3 Add Now waits for every field, then the avatar leads the list, visible", () => {
  const p = A.avatarProblemsOf(A.EMPTY_AVATAR_FORM);
  assert.ok(p.type && p.category && p.file);
  assert.equal(A.addAvatarOf(E, A.EMPTY_AVATAR_FORM, 1), null);
  const r = A.addAvatarOf(E, { type: "freelancer", category: "female", file: { fileName: "Rana.png", src: "data:image/webp;base64,AA==" } }, 5);
  assert.equal(r.avatar.name, "Rana");
  assert.equal(A.avatarsOf(r.store)[0].id, r.avatar.id);
  assert.ok(r.avatar.visible);
  assert.deepEqual(A.avatarsStoreOf(JSON.parse(JSON.stringify(r.store))), r.store);
  assert.deepEqual(A.avatarsStoreOf({ added: [{ id: "x", src: "javascript:1", name: "n", type: "user", category: "male" }] }).added, []);
});

test("AV-4 Visibility, Delete and the filters", () => {
  const first = A.avatarsOf(E)[0];
  const hidden = A.withVisible(E, first.id, false);
  assert.equal(A.avatarsOf(hidden)[0].visible, false);
  assert.ok(!A.avatarsOf(A.withoutAvatar(E, first.id)).some((a) => a.id === first.id));
  const list = A.avatarsOf(E);
  assert.ok(A.filterAvatars(list, { ...A.NO_AVATAR_FILTERS, type: "manufacturer" }).every((a) => a.type === "manufacturer"));
  assert.equal(A.filterAvatars(list, { ...A.NO_AVATAR_FILTERS, category: "female" }).length, 0);
  assert.equal(A.filterAvatars(list, { ...A.NO_AVATAR_FILTERS, q: "john" }).length, 1);
});

test("AV-5 the page: Figma words and the panel's parts", () => {
  const page = src("components/admin/avatars/avatars-page.tsx");
  const dialog = src("components/admin/avatars/add-avatar-dialog.tsx");
  for (const w of ["Avatars", "Category", "User Type", "Visibility", "View", "Delete Avatar", "Sample avatars"])
    assert.ok(page.includes(w), w);
  for (const w of ["Add New Avatar", "Choose Avatar Type", "Choose Category", "Upload Avatar", "Choose File", "Add Now"]) assert.ok(dialog.includes(w), w);
  for (const part of ["DataTable", "Toggle", "ConfirmDialog", "StateCard", "ModalFrame"]) assert.ok(page.includes(part), part);
  assert.ok(!/#[0-9a-f]{6}\b|rgb\(/i.test(page + dialog), "no colour of its own");
});
