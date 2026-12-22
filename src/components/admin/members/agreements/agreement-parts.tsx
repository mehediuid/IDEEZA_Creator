"use client";

// Agreement Management's shared parts (Figma "Onboarding Requirements (Agreement Management) — V1",
// 16743:28407), from the panel's own pieces:
// - the data every page reads (useAgreementsData): the requirements with who holds them, the staff and new
//   members (Members' records), Payroll's world for a signer's salary, today and the minute now;
// - the badges: a requirement's status (Published success, Draft warning, Archived neutral — the Figma drew
//   Archived in Draft's yellow), a version's state (Draft warning, Current success, Scheduled brand,
//   Superseded neutral) and a member's paper (Signed success, Pending warning, Rejected error);
// - ContentReader: an agreement's text with the marks the editor writes (bold, italic, underline, H1, H2,
//   • and 1. lists, links, {{variables}} in brand ink — or a member's own values in View copy), or a
//   document's upload rules; sections numbered "1. PURPOSE" as the Figma's text;
// - CountryPicker: the Figma's country panel (Search country, Global (all countries) with its line, the
//   seven countries, Clear · Apply on the list, "n countries selected" · Apply in the drawer);
// - useAgreementActions: Duplicate, Archive, Unarchive and Delete (the Figma's two delete modals: "This
//   requirement can't be deleted" with Archive instead, or "Delete “…”?") with toasts and Undo.
// Shared decisions: days in the panel's day form ("12-Jan-2026"); every change says itself with Undo;
// an action that can't act is greyed with why. Departures (one line each in the pages' headers).

import * as React from "react";
import { createPortal } from "react-dom";
import { ArrowDown01Icon, ArrowRight01Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Badge, Button, ConfirmDialog, Divider, Link, SearchInput, Skeleton, TextInput, Tooltip, type BadgeTone, type MenuItem } from "@/components/ideeza";
import { CheckRow } from "@/components/messages/choice";
import { Field } from "@/components/projects/details/contributors/parts";
import { PANEL, useAnchoredPanel } from "@/components/blog/list/popover";
import { usePostToast } from "@/components/innovations/toast";
import { adminHref } from "@/components/admin/nav";
import type { DayKey } from "@/lib/blog/date-range";
import { dayWords } from "@/lib/admin/payroll-actions";
import { employeeIn, monthKeyOf, payOf, type World } from "@/lib/admin/payroll";
import { worldOf } from "@/lib/admin/payroll-actions";
import { PAYOUT_WORD, nameOf, type Candidate } from "@/lib/admin/staff-members";
import type { StaffWorld } from "@/lib/admin/staff";
import {
  COMPANY_LEGAL_NAME,
  GLOBAL_LABEL,
  GLOBAL_LINE,
  GLOBAL_WORD,
  HOLD_WORD,
  RULE_COUNTRIES,
  STATUS_WORD,
  VERSION_STATE_WORD,
  canDelete,
  draftOf,
  duplicateOf,
  latestOf,
  nextRequirementId,
  statusOf,
  withArchived,
  withEdit,
  withRequirement,
  withUnarchived,
  withoutRequirement,
  type AgreementsStore,
  type Content,
  type HoldState,
  type Person,
  type Requirement,
  type RequirementStatus,
  type Usage,
  type VersionState,
} from "@/lib/admin/agreements";
import { cn } from "@/lib/utils";
import { useCandidates, usePayroll, useNow, useStaff, useToday } from "../use-members";
import { useAgreementsStore, useRequirements, type RequirementRow } from "../use-agreements";

export const AGREEMENTS_HREF = adminHref("members/agreements");
export const requirementHref = (id: string, query = "") => `${AGREEMENTS_HREF}/${encodeURIComponent(id)}${query ? `?${query}` : ""}`;
export const profileHref = (id: string) => `${adminHref("members/members")}/${encodeURIComponent(id)}`;
export const verificationHref = (id: string) => `${profileHref(id)}/verification`;
export const TAP = "max-md:min-h-[var(--touch-min)] [@media(pointer:coarse)]:min-h-[var(--touch-min)]";
export const HELD = "aria-disabled:cursor-not-allowed aria-disabled:opacity-[var(--opacity-disabled)]";
export const STORAGE_FULL = "This browser's storage is full, so the change wasn't kept.";
/** The Super Admin, when a version's author is the panel's own account. */
export const SUPER_ADMIN = "super-admin";

