// Super Admin: what one page says is what the others say (the mailbox, Blog, Success Story, Legal, FAQ,
// Authority Content, Feedback, Notification, Investor news, Profile and the creator's own Terms and Help).
// One short test a fixed fault, each comparing the two places.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const lib = (p) => import(`../../.tmp-test/lib/${p}.js`);
const [E, D, ID, U, SP, P, R, B, S, L, A, F, N, NT, AC, PAY, LV, DIS, I, PR] = await Promise.all(
  ["email", "documents", "investor-documents", "user-management", "service-providers", "projects", "reports", "blog", "success-stories", "legal", "authority", "feedback", "investor-news", "notification", "admin-account", "payroll", "staff-leave", "disputes", "income", "payroll-actions"].map((n) => lib(`admin/${n}`)),
);
const FAQ = await lib("support/faq");
const { blockTexts } = await lib("blog/doc");
const { addDays, dayKey } = await lib("blog/date-range");
const { SAMPLE_ANCHOR: TODAY } = await lib("admin/sample-day");
const src = (p) => readFileSync(new URL(`../../src/${p}`, import.meta.url), "utf8");

const NOW = Date.parse(`${TODAY}T18:00:00`);
const SRC = { documents: D.storeOf(null), investorDocuments: ID.investorDocsStoreOf(null), users: U.EMPTY_STORE, providers: SP.EMPTY_PROVIDERS };
const mails = (over = {}, store = E.EMPTY_EMAIL, today = TODAY) => E.mailsOf(store, { ...SRC, ...over }, today, Date.parse(`${today}T18:00:00`));
const byId = (rows, id) => rows.find((x) => x.id === id);
const restricting = (id) => ({ v: 1, restrictions: { [id]: { on: TODAY, reasons: ["reported"], other: "" } } });

test("DATA-E2 blog posts are the Blog page's live blogs, in a period and for a person", () => {
  const live = B.blogsOf({ store: B.EMPTY_BLOG_ADMIN, creator: null, today: TODAY }).filter((b) => b.status === "approved" || b.status === "featured");
  assert.equal(B.blogPostsOf(TODAY), live.length);
  const one = live.find((b) => b.writer.userId).writer;
  assert.equal(B.blogPostsOf(TODAY, { userId: one.userId }), live.filter((b) => b.writer.userId === one.userId).length);
  const range = { from: "2026-01-01", to: TODAY };
  assert.equal(B.blogPostsOf(TODAY, { range }), live.filter((b) => dayKey(b.approvedAt) >= range.from).length);
  const less = { store: B.deleting(B.EMPTY_BLOG_ADMIN, live[0].id), creator: null };
  assert.equal(B.blogPostsOf(TODAY, {}, less), live.length - 1, "a deleted blog leaves the count");
});

test("DATA-E4 Authority Content shows the points of Legal's newest version, and follows Unpublish", () => {
  const v = { id: "terms-v1.5.0", agreementId: "terms", name: "v1.5.0", points: [{ heading: "New point", description: "Words." }], file: null, createdOn: TODAY, updatedOn: null };
  const legal = L.withVersion(L.EMPTY_LEGAL, v);
  const rows = A.contentsOf(A.EMPTY_AUTHORITY, { legal, faq: FAQ.NO_FAQ_RECORD });
  const terms = rows.filter((c) => c.category === "terms");
  assert.deepEqual(terms.map((c) => c.question), ["New point"]);
  const view = A.viewOf(rows, terms[0], legal);
  assert.equal(view.version.name, "v1.5.0");
  assert.deepEqual(view.points.map((p) => p.heading), ["New point"]);
  const off = L.withAgreement(L.EMPTY_LEGAL, { ...L.agreementOf(L.agreementsOf(L.EMPTY_LEGAL), "terms"), published: false });
  assert.ok(A.contentsOf(A.EMPTY_AUTHORITY, { legal: off, faq: FAQ.NO_FAQ_RECORD }).filter((c) => c.category === "terms").every((c) => c.status === "draft"));
});

test("DATA-E5 the bell's count is what is really unread", () => {
  const bar = src("components/admin/admin-sidebar.tsx");
  assert.ok(!/NOTICES = \d/.test(bar));
  assert.ok(bar.includes("count={feed.unread}"), "worked out in use-bell.ts from the pages' records");
});

test("DATA-E6 Authority Content's FAQ is Super Admin › FAQ's, edits included", () => {
  const doc = { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "New answer." }] }] };
  const faq = { v: 1, layout: null, written: { credits: { q: "What is a credit for?", title: "", doc } } };
  const row = byId(A.contentsOf(A.EMPTY_AUTHORITY, { legal: L.EMPTY_LEGAL, faq }), "faq-credits");
  assert.deepEqual([row.question, row.description], ["What is a credit for?", "New answer."]);
});

