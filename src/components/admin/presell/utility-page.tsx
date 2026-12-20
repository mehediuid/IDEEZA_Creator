"use client";

// Products › Utility Project (Figma Super Admin V2 › "Utility project", 13402:114495: the card grid 2390:83387,
// a card's ⋮ menu 13402:113722, the picture viewer "Task View" 2390:86794), in the panel's own parts:
// - Header "Utility Project" (the sidebar's casing; the Figma's title read "Utility project"), "Sample
//   projects", Create Project (the page's one brand fill); search by project (its name or its products').
// - A grid of cards (3 a row from 1280, 2 from 768, 1 below), 9 a page: the picture with the Figma's
//   "Utility NFT" pill (top right) and a dot for each picture (bottom centre; a dot shows that picture,
//   ← → move between them), the project's name, its products ("2 Products"), and ⋮.
// - ⋮: Edit Project · Share To Social Media · Add App (held: it comes with the App Builder) · Delete
//   Project (danger; held with why while a Scheduled or Ongoing campaign is selling its collection). The
//   Figma's hidden "Share To Newsfeed" row is left out, as the Figma hides it.
// - The picture opens the viewer (a DS ModalFrame): the picture large, ‹ › between pictures, ✕, and the
//   Figma's "Edit project" at its top right.
// - Share To Social Media: Copy link and the creator side's networks (Facebook, LinkedIn, X, WhatsApp),
//   each sharing IDEEZA's home address with "<name>, a Utility NFT on IDEEZA".
// - Create / Edit opens the drawer (utility-form.tsx); Delete asks first; every change is said in a toast
//   with Undo. DS Skeleton cards while it loads; a no-match line with Clear search; a DS StateCard with
//   Create Project when there is none.

import * as React from "react";
import { ArrowLeft01Icon, ArrowRight01Icon, Delete02Icon, Link01Icon, PencilEdit02Icon, PlusSignIcon, Share08Icon, SlidersVerticalIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Badge, Button, ConfirmDialog, IconButton, ModalFrame, Page, PageHeader, SearchInput, Skeleton, StateCard, buttonVariants, type MenuItem } from "@/components/ideeza";
import { Pager } from "@/components/freelance/kit";
import { PostToastProvider, usePostToast } from "@/components/innovations/toast";
import { SHARE_NETWORKS, shareIntentUrl } from "@/lib/innovations/share-links";
import { collectionById } from "@/lib/admin/chains";
import { filterUtility, productsWords, sellingCampaignOf, withUtility, withoutUtility, type UtilityProject } from "@/lib/admin/presell";
import { cn } from "@/lib/utils";
import { useCampaigns, useCollections, useNetworks, useNow, useUtility } from "../chain/use-chain-stores";
import { DotsMenu, TAP, UTILITY_PER_PAGE, usePagedBy } from "./presell-parts";
import { UtilityFormDrawer } from "./utility-form";

const TITLE = "Utility Project";
const HEADER_META = <Badge tone="neutral">Sample projects</Badge>;
const GRID = "grid grid-cols-1 gap-8 md:grid-cols-2 xl:grid-cols-3";

export const ADD_APP_HINT = "Comes next: the App Builder";
export const shareWordsOf = (name: string) => `${name}, a Utility NFT on IDEEZA`;

export function UtilityPage() {
  return (
    <PostToastProvider>
      <Page>
        <Utility />
      </Page>
    </PostToastProvider>
  );
}

type Open = { kind: "form"; id: string | null } | { kind: "view"; id: string; at: number } | { kind: "share"; id: string } | { kind: "delete"; id: string } | null;

