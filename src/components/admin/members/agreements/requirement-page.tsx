"use client";

// One requirement (Figma frames 20 Overview, 21 Content, 22a–c Version history and its menus, 23 Version
// compare, 24 Members; 25 Edit and 26 Publish open here too), in the panel's own parts:
// - the breadcrumb "Agreement Management / {name}", the title with "Published · v{live}" (or Draft /
//   Archived) and "v{n} draft in progress" while a draft waits, the tabs Overview · Content · Version history
//   · Members (DS PillTabs, kept in the address: ?tab=content&v=2, ?tab=history&compare=2-3, ?tab=members;
//   ?edit=1 opens the Edit drawer), and the title row's one button per tab as the Figma: none on Overview
//   (its own Actions row: Edit — creates v{n} / Continue editing v{n} · Duplicate), Continue editing v{n} /
//   Edit — creates v{n} on Content and Version history, Back to history on Compare, Export member list
//   (a CSV of every holding) on Members;
// - Overview: Signed on v{live} · Awaiting signature · Rejected / resubmit (error ink when any) · Published;
//   Rule details (Type, Category, Country, Employee type, Signature, Mandatory for activation, Trial-only,
//   Last edited by) and "Content — v{live}" with its "n variables" badge;
// - Content: the version select ("v3 · 12-Jan-2026 (current)", the draft "v4 · draft"), "n variables used",
//   the whole text;
// - Version history: the Figma's notice, Version · Published on · Published by · Change summary (cut, the
//   whole words in a tooltip) · Signed · Status (Draft · Current · Scheduled · Superseded); menus by state:
//   Draft → Continue Editing · Discard; Current → View Details · Compare; Superseded / Scheduled → View
//   Details · Compare · Restore (a new draft with that version's text, held while a draft exists);
// - Compare: from → to selects, "n additions" / "n removals", the two versions side by side (removed lines
//   on the error tint with "−", added on the success tint with "+"), stacked under 768 px;
// - Members (members-tab.tsx).
// Decisions: one name ("Agreement Management", the Figma's breadcrumb said "Onboarding Requirements"); one set of
// numbers — a requirement's own versions, its own signers (the Figma's V1–V8 table, 63 vs 48 and "2 removals"
// over four marked lines are one page's numbers here); a draft has no "Published on" or "Published by" (the
// Figma's draft row had both); Restore makes a new draft (history is never rewritten); a stat with no live
// version says "—"; an archived requirement's Edit is greyed with why and Unarchive sits beside it.

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ArrowRight01Icon, File02Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Badge, Banner, Button, ConfirmDialog, Page, PageHeader, PillTabs, SelectMenu, StateCard, linkVariants } from "@/components/ideeza";
import { DataTable, StatCards, type Column } from "@/components/freelance/kit";
import { PostToastProvider, usePostToast } from "@/components/innovations/toast";
import { Breadcrumb } from "@/components/projects/details/breadcrumb";
import { useHoverTip } from "@/components/blog/list/hover-tip";
import { dayWords } from "@/lib/admin/payroll-actions";
import {
  CATEGORY_WORD,
  FAMILY_WORD,
  TICKED,
  countriesLongOf,
  diffOf,
  draftOf,
  latestOf,
  liveVersionOn,
  statusOf,
  variableUsesOf,
  versionStateOf,
  withDraft,
  withEdit,
  withoutDraft,
  type DiffRow,
  type Requirement,
  type Version,
  type VersionState,
} from "@/lib/admin/agreements";
import { cn } from "@/lib/utils";
import { RowMenu } from "../../nft/nft-parts";
import { useAgreementsStore, type RequirementRow } from "../use-agreements";
import {
  AGREEMENTS_HREF,
  ContentReader,
  HELD,
  RequirementStatusBadge,
  STORAGE_FULL,
  SUPER_ADMIN,
  SkeletonRows,
  TAP,
  Tip,
  VersionStateBadge,
  authorOf,
  editLabelOf,
  useAgreementActions,
  useAgreementsData,
  type AgreementsData,
} from "./agreement-parts";
import { MembersTab, exportMembers } from "./members-tab";
import { RequirementDrawer } from "./requirement-drawer";

