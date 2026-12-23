"use client";

// Members Manage › Agreement Management (Figma "Onboarding Requirements (Agreement Management) — V1",
// 16743:28407: the list 16743:28414, its empty page 16901:32993, Status 16746:725598, the row menu
// 16746:725757, Employee Type 17034:55621, Country 16746:725916, no results 16746:726075, Delete blocked
// 16762:44471, Delete draft 16762:44721), in the panel's own parts:
// - "Agreement Management", "Search by requirement name", the chips Country (the country panel: Search
//   country, Global (all countries) with its line, the seven countries, Clear · Apply) · Employee Type (All,
//   Full Time, Part Time, Contract, Intern) · Status (All, Published, Draft, Archived), and "New Requirement"
//   (the page's one brand fill; ?new=1 opens the drawer).
// - The table (freelance DataTable): Document Name · Document Type · Country · Employee Type · Version ·
//   Status · In Use · ⋮, 10 a page. In Use = the people holding a signed copy ("—" for a draft). A row opens
//   its details. The ⋮: View details · Edit — creates v{n} (Continue editing v{n} while a draft exists) ·
//   Duplicate · Version history · Delete; an Archived row: View details · Duplicate · Version history ·
//   Unarchive · Delete. Edit opens the drawer over this list (?edit=REQ-003), as the Figma draws it.
// - Delete: a requirement nobody holds is deleted after the Figma's "Delete “…”?" (danger "Yes, delete");
//   one with signatures or people mid-onboarding gets "This requirement can’t be deleted" with our numbers
//   and Archive instead (an Archived one: Keep it archived). Every change says itself with Undo.
// Decisions (departures from the Figma):
// - One name: "Agreement Management" (the side menu's "Agreement Mange" and the breadcrumb's "Onboarding
//   Requirements" are this page).
// - Employee types are the Members pages' (Full Time · Part Time · Contract · Intern) + All; the Figma's
//   "Contractor" / "Full-Time" go. Countries: the create picker's seven everywhere (the list filter lacked
//   Vietnam). An Employee Type pick keeps the rules that reach that type (its own and All).
// - The Status filter adds Archived (archived rows exist); Archived is a neutral badge (the Figma drew it in
//   Draft's yellow).
// - The Figma's numbers that contradict each other are our data's: one set of numbers everywhere.
// - The chips say what is picked ("Status · Draft", "Country · 2"); the Figma's chips never did.
// - Nothing at all: "No requirements yet" (the Figma's empty frame carried the search-miss words); a search
//   or filter that finds nothing keeps the Figma's words with the typed term (DS StateCard).
// - The Figma's delete says "cannot be undone"; here the toast's Undo brings it back, so that line goes.
// - The Country chip is a DS secondary Button (the DS has no filter chip with a search inside); it sits beside
//   the FilterMenu chips at their 40 px.

import * as React from "react";
import { useRouter } from "next/navigation";
import { Add01Icon, File02Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Badge, Button, Divider, Page, PageHeader, SearchInput, StateCard } from "@/components/ideeza";
import { DataTable, Pager, type Column } from "@/components/freelance/kit";
import { FilterMenu } from "@/components/manufacturing/choose/filters";
import { PostToastProvider } from "@/components/innovations/toast";
import {
  DOCUMENT_TYPE_WORD,
  NO_REQUIREMENT_FILTERS,
  STATUS_FILTERS,
  STATUS_WORD,
  countriesShortOf,
  filterRequirements,
  rulesOf,
  statusOf,
  versionWordOf,
  type RequirementFilters,
  type RequirementStatus,
} from "@/lib/admin/agreements";
import { EMPLOYEE_TYPES, type EmployeeType } from "@/lib/admin/staff-members";
import { RowMenu, useParamInAddress, usePagedBy } from "../../nft/nft-parts";
import type { RequirementRow } from "../use-agreements";
import {
  CountryPicker,
  RequirementStatusBadge,
  SkeletonRows,
  TAP,
  requirementHref,
  requirementMenuOf,
  useAgreementActions,
  useAgreementsData,
} from "./agreement-parts";
import { RequirementDrawer } from "./requirement-drawer";

