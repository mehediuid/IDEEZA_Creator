// The landing page shows the real product (owner 2026-12-06): every section
// main had stays, in main's order; the hero's product window sits right under
// the prompt bar; What You Can Do, Ownership and Manufacturing lead with real
// IDEEZA screens that exist on disk, with the honest lines (AI concept, test
// network, sample manufacturers) and without the invented proof they had.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";

const read = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");

test("every section main had is still on the landing page, in main's order, with the additions among them", () => {
  const page = read("src/app/landing/page.tsx");
  const order = [
    "<LandingNav />",
    "<LandingHero />",
    "<BackedBy />",
    "<ForEveryone />",
    "<WhatYouCanDo />",
    "<ProblemSolution />",
    "<Ownership />",
    "<CreatorCommunity />",
    "<Manufacturing />",
    "<Ecosystem />",
    "<Events />",
    "<MobileApp />",
    "<StartFree />",
    "<Questions />",
    "<FinalCta />",
    "<LandingFooter />",
  ];
  let at = -1;
  for (const tag of order) {
    const next = page.indexOf(tag);
    assert.ok(next > at, `${tag} is on the page after the section before it`);
    at = next;
  }
});

const SECTIONS = ["hero.tsx", "what-you-can-do.tsx", "ownership.tsx", "manufacturing.tsx"];

test("every real screen the landing page names exists, and each section says what it is", () => {
  const files = Object.fromEntries(SECTIONS.map((f) => [f, read(`src/components/landing/${f}`)]));
  const srcs = new Set(Object.values(files).flatMap((f) => [...f.matchAll(/"(\/landing\/real\/[a-z-]+\.webp)"/g)].map((m) => m[1])));
  assert.ok(srcs.size >= 16, `found ${srcs.size} real screens`);
  for (const src of srcs) assert.ok(existsSync(new URL(`../../public${src}`, import.meta.url)), `${src} exists`);

  // The AI card's words are short now (owner 2026-12-08); its screen says nothing is charged until you say go.
  assert.match(files["what-you-can-do.tsx"], /nothing charged until they say go/);
  assert.match(files["ownership.tsx"], /Selling runs on a test network today\./);
  assert.match(files["manufacturing.tsx"], /The manufacturers shown are samples\./);
});

test("the sections no longer carry invented proof or the Figma typo", () => {
  const manufacturing = read("src/components/landing/manufacturing.tsx");
  const drawn = manufacturing.replace(/^\/\/.*$/gm, "");
  for (const made of ["Piter Anderson", "$12.40", "94 / 100", "AI Generated"]) {
    assert.ok(!drawn.includes(made), `manufacturing draws no "${made}"`);
  }
  assert.doesNotMatch(drawn, /\b0\.\d ?s\b/, "manufacturing claims no generation speed");
  const ownership = read("src/components/landing/ownership.tsx").replace(/^\/\/.*$/gm, "");
  assert.doesNotMatch(ownership, /nft-card\.webp|Passive Income|Protected IP/);
  assert.doesNotMatch(read("src/components/landing/what-you-can-do.tsx").replace(/^\/\/.*$/gm, ""), /firmware a matching/);
});

test("the hero's window comes right after the prompt bar, and the drone stage after the window", () => {
  const hero = read("src/components/landing/hero.tsx");
  const bar = hero.indexOf("<HeroPromptBar />");
  const window = hero.indexOf("<ProductStages");
  const drone = hero.indexOf("drone.png");
  assert.ok(bar > 0 && window > bar && drone > window, "prompt bar → product window → drone");
  assert.match(hero, /useMediaQuery\(PIN_QUERY\)/, "held only on a screen tall enough for the window and its stages");
  assert.match(hero, /function HeroPromptBar/);
});

