// Super Admin › Investor › Contact (Figma Super Admin V2 › Updated Contact, 14618:48630) and Investor ›
// Documents (2188:74209): the contact list is Investor Analytics' own investors with their holders, the
// search and two filters, adding / changing / deleting an investor, the documents sent to them, and both
// pages drawn from the panel's own parts.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";

const C = await import("../../.tmp-test/lib/admin/investor-contacts.js");
const I = await import("../../.tmp-test/lib/admin/investors-data.js");
const ID = await import("../../.tmp-test/lib/admin/investor-documents.js");
const P = await import("../../.tmp-test/lib/support/page-context.js");
const src = (p) => readFileSync(new URL(`../../src/${p}`, import.meta.url), "utf8");

const TODAY = "2026-12-18";
const rowsOf = (store = C.EMPTY_CONTACTS) => C.contactsOf(store, TODAY);

const HOLDER = { name: "Test Holder", address: "Gulshan 2, Dhaka", idNumber: "NID 1234567890", round: "seed", shareType: "common", amount: "5,000", on: "2025-06-10" };
const FORM = {
  ...C.EMPTY_CONTACT_FORM,
  name: "Test Investor",
  type: "Private",
  email: " Test.Investor@Example.com",
  country: "BD",
  city: "Dhaka",
  holders: [HOLDER],
};

test("CON-1 the contacts are Investor Analytics' investors: one investment each, split between its holders", () => {
  const rows = rowsOf();
  const analytics = I.sampleInvestorsOf(TODAY);
  assert.equal(rows.length, analytics.length, "the same people");
  for (const a of analytics) {
    const c = rows.find((r) => r.id === a.id);
    assert.ok(c, a.name);
    assert.equal(c.name, a.name);
    assert.equal(c.type, a.type);
    assert.equal(c.country, a.country);
    assert.equal(c.amount, a.invested, `${a.name}: the holders add up to the investment`);
    assert.equal(c.shares, a.shares, `${a.name}: the same shares`);
    assert.equal(c.color, a.color, `${a.name}: the same colour`);
    assert.equal(c.status, a.status);
    assert.ok(Math.abs(c.ownership - a.ownership) < 1e-9, `${a.name}: the same part of the company`);
    assert.ok(c.holdings.every((h) => h.amount % 50 === 0 && h.on === a.joinedOn && C.roundName(h.round) === a.round));
    assert.ok(c.email.endsWith("@example.com"), "sample emails go nowhere");
    assert.ok(c.city && c.phone.startsWith("+"));
    assert.ok(c.files.length >= 2 && c.files.every((f) => f.url === undefined), "sample files have nothing in them");
  }
  // Some hold their shares with someone else; nobody holds a round that hasn't opened.
  assert.ok(rows.filter((c) => c.holders.length === 2).length >= 6);
  assert.ok(rows.every((c) => c.rounds.every((r) => r !== "series-b" && r !== "ipo")));
  // Two sold every share: Closed, no part of the company now.
  const closed = rows.filter((c) => c.status === "Closed");
  assert.deepEqual(closed.map((c) => c.name).sort(), ["Noah Kim", "Tanvir Hossain"]);
  assert.ok(closed.every((c) => c.ownership === 0 && c.closedOn));
  // Newest first, the same on every visit; the newest still being checked.
  for (let i = 1; i < rows.length; i += 1) assert.ok(rows[i - 1].joinedOn >= rows[i].joinedOn);
  assert.equal(rows.find((c) => c.name === "Amir Shalev").verified, false);
  assert.equal(rows.find((c) => c.name === "Lily Chen").verified, true);
  // No real venture firm on the list.
  for (const firm of ["Sequoia", "Andreessen", "Benchmark", "Greylock", "Accel", "Kleiner", "Lightspeed", "Index Ventures", "Battery", "Insight Partners"])
    assert.ok(!rows.some((c) => c.name.includes(firm) || c.holders.some((h) => h.name.includes(firm))), firm);
  assert.deepEqual(rowsOf().map((c) => c.id), rows.map((c) => c.id));
});

test("CON-2 search by an investor's or a holder's name, then round and type of share", () => {
  const rows = rowsOf();
  const by = (f) => C.filterContacts(rows, { ...C.NO_CONTACT_FILTERS, ...f });
  assert.equal(by({}).length, rows.length);
  assert.ok(!C.isContactFiltered(C.NO_CONTACT_FILTERS));
  assert.deepEqual(by({ q: " layla " }).map((c) => c.name), ["Omar Farouk"], "a holder's name finds their investor");
  assert.ok(by({ round: "seed" }).every((c) => c.rounds.includes("seed")));
  assert.ok(by({ round: "pre-seed" }).length >= 1);
  assert.equal(by({ round: "series-b" }).length, 0);
  assert.ok(by({ share: "preferred" }).every((c) => c.shareTypes.includes("preferred")));
  assert.ok(by({ share: "common", round: "series-a" }).length >= 1);
  assert.equal(C.roundsOpenedBy(TODAY).map((r) => r.name).join(", "), "Pre-seed, Seed, Series A", "the round filter offers the rounds that have run");
  assert.equal(by({ q: "nobody here" }).length, 0);
});