type Tab = "overview" | "content" | "history" | "members";
const TABS: readonly { value: Tab; label: string }[] = [
  { value: "overview", label: "Overview" },
  { value: "content", label: "Content" },
  { value: "history", label: "Version history" },
  { value: "members", label: "Members" },
];
const TAB_OF = new Set<string>(TABS.map((t) => t.value));
const ARCHIVED_HELD = "It is archived. Unarchive it to edit.";

export function RequirementPage({ requirementId }: { requirementId: string }) {
  return (
    <PostToastProvider>
      <Page>
        <React.Suspense fallback={<Loading />}>
          <Body requirementId={requirementId} />
        </React.Suspense>
      </Page>
    </PostToastProvider>
  );
}

function trail(name: string) {
  return <Breadcrumb trail={[{ label: "Agreement Management", href: AGREEMENTS_HREF }, { label: name }]} />;
}

function Body({ requirementId }: { requirementId: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams();
  const data = useAgreementsData();
  const [gone, setGone] = React.useState<string | null>(null);
  const actions = useAgreementActions(data, { onDeleted: () => router.push(AGREEMENTS_HREF) });

  const raw = search.get("tab") ?? "overview";
  const tab: Tab = TAB_OF.has(raw) ? (raw as Tab) : "overview";
  const compare = tab === "history" ? search.get("compare") : null;
  const go = React.useCallback(
    (params: Record<string, string | null>, push = false) => {
      const sp = new URLSearchParams(search.toString());
      for (const [k, v] of Object.entries(params)) {
        if (v === null) sp.delete(k);
        else sp.set(k, v);
      }
      const qs = sp.toString();
      const href = qs ? `${pathname}?${qs}` : pathname;
      if (push) router.push(href, { scroll: false });
      else router.replace(href, { scroll: false });
    },
    [pathname, router, search],
  );

  if (!data) return <Loading />;
  const row = data.rows.find((x) => x.r.id === requirementId) ?? null;
  if (!row)
    return (
      <>
        <PageHeader breadcrumb={trail("Requirement details")} title="Requirement details" />
        <div className="flex justify-center py-24">
          <StateCard
            tone="empty"
            icon={<Icon icon={File02Icon} size={32} />}
            title={gone ? `${gone} is deleted` : "This requirement isn’t here"}
            body="It may have been deleted. Every requirement is in Agreement Management."
            action={
              <Link href={AGREEMENTS_HREF} className={linkVariants({ color: "brand", size: "md" })}>
                Back to Agreement Management
              </Link>
            }
          />
        </div>
        {actions.dialogs}
      </>
    );

  const { r } = row;
  const status = statusOf(r, data.today);
  const live = liveVersionOn(r, data.today);
  const draft = draftOf(r);
  const archived = status === "archived";
  const openEdit = () => go({ edit: "1" }, true);
  const editButton = (
    <Tip label={archived ? ARCHIVED_HELD : null}>
      <Button
        type="button"
        hierarchy="primary"
        size="md"
        className={cn(TAP, HELD)}
        aria-disabled={archived ? true : undefined}
        aria-label={archived ? `${editLabelOf(r)}: ${ARCHIVED_HELD}` : undefined}
        onClick={() => !archived && openEdit()}
      >
        {editLabelOf(r)}
      </Button>
    </Tip>
  );
  const headerAction =
    tab === "members" ? (
      <Button type="button" hierarchy="primary" size="md" className={TAP} onClick={() => exportMembers(row, data)}>
        Export member list
      </Button>
    ) : compare ? (
      <Button type="button" hierarchy="secondary" size="md" className={TAP} onClick={() => go({ compare: null })}>
        Back to history
      </Button>
    ) : tab === "content" || tab === "history" ? (
      editButton
    ) : undefined;

  const meta = (
    <span className="flex flex-wrap items-center gap-3">
      <RequirementStatusBadge status={status}>{status === "published" && live ? `Published · v${live.n}` : undefined}</RequirementStatusBadge>
      {draft && status !== "draft" && <Badge tone="warning">{`v${draft.n} draft in progress`}</Badge>}
    </span>
  );

  return (
    <>
      <PageHeader breadcrumb={trail(r.name)} title={r.name} meta={meta} actions={headerAction} />
      <div className="flex flex-col gap-10 [container-type:inline-size]">
        <PillTabs<Tab>
          label="Requirement"
          items={TABS}
          value={tab}
          onChange={(t) => go({ tab: t === "overview" ? null : t, v: null, compare: null })}
          panelId="requirement-panel"
          idOf={(t) => `requirement-tab-${t}`}
        />
        <div id="requirement-panel" role="tabpanel" aria-labelledby={`requirement-tab-${tab}`} className="flex flex-col gap-10">
          {tab === "overview" && (
            <Overview
              row={row}
              data={data}
              actions={
                <div className="flex flex-wrap items-center gap-4">
                  {editButton}
                  <Button type="button" hierarchy="secondary" size="md" className={TAP} onClick={() => actions.duplicate(r)}>
                    Duplicate
                  </Button>
                  {archived && (
                    <Button type="button" hierarchy="secondary" size="md" className={TAP} onClick={() => actions.unarchive(r)}>
                      Unarchive
                    </Button>
                  )}
                </div>
              }
            />
          )}
          {tab === "content" && <ContentTab r={r} today={data.today} v={Number(search.get("v")) || null} onVersion={(n) => go({ v: String(n) })} />}
          {tab === "history" && !compare && (
            <History
              row={row}
              data={data}
              onView={(n) => go({ tab: "content", v: String(n) }, true)}
              onCompare={(a, b) => go({ compare: `${a}-${b}` }, true)}
              onEdit={openEdit}
            />
          )}
          {tab === "history" && compare && <Compare row={row} today={data.today} pair={compare} onPair={(a, b) => go({ compare: `${a}-${b}` })} />}
          {tab === "members" && <MembersTab row={row} data={data} />}
        </div>
      </div>

      {search.get("edit") && !archived && (
        <RequirementDrawer key={`${r.id}:${draft?.n ?? 0}`} mode={{ kind: "edit", row }} data={data} onClose={() => go({ edit: null })} />
      )}
      {actions.dialogs}
      <GoneWatcher name={r.name} onGone={setGone} />
    </>
  );
}

/** Remembers the name so the page can say it was deleted (after a Delete from the list in another tab). */
function GoneWatcher({ name, onGone }: { name: string; onGone: (n: string) => void }) {
  React.useEffect(() => () => onGone(name), [name, onGone]);
  return null;
}

// ── Overview ─────────────────────────────────────────────────────────────────

function Overview({ row, data, actions }: { row: RequirementRow; data: AgreementsData; actions: React.ReactNode }) {
  const { r, usage } = row;
  const live = liveVersionOn(r, data.today);
  const shown = live ?? latestOf(r);
  const newest = r.versions.reduce((a, b) => (b.editedOn > a.editedOn || (b.editedOn === a.editedOn && b.n > a.n) ? b : a));
  const uses = variableUsesOf(shown.content);
  const facts: [string, string][] = [
    ["Type", FAMILY_WORD[r.family] ?? r.name],
    ["Category", CATEGORY_WORD[r.category]],
    ["Country", countriesLongOf(shown.rules.countries)],
    ["Employee type", shown.rules.employeeType],
    ["Signature", r.category === "agreement" ? "Required" : "Not needed — uploaded and reviewed"],
    ["Mandatory for activation", TICKED.has(r.family) ? "When ticked in Add New Member" : "Yes"],
    ["Trial-only", r.trialOnly ? "Yes" : "No"],
    ["Last edited by", `${authorOf(newest.by, data.staff)} · ${dayWords(newest.editedOn)}`],
  ];
  return (
    <>
      {actions}
      <StatCards
        items={[
          { label: live ? `Signed on v${live.n}` : "Signed on the live version", value: live ? usage.onCurrent.toLocaleString("en-US") : "—" },
          { label: "Awaiting signature", value: usage.awaiting.toLocaleString("en-US") },
          {
            label: "Rejected / resubmit",
            value: <span className={usage.rejected > 0 ? "text-text-error" : undefined}>{usage.rejected.toLocaleString("en-US")}</span>,
          },
          { label: "Published", value: live ? dayWords(live.publishedOn!) : "Not yet" },
        ]}
      />
      <div className="grid grid-cols-1 gap-8 [@container(min-width:900px)]:grid-cols-[300px_minmax(0,1fr)]">
        <section
          aria-labelledby="rule-details"
          className="flex flex-col gap-6 self-start rounded-xl border border-solid border-border-subtle bg-bg-surface px-8 py-8"
        >
          <h2 id="rule-details" className="m-0 text-md font-semibold leading-md text-text-primary">
            Rule details
          </h2>
          <dl className="m-0 flex flex-col gap-5">
            {facts.map(([k, v]) => (
              <div key={k} className="flex flex-col gap-1">
                <dt className="text-sm leading-sm text-text-tertiary">{k}</dt>
                <dd className="m-0 text-md leading-md text-text-primary">{v}</dd>
              </div>
            ))}
          </dl>
        </section>
        <ContentCard
          title={`Content — v${shown.n}${live ? "" : " · draft"}`}
          badge={shown.content.kind === "agreement" ? `${uses} ${uses === 1 ? "variable" : "variables"}` : null}
        >
          <ContentReader content={shown.content} size="sm" />
        </ContentCard>
      </div>
    </>
  );
}

function ContentCard({ title, badge, children }: { title: string; badge: string | null; children: React.ReactNode }) {
  return (
    <section aria-label={title} className="flex min-w-0 flex-col overflow-hidden rounded-xl border border-solid border-border-subtle bg-bg-surface">
      <div className="flex flex-wrap items-center justify-between gap-4 bg-bg-subtle px-8 py-4">
        <h2 className="m-0 text-md font-semibold leading-md text-text-primary">{title}</h2>
        {badge && <Badge tone="brand">{badge}</Badge>}
      </div>
      <div className="px-8 py-8">{children}</div>
    </section>
  );
}

// ── Content ──────────────────────────────────────────────────────────────────

/** "v3 · 12-Jan-2026 (current)", "v4 · draft", "v5 · 1-Jan-2027 (scheduled)". */
function versionLabelOf(r: Requirement, v: Version, today: string): string {
  const state = versionStateOf(r, v, today);
  if (state === "draft") return `v${v.n} · draft`;
  const day = dayWords(v.effective ?? v.publishedOn!);
  return state === "current" ? `v${v.n} · ${day} (current)` : state === "scheduled" ? `v${v.n} · ${day} (scheduled)` : `v${v.n} · ${day}`;
}

function ContentTab({ r, today, v, onVersion }: { r: Requirement; today: string; v: number | null; onVersion: (n: number) => void }) {
  const versions = [...r.versions].sort((a, b) => b.n - a.n);
  const fallback = liveVersionOn(r, today) ?? latestOf(r);
  const shown = (v && r.versions.find((x) => x.n === v)) || fallback;
  const uses = variableUsesOf(shown.content);
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-6">
        <SelectMenu<string>
          ariaLabel="Version"
          value={String(shown.n)}
          onChange={(x) => onVersion(Number(x))}
          options={versions.map((x) => ({ value: String(x.n), label: versionLabelOf(r, x, today) }))}
          placeholder="Pick a version"
          className="w-full max-w-[320px]"
        />
        {shown.content.kind === "agreement" && <Badge tone="brand">{`${uses} ${uses === 1 ? "variable" : "variables"} used`}</Badge>}
      </div>
      <ContentCard title={`Content — v${shown.n}`} badge={null}>
        <ContentReader content={shown.content} />
      </ContentCard>
    </>
  );
}