// ── Data ─────────────────────────────────────────────────────────────────────

export type AgreementsData = {
  today: DayKey;
  now: number;
  rows: RequirementRow[];
  list: Requirement[];
  store: AgreementsStore;
  staff: StaffWorld;
  candidates: Candidate[];
  world: World | null;
};

/** Everything the Agreement Management pages read, or null while the browser is being read. */
export function useAgreementsData(): AgreementsData | null {
  const today = useToday();
  const now = useNow();
  const req = useRequirements(today, now);
  const staff = useStaff(today);
  const cands = useCandidates(today, now);
  const payroll = usePayroll();
  const world = React.useMemo(() => (payroll.store ? worldOf(payroll.store) : null), [payroll.store]);
  return React.useMemo(() => {
    if (!today || now === null || !req || !staff || !cands) return null;
    return { today, now, rows: req.rows, list: req.list, store: req.store!, staff, candidates: cands.list, world };
  }, [today, now, req, staff, cands, world]);
}

/** "Super Admin", or the Admin's name on Payroll. */
export function authorOf(by: string, staff: StaffWorld): string {
  if (by === SUPER_ADMIN) return "Super Admin";
  return staff.byId.get(by)?.name ?? by;
}

/** The title-row / menu words for Edit: "Continue editing v4" while a draft exists, else "Edit — creates v4". */
export function editLabelOf(r: Requirement): string {
  const draft = draftOf(r);
  return draft ? `Continue editing v${draft.n}` : `Edit — creates v${latestOf(r).n + 1}`;
}

// ── Badges ───────────────────────────────────────────────────────────────────

const STATUS_TONE: Record<RequirementStatus, BadgeTone> = { published: "success", draft: "warning", archived: "neutral" };
export function RequirementStatusBadge({ status, children }: { status: RequirementStatus; children?: React.ReactNode }) {
  return <Badge tone={STATUS_TONE[status]}>{children ?? STATUS_WORD[status]}</Badge>;
}

const VERSION_TONE: Record<VersionState, BadgeTone> = { draft: "warning", current: "success", scheduled: "brand", superseded: "neutral" };
export function VersionStateBadge({ state }: { state: VersionState }) {
  return <Badge tone={VERSION_TONE[state]}>{VERSION_STATE_WORD[state]}</Badge>;
}

const HOLD_TONE: Record<HoldState, BadgeTone> = { signed: "success", pending: "warning", rejected: "error" };
export function HoldBadge({ state }: { state: HoldState }) {
  return <Badge tone={HOLD_TONE[state]}>{HOLD_WORD[state]}</Badge>;
}

// ── A member's own values for the {{variables}} ──────────────────────────────

export type VariableValues = Record<string, string>;
const money = (n: number) => Math.round(n).toLocaleString("en-US");

/** A signer's values (View copy) — "—" where IDEEZA holds none: staff never had a trial, and their pay method
 *  isn't on Payroll; a new member's salary only once Salary Details was filled. */
export function valuesOfPerson(p: Person, signedOn: DayKey | null, data: AgreementsData): VariableValues {
  const base: VariableValues = { "employee.full_name": p.name, "employee.country": p.country, "company.legal_name": COMPANY_LEGAL_NAME };
  if (p.kind === "staff") {
    const m = data.staff.byId.get(p.id);
    const e = data.world ? employeeIn(data.world, p.id) : null;
    const pay = e && data.world ? payOf(e, monthKeyOf(signedOn ?? p.since), data.world) : null;
    return {
      ...base,
      "employee.email": m?.email ?? "",
      "employee.designation": pay?.role ?? m?.designation ?? "",
      ...(pay ? { "salary.amount": money(pay.ctc / 12), "salary.currency": "USD" } : {}),
    };
  }
  const c = data.candidates.find((x) => x.id === p.id);
  if (!c) return base;
  return candidateValuesOf(c, base);
}

