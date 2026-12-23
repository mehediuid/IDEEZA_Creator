// The money IDEEZA raised, as its books record it day by day: what investors paid for their shares
// (Investor › Analytics' Total Raised, the Dashboard's Fund Receive) and what buyers paid for $IDZ and
// campaign NFTs (Tokens › Analytics' Fund Raising: the ICO, the IEO, private sales and presell campaigns).
//
// Nothing here is a number of its own: it reads the records those pages show, with the admin's changes, so
// the Balance Sheet's Share capital and Token sale proceeds are those pages' totals. It is money put in, not
// income: Profit & Loss leaves it out.
//
// Relative imports only (node:test loads this).

import { addDays, type DayKey } from "../blog/date-range";
import { SHARE_CAPITAL, TOKEN_PROCEEDS } from "./accounts";
import { LAUNCH } from "./dashboard-data";
import { moneyIn, type BookedEntry } from "./finance-data";
import { buysOf, icoCampaignsOf, icoStoreOf, type IcoStore } from "./ico";
import { raisedOn, SAMPLE_BOOK, type InvestorBook } from "./investors-data";
import { claimsAt, SAMPLE_CAMPAIGNS, type Campaign } from "./presell";
import { sampleSalesOf, usdPaidOf, type PrivateSale } from "./private-sale";
import { bdDayOf, ieoOn, momentOn, USD_RATES } from "./tokens";

/** Each day's entries, for the days money came in. */
export type Funding = ReadonlyMap<DayKey, readonly BookedEntry[]>;

/** The records the money is read from; anything left out is the samples', as of the end of today. */
export type FundingRecords = { investors: InvestorBook; ico: IcoStore; sales: readonly PrivateSale[]; campaigns: readonly Campaign[]; now: number };

const EMPTY_ICO = icoStoreOf(null);
type TokenKind = "ico" | "ieo" | "private" | "campaign";
const TOKEN_WORD: Record<TokenKind, string> = { ico: "ICO", ieo: "IEO", private: "Private sale", campaign: "Campaign NFTs" };

/** What token buyers paid each day, in dollars, by the way they bought. */
function tokenMoneyOf(r: FundingRecords, today: DayKey): Map<DayKey, Record<TokenKind, number>> {
  const out = new Map<DayKey, Record<TokenKind, number>>();
  const add = (day: DayKey, kind: TokenKind, usd: number) => {
    if (!(usd > 0) || day < LAUNCH || day > today) return;
    const x = out.get(day) ?? { ico: 0, ieo: 0, private: 0, campaign: 0 };
    x[kind] += usd;
    out.set(day, x);
  };
  for (const c of icoCampaignsOf(r.ico)) for (const b of buysOf(c, r.now)) add(bdDayOf(b.at), "ico", b.usd);
  for (let d = LAUNCH; d <= today; d = addDays(d, 1)) add(d, "ieo", ieoOn(d).usd);
  for (const x of r.sales) add(bdDayOf(x.createdAt), "private", usdPaidOf(x));
  for (const c of r.campaigns) {
    const each = Number(c.price) * (USD_RATES[c.token] ?? 0);
    for (const p of claimsAt(c, r.now)) add(bdDayOf(p.at), "campaign", each);
  }
  return out;
}

let last: { today: DayKey; key: string; funding: Funding } | null = null;
let samples: { today: DayKey; funding: Funding } | null = null;

/** What investors and token buyers paid, booked on the day it came in. The same money gives the same map, so
 *  the books aren't added up again every minute. */
export function fundingOf(today: DayKey, records?: FundingRecords): Funding {
  if (!records && samples?.today === today) return samples.funding;
  const r = records ?? { investors: SAMPLE_BOOK, ico: EMPTY_ICO, sales: sampleSalesOf(today), campaigns: SAMPLE_CAMPAIGNS, now: momentOn(today, 23, 59) + 59_999 };
  const tokens = tokenMoneyOf(r, today);
  const out = new Map<DayKey, BookedEntry[]>();
  let key = "";
  for (let d = LAUNCH; d <= today; d = addDays(d, 1)) {
    const entries: BookedEntry[] = [];
    const raised = raisedOn(d, today, r.investors);
    if (raised > 0) entries.push(moneyIn("Receive", "Investors", [[SHARE_CAPITAL, "Shares bought by investors", raised]], "Paid by bank transfer"));
    const t = tokens.get(d);
    const lines = t ? (Object.keys(TOKEN_WORD) as TokenKind[]).filter((k) => Math.round(t[k] * 100) > 0).map((k) => [TOKEN_PROCEEDS, TOKEN_WORD[k], t[k]] as [string, string, number]) : [];
    if (lines.length) entries.push(moneyIn("Receive", "Token buyers", lines, "Paid for tokens"));
    if (entries.length) {
      out.set(d, entries);
      key += `${d}:${entries.map((e) => e.lines.map((l) => `${l.description}${l.debit + l.credit}`).join()).join()};`;
    }
  }
  if (!records) samples = { today, funding: out };
  else if (last?.today === today && last.key === key) return last.funding;
  else last = { today, key, funding: out };
  return out;
}