function Utility() {
  const toast = usePostToast();
  const now = useNow();
  const api = useUtility();
  const nets = useNetworks().rows;
  const cols = useCollections().rows;
  const campaigns = useCampaigns().rows;
  const [q, setQ] = React.useState("");
  const [open, setOpen] = React.useState<Open>(null);

  const rows = api.rows;
  const listed = React.useMemo(() => (rows ? filterUtility(rows, q) : []), [rows, q]);
  const { page, setPage, pageCount, pageRows } = usePagedBy(listed, UTILITY_PER_PAGE, q);

  if (!rows || !api.store || !nets || !cols || !campaigns || now === null) return <Loading />;

  const target = open && "id" in open && open.id ? (rows.find((u) => u.id === open.id) ?? null) : null;
  const close = () => setOpen(null);
  const sellingOf = (u: UtilityProject) => sellingCampaignOf(u.collectionId, campaigns, now);

  const remove = () => {
    if (!target || !api.store) return close();
    const before = api.store;
    if (!api.update((s) => withoutUtility(s, target.id))) {
      toast("This browser's storage is full, so the change wasn't kept.");
      return close();
    }
    close();
    toast(`${target.name} is deleted.`, () => {
      api.restore(before);
    });
  };

  const createButton = (hierarchy: "primary" | "secondary") => (
    <Button type="button" hierarchy={hierarchy} size="md" className={TAP} iconLeading={<Icon icon={PlusSignIcon} size={16} />} onClick={() => setOpen({ kind: "form", id: null })}>
      Create Project
    </Button>
  );

  return (
    <>
      <PageHeader
        title={TITLE}
        description={rows.length ? `${rows.length} ${rows.length === 1 ? "project" : "projects"} sold as Utility NFTs` : undefined}
        meta={HEADER_META}
        actions={rows.length ? createButton("primary") : undefined}
      />
      {rows.length === 0 ? (
        <div className="flex justify-center rounded-xl border border-solid border-border-subtle px-8 py-32">
          <StateCard
            tone="empty"
            icon={<Icon icon={SlidersVerticalIcon} size={32} />}
            title="No Utility Projects yet"
            body="Create a project to sell it as a Utility NFT in a Presell collection's campaign."
            action={createButton("secondary")}
          />
        </div>
      ) : (
        <div className="flex flex-col gap-8">
          <SearchInput
            value={q}
            onValueChange={setQ}
            onClear={() => setQ("")}
            placeholder="Search by project"
            aria-label="Search by project or product name"
            containerClassName="min-w-0 w-full md:w-[320px]"
          />
          {listed.length > 0 ? (
            <>
              <ul role="list" aria-label="Utility Projects" className={cn("m-0 list-none p-0", GRID)}>
                {pageRows.map((u) => (
                  <li key={u.id} className="min-w-0">
                    <UtilityCard
                      u={u}
                      held={sellingOf(u)?.name ?? null}
                      onView={(at) => setOpen({ kind: "view", id: u.id, at })}
                      onEdit={() => setOpen({ kind: "form", id: u.id })}
                      onShare={() => setOpen({ kind: "share", id: u.id })}
                      onDelete={() => setOpen({ kind: "delete", id: u.id })}
                    />
                  </li>
                ))}
              </ul>
              <Pager page={page} pageCount={pageCount} onChange={setPage} />
            </>
          ) : (
            <div role="status" className="flex flex-col items-start gap-4 rounded-xl border border-solid border-border-subtle px-8 py-10">
              <p className="m-0 text-md leading-md text-text-primary">{`No Utility Projects match “${q.trim()}”. Search by a project's name or one of its products.`}</p>
              <Button type="button" hierarchy="secondary" size="md" className={TAP} onClick={() => setQ("")}>
                Clear search
              </Button>
            </div>
          )}
        </div>
      )}

      {open?.kind === "form" && (
        <UtilityFormDrawer
          editing={target}
          rows={rows}
          networks={nets}
          collections={cols}
          campaigns={campaigns}
          now={now}
          onSave={(u) => {
            const before = api.store;
            if (!before || !api.update((s) => withUtility(s, u))) return false;
            const created = !target;
            close();
            if (created) {
              setQ("");
              setPage(1);
            }
            toast(created ? `${u.name} is created in ${collectionById(cols, u.collectionId)?.name ?? "its collection"}.` : `Changes to ${u.name} are saved.`, () => {
              api.restore(before);
            });
            return true;
          }}
          onClose={close}
        />
      )}
      {open?.kind === "view" && target && <PictureViewer u={target} start={open.at} onClose={close} onEdit={() => setOpen({ kind: "form", id: target.id })} />}
      {open?.kind === "share" && target && <ShareDialog u={target} onClose={close} />}
      <ConfirmDialog
        open={open?.kind === "delete" && !!target}
        title={target ? `Delete ${target.name}?` : "Delete Project?"}
        confirmLabel="Delete Project"
        tone="danger"
        icon={Delete02Icon}
        onConfirm={remove}
        onCancel={close}
      >
        {target
          ? `It leaves the Utility Project list and ${collectionById(cols, target.collectionId)?.name ?? "its collection"}, so its next campaign sells one NFT fewer. Its pictures and products go with it.`
          : ""}
      </ConfirmDialog>
    </>
  );
}