test("CON-3 adding, changing and deleting an investor: every field's rule and the store", () => {
  const others = rowsOf().map((c) => ({ email: c.email, name: c.name }));
  const e = C.contactErrors(C.EMPTY_CONTACT_FORM, TODAY, others);
  assert.deepEqual(Object.keys(e).sort(), ["city", "country", "email", "holders", "name", "type"]);
  assert.deepEqual(C.contactErrors(FORM, TODAY, others), {});
  assert.equal(C.contactErrors({ ...FORM, email: "omar.farouk@example.com" }, TODAY, others).email, "Omar Farouk already has this email.");
  assert.equal(C.contactErrors({ ...FORM, finderFee: "150" }, TODAY, others).finderName, "Name who found them, or clear the fee.");
  const holder = (h) => C.contactErrors({ ...FORM, holders: [{ ...HOLDER, ...h }] }, TODAY, others).holders?.[0] ?? {};
  assert.equal(holder({ on: "2026-02-01" }).on, "Seed ran from 1 Apr 2025 to 31 Dec 2025.", "a day inside the round");
  assert.equal(holder({ on: "2027-01-01" }).on, "It can't be a day still to come.");
  assert.equal(holder({ round: "series-b" }).round, "Series B hasn't opened.");
  assert.equal(holder({ amount: "20" }).amount, "At least $50.");
  assert.equal(holder({ amount: "lots" }).amount, "Type the amount in dollars, like 18,500.");
  const crypto = C.contactErrors({ ...FORM, crypto: true, tokens: "1.5", discount: "95" }, TODAY, others);
  assert.ok(crypto.tokens && crypto.discount);
  assert.match(C.firstProblem(C.contactErrors({ ...FORM, holders: [{ ...HOLDER, idNumber: "" }] }, TODAY, others)), /^Holder 1: /);
  // Shares and ownership are worked out, never typed: $5,000 at Seed's $1 is 5,000 shares.
  assert.equal(C.holderFigures(HOLDER, TODAY).shares, 5000);
  assert.equal(C.sharesOf(1000, "pre-seed"), 2500);
  assert.equal(C.roundOptionsOf(TODAY).filter((o) => o.disabled).map((o) => o.label).join(", "), "Series B, IPO");
  // The record, then the store: added, changed, deleted, undone.
  const id = C.nextContactId(C.EMPTY_CONTACTS);
  const rec = C.recordOf({ ...FORM, crypto: true, tokens: "1,000", discount: "20" }, id, TODAY, null, others);
  assert.equal(rec.email, "test.investor@example.com");
  assert.deepEqual(rec.holders[0], { ...HOLDER, amount: 5000 });
  assert.deepEqual(rec.crypto, { tokens: 1000, discount: 20 });
  assert.equal(rec.verified, false, "a new investor isn't verified yet");
  const samples = new Set(C.sampleRecordsOf(TODAY).map((r) => r.id));
  let store = C.withSaved(C.EMPTY_CONTACTS, rec, samples);
  let rows = rowsOf(store);
  assert.equal(rows.length, rowsOf().length + 1);
  assert.equal(rows.find((c) => c.id === id).shares, 5000);
  // A sample changed keeps its verification and Closed day.
  const noah = rowsOf().find((c) => c.name === "Noah Kim");
  const changed = C.recordOf({ ...C.formOf(noah), city: "Busan" }, noah.id, TODAY, noah, others.filter((o) => o.email !== noah.email));
  store = C.withSaved(store, changed, samples);
  const noahNow = rowsOf(store).find((c) => c.id === noah.id);
  assert.equal(noahNow.city, "Busan");
  assert.equal(noahNow.status, "Closed");
  assert.ok(noahNow.edited);
  store = C.withDeleted(store, noah.id);
  assert.ok(!rowsOf(store).some((c) => c.id === noah.id));
  store = C.withRestored(store, noah.id);
  assert.ok(rowsOf(store).some((c) => c.id === noah.id));
  // What this browser holds is read back; junk is dropped.
  const back = C.contactsStoreOf(JSON.parse(JSON.stringify(store)));
  assert.deepEqual(back, store);
  assert.deepEqual(C.contactsStoreOf({ v: 1, added: [{ id: 3 }, null], edited: { x: { id: "y" } }, deleted: [1, "a"] }), { v: 1, added: [], edited: {}, deleted: ["a"] });
  assert.deepEqual(C.contactsStoreOf("nope"), C.EMPTY_CONTACTS);
});

