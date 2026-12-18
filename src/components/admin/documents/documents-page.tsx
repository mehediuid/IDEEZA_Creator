"use client";

// Service Provider › Documents (Figma Super Admin V2 › Ducuments, 2065:73222), every frame in the
// panel's own parts — laid out as User Management is: the page header with its one main action (Send
// New Documents), search and the Figma's three filters, one table (the freelance DataTable with the ⋮
// menu on each row), 10 a page; while this browser is read, the panel's loading rows (DS Skeleton);
// nothing at all, the DS state card; nothing matching, the Job Posts line.
//
// The filters are the Reports page's family: Service provider type and Owner pick one (Select
// Manufacturer's FilterMenu, the Figma's plain lists), Date is the Blog list's calendar. The Figma's row
// hover is the table's own.
//
// A row opens what was sent over the list (?document=<id>, so Back closes it); its ⋮ menu opens it too,
// or sends more documents to the same provider. The send dialog starts empty from the header and filled
// with the provider from a row. Prototype only: lib/admin/documents.ts.
//
// Investor › Documents is this page for investors (components/admin/investors/documents-page.tsx): the
// list, its filters and dialogs take a `DocPage` — who it sends to, in its words, its store and its rows.

import * as React from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { File02Icon, MoreVerticalIcon, PlusSignIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { AvatarLabelGroup, Badge, Button, Menu, Page, PageHeader, SearchInput, Skeleton, StateCard, type MenuItem } from "@/components/ideeza";
import { DataTable, Pager, usePaged, type Column } from "@/components/freelance/kit";
import { FilterMenu } from "@/components/manufacturing/choose/filters";
import { DateRangeFilter } from "@/components/blog/list/date-range-filter";
import { PostToastProvider, usePostToast } from "@/components/innovations/toast";
import { rangeLabel } from "@/lib/blog/date-range";
import {
  EMPTY_SEND,
  NO_DOC_FILTERS,
  OWNERS,
  OWNER_WORD,
  filesWords,
  filterSends,
  isFiltered,
  momentWords,
  nextIdOf,
  plural,
  sendFormFor,
  sendOf,
  sendsOf,
  sentOf,
  type AdminDocumentsStore,
  type DocFilters,
  type DocumentSend,
  type Owner,
  type ProviderKind,
  type SendForm,
} from "@/lib/admin/documents";
import { adminHref } from "../nav";
import { DocumentDetails, PROVIDER_WORDS, SendDocumentsDialog, type DocWords } from "./document-dialogs";
import { useAdminDocuments, type AdminDocumentsApi } from "./use-admin-documents";

const TAP = "max-md:min-h-[var(--touch-min)] [@media(pointer:coarse)]:min-h-[var(--touch-min)]";
const CAPTION = "text-sm leading-sm text-text-secondary";

export const DOCUMENTS_HREF = adminHref("service-provider/documents");
export const DOCUMENTS_TITLE = "Documents";

/** A Documents page: who it sends to (the dialogs' words), the rest of its words, and its sends. */
export type DocPage<K extends string> = DocWords<K> & {
  /** The table's name for screen readers. */
  caption: string;
  /** The empty page's line. */
  emptyBody: string;
  /** The search field's name for screen readers. */
  searchLabel: string;
  /** "to a freelancer", for "No documents sent to a freelancer". */
  toWords: (k: K) => string;
  /** A new send's id starts with it. */
  idPrefix: string;
  /** Every send on the page, newest first, from what this browser keeps. */
  rows: (store: AdminDocumentsStore<K>) => DocumentSend<K>[];
};

/** Service Provider › Documents. */
export const PROVIDER_PAGE: DocPage<ProviderKind> = {
  ...PROVIDER_WORDS,
  caption: "Documents sent to service providers",
  emptyBody: "Documents you send to freelancers and manufacturers show here.",
  searchLabel: "Search by the service provider's name or email",
  toWords: (k) => `to a ${PROVIDER_WORDS.kindWord(k).toLowerCase()}`,
  idPrefix: "doc",
  rows: (store) => sendsOf(store),
};

export function DocumentsPage() {
  return (
    <DocumentsShell>
      <ProviderDocuments />
    </DocumentsShell>
  );
}

function ProviderDocuments() {
  return <DocumentsList page={PROVIDER_PAGE} api={useAdminDocuments()} />;
}

/** The page's frame: its toasts, and the loading rows while the address is read. */
export function DocumentsShell({ children }: { children: React.ReactNode }) {
  return (
    <PostToastProvider>
      <Page>
        <React.Suspense fallback={<DocumentsLoading />}>{children}</React.Suspense>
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

/** The Figma's columns: name, E-mail, type, Owner, Attachment, Date. */
function columnsOf<K extends string>(page: DocPage<K>): Column<DocumentSend<K>>[] {
  return [
    {
      key: "name",
      label: page.nameLabel,
      cell: (s) => <AvatarLabelGroup initials={s.initials} color={s.color} name={<span className="truncate">{s.name}</span>} className="max-w-[240px]" />,
    },
    { key: "email", label: "E-mail", cell: (s) => <span className="block max-w-[240px] truncate">{s.email}</span> },
    { key: "kind", label: page.kindLabel, cell: (s) => page.kindWord(s.kind) },
    { key: "owner", label: "Owner", cell: (s) => OWNER_WORD[s.owner], hideStacked: true },
    { key: "files", label: "Attachment", cell: (s) => <span className="whitespace-nowrap">{filesWords(s)}</span> },
    { key: "at", label: "Date", cell: (s) => <DateCell at={s.at} /> },
  ];
}

type RowAction = "details" | "more";

function RowMenu<K extends string>({ s, onAction }: { s: DocumentSend<K>; onAction: (a: RowAction) => void }) {
  const items: MenuItem[] = [
    { id: "details", label: "View documents", onSelect: () => onAction("details") },
    { id: "more", label: "Send more documents", onSelect: () => onAction("more") },
  ];
  return (
    <Menu
      label={`Manage what was sent to ${s.name}`}
      items={items}
      align="end"
      trigger={(props) => (
        <button
          {...props}
          type="button"
          aria-label={`More for what was sent to ${s.name}`}
          className="inline-flex size-[32px] shrink-0 cursor-pointer items-center justify-center rounded-lg text-text-secondary outline-none hover:bg-bg-subtle hover:text-text-primary focus-visible:ring-2 focus-visible:ring-border-focus max-md:size-[var(--touch-min)] [@media(pointer:coarse)]:size-[var(--touch-min)]"
        >
          <Icon icon={MoreVerticalIcon} size={20} />
        </button>
      )}
    />
  );
}

// ── ?document=<id> opens what was sent ───────────────────────────────────────

/** A row's link pushes ?document= (Back closes it); closing goes back when this page opened it, else
 *  drops it in place (a link that arrived with it). Reports' ?report= does the same. */
function useDocumentInAddress() {
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams();
  const id = search.get("document");
  const [seenWithout, setSeenWithout] = React.useState(!id);
  if (!id && !seenWithout) setSeenWithout(true);
  const openedHere = !!id && seenWithout;
  const hrefWith = React.useCallback(
    (docId: string | null) => {
      const sp = new URLSearchParams(search.toString());
      if (docId) sp.set("document", docId);
      else sp.delete("document");
      const qs = sp.toString();
      return qs ? `${pathname}?${qs}` : pathname;
    },
    [pathname, search],
  );
  const sending = search.get("send") === "1";
  // Investor Analytics' Quick Start arrives with ?send=1: the dialog opens once and the address drops it.
  React.useEffect(() => {
    if (!sending) return;
    const sp = new URLSearchParams(search.toString());
    sp.delete("send");
    const qs = sp.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }, [sending, pathname, router, search]);
  return {
    id,
    sending,
    hrefWith,
    open: (docId: string) => router.push(hrefWith(docId), { scroll: false }),
    close: () => (openedHere ? router.back() : router.replace(hrefWith(null), { scroll: false })),
  };
}

// ── The page ─────────────────────────────────────────────────────────────────

function SendButton({ onClick }: { onClick: () => void }) {
  return (
    <Button type="button" hierarchy="primary" size="md" className={TAP} iconLeading={<Icon icon={PlusSignIcon} size={16} />} onClick={onClick}>
      Send New Documents
    </Button>
  );
}

const META = <Badge tone="neutral">Sample documents</Badge>;

/** The list, its filters and dialogs, for one Documents page. `api`: the page's store, null `store` while
 *  it is read; `rows` null while anything else the page needs is (Investor › Documents' today). */
export function DocumentsList<K extends string>({ page: doc, api }: { page: DocPage<K>; api: AdminDocumentsApi<K> }) {
  const { store, addSent } = api;
  const address = useDocumentInAddress();
  const toast = usePostToast();
  const [filters, setFilters] = React.useState<DocFilters<K>>(NO_DOC_FILTERS);
  /** The send dialog and what it starts with: empty from the header, the provider from a row. */
  const [sending, setSending] = React.useState<SendForm<K> | null>(null);
  const [sendSeen, setSendSeen] = React.useState(false);
  if (address.sending && !sendSeen) {
    setSendSeen(true);
    setSending(EMPTY_SEND);
  }

  const rows = React.useMemo(() => (store ? doc.rows(store) : []), [store, doc]);
  const columns = React.useMemo(() => columnsOf(doc), [doc]);
  const shown = React.useMemo(() => filterSends(rows, filters), [rows, filters]);
  const { page, setPage, pageCount, pageRows } = usePaged(shown, `${filters.q}|${filters.kind}|${filters.owner}|${filters.range ? rangeLabel(filters.range) : ""}`);

  const header = <PageHeader title={DOCUMENTS_TITLE} meta={META} actions={<SendButton onClick={() => setSending(EMPTY_SEND)} />} />;
  if (!store) return <DocumentsLoading />;

  const details = address.id ? sendOf(rows, address.id) : null;

  const onSend = (form: SendForm<K>): boolean => {
    const record = sentOf(form, nextIdOf(rows, doc.idPrefix), Date.now());
    if (!record || !addSent(record)) return false;
    setSending(null);
    setFilters(NO_DOC_FILTERS);
    setPage(1);
    toast(`${plural(record.files.length, "document")} sent to ${record.email}.`);
    return true;
  };

  const act = (s: DocumentSend<K>, a: RowAction) => (a === "details" ? address.open(s.id) : setSending(sendFormFor(s)));

  return (
    <>
      {header}
      {rows.length === 0 ? (
        <div className="flex justify-center py-32">
          <StateCard tone="empty" icon={<Icon icon={File02Icon} size={32} />} title="No documents sent yet" body={doc.emptyBody} />
        </div>
      ) : (
        <div className="flex flex-col gap-8">
          <Toolbar page={doc} filters={filters} onFilters={setFilters} />
          {shown.length > 0 ? (
            <>
              <DataTable<DocumentSend<K>>
                caption={doc.caption}
                columns={columns}
                rows={pageRows}
                rowKey={(s) => s.id}
                hrefOf={(s) => address.hrefWith(s.id)}
                linkScroll={false}
                rowLabel={(s) => `${s.name}, ${doc.kindWord(s.kind)}, ${filesWords(s)}, ${momentWords(s.at).day}, open the documents`}
                menuOf={(s) => <RowMenu s={s} onAction={(a) => act(s, a)} />}
              />
              <Pager page={page} pageCount={pageCount} onChange={setPage} />
            </>
          ) : (
            <div role="status" className="flex flex-col items-start gap-4 rounded-xl border border-solid border-border-subtle px-8 py-10">
              <p className="m-0 text-md leading-md text-text-primary">{noMatchWords(doc, filters)}</p>
              {isFiltered(filters) && (
                <Button type="button" hierarchy="secondary" size="md" className={TAP} onClick={() => setFilters(NO_DOC_FILTERS)}>
                  Show all documents
                </Button>
              )}
            </div>
          )}
        </div>
      )}
      {details && !sending && (
        <DocumentDetails<K>
          words={doc}
          s={details}
          onClose={address.close}
          onSendMore={() => {
            address.close();
            setSending(sendFormFor(details));
          }}
        />
      )}
      {sending && <SendDocumentsDialog<K> words={doc} initial={sending} onSend={onSend} onClose={() => setSending(null)} />}
    </>
  );
}

function noMatchWords<K extends string>(doc: DocPage<K>, f: DocFilters<K>): string {
  const q = f.q.trim();
  const parts = [
    f.kind !== "all" ? doc.toWords(f.kind) : null,
    f.owner !== "all" ? `with the owner ${OWNER_WORD[f.owner]}` : null,
    f.range ? `sent ${rangeLabel(f.range)}` : null,
  ].filter(Boolean);
  if (q) return `No documents sent to “${q}”${parts.length ? ` ${parts.join(", ")}` : ""}.`;
  return `No documents sent ${parts.join(", ")}.`;
}

// ── Search and the Figma's three filters ─────────────────────────────────────

const OWNER_OF = new Map(OWNERS.map((o) => [OWNER_WORD[o], o] as const));

function Toolbar<K extends string>({ page, filters, onFilters }: { page: DocPage<K>; filters: DocFilters<K>; onFilters: (f: DocFilters<K>) => void }) {
  const set = <F extends keyof DocFilters<K>>(k: F, v: DocFilters<K>[F]) => onFilters({ ...filters, [k]: v });
  const kindOf = new Map(page.kinds.map((k) => [page.kindWord(k), k] as const));
  return (
    // Search on the left, the three chips on the right; narrower, the chips take their own row.
    <div className="flex flex-wrap items-center justify-between gap-6">
      <SearchInput
        value={filters.q}
        onValueChange={(q) => set("q", q)}
        onClear={() => set("q", "")}
        placeholder="Search by name or email"
        aria-label={page.searchLabel}
        containerClassName="min-w-0 w-full [@container(min-width:560px)]:w-[320px]"
      />
      <div className="flex flex-wrap items-center gap-4">
        <FilterMenu
          name={page.kindLabel}
          mode="one"
          anyLabel="All"
          options={page.kinds.map((k) => page.kindWord(k))}
          value={filters.kind === "all" ? null : page.kindWord(filters.kind)}
          onChange={(v) => set("kind", (v ? kindOf.get(v) : undefined) ?? ("all" as K | "all"))}
        />
        <FilterMenu
          name="Owner"
          mode="one"
          anyLabel="All"
          options={OWNERS.map((o) => OWNER_WORD[o])}
          value={filters.owner === "all" ? null : OWNER_WORD[filters.owner]}
          onChange={(v) => set("owner", (v ? OWNER_OF.get(v) : undefined) ?? ("all" as Owner | "all"))}
        />
        <DateRangeFilter value={filters.range} onChange={(r) => set("range", r)} />
      </div>
    </div>
  );
}

// ── Loading (the panel's loading rows) ───────────────────────────────────────

export function DocumentsLoading() {
  return (
    <>
      <PageHeader title={DOCUMENTS_TITLE} meta={META} />
      <div aria-busy="true" aria-label="Loading documents" className="flex flex-col gap-8">
        <div className="flex flex-wrap items-center justify-between gap-6">
          <Skeleton className="h-[40px] w-full max-w-[320px] rounded-lg" />
          <Skeleton className="h-[40px] w-full max-w-[480px] rounded-lg" />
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