function candidateValuesOf(c: Candidate, base: VariableValues): VariableValues {
  return {
    ...base,
    "employee.full_name": nameOf(c),
    "employee.email": c.email,
    "employee.designation": c.designation,
    "employee.country": c.country,
    ...(c.papers.trial ? { "trial.start_date": dayWords(c.papers.trial.from), "trial.end_date": dayWords(c.papers.trial.to) } : {}),
    ...(c.salary ? { "salary.amount": money(c.salary.ctc / 12), "salary.currency": "USD" } : {}),
    "payment.method": PAYOUT_WORD[c.payout.method],
  };
}

/** The Insert variable menu's sample values: the newest new member on Members ("—" where they have none). */
export function sampleValuesOf(data: AgreementsData): VariableValues {
  const newest = [...data.candidates].sort((a, b) => b.invitedAt - a.invitedAt)[0];
  const base: VariableValues = { "company.legal_name": COMPANY_LEGAL_NAME };
  return newest ? candidateValuesOf(newest, base) : base;
}

// ── Reading a version ────────────────────────────────────────────────────────

const INLINE = /(\*\*[^*\n]+\*\*|__[^_\n]+__|\*[^*\n]+\*|\[[^\]\n]+\]\([^)\s]+\)|\{\{\s*[a-z_.]+\s*\}\})/g;

/** One line's words with its marks drawn. `values` fills the variables (View copy); without them a variable
 *  is drawn in brand ink, as the Figma's reader. */
export function InlineText({ text, values }: { text: string; values?: VariableValues }) {
  const out: React.ReactNode[] = [];
  let at = 0;
  let k = 0;
  for (const m of text.matchAll(INLINE)) {
    const i = m.index ?? 0;
    if (i > at) out.push(text.slice(at, i));
    const t = m[0];
    if (t.startsWith("{{")) {
      const key = t.slice(2, -2).trim();
      out.push(
        values ? (
          <span key={k++} className="font-medium text-text-primary">
            {values[key] || "—"}
          </span>
        ) : (
          <span key={k++} className="font-medium text-text-brand">
            {t}
          </span>
        ),
      );
    } else if (t.startsWith("**"))
      out.push(
        <strong key={k++} className="font-semibold text-text-primary">
          {t.slice(2, -2)}
        </strong>,
      );
    else if (t.startsWith("__")) out.push(<u key={k++}>{t.slice(2, -2)}</u>);
    else if (t.startsWith("*")) out.push(<em key={k++}>{t.slice(1, -1)}</em>);
    else {
      const [, words, url] = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(t) ?? [];
      out.push(
        /^https?:\/\//i.test(url ?? "") ? (
          <Link key={k++} href={url} target="_blank" rel="noopener noreferrer" size={null} className="underline">
            {words}
          </Link>
        ) : (
          <span key={k++}>{words}</span>
        ),
      );
    }
    at = i + t.length;
  }
  if (at < text.length) out.push(text.slice(at));
  return <>{out}</>;
}

/** A section's body: paragraphs, H1 / H2 lines, • and 1. lists. */
export function SectionBody({ body, values }: { body: string; values?: VariableValues }) {
  const paras = body.split(/\n\s*\n/).filter((p) => p.trim());
  return (
    <>
      {paras.map((para, pi) => {
        const lines = para.split("\n");
        const blocks: React.ReactNode[] = [];
        let list: { ordered: boolean; items: string[] } | null = null;
        const flush = () => {
          if (!list) return;
          const L = list.ordered ? "ol" : "ul";
          blocks.push(
            <L key={`l${blocks.length}`} className={cn("m-0 flex flex-col gap-1 pl-8", list.ordered ? "list-decimal" : "list-disc")}>
              {list.items.map((it, ii) => (
                <li key={ii}>
                  <InlineText text={it} values={values} />
                </li>
              ))}
            </L>,
          );
          list = null;
        };
        lines.forEach((line, li) => {
          const bullet = /^-\s+(.*)$/.exec(line);
          const num = /^\d+\.\s+(.*)$/.exec(line);
          if (bullet || num) {
            const ordered = !!num;
            if (list && list.ordered !== ordered) flush();
            list = list ?? { ordered, items: [] };
            list.items.push((bullet ?? num)![1]);
            return;
          }
          flush();
          if (line.startsWith("## "))
            blocks.push(
              <p key={li} className="m-0 font-semibold text-text-primary">
                <InlineText text={line.slice(3)} values={values} />
              </p>,
            );
          else if (line.startsWith("# "))
            blocks.push(
              <p key={li} className="m-0 text-lg font-semibold leading-lg text-text-primary">
                <InlineText text={line.slice(2)} values={values} />
              </p>,
            );
          else
            blocks.push(
              <p key={li} className="m-0 whitespace-pre-wrap">
                <InlineText text={line} values={values} />
              </p>,
            );
        });
        flush();
        return (
          <div key={pi} className="flex flex-col gap-1">
            {blocks}
          </div>
        );
      })}
    </>
  );
}