// ── Version history ──────────────────────────────────────────────────────────

function SummaryCell({ text }: { text: string }) {
  const { setAnchor, show, hide, node } = useHoverTip(text, "start", { wrap: true });
  return (
    <span
      ref={setAnchor}
      tabIndex={0}
      onPointerEnter={show}
      onPointerLeave={() => hide()}
      onFocus={show}
      onBlur={() => hide(true)}
      className="relative z-sticky block max-w-[200px] truncate rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-border-focus"
    >
      {text}
      {node}
    </span>
  );
}

function History({
  row,
  data,
  onView,
  onCompare,
  onEdit,
}: {
  row: RequirementRow;
  data: AgreementsData;
  onView: (n: number) => void;
  onCompare: (a: number, b: number) => void;
  onEdit: () => void;
}) {
  const { r, usage } = row;
  const api = useAgreementsStore();
  const toast = usePostToast();
  const [discarding, setDiscarding] = React.useState(false);
  const draft = draftOf(r);
  const live = liveVersionOn(r, data.today);
  const archived = statusOf(r, data.today) === "archived";
  const versions = [...r.versions].sort((a, b) => b.n - a.n);

  const change = (next: Requirement, words: string) => {
    const before = api.store;
    if (!before) return;
    if (!api.update((s) => withEdit(s, next))) return toast(STORAGE_FULL);
    toast(words, () => api.restore(before));
  };
  const compareWith = (v: Version) => {
    if (live && v.n !== live.n) return onCompare(Math.min(v.n, live.n), Math.max(v.n, live.n));
    const before = versions.find((x) => x.n < v.n);
    if (before) onCompare(before.n, v.n);
  };
  const menuOf = (v: Version, state: VersionState) => {
    if (state === "draft")
      return [
        { id: "continue", label: "Continue Editing", disabled: archived, hint: archived ? ARCHIVED_HELD : undefined, onSelect: onEdit },
        { id: "discard", label: "Discard", danger: true, onSelect: () => setDiscarding(true) },
      ];
    const lone = r.versions.length < 2;
    const items = [
      { id: "view", label: "View Details", onSelect: () => onView(v.n) },
      { id: "compare", label: "Compare", disabled: lone, hint: lone ? "There is only one version." : undefined, onSelect: () => compareWith(v) },
    ];
    if (state === "current") return items;
    const held = draft ? `Discard or publish the v${draft.n} draft first.` : archived ? ARCHIVED_HELD : null;
    return [
      ...items,
      {
        id: "restore",
        label: "Restore",
        disabled: !!held,
        hint: held ?? undefined,
        onSelect: () => change(withDraft(r, v, SUPER_ADMIN, data.today, `Restored v${v.n}`), `v${v.n}'s text is a new draft, v${latestOf(r).n + 1}`),
      },
    ];
  };

  const columns: Column<Version>[] = [
    { key: "version", label: "Version", cell: (v) => <span className="text-text-primary">{`v${v.n}`}</span> },
    { key: "on", label: "Published on", cell: (v) => <span className="whitespace-nowrap">{v.publishedOn ? dayWords(v.publishedOn) : "—"}</span> },
    { key: "by", label: "Published by", cell: (v) => <span className="whitespace-nowrap">{v.publishedOn ? authorOf(v.by, data.staff) : "—"}</span> },
    { key: "summary", label: "Change summary", cell: (v) => (v.summary ? <SummaryCell text={v.summary} /> : "—") },
    {
      key: "signed",
      label: "Signed",
      numeric: true,
      cell: (v) => <span className="tabular-nums">{usage.byVersion[v.n] ? usage.byVersion[v.n].toLocaleString("en-US") : "—"}</span>,
    },
    { key: "status", label: "Status", cell: (v) => <VersionStateBadge state={versionStateOf(r, v, data.today)} /> },
  ];

  return (
    <>
      <Banner tone="info">
        Signed copies are locked to the version the member signed. Publishing a new version never changes or invalidates a past signature.
      </Banner>
      <DataTable<Version>
        caption={`Versions of ${r.name}`}
        columns={columns}
        rows={versions}
        rowKey={(v) => String(v.n)}
        menuOf={(v) => <RowMenu label={`Actions for v${v.n}`} items={menuOf(v, versionStateOf(r, v, data.today))} />}
      />
      <ConfirmDialog
        open={discarding}
        tone="danger"
        title={draft ? `Discard the v${draft.n} draft?` : "Discard the draft?"}
        confirmLabel="Discard"
        onCancel={() => setDiscarding(false)}
        onConfirm={() => {
          setDiscarding(false);
          if (draft) change(withoutDraft(r), `The v${draft.n} draft is discarded`);
        }}
      >
        {live
          ? `What was written in it goes. v${live.n} stays live, and nobody’s signature changes.`
          : "What was written in it goes. The requirement was never published, so nobody holds it."}
      </ConfirmDialog>
    </>
  );
}

