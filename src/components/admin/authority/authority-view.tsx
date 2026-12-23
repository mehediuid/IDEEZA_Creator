"use client";

// Authority Content › View (Figma 2482:64091, frame 13): one card with the breadcrumb "Authority Content ›
// View › Legal › Privacy Policy", the categories on the left (the one shown in brand ink), and on the right a
// quiet panel with the category's name, its version menu, Download PDF, and its contents as numbered points,
// one unfolded at a time. Opening View on a content unfolds that content.
//
// - The categories are links on this address (?category=), the version is ?version=; both keep Back working.
// - The versions are Super Admin › Legal's own (its record, use-legal.ts); FAQ and Security Questions have no
//   agreement there, so they have no version menu.
// - Download PDF writes what the panel shows with the panel's own writer; a draft is left out, and with
//   nothing published the button is held with its reason.
// - Below a 640 px page the left list is one DS Select over the panel.

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ArrowDown01Icon, ArrowUp01Icon, Download04Icon, LicenseIcon, ReloadIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Button, Divider, IconButton, Menu, Page, SelectMenu, Skeleton, StateCard, buttonVariants, linkVariants } from "@/components/ideeza";
import { Breadcrumb } from "@/components/projects/details/breadcrumb";
import { downloadBlob } from "@/lib/data/export-browser";
import { VIEW_CATEGORIES, categoryOf, contentOf, contentsOf, pdfHeldOf, pdfNameOf, viewOf, viewPdf, type AuthorityView, type CategoryId, type ViewPoint } from "@/lib/admin/authority";
import { cn } from "@/lib/utils";
import { useToday } from "../dashboard/period";
import { useLegal } from "../legal/use-legal";
import { HeldButton, TAP } from "../stories/story-parts";
import { STORY_CARD } from "../stories/story-reader";
import { AUTHORITY_HREF, AUTHORITY_TITLE, StatusBadge } from "./authority-parts";
import { useAuthority, useLiveTexts } from "./use-authority";

export function AuthorityViewPage({ contentId }: { contentId: string }) {
  return (
    <Page>
      <React.Suspense fallback={<Loading />}>
        <View contentId={contentId} />
      </React.Suspense>
    </Page>
  );
}

const GRID = "grid grid-cols-1 items-start gap-12 [@container(min-width:640px)]:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]";
const WIDE_ONLY = "hidden [@container(min-width:640px)]:block";
const NARROW_ONLY = "[@container(min-width:640px)]:hidden";