test("DATA-E7 the mailbox's groups follow Service Providers and Payroll", () => {
  const size = (src) => byId(E.groupsOf(E.EMPTY_EMAIL, TODAY, src), "grp-manufacturers").members.length;
  const store = { ...SP.EMPTY_PROVIDERS, changes: { formosa: { status: "suspended", on: TODAY } } };
  const active = SP.providersOf(store, TODAY).filter((p) => p.kind === "manufacturer" && (p.status === "active" || p.status === "reopened"));
  assert.equal(size({ providers: store }), active.length);
  assert.equal(size({ providers: store }), size({}) - 1);
  const payroll = PR.payrollStoreOf(null);
  const world = PR.worldOf(payroll);
  const pcb = (w) => byId(E.groupsOf(E.EMPTY_EMAIL, TODAY, { payroll: w }), "grp-pcb").members;
  const gone = world.employees.find((e) => pcb(world).includes(`${e.name.toLowerCase().replace(/[^a-z]+/g, ".")}@ideeza.com`));
  assert.ok(gone);
  assert.equal(pcb(PR.worldOf({ ...payroll, left: { [gone.id]: addDays(TODAY, -1) } })).length, pcb(world).length - 1, "a leaver isn't written to");
});

test("DATA-E8 a sent invitation stays as it was sent", () => {
  const before = byId(mails(), "invite-i01");
  assert.deepEqual(byId(mails({ users: { v: 1, changes: { i01: { status: "cancelled" } }, invites: [] } }), "invite-i01"), before, "cancelled");
  const tpl = byId(E.templatesOf(E.EMPTY_EMAIL), "tpl-invitation");
  const edited = E.withTemplate(E.EMPTY_EMAIL, { ...tpl, body: "<p>New words</p>", updatedAt: NOW });
  assert.deepEqual(byId(mails({}, edited), "invite-i01"), before, "its template edited");
  assert.deepEqual(E.emailStoreOf(JSON.parse(JSON.stringify(edited))).invitation, edited.invitation, "the words are kept");
  const sent = mails().filter((m) => m.via === "Service Provider › Service Providers");
  assert.equal(sent.length, SP.providersOf(SP.EMPTY_PROVIDERS, TODAY).filter((p) => p.invite).length);
  const cancelled = { ...SP.EMPTY_PROVIDERS, changes: Object.fromEntries(SP.providersOf(SP.EMPTY_PROVIDERS, TODAY).filter((p) => p.invite).map((p) => [p.id, { status: "gone", on: TODAY }])) };
  assert.equal(mails({ providers: cancelled }).filter((m) => m.via === "Service Provider › Service Providers").length, sent.length);
});

test("DATA-E9 a mail that names a record says what that record says", () => {
  const rows = mails();
  const text = (id) => E.textOf(byId(rows, id).body);
  const nameOf = (id) => byId(rows, id).from.name;
  const e = PAY.EMPLOYEES.find((x) => x.name === nameOf("in-payslip"));
  assert.equal(PAY.slipOf(e, "2026-11", PAY.BASE_WORLD).days.unpaidLeave, 1);
  const free = U.usersOf(U.EMPTY_STORE, TODAY).find((u) => u.name === nameOf("in-plan"));
  assert.ok(free.plan === "Free" && free.projects === 3);
  const leaver = PAY.EMPLOYEES.find((x) => x.name === nameOf("in-leave"));
  assert.ok(LV.leaveRequestsOf(TODAY).some((r) => r.member === leaver.id && r.status === "pending" && r.requestedOn === dayKey(byId(rows, "in-leave").at)));
  const pay = I.rowById(/TXN-[\w-]+/.exec(text("in-refund"))[0], TODAY);
  assert.equal(pay.source, "credits");
  assert.equal(I.personOf(pay.person).name, nameOf("in-refund"));
  assert.ok(pay.at < byId(rows, "in-refund").at);
  const report = byId(R.reportsOf(R.EMPTY_REPORTS, TODAY), /REPORT-\d+/.exec(text("in-report"))[0]);
  assert.equal(report.owner.name, nameOf("in-report"));
  assert.ok(report.state.removed.at < byId(rows, "in-report").at);
  const dispute = byId(DIS.disputesOf(DIS.EMPTY_DISPUTES, TODAY), /CASE-\d+/.exec(text("in-dispute"))[0]);
  assert.equal(dispute.status, "new");
  assert.equal(dispute.user.name, nameOf("in-dispute"));
  const applicant = U.usersOf(U.EMPTY_STORE, TODAY).find((u) => u.name === nameOf("in-application"));
  assert.ok(text("in-application").includes(`built ${applicant.products} product`));
});

test("DATA-E10 a mail's day never moves", () => {
  const later = mails({}, E.EMPTY_EMAIL, "2027-01-15");
  const own = (rows) => rows.filter((m) => m.sample && !/^(sp-|inv-|invite-)/.test(m.id)).map((m) => [m.id, m.at]);
  assert.deepEqual(own(later), own(mails()));
});

test("DATA-E11 a blog's title says what its project does", () => {
  const rows = B.blogsOf({ store: B.EMPTY_BLOG_ADMIN, creator: null, today: TODAY });
  const say = (id) => blockTexts(byId(rows, id).doc).join(" ");
  assert.match(byId(rows, "blog-1004").title, /three weeks/);
  assert.match(say("blog-1004"), /three weeks/);
  assert.match(byId(rows, "blog-1027").title, /six months/);
  assert.match(say("blog-1027"), /six months/);
});

