"use client";

// Blockchain Network › Collections (Figma Super Admin V2 › "Collection" 2362:11528: the list 2347:40561,
// its row menu 2341:165958, Add New Collection 2344:8961 … 2347:39171, Edit Collection 13394:42958, the
// delete confirm 13394:44150, Collections Details 2351:15638), in the panel's own parts:
// - Header: "Collections", how many, "Sample collections", "Add New Collection" (the page's one brand
//   fill; collection-form.tsx).
// - "Search by collection name".
// - The table (freelance DataTable): Name (its first picture, or a quiet tile when it has none) ·
//   Blockchain Name · Blockchain ID (the network's chain id; the Figma's were colour codes) · Type ·
//   Collection Address (short, in the link ink, with its copy; never a link to an explorer) · ⋮ (View
//   Details · Edit · Delete, danger; Delete greyed with why while it holds anything). 13 a page.
// - A row opens Collection Details (?collection=<id>, Back closes): Collection Name, Contract Address,
//   Blockchain Name, Blockchain ID, Type, Collection Description, Collection Image (every picture).
// - Delete asks first ("Delete Collection?", naming it). Every change is said in a toast with Undo.
// - DS Skeleton rows while the browser is read; the no-match line with Clear search; a DS StateCard
//   when there are none at all (the Figma draws no blank frame).
// Samples (lib/admin/chains.ts): the creator side's own collections, IDEEZA's Part and Component ones and
// the Presell collections campaigns sell from, Prototype only.

import * as React from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Album02Icon, Delete02Icon, PlusSignIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Badge, Button, ConfirmDialog, ModalFrame, Page, PageHeader, SearchInput, Skeleton, StateCard } from "@/components/ideeza";
import { DataTable, Facts, Pager, type Column } from "@/components/freelance/kit";
import { PostToastProvider, usePostToast } from "@/components/innovations/toast";
import {
  COLLECTION_TYPE_WORD,
  EMPTY_COLLECTION_DRAFT,
  collectionOfDraft,
  draftOfCollection,
  holdingsWords,
  holdsAnything,
  withCollection,
  withoutCollection,
  type AdminCollection,
  type ChainNetwork,
  type CollectionDraft,
  type CollectionsStore,
} from "@/lib/admin/chains";
import { useToday } from "../dashboard/period";
import { CopyAddress, RowMenu, TAP, collectionHeldWords, nowMs, collectionHoldingsOf, usePagedBy } from "./chain-parts";
import { CollectionFormDialog } from "./collection-form";
import { useCampaigns, useCollections, useNetworks, useUtility } from "./use-chain-stores";

const TITLE = "Collections";
const HEADER_META = <Badge tone="neutral">Sample collections</Badge>;
/** The Figma's 13 rows a page. */
const PAGE_SIZE = 13;
const FULL = "This browser's storage is full, so the change wasn't kept.";

export function CollectionsPage() {
  return (
    <PostToastProvider>
      <Page>
        <React.Suspense fallback={<Loading />}>
          <Collections />
        </React.Suspense>
      </Page>
    </PostToastProvider>
  );
}

type Shown = AdminCollection & { network: ChainNetwork | null };
type Open = { kind: "add" } | { kind: "edit"; id: string } | { kind: "delete"; id: string } | null;

function Thumb({ c }: { c: AdminCollection }) {
  return c.images[0] ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={c.images[0]} alt="" className="h-[32px] w-[40px] shrink-0 rounded-sm object-cover" />
  ) : (
    <span aria-hidden className="inline-flex h-[32px] w-[40px] shrink-0 items-center justify-center rounded-sm bg-bg-subtle text-text-tertiary">
      <Icon icon={Album02Icon} size={16} />
    </span>
  );
}

const COLUMNS: readonly Column<Shown>[] = [
  {
    key: "name",
    label: "Name",
    cell: (c) => (
      <span className="flex min-w-[200px] items-center gap-4">
        <Thumb c={c} />
        <span className="min-w-0">{c.name}</span>
      </span>
    ),
  },
  { key: "network", label: "Blockchain Name", cell: (c) => <span className="whitespace-nowrap">{c.network?.name ?? "A deleted network"}</span> },
  { key: "chainId", label: "Blockchain ID", cell: (c) => <span className="tabular-nums">{c.network?.chainId ?? "—"}</span> },
  { key: "type", label: "Type", cell: (c) => COLLECTION_TYPE_WORD[c.type] },
  { key: "address", label: "Collection Address", cell: (c) => <CopyAddress address={c.address} what={`${c.name} collection address`} tone="link" /> },
];