function View({ contentId }: { contentId: string }) {
  const { store } = useAuthority();
  const { store: legal } = useLegal();
  const live = useLiveTexts();
  const today = useToday();
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams();
  const rows = React.useMemo(() => (store && live ? contentsOf(store, live) : null), [store, live]);

  if (!rows || !legal || !today) return <Loading />;
  const viewed = contentOf(rows, contentId);
  if (!viewed) return <NotFound />;

  const view = viewOf(rows, viewed, legal, categoryOf(search.get("category")), search.get("version"));
  const { category } = view;
  const hrefOf = (id: CategoryId, version?: string) => {
    const sp = new URLSearchParams();
    if (id !== viewed.category) sp.set("category", id);
    if (version) sp.set("version", version);
    const qs = sp.toString();
    return qs ? `${pathname}?${qs}` : pathname;
  };

  return (
    <div className={cn(STORY_CARD, "gap-12")}>
      <Breadcrumb
        trail={[{ label: AUTHORITY_TITLE, href: AUTHORITY_HREF }, { label: "View" }, ...(category.legal ? [{ label: "Legal" }] : []), { label: category.name }]}
      />
      <div className={GRID}>
        <nav aria-label="Authority content categories" className={WIDE_ONLY}>
          <ul role="list" className="m-0 flex list-none flex-col gap-20 p-0">
            {VIEW_CATEGORIES.map((c) => {
              const on = c.id === category.id;
              return (
                <li key={c.id}>
                  <Link
                    href={hrefOf(c.id)}
                    scroll={false}
                    aria-current={on ? "page" : undefined}
                    className={cn(linkVariants({ color: on ? "brand" : "neutral", size: "lg" }), !on && "text-text-secondary", TAP)}
                  >
                    {c.name}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
        <SelectMenu<CategoryId>
          className={NARROW_ONLY}
          ariaLabel="Category"
          placeholder="Select the category"
          value={category.id}
          onChange={(id) => router.push(hrefOf(id), { scroll: false })}
          options={VIEW_CATEGORIES.map((c) => ({ value: c.id, label: c.name }))}
        />
        <Points
          key={`${category.id}:${view.version?.name}`}
          view={view}
          onVersion={(name) => router.push(hrefOf(category.id, name === view.versions[0]?.name ? undefined : name), { scroll: false })}
          onDownload={() => downloadBlob(new Blob([viewPdf(view, today) as BlobPart], { type: "application/pdf" }), pdfNameOf(view, today))}
        />
      </div>
    </div>
  );
}

/** The Figma's brand-ink actions beside the category's name. */
const HEAD_ACTION = "text-text-brand hover:text-text-brand-hover";

function Points({ view, onVersion, onDownload }: { view: AuthorityView; onVersion: (name: string) => void; onDownload: () => void }) {
  const titleId = React.useId();
  const [open, setOpen] = React.useState<string | null>(view.openId);
  const { category, version, versions, points } = view;
  const held = pdfHeldOf(view);
  return (
    <section aria-labelledby={titleId} className="flex min-w-0 flex-col gap-12 rounded-xl bg-bg-subtle px-8 py-8 [@container(min-width:960px)]:px-12 [@container(min-width:960px)]:py-12">
      <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-4">
        <h1 id={titleId} className="m-0 text-xl font-semibold leading-xl text-text-primary">
          {category.name}
        </h1>
        <div className="-mx-7 flex flex-wrap items-center gap-2">
          {version && (
            <>
              <Menu
                label={`${category.name} versions`}
                align="end"
                items={versions.map((v) => ({ id: v.id, label: v.name, selected: v.id === version.id, onSelect: () => onVersion(v.name) }))}
                trigger={(props) => (
                  <Button
                    {...props}
                    type="button"
                    hierarchy="ghost"
                    size="md"
                    aria-label={`Version ${version.name}`}
                    className={cn(HEAD_ACTION, TAP)}
                    iconLeading={<Icon icon={ReloadIcon} size={16} />}
                    iconTrailing={<Icon icon={ArrowDown01Icon} size={16} />}
                  >
                    {version.name}
                  </Button>
                )}
              />
              <Divider orientation="vertical" className="my-4 bg-border-strong" />
            </>
          )}
          <HeldButton type="button" hierarchy="ghost" size="md" held={held} className={HEAD_ACTION} iconLeading={<Icon icon={Download04Icon} size={16} />} onClick={held ? undefined : onDownload}>
            Download PDF
          </HeldButton>
        </div>
      </div>
      {points.length > 0 ? (
        <ol className="m-0 flex list-none flex-col gap-8 p-0">
          {points.map((p, i) => (
            <PointRow key={p.id} point={p} n={i + 1} open={open === p.id} onToggle={() => setOpen(open === p.id ? null : p.id)} />
          ))}
        </ol>
      ) : (
        <p role="status" className="m-0 text-md leading-md text-text-secondary">
          Nothing is published here yet.
        </p>
      )}
    </section>
  );
}

/** One numbered point. Its round chevron is the button, and its press area is the whole head. */
function PointRow({ point, n, open, onToggle }: { point: ViewPoint; n: number; open: boolean; onToggle: () => void }) {
  const id = React.useId();
  return (
    <li className="flex flex-col gap-8 rounded-lg bg-bg-surface px-12 py-12 max-md:px-8 max-md:py-8">
      <div className="relative flex items-center justify-between gap-8">
        <h2 id={`${id}-head`} className="m-0 flex min-w-0 flex-wrap items-center gap-x-6 gap-y-2 text-lg font-medium leading-lg text-text-primary [overflow-wrap:anywhere]">
          {`${n}. ${point.heading}`}
          {point.draft && <StatusBadge status="draft" />}
        </h2>
        <IconButton
          type="button"
          hierarchy="ghost"
          size="sm"
          aria-expanded={open}
          aria-controls={open ? `${id}-body` : undefined}
          aria-label={`${n}. ${point.heading}`}
          className="rounded-full bg-bg-subtle after:absolute after:inset-0 after:content-['']"
          icon={<Icon icon={open ? ArrowUp01Icon : ArrowDown01Icon} size={16} />}
          onClick={onToggle}
        />
      </div>
      {open && (
        <p id={`${id}-body`} className="m-0 whitespace-pre-line text-lg leading-lg text-text-secondary [overflow-wrap:anywhere]">
          {point.description}
        </p>
      )}
    </li>
  );
}

function NotFound() {
  return (
    <div className="flex justify-center py-32">
      <StateCard
        tone="empty"
        icon={<Icon icon={LicenseIcon} size={32} />}
        title="We can't find this content"
        body="It may have been deleted."
        titleAs="h1"
        action={
          <Link href={AUTHORITY_HREF} className={cn(buttonVariants({ hierarchy: "secondary", size: "md" }), "no-underline", TAP)}>
            Back to Authority Content
          </Link>
        }
      />
    </div>
  );
}

function Loading() {
  return (
    <div className={cn(STORY_CARD, "gap-12")} aria-busy="true" aria-label="Loading the content">
      <Skeleton shape="text" size="md" className="w-1/3" />
      <div className={GRID}>
        <div className={WIDE_ONLY}>
          <div className="flex flex-col gap-20">
            {VIEW_CATEGORIES.map((c) => (
              <Skeleton key={c.id} shape="text" size="lg" className="w-2/3" />
            ))}
          </div>
        </div>
        <div className="flex flex-col gap-8">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-40 w-full rounded-lg" />
          ))}
        </div>
      </div>
    </div>
  );
}
