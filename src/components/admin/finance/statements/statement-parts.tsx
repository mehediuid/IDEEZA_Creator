"use client";

// The three Finance statements' shared parts (Figma Super Admin V2 › Trial Balance, Profit & Loss,
// Balance Sheet): the header row as the Journal's (title, the line naming the period, then the All
// Dates pill, Display ▾, the page's own filter and the Download icon), the Display menu ("Select how you
// want to display columns", one choice, Clear, a "1" on the chip while on), Download (PDF · CSV · XLSX
// of exactly what is shown), the wide table's scroll box (its first column stays put), the line in the
// table's place when there is nothing to show (the controls stay, so the period can be changed back),
// and the loading rows.

import * as React from "react";
import { ArrowDown01Icon, Download04Icon, Note01Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Badge, Button, Menu, PageHeader, Skeleton, StateCard, type MenuItem } from "@/components/ideeza";
import { TRIGGER, TRIGGER_IDLE, TRIGGER_ON } from "@/components/blog/list/popover";
import { usePostToast } from "@/components/innovations/toast";
import { downloadBlob } from "@/lib/data/export-browser";
import { rangeOf, type Period } from "@/lib/admin/dashboard-data";
import { FINANCE_PERIODS, FINANCE_RANGE_LABEL } from "@/lib/admin/finance-data";
import { DATE_DISPLAYS, DISPLAY_WORD, GROUPED_WORD, dayWords, type SummaryBy } from "@/lib/admin/journal";
import type { StatementBy, StatementColumns } from "@/lib/admin/ledger";
import { statementFileOf, type FileKind, type StatementData } from "@/lib/admin/statement-export";
import type { DayKey, DayRange } from "@/lib/blog/date-range";
import { cn } from "@/lib/utils";
import { PeriodPill } from "../../dashboard/period";

export const TAP = "max-md:min-h-[var(--touch-min)] [@media(pointer:coarse)]:min-h-[var(--touch-min)]";

// ── The period's words ───────────────────────────────────────────────────────

/** The day an as-of statement stands on: the period's last day, or today while the period runs on. */
export const asOfDayOf = (range: DayRange, today: DayKey): DayKey => (range.to < today ? range.to : today);
export const asOfWords = (day: DayKey) => `As of ${dayWords(day)}`;
/** The same inside a sentence: "as of 18 Dec 2026". */
export const asOfIn = (day: DayKey) => `as of ${dayWords(day)}`;
/** "01 Jan 2026 – 31 Dec 2026", one day alone. */
export const daysWords = (r: DayRange) => (r.from === r.to ? dayWords(r.from) : `${dayWords(r.from)} – ${dayWords(r.to)}`);

const UNIT_WORDS: Record<(typeof DATE_DISPLAYS)[number], [one: string, many: string]> = {
  days: ["day", "days"],
  weeks: ["week", "weeks"],
  months: ["month", "months"],
  quarters: ["quarter", "quarters"],
  year: ["year", "years"],
};

/** What follows the period on the line: "Grouped by month", "the last 24 months shown" once cut. */
export function groupedWords(cols: Pick<StatementColumns, "by" | "columns" | "cut">): string[] {
  if (cols.by === "none") return [];
  const out = [`Grouped by ${GROUPED_WORD[cols.by as SummaryBy]}`];
  if (cols.cut > 0 && cols.by !== "payee" && cols.by !== "employee") {
    const [one, many] = UNIT_WORDS[cols.by];
    out.push(`the last ${cols.columns.length} ${cols.columns.length === 1 ? one : many} shown`);
  }
  return out;
}

/** The period's days (custom ones as picked). */
export const periodRangeOf = (p: Period, today: DayKey) => rangeOf(p, today);

// ── The header row ───────────────────────────────────────────────────────────

export function StatementHeader({
  title,
  line,
  period,
  onPeriod,
  today,
  display,
  filters,
  download,
}: {
  title: string;
  line: string;
  period: Period;
  onPeriod: (p: Period) => void;
  today: DayKey;
  display: { value: StatementBy; options: readonly StatementBy[]; onChange: (by: StatementBy) => void };
  /** The page's own filter (Balance Sector, Transaction Type …). */
  filters: React.ReactNode;
  download: { disabled: boolean; onPick: (ext: FileKind) => void; label: string };
}) {
  // The controls sit right of the title where they fit and wrap under it where they don't (the DS
  // PageHeader's own actions slot never shrinks, so on a phone or a tablet it ran past the page).
  return (
    <div className="mb-12 flex flex-wrap items-center justify-between gap-x-8 gap-y-6">
      <PageHeader className="mb-0 min-w-0 flex-1 basis-[20rem]" title={title} description={line} meta={<Badge tone="neutral">Sample figures</Badge>} />
      <div className="flex min-w-0 flex-wrap items-center gap-4">
        <PeriodPill value={period} onChange={onPeriod} today={today} label={title} choices={FINANCE_PERIODS} rangeLabel={FINANCE_RANGE_LABEL} named tall />
        <DisplayMenu {...display} />
        {filters}
        <DownloadMenu {...download} />
      </div>
    </div>
  );
}

/** Display ▾: the Figma's "Select how you want to display columns", one choice at a time, Clear. Dates sit
 *  under "Transaction date" when the list has other choices (Payer/Payee, Employee). */
