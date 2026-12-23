// Super Admin › Email (Figma Super Admin V2 › Email, 1050:139801): IDEEZA Support's mailbox
// (lib/admin/email.ts). The mail is written by the panel's own people, Sent lists what the other pages
// sent (Service Provider › Documents, Investor › Documents, User Management's invitations), groups count
// their real members, and every change keeps the folders adding up.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const E = await import("../../.tmp-test/lib/admin/email.js");
const D = await import("../../.tmp-test/lib/admin/documents.js");
const ID = await import("../../.tmp-test/lib/admin/investor-documents.js");
const U = await import("../../.tmp-test/lib/admin/user-management.js");
const SP = await import("../../.tmp-test/lib/admin/service-providers.js");
const CON = await import("../../.tmp-test/lib/admin/investor-contacts.js");
const W = await import("../../.tmp-test/lib/admin/withdrawals.js");
const I = await import("../../.tmp-test/lib/admin/income.js");
const { addDays } = await import("../../.tmp-test/lib/blog/date-range.js");
const src = (p) => readFileSync(new URL(`../../src/${p}`, import.meta.url), "utf8");

// The samples' own day, after its working hours: every one of them has come.
const TODAY = "2026-12-23";
const NOW = Date.parse(`${TODAY}T18:00:00`);
const SRC = { documents: D.storeOf(null), investorDocuments: ID.investorDocsStoreOf(null), users: U.EMPTY_STORE };
const all = (store = E.EMPTY_EMAIL) => E.mailsOf(store, SRC, TODAY, NOW);

test("MAIL-1 every folder holds mail, newest first, and nothing lands after now", () => {
  const mails = all();
  for (const p of ["inbox", "sent", "draft", "trash"]) assert.ok(E.inPlace(mails, p).length > 0, p);
  for (let i = 1; i < mails.length; i++) assert.ok(mails[i - 1].at >= mails[i].at);
  assert.ok(mails.every((m) => m.at <= NOW));
  assert.ok(E.unreadOf(mails) > 0, "some inbox mail waits unread");
  assert.ok(
    E.inPlace(mails, "inbox").some((m) => m.files.length > 0),
    "some inbox mail has named files",
  );
});

test("MAIL-2 inbox mail comes from the panel's people", () => {
  const known = new Map(E.directoryOf(TODAY, U.EMPTY_STORE, { investors: CON.EMPTY_CONTACTS }));
  for (const m of E.inPlace(all(), "inbox")) {
    const staff = m.from.email.endsWith("@ideeza.com");
    const outsider = m.subject.startsWith("Application:");
    // The creator asking after a withdrawal is that withdrawal's person on Finance › Withdraw Request.
    const payout = /^Where is my withdrawal (WD\w+)\?$/.exec(m.subject);
    const payoutPerson = payout && [1, 2].flatMap((n) => W.withdrawalsOn(addDays(TODAY, -n), TODAY)).some((w) => w.id === payout[1] && I.personOf(w.person).email === m.from.email);
    // … and the one asking for a refund is that payment's person on Income Sources › AI Credits.
    const paid = /\((TXN-[\w-]+)\)/.exec(E.textOf(m.body));
    const buyer = paid && I.personOf(I.rowById(paid[1], TODAY).person).email === m.from.email;
    assert.ok(staff || outsider || payoutPerson || buyer || known.has(m.from.email), `${m.from.email} is on the panel (${m.subject})`);
  }
});

test("MAIL-3 Sent lists what the other pages sent, read from their records", () => {
  const sent = E.inPlace(all(), "sent");
  const providerSends = D.sendsOf(D.storeOf(null)).filter((x) => x.day <= TODAY && x.at <= NOW).length;
  assert.equal(sent.filter((m) => m.via === "Service Provider › Documents").length, providerSends);
  assert.ok(sent.some((m) => m.via === "Investor › Documents"));
  const invited = U.usersOf(U.EMPTY_STORE, TODAY).filter((u) => u.status === "invited");
  const providersInvited = SP.providersOf(SP.EMPTY_PROVIDERS, TODAY).filter((p) => p.invite);
  const invites = sent.filter((m) => m.subject === "You're invited to IDEEZA");
  assert.equal(invites.length, invited.length + providersInvited.length, "creators' and service providers'");
  // A new send on Service Provider › Documents is in Sent at once.
  const before = sent.length;
  const docs = D.storeOf({
    v: 1,
    sent: [
      {
        id: "doc-test",
        name: "Pearl River Manufacturing",
        email: "wei.chen@example.com",
        kind: "manufacturer",
        owner: "super",
        at: NOW - 60_000,
        files: [{ name: "Terms.pdf", size: 1000, type: "application/pdf" }],
      },
    ],
  });
  const after = E.inPlace(E.mailsOf(E.EMPTY_EMAIL, { ...SRC, documents: docs }, TODAY, NOW), "sent");
  assert.equal(after.length, before + 1);
  assert.ok(after.some((m) => m.files.some((f) => f.name === "Terms.pdf")));
});