function Collections() {
  const today = useToday();
  const toast = usePostToast();
  const collections = useCollections();
  const networks = useNetworks();
  const utility = useUtility();
  const campaigns = useCampaigns();
  const open = useCollectionInAddress();
  const [q, setQ] = React.useState("");
  const [act, setAct] = React.useState<Open>(null);

  const rows = React.useMemo<Shown[] | null>(
    () => (collections.rows && networks.rows ? collections.rows.map((c) => ({ ...c, network: networks.rows!.find((n) => n.id === c.networkId) ?? null })) : null),
    [collections.rows, networks.rows],
  );
  const listed = React.useMemo(() => {
    const s = q.trim().toLowerCase();
    return rows ? rows.filter((c) => !s || c.name.toLowerCase().includes(s)) : [];
  }, [rows, q]);
  const { page, setPage, pageCount, pageRows } = usePagedBy(listed, PAGE_SIZE, q);

  if (!rows || !today || !utility.rows || !campaigns.rows || !networks.rows) return <Loading />;

  const ctx = { today, utility: utility.rows, campaigns: campaigns.rows };
  const holdsOf = (c: AdminCollection) => collectionHoldingsOf(c, ctx);
  const byId = (id: string) => rows.find((c) => c.id === id) ?? null;

  const change = (fn: (s: CollectionsStore) => CollectionsStore, words: string): boolean => {
    const before = collections.store;
    if (!before) return false;
    if (!collections.update(fn)) {
      toast(FULL);
      return false;
    }
    toast(words, () => {
      collections.restore(before);
    });
    return true;
  };

  const editing = act?.kind === "edit" ? byId(act.id) : null;
  const deleting = act?.kind === "delete" ? byId(act.id) : null;
  const details = open.id ? byId(open.id) : null;
  const close = () => setAct(null);

  const menuOf = (c: Shown) => {
    const h = holdsOf(c);
    const held = holdsAnything(h) ? collectionHeldWords(h, "it can't be deleted") : null;
    return (
      <RowMenu
        label={`Actions for ${c.name}`}
        items={[
          { id: "details", label: "View Details", onSelect: () => open.open(c.id) },
          { id: "edit", label: "Edit", onSelect: () => setAct({ kind: "edit", id: c.id }) },
          { id: "delete", label: "Delete", danger: !held, disabled: !!held, hint: held ?? undefined, onSelect: () => setAct({ kind: "delete", id: c.id }) },
        ]}
      />
    );
  };

  const save = (d: CollectionDraft): boolean => {
    const c = collectionOfDraft(d, editing, nowMs());
    const ok = change((s) => withCollection(s, c), editing ? `Changes to ${c.name} are saved.` : `${c.name} is added.`);
    if (ok) close();
    return ok;
  };

  const editHolds = editing ? holdsOf(editing) : null;
  const add = (
    <Button type="button" hierarchy="primary" size="md" className={TAP} iconLeading={<Icon icon={PlusSignIcon} size={16} />} onClick={() => setAct({ kind: "add" })}>
      Add New Collection
    </Button>
  );

  return (
    <>
      <PageHeader title={TITLE} description={rows.length ? `${rows.length} ${rows.length === 1 ? "collection" : "collections"}` : undefined} meta={HEADER_META} actions={add} />
      {rows.length === 0 ? (
        <div className="flex justify-center py-24">
          <StateCard tone="empty" icon={<Icon icon={Album02Icon} size={32} />} title="No collections found" body="Please add a new collection: projects, parts, components and presell drops are minted into one." />
        </div>
      ) : (
        <div className="flex flex-col gap-8">
          <div className="[container-type:inline-size]">
            <SearchInput
              value={q}
              onValueChange={setQ}
              onClear={() => setQ("")}
              placeholder="Search by collection name"
              aria-label="Search by collection name"
              containerClassName="min-w-0 w-full [@container(min-width:560px)]:w-[320px]"
            />
          </div>
          {listed.length > 0 ? (
            <>
              <DataTable<Shown>
                caption="Collections"
                columns={COLUMNS}
                rows={pageRows}
                rowKey={(c) => c.id}
                hrefOf={(c) => open.hrefWith(c.id)}
                linkScroll={false}
                rowLabel={(c) => `${c.name}, ${COLLECTION_TYPE_WORD[c.type]}, ${c.network?.name ?? "a deleted network"}, details`}
                menuOf={menuOf}
              />
              <Pager page={page} pageCount={pageCount} onChange={setPage} />
            </>
          ) : (
            <div role="status" className="flex flex-col items-start gap-4 rounded-xl border border-solid border-border-subtle px-8 py-10">
              <p className="m-0 text-md leading-md text-text-primary">{`No collections match “${q.trim()}”.`}</p>
              <Button type="button" hierarchy="secondary" size="md" className={TAP} onClick={() => setQ("")}>
                Clear search
              </Button>
            </div>
          )}
        </div>
      )}

      {details && <CollectionDetails c={details} covered={!!act} onClose={open.close} />}
      {(act?.kind === "add" || editing) && (
        <CollectionFormDialog
          key={editing?.id ?? "add"}
          initial={editing ? draftOfCollection(editing) : EMPTY_COLLECTION_DRAFT}
          editing={editing}
          rows={rows}
          networks={networks.rows}
          locked={editHolds && holdsAnything(editHolds) ? `It holds ${holdingsWords(editHolds)}` : null}
          onSave={save}
          onClose={close}
        />
      )}
      <ConfirmDialog
        open={!!deleting}
        title="Delete Collection?"
        confirmLabel="Yes, Proceed"
        tone="danger"
        icon={Delete02Icon}
        onConfirm={() => {
          if (!deleting || holdsAnything(holdsOf(deleting))) return close();
          if (change((s) => withoutCollection(s, deleting.id), `${deleting.name} is deleted.`)) {
            close();
            if (open.id === deleting.id) open.close();
          }
        }}
        onCancel={close}
      >
        {deleting ? `Are you sure you want to delete ${deleting.name} from your collection list?` : ""}
      </ConfirmDialog>
    </>
  );
}

