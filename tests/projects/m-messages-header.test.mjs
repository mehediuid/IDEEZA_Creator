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
  assert.match(thread, /<TopBar\s+back=\{M_MESSAGES_HREF\}\s+align="start"\s+title=\{titleNode\}/);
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
