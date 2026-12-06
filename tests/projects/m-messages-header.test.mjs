// Phone Messages (owner 2026-11-30): a conversation's name sits beside Back, not centred; an
// inbox row shows how they stand to it in the subject line ("Smart Home Hub PCB · freelancer"),
// never a chip beside the name; a freelancer's name opens "View profile on the web".
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (p) => readFileSync(new URL(`../../src/components/mobile/${p}`, import.meta.url), "utf8");

test("the thread's top bar puts the name at the start", () => {
  const bar = read("top-bar.tsx");
  assert.match(bar, /align === "start" \? "text-left" : "text-center"/);
  const thread = read("messages/thread.tsx");
  assert.match(thread, /<TopBar\s+back=\{M_MESSAGES_HREF\}\s+align="start"\s+plain\s+title=\{titleNode\}/);
});

test("an inbox row has no chip beside the name; the standing goes in the subject line", () => {
  const inbox = read("messages/inbox.tsx");
  assert.doesNotMatch(inbox, /<Badge tone="neutral"/);
  assert.match(inbox, /standing \? `\$\{subjectName\} · \$\{standing\}` : subjectName/);
});

test("a freelancer's name opens View profile on the web, the job's freelancer profile", () => {
  const thread = read("messages/thread.tsx");
  assert.match(thread, /freelancerProfileHref\(subject\.jobId, freelancerId\)/);
  assert.match(thread, /label: "View profile on the web"/);
  assert.match(thread, /setMenu\(\{ kind: "web" \}\)/);
});

