// Super Admin › Tokens (Figma Super Admin V2 › Token dashboard 182:88152, IDEEZ Token 11322:12401, ICO
// 102:20815 + campaign 12851:81169, Private Sale 186:34709, Airdrop 207:35653, ICO Refer 2417:35484, Stake
// 12969:98184, Team & Advisors 12858:34660). The token figures are one set: the ICO sells what the
// Dashboard's "$IDZ Token Dynamics" says was bought, IDEEZA deposits what it says was deployed, and the Token
// Dashboard adds the Tokens pages up for a period.
import { test } from "node:test";
import assert from "node:assert/strict";

const B = "../../.tmp-test/lib/admin/";
const T = await import(`${B}tokens.js`);
const I = await import(`${B}ico.js`);
const S = await import(`${B}private-sale.js`);
const A = await import(`${B}airdrop.js`);
const K = await import(`${B}stake-admin.js`);
const V = await import(`${B}team-vesting.js`);
const D = await import(`${B}token-dashboard.js`);
const DD = await import(`${B}dashboard-data.js`);
const C = await import(`${B}chains.js`);

const TODAY = "2026-12-21";
const NOW = T.momentOn(TODAY, 12);
const ALL = { from: DD.LAUNCH, to: TODAY };

test("TOK-1 the supply is shared out in full, and no mint goes past it", () => {
  assert.equal(T.ALLOCATIONS.reduce((n, a) => n + a.pct, 0), 100);
  assert.equal(T.idzMintedOf(T.EMPTY_COINS), 710_000_000);
  assert.equal(T.defaultCoinIdOf(T.EMPTY_COINS), "idz-base-sepolia");
  const coin = T.coinById(T.EMPTY_COINS, "idz-base-sepolia");
  assert.equal(T.mintProblemOf("10000", coin, T.EMPTY_COINS), null);
  assert.match(T.mintProblemOf("290000001", coin, T.EMPTY_COINS) ?? "", /Up to 290,000,000 more/);
  const full = T.withMint(T.EMPTY_COINS, T.mintOf(coin, 290_000_000, "0x", 1));
  assert.match(T.mintProblemOf("1", coin, full) ?? "", /All 1,000,000,000 IDZ are minted/);
  // Mumbai is inactive on Blockchain Network, so a mint there fails and says why.
  const mumbai = T.coinById(T.EMPTY_COINS, "idz-mumbai");
  assert.match(T.mintFailureOf(mumbai, C.networksOf(C.EMPTY_NETWORKS)) ?? "", /inactive/);
  assert.equal(T.mintFailureOf(coin, C.networksOf(C.EMPTY_NETWORKS)), null);
  // The default coin can't be deleted.
  assert.ok(T.deleteHoldOf(coin, T.EMPTY_COINS, null));
});

test("TOK-2 the Add New IDEEZA Coin form checks every field, and one symbol a network", () => {
  const nets = C.networksOf(C.EMPTY_NETWORKS);
  const coins = T.coinsOf(T.EMPTY_COINS);
  const e = T.coinProblemsOf(T.EMPTY_COIN_DRAFT, coins, nets);
  for (const k of ["name", "symbol", "networkId", "appUrl", "fee", "description", "image", "terms"]) assert.ok(e[k], k);
  const d = { ...T.EMPTY_COIN_DRAFT, name: "IDEEZA Coin", symbol: "idz", networkId: "base-sepolia", appUrl: "https://app.ideeza.com", fee: "250", description: "x", image: "data:", terms: true };
  assert.match(T.coinProblemsOf(d, coins, nets).symbol ?? "", /already has a IDZ coin/);
  assert.equal(T.hasCoinProblems(T.coinProblemsOf({ ...d, symbol: "IDZT" }, coins, nets)), false);
  assert.ok(T.coinProblemsOf({ ...d, symbol: "IDZT", networkId: "sepolia" }, coins, nets).networkId);
});