// ── Compare ──────────────────────────────────────────────────────────────────

function Compare({ row, today, pair, onPair }: { row: RequirementRow; today: string; pair: string; onPair: (a: number, b: number) => void }) {
  const { r, usage } = row;
  const sorted = [...r.versions].sort((a, b) => a.n - b.n);
  const [a0, b0] = pair.split("-").map(Number);
  const a = sorted.find((v) => v.n === a0) ?? sorted[Math.max(0, sorted.length - 2)];
  const b = sorted.find((v) => v.n === b0) ?? sorted[sorted.length - 1];
  const diff = diffOf(a.content, b.content);
  const options = sorted.map((v) => ({ value: String(v.n), label: versionLabelOf(r, v, today) }));
  const headOf = (v: Version) => {
    const state = versionStateOf(r, v, today);
    const signed = usage.byVersion[v.n] ?? 0;
    return { n: `v${v.n}`, line: state === "draft" ? "Draft" : `${state[0].toUpperCase()}${state.slice(1)} · ${signed.toLocaleString("en-US")} signed` };
  };
  const ha = headOf(a);
  const hb = headOf(b);
  const same = a.n === b.n;

  return (
    <>
      <div className="flex flex-wrap items-center gap-4">
        <SelectMenu<string>
          ariaLabel="Compare from"
          value={String(a.n)}
          onChange={(x) => onPair(Number(x), b.n)}
          options={options}
          placeholder="From"
          className="w-full max-w-[260px]"
        />
        <Icon icon={ArrowRight01Icon} size={16} className="text-text-tertiary" aria-hidden />
        <SelectMenu<string>
          ariaLabel="Compare to"
          value={String(b.n)}
          onChange={(x) => onPair(a.n, Number(x))}
          options={options}
          placeholder="To"
          className="w-full max-w-[280px]"
        />
        <span className="flex-1" />
        {!same && (
          <span className="flex flex-wrap items-center gap-3">
            <Badge tone="success">{`${diff.additions} ${diff.additions === 1 ? "addition" : "additions"}`}</Badge>
            <Badge tone="error">{`${diff.removals} ${diff.removals === 1 ? "removal" : "removals"}`}</Badge>
          </span>
        )}
      </div>
      {same ? (
        <div role="status" className="flex justify-center py-16">
          <StateCard tone="empty" icon={<Icon icon={File02Icon} size={32} />} title="The same version on both sides" body="Pick two different versions to see what changed." />
        </div>
      ) : (
        <>
          {/* Two cards, one per version (frame 23): side by side from 768 px, where a blank row keeps a changed
              line beside its new form; one above the other narrower, without the blanks. */}
          <div className="grid grid-cols-1 gap-8 md:grid-cols-2">
            {(["left", "right"] as const).map((side) => (
              <section key={side} aria-label={side === "left" ? ha.n : hb.n} className="overflow-hidden rounded-xl border border-solid border-border-subtle">
                <div className="bg-bg-subtle">
                  <DiffHead {...(side === "left" ? ha : hb)} />
                </div>
                <ol className="m-0 list-none p-0">
                  {diff.rows.map((d, i) => {
                    const text = side === "left" ? d.left : d.right;
                    return (
                      <li key={i} className={cn(text === null && "max-md:hidden")}>
                        <DiffLine text={text} side={side} kind={d.kind} />
                      </li>
                    );
                  })}
                </ol>
              </section>
            ))}
          </div>
        </>
      )}
    </>
  );
}