test("the search field never shrinks in a flex column, and the inbox blocks keep their height", () => {
  const search = readFileSync(new URL("../../src/components/ideeza/search-input.tsx", import.meta.url), "utf8");
  assert.match(search, /"group flex shrink-0 items-center/);
  const inbox = read("messages/inbox.tsx");
  assert.match(inbox, /className="flex flex-col gap-6 px-8 pb-8 \[&>\*\]:shrink-0"/);
});

test("a conversation's bar draws Back and ⋯ as plain icons; Send is quiet until there is something to send", () => {
  const bar = read("top-bar.tsx");
  assert.match(bar, /hierarchy=\{plain \? "ghost" : "secondary"\}/);
  // The inbox's settings button is plain too.
  assert.match(read("messages/inbox.tsx"), /title="Messages"\s*\/\/[^\n]*\n\s*plain\s*\n\s*actions=/);
  const composer = read("messages/composer.tsx");
  assert.match(composer, /hierarchy=\{canSend \? "primary" : "ghost"\}/);
  assert.match(composer, /aria-disabled=\{!canSend \|\| undefined\}/);
});

test("the chat's text box row: even ends, a field in the DS input fill, round + and Send", () => {
  const composer = read("messages/composer.tsx");
  assert.match(composer, /className="flex items-end gap-2 px-4 py-4"/);
  assert.match(composer, /border-\[var\(--color-input-bg\)\] bg-\[var\(--color-input-bg\)\]/);
  assert.match(composer, /cn\("rounded-\[var\(--radius-full\)\]", !canSend/);
});

test("chat bubbles: yours and theirs on bg/surface (the text box's fill), round, the run's last pointing at its sender", () => {
  const kit = read("messages/kit.tsx");
  assert.match(kit, /rounded-\[var\(--radius-2xl\)\]/);
  assert.match(kit, /"bg-bg-surface text-text-primary",\s*tail && \(side === "yours" \? "rounded-br-\[var\(--radius-sm\)\]" : "rounded-bl-\[var\(--radius-sm\)\]"\)/);
  assert.doesNotMatch(kit, /bg-bg-brand text-text-on-brand|bg-bg-brand-subtle"\s*:\s*"bg-bg-subtle"/);
});

test("each bubble's time sits inside it under the text, with your Sent ✓ / Seen ✓✓ ticks; no time line under a text bubble", () => {
  const timeline = read("messages/timeline.tsx");
  assert.match(timeline, /<InBubbleStamp stamp=\{stamp\} edited=\{edited\} \/>/);
  // Every bubble has its own time, and each of yours its own Sent / Seen (owner: "why doesn't every one have a time?").
  assert.match(timeline, /stamp=\{stampOf\(e\)\}/);
  assert.match(timeline, /seenByOf\(conversation, e\.at, me\)/);
  assert.match(timeline, /status: seenBy \? \(seenBy\.length \? "seen" : "sent"\) : null/);
  assert.match(timeline, /stamp\.status === "sending" \? Clock01Icon : stamp\.status === "seen" \? TickDouble02Icon : Tick02Icon/);
  // The time is on a line of its own under the text, at the right, in every bubble (owner: same place everywhere).
  assert.match(timeline, /"flex items-center justify-end gap-2 whitespace-nowrap text-text-tertiary"/);
  assert.doesNotMatch(timeline, /"invisible ml-4"|absolute bottom-\d right-6/);
  assert.match(timeline, /\{!hasBubble && <StampLine stamp=\{stamp\} edited=\{edited\} \/>\}/);
  assert.doesNotMatch(timeline, /\{messages\}\s*\{time\}/);
});

test("the tab bar: the current tab in brand, the others one grey, the AI orb 40", () => {
  const bar = read("tab-bar.tsx");
  assert.match(bar, /current \? "text-\[color:var\(--color-icon-brand\)\]" : "text-\[color:var\(--color-icon-default\)\]"/);
  assert.match(bar, /current \? "text-text-brand" : "text-text-tertiary"/);
  assert.match(bar, /width=\{40\} height=\{40\} className="size-\[40px\]"/);
});

test("every text box scrolls with a thin round DS bar, not the browser's (reset.css, web and phone)", () => {
  const reset = readFileSync(new URL("../../src/styles/reset.css", import.meta.url), "utf8");
  assert.match(reset, /textarea::-webkit-scrollbar-thumb,\s*\.ds-scroll::-webkit-scrollbar-thumb \{[^}]*border-radius: var\(--radius-full\);[^}]*background: var\(--color-border-strong\);[^}]*background-clip: padding-box;/);
  assert.match(reset, /textarea::-webkit-scrollbar-track,\s*\.ds-scroll::-webkit-scrollbar-track \{[^}]*margin-block: var\(--spacing-4\);/);
  // One rule for all: the chat's text box has no scroll bar of its own.
  assert.doesNotMatch(read("messages/composer.tsx"), /webkit-scrollbar/);
});

test("the phone syncs manufacturer conversations and draws their cards; Appearance has no Default units", () => {
  assert.match(read("mobile-root.tsx"), /<RfqThreadSync \/>/);
  const thread = read("messages/thread.tsx");
  assert.match(thread, /const rfqCards = usePhoneRfqCards\(subject\);/);
  assert.match(thread, /cards=\{rfqCards\}/);
  const cards = read("messages/rfq-cards.tsx");
  assert.match(cards, /label="Open on the web" href=\{quotesHref\(draftId\)\}/);
  assert.match(cards, /label="View order on the web" href=\{orderHref\(order\.id\)\}/);
  const appearance = read("settings/appearance.tsx");
  assert.doesNotMatch(appearance, /label="Default units"/);
  assert.match(appearance, /label="Data saver"/);
  assert.match(read("feed/use-search-index.ts"), /const NOT_ON_PHONE = new Set\(\["appearance:units"\]\);/);
});

test("every phone top bar is plain by default: a chevron Back and plain icons (owner: everywhere)", () => {
  assert.match(read("top-bar.tsx"), /plain = true,/);
  for (const f of ["feed/search-screen.tsx", "profile/profile-search.tsx"]) {
    assert.match(read(f), /hierarchy="ghost" size="xl" aria-label="Back" icon=\{<Icon icon=\{ArrowLeft01Icon\}/, f);
  }
  assert.match(read("feed/clip-page.tsx"), /<Icon icon=\{ArrowLeft01Icon\} size=\{22\} \/>/);
});

test("every phone popup is one panel drawn in kit/sheet.tsx: bg-page with modal/border at opacity/muted, the app's type sizes, a plain ✕, menus as Settings rows and no Cancel", () => {
  const sheet = read("kit/sheet.tsx");
  // DS tokens only: modal/border at opacity/muted, no number of our own.
  assert.match(sheet, /border-\[color:color-mix\(in_srgb,var\(--color-modal-border\)_calc\(var\(--opacity-muted\)\*100%\),transparent\)\] bg-bg-page/);
  assert.match(sheet, /<h2 className=\{cn\(T\.section, "min-w-0 flex-1"\)\}>\{title\}<\/h2>/);
  assert.match(sheet, /<p className=\{cn\(T\.screenTitle, "truncate"\)\}>\{title\}<\/p>/);
  assert.match(sheet, /min-h-\[48px\]/);
  assert.match(sheet, /cn\(T\.body, "min-w-0 flex-1", it\.destructive \? "text-text-error" : "text-text-primary"\)/);
  assert.doesNotMatch(sheet, />\s*Cancel\s*</);
});
