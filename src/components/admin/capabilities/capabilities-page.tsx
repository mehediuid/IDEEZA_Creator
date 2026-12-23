"use client";

// Service Provider › Capabilities (Figma Super Admin V2 › Manufectuere capability Management,
// 15188:25571), every frame in the panel's own parts — laid out as Reports is: the page header (no main
// action: manufacturers send their capabilities, the admin checks them), search and the Figma's three
// filters, one table (the freelance DataTable with the ⋮ menu on each row), 10 a page; while this
// browser is read, the panel's loading rows (DS Skeleton); nothing matching, the Job Posts line.
//
// The filters are the Reports page's family: Capability type and Status pick one (Select Manufacturer's
// FilterMenu, the Figma's plain lists), Date is the Blog list's calendar.
//
// A row opens its Capability Details over the list (?capability=<id>, so Back closes it). A Pending row's
// ⋮ menu verifies or rejects it from the list, as the Figma's; every decision says so in the shared
// toast with Undo. Prototype only: lib/admin/capabilities.ts.

import * as React from "react";
import { useAdminProviders } from "../providers/use-admin-providers";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { MoreVerticalIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Badge, Button, Menu, Page, PageHeader, SearchInput, Skeleton, type MenuItem } from "@/components/ideeza";
import { DataTable, Pager, usePaged, type Column } from "@/components/freelance/kit";
import { FilterMenu } from "@/components/manufacturing/choose/filters";
import { DateRangeFilter } from "@/components/blog/list/date-range-filter";
import { PostToastProvider, usePostToast } from "@/components/innovations/toast";
import { rangeLabel } from "@/lib/blog/date-range";
import {
  ACTION_WORD,
  CAPABILITY_KINDS,
  KIND_WORD,
  NO_CAPABILITY_FILTERS,
  STATUSES,
  STATUS_WORD,
  capabilitiesOf,
  capabilityOf,
  changeFor,
  doneWords,
  filterCapabilities,
  isFiltered,
  menuActionsOf,
  momentWords,
  type Capability,
  type CapabilityAction,
  type CapabilityFilters,
  type CapabilityKind,
  type CapabilityStatus,
} from "@/lib/admin/capabilities";
import { useToday } from "../dashboard/period";
import { adminHref } from "../nav";
import { CapabilityDetails, ManufacturerName, StatusBadge } from "./capability-parts";
import { useAdminCapabilities } from "./use-admin-capabilities";

const TAP = "max-md:min-h-[var(--touch-min)] [@media(pointer:coarse)]:min-h-[var(--touch-min)]";
const CAPTION = "text-sm leading-sm text-text-secondary";

export const CAPABILITIES_HREF = adminHref("service-provider/capabilities");
export const CAPABILITIES_TITLE = "Manufacturer Capabilities";

export function CapabilitiesPage() {
  return (
    <PostToastProvider>
      <Page>
        <React.Suspense fallback={<Loading />}>
          <Capabilities />
        </React.Suspense>
      </Page>
    </PostToastProvider>
  );
}

// ── The table ────────────────────────────────────────────────────────────────

function DateCell({ at }: { at: number }) {
  const m = momentWords(at);
  return (
    <span className="flex flex-col gap-1">
      <span className="whitespace-nowrap">{m.day}</span>
      <span className={CAPTION}>{m.time}</span>
    </span>
  );
}

const COLUMNS: readonly Column<Capability>[] = [
  { key: "name", label: "Manufacturer name", cell: (c) => <ManufacturerName c={c} /> },
  { key: "kind", label: "Capability type", cell: (c) => <span className="whitespace-nowrap">{KIND_WORD[c.kind]}</span> },
  { key: "specs", label: "Key specs", cell: (c) => <span className="line-clamp-2 min-w-[120px] max-w-[240px]">{c.keySpecs}</span> },
  { key: "at", label: "Date", cell: (c) => <DateCell at={c.submittedAt} /> },
  { key: "status", label: "Status", cell: (c) => <StatusBadge status={c.status} /> },
];

