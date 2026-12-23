// Super Admin › NFT Marketplace, Blockchain Network, Products and Tokens: the same fact reads the same on
// every page (the data check of 2026-12-23, findings C1–C24). The marketplace has one ledger, a status change
// acts from its moment, and what the admin changes on one page reaches the pages that show it, the creator
// side's presale included.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const admin = (n) => import(`../../.tmp-test/lib/admin/${n}.js`);
const [A, C, D, F, G, I, IC, IN, K, M, P, PR, S, T, TD, V, PY] = await Promise.all(
  ["airdrop", "chains", "dashboard-data", "funding", "market-ledger", "ico", "investor-contacts", "income", "stake-admin", "nft-market", "projects", "presell", "private-sale", "tokens", "token-dashboard", "team-vesting", "payroll"].map(admin),
);
const W = await import("../../.tmp-test/lib/wallet/presale.js");
const src = (p) => readFileSync(new URL(`../../src/${p}`, import.meta.url), "utf8");

const TODAY = "2026-12-23";
const NOW = T.momentOn(TODAY, 12);
const ALL = { from: D.LAUNCH, to: TODAY };
const campaigns = I.icoCampaignsOf(I.EMPTY_ICO);
const promo = I.icoById(I.EMPTY_ICO, "ico-promotion");
const sold = (c, now) => I.buysOf(c, now).reduce((n, b) => n + b.idz, 0);
const sum = (xs) => xs.reduce((a, b) => a + b, 0);

test("C1 Purchase History, Income Sources and the Dashboard count the same marketplace sales", () => {
  const { sales, listings } = M.marketOf(TODAY, NOW);
  assert.equal(sales.length, G.nftsSoldIn(ALL, TODAY));
  assert.equal(listings.length, G.nftsListedIn(ALL, TODAY));
  const rows = IN.rowsIn("marketplace", ALL, TODAY, NOW);
  assert.equal(rows.length, sales.length);
  for (const l of listings) if (l.quantity !== null) assert.ok(l.sold <= l.quantity, l.id);
  assert.match(src("components/admin/dashboard/dashboard-page.tsx"), /nftsSoldIn/);
});

test("C2 a restricted project is off sale on the Marketplace, and its past sales stay", () => {
  const before = M.marketOf(TODAY, NOW);
  const id = before.listings.find((l) => l.linked && l.status === "active").projectId;
  const store = { v: 1, restrictions: { [id]: P.restrictFor([P.RESTRICT_REASONS[0][0]], "", TODAY) } };
  const after = M.marketOf(TODAY, NOW, store);
  assert.ok(!after.listings.some((l) => l.projectId === id && l.status === "active"));
  assert.ok(after.listings.some((l) => l.projectId === id && l.status === "restricted"));
  assert.equal(after.sales.length, before.sales.length);
});

test("C3 a past sale keeps its date", () => {
  const later = new Map(M.marketOf("2027-01-15", T.momentOn("2027-01-15", 12)).sales.map((s) => [s.id, s.at]));
  for (const s of M.marketOf(TODAY, NOW).sales) if (s.day < TODAY) assert.equal(later.get(s.id), s.at, s.id);
});

test("C4 a renamed collection keeps what it holds", () => {
  const cols = C.collectionsOf(C.EMPTY_COLLECTIONS);
  const c = C.collectionById(cols, "ideeza-creators");
  const renamed = C.collectionsOf(C.withCollection(C.EMPTY_COLLECTIONS, { ...c, name: "IDEEZA Makers" }));
  assert.ok(C.projectCountsOf(TODAY).get(C.collectionById(renamed, c.id).id) > 0);
  const chain = P.projectsOf(P.EMPTY_PROJECTS, TODAY).find((p) => p.chain?.collection === c.name).chain;
  assert.equal(C.chainNamesOf(chain, renamed, C.networksOf(C.EMPTY_NETWORKS)).collection, "IDEEZA Makers");
});

test("C5 pausing, closing, a new end or another active phase changes the sales from that moment", () => {
  const later = T.momentOn("2026-12-28", 12);
  assert.ok(sold(promo, later) > sold(promo, NOW));
  for (const c of [I.pausedIco(promo, NOW), I.closedIco(promo, NOW), { ...promo, endAt: NOW }]) assert.equal(sold(c, later), sold(promo, NOW));
  const resumed = I.resumedIco(I.pausedIco(promo, NOW), T.momentOn("2026-12-26", 12));
  assert.ok(sold(resumed, later) > sold(promo, NOW) && sold(resumed, later) < sold(promo, later), "the days it was paused stay empty");
  const other = promo.phases.find((p) => !p.active);
  const moved = I.withPhaseActive(promo, other.id, true, TODAY, NOW);
  assert.ok(I.buysOf(moved, later).filter((b) => b.at > NOW).every((b) => b.phaseId === other.id));
  assert.ok(I.buysOf(moved, NOW).every((b) => b.phaseId !== other.id));
});