function DiffHead({ n, line, className }: { n: string; line: string; className?: string }) {
  return (
    <p className={cn("m-0 flex flex-wrap items-baseline gap-3 px-8 py-4", className)}>
      <span className="text-md font-semibold leading-md text-text-primary">{n}</span>
      <span className="text-sm leading-sm text-text-tertiary">{line}</span>
    </p>
  );
}

function DiffLine({ text, side, kind, className }: { text: string | null; side: "left" | "right"; kind: DiffRow["kind"]; className?: string }) {
  const removed = side === "left" && text !== null && (kind === "removed" || kind === "changed");
  const added = side === "right" && text !== null && (kind === "added" || kind === "changed");
  return (
    <span
      className={cn(
        "flex min-h-[32px] gap-3 px-8 py-2 text-sm leading-sm text-text-secondary",
        removed && "bg-bg-error-subtle",
        added && "bg-bg-success-subtle",
        text === null && "bg-bg-subtle",
        className,
      )}
    >
      <span aria-hidden className={cn("w-[10px] shrink-0 font-semibold", removed ? "text-text-error" : "text-text-primary")}>
        {removed ? "−" : added ? "+" : ""}
      </span>
      {text !== null && (
        <span className="min-w-0 whitespace-pre-wrap [overflow-wrap:anywhere]">
          {removed && <span className="sr-only">Removed: </span>}
          {added && <span className="sr-only">Added: </span>}
          {text}
        </span>
      )}
    </span>
  );
}

function Loading() {
  return (
    <>
      <PageHeader breadcrumb={trail("Requirement details")} title="Requirement details" />
      <SkeletonRows label="Loading the requirement" count={8} />
    </>
  );
}