function RowMenu({ c, onAction }: { c: Capability; onAction: (a: CapabilityAction) => void }) {
  const items: MenuItem[] = menuActionsOf(c).map((a) => ({
    id: a,
    label: ACTION_WORD[a],
    danger: a === "reject",
    onSelect: () => onAction(a),
  }));
  return (
    <Menu
      label={`Manage ${KIND_WORD[c.kind]} at ${c.name}`}
      items={items}
      align="end"
      trigger={(props) => (
        <button
          {...props}
          type="button"
          aria-label={`More for ${KIND_WORD[c.kind]} at ${c.name}`}
          className="inline-flex size-[32px] shrink-0 cursor-pointer items-center justify-center rounded-lg text-text-secondary outline-none hover:bg-bg-subtle hover:text-text-primary focus-visible:ring-2 focus-visible:ring-border-focus max-md:size-[var(--touch-min)] [@media(pointer:coarse)]:size-[var(--touch-min)]"
        >
          <Icon icon={MoreVerticalIcon} size={20} />
        </button>
      )}
    />
  );
}

// ── ?capability=<id> opens its details ───────────────────────────────────────

/** A row's link pushes ?capability= (Back closes it); closing goes back when this page opened it, else
 *  drops it in place (a link that arrived with it). Reports' ?report= does the same. */
function useCapabilityInAddress() {
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams();
  const id = search.get("capability");
  const [seenWithout, setSeenWithout] = React.useState(!id);
  if (!id && !seenWithout) setSeenWithout(true);
  const openedHere = !!id && seenWithout;
  const hrefWith = React.useCallback(
    (capId: string | null) => {
      const sp = new URLSearchParams(search.toString());
      if (capId) sp.set("capability", capId);
      else sp.delete("capability");
      const qs = sp.toString();
      return qs ? `${pathname}?${qs}` : pathname;
    },
    [pathname, search],
  );
  return {
    id,
    hrefWith,
    open: (capId: string) => router.push(hrefWith(capId), { scroll: false }),
    close: () => (openedHere ? router.back() : router.replace(hrefWith(null), { scroll: false })),
  };
}

// ── The page ─────────────────────────────────────────────────────────────────

const HEADER = <PageHeader title={CAPABILITIES_TITLE} meta={<Badge tone="neutral">Sample capabilities</Badge>} />;

function Capabilities() {
  const today = useToday();
  const { store, setChange } = useAdminCapabilities();
  const address = useCapabilityInAddress();
  const toast = usePostToast();
  const [filters, setFilters] = React.useState<CapabilityFilters>(NO_CAPABILITY_FILTERS);

  const providers = useAdminProviders().store;
  const rows = React.useMemo(() => (store && providers && today ? capabilitiesOf(store, providers, today) : []), [store, providers, today]);
  const shown = React.useMemo(() => filterCapabilities(rows, filters), [rows, filters]);
  const { page, setPage, pageCount, pageRows } = usePaged(shown, `${filters.q}|${filters.kind}|${filters.status}|${filters.range ? rangeLabel(filters.range) : ""}`);

  if (!today || !store || !providers) return <Loading />;

  const details = address.id ? capabilityOf(rows, address.id) : null;

  /** A decision, said in the toast with Undo (back to what it was before). */
  const decide = (c: Capability, action: Exclude<CapabilityAction, "details">) => {
    const before = store.changes[c.id] ?? null;
    if (!setChange(c.id, changeFor(c, action, today))) {
      toast("This browser's storage is full, so that wasn't saved.");
      return;
    }
    toast(doneWords(c, action), () => setChange(c.id, before));
  };

  const act = (c: Capability, a: CapabilityAction) => (a === "details" ? address.open(c.id) : decide(c, a));

  return (
    <>
      {HEADER}
      <div className="flex flex-col gap-8">
        <Toolbar filters={filters} onFilters={setFilters} />
        {shown.length > 0 ? (
          <>
            <DataTable<Capability>
              caption="Manufacturer capabilities"
              columns={COLUMNS}
              rows={pageRows}
              rowKey={(c) => c.id}
              hrefOf={(c) => address.hrefWith(c.id)}
              linkScroll={false}
              rowLabel={(c) => `${KIND_WORD[c.kind]} at ${c.name}, ${c.keySpecs}, ${STATUS_WORD[c.status]}, open the details`}
              menuOf={(c) => <RowMenu c={c} onAction={(a) => act(c, a)} />}
            />
            <Pager page={page} pageCount={pageCount} onChange={setPage} />
          </>
        ) : (
          <div role="status" className="flex flex-col items-start gap-4 rounded-xl border border-solid border-border-subtle px-8 py-10">
            <p className="m-0 text-md leading-md text-text-primary">{noMatchWords(filters)}</p>
            {isFiltered(filters) && (
              <Button type="button" hierarchy="secondary" size="md" className={TAP} onClick={() => setFilters(NO_CAPABILITY_FILTERS)}>
                Show all capabilities
              </Button>
            )}
          </div>
        )}
      </div>
      {details && <CapabilityDetails c={details} onAction={(a) => decide(details, a)} onClose={address.close} />}
    </>
  );
}