// ── Collection Details ───────────────────────────────────────────────────────

function CollectionDetails({ c, covered, onClose }: { c: Shown; covered: boolean; onClose: () => void }) {
  return (
    <ModalFrame open onClose={onClose} title="Collection Details" size="sm" sheet covered={covered}>
      <div className="flex flex-col gap-8 rounded-xl border border-solid border-border-subtle px-8 py-8">
        <Facts
          rows={[
            ["Collection Name", c.name],
            ["Contract Address", <CopyAddress key="a" address={c.address} what={`${c.name} contract address`} />],
            ["Blockchain Name", c.network?.name ?? "A deleted network"],
            ["Blockchain ID", <span key="i" className="tabular-nums">{c.network?.chainId ?? "—"}</span>],
            ["Type", COLLECTION_TYPE_WORD[c.type]],
          ]}
        />
        <div className="flex flex-col gap-3">
          <h3 className="m-0 text-md font-semibold leading-md text-text-primary">Collection Description</h3>
          <p className="m-0 whitespace-pre-line text-md font-regular leading-md text-text-secondary">{c.description || "No description yet."}</p>
        </div>
        <div className="flex flex-col gap-3">
          <h3 className="m-0 text-md font-semibold leading-md text-text-primary">Collection Image</h3>
          {c.images.length === 0 ? (
            <p className="m-0 text-md font-regular leading-md text-text-secondary">No pictures yet.</p>
          ) : (
            <ul role="list" className={`m-0 grid list-none gap-4 p-0 ${c.images.length === 1 ? "grid-cols-1" : "grid-cols-2"}`}>
              {c.images.map((src, i) => (
                <li key={`${i}-${src.slice(-16)}`}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={src} alt={`${c.name}, picture ${i + 1}`} className="h-[116px] w-full rounded-lg object-cover" />
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </ModalFrame>
  );
}

// ── The open collection in the address ───────────────────────────────────────

/** ?collection=<id> opens Collection Details (Back closes it); closing goes back when this page opened
 *  it, else drops it in place (Withdraw Request's useRequestInAddress). */
function useCollectionInAddress() {
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams();
  const id = search.get("collection");
  const [seenWithout, setSeenWithout] = React.useState(!id);
  if (!id && !seenWithout) setSeenWithout(true);
  const openedHere = !!id && seenWithout;
  const hrefWith = (cid: string | null) => {
    const sp = new URLSearchParams(search.toString());
    if (cid) sp.set("collection", cid);
    else sp.delete("collection");
    const qs = sp.toString();
    return qs ? `${pathname}?${qs}` : pathname;
  };
  return {
    id,
    hrefWith,
    open: (cid: string) => router.push(hrefWith(cid), { scroll: false }),
    close: () => (openedHere ? router.back() : router.replace(hrefWith(null), { scroll: false })),
  };
}

function Loading() {
  return (
    <>
      <PageHeader title={TITLE} meta={HEADER_META} />
      <div aria-busy="true" aria-label="Loading collections" className="flex flex-col gap-8">
        <Skeleton className="h-[40px] w-full max-w-[320px] rounded-lg" />
        <div className="flex flex-col gap-5 rounded-xl border border-solid border-border px-8 py-8">
          {Array.from({ length: 8 }, (_, i) => (
            <Skeleton key={i} className="h-[20px] w-full rounded-md" />
          ))}
        </div>
      </div>
    </>
  );
}