test("TOK-3 Token Deployed and Total Purchase are the ICO campaigns' deposits and sales added up", () => {
  const cards = D.tokenCardsOf(ALL, { ico: I.EMPTY_ICO, sales: [], airdrops: [], now: NOW, today: TODAY });
  const figures = I.icoCampaignsOf(I.EMPTY_ICO).map((c) => I.figuresOf(c, I.EMPTY_ICO, NOW));
  assert.equal(cards.deployed, figures.reduce((n, f) => n + f.deposited, 0));
  assert.equal(cards.purchased, figures.reduce((n, f) => n + f.sold, 0));
  // Every campaign sold within its max, never more than was deposited.
  for (const c of I.icoCampaignsOf(I.EMPTY_ICO)) {
    const f = I.figuresOf(c, I.EMPTY_ICO, NOW);
    assert.ok(f.sold <= c.maxSale, c.name);
    assert.ok(f.sold <= f.deposited, c.name);
  }
  const sumMax = I.icoCampaignsOf(I.EMPTY_ICO).reduce((n, c) => n + c.maxSale, 0);
  assert.ok(sumMax <= I.ICO_ALLOCATION);
});

test("TOK-4 campaign statuses follow the clock, the pause and Close Contract", () => {
  const by = (id) => I.icoById(I.EMPTY_ICO, id);
  assert.equal(I.icoStatusOf(by("ico-seed"), NOW), "expired");
  assert.equal(I.icoStatusOf(by("ico-promotion"), NOW), "ongoing");
  assert.equal(I.isPaused(by("ico-amoy"), NOW), true);
  const closed = I.closedIco(by("ico-promotion"), NOW);
  assert.equal(I.icoStatusOf(closed, NOW + 1), "expired");
  // A campaign that sold can't be deleted.
  assert.ok(I.icoDeleteHoldOf(I.figuresOf(by("ico-seed"), I.EMPTY_ICO, NOW)));
  // The creator side's presale is Sale For Promotion: its Round 1 is the one IDZ price, whitelist 10 % off.
  const p = by("ico-promotion").phases[0];
  assert.equal(p.generalPrice, T.IDZ_PRICE);
  assert.ok(p.whitelistPrice < p.generalPrice && p.active);
});

test("TOK-5 phases: one sells at a time, whitelist price never above the general one", () => {
  const c = I.icoById(I.EMPTY_ICO, "ico-promotion");
  const next = I.withPhaseActive(c, "promotion-2", true, TODAY);
  assert.deepEqual(next.phases.map((p) => p.active), [false, true]);
  assert.ok(I.phaseProblemsOf({ name: "Round 3", currency: "USDT", general: "0.03", whitelist: "0.04" }, c, null).whitelist);
  assert.ok(I.phaseProblemsOf({ name: "Round 1", currency: "USDT", general: "0.03", whitelist: "0.02" }, c, null).name);
  assert.deepEqual(I.phaseProblemsOf({ name: "Round 3", currency: "USDT", general: "0.03", whitelist: "0.027" }, c, null), {});
});

test("TOK-6 whitelist wallets: commas, bad addresses, ones already on the list", () => {
  const c = I.icoById(I.EMPTY_ICO, "ico-promotion");
  const list = I.whitelistOf(c, I.EMPTY_ICO, NOW);
  assert.ok(list.length > 10);
  assert.ok(I.whitelistInputOf("0x12", list).problem);
  assert.match(I.whitelistInputOf(list[0], list).problem ?? "", /already/);
  const a = `0x${"a".repeat(40)}`;
  const b = `0x${"b".repeat(40)}`;
  assert.deepEqual(I.whitelistInputOf(`${a}, ${b}`, list).wallets, [a, b]);
});