test("the hero has one prompt bar and no caption; the run's six stages sit under the screen", () => {
  const hero = read("src/components/landing/hero.tsx");
  const drawn = hero.replace(/^\s*\/\/.*$/gm, "").replace(/\{\/\*[\s\S]*?\*\/\}/g, "");
  assert.doesNotMatch(drawn, /WindowPromptBar/, "no second prompt bar in the window (owner 2026-12-06)");
  assert.doesNotMatch(drawn, /Real screens/i, "no caption saying they are real screens");
  assert.equal((drawn.match(/<form\b/g) ?? []).length, 1, "one prompt form");
  const stages = [...hero.matchAll(/label: "([A-Za-z0-9 ]+)",\n\s+src: "\/landing\/real\//g)].map((m) => m[1]);
  assert.deepEqual(stages, ["Idea", "Schematic", "Board", "Code", "3D Module", "Marketplace"]);
  assert.doesNotMatch(drawn, /padStart/, "the stages carry no numbers (owner 2026-12-06)");
  assert.match(drawn, /line\.style\.transform = `scaleX\(\$\{k < i \? 1 : k === i \? Math\.min\(1, at - i\) : 0\}\)`/, "the shown stage's line fills as the page scrolls through it (owner 2026-12-08: the scroll, not a timer)");
  const panel = drawn.indexOf('role="tabpanel"');
  const list = drawn.indexOf('role="tablist"');
  assert.ok(panel > 0 && list > panel, "the stages come under the screen, not under the prompt bar");
});

test("Ownership's deck and Manufacturing's steps play only from 1280 with motion allowed, and lay out flat below it", () => {
  assert.match(read("src/components/landing/use-media.ts"), /min-width: 1280px/);
  const ownership = read("src/components/landing/ownership.tsx");
  assert.match(ownership, /useMediaQuery\(WIDE\)/);
  assert.match(ownership, /useMediaQuery\(REDUCED_MOTION\)/);
  assert.match(ownership, /h-\[300vh\]/, "the deck has a track to land over");
  assert.match(ownership, /sticky top-0/, "the deck's stage stays pinned while the cards land");
  const manufacturing = read("src/components/landing/manufacturing.tsx");
  assert.match(manufacturing, /useMediaQuery\(WIDE\)/);
  assert.match(manufacturing, /xl:hidden/);
});

test("What You Can Do shows six capabilities, each a made-for-the-page render with a real screen on it", () => {
  const src = read("src/components/landing/what-you-can-do.tsx");
  for (const title of ["AI Design Generation", "Engineer Mode", "Digital Ownership", "Sell on the Marketplace", "Hire Freelancers", "Get It Manufactured"]) {
    assert.ok(src.includes(`title: "${title}"`), title);
  }
  const stages = [...src.matchAll(/stage: \{ src: `\$\{ASSETS\}\/(stage-[a-z]+\.webp)`/g)].map((m) => m[1]);
  assert.equal(stages.length, 6, "six stages");
  for (const f of stages) assert.ok(existsSync(new URL(`../../public/landing/what-you-can-do/${f}`, import.meta.url)), `${f} exists`);
  for (const kind of ["main", "physical", "virtual"]) {
    assert.ok(existsSync(new URL(`../../public/landing/ownership/kind-${kind}.webp`, import.meta.url)), `kind-${kind}.webp exists`);
  }
});

test("Start Free and Questions take their numbers from the plan data, never typed in", () => {
  for (const f of ["start-free.tsx", "questions.tsx"]) {
    const src = read(`src/components/landing/${f}`);
    assert.match(src, /from "@\/lib\/create\/plans"/, f);
    assert.match(src, /WHOLE_PRODUCT_COSTS/, f);
    assert.doesNotMatch(src, /\$(8|10|20)\b/, `${f} types no plan price`);
  }
});

// Owner 2026-12-08: "responsive is the site's biggest problem; once I leave the
// desktop, sections that sat side by side show up huge on a tablet". Below 1280
// the side-by-side layouts stay side by side from 768 (the DS tablet step), and
// the long stacks fold: Manufacturing's steps become in-place tabs, the Creator
// Feed a swipe row on a phone.
test("on a tablet the side-by-side sections stay side by side, and the long stacks fold", () => {
  const forEveryone = read("src/components/landing/for-everyone.tsx");
  assert.match(forEveryone, /md:flex-row md:items-stretch/, "the two audience cards sit side by side from 768");

  const ownership = read("src/components/landing/ownership.tsx");
  assert.match(ownership, /md:grid-cols-\[minmax\(0,1fr\)_minmax\(0,44%\)\]/, "a kind's words beside its render from 768");
  assert.match(ownership, /relative m-px min-h-\[340px\] overflow-hidden rounded-\[inherit\]/, "the render stays inside the card's lit edge");

  const manufacturing = read("src/components/landing/manufacturing.tsx");
  assert.match(manufacturing, /id=\{`manufacturing-step-\$\{s\.id\}`\}/, "below 1280 the four steps are tabs");
  assert.match(manufacturing, /col-start-1 row-start-1/, "one step shown in place, the section one height");
  assert.doesNotMatch(manufacturing, /Below 1280: the four steps, one under another/);

  const feed = read("src/components/landing/creator-community.tsx");
  assert.match(feed, /snap-x snap-mandatory/, "the Creator Feed is a swipe row on a phone");
  assert.match(feed, /md:grid md:w-full md:grid-cols-2/, "and a two-column grid from 768");

  const can = read("src/components/landing/what-you-can-do.tsx");
  assert.match(can, /md:col-span-2 md:flex-row md:items-center/, "Get It Manufactured: words beside the picture from 768");
  assert.match(can, /md:grid-cols-\[minmax\(0,1fr\)_280px\]/, "the AI card's words beside what one prompt makes from 768");
  // Owner 2026-12-09: the AI card's Try It With Your Idea did nothing for the user and sat in a weird place.
  assert.doesNotMatch(can, />\s*Try It With Your Idea\s*<|<Link /, "the AI card has no button under what one prompt makes");

  const events = read("src/components/landing/events/events-list.tsx");
  assert.match(events, /md:flex-row md:items-start md:justify-between/, "an event's words beside its photo from 768");

  const rules = read("src/components/hackathons/sections.tsx");
  assert.match(rules, /grid grid-cols-1 gap-24 md:grid-cols-2 md:gap-0/, "who can join beside how the winner is decided from 768");

  const mobile = read("src/components/landing/mobile-app.tsx");
  assert.match(mobile, /items-center gap-12 text-center xl:absolute/, "the app heading is centred with the words under it below 1280");
});

test("the top bar has one main button: Start Project, Open IDEEZA once signed in", () => {
  // Owner 2026-12-08: Start Project and Join Us went to the same page in every
  // state (new: Sign up, returning: Sign in, signed in: Home), so Join Us is gone.
  const nav = read("src/components/landing/nav.tsx");
  assert.doesNotMatch(nav, /label: "Join Us"|>\s*Join Us\s*</, "no Join Us button");
  assert.match(nav, /signedIn \? \{ label: "Open IDEEZA", href: "\/" \} : \{ label: "Start Project", href: into\(\) \}/, "one main button that follows the visitor");
  assert.equal((nav.match(/className=\{MAIN\}|cn\(MAIN, /g) ?? []).length, 2, "the button once in the bar and once in the phone menu");
  assert.match(nav, /hierarchy: "primary", size: "2xl"/, "it is the A01 primary");
});

test("the top bar is grouped: NFT Marketplace on its own, IDZ Token and Resources menus, every link kept", () => {
  const nav = read("src/components/landing/nav.tsx");
  // Owner 2026-12-08: Proposal A of the grouping sample, the marketplace kept outside any menu.
  assert.match(nav, /const BAR: \(NavLink \| NavGroup\)\[\] = \[MARKETPLACE, TOKEN, HACKATHONS, PRICING, RESOURCES\];/, "five things, NFT Marketplace first");
  assert.match(nav, /MARKETPLACE: NavLink = \{ label: "NFT Marketplace", href: "\/marketplace" \}/, "NFT Marketplace is a link of its own");
  for (const label of ["NFT Marketplace", "ICO", "Airdrop", "Hackathons", "Pricing", "Tutorials", "Blog", "About Us", "I'm Manufacturer"]) {
    assert.ok(nav.includes(`label: "${label}"`), `${label} is still in the bar`);
  }
  assert.match(nav, /PRICING: NavLink = \{ label: "Pricing", href: "\/pricing" \}/, "Pricing opens the public price page");
  assert.match(nav, /import \{ Menu, type MenuItem \} from "@\/components\/ideeza\/menu"/, "the menus are the DS Menu");
  assert.match(nav, /\[TOKEN, RESOURCES\]\.map/, "the ☰ menu keeps the same groups");
  assert.match(read("src/components/landing/footer.tsx"), /label: "Pricing", href: "\/pricing"/, "the footer's Pricing too");
  const menu = read("src/components/ideeza/menu.tsx");
  assert.match(menu, /href\?: string;/, "a DS Menu row can be a real link");
  assert.match(menu, /<Link\s+href=\{item\.href\}\s+role="menuitem"/, "drawn as a link with the menu row's role");
});

test("the top bar shows its links from 768, as many as fit, and only the rest under ☰", () => {
  const nav = read("src/components/landing/nav.tsx");
  // Owner 2026-12-08: on a ~1000 px screen every link had gone into ☰ (the bar showed them from 1280 only).
  assert.match(nav, /ref=\{slotRef\} className="[^"]*\bmd:flex\b/, "the links' slot shows from 768");
  assert.doesNotMatch(nav, /className="hidden items-center xl:flex"/, "not from 1280 only");
  assert.match(nav, /BAR\.slice\(0, shown\)/, "the bar draws the first ones that fit, in order");
  assert.match(nav, /new ResizeObserver\(fit\)/, "measured again on every resize");
  assert.match(nav, /allShown && "md:hidden"/, "the ☰ is there from 768 only while something waits in it");
  assert.match(nav, /inBar\(g\) && "md:hidden"/, "the ☰ menu holds only what the bar couldn't");
});

test("the hero window is held while the page scrolls through its six stages", () => {
  const hero = read("src/components/landing/hero.tsx");
  // Owner 2026-12-08: "the section stays locked and Idea, Schematic … change with the scroll, as Manufacturing Network does".
  assert.match(hero, /className=\{pin \? "sticky" : "relative"\}/, "the window and its stages stick while the page scrolls");
  assert.match(hero, /const at = m\.done \* STAGES\.length;/, "each stage takes an even stretch of the scroll");
  assert.match(hero, /className="h-\[240vh\]"/, "the scroll the window plays through");
  assert.doesNotMatch(hero, /STAGE_MS|useOnScreen|\.animate\(/, "no timer: nothing moves unless the visitor scrolls or picks a stage");
  assert.match(hero, /className="relative isolate overflow-clip bg-/, "the hero clips without becoming a scroll box, so the window can stick");
  assert.match(hero, /window\.scrollTo\(\{ top: trackTop - m\.stick \+ \(\(next \+ 0\.5\) \/ STAGES\.length\) \* m\.travel/, "picking a stage scrolls to its stretch");
});

test("the landing's paragraphs are Regular, and What You Can Do says each thing in a sentence or two", () => {
  // Owner 2026-12-08: "the paragraphs look bold and are hard to read; too text heavy".
  assert.match(read("src/components/landing/section-header.tsx"), /<p className="w-full text-2xl font-regular /, "every section's lead is Regular (it was Semibold)");
  const wycd = read("src/components/landing/what-you-can-do.tsx");
  assert.match(wycd, /const BODY = "max-w-\[560px\] font-display text-lg font-regular /, "card words are Regular, at a readable measure");
  for (const body of [...wycd.matchAll(/^\s+body: "([^"]+)"/gm)].map((m) => m[1])) {
    assert.ok(body.split(/\s+/).length <= 22, `short enough to read at a glance: ${body}`);
  }
  for (const f of ["hero.tsx", "ownership.tsx", "for-everyone.tsx", "manufacturing.tsx", "questions.tsx", "start-free.tsx", "mobile-app.tsx", "ecosystem.tsx"]) {
    assert.doesNotMatch(read(`src/components/landing/${f}`), /<p className="(?![^"]*whitespace-nowrap)[^"]*\bfont-medium\b/, `${f}: no Medium paragraph (one-line chip labels keep Medium)`);
  }
});