test("MAIL-4 trash, move back and delete forever keep the folders adding up", () => {
  const mails = all();
  const inbox = E.inPlace(mails, "inbox");
  const ids = inbox.slice(0, 2).map((m) => m.id);
  let s = E.withTrashed(E.EMPTY_EMAIL, mails, ids, NOW);
  let now = all(s);
  assert.equal(E.inPlace(now, "inbox").length, inbox.length - 2);
  assert.equal(E.inPlace(now, "trash").length, E.inPlace(mails, "trash").length + 2);
  assert.equal(E.inPlace(now, "trash")[0].box, "inbox", "Trash keeps where it came from");
  s = E.withRestored(s, now, [ids[0]]);
  now = all(s);
  assert.equal(E.inPlace(now, "inbox").length, inbox.length - 1);
  s = E.withDeletedForever(s, [ids[1]]);
  now = all(s);
  assert.equal(now.length, mails.length - 1);
  assert.ok(!now.some((m) => m.id === ids[1]));
});

test("MAIL-5 read and unread follow the record; filters and the select menu", () => {
  const mails = all();
  const unread = E.inPlace(mails, "inbox").filter((m) => !m.read);
  const s = E.withRead(E.EMPTY_EMAIL, mails, [unread[0].id], true);
  assert.equal(E.unreadOf(all(s)), E.unreadOf(mails) - 1);
  const inbox = E.inPlace(mails, "inbox");
  assert.deepEqual(
    E.filterMails(inbox, { q: "", show: "unread", day: null }).map((m) => m.id),
    unread.map((m) => m.id),
  );
  assert.ok(E.filterMails(inbox, { q: "", show: "files", day: null }).every((m) => m.files.length));
  assert.deepEqual(
    E.pickRows(inbox, "unread"),
    unread.map((m) => m.id),
  );
  assert.equal(E.pickRows(inbox, "none").length, 0);
  assert.ok(E.readFilterHeldOf("sent", "unread"), "Read/Unread are greyed in Sent");
  assert.equal(E.readFilterHeldOf("inbox", "unread"), null);
});

test("MAIL-6 an address is checked as it is typed", () => {
  assert.equal(E.addressProblemOf("not-an-address", []), E.INVALID_EMAIL);
  assert.equal(E.INVALID_EMAIL, "Invalid email. Please enter a valid one.");
  assert.equal(E.addressProblemOf("wei.chen@example.com", []), null);
  assert.ok(E.addressProblemOf("wei.chen@example.com", ["wei.chen@example.com"]));
});

test("MAIL-7 sending: held with why, lands in Sent, a draft leaves Draft", () => {
  assert.ok(E.sendHeldOf(E.EMPTY_COMPOSE));
  const f = { ...E.EMPTY_COMPOSE, to: ["wei.chen@example.com"], subject: "Hello", body: "<p>Hi {Name}</p>" };
  assert.match(E.sendHeldOf(f), /\{Name\}/);
  const ok = { ...f, body: "<p>Hi Wei</p>" };
  assert.equal(E.sendHeldOf(ok), null);
  const dir = E.directoryOf(TODAY, U.EMPTY_STORE, { investors: CON.EMPTY_CONTACTS });
  const draft = E.inPlace(all(), "draft")[0];
  const m = E.mailOfForm(ok, "out-test", "sent", NOW, [], dir);
  const s = E.withDeletedForever(E.withMail(E.EMPTY_EMAIL, m), [draft.id]);
  const now = all(s);
  assert.equal(E.inPlace(now, "sent")[0].id, "out-test");
  assert.equal(E.inPlace(now, "draft").length, E.inPlace(all(), "draft").length - 1);
  assert.equal(m.to[0].name, dir.get("wei.chen@example.com"), "the name the panel knows");
});

