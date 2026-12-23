// Super Admin › Service Provider › Documents (Figma Super Admin V2 › Ducuments, 2065:73222): what IDEEZA
// sent to its sample freelancers and manufacturers, the search and the three filters, sending new
// documents (every field, the files' rules), and the page drawn from the panel's own parts.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";

const D = await import("../../.tmp-test/lib/admin/documents.js");
const F = await import("../../.tmp-test/lib/freelance/people.js");
const M = await import("../../.tmp-test/lib/manufacturing/manufacturers.js");
const U = await import("../../.tmp-test/lib/admin/user-management.js");
const P = await import("../../.tmp-test/lib/support/page-context.js");
const src = (p) => readFileSync(new URL(`../../src/${p}`, import.meta.url), "utf8");

const rowsOf = (store = D.EMPTY_DOCUMENTS) => D.sendsOf(store);
const FORM = {
  name: "Nick Rough",
  email: "Nick.Rough@Example.com ",
  kind: "freelancer",
  owner: "super",
  files: [{ name: "Brief.pdf", size: 120_000, type: "application/pdf", url: "data:application/pdf;base64,AA==" }],
};

test("DOC-1 the samples went to the creator side's own freelancers and manufacturers", () => {
  const rows = rowsOf();
  assert.ok(rows.length >= 40, `${rows.length} sends`);
  assert.equal(new Set(rows.map((s) => s.id)).size, rows.length, "one id each");
  for (let i = 1; i < rows.length; i += 1) assert.ok(rows[i - 1].at >= rows[i].at, "newest first");
  for (const s of rows) {
    assert.ok(s.sample);
    assert.ok(s.files.length >= 1, "a send carries at least one file");
    assert.ok(s.day >= "2025-01-01" && s.day <= "2026-12-23", s.day);
    assert.ok(D.KINDS.includes(s.kind) && D.OWNERS.includes(s.owner));
    for (const f of s.files) assert.equal(f.url, undefined, "a sample file has nothing in it");
  }
  // Every provider is one of the creator side's, at its own email (a manufacturer's contact).
  for (const f of F.FREELANCERS) {
    const theirs = rows.filter((s) => s.email === f.email);
    assert.ok(theirs.every((s) => s.name === f.name && s.kind === "freelancer" && s.color === f.tone));
    assert.ok(theirs.some((s) => s.files[0].name === "IDEEZA Freelancer Agreement.pdf"), `${f.name} got the agreement`);
    assert.ok(theirs.some((s) => s.day === "2026-11-20"), `${f.name} got the terms update`);
  }
  for (const m of M.MANUFACTURERS) {
    const theirs = rows.filter((s) => s.name === m.name);
    assert.ok(theirs.length >= 2);
    assert.ok(theirs.every((s) => s.email === U.emailOf(m.contact) && s.kind === "manufacturer"));
    assert.ok(theirs.some((s) => s.files[0].name === "IDEEZA Manufacturer Agreement.pdf"));
  }
  // A document sent to many is one file, so one size; both owners sent some.
  const sizes = new Map();
  for (const s of rows)
    for (const f of s.files) {
      if (/audit/i.test(f.name)) continue;
      if (sizes.has(f.name)) assert.equal(sizes.get(f.name), f.size, f.name);
      sizes.set(f.name, f.size);
    }
  assert.ok(rows.some((s) => s.owner === "super") && rows.some((s) => s.owner === "admin"));
  assert.ok(rows.some((s) => s.files.length > 1) && rows.some((s) => s.day > "2026-11-20"), "packs and recent sends");
  assert.deepEqual(rowsOf().map((s) => s.id), rows.map((s) => s.id), "the same on every visit");
});

test("DOC-2 search by name or email, then type, owner and days", () => {
  const rows = rowsOf();
  const by = (f) => D.filterSends(rows, { ...D.NO_DOC_FILTERS, ...f });
  assert.equal(by({}).length, rows.length);
  assert.ok(!D.isFiltered(D.NO_DOC_FILTERS));
  const nick = by({ q: "  NICK " });
  assert.ok(nick.length >= 2 && nick.every((s) => s.name === "Nick Rough"));
  assert.ok(by({ q: "lena.zhou@" }).every((s) => s.name === "PrecisionCircuit Co."));
  assert.ok(by({ kind: "manufacturer" }).every((s) => s.kind === "manufacturer"));
  assert.ok(by({ owner: "admin" }).every((s) => s.owner === "admin"));
  const range = { from: "2026-11-20", to: "2026-11-20" };
  assert.equal(by({ range }).length, F.FREELANCERS.length + M.MANUFACTURERS.length + 4, "the terms update went to everyone that day");
  assert.ok(D.isFiltered({ ...D.NO_DOC_FILTERS, range }));
  assert.equal(by({ q: "nobody here" }).length, 0);
});

