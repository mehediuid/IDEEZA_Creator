// The web Messages page looks like the rest of the panel (owner, 2026-12-01: "the Messages design
// doesn't match the panel, fix the design first"). Reads the source, so it needs no compile step.
// - Filters fold behind one button beside search; rows follow the phone's inbox (small meta line,
//   unread count badge) — owner: "still not clean, very congested".
// - Inbox · Requests are the panel's tabs (DS A02 PillTabs, as My projects and Manufacturing), not a
//   filled button group; Show and Project are the panel's selects, not hand-made chips.
// - People are the DS A16 Avatar; the open conversation's row is marked the way the sidebar marks
//   its page (the raised surface), not a brand-violet slab.
// - The list and the conversation share one surface.
// - Bubbles: one fill for both sides, the time inside each bubble, Sent / Seen on yours (the phone's
//   approved chat look, CL-070).
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../../src/components/", import.meta.url));
const read = (rel) => readFileSync(join(root, rel), "utf8");

test("Inbox and Requests are the panel's tabs, Show and Project its selects", () => {
  const list = read("messages/conversation-list.tsx");
  assert.match(list, /<PillTabs/);
  assert.doesNotMatch(list, /ButtonGroup/);
  assert.doesNotMatch(list, /aria-pressed=\{filter/, "the All · Unread · Archived chips are back");
  assert.match(list, /ariaLabel="Show"/);
  assert.match(read("ideeza/index.ts"), /PillTabs/);
});

test("the list stays uncrowded: filters fold behind one button, rows read like the phone's", () => {
  // Owner, 2026-12-01: "still not clean, very congested".
  const list = read("messages/conversation-list.tsx");
  assert.match(list, /aria-label=\{filtering \? `Filters: \$\{filterWords\.join\(", "\)\}` : "Filters"\}/);
  assert.match(list, /aria-expanded=\{filtersShown\}/);
  assert.match(list, /!filtersShown && "hidden"/, "the Show and Project selects are always on screen again");
  // What it's about is the small meta line, the unread count a DS badge (as the phone's inbox).
  assert.match(list, /truncate text-sm leading-sm text-text-tertiary/);
  assert.match(list, /<Badge tone="brand-solid"/);
});

test("people are the DS Avatar and the open row is plainly marked", () => {
  const list = read("messages/conversation-list.tsx");
  assert.ok(!existsSync(join(root, "messages/avatar.tsx")), "the hand-made Messages avatar is back");
  assert.match(list, /import \{ Avatar, [^}]*\} from "@\/components\/ideeza"/);
  assert.match(read("messages/conversation-header.tsx"), /import \{ Avatar[,} ][^}]*\}? ?from "@\/components\/ideeza"/);
  // The open conversation is marked like a chosen tab, with its picture filled in.
  assert.match(list, /current \? "bg-bg-brand-subtle"/);
  assert.match(list, /color=\{current \? "var\(--color-bg-brand\)" : undefined\}/);
});

