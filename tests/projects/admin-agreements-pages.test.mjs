// Super Admin › Members Manage › Agreement Management pages (Figma 16743:28407): the list's filters, the
// worked-out change summary, and guards that the pages carry the Figma's words, columns, menus and routes.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";

const B = "../../.tmp-test/lib/admin/";
const A = await import(`${B}agreements.js`);

const TODAY = "2026-12-21";
const REQS = A.SAMPLE_REQUIREMENTS;
const NONE = A.NO_REQUIREMENT_FILTERS;
const ids = (list) => list.map((r) => r.id);

const DIR = "src/components/admin/members/agreements/";
const ROUTES = "src/app/(admin)/admin/members/agreements/";
/** Source without comments (the guards read what ships). */
const code = (f) =>
  readFileSync(f, "utf8")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/(^|[^:"'`])\/\/.*$/gm, "$1");
const FILES = ["agreement-parts.tsx", "agreements-page.tsx", "requirement-drawer.tsx", "content-editor.tsx", "requirement-page.tsx", "members-tab.tsx"];
const ALL = FILES.map((f) => code(DIR + f)).join("\n");

test("AGP-1 the search keeps names that contain the words, case aside", () => {
  assert.deepEqual(ids(A.filterRequirements(REQS, { ...NONE, q: "trial agreement" }, TODAY)).sort(), ["REQ-003", "REQ-011", "REQ-018"]);
  assert.deepEqual(A.filterRequirements(REQS, { ...NONE, q: "nothing like this" }, TODAY), []);
  assert.equal(A.filterRequirements(REQS, NONE, TODAY).length, REQS.length);
});

test("AGP-2 Country: Global keeps the global rules, a country keeps the rules that list it", () => {
  const g = A.filterRequirements(REQS, { ...NONE, countries: [A.GLOBAL_WORD] }, TODAY);
  assert.ok(g.length > 0 && g.every((r) => A.rulesOf(r, TODAY).countries === "global"));
  const pl = ids(A.filterRequirements(REQS, { ...NONE, countries: ["Poland"] }, TODAY));
  assert.ok(pl.includes("REQ-018") && pl.includes("REQ-019") && !pl.includes("REQ-002"));
  const both = A.filterRequirements(REQS, { ...NONE, countries: [A.GLOBAL_WORD, "Poland"] }, TODAY);
  assert.equal(both.length, g.length + pl.length);
});

test("AGP-3 Employee Type keeps that type's rules and the rules for All; Status follows statusOf", () => {
  const c = A.filterRequirements(REQS, { ...NONE, type: "Contract" }, TODAY);
  assert.ok(c.every((r) => ["Contract", "All"].includes(A.rulesOf(r, TODAY).employeeType)));
  assert.ok(!ids(c).includes("REQ-004"));
  for (const s of ["published", "draft", "archived"]) {
    const got = A.filterRequirements(REQS, { ...NONE, status: s }, TODAY);
    assert.ok(got.length > 0, s);
    assert.ok(
      got.every((r) => A.statusOf(r, TODAY) === s),
      s,
    );
  }
  assert.equal(A.isRequirementFiltered(NONE), false);
  assert.equal(A.isRequirementFiltered({ ...NONE, status: "draft" }), true);
});

test("AGP-4 the change summary names what changed: first publish, sections, countries, nothing", () => {
  const r = REQS.find((x) => x.id === "REQ-003");
  const [v1, v2] = r.versions;
  assert.equal(A.changeSummaryOf(null, v1), "First publish");
  const same = A.changeSummaryOf(v2, { rules: v2.rules, content: v2.content });
  assert.equal(same, "No changes to the text");
  const added = { ...v2.content, sections: [...v2.content.sections, { id: "new", title: "Termination", body: "Either side may end it." }] };
  assert.match(A.changeSummaryOf(v2, { rules: v2.rules, content: added }), /Termination/);
  const moved = A.changeSummaryOf(v2, { rules: { ...v2.rules, countries: ["Bangladesh"] }, content: v2.content });
  assert.match(moved, /countries/);
});

test("AGP-5 the two routes exist and hand their id to the pages", () => {
  assert.ok(existsSync(ROUTES + "page.tsx"));
  assert.ok(existsSync(ROUTES + "[requirementId]/page.tsx"));
  assert.match(code(ROUTES + "page.tsx"), /Agreement Management · IDEEZA Super Admin/);
  assert.match(code(ROUTES + "[requirementId]/page.tsx"), /decodeURIComponent\(requirementId\)/);
});

test("AGP-6 the list carries the Figma's words, chips and columns", () => {
  const list = code(DIR + "agreements-page.tsx");
  for (const w of [
    "Agreement Management",
    "Search by requirement name",
    "New Requirement",
    "Employee Type",
    "No requirements found",
    "No requirements yet",
    "Sample requirements",
  ])
    assert.ok(list.includes(w), w);
  for (const col of ["Document Name", "Document Type", "Country", "Employee Type", "Version", "Status", "In Use"])
    assert.ok(list.includes(`label: "${col}"`), col);
  assert.match(list, /Try a different search term, or clear your filters\./);
  assert.match(code(DIR + "agreement-parts.tsx"), /Search country/);
  assert.match(code(DIR + "agreement-parts.tsx"), /Global \(all countries\)|GLOBAL_LABEL/);
});

test("AGP-7 the row menu is the Figma's, in its order, and Delete asks or offers Archive instead", () => {
  const parts = code(DIR + "agreement-parts.tsx");
  const order = ["View details", "Duplicate", "Version history", "Delete"].map((w) => parts.indexOf(`"${w}"`));
  assert.ok(order.every((i) => i > 0) && order.every((x, i) => i === 0 || x > order[i - 1]), "menu order");
  for (const w of ["Unarchive", "Yes, delete", "Archive instead", "Keep it archived", "This requirement can’t be deleted"]) assert.ok(parts.includes(w), w);
  assert.match(parts, /canDelete\(/);
});

test("AGP-8 the drawer: stepper, Rules fields, footers, Publish modal", () => {
  const d = code(DIR + "requirement-drawer.tsx");
  for (const w of [
    "New Requirement",
    "Rules",
    "Content",
    "Review",
    "Requirement Name",
    "e.g. Non-Disclosure Agreement",
    "Category",
    "Employee Type",
    "Next: Content",
    "Next: Review",
    "Publish v1",
    "Save draft",
    "Editing creates a new version",
    "A new version keeps its category. Duplicate it to change the category.",
    "Rule summary",
    "v1 (first publish)",
    "New members only  ·  Recommended",
    "For everyone",
    "Effective from",
    "Discard this requirement?",
  ])
    assert.ok(d.includes(w), w);
  assert.match(d, /Review & publish v\$\{n\}/);
  assert.match(d, /Publish version \$\{n\}\?/);
  assert.match(d, /Who gets v\$\{n\}\?/);
});

test("AGP-9 the editor: toolbar, Insert variable, section menu, empty sections, the document form", () => {
  const e = code(DIR + "content-editor.tsx");
  for (const w of [
    "• List",
    "1. List",
    "Link",
    "Insert variable",
    "Rename",
    "Duplicate section",
    "Move up",
    "Move down",
    "Make signature block",
    "Delete section",
    "Add section",
    "Signature block",
    "Write section name here",
    "Write here",
    "This section is empty. Members would see an empty block.",
    "Members see each section as a separate collapsible block, in this order.",
    "Accepted file formats",
    "Maximum file size",
    "Files required",
    "Must stay valid for at least",
    "Review SLA",
    "Requirements shown to the member",
    "Write Rules here and enter",
    "Add requirement line",
  ])
    assert.ok(e.includes(w), w);
  assert.match(e, /emptySectionsWords\(/);
});

test("AGP-10 details: tabs, stats, history menus, compare, members", () => {
  const p = code(DIR + "requirement-page.tsx");
  for (const w of [
    "Overview",
    "Version history",
    "Members",
    "Rule details",
    "Awaiting signature",
    "Rejected / resubmit",
    "Mandatory for activation",
    "Trial-only",
    "Last edited by",
    "Signed copies are locked to the version the member signed. Publishing a new version never changes or invalidates a past signature.",
    "Published on",
    "Published by",
    "Change summary",
    "Continue Editing",
    "Discard",
    "View Details",
    "Compare",
    "Restore",
    "Back to history",
    "Export member list",
  ])
    assert.ok(p.includes(w), w);
  const m = code(DIR + "members-tab.tsx");
  for (const w of ["Signed on", "On older versions", "View copy", "Send reminder", "Reminder sent", "Open in Review Verification"])
    assert.ok(m.includes(w), w);
  for (const col of ["Member", "Country", "Employee type", "Version", "Status", "Signed on"]) assert.ok(m.includes(`label: "${col}"`), col);
});

test("AGP-11 DS values only: no raw colours, no font-normal, only md/xl breakpoints, one brand fill per screen", () => {
  assert.doesNotMatch(ALL, /#[0-9a-fA-F]{3,8}\b/);
  assert.doesNotMatch(ALL, /\bfont-normal\b/);
  assert.doesNotMatch(ALL, /\b(sm|lg|2xl):[a-z]/);
  assert.doesNotMatch(ALL, /gradient|backdrop-blur/);
  // The list's only primary is New Requirement.
  const list = code(DIR + "agreements-page.tsx");
  assert.equal((list.match(/hierarchy="primary"/g) ?? []).length, 1);
});

test("AGP-12 DS parts only: no hand-drawn controls, no arbitrary type or colour, no subtitle under the list's title", () => {
  assert.doesNotMatch(ALL, /<(button|input|select|textarea)\b/);
  assert.doesNotMatch(ALL, /\b(text|leading|tracking|bg|border|ring)-\[/);
  assert.doesNotMatch(ALL, /style=\{/);
  const list = code(DIR + "agreements-page.tsx");
  assert.doesNotMatch(list, /description=/);
  assert.match(list, /meta=\{SAMPLE\}/);
});