const TITLE = "Agreement Management";
const SAMPLE = <Badge tone="neutral">Sample requirements</Badge>;
/** The Figma's rows a page. */
const PAGE_SIZE = 10;
const STATUS_OF = new Map(STATUS_FILTERS.map((s) => [STATUS_WORD[s], s] as const));

export function AgreementsPage() {
  return (
    <PostToastProvider>
      <Page>
        <React.Suspense fallback={<Loading />}>
          <Requirements />
        </React.Suspense>
      </Page>
    </PostToastProvider>
  );
}

function Requirements() {
  const router = useRouter();
  const data = useAgreementsData();
  const [filters, setFilters] = React.useState<RequirementFilters>(NO_REQUIREMENT_FILTERS);
  const creating = useParamInAddress("new");
  const edit = useParamInAddress("edit");
  const actions = useAgreementActions(data);

  const byId = React.useMemo(() => new Map((data?.rows ?? []).map((x) => [x.r.id, x] as const)), [data]);
  const listed = React.useMemo(() => {
    if (!data) return [];
    const keep = new Set(filterRequirements(data.list, filters, data.today).map((r) => r.id));
    return data.rows.filter((x) => keep.has(x.r.id));
  }, [data, filters]);
  const resetKey = `${filters.q}|${filters.countries.join()}|${filters.type}|${filters.status}`;
  const { page, setPage, pageCount, pageRows } = usePagedBy(listed, resetKey, PAGE_SIZE);

  const columns = React.useMemo<Column<RequirementRow>[]>(() => {
    const today = data?.today ?? "";
    return [
      {
        key: "name",
        label: "Document Name",
        cell: (x) => <span className="text-text-primary">{x.r.name}</span>,
        className: "min-w-[220px]",
      },
      { key: "type", label: "Document Type", cell: (x) => <span className="whitespace-nowrap">{DOCUMENT_TYPE_WORD[x.r.category]}</span> },
      {
        key: "country",
        label: "Country",
        cell: (x) => <span className="whitespace-nowrap">{countriesShortOf(rulesOf(x.r, today).countries)}</span>,
      },
      {
        key: "employee",
        label: "Employee Type",
        cell: (x) => <span className="whitespace-nowrap">{rulesOf(x.r, today).employeeType}</span>,
      },
      { key: "version", label: "Version", cell: (x) => versionWordOf(x.r, today) },
      { key: "status", label: "Status", cell: (x) => <RequirementStatusBadge status={statusOf(x.r, today)} /> },
      {
        key: "use",
        label: "In Use",
        numeric: true,
        cell: (x) =>
          statusOf(x.r, today) === "draft" ? (
            <span className="text-text-tertiary">
              <span aria-hidden>—</span>
              <span className="sr-only">Not published yet</span>
            </span>
          ) : (
            <span className="tabular-nums">{x.usage.signed.toLocaleString("en-US")}</span>
          ),
      },
    ];
  }, [data]);

  if (!data) return <Loading />;

  const editing = edit.id ? (byId.get(edit.id) ?? null) : null;
  const total = data.rows.length;

  return (
    <>
      <PageHeader title={TITLE} meta={SAMPLE} />
      <div className="flex flex-col gap-8">
        <Toolbar filters={filters} onFilters={setFilters} onNew={() => creating.open("1")} />
        {total === 0 ? (
          <div className="flex justify-center py-24">
            <StateCard
              tone="empty"
              icon={<Icon icon={File02Icon} size={32} />}
              title="No requirements yet"
              body="A requirement is a paper new members sign or upload while onboarding."
            />
          </div>
        ) : listed.length > 0 ? (
          <>
            <DataTable<RequirementRow>
              caption="Onboarding requirements"
              columns={columns}
              rows={pageRows}
              rowKey={(x) => x.r.id}
              hrefOf={(x) => requirementHref(x.r.id)}
              rowLabel={(x) => `${x.r.name}, ${STATUS_WORD[statusOf(x.r, data.today)]}, details`}
              menuOf={(x) => (
                <RowMenu
                  label={`Actions for ${x.r.name}`}
                  items={requirementMenuOf(x.r, data.today, {
                    details: () => router.push(requirementHref(x.r.id)),
                    edit: () => edit.open(x.r.id),
                    duplicate: () => actions.duplicate(x.r),
                    history: () => router.push(requirementHref(x.r.id, "tab=history")),
                    unarchive: () => actions.unarchive(x.r),
                    remove: () => actions.askDelete(x),
                  })}
                />
              )}
            />
            <Pager page={page} pageCount={pageCount} onChange={setPage} />
          </>
        ) : (
          <NoResults filters={filters} />
        )}
      </div>

      {creating.id && (
        <RequirementDrawer
          mode={{ kind: "new" }}
          data={data}
          onClose={creating.close}
          onCreated={(id) => router.replace(requirementHref(id))}
        />
      )}
      {editing && <RequirementDrawer key={editing.r.id} mode={{ kind: "edit", row: editing }} data={data} onClose={edit.close} />}
      {actions.dialogs}
    </>
  );
}