test("C6 a pause or a close on ICO stops the creator side's presale, with the reason", () => {
  const during = promo.startAt + T.DAY_MS;
  assert.equal(W.presaleOpenAt(during, I.presaleAdminOf(I.EMPTY_ICO, during)), true);
  for (const [make, word] of [[I.pausedIco, /paused/], [I.closedIco, /closed/]]) {
    const a = I.presaleAdminOf(I.withIco(I.EMPTY_ICO, make(promo, during)), during);
    assert.equal(W.presaleOpenAt(during, a), false);
    assert.match(W.presaleStopWords(W.presaleStopOf(during, a)), word);
  }
  const held = I.withNetworkOffs(I.EMPTY_ICO, { [promo.networkId]: [[during, null]] });
  assert.equal(W.presaleOpenAt(during, I.presaleAdminOf(held, during)), false, "its network is Inactive");
});

test("C7 and C22 no campaign is sold or filled past its Max token sale, or sells outside its dates", () => {
  for (const c of campaigns)
    for (const now of [NOW, T.momentOn("2027-01-15", 12)]) {
      const f = I.figuresOf(c, I.EMPTY_ICO, now);
      assert.ok(f.sold <= f.deposited && f.deposited <= c.maxSale, `${c.name}: ${f.sold} of ${f.deposited} of ${c.maxSale}`);
      for (const b of I.buysOf(c, now)) assert.ok(I.sellsAt(c, b.at) && b.at >= c.startAt, c.name);
    }
});

test("C7 what is in a contract is never less than what it sold by then", () => {
  for (const c of campaigns) {
    const events = [...I.tokenMovesOf(c, I.EMPTY_ICO, NOW).map((m) => [m.at, m.amount]), ...I.buysOf(c, NOW).map((b) => [b.at, -b.idz])].sort((a, b) => a[0] - b[0] || b[1] - a[1]);
    let left = 0;
    for (const [, n] of events) assert.ok((left += n) >= 0, `${c.name}: ${left}`);
  }
});

test("C8 Token Deployed is the campaigns' Deposited Token added up, also after a withdrawal", () => {
  const withdrawn = { ...I.EMPTY_ICO, deposits: [{ id: "d", campaignId: promo.id, amount: 100_000, at: NOW - 2000 }], tokenWithdrawals: [{ id: "w", campaignId: promo.id, amount: 100_000, at: NOW - 1000 }] };
  for (const s of [I.EMPTY_ICO, withdrawn]) {
    const list = sum(I.icoCampaignsOf(s).map((c) => I.figuresOf(c, s, NOW).deposited));
    assert.equal(TD.tokenCardsOf(ALL, { ico: s, sales: [], airdrops: [], now: NOW, today: TODAY }).deployed, list);
    assert.equal(sum(TD.tokenDynamicsOf(D.bucketsOf({ span: "range", range: ALL }, TODAY), { ico: s, now: NOW, today: TODAY }).deployed), list);
  }
});

test("C9 a network's IDEEZA token is $IDZ Token's coin there, with one address", () => {
  const coins = T.coinsOf(T.EMPTY_COINS);
  for (const n of C.networksOf(C.EMPTY_NETWORKS)) assert.deepEqual(C.ideezaTokensOf(n, coins).map((t) => t.contract), coins.filter((c) => c.networkId === n.id).map((c) => c.contract), n.name);
});

test("C10 and C11 a project's page and the Marketplace give the same listing days and sales", () => {
  const { listings, sales } = M.marketOf(TODAY, NOW);
  for (const p of P.projectsOf(P.EMPTY_PROJECTS, TODAY)) {
    const days = new Set(p.offers.map((o) => o.listedAt));
    for (const l of listings.filter((x) => x.projectId === p.id)) assert.ok(days.has(l.listedAt), l.id);
    assert.equal(p.sales.length, sales.filter((s) => s.listing.projectId === p.id).length, p.title);
    assert.equal(p.sales.length, sum(p.offers.map((o) => o.count)), p.title);
  }
});