/** A version's whole text, or a document's upload rules. `size` sm is the Overview card's smaller reader. */
export function ContentReader({ content, values, size = "md" }: { content: Content; values?: VariableValues; size?: "sm" | "md" }) {
  const text = size === "sm" ? "text-sm leading-sm" : "text-md leading-md";
  if (content.kind === "document") return <UploadRules content={content} className={text} />;
  return (
    <article className={cn("flex flex-col gap-6 text-text-secondary", text)}>
      <p className="m-0 font-semibold text-text-primary">{content.title}</p>
      {content.sections.map((s, i) => (
        <section key={s.id} aria-label={s.title} className="flex flex-col gap-2">
          <p className="m-0 flex flex-wrap items-center gap-3 font-medium text-text-primary">
            {`${i + 1}. ${s.title.toUpperCase()}`}
            {s.signature && <Badge tone="brand">Signature block</Badge>}
          </p>
          {s.body.trim() ? <SectionBody body={s.body} values={values} /> : <p className="m-0 text-text-tertiary">No text yet.</p>}
        </section>
      ))}
    </article>
  );
}

/** A document requirement's upload rules, as frame 19 lists them. */
export function UploadRules({ content, className }: { content: Extract<Content, { kind: "document" }>; className?: string }) {
  const rows: [string, string][] = [
    ["Accepted file formats", content.formats.join(", ") || "—"],
    ["Maximum file size", content.maxSize],
    ["Files required", content.files],
    ["Must stay valid for at least", content.validity],
    ["Review SLA", content.sla],
  ];
  const lines = content.lines.filter((l) => l.trim());
  return (
    <div className={cn("flex flex-col gap-6 text-text-secondary", className)}>
      <dl className="m-0 flex flex-col gap-3">
        {rows.map(([k, v]) => (
          <div key={k} className="flex flex-wrap items-baseline justify-between gap-x-8 gap-y-1">
            <dt>{k}</dt>
            <dd className="m-0 font-medium text-text-primary">{v}</dd>
          </div>
        ))}
      </dl>
      <div className="flex flex-col gap-2">
        <p className="m-0 font-semibold text-text-primary">Requirements shown to the member</p>
        {lines.length ? (
          <ul className="m-0 flex list-disc flex-col gap-2 pl-8">
            {lines.map((l, i) => (
              <li key={i}>{l}</li>
            ))}
          </ul>
        ) : (
          <p className="m-0 text-text-tertiary">No lines yet.</p>
        )}
      </div>
    </div>
  );
}

// ── The country panel ────────────────────────────────────────────────────────

/** The Figma's country panel. `mode` "filter" is the list's chip (Global and countries together, Clear ·
 *  Apply); "field" is the drawer's Country (Global OR countries — Global stands for every country, so ticking
 *  it clears the countries and a country clears Global; "n countries selected" · Apply). `value` holds
 *  GLOBAL_WORD for Global. The chip is a DS secondary Button at the filter chips' 40 px (outline-brand while
 *  it narrows the list); the field is a read-only DS Text Input at the form fields' 40 px; the rows are the
 *  panel's CheckRows on the DS Menu's surface. */