test("TOK-7 referrals: on going until the lock-up ends, then approved or rejected by IDEEZA", () => {
  const promo = I.icoById(I.EMPTY_ICO, "ico-promotion");
  assert.ok(I.referrersOf(promo, I.EMPTY_ICO, NOW).every((r) => r.status === "ongoing"));
  const community = I.icoById(I.EMPTY_ICO, "ico-community");
  const rows = I.referrersOf(community, I.EMPTY_ICO, NOW);
  const pending = rows.find((r) => r.status === "pending");
  assert.ok(pending, "a reward waits for IDEEZA");
  const s = I.withReferDecision(I.EMPTY_ICO, ["ico-community"], pending.person, "approved", NOW);
  assert.equal(I.referrersOf(community, s, NOW).find((r) => r.person === pending.person).status, "approved");
  // ICO Refer adds a person's campaigns up; their reward is 5 % of what their friends bought.
  const list = I.referListOf(I.EMPTY_ICO, NOW);
  const one = list[0];
  assert.equal(one.earned, Math.round(one.campaigns.reduce((n, c) => n + c.earned, 0) * 100) / 100);
  assert.equal(I.tierOf(5), "Silver");
  assert.equal(I.tierOf(6), "Gold");
  assert.equal(I.tierOf(11), "Platinum");
});

test("TOK-8 private sales: released in parts, Approved once nothing remains, within the Private Sale share", () => {
  const rows = S.salesOf(S.EMPTY_SALES, TODAY);
  assert.ok(rows.some((x) => x.investorId === "inv-omar-farouk" && x.tokens === 10000));
  const pending = rows.find((x) => S.saleStatusOf(x) === "pending");
  const done = S.releasedSale(pending, S.remainingOf(pending), NOW);
  assert.equal(S.saleStatusOf(done), "approved");
  assert.ok(S.availableOf(rows) < S.PRIVATE_ALLOCATION);
  const d = { ...S.EMPTY_SALE_DRAFT, name: "A B", email: "a@example.com", phone: "+880 1712 345678", wallet: `0x${"c".repeat(40)}`, tokens: String(S.PRIVATE_ALLOCATION), coin: "USDT", paid: "10", file: { name: "a.pdf", size: 1, type: "application/pdf", dataUrl: null } };
  assert.ok(S.saleProblemsOf(d, rows, null).tokens);
  assert.deepEqual(S.saleProblemsOf({ ...d, tokens: "1000" }, rows, null), {});
  assert.ok(S.saleDeleteHoldOf(rows.find((x) => S.releasedOf(x) > 0)));
});

test("TOK-9 airdrops: a request waits for Approve, a gift not claimed in 30 days expires", () => {
  const all = A.airdropsOf(A.EMPTY_AIRDROP, NOW);
  const waiting = all.find((a) => A.airdropStatusOf(a, NOW) === "pending");
  assert.ok(waiting && waiting.givenBy === "user-active");
  const s = A.approvedAirdrop(A.EMPTY_AIRDROP, waiting, NOW);
  assert.equal(A.airdropStatusOf(A.airdropsOf(s, NOW).find((a) => a.id === waiting.id), NOW), "approved");
  assert.ok(all.some((a) => A.airdropStatusOf(a, NOW) === "expired"));
  const people = A.recipientsOf(all, NOW);
  const one = people[0];
  assert.equal(one.points, one.airdrops.reduce((n, a) => n + a.points, 0));
  // The outside contract holds what was deposited, less what was sent to people outside.
  let st = A.createdContract(A.EMPTY_AIRDROP, "base-sepolia", NOW);
  st = A.depositedContract(st, "base-sepolia", 1000, NOW);
  st = { ...st, sent: A.sentAirdropsOf("base-sepolia", [], [{ ...A.EMPTY_OUTSIDE_CARD, name: "X", email: "x@example.com", phone: "+15551234567", wallet: `0x${"d".repeat(40)}`, points: "400" }], NOW) };
  assert.equal(A.contractBalanceOf(st, "base-sepolia"), 600);
});