test("IDOC-1 the documents sent to the investors: their papers, the reports while they held shares", () => {
  const rows = ID.investorSendsOf(ID.investorDocsStoreOf(null), TODAY);
  const people = rowsOf();
  assert.ok(rows.length >= 40, `${rows.length} sends`);
  assert.equal(new Set(rows.map((s) => s.id)).size, rows.length);
  for (let i = 1; i < rows.length; i += 1) assert.ok(rows[i - 1].at >= rows[i].at, "newest first");
  for (const s of rows) {
    const c = people.find((p) => p.email === s.email);
    assert.ok(c, `${s.name}: on the contact list`);
    assert.equal(s.name, c.name);
    assert.equal(s.kind, c.type);
    assert.equal(s.color, c.color);
    assert.ok(s.day <= TODAY && s.files.length >= 1 && s.files.every((f) => f.url === undefined));
  }
  for (const c of people) {
    const theirs = rows.filter((s) => s.email === c.email);
    assert.ok(theirs.some((s) => s.files[0].name === "Share purchase agreement.pdf") || c.joinedOn >= "2026-12-17", `${c.name} got their papers`);
    if (c.crypto) assert.ok(theirs.some((s) => s.files[0].name === "IDZ token purchase agreement.pdf"));
    const q3 = theirs.some((s) => s.day === "2026-10-20");
    assert.equal(q3, c.joinedOn < "2026-10-20" && (!c.closedOn || c.closedOn > "2026-10-20"), `${c.name}: the Q3 report only while holding shares`);
    if (c.closedOn) assert.ok(theirs.some((s) => s.files[0].name === "Share transfer confirmation.pdf"));
  }
  // The same rules as Service Provider › Documents: the type filter, the email fill, a new send's id.
  const vc = ID.investorSendsOf(ID.investorDocsStoreOf(null), TODAY).filter((s) => s.kind === "Venture capital");
  assert.ok(vc.length > 0);
  assert.deepEqual(ID.investorByEmail(people, " Omar.Farouk@example.com"), { name: "Omar Farouk", kind: "Family office" });
  assert.equal(ID.investorByEmail(people, "someone@else.com"), null);
  assert.deepEqual(ID.investorDocsStoreOf({ v: 1, sent: [{ id: "x", name: "A", email: "a@b.co", kind: "Freelancer", owner: "super", files: [], at: 1 }] }).sent, [], "an investor's type only");
});

test("CON-4 the pages are the panel's own parts, with the Figma's columns, filters and drawers", () => {
  const page = src("components/admin/investors/contacts-page.tsx");
  const form = src("components/admin/investors/contact-form.tsx");
  const details = src("components/admin/investors/contact-details.tsx");
  for (const part of ["<DataTable<InvestorContact>", "<Pager", "<SearchInput", "<StateCard", "<Skeleton", "PostToastProvider", "<ConfirmDialog"]) assert.ok(page.includes(part), part);
  assert.deepEqual(
    [...page.slice(page.indexOf("const COLUMNS"), page.indexOf("type RowAction")).matchAll(/label: "([^"]+)"/g)].map((m) => m[1]),
    ["Investor name", "No. of shares", "Type of share", "Amount", "Ownership", "Investment round", "Status"],
    "the Figma's columns",
  );
  assert.deepEqual([...page.matchAll(/<FilterMenu\s+name="([^"]+)"/g)].map((m) => m[1]), ["Investment round", "Type of share"]);
  assert.equal((page.match(/hierarchy="primary"/g) ?? []).length, 1, "Add investor is the page's one brand fill");
  // Add Investor: the Figma's four parts in a right-side drawer, shares and ownership worked out.
  for (const part of ["<Drawer", ">General<", ">Investment details<", ">Crypto investment<", '"Document & compliance"', "Add another", "<LockedField", '"Crypto token investment"', 'type: "date"'])
    assert.ok(form.includes(part), part);
  for (const label of ["Investor name", "Investor type", "Email", "Country", "Phone", "Finder name", "Finder fees ($)", "City", "Holder name", "Address", "ID number (Passport/NID)", "Investment round", "Type of share", "Amount ($)", "Investment date", "Ownership", "No. of shares"])
    assert.ok(form.includes(`"${label}"`), label);
  for (const part of ["<Drawer", "Investment overview", ">Contact<", "Documents &amp; compliance", ">Crypto investment<", '"Edit"', '"Delete"']) assert.ok(details.includes(part), part);
  for (const f of [page, form, details]) assert.ok(!/#[0-9a-f]{3,6}\b/i.test(f), "no colours of its own");
  // Investor › Documents is Service Provider › Documents' page with an investor's words.
  const docs = src("components/admin/investors/documents-page.tsx");
  for (const part of ["<DocumentsList", 'nameLabel: "Investor name"', 'kindLabel: "Investor type"', "investorByEmail"]) assert.ok(docs.includes(part), part);
  // The routes, their names in a report, and the sidebar rows.
  for (const r of ["contact", "documents"]) assert.ok(existsSync(new URL(`../../src/app/(admin)/admin/investor/${r}/page.tsx`, import.meta.url)), r);
  assert.equal(P.pageRefFor("/admin/investor/contact").page, "Super Admin › Investor › Contact");
  assert.equal(P.pageRefFor("/admin/investor/documents").page, "Super Admin › Investor › Documents");
  const nav = src("components/admin/nav.ts");
  assert.match(nav, /slug: "investor\/contact", icon: Call02Icon, built: true/);
  assert.match(nav, /slug: "investor\/documents", icon: File02Icon, built: true/);
});