export function CountryPicker({
  mode,
  value,
  onApply,
  label = "Country",
  error,
}: {
  mode: "filter" | "field";
  value: readonly string[];
  onApply: (v: string[]) => void;
  label?: string;
  error?: string | null;
}) {
  const uid = React.useId();
  const [open, setOpen] = React.useState(false);
  const [picked, setPicked] = React.useState<string[]>([...value]);
  const [q, setQ] = React.useState("");
  const triggerRef = React.useRef<HTMLElement | null>(null);
  const panelRef = React.useRef<HTMLDivElement>(null);
  const searchRef = React.useRef<HTMLInputElement>(null);

  const close = React.useCallback((restore: boolean) => {
    setOpen(false);
    if (restore) triggerRef.current?.focus({ preventScroll: true });
  }, []);
  // The field's panel is the field's own width (frame 10); set before the panel is placed, which reads it.
  React.useLayoutEffect(() => {
    const field = mode === "field" ? triggerRef.current?.parentElement : null;
    if (open && field && panelRef.current) panelRef.current.style.width = `${field.getBoundingClientRect().width}px`;
  }, [open, mode]);
  useAnchoredPanel({ open, triggerRef, panelRef, align: mode === "filter" ? "end" : "start", onDismiss: close, remeasure: q });
  React.useLayoutEffect(() => {
    if (open) searchRef.current?.focus({ preventScroll: true });
  }, [open]);

  const openPanel = () => {
    setPicked([...value]);
    setQ("");
    setOpen(true);
  };
  const flip = () => (open ? close(false) : openPanel());
  const toggle = (c: string) =>
    setPicked((p) => {
      const on = p.includes(c);
      if (mode === "field") {
        if (c === GLOBAL_WORD) return on ? [] : [GLOBAL_WORD];
        const rest = p.filter((x) => x !== GLOBAL_WORD);
        return on ? rest.filter((x) => x !== c) : RULE_COUNTRIES.filter((x) => x === c || rest.includes(x));
      }
      return on ? p.filter((x) => x !== c) : [GLOBAL_WORD, ...RULE_COUNTRIES].filter((x) => x === c || p.includes(x));
    });
  const apply = (v: string[]) => {
    onApply(v);
    close(true);
  };
  const shown = RULE_COUNTRIES.filter((c) => c.toLowerCase().includes(q.trim().toLowerCase()));
  const globalShown = !q.trim() || GLOBAL_LABEL.toLowerCase().includes(q.trim().toLowerCase());
  const countries = picked.filter((x) => x !== GLOBAL_WORD).length;
  const popup = { "aria-haspopup": "dialog" as const, "aria-expanded": open, "aria-controls": open ? `${uid}-panel` : undefined };

  const trigger =
    mode === "filter" ? (
      <Button
        ref={(el) => {
          triggerRef.current = el;
        }}
        type="button"
        hierarchy={value.length ? "outline-brand" : "secondary"}
        size="lg"
        className={cn("rounded-lg font-medium", TAP)}
        {...popup}
        aria-label={value.length ? `${label}: ${value.join(", ")}` : label}
        onClick={flip}
        iconTrailing={<Icon icon={ArrowDown01Icon} size={16} />}
      >
        {value.length ? `${label} · ${value.length}` : label}
      </Button>
    ) : (
      <Field label={label} htmlFor={`${uid}-field`} error={error} errorId={`${uid}-err`}>
        <TextInput
          ref={(el) => {
            triggerRef.current = el;
          }}
          id={`${uid}-field`}
          size="lg"
          readOnly
          {...popup}
          aria-describedby={error ? `${uid}-err` : undefined}
          invalid={!!error}
          value={value.length ? (value.includes(GLOBAL_WORD) ? GLOBAL_LABEL : value.join(", ")) : ""}
          placeholder="Select countries or Global"
          onClick={flip}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " " || e.key === "ArrowDown") {
              e.preventDefault();
              if (!open) openPanel();
            }
          }}
          className="cursor-pointer"
          suffix={<Icon icon={ArrowDown01Icon} size={16} />}
        />
      </Field>
    );

  return (
    <>
      {trigger}
      {open
        ? createPortal(
            <div
              ref={panelRef}
              id={`${uid}-panel`}
              role="dialog"
              aria-label={label}
              onKeyDown={(e) => {
                if (e.key === "Escape") {
                  e.preventDefault();
                  close(true);
                }
              }}
              className={cn(PANEL, "flex max-w-[calc(100vw-16px)] flex-col overflow-hidden p-0", mode === "filter" && "w-[320px]")}
            >
              <div className="p-4">
                <SearchInput ref={searchRef} value={q} onValueChange={setQ} onClear={() => setQ("")} placeholder="Search country" aria-label="Search country" />
              </div>
              <div role="group" aria-label="Countries" className="flex min-h-0 flex-1 flex-col overflow-y-auto px-2 pb-2">
                {globalShown && (
                  <>
                    <CheckRow checked={picked.includes(GLOBAL_WORD)} onChange={() => toggle(GLOBAL_WORD)} label={GLOBAL_LABEL} />
                    {/* Under the label: CheckRow's own inset (px-3), box (24) and gap (4). */}
                    <p className="m-0 -mt-3 flex gap-4 px-3 pb-3 text-sm leading-sm text-text-tertiary">
                      <span aria-hidden className="w-[24px] shrink-0" />
                      {GLOBAL_LINE}
                    </p>
                    <Divider />
                  </>
                )}
                {shown.map((c) => (
                  <CheckRow key={c} checked={picked.includes(c)} onChange={() => toggle(c)} label={c} />
                ))}
                {!shown.length && !globalShown && <p className="m-0 px-6 py-4 text-md leading-md text-text-secondary">{`No country matches “${q.trim()}”.`}</p>}
              </div>
              <div className="flex items-center justify-between gap-4 border-t border-solid border-border-subtle bg-bg-subtle px-6 py-4">
                {mode === "filter" ? (
                  <Button type="button" hierarchy="ghost" size="sm" className={TAP} onClick={() => apply([])}>
                    Clear
                  </Button>
                ) : (
                  <span className="text-md leading-md text-text-secondary" aria-live="polite">
                    {picked.includes(GLOBAL_WORD) ? GLOBAL_LABEL : `${countries} ${countries === 1 ? "country" : "countries"} selected`}
                  </span>
                )}
                <Button type="button" hierarchy="primary" size="sm" className={TAP} onClick={() => apply(picked)}>
                  Apply
                </Button>
              </div>
            </div>,
            document.body,
          )
        : null}
    </>
  );
}