test("MAIL-8 a template fills {Name} for one known person; forward carries the files", () => {
  const groups = E.groupsOf(E.EMPTY_EMAIL, TODAY);
  const tpls = E.templatesOf(E.EMPTY_EMAIL, TODAY);
  const kyc = tpls.find((t) => t.id === "tpl-kyc");
  const dir = E.directoryOf(TODAY, U.EMPTY_STORE, { investors: CON.EMPTY_CONTACTS });
  const [email, name] = [...dir.entries()][0];
  const f = E.withTemplateApplied({ ...E.EMPTY_COMPOSE, to: [email] }, kyc, dir);
  assert.ok(!f.body.includes("{Name}"));
  assert.ok(f.body.includes(E.escapeHtml(E.firstOf(name))));
  assert.equal(f.template, "tpl-kyc");
  const withFiles = E.inPlace(all(), "inbox").find((m) => m.files.length);
  const fwd = E.forwardFormOf(withFiles);
  assert.equal(fwd.files.length, withFiles.files.length);
  assert.match(fwd.subject, /^Fwd: /);
  assert.ok(groups.length >= 5);
});

test("MAIL-9 groups count their real members", () => {
  const groups = E.groupsOf(E.EMPTY_EMAIL, TODAY);
  const makers = groups.find((g) => g.id === "grp-manufacturers");
  const active = SP.providersOf(SP.EMPTY_PROVIDERS, TODAY).filter((p) => p.kind === "manufacturer" && (p.status === "active" || p.status === "reopened"));
  assert.equal(makers.members.length, active.length);
  assert.equal(E.membersWords(1234), "Total members: 1,234");
  const s = E.withGroup(E.EMPTY_EMAIL, { ...makers, members: makers.members.slice(1), source: null });
  assert.equal(E.groupsOf(s, TODAY).find((g) => g.id === "grp-manufacturers").members.length, active.length - 1);
  assert.ok(E.groupHeldOf({ name: "", members: [] }, groups));
  assert.match(E.groupHeldOf({ name: "Manufacturers", members: ["a@b.co"] }, groups), /already/);
  const gone = E.withoutGroup(E.EMPTY_EMAIL, "grp-manufacturers");
  assert.ok(!E.groupsOf(gone, TODAY).some((g) => g.id === "grp-manufacturers"));
});

test("MAIL-10 the store reads back only what it wrote", () => {
  assert.deepEqual(E.emailStoreOf(null), E.EMPTY_EMAIL);
  assert.deepEqual(E.emailStoreOf({ v: 2 }), E.EMPTY_EMAIL);
  const mails = all();
  const s = E.withTrashed(E.EMPTY_EMAIL, mails, [mails[0].id], NOW);
  assert.deepEqual(E.emailStoreOf(JSON.parse(JSON.stringify(s))), s);
});

test("MAIL-11 the page is the panel's: its own route, toast with Undo, DS parts only, no raw HTML", () => {
  const page = src("app/(admin)/admin/email/page.tsx");
  assert.match(page, /Email · IDEEZA Super Admin/);
  const ui = ["email-page", "mail-list", "mail-reader", "mail-form", "composer", "templates", "groups", "email-parts", "mail-editor"]
    .map((f) => src(`components/admin/email/${f}.tsx`))
    .join("\n");
  assert.match(ui, /PostToastProvider/);
  assert.match(ui, /ConfirmDialog/);
  assert.ok(!/dangerouslySetInnerHTML/.test(ui), "mail words drawn by the editor's schema, never raw HTML");
  assert.ok(!/#[0-9a-fA-F]{6}\b/.test(ui), "no hard-coded colours");
  const view = src("components/admin/email/email-page.tsx");
  assert.ok(!/<PageHeader\b/.test(view), "no page title: the Figma's folder card and list start at the top");
  assert.match(view, /<h1 className="sr-only">/, "the title stays for screen readers");
  assert.ok(!/description=/.test(view), "no line under the title (the Figma has none)");
  assert.ok(!/<(button|select|textarea)\b/.test(ui), "controls are DS parts, none drawn by hand");
  assert.ok(!/\b(?:text|bg|border|ring)-\[(?:color:)?var\(--color/.test(ui), "colours only through the DS classes");
  assert.ok(!/style=\{/.test(ui), "no inline style");
});