test("DATA-E12 a blog and a story about a project that isn't open aren't shown as open", () => {
  const blogs = (projects) => B.blogsOf({ store: B.EMPTY_BLOG_ADMIN, creator: null, projects, today: TODAY });
  const closed = new Set(P.projectsOf(P.EMPTY_PROJECTS, TODAY).filter((p) => p.status !== "active").map((p) => p.id));
  for (const b of blogs(P.EMPTY_PROJECTS)) if (closed.has(b.projectId)) assert.ok(!["approved", "featured"].includes(b.status), b.title);
  const store = restricting("p7");
  assert.equal(blogs(store).find((b) => b.projectId === "p7").status, "removed");
  const projects = P.projectsOf(store, TODAY);
  const story = S.storiesOf(S.EMPTY_STORIES, projects).find((x) => x.subject?.projectId === "p7");
  assert.equal(story.status, "paused");
  assert.match(S.storyActionsOf(story.status, story.closed).find((a) => a.action === "approve").held, /restricted/);
  for (const f of F.sampleFeedback()) assert.ok(!f.details.includes("MIDI Glove"));
});

test("DATA-E13 no news calls new what the records already had; E18 the hackathon's own rule", () => {
  const say = N.postsOf(N.EMPTY_NEWS).map((x) => `${x.title} ${blockTexts(x.doc).join(" ")}`).join(" ");
  assert.doesNotMatch(say, /marketplace opens next quarter|joined the IDEEZA manufacturing network this month|head of manufacturing|team of up to four/);
  assert.ok(NT.samplesBy(NOW).every((n) => !/Send to Manufacture is open/.test(n.subject)));
});

test("DATA-E14 the staking notice opens the page that stakes", () => {
  const n = byId(NT.samplesBy(NOW), "NTF-1009");
  assert.equal(n.href, "/m/earn/stake");
  assert.doesNotMatch(n.description, /Renewal/);
});

test("DATA-E15 the creator's Terms are Legal's version in force, a new version included", () => {
  assert.equal(L.inForceOf(L.EMPTY_LEGAL, "terms").version.points.length, 6);
  const v = { id: "x", agreementId: "terms", name: "v1.5.0", points: [{ heading: "One", description: "Two" }], file: null, createdOn: TODAY, updatedOn: null };
  assert.equal(L.inForceOf(L.withVersion(L.EMPTY_LEGAL, v), "terms").version.name, "v1.5.0");
  assert.equal(L.inForceOf(L.EMPTY_LEGAL, "api"), null, "an unpublished agreement isn't shown");
});

test("DATA-E16 E21 Help's shipping answer and the support address agree with the rest", () => {
  const a = FAQ.FAQS.find((f) => f.id === "shipping").a;
  assert.match(a, /holds your payment until you confirm the delivery/);
  assert.ok(!src("app/m/sign-in/page.tsx").includes("ideeza.io"));
  assert.ok(src("app/m/sign-in/page.tsx").includes(E.SUPPORT.email));
});

test("DATA-E17 nobody sent feedback before they joined, nor about 3D print before it was there", () => {
  const joined = new Map(U.usersOf(U.EMPTY_STORE, TODAY).map((u) => [u.id, u.since]));
  const print = dayKey(byId(NT.samplesBy(NOW), "NTF-1010").sentAt);
  for (const f of F.sampleFeedback()) {
    assert.ok(f.at < NOW, f.title);
    if (f.sender.userId) assert.ok(joined.get(f.sender.userId) <= dayKey(f.at), `${f.sender.name}: ${f.title}`);
    if (/^3D print/.test(f.details)) assert.ok(dayKey(f.at) >= print);
  }
});

test("DATA-E20 E22 the closing day is Payroll's; the credit answer isn't older than its prices", () => {
  const text = E.textOf(byId(mails(), "draft-empty").body);
  assert.match(text, /24 December/);
  assert.equal(PAY.holidayOf("2026-12-24"), "Christmas Day");
  assert.ok(dayKey(byId(A.contentsOf(A.EMPTY_AUTHORITY), "faq-credits").updatedAt) >= dayKey(byId(NT.samplesBy(NOW), "NTF-1013").sentAt));
});

test("DATA-E23 Success stories counts the published ones", () => {
  const shown = S.storiesOf(S.EMPTY_STORIES).filter((s) => s.status !== "paused");
  assert.equal(S.storiesPublishedIn("2025-01-01", TODAY), shown.length);
});

test("DATA-E24 Recent Activity has the Super Admin's sends to investors", () => {
  const investorSends = ID.investorSendsOf(ID.investorDocsStoreOf(null), TODAY);
  const acts = AC.activityOf({ journal: [], blogs: [], news: [], sends: [], investorSends }, NOW);
  assert.equal(acts.length, investorSends.filter((s) => s.owner === "super" && s.at <= NOW).length);
  assert.ok(acts.length && acts.every((a) => a.section === "Investor › Documents"));
});