/** A DS Tooltip over its one child, on hover and keyboard focus: the reason a held button waits. */
export function Tip({ label, children, className }: { label: string | null; children: React.ReactNode; className?: string }) {
  if (!label) return <>{children}</>;
  return (
    <span className={cn("group/tip relative inline-flex", className)}>
      {children}
      <span
        aria-hidden
        className="pointer-events-none absolute bottom-full right-0 z-popover mb-1 hidden [@media(hover:hover)]:group-hover/tip:flex group-has-[:focus-visible]/tip:flex"
      >
        <Tooltip label={label} wrap />
      </span>
    </span>
  );
}

// ── Duplicate, archive, unarchive, delete ────────────────────────────────────

type Ask = { kind: "delete"; row: RequirementRow } | { kind: "blocked"; row: RequirementRow } | null;

/** The list's and the details page's actions on a requirement, with the two delete modals. `onDeleted` lets the
 *  details page go back to the list. */
export function useAgreementActions(data: AgreementsData | null, opts: { onDeleted?: () => void } = {}) {
  const api = useAgreementsStore();
  const toast = usePostToast();
  const [ask, setAsk] = React.useState<Ask>(null);

  const change = React.useCallback(
    (fn: (s: AgreementsStore) => AgreementsStore, words: string) => {
      const before = api.store;
      if (!before) return false;
      if (!api.update(fn)) {
        toast(STORAGE_FULL);
        return false;
      }
      toast(words, () => api.restore(before));
      return true;
    },
    [api, toast],
  );

  const duplicate = (r: Requirement) => {
    if (!data) return;
    const id = nextRequirementId(data.store);
    const copy = duplicateOf(
      r,
      id,
      data.today,
      SUPER_ADMIN,
      data.list.map((x) => x.name),
    );
    change((s) => withRequirement(s, copy), `Duplicated as “${copy.name}”, a draft`);
  };
  const archive = (r: Requirement) => change((s) => withEdit(s, withArchived(r, data!.today)), `“${r.name}” archived. It stops reaching new members.`);
  const unarchive = (r: Requirement) => change((s) => withEdit(s, withUnarchived(r)), `“${r.name}” is back in use.`);
  const remove = (r: Requirement) => {
    if (change((s) => withoutRequirement(s, r.id), `“${r.name}” deleted`)) opts.onDeleted?.();
  };
  const askDelete = (row: RequirementRow) => setAsk({ kind: canDelete(row.usage) ? "delete" : "blocked", row });

  const row = ask?.row;
  const status = row && data ? statusOf(row.r, data.today) : null;
  const dialogs = (
    <>
      <ConfirmDialog
        open={ask?.kind === "delete"}
        tone="danger"
        title={row ? `Delete “${row.r.name}”?` : ""}
        confirmLabel="Yes, delete"
        onCancel={() => setAsk(null)}
        onConfirm={() => {
          if (row) remove(row.r);
          setAsk(null);
        }}
      >
        {status === "draft"
          ? "This draft has never been published and has no signatures, so it can be safely deleted."
          : "Nobody has signed it or been asked for it, so it can be safely deleted."}
      </ConfirmDialog>
      <ConfirmDialog
        open={ask?.kind === "blocked"}
        tone="primary"
        title="This requirement can’t be deleted"
        confirmLabel={status === "archived" ? "Keep it archived" : "Archive instead"}
        onCancel={() => setAsk(null)}
        onConfirm={() => {
          if (row && status !== "archived") archive(row.r);
          setAsk(null);
        }}
      >
        {row && <BlockedWords row={row} archived={status === "archived"} />}
      </ConfirmDialog>
    </>
  );

  return { duplicate, archive, unarchive, askDelete, dialogs, change };
}

