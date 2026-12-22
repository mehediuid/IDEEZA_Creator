// Super Admin › Tokens › Stake (Figma Super Admin V2 › Staking): the Stake Deploy list, Create New Stake
// Contract / Edit, Create New Stake Config, Deposit Reward and Stake Details with its Config List and
// Staking History. The rules live in lib/admin/stake-admin.ts; the pages (components/admin/tokens/stake)
// draw every Figma column, menu row and field from the panel's own parts.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";

const S = await import("../../.tmp-test/lib/admin/stake-admin.js");
const DIR = "components/admin/tokens/stake";
const src = (p) => readFileSync(new URL(`../../src/${p}`, import.meta.url), "utf8");
const files = readdirSync(new URL(`../../src/${DIR}`, import.meta.url)).filter((f) => f.endsWith(".tsx") || f.endsWith(".ts"));
const all =
  files.map((f) => src(`${DIR}/${f}`)).join("\n") + src("app/(admin)/admin/tokens/stake/page.tsx") + src("app/(admin)/admin/tokens/stake/[contractId]/page.tsx");
const list = src(`${DIR}/stake-page.tsx`);
const details = src(`${DIR}/contract-page.tsx`);
const parts = src(`${DIR}/stake-parts.tsx`);
const contract = src(`${DIR}/contract-dialog.tsx`);
const config = src(`${DIR}/config-dialog.tsx`);
const deposit = src(`${DIR}/deposit-dialog.tsx`);
const NOW = Date.parse("2026-12-21T09:00:00Z");

test("STK-1 every Figma column, menu row and field is on the pages", () => {
  for (const w of ["Contract Name", "Chain ID", "Contract Address", "Max Token Per Wallet", "Max Token Amount", "Status"]) assert.ok(list.includes(`"${w}"`), w);
  for (const w of ["Stake Deploy", "Search by name or chain id", "Add New Contract"]) assert.ok(list.includes(w), w);
  for (const w of ["Edit", "View Details", "Create Stake Config", "Deposit Reward $IDZ", "Pause Contract", "Block Contract", "Delete", "Resume Contract", "Unblock Contract"])
    assert.ok(parts.includes(`"${w}"`), w);
  for (const w of ["Create New Stake Contract", "Contract Name", "Description", "Blockchain", "Stake Token", "Max Token Amount in Contract", "Max Token Per Wallet", "Deploy Contract"])
    assert.ok(contract.includes(w), w);
  for (const w of [
    "Create New Stake Config",
    "Config Name",
    "Stake Contract",
    "Wallet Address",
    "Reward Token",
    "APR (Annual Percentage Rate)",
    "Reward Interval",
    "Lockup Period",
    "Grace Period",
    "Auto Renewal",
    "Active Stake Config",
  ])
    assert.ok(config.includes(w), w);
  for (const w of ["Deposit Reward", "Token", "Deposit Amount", "Current Balance"]) assert.ok(deposit.includes(w), w);
  for (const w of [
    "Stake Details",
    "Config List",
    "Staking History",
    "Add New Stake Config",
    "Total Config",
    "Total Stake Amount",
    "Current Stake Amount",
    "Deposit Amount",
    "Total Claim Amount",
    "Search by config name",
    "Auto Renewal",
    "Delete stake config",
  ])
    assert.ok(details.includes(w), w);
});

test("STK-2 built from the panel's parts, DS values only", () => {
  for (const part of ["DataTable", "Pager", "SearchInput", "StateCard", "Skeleton"]) assert.ok(list.includes(part), part);
  for (const part of ["PillTabs", "DataTable", "ConfirmDialog", "FactColumns", "Menu"]) assert.ok(details.includes(part), part);
  for (const f of [contract, config, deposit]) assert.ok(f.includes("ModalFrame") && f.includes("ConnectWalletDialog"), "dialogs + wallet first");
  assert.ok(parts.includes("ConfirmDialog") && parts.includes("usePostToast"), "moves confirm and toast with Undo");
  assert.ok(!/<table\b/.test(all), "no hand-drawn table");
  assert.ok(!/#[0-9a-fA-F]{3,8}\b(?![-\w])/.test(all.replace(/\/\/.*$/gm, "")), "no hex colours");
  assert.ok(!/\bfont-normal\b/.test(all), "font-regular, never font-normal");
  assert.ok(!/(^|[\s"'`])(sm|lg|2xl):/.test(all), "breakpoints md and xl only");
  assert.ok(!/https?:\/\/[^\s"'`]*(scan|explorer)/i.test(all), "no block explorer links");
  assert.ok(!/Stack config|Preiod|Block Chain"|In-Active/.test(all), "the Figma's typos are fixed");
});

test("STK-3 one brand fill per screen; destructive moves in the error colour", () => {
  assert.equal((list.match(/hierarchy="primary"/g) ?? []).length, 1, "list: Add New Contract only");
  assert.equal((details.match(/hierarchy="primary"/g) ?? []).length, 1, "details: Add New Stake Config only");
  assert.match(parts, /danger: true/);
  assert.match(details, /tone="danger"|danger: true/);
});

test("STK-4 a creator contract's Pause and Block reach the creator side; config edits say they don't", () => {
  assert.match(parts, /writeStakeAdmin\(withContractStatus/);
  assert.match(config, /CREATOR_CONFIG_LINE/);
  assert.match(details, /CREATOR_CONFIG_LINE|Prototype only/);
});

test("STK-5 the rules the pages lean on", () => {
  const rows = S.SAMPLE_STAKE_CONTRACTS;
  const store = S.EMPTY_STAKE;
  assert.ok(rows.length >= 4, "sample contracts");
  // A typed "$IDZ" is stripped before the rules read the number.
  const d = { ...S.EMPTY_CONTRACT_DRAFT, name: "Test", description: "A test.", networkId: "amoy", stakeToken: "IDZ", maxAmount: "1000", maxPerWallet: "100" };
  assert.deepEqual(S.contractProblemsOf(d, rows, null, 0), {});
  assert.ok(S.contractProblemsOf({ ...d, maxPerWallet: "5000" }, rows, null, 0).maxPerWallet, "per wallet never above the contract");
  const c = S.contractOfDraft(d, null, 80002, NOW);
  assert.equal(c.chainId, 80002);
  assert.equal(S.statusOfContract(c, store, { v: 1, contracts: {} }) ?? "active", "active");
  // Delete is held while people have IDZ staked.
  assert.ok(S.configDeleteHoldOf(10));
  assert.equal(S.configDeleteHoldOf(0), null);
  // The currency pick follows the figure.
  assert.equal(S.inCurrency(1000, "IDZ"), 1000);
  assert.ok(S.inCurrency(1000, "GBP") < S.inCurrency(1000, "USD"));
  // Units in the Figma's order, one word for one.
  assert.deepEqual([...S.TIME_UNITS], ["year", "month", "week", "day", "hour", "minute"]);
  assert.equal(S.spanWords({ n: 1, unit: "week" }), "1 Week");
});