export function DisplayMenu({ value, options, onChange }: { value: StatementBy; options: readonly StatementBy[]; onChange: (by: StatementBy) => void }) {
  const dated = new Set<string>(DATE_DISPLAYS);
  const others = options.some((o) => !dated.has(o));
  const firstDate = options.find((o) => dated.has(o));
  const items: MenuItem[] = options.map((o) => {
    const isDate = dated.has(o);
    const word = DISPLAY_WORD[o as SummaryBy];
    return {
      id: o,
      label: isDate && others ? `Transaction date: ${word}` : word,
      hint: o === "employee" ? "Who made the entry" : undefined,
      selected: value === o,
      divider: others && o === firstDate,
      onSelect: () => onChange(o),
    };
  });
  if (value !== "none") items.push({ id: "clear", label: "Clear", divider: true, onSelect: () => onChange("none") });
  const on = value !== "none";
  return (
    <Menu
      label="Select how you want to display columns"
      align="end"
      items={items}
      trigger={(props, { open }) => (
        <button {...props} type="button" aria-label={on ? `Display: ${DISPLAY_WORD[value as SummaryBy]}` : "Display"} className={cn(TRIGGER, on ? TRIGGER_ON : TRIGGER_IDLE, "relative")}>
          <span className="truncate">{on ? DISPLAY_WORD[value as SummaryBy] : "Display"}</span>
          <span className={cn("inline-flex transition-transform duration-fast motion-reduce:transition-none", open && "rotate-180")}>
            <Icon icon={ArrowDown01Icon} size={18} />
          </span>
          {on && (
            <Badge tone="neutral" className="absolute -right-3 -top-3">
              <span aria-hidden>1</span>
            </Badge>
          )}
        </button>
      )}
    />
  );
}

const FILE_HINT: Record<FileKind, string> = { pdf: "To read or print", csv: "Plain text, for any spreadsheet", xlsx: "An Excel workbook" };

export function DownloadMenu({ disabled, onPick, label }: { disabled: boolean; onPick: (ext: FileKind) => void; label: string }) {
  return (
    <Menu
      label={label}
      align="end"
      items={(["pdf", "csv", "xlsx"] as const).map((ext) => ({
        id: ext,
        label: ext.toUpperCase(),
        hint: disabled ? "Nothing to download for these dates" : FILE_HINT[ext],
        disabled,
        onSelect: () => onPick(ext),
      }))}
      trigger={(props) => (
        <button {...props} type="button" aria-label={label} className={cn(TRIGGER, TRIGGER_IDLE, "px-5")}>
          <Icon icon={Download04Icon} size={20} className="text-[color:var(--color-icon-default)]" />
        </button>
      )}
    />
  );
}

/** Download what is shown, said in a toast. */
export function useStatementDownload(today: DayKey | null) {
  const toast = usePostToast();
  return React.useCallback(
    (s: StatementData | null, ext: FileKind, title: string) => {
      if (!s || !today) return;
      const f = statementFileOf(s, ext, today, title);
      downloadBlob(new Blob([f.body as BlobPart], { type: f.mime }), f.name);
      toast(`${f.name} is downloading.`);
    },
    [today, toast],
  );
}

// ── The table's frame ────────────────────────────────────────────────────────

/** The first column stays put while the rest scroll sideways; narrower on a phone. */
export const STICKY = "sticky left-0 min-w-[112px] max-w-[120px] text-left max-md:break-words md:min-w-[240px] md:max-w-[360px]";
export const HEAD = "whitespace-nowrap px-3 py-4 md:px-6 text-sm font-semibold leading-sm text-text-secondary";
export const CELL = "whitespace-nowrap px-3 py-4 md:px-6 text-right tabular-nums";
/** The hairline before a column (the Figma's dividers between columns). */
export const SPLIT = "border-0 border-l border-solid border-border-subtle";

/** A statement's frame: one bordered box that scrolls sideways inside itself, never the page. */
export function ScrollBox({ label, children, className }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <div
      role="region"
      aria-label={label}
      tabIndex={0}
      className={cn("ds-scroll relative overflow-x-auto rounded-xl border border-solid border-border outline-none focus-visible:ring-2 focus-visible:ring-border-focus", className)}
    >
      {children}
    </div>
  );
}

/** An amount as a statement writes it ("$1,234.56", "($1,234.56)", "+$5,000.00"), or a quiet dash. */
export function Money({ words, bold, className }: { words: string; bold?: boolean; className?: string }) {
  if (words === "-")
    return (
      <>
        <span aria-hidden className="text-text-tertiary">
          -
        </span>
        <span className="sr-only">None</span>
      </>
    );
  return <span className={cn("tabular-nums", bold && "font-semibold", className)}>{words}</span>;
}

/** A quiet line under a statement. */
export function Note({ children, tone = "quiet" }: { children: React.ReactNode; tone?: "quiet" | "error" }) {
  return <p className={cn("m-0 text-sm leading-sm", tone === "error" ? "text-text-error" : "text-text-tertiary")}>{children}</p>;
}

/** Nothing to show for these dates or filters: a line in the table's place; the controls above stay. */
export function NothingHere({ title, body, action }: { title: string; body?: string; action?: { label: string; onClick: () => void } }) {
  return (
    <div className="flex flex-col items-center py-16">
      <StateCard
        tone="empty"
        icon={<Icon icon={Note01Icon} size={32} />}
        title={title}
        body={body}
        action={
          action && (
            <Button type="button" hierarchy="secondary" size="md" className={TAP} onClick={action.onClick}>
              {action.label}
            </Button>
          )
        }
      />
    </div>
  );
}

export function StatementLoading({ title }: { title: string }) {
  return (
    <>
      <PageHeader title={title} meta={<Badge tone="neutral">Sample figures</Badge>} />
      <div aria-busy="true" aria-label={`Loading the ${title}`} className="flex flex-col gap-5 rounded-xl border border-solid border-border px-8 py-8">
        {Array.from({ length: 12 }, (_, i) => (
          <Skeleton key={i} className="h-[20px] w-full rounded-md" />
        ))}
      </div>
    </>
  );
}