function BlockedWords({ row, archived }: { row: RequirementRow; archived: boolean }) {
  const u: Usage = row.usage;
  const copies = u.copies;
  const what =
    copies > 0
      ? `has ${copies.toLocaleString("en-US")} signed ${copies === 1 ? "copy" : "copies"} across ${u.versionsSigned} ${u.versionsSigned === 1 ? "version" : "versions"}${u.copiesLeft > 0 ? ` (${u.copiesLeft.toLocaleString("en-US")} from people who have left)` : ""}`
      : `is waiting on ${(u.awaiting + u.rejected).toLocaleString("en-US")} ${u.awaiting + u.rejected === 1 ? "member" : "members"} mid-onboarding`;
  return (
    <span className="flex flex-col gap-6">
      <span>{`“${row.r.name}” ${what}. Deleting it would destroy legal records that may be needed in a dispute or audit.`}</span>
      <span className="flex items-start gap-3 rounded-lg bg-bg-brand-subtle px-7 py-6 text-text-primary">
        <Icon icon={ArrowRight01Icon} size={16} className="mt-1 shrink-0 text-text-brand" />
        <span>
          {archived
            ? "It is archived already: it isn’t assigned to new members, and every existing signature stays intact."
            : "Archive it instead — it stops being assigned to new members, and every existing signature stays intact."}
        </span>
      </span>
    </span>
  );
}

/** The ⋮ menu's rows for a requirement (Figma frame 04; an Archived row: View details · Duplicate · Version
 *  history · Unarchive · Delete). */
export function requirementMenuOf(
  r: Requirement,
  today: DayKey,
  act: { details: () => void; edit: () => void; duplicate: () => void; history: () => void; unarchive: () => void; remove: () => void },
): MenuItem[] {
  const archived = statusOf(r, today) === "archived";
  return [
    { id: "details", label: "View details", onSelect: act.details },
    ...(archived ? [] : [{ id: "edit", label: editLabelOf(r), onSelect: act.edit }]),
    { id: "duplicate", label: "Duplicate", onSelect: act.duplicate },
    { id: "history", label: "Version history", onSelect: act.history },
    ...(archived ? [{ id: "unarchive", label: "Unarchive", onSelect: act.unarchive }] : []),
    { id: "delete", label: "Delete", danger: true, onSelect: act.remove },
  ];
}

// ── Loading ──────────────────────────────────────────────────────────────────

export function SkeletonRows({ label, count = 10 }: { label: string; count?: number }) {
  return (
    <div aria-busy="true" aria-label={label} className="flex flex-col gap-5 rounded-xl border border-solid border-border px-8 py-8">
      {Array.from({ length: count }, (_, i) => (
        <Skeleton key={i} className="h-[20px] w-full rounded-md" />
      ))}
    </div>
  );
}