test("C12 Token Analytics' events follow the stake configurations as they are now", () => {
  const ctx = (stake) => ({ ico: I.EMPTY_ICO, stake, vestings: [], campaigns: [], networkName: (x) => x, now: NOW });
  const closing = (s) => TD.tokenEventsOf(ctx(s)).filter((e) => e.at > NOW && /stops? taking stakes/.test(e.title));
  assert.ok(closing(K.EMPTY_STAKE).length > 0);
  const config = K.SAMPLE_CONFIGS.find((x) => x.endsAt > NOW);
  assert.notDeepEqual(closing({ ...K.EMPTY_STAKE, deletedConfigs: [config.id] }), closing(K.EMPTY_STAKE));
  assert.deepEqual(closing({ ...K.EMPTY_STAKE, deletedConfigs: K.SAMPLE_CONFIGS.map((x) => x.id) }), []);
});

test("C13 a paused stake contract takes no stake from that moment", () => {
  const later = T.momentOn("2026-12-28", 12);
  const paused = K.withOwnStatus(K.EMPTY_STAKE, "flex", "paused", NOW);
  const after = (s) => K.stakesOfContract("flex", later, s).filter((x) => x.at >= NOW).length;
  assert.ok(after(K.EMPTY_STAKE) > 0);
  assert.equal(after(paused), 0);
});