function noMatchWords(f: CapabilityFilters): string {
  const q = f.q.trim();
  const parts = [
    f.kind !== "all" ? `for ${KIND_WORD[f.kind]}` : null,
    f.status !== "all" ? `that are ${STATUS_WORD[f.status].toLowerCase()}` : null,
    f.range ? `sent ${rangeLabel(f.range)}` : null,
  ].filter(Boolean);
  if (q) return `No capabilities from “${q}”${parts.length ? ` ${parts.join(", ")}` : ""}.`;
  return `No capabilities ${parts.join(", ")}.`;
}

// ── Search and the Figma's three filters ─────────────────────────────────────

const KIND_OF = new Map(CAPABILITY_KINDS.map((k) => [KIND_WORD[k], k] as const));
const STATUS_OF = new Map(STATUSES.map((s) => [STATUS_WORD[s], s] as const));

function Toolbar({ filters, onFilters }: { filters: CapabilityFilters; onFilters: (f: CapabilityFilters) => void }) {
  const set = <K extends keyof CapabilityFilters>(k: K, v: CapabilityFilters[K]) => onFilters({ ...filters, [k]: v });
  return (
    // Search on the left, the three chips on the right; narrower, the chips take their own row.
    <div className="flex flex-wrap items-center justify-between gap-6">
      <SearchInput
        value={filters.q}
        onValueChange={(q) => set("q", q)}
        onClear={() => set("q", "")}
        placeholder="Search by name"
        aria-label="Search by the manufacturer's name or city"
        containerClassName="min-w-0 w-full [@container(min-width:560px)]:w-[320px]"
      />
      <div className="flex flex-wrap items-center gap-4">
        <FilterMenu
          name="Capability type"
          mode="one"
          anyLabel="All"
          options={CAPABILITY_KINDS.map((k) => KIND_WORD[k])}
          value={filters.kind === "all" ? null : KIND_WORD[filters.kind]}
          onChange={(v) => set("kind", (v ? KIND_OF.get(v) : undefined) ?? ("all" as CapabilityKind | "all"))}
        />
        <FilterMenu
          name="Status"
          mode="one"
          anyLabel="All"
          options={STATUSES.map((s) => STATUS_WORD[s])}
          value={filters.status === "all" ? null : STATUS_WORD[filters.status]}
          onChange={(v) => set("status", (v ? STATUS_OF.get(v) : undefined) ?? ("all" as CapabilityStatus | "all"))}
        />
        <DateRangeFilter value={filters.range} onChange={(r) => set("range", r)} />
      </div>
    </div>
  );
}

// ── Loading (the panel's loading rows) ───────────────────────────────────────

function Loading() {
  return (
    <>
      {HEADER}
      <div aria-busy="true" aria-label="Loading capabilities" className="flex flex-col gap-8">
        <div className="flex flex-wrap items-center justify-between gap-6">
          <Skeleton className="h-[40px] w-full max-w-[320px] rounded-lg" />
          <Skeleton className="h-[40px] w-full max-w-[400px] rounded-lg" />
        </div>
        <div className="flex flex-col gap-5 rounded-xl border border-solid border-border px-8 py-8">
          {Array.from({ length: 10 }, (_, i) => (
            <Skeleton key={i} className="h-[20px] w-full rounded-md" />
          ))}
        </div>
      </div>
    </>
  );
}