// ── A card ───────────────────────────────────────────────────────────────────

function UtilityCard({
  u,
  held,
  onView,
  onEdit,
  onShare,
  onDelete,
}: {
  u: UtilityProject;
  /** The campaign selling its collection now, which holds Delete. */
  held: string | null;
  onView: (at: number) => void;
  onEdit: () => void;
  onShare: () => void;
  onDelete: () => void;
}) {
  const [at, setAt] = React.useState(0);
  const pics = u.images;
  const shown = Math.min(at, Math.max(0, pics.length - 1));
  const items: MenuItem[] = [
    { id: "edit", label: "Edit Project", icon: <Icon icon={PencilEdit02Icon} size={20} />, onSelect: onEdit },
    { id: "share", label: "Share To Social Media", icon: <Icon icon={Share08Icon} size={20} />, onSelect: onShare },
    { id: "app", label: "Add App", icon: <Icon icon={PlusSignIcon} size={20} />, disabled: true, hint: ADD_APP_HINT },
    {
      id: "delete",
      label: "Delete Project",
      icon: <Icon icon={Delete02Icon} size={20} />,
      danger: !held,
      disabled: !!held,
      hint: held ? `${held} is selling its collection now. Delete it once the campaign ends.` : undefined,
      onSelect: onDelete,
    },
  ];
  const step = (by: number) => setAt((i) => (i + by + pics.length) % pics.length);
  return (
    <article aria-label={u.name} className="flex h-full flex-col gap-6 rounded-2xl border border-solid border-border bg-bg-surface p-6">
      <div className="relative overflow-hidden rounded-lg bg-bg-subtle">
        <button
          type="button"
          aria-label={pics.length ? `Open the pictures of ${u.name}, picture ${shown + 1} of ${pics.length}` : `${u.name} has no picture yet`}
          disabled={!pics.length}
          onClick={() => onView(shown)}
          className="block aspect-[3/2] w-full cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-border-focus disabled:cursor-default"
        >
          {pics.length ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={pics[shown]} alt="" className="size-full object-cover" />
          ) : null}
        </button>
        <Badge tone="brand" className="pointer-events-none absolute right-4 top-4">
          Utility NFT
        </Badge>
        {pics.length > 1 && (
          <div
            role="group"
            aria-label={`Pictures of ${u.name}`}
            onKeyDown={(e) => {
              if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
                e.preventDefault();
                step(e.key === "ArrowRight" ? 1 : -1);
                const dots = e.currentTarget.querySelectorAll<HTMLButtonElement>("button");
                window.requestAnimationFrame(() => dots[(shown + (e.key === "ArrowRight" ? 1 : -1) + pics.length) % pics.length]?.focus());
              }
            }}
            className="absolute bottom-3 left-1/2 flex -translate-x-1/2 items-center gap-1 rounded-full bg-bg-overlay px-2"
          >
            {pics.map((_, i) => (
              <button
                key={i}
                type="button"
                aria-label={`Show picture ${i + 1} of ${pics.length}`}
                aria-pressed={i === shown}
                tabIndex={i === shown ? 0 : -1}
                onClick={() => setAt(i)}
                className="inline-flex size-[20px] cursor-pointer items-center justify-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-border-focus max-md:size-[var(--touch-min)] [@media(pointer:coarse)]:size-[var(--touch-min)]"
              >
                <span aria-hidden className={cn("size-[8px] rounded-full bg-[color:var(--color-white)]", i !== shown && "opacity-[var(--opacity-disabled)]")} />
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="flex items-start justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-1">
          <h2 className="m-0 truncate text-lg font-medium leading-lg text-text-primary" title={u.name}>
            {u.name}
          </h2>
          <span className="text-md font-regular leading-md text-text-secondary">{productsWords(u.products.length)}</span>
        </div>
        <DotsMenu label={`Actions for ${u.name}`} items={items} />
      </div>
    </article>
  );
}

// ── The picture viewer (the Figma's "Task View") ─────────────────────────────

function PictureViewer({ u, start, onClose, onEdit }: { u: UtilityProject; start: number; onClose: () => void; onEdit: () => void }) {
  const [at, setAt] = React.useState(start);
  const n = u.images.length;
  const i = Math.min(at, Math.max(0, n - 1));
  const step = (by: number) => setAt((x) => (x + by + n) % n);
  return (
    <ModalFrame open onClose={onClose} title={u.name} description={n > 1 ? `Picture ${i + 1} of ${n}` : productsWords(u.products.length)} size="lg" sheet>
      <div
        className="relative overflow-hidden rounded-lg bg-bg-overlay"
        onKeyDown={(e) => {
          if (n > 1 && (e.key === "ArrowRight" || e.key === "ArrowLeft")) {
            e.preventDefault();
            step(e.key === "ArrowRight" ? 1 : -1);
          }
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={u.images[i]} alt={`${u.name}, picture ${i + 1} of ${n}`} className="aspect-video w-full object-contain" />
        <Button
          type="button"
          hierarchy="secondary"
          size="sm"
          className={cn("absolute right-4 top-4", TAP)}
          iconLeading={<Icon icon={PencilEdit02Icon} size={16} />}
          onClick={onEdit}
        >
          Edit project
        </Button>
        {n > 1 && (
          <>
            <IconButton
              type="button"
              hierarchy="secondary"
              size="lg"
              icon={<Icon icon={ArrowLeft01Icon} size={20} />}
              aria-label="Previous picture"
              className="absolute left-4 top-1/2 -translate-y-1/2"
              onClick={() => step(-1)}
            />
            <IconButton
              type="button"
              hierarchy="secondary"
              size="lg"
              icon={<Icon icon={ArrowRight01Icon} size={20} />}
              aria-label="Next picture"
              className="absolute right-4 top-1/2 -translate-y-1/2"
              onClick={() => step(1)}
            />
          </>
        )}
      </div>
    </ModalFrame>
  );
}

// ── Share To Social Media ────────────────────────────────────────────────────

function ShareDialog({ u, onClose }: { u: UtilityProject; onClose: () => void }) {
  const toast = usePostToast();
  const url = typeof window === "undefined" ? "/" : `${window.location.origin}/`;
  const words = shareWordsOf(u.name);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      toast("Link copied.");
    } catch {
      toast(`This browser didn't allow copying. The link is ${url}.`);
    }
  };
  const row = "w-full justify-start";
  return (
    <ModalFrame open onClose={onClose} title="Share To Social Media" description={`Share ${words}: the link opens IDEEZA's home page.`} size="xs" sheet>
      <div className="flex flex-col gap-3">
        <Button type="button" hierarchy="secondary" size="md" className={cn(row, TAP)} iconLeading={<Icon icon={Link01Icon} size={16} />} onClick={copy}>
          Copy link
        </Button>
        {SHARE_NETWORKS.map((n) => (
          <a
            key={n.id}
            href={shareIntentUrl(n.id, url, words)}
            target="_blank"
            rel="noopener noreferrer"
            className={buttonVariants({ hierarchy: "secondary", size: "md", className: cn(row, TAP) })}
          >
            {n.label}
          </a>
        ))}
      </div>
    </ModalFrame>
  );
}

// ── Loading (nine cards) ─────────────────────────────────────────────────────

function Loading() {
  return (
    <>
      <PageHeader title={TITLE} meta={HEADER_META} />
      <div aria-busy="true" aria-label="Loading Utility Projects" className="flex flex-col gap-8">
        <Skeleton className="h-[40px] w-full max-w-[320px] rounded-lg" />
        <div className={GRID}>
          {Array.from({ length: UTILITY_PER_PAGE }, (_, i) => (
            <div key={i} className="flex flex-col gap-6 rounded-2xl border border-solid border-border p-6">
              <Skeleton className="aspect-[3/2] h-auto w-full rounded-lg" />
              <Skeleton className="h-[20px] w-2/3 rounded-md" />
              <Skeleton className="h-[16px] w-1/3 rounded-md" />
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