test("DOC-3 sending: every field, the files' rules, and the record kept", () => {
  const e = D.sendErrors(D.EMPTY_SEND);
  assert.deepEqual(Object.keys(e).sort(), ["email", "files", "kind", "name", "owner"]);
  assert.equal(D.sendErrors({ ...FORM, email: "nick@" }).email, "Type the whole email, like name@example.com.");
  assert.deepEqual(D.sendErrors(FORM), {});
  assert.match(D.sendErrors({ ...FORM, files: [{ name: "setup.exe", size: 10, type: "" }] }).files, /only pdf, docx, xlsx, jpg, png/);
  assert.match(D.sendErrors({ ...FORM, files: [{ name: "drawing.pdf", size: 26_000_000, type: "application/pdf" }] }).files, /over 25 MB/);
  assert.equal(D.sendErrors({ ...FORM, files: Array.from({ length: 11 }, () => FORM.files[0]) }).files, "Up to 10 files.");
  assert.equal(D.fileProblem({ name: "photo.JPEG", size: 10 }), null, "jpeg is a jpg");
  // A sample provider's email fills in their type; someone new has none.
  assert.equal(D.providerByEmail(" lena.zhou@example.com").kind, "manufacturer");
  assert.equal(D.providerByEmail("someone@else.com"), null);
  // From a row: the provider filled in, nothing else.
  const row = rowsOf()[0];
  assert.deepEqual(D.sendFormFor(row), { ...D.EMPTY_SEND, name: row.name, email: row.email, kind: row.kind });
  // The record: trimmed, lower-case email, files as picked; none while a field is missing.
  assert.equal(D.sentOf({ ...FORM, owner: null }, "doc-9", 1), null);
  const at = Date.UTC(2026, 11, 24, 10);
  const rec = D.sentOf(FORM, D.nextIdOf(rowsOf()), at);
  assert.equal(rec.email, "nick.rough@example.com");
  assert.equal(rec.id, `doc-${1001 + rowsOf().length}`, "after every send on the page");
  const store = D.storeOf({ v: 1, sent: [rec, { id: 3 }, null] });
  assert.equal(store.sent.length, 1, "junk dropped");
  assert.deepEqual(D.storeOf("nope"), D.EMPTY_DOCUMENTS);
  const rows = rowsOf(store);
  assert.equal(rows[0].id, rec.id, "the newest on top");
  assert.equal(rows[0].sample, false);
  assert.equal(rows[0].initials, "NR");
  assert.equal(rows[0].color, F.FREELANCERS.find((f) => f.name === "Nick Rough").tone, "a known provider keeps their colour");
  assert.equal(D.initialsOf("PrecisionCircuit Co."), "PC");
  assert.equal(D.filesWords(rows[0]), "1 file");
  assert.equal(D.sizeWords(1_400_000), "1.4 MB");
  assert.equal(D.extOf("Payment terms 2027.pdf"), "PDF");
});

test("DOC-4 the page is the panel's own parts, with the Figma's columns, filters and dialog", () => {
  const page = src("components/admin/documents/documents-page.tsx");
  const dialogs = src("components/admin/documents/document-dialogs.tsx");
  for (const part of ["<DataTable<DocumentSend<K>>", "<Pager", "<DateRangeFilter", "<SearchInput", "<StateCard", "<Skeleton", "PostToastProvider"]) assert.ok(page.includes(part), part);
  // The Figma's columns: the page's own words for who it sends to, then E-mail, Owner, Attachment, Date.
  assert.deepEqual(
    [...page.slice(page.indexOf("function columnsOf"), page.indexOf("type RowAction")).matchAll(/label: ("[^"]+"|page\.\w+)/g)].map((m) => m[1]),
    ["page.nameLabel", '"E-mail"', "page.kindLabel", '"Owner"', '"Attachment"', '"Date"'],
    "the Figma's columns",
  );
  assert.match(dialogs, /nameLabel: "Service provider name",\s*kindLabel: "Service provider type"/, "this page's words for them");
  assert.deepEqual([...page.matchAll(/<FilterMenu\s+name=(?:"([^"]+)"|\{page\.(\w+)\})/g)].map((m) => m[1] ?? m[2]), ["kindLabel", "Owner"], "the Figma's Creator filter is Owner");
  assert.match(page, /actions=\{<SendButton/, "Send New Documents is the page's main action");
  assert.equal((page.match(/hierarchy="primary"/g) ?? []).length, 1, "one brand fill on the page");
  assert.ok(!/#[0-9a-f]{3,6}\b/i.test(page + dialogs), "no colours of its own");
  // The send dialog: the Invite user dialog's form, the Dispute Center's attachment tiles.
  for (const part of ['title="Send New Documents"', "<Field", "<SelectMenu<K>", "<SelectMenu<Owner>", "<AttachmentField", "max={FILES_MAX}", "Send documents", "providerByEmail", "words.byEmail"]) assert.ok(dialogs.includes(part), part);
  assert.ok(!/Add Now|Select owner|Enter name here/.test(dialogs), "the Figma's mislabelled words are fixed");
  // The shared attachment field keeps the Dispute Center's own rules when nothing else is given.
  const field = src("components/manufacturing/orders/attachment-field.tsx");
  assert.match(field, /max = DISPUTE_FILES_MAX/);
  assert.match(field, /readFile = disputeFileOf/);
  // The route, its name in a report, and the sidebar row.
  assert.ok(existsSync(new URL("../../src/app/(admin)/admin/service-provider/documents/page.tsx", import.meta.url)));
  assert.equal(P.pageRefFor("/admin/service-provider/documents").page, "Super Admin › Service Provider › Documents");
  assert.match(src("components/admin/nav.ts"), /slug: "service-provider\/documents", icon: File02Icon, built: true/);
});