test("laid out as the AI chat page: two full-height columns, no frame, no page title above", () => {
  // Owner, 2026-12-01: "why box style? the AI prompt page is all open". The list is the rail
  // (360, surface, hairline at its edge, its own head with Messages + the gear); the conversation is
  // open on the page beside it, so the two still read as one tool.
  const shell = read("messages/messages-shell.tsx");
  assert.doesNotMatch(shell, /rounded-2xl/, "the boxed frame is back");
  assert.doesNotMatch(shell, /<PageHeader/, "a page title sits above the columns again");
  assert.match(shell, /<h1 className="min-w-0 flex-1 truncate text-lg font-semibold/);
  assert.match(shell, /bg-bg-surface \[@container\(min-width:768px\)\]:flex \[@container\(min-width:768px\)\]:w-\[var\(--layout-rail\)\]/);
  assert.match(shell, /\[@container\(min-width:768px\)\]:border-r/);
  assert.match(shell, /min-w-0 flex-1 bg-bg-page/);
});

test("the line under the heads runs as one with the sidebar's line under the logo", () => {
  // Owner, 2026-12-02: the line under the sidebar's logo and the one under Messages didn't meet.
  const sidebar = readFileSync(join(root, "dashboard/sidebar.tsx"), "utf8");
  assert.match(sidebar, /flex h-\[64px\] items-center gap-\[12px\] border-b border-border/);
  assert.match(read("messages/messages-shell.tsx"), /<header className="flex h-\[64px\] shrink-0 items-center gap-4 border-b/);
  assert.match(read("messages/conversation-header.tsx"), /<header className="flex h-\[64px\] shrink-0 items-center gap-6 border-b/);
});

test("a bubble has one fill for both sides and carries its own time and Sent / Seen", () => {
  const item = read("messages/message-item.tsx");
  assert.doesNotMatch(item, /bg-bg-brand-subtle/, "your bubble is back on the brand tint");
  assert.match(item, /<StampBody stamp=\{stamp\}/);
  assert.match(item, /TickDouble02Icon/);
  const timeline = read("messages/timeline.tsx");
  assert.match(timeline, /seenByOf\(conversation, e\.at, me\)/);
  assert.doesNotMatch(timeline, /clockOf\(tail\.at/, "the group's time under the bubbles is back");
});

test("the subject is said once: header = how they stand, one slim link row = what it is about", () => {
  // Owner, 2026-12-01: "there's still room to do better" — the review found the subject named four times.
  const view = read("messages/conversation-view.tsx");
  assert.match(view, /!standing\.long\.includes\(subjectName\)/, "the header repeats the subject's name again");
  const card = read("messages/context-card.tsx");
  assert.match(card, /aria-label=\{line \? `Open \$\{access\.name\}, \$\{line\}`/);
  assert.match(card, /ArrowRight01Icon/);
  const timeline = read("messages/timeline.tsx");
  assert.match(timeline, /sameContext\(opening\.entry\.context, leadContext\)/, "the opening context line repeats the band again");
  assert.doesNotMatch(timeline, /h-px flex-1 bg-border/, "the day divider's hairlines are back");
});

test("the page and the composer are as quiet as the phone's", () => {
  const shell = read("messages/messages-shell.tsx");
  assert.doesNotMatch(shell, /description="Demo/, "the demo line is a subtitle again");
  assert.match(read("messages/conversation-list.tsx"), /function DemoNote/);
  const composer = read("messages/composer.tsx");
  assert.doesNotMatch(composer, /border-t border-solid/, "a line above the composer is back");
  assert.match(composer, /hierarchy=\{canSend \? "primary" : "ghost"\}/);
  assert.match(composer, /aria-disabled=\{!canSend \|\| undefined\}/);
});

test("from a 1024 px page the subject rides in the header, under it a slim band", () => {
  const card = read("messages/context-card.tsx");
  assert.match(card, /export function SubjectChip/);
  assert.match(card, /\[@container\(min-width:1024px\)\]:hidden/);
  assert.match(read("messages/conversation-view.tsx"), /subject=\{<SubjectChip /);
});

test("a request offers Accept and Delete (with Undo); Block lives in the conversation's ⋯", () => {
  const bar = read("messages/request-bar.tsx");
  assert.doesNotMatch(bar, /blockPerson/);
  assert.match(bar, /toast\("Request deleted"/);
  assert.match(bar, /declined: false/);
});

test("rows say what waits for you and what a manufacturer last did", () => {
  const list = read("messages/conversation-list.tsx");
  assert.match(list, /Waiting for you/);
  assert.match(list, /rfqCardLineOf\(extra\.card\)/);
  assert.match(list, /function listSubjectOf/);
});

test("the list reads calm: small avatars, only unread rows carry weight, Filters is a plain icon", () => {
  // Owner, 2026-12-01: "change more" after the round that cut the boxes.
  const list = read("messages/conversation-list.tsx");
  assert.match(list, /<Avatar\s+size="sm"/);
  assert.match(list, /row\.unread \|\| current \? "font-semibold" : "font-medium"/);
  assert.match(list, /row\.unread \|\| current \? "text-text-primary" : "text-text-tertiary"/);
  assert.match(list, /hierarchy="ghost"\s+size="lg"\s+icon=\{<Icon icon=\{FilterHorizontalIcon\}/);
  assert.doesNotMatch(read("messages/timeline.tsx"), /rounded-lg bg-bg-subtle px-6 py-3/, "the safety note is boxed again");
});

test("their messages carry their picture, so whose message it is reads at a glance", () => {
  // Owner, 2026-12-01: "I can't tell whose message I'm seeing".
  const timeline = read("messages/timeline.tsx");
  assert.match(timeline, /<Avatar size="sm" initials=\{sender\.initials/);
});

test("the list's scroll box holds its rows' screen-reader words, so the page never scrolls as a whole", () => {
  // 2026-12-02: the rows' absolute sr-only "unread" escaped an unpositioned scroll box and made <html>
  // 1,348 px tall; scrolling past the list's end moved the whole app up and left the bottom blank.
  assert.match(read("messages/conversation-list.tsx"), /className="relative md:min-h-0 md:flex-1 md:overflow-y-auto"/);
});

test("+ says what it adds — Photo · PDF, web as the phone — and there is no Project to add", () => {
  // Owner, 2026-12-02: "what does picking a project even do? is it needed?" → "remove Project"; then, on +
  // opening the file picker at once: "+ needs to say Photo or PDF, or at least Attachment".
  // A conversation is already about one project; cards on older messages still show.
  const web = read("messages/composer.tsx");
  assert.match(web, /<Menu\n\s+label="Add to message"/);
  assert.match(web, /\{ id: "photo", label: "Photo", icon: <Icon icon=\{Image01Icon\}/);
  assert.match(web, /\{ id: "pdf", label: "PDF", icon: <Icon icon=\{Pdf01Icon\}/);
  assert.doesNotMatch(web, /ProjectPicker|MenuButton|setCards|label: "Project"/);
  assert.ok(!existsSync(join(root, "messages/project-picker.tsx")), "the web project picker is back");
  const phone = read("mobile/messages/composer.tsx");
  assert.doesNotMatch(phone, /label: "Project"|ShareProjectSheet|canAddProject|setCards/);
  assert.match(phone, /\{ label: "Photo", icon: Image01Icon/);
  assert.match(phone, /\{ label: "PDF", icon: Pdf01Icon/);
  assert.doesNotMatch(read("mobile/messages/sheets.tsx"), /ShareProjectSheet/);
  assert.match(read("messages/message-item.tsx"), /entry\.cards\.map/, "older messages' project cards stopped showing");
});
