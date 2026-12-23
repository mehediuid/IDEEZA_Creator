"use client";

// Investor › Contact (Figma Super Admin V2 › Updated Contact, 14618:48630), every frame in the panel's own
// parts — laid out as Service Provider › Documents is: the page header with its one main action (Add
// investor), search and the Figma's two filters, one table (the freelance DataTable with the ⋮ menu on each
// row), 10 a page; while this browser is read, the panel's loading rows (DS Skeleton); nothing at all, the
// DS state card; nothing matching, the Job Posts line.
//
// The filters are the Reports page's family: Investment round and Type of share pick one (Select
// Manufacturer's FilterMenu, the Figma's plain lists). A row opens Investor details over the list
// (?investor=<id>, so Back closes it); its ⋮ menu opens it too, edits or deletes. Add and Edit are one
// drawer (contact-form.tsx); a delete asks first and can be undone from its toast. Prototype only:
// lib/admin/investor-contacts.ts.

import * as React from "react";
import { investorTotalsOf } from "@/lib/admin/investors-data";
import { sampleWords } from "@/lib/admin/words";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { MoreVerticalIcon, PlusSignIcon, UserGroupIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { AvatarLabelGroup, Badge, Button, ConfirmDialog, Menu, Page, PageHeader, SearchInput, Skeleton, StateCard, type MenuItem } from "@/components/ideeza";
import { DataTable, Pager, usePaged, type Column } from "@/components/freelance/kit";
import { FilterMenu } from "@/components/manufacturing/choose/filters";
import { PostToastProvider, usePostToast } from "@/components/innovations/toast";
import type { DayKey } from "@/lib/blog/date-range";
import {
  EMPTY_CONTACT_FORM,
  NO_CONTACT_FILTERS,
  SHARE_TYPES,
  SHARE_WORD,
  contactById,
  contactsOf,
  countWords,
  dayWords,
  filterContacts,
  formOf,
  isContactFiltered,
  moneyWords,
  nextContactId,
  ownershipWords,
  placeWords,
  recordOf,
  roundName,
  roundsOpenedBy,
  roundsWords,
  draftBookOf,
  investorBookOf,
  EMPTY_CONTACTS,
  sampleRecordsOf,
  shareTypesWords,
  withDeleted,
  withRestored,
  withSaved,
  type ContactFilters,
  type ContactForm,
  type InvestorContact,
  type RoundId,
  type ShareType,
} from "@/lib/admin/investor-contacts";
import { adminHref } from "../nav";
import { useToday } from "../dashboard/period";
import { ContactDetails, StatusBadge, VerifiedMark } from "./contact-details";
import { ContactFormDrawer } from "./contact-form";
import { useInvestorContacts } from "./use-investor-contacts";

const TAP = "max-md:min-h-[var(--touch-min)] [@media(pointer:coarse)]:min-h-[var(--touch-min)]";
const CAPTION = "text-sm leading-sm text-text-secondary";

export const CONTACT_HREF = adminHref("investor/contact");
export const CONTACT_TITLE = "Contact list";

export function ContactsPage() {
  return (
    <PostToastProvider>
      <Page>
        <React.Suspense fallback={<Loading />}>
          <Contacts />
        </React.Suspense>
      </Page>
    </PostToastProvider>
  );
}

// ── The table ────────────────────────────────────────────────────────────────

function NameCell({ c }: { c: InvestorContact }) {
  return (
    <AvatarLabelGroup
      initials={c.initials}
      color={c.color}
      supporting={placeWords(c)}
      name={
        <span className="inline-flex items-center gap-3">
          <span className="truncate">{c.name}</span>
          <VerifiedMark c={c} />
        </span>
      }
      className="min-w-[220px] max-w-[280px]"
    />
  );
}

function StatusCell({ c }: { c: InvestorContact }) {
  return (
    <span className="inline-flex flex-col items-end gap-2 [@container(min-width:720px)]:items-start">
      <StatusBadge c={c} />
      {c.closedOn && <span className={`${CAPTION} whitespace-nowrap`}>{`Sold every share ${dayWords(c.closedOn)}`}</span>}
    </span>
  );
}

const COLUMNS: readonly Column<InvestorContact>[] = [
  { key: "name", label: "Investor name", cell: (c) => <NameCell c={c} /> },
  { key: "shares", label: "No. of shares", numeric: true, cell: (c) => <span className="whitespace-nowrap tabular-nums">{countWords(c.shares)}</span> },
  { key: "share", label: "Type of share", cell: (c) => shareTypesWords(c) },
  { key: "amount", label: "Amount", numeric: true, cell: (c) => <span className="whitespace-nowrap tabular-nums">{moneyWords(c.amount)}</span> },
  { key: "ownership", label: "Ownership", numeric: true, cell: (c) => <span className="whitespace-nowrap tabular-nums">{ownershipWords(c.ownership)}</span> },
  { key: "round", label: "Investment round", cell: (c) => <span className="whitespace-nowrap">{roundsWords(c)}</span> },
  { key: "status", label: "Status", cell: (c) => <StatusCell c={c} /> },
];

type RowAction = "details" | "edit" | "delete";

function RowMenu({ c, onAction }: { c: InvestorContact; onAction: (a: RowAction) => void }) {
  const items: MenuItem[] = [
    { id: "details", label: "View details", onSelect: () => onAction("details") },
    { id: "edit", label: "Edit", onSelect: () => onAction("edit") },
    { id: "delete", label: "Delete", danger: true, onSelect: () => onAction("delete") },
  ];
  return (
    <Menu
      label={`Manage ${c.name}`}
      items={items}
      align="end"
      trigger={(props) => (
        <button
          {...props}
          type="button"
          aria-label={`More for ${c.name}`}
          className="inline-flex size-[32px] shrink-0 cursor-pointer items-center justify-center rounded-lg text-text-secondary outline-none hover:bg-bg-subtle hover:text-text-primary focus-visible:ring-2 focus-visible:ring-border-focus max-md:size-[var(--touch-min)] [@media(pointer:coarse)]:size-[var(--touch-min)]"
        >
          <Icon icon={MoreVerticalIcon} size={20} />
        </button>
      )}
    />
  );
}

// ── ?investor=<id> opens Investor details ────────────────────────────────────

/** A row's link pushes ?investor= (Back closes it); closing goes back when this page opened it, else drops
 *  it in place (a link that arrived with it). Documents' ?document= does the same. */
function useInvestorInAddress() {
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams();
  const id = search.get("investor");
  const [seenWithout, setSeenWithout] = React.useState(!id);
  if (!id && !seenWithout) setSeenWithout(true);
  const openedHere = !!id && seenWithout;
  const hrefWith = React.useCallback(
    (investorId: string | null) => {
      const sp = new URLSearchParams(search.toString());
      if (investorId) sp.set("investor", investorId);
      else sp.delete("investor");
      const qs = sp.toString();
      return qs ? `${pathname}?${qs}` : pathname;
    },
    [pathname, search],
  );
  const adding = search.get("add") === "1";
  // Investor Analytics' Quick Start arrives with ?add=1: the drawer opens once and the address drops it.
  React.useEffect(() => {
    if (!adding) return;
    const sp = new URLSearchParams(search.toString());
    sp.delete("add");
    const qs = sp.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }, [adding, pathname, router, search]);
  return {
    id,
    adding,
    hrefWith,
    open: (investorId: string) => router.push(hrefWith(investorId), { scroll: false }),
    close: () => (openedHere ? router.back() : router.replace(hrefWith(null), { scroll: false })),
  };
}

// ── The page ─────────────────────────────────────────────────────────────────

function AddButton({ onClick }: { onClick: () => void }) {
  return (
    <Button type="button" hierarchy="primary" size="md" className={TAP} iconLeading={<Icon icon={PlusSignIcon} size={16} />} onClick={onClick}>
      Add investor
    </Button>
  );
}

const metaOf = (words = "Sample investors") => <Badge tone="neutral">{words}</Badge>;

/** The drawer open: a new investor, or a change to one. */
type Editing = { id: string | null; form: ContactForm };

function Contacts() {
  const today = useToday();
  const { store, update } = useInvestorContacts();
  const address = useInvestorInAddress();
  const toast = usePostToast();
  const [filters, setFilters] = React.useState<ContactFilters>(NO_CONTACT_FILTERS);
  const [editing, setEditing] = React.useState<Editing | null>(null);
  const [deleting, setDeleting] = React.useState<InvestorContact | null>(null);
  const [addSeen, setAddSeen] = React.useState(false);
  if (address.adding && !addSeen) {
    setAddSeen(true);
    setEditing({ id: null, form: EMPTY_CONTACT_FORM });
  }

  const rows = React.useMemo(() => (store && today ? contactsOf(store, today) : []), [store, today]);
  const sampleIds = React.useMemo(() => new Set(today ? sampleRecordsOf(today).map((r) => r.id) : []), [today]);
  const shown = React.useMemo(() => filterContacts(rows, filters), [rows, filters]);
  const { page, setPage, pageCount, pageRows } = usePaged(shown, `${filters.q}|${filters.round}|${filters.share}`);

  if (!store || !today) return <Loading />;
  const sample = sampleWords(rows.length, "investors", investorTotalsOf(today, investorBookOf(store, today)).total);
  const header = <PageHeader title={CONTACT_TITLE} meta={metaOf(sample)} actions={<AddButton onClick={() => setEditing({ id: null, form: EMPTY_CONTACT_FORM })} />} />;

  const details = address.id ? contactById(rows, address.id) : null;
  const othersThan = (id: string | null) => rows.filter((c) => c.id !== id).map((c) => ({ email: c.email, name: c.name }));

  const onSave = (form: ContactForm): boolean => {
    if (!editing) return false;
    const was = editing.id ? contactById(rows, editing.id) : null;
    const id = editing.id ?? nextContactId(store);
    const record = recordOf(form, id, today, was, othersThan(editing.id));
    if (!record || !update((now) => withSaved(now, record, sampleIds))) return false;
    setEditing(null);
    if (!was) {
      // Show the new investor: the list from the top, on the page that holds them.
      const next = contactsOf(withSaved(store, record, sampleIds), today);
      setFilters(NO_CONTACT_FILTERS);
      setPage(Math.floor(Math.max(0, next.findIndex((c) => c.id === id)) / 10) + 1);
      toast(`${record.name} added to the contact list.`);
    } else toast(`${record.name}'s details saved.`);
    return true;
  };

  const onDelete = (c: InvestorContact) => {
    setDeleting(null);
    if (address.id === c.id) address.close();
    if (!update((now) => withDeleted(now, c.id))) return toast("This browser's storage is full, so nothing was deleted.");
    toast(`${c.name} deleted from the contact list.`, () => update((now) => withRestored(now, c.id)));
  };

  const act = (c: InvestorContact, a: RowAction) => {
    if (a === "details") address.open(c.id);
    else if (a === "edit") setEditing({ id: c.id, form: formOf(c) });
    else setDeleting(c);
  };

  return (
    <>
      {header}
      {rows.length === 0 ? (
        <div className="flex justify-center py-32">
          <StateCard
            tone="empty"
            icon={<Icon icon={UserGroupIcon} size={32} />}
            title="No investors yet"
            body="Investors you add show here, with what each one holds."
            action={
              <Button type="button" hierarchy="secondary" size="md" className={TAP} onClick={() => update((now) => ({ ...now, deleted: [] }))}>
                Bring back the samples
              </Button>
            }
          />
        </div>
      ) : (
        <div className="flex flex-col gap-8">
          <Toolbar filters={filters} onFilters={setFilters} today={today} />
          {shown.length > 0 ? (
            <>
              <DataTable<InvestorContact>
                caption="IDEEZA's investors"
                columns={COLUMNS}
                rows={pageRows}
                rowKey={(c) => c.id}
                hrefOf={(c) => address.hrefWith(c.id)}
                linkScroll={false}
                rowLabel={(c) => `${c.name}, ${countWords(c.shares)} shares, ${moneyWords(c.amount)}, ${c.status}, open the details`}
                menuOf={(c) => <RowMenu c={c} onAction={(a) => act(c, a)} />}
              />
              <Pager page={page} pageCount={pageCount} onChange={setPage} />
            </>
          ) : (
            <div role="status" className="flex flex-col items-start gap-4 rounded-xl border border-solid border-border-subtle px-8 py-10">
              <p className="m-0 text-md leading-md text-text-primary">{noMatchWords(filters)}</p>
              {isContactFiltered(filters) && (
                <Button type="button" hierarchy="secondary" size="md" className={TAP} onClick={() => setFilters(NO_CONTACT_FILTERS)}>
                  Show all investors
                </Button>
              )}
            </div>
          )}
        </div>
      )}
      {details && !editing && (
        <ContactDetails
          c={details}
          covered={!!deleting}
          onClose={address.close}
          onEdit={() => setEditing({ id: details.id, form: formOf(details) })}
          onDelete={() => setDeleting(details)}
        />
      )}
      {editing && (
        <ContactFormDrawer
          title={editing.id ? "Edit investor" : "Add investor"}
          submitWords={editing.id ? "Save changes" : "Add investor"}
          initial={editing.form}
          today={today}
          draftBook={(form) => draftBookOf(store ?? EMPTY_CONTACTS, editing.id, form, today)}
          others={othersThan(editing.id)}
          onSave={onSave}
          onClose={() => setEditing(null)}
        />
      )}
      {deleting && (
        <ConfirmDialog open title={`Delete ${deleting.name}?`} confirmLabel="Delete" tone="danger" onConfirm={() => onDelete(deleting)} onCancel={() => setDeleting(null)}>
          {`${deleting.name} leaves the contact list, with their holders and documents. You can undo it right after.`}
        </ConfirmDialog>
      )}
    </>
  );
}

function noMatchWords(f: ContactFilters): string {
  const q = f.q.trim();
  const parts = [f.round !== "all" ? `in ${roundName(f.round)}` : null, f.share !== "all" ? `with ${SHARE_WORD[f.share].toLowerCase()} shares` : null].filter(Boolean);
  if (q) return `No investor called “${q}”${parts.length ? ` ${parts.join(", ")}` : ""}.`;
  return `No investors ${parts.join(", ")}.`;
}

// ── Search and the Figma's two filters ───────────────────────────────────────

function Toolbar({ filters, onFilters, today }: { filters: ContactFilters; onFilters: (f: ContactFilters) => void; today: DayKey }) {
  const set = <K extends keyof ContactFilters>(k: K, v: ContactFilters[K]) => onFilters({ ...filters, [k]: v });
  const rounds = roundsOpenedBy(today);
  const roundOf = new Map(rounds.map((r) => [r.name, r.id] as const));
  const shareOf = new Map(SHARE_TYPES.map((t) => [SHARE_WORD[t], t] as const));
  return (
    // Search on the left, the two chips on the right; narrower, the chips take their own row.
    <div className="flex flex-wrap items-center justify-between gap-6">
      <SearchInput
        value={filters.q}
        onValueChange={(q) => set("q", q)}
        onClear={() => set("q", "")}
        placeholder="Search by investor name"
        aria-label="Search by the investor's or a holder's name"
        containerClassName="min-w-0 w-full [@container(min-width:560px)]:w-[320px]"
      />
      <div className="flex flex-wrap items-center gap-4">
        <FilterMenu
          name="Investment round"
          mode="one"
          anyLabel="All"
          options={rounds.map((r) => r.name)}
          value={filters.round === "all" ? null : roundName(filters.round)}
          onChange={(v) => set("round", (v ? roundOf.get(v) : undefined) ?? ("all" as RoundId | "all"))}
        />
        <FilterMenu
          name="Type of share"
          mode="one"
          anyLabel="All"
          options={SHARE_TYPES.map((t) => SHARE_WORD[t])}
          value={filters.share === "all" ? null : SHARE_WORD[filters.share]}
          onChange={(v) => set("share", (v ? shareOf.get(v) : undefined) ?? ("all" as ShareType | "all"))}
        />
      </div>
    </div>
  );
}

// ── Loading (the panel's loading rows) ───────────────────────────────────────

function Loading() {
  return (
    <>
      <PageHeader title={CONTACT_TITLE} meta={metaOf()} />
      <div aria-busy="true" aria-label="Loading investors" className="flex flex-col gap-8">
        <div className="flex flex-wrap items-center justify-between gap-6">
          <Skeleton className="h-[40px] w-full max-w-[320px] rounded-lg" />
          <Skeleton className="h-[40px] w-full max-w-[320px] rounded-lg" />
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
