# Creator journey

A push from IDEEZA's side for Free users (owner, 2026-12-14; plan
https://claude.ai/artifact/TKQcqXVgve3NdH3M9os3AV, stages and rewards in the business case
https://claude.ai/artifact/8U3dfxrJwiqvVcrqBAdVUY). Five stages of three steps lead a maker
towards public work (Innovations shares, marketplace listings). Three of the stages pay a prize
of AI credits. Some later steps meet Free's own limits; the steps never mention plans or
upgrading, the app's limit cards speak there.

## Rules

- Every feature of the app stays open to everyone. Only the journey's stages open in order: a
  stage opens once every stage before it has its three steps done (not when its prize is
  claimed). A locked stage still shows what it holds, greyed, with the stage right before it:
  "Opens when Stage 3 is done." (for Stage 4).
- Steps count in any order inside an open stage and come only from the user's own work, never
  from a tick. Work done earlier counts the moment its stage opens. The demo's planted projects,
  shares and bought projects never count.
- Only Free sees it. After an upgrade it stays until every stage is settled (N1), so Stage 5 can
  still be claimed.
- A stage already finished when the journey first counted the account counts, with no prize (N6).
- A prize's credits last 12 months from the claim (owner 2026-12-16, replacing N4's "never expire"),
  said beside each prize in the popover ("Credits last 12 months after you claim them.", then "Your
  150 credits last until 16 Dec 2027."). They are kept in the credit ledger under `journey:stage-n`,
  so each is added once, and are spent before Free's own credits (earliest expiry first). Credit
  history names them "Creator journey · Stage n". Prizes claimed before this keep no end date.
- A reported project (a report on it or one of its products, from any account in this browser)
  counts for neither sharing nor listing; a stage that needs it waits, and the panel says "… was
  reported, so it doesn't count here." A prize already claimed stays.
- While Stage 3's fee-free sale waits, every "Each sale" box and payout line (listing, mint, copies,
  Sell copies, the live listing card; web and phone) shows 0% for the next sale, with one line on why
  (`useNextSaleFeeBps`, the sale itself reads the same rule).
- A stage whose listing step needs more published projects than the plan holds says so plainly:
  "Needs room for 4 published projects. Free has 3." Nothing more.
- A record from the three-stage journey is read in five stages: its Stages 1, 2, 3 are now 1, 3, 5.

## Stages

| Stage | Name | Steps | Prize |
|---|---|---|---|
| 1 | First product | Build your first product · Share a project on Innovations · List a project, or give it to the community | 150 credits |
| 2 | Ready to sell | Add a photo and a few lines about you · Write a business plan for a project · Comment on another creator's project | none ("It opens Stage 3: 200 credits") |
| 3 | Grow | Add a second product · Share 2 projects · List or give 2 projects | 200 credits + no IDEEZA fee on the first sale |
| 4 | Go further | Connect a project's products in a network · Ask a manufacturer for a quote · Add pictures of your own to a project's Media | none ("It opens Stage 5: 500 credits") |
| 5 | Creator | Add a third product · Share 3 projects · List or give 4 projects | 500 credits + Founding creator badge; a coupon the moment it opens |

The prize stages ask for the same three kinds of work, each going further (1 → 2 → 3 products in
one project, 1 → 2 → 3 projects on Innovations, 1 → 2 → 4 projects in public). Stages 2 and 4 are
small features that cost no credits. "Public" means listed, paused, sold or given, or a copy on
sale; Keep private never counts. Free publishes 3 projects, so Stage 5's fourth listing meets
Free's own limit card.

Sign-up's 150 (Free's one grant) and the three prizes make 1,000: the pill leads with all 1,000
until a prize is claimed, then says what is still to earn ("650 more").

## Rewards besides credits (`src/lib/journey/rewards.ts`)

- **Stage 3, no fee on the first sale:** after the claim, the first sale of the user's own
  project keeps the whole price (`makeSale` takes `ctx.feeBps`, 0 here). Whether it was used is
  read from the sales (a sale of their own since the claim with `ideezaBps` 0). In this
  prototype the only sale of your own project made in your own browser is closing an auction
  (web and phone); buy-now sales come from other accounts, whose browser can't read your journey.
- **Stage 5, a coupon when it opens:** `JOURNEY50`, 50% off the first month of Tinkerer, billed
  monthly, for 30 days from the day Stage 5 opened (my default), once per account, one discount
  per order like every plan coupon. It shows in the Stage 5 panel ("Use it" opens checkout with
  the code typed in, `?coupon=`), and while it works the project limit card (web Publish dialog,
  mint page, phone Publish sheet) names it: "+2 with Tinkerer", "Your coupon JOURNEY50 takes 50%
  off your first month of Tinkerer, until …", and the button "Update plan · 5 projects · first
  month 50% off".
- **Stage 5 claimed, the badge:** "Founding creator" beside the name on the user's own web and
  phone profile and in the Creator block of their own listings.

## Where it shows

- **Web Home:** the card in the hero's top-right corner (`components/journey/journey-pill.tsx`);
  narrower it takes its own line over the heading. It opens a popover with the reward path
  (the five stages as tabs, evenly spaced: prize stages with their credits, the two others a small
  mark; the picked one spelled out "Stage n" in the only box on the path, the rest by number;
  hover lights a stage's mark and number, never a second box), the picked stage's steps, one
  button to its next step or Claim, and "Hide for 7 days". Joining is not a stop on the path
  (owner 2026-12-14): Stage 1's list starts with "Join IDEEZA", ticked, which isn't one of the
  three steps it counts.
- **Phone:** a smaller pill in the AI tab's top bar beside ⋯
  (`components/journey/journey-phone.tsx`), opening the same panel in a bottom sheet. Steps whose
  screens are only on the website (business plan, quote, pictures) say so instead of a button.

A step's button: profile opens Edit profile, comment Innovations (phone: Feed), quote
Manufacturing, Write your idea focuses the idea box, and every step about a project opens My
projects (below).

No step names a project (owner 2026-12-15): any of the user's own projects counts. A step about a
project (add a product, share, list or give, business plan, network, pictures) has the button
"Choose a project", which opens My projects, where the user picks which one; a line under it says
what to do there ("Open a project, then ⋯ › Share to Innovations."). With no project left that
could move the step, the button starts a new idea instead (`picks` in lib/journey/facts.ts,
`actionOf` in components/journey/journey-panel.tsx).

The "New creators" row on Innovations was removed with the 7 / 14 days it held (owner: not
effective).

## Code

- Rules: `src/lib/journey/steps.ts` (pure), facts: `src/lib/journey/facts.ts`, rewards:
  `src/lib/journey/rewards.ts`. Tests:
  `tests/projects/creator-journey.test.mjs`.
- Host: `components/journey/use-journey.ts` reads the stores (projects, builds, market, profile +
  photo, business plans, comments on others' threads, networks, manufacturing requests, Media)
  and keeps the account's record `ideeza:journey` (swapped per account by the work vault), noting
  when each stage first opens. `useJourneyCoupon()` and `useJourneyRecord()` serve checkout, the
  limit cards and the badge (`components/journey/founding-badge.tsx`).
- Glow: `.ix-journey-*` in `src/app/globals.css`, the one owner-approved exception to the no-glow
  rule (N10).