test("TOK-10 stake: the creator side's contracts and their options are the configs; Pause reaches the creator side", async () => {
  const W = await import("../../.tmp-test/lib/wallet/staking.js");
  const rows = K.stakeContractsOf(K.EMPTY_STAKE);
  for (const c of W.STAKE_CONTRACTS) assert.ok(rows.some((x) => x.id === c.id && x.creator));
  const flex = K.stakeContractById(K.EMPTY_STAKE, "flex");
  assert.equal(K.configsOf(K.EMPTY_STAKE, "flex").length, 2);
  const shared = W.withContractStatus({ v: 1, status: {} }, "flex", "paused");
  assert.equal(K.statusOfContract(flex, K.EMPTY_STAKE, shared), "paused");
  assert.equal(K.statusOfContract(K.stakeContractById(K.EMPTY_STAKE, "genesis"), K.EMPTY_STAKE, shared), "blocked");
  const f = K.contractFiguresOf(flex, K.EMPTY_STAKE, NOW);
  assert.ok(f.totalStaked >= f.currentStaked && f.currentStaked <= flex.maxAmount);
  assert.ok(K.contractDeleteHoldOf(flex, f));
  const e = K.configProblemsOf({ ...K.EMPTY_CONFIG_DRAFT, name: "X", description: "y", rewardToken: "IDZ", apr: "10", intervalN: "2", intervalUnit: "month", lockN: "30", lockUnit: "day", autoRenewal: true }, [], null);
  assert.ok(e.intervalN && e.graceN);
});

test("TOK-11 team vesting: parts release, a passed cliff needs a new one, an unreleased part expires", () => {
  const rows = V.vestingsOf(V.EMPTY_VESTING, TODAY);
  assert.ok(rows.length >= 12);
  const total = rows.reduce((n, v) => n + V.vestingFiguresOf(v, NOW).total, 0);
  assert.ok(total <= V.TEAM_ALLOCATION);
  const withExpired = rows.find((v) => V.vestingFiguresOf(v, NOW).expired.length);
  assert.ok(withExpired);
  const due = rows.flatMap((v) => v.blocks.map((b) => [v, b])).find(([, b]) => V.blockStatusOf(b, NOW) === "due");
  assert.ok(due, "a part waits for Release Tokens");
  const [v, b] = due;
  assert.equal(V.needsNewCliff(b, NOW), b.kind === "linear" && b.cliffAt <= NOW);
  const released = V.releasedBlock(v, b.id, NOW, null);
  assert.equal(V.blockStatusOf(released.blocks.find((x) => x.id === b.id), NOW), "not-claimed");
  assert.equal(V.ordinal(1), "1st");
  assert.equal(V.ordinal(3), "3rd");
  assert.equal(V.ordinal(11), "11th");
  // Someone with a vesting can't get a second one.
  const p = V.vestingProblemsOf({ ...V.EMPTY_VESTING_DRAFT, memberId: rows[0].member.id }, { rows, editing: null, now: NOW, momentOf: T.momentOfFields });
  assert.ok(p.memberId);
});

test("TOK-12 the Token Dashboard: fund raising, staking and events come from the records", () => {
  const f = D.fundRaisingOf(ALL, { ico: I.EMPTY_ICO, sales: S.salesOf(S.EMPTY_SALES, TODAY), now: NOW, today: TODAY });
  assert.ok(f.ico > 0 && f.ieo > 0 && f.privateSale > 0);
  const buckets = DD.bucketsOf({ span: "year" }, TODAY);
  const st = D.stakingByBucketOf(buckets, NOW);
  assert.equal(st.people.length, buckets.length);
  const ev = D.tokenEventsOf({ ico: I.EMPTY_ICO, vestings: V.vestingsOf(V.EMPTY_VESTING, TODAY), networkName: (x) => x, now: NOW });
  assert.ok(D.eventsInOf(ev, "month", TODAY).some((e) => e.title === "Sale For Promotion ends"));
  // IDEEZA's wallet holds less than was minted on the network, never below zero.
  const t = D.treasuryOf("base-sepolia", { coins: T.EMPTY_COINS, ico: I.EMPTY_ICO, stake: K.EMPTY_STAKE, airdrop: A.EMPTY_AIRDROP, sales: S.salesOf(S.EMPTY_SALES, TODAY), vestings: V.vestingsOf(V.EMPTY_VESTING, TODAY), now: NOW });
  assert.ok(t > 0 && t < T.mintedOf(T.EMPTY_COINS, "idz-base-sepolia"));
});