function NoResults({ filters }: { filters: RequirementFilters }) {
  const q = filters.q.trim();
  return (
    <div role="status" className="flex justify-center py-24">
      <StateCard
        tone="empty"
        icon={<Icon icon={File02Icon} size={32} />}
        title="No requirements found"
        body={
          q
            ? `Nothing matches “${q}”. Try a different search term, or clear your filters.`
            : "Nothing matches these filters. Try other filters, or clear them."
        }
      />
    </div>
  );
}

function Toolbar({
  filters,
  onFilters,
  onNew,
}: {
  filters: RequirementFilters;
  onFilters: (f: RequirementFilters) => void;
  onNew: () => void;
}) {
  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-center justify-between gap-6 [container-type:inline-size]">
        <SearchInput
          value={filters.q}
          onValueChange={(q) => onFilters({ ...filters, q })}
          onClear={() => onFilters({ ...filters, q: "" })}
          placeholder="Search by requirement name"
          aria-label="Search by requirement name"
          containerClassName="min-w-0 w-full [@container(min-width:560px)]:w-[320px]"
        />
        <div className="flex flex-wrap items-center gap-4">
          <CountryPicker mode="filter" value={filters.countries} onApply={(countries) => onFilters({ ...filters, countries })} />
          <FilterMenu
            name="Employee Type"
            mode="one"
            anyLabel="All"
            options={EMPLOYEE_TYPES}
            value={filters.type}
            onChange={(v) => onFilters({ ...filters, type: (v as EmployeeType | null) ?? null })}
            pickedLabel={(v) => `Employee Type · ${v}`}
          />
          <FilterMenu
            name="Status"
            mode="one"
            anyLabel="All"
            options={STATUS_FILTERS.map((s) => STATUS_WORD[s])}
            value={filters.status ? STATUS_WORD[filters.status] : null}
            onChange={(v) => onFilters({ ...filters, status: (v ? STATUS_OF.get(v) : undefined) ?? (null as RequirementStatus | null) })}
            pickedLabel={(v) => `Status · ${v}`}
          />
          <Button
            type="button"
            hierarchy="primary"
            size="md"
            className={TAP}
            iconLeading={<Icon icon={Add01Icon} size={16} />}
            onClick={onNew}
          >
            New Requirement
          </Button>
        </div>
      </div>
      <Divider />
    </div>
  );
}

function Loading() {
  return (
    <>
      <PageHeader title={TITLE} meta={SAMPLE} />
      <SkeletonRows label="Loading requirements" count={PAGE_SIZE} />
    </>
  );
}