test("C14, C15 and C23 sample stakes keep every limit and window, and Mumbai stakes no more than it sold", () => {
  const stakes = K.sampleStakesAt(NOW);
  const contracts = new Map(K.stakeContractsOf(K.EMPTY_STAKE).map((c) => [c.id, c]));
  const configs = new Map(K.SAMPLE_CONFIGS.map((c) => [c.id, c]));
  const most = (rows) => {
    let held = 0;
    let top = 0;
    const moves = rows.flatMap((x) => [[x.at, x.amount], ...(x.withdrawnAt ? [[x.withdrawnAt, -x.amount]] : [])]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    for (const [, n] of moves) top = Math.max(top, (held += n));
    return top;
  };
  const group = (key) => Map.groupBy(stakes, key);
  for (const [, rows] of group((x) => `${x.contractId}:${x.person}`)) assert.ok(most(rows) <= contracts.get(rows[0].contractId).maxPerWallet);
  for (const [, rows] of group((x) => `${x.configId}:${x.person}`)) assert.ok(most(rows) <= (configs.get(rows[0].configId).walletLimit ?? Infinity));
  for (const x of stakes) {
    const c = configs.get(x.configId);
    assert.ok(x.at >= c.startsAt && (c.endsAt === null || x.at < c.endsAt), c.name);
  }
  const seed = I.icoById(I.EMPTY_ICO, "ico-seed");
  const genesis = stakes.filter((x) => x.contractId === "genesis");
  assert.ok(most(genesis) <= sold(seed, NOW));
  assert.ok(genesis.every((x) => x.at >= seed.lockupAt), "after the Seed Sale's lock-up");
});

test("C16 nothing is sent on a network before IDEEZA had it", () => {
  const nets = new Map(C.networksOf(C.EMPTY_NETWORKS).map((n) => [n.id, n]));
  const coinDay = new Map(T.coinsOf(T.EMPTY_COINS).map((c) => [c.networkId, T.bdDayOf(c.createdAt)]));
  for (const a of A.sampleAirdropsOf(TODAY)) assert.ok(T.bdDayOf(a.createdAt ?? a.at) >= coinDay.get(a.networkId), a.id);
  for (const x of S.sampleSalesOf(TODAY)) for (const r of x.releases) assert.ok(nets.has(r.networkId) && T.bdDayOf(r.at) >= coinDay.get(r.networkId), x.name);
});

test("C17 IDEEZA's wallets pay for all that left them and are never short", () => {
  const ctx = (now, airdrop = A.EMPTY_AIRDROP) => {
    const day = T.bdDayOf(now);
    return { coins: T.EMPTY_COINS, ico: I.EMPTY_ICO, stake: K.EMPTY_STAKE, airdrop, sales: S.sampleSalesOf(day), vestings: V.sampleVestingsOf(day), now };
  };
  for (const day of ["2025-03-15", "2025-07-15", "2026-01-15", "2026-06-15", TODAY, "2027-01-15"])
    for (const c of T.coinsOf(T.EMPTY_COINS)) assert.ok(TD.treasuryOf(c.networkId, ctx(T.momentOn(day, 12))) >= 0, `${c.networkId} ${day}`);
  const before = TD.treasuryOf("base-sepolia", ctx(T.momentOn("2025-06-03", 12)));
  const after = TD.treasuryOf("base-sepolia", ctx(NOW));
  const ieo = sum(T.IEO_ROUNDS.filter((r) => r.from > "2025-06-03" && r.to <= TODAY).map((r) => r.tokens));
  assert.ok(before + T.mintsOf(T.EMPTY_COINS, "idz-base-sepolia").filter((m) => m.at > T.momentOn("2025-06-03", 12)).reduce((n, m) => n + m.amount, 0) - after >= ieo, "the IEO's tokens left it");
  assert.doesNotMatch(src("lib/admin/token-dashboard.ts").split("export function treasuryOf")[1], /Math\.max\(0/);
});

test("C18 team vesting follows Payroll: nobody is paid before joining, and no past amount moves", () => {
  const joined = new Map(PY.EMPLOYEES.map((e) => [e.id, e.joined]));
  const was = new Map(V.sampleVestingsOf("2026-08-15").map((v) => [v.id, v]));
  for (const v of V.sampleVestingsOf(TODAY)) {
    const day = joined.get(v.memberId);
    if (day) for (const b of v.blocks) assert.ok(T.bdDayOf(b.releaseAt) >= day, v.name);
    const old = was.get(v.id);
    if (old) assert.deepEqual(old.blocks.map((b) => b.allocation), v.blocks.slice(0, old.blocks.length).map((b) => b.allocation), v.name);
  }
});

test("C19 an investor's changes reach their private sale", () => {
  const rows = S.salesOf(S.EMPTY_SALES, TODAY);
  const contacts = IC.contactsOf ? IC.contactsOf(IC.EMPTY_CONTACTS, TODAY) : [];
  const c = contacts.find((x) => rows.some((r) => r.email === x.email));
  assert.ok(c, "an investor with tokens");
  const gone = S.salesOf(S.EMPTY_SALES, TODAY, { ...IC.EMPTY_CONTACTS, deleted: [c.id] });
  const mine = rows.find((r) => r.email === c.email);
  assert.equal(gone.some((r) => r.email === c.email), mine.releases.length > 0, "gone unless tokens were released");
});

test("C20 an Inactive network sells nothing from that moment, and says one reason", () => {
  const nets = C.networksOf(C.withNetworkStatus(C.EMPTY_NETWORKS, C.networkById(C.networksOf(C.EMPTY_NETWORKS), "base-sepolia"), "inactive", NOW));
  assert.match(C.networkHoldOf(nets, "base-sepolia"), /inactive on Blockchain Network/);
  assert.equal(C.networkHoldOf(nets, "amoy"), null);
  const offs = C.offTimesOf(nets);
  const later = T.momentOn("2026-12-28", 12);
  const held = I.icoById(I.withNetworkOffs(I.EMPTY_ICO, offs), promo.id);
  assert.ok(I.isPaused(held, later));
  assert.equal(sold(held, later), sold(promo, NOW));
  const k = PR.SAMPLE_CAMPAIGNS.find((c) => c.purchases.length > 1 && offs[c.networkId]);
  const cut = k.purchases[1].at;
  assert.ok(PR.claimsAt({ ...k, networkOffs: [[cut, null]] }, later).every((p) => p.at < cut), "a presell campaign claims nothing either");
  for (const p of ["private-sale/private-sale-page", "ico/ico-list-page", "ico/campaign-page", "ico/phase-tab"]) assert.match(src(`components/admin/tokens/${p}.tsx`), /networkHoldOf/, p);
});

test("C21 a stake configuration is open only inside its window", () => {
  for (const c of K.SAMPLE_CONFIGS) if (c.endsAt !== null) assert.equal(K.configOpenAt(c, c.endsAt), false, c.name);
});

test("C24 Sale For Promotion unlocks as the creator side's presale does", () => {
  assert.equal(promo.lockMs, W.PRESALE.lockMs);
  assert.equal(promo.endAt, W.PRESALE.endsAt);
});

test("the ICO money on Token Analytics is what the books received for it", () => {
  const money = [...F.fundingOf(TODAY).values()].flat().flatMap((e) => e.lines).filter((l) => l.description === "ICO");
  const end = T.momentOn(TODAY, 23, 59) + 59_999;
  const card = TD.fundRaisingOf(ALL, { ico: I.EMPTY_ICO, sales: [], campaigns: [], now: end, today: TODAY }).ico;
  assert.ok(Math.abs(sum(money.map((l) => l.credit)) / 100 - card) < 1);
});
