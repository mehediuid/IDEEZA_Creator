"use client";

// One project and one product (Figma Super Admin V2 › Project & product › View details 5152:950803 and
// Product Details 5152:951862), in the panel's own parts, as Orders' order page is drawn:
// - the breadcrumb, the name as the title (never "Project Title"), its Activity beside it, and Restrict
//   project / Restrict product (Lift restriction once restricted) as the page's one action — the
//   Figma's ⋮ held only Restrict;
// - a restricted one: why, and the day it is removed, in a DS Banner with Lift restriction; a removed
//   one, the same in words;
// - Overview: who made it (their name opens their User details), who can see it, its mint status, what
//   it is (Show more past three lines) and the Figma's four counts, named;
// - the Figma's tabs — a project: Products · Customers · Contributors · Media; a product: Media · Parts ·
//   Customers · Contributors — as the panel's pill tabs;
// - the side column, as the Figma's: Ownership (who holds the Main NFT), Marketplace (Main · Physical ·
//   Virtual NFT, a product's Physical · Virtual), Basic information, Legal information and NFT activity.
// The panel cards are the Freelance kit's Panel, as on every admin page.

import * as React from "react";
import Link from "next/link";
import { Folder01Icon, PackageIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { AvatarLabelGroup, Badge, Banner, Button, Page, PageHeader, PillTabs, Skeleton, StateCard, buttonVariants } from "@/components/ideeza";
import { Facts, Panel } from "@/components/freelance/kit";
import { PartThumb } from "@/components/manufacturing/kit";
import { PostToastProvider } from "@/components/innovations/toast";
import { Breadcrumb } from "@/components/projects/details/breadcrumb";
import { dayKey } from "@/lib/blog/date-range";
import { reasonsGiven, reportsOf, takenDownBy, type AdminReport } from "@/lib/admin/reports";
import {
  KIND_WORD,
  TYPE_LINE,
  TYPE_WORD,
  dayWords,
  offersFor,
  productKey,
  productOf,
  projectOf,
  projectsOf,
  reasonsWords,
  salesFor,
  type AdminContributor,
  type AdminPerson,
  type AdminProduct,
  type AdminProject,
  type AdminSale,
  type NftKind,
  type ProjectStatus,
  type Restriction,
} from "@/lib/admin/projects";
import { chainNamesOf } from "@/lib/admin/chains";
import { cn } from "@/lib/utils";
import { useCollections, useNetworks } from "../chain/use-chain-stores";
import { useToday } from "../dashboard/period";
import { adminHref } from "../nav";
import { MintWords, StatusBadge, useRestrictActions, type RestrictTarget } from "./project-parts";
import { PROJECTS_HREF, PROJECTS_TITLE, productHref, projectHref, projectTarget } from "./projects-page";
import { useAdminReports } from "../reports/use-admin-reports";
import { useAdminProjects } from "./use-admin-projects";

const TAP = "max-md:min-h-[var(--touch-min)] [@media(pointer:coarse)]:min-h-[var(--touch-min)]";
const CAPTION = "text-sm leading-sm text-text-secondary";
const LINK =
  "rounded-sm font-medium text-text-primary outline-none hover:text-text-brand focus-visible:ring-2 focus-visible:ring-border-focus";

const count = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`;
const when = (t: number) => dayWords(dayKey(t));

// ── The pages ────────────────────────────────────────────────────────────────

export function AdminProjectPage({ projectId }: { projectId: string }) {
  return (
    <PostToastProvider>
      <Page>
        <ProjectView projectId={projectId} />
      </Page>
    </PostToastProvider>
  );
}

export function AdminProductPage({ projectId, productId }: { projectId: string; productId: string }) {
  return (
    <PostToastProvider>
      <Page>
        <ProductView projectId={projectId} productId={productId} />
      </Page>
    </PostToastProvider>
  );
}

function useProjects() {
  const today = useToday();
  const api = useAdminProjects();
  const collections = useCollections().rows;
  const networks = useNetworks().rows;
  // The collection and the network read as they are called now on Blockchain Network's pages.
  const rows = React.useMemo(
    () =>
      today && api.store
        ? projectsOf(api.store, today).map((p) => (p.chain ? { ...p, chain: { ...p.chain, ...chainNamesOf(p.chain, collections, networks) } } : p))
        : [],
    [today, api.store, collections, networks],
  );
  const { act, dialogs } = useRestrictActions({ today, setRestriction: api.setRestriction, restore: api.restore, keep: api.keep });
  const reports = useAdminReports().store;
  const cases = React.useMemo(() => (today && reports ? reportsOf(reports, today) : []), [today, reports]);
  return { today, ready: !!today && !!api.store && !!reports, rows, cases, act, dialogs };
}

function ProjectView({ projectId }: { projectId: string }) {
  const { ready, rows, cases, act, dialogs } = useProjects();
  const trail = (last: string) => <Breadcrumb trail={[{ label: PROJECTS_TITLE, href: PROJECTS_HREF }, { label: last }]} />;
  if (!ready) return <Loading trail={trail("Project details")} />;
  const p = projectOf(rows, projectId);
  if (!p) return <NotFound trail={trail("Project details")} what="project" />;
  const target = projectTarget(p);
  return (
    <>
      <PageHeader
        breadcrumb={trail("Project details")}
        title={p.title}
        meta={<Badge tone="brand">{p.activity.label}</Badge>}
        description={`${TYPE_WORD[p.type]} project · Created ${dayWords(p.createdOn)}`}
        actions={<RestrictAction target={target} onAct={act} />}
      />
      <div className="flex flex-col gap-10">
        <RestrictNote status={p.status} r={p.restriction} what="project" onLift={() => act(target, "lift")} />
        {p.status !== "removed" && <TakenDownNote by={takenDownBy(cases, p.id, null)} what="project" />}
        <Columns
          main={
            <>
              <Overview p={p} summary={p.description} counts={[["Views", p.views], ["Appreciations", p.appreciations], ["Comments", p.comments], ["Products", p.products.length]]} />
              <ProjectTabs p={p} />
            </>
          }
          side={
            <>
              <Ownership p={p} />
              <Marketplace p={p} productId={null} />
              <BasicInfo p={p} />
              <LegalInfo />
              <NftActivity p={p} productId={null} />
            </>
          }
        />
      </div>
      {dialogs}
    </>
  );
}

function ProductView({ projectId, productId }: { projectId: string; productId: string }) {
  const { ready, rows, cases, act, dialogs } = useProjects();
  const p = ready ? projectOf(rows, projectId) : null;
  const trail = (last: string) => (
    <Breadcrumb
      trail={[{ label: PROJECTS_TITLE, href: PROJECTS_HREF }, ...(p ? [{ label: p.title, href: projectHref(p.id) }] : []), { label: last }]}
    />
  );
  if (!ready) return <Loading trail={trail("Product details")} />;
  const x = p ? productOf(p, productId) : null;
  if (!p || !x) return <NotFound trail={trail("Product details")} what="product" />;
  const own = p.productRestrictions[x.id] ?? null;
  const status: ProjectStatus = own?.status ?? "active";
  const target: RestrictTarget = { key: productKey(p.id, x.id), kind: "product", name: x.name, creator: p.creator.name, status, until: own?.until ?? null };
  const sales = salesFor(p, x.id);
  return (
    <>
      <PageHeader
        breadcrumb={trail("Product details")}
        title={x.name}
        meta={<Badge tone="brand">{p.activity.label}</Badge>}
        description={
          <>
            From the project{" "}
            <Link href={projectHref(p.id)} className={LINK}>
              {p.title}
            </Link>{" "}
            · {TYPE_WORD[p.type]} project
          </>
        }
        actions={p.status === "active" ? <RestrictAction target={target} onAct={act} /> : null}
      />
      <div className="flex flex-col gap-10">
        {p.status !== "active" ? (
          <RestrictNote status={p.status} r={p.restriction} what="project" onLift={() => act(projectTarget(p), "lift")} />
        ) : (
          <RestrictNote status={status} r={own} what="product" onLift={() => act(target, "lift")} />
        )}
        {p.status !== "removed" && status !== "removed" && <TakenDownNote by={takenDownBy(cases, p.id, x.id)} what="product" />}
        <Columns
          main={
            <>
              <Overview
                p={p}
                summary={x.summary}
                counts={[["Parts", x.parts.length], ["Specs", x.specs.length], ["Copies sold", sales.length], ["Customers", new Set(sales.map((s) => s.buyer.id)).size]]}
              />
              <ProductTabs p={p} x={x} />
            </>
          }
          side={
            <>
              <Marketplace p={p} productId={x.id} />
              <BasicInfo p={p} />
              <LegalInfo />
              <NftActivity p={p} productId={x.id} />
            </>
          }
        />
      </div>
      {dialogs}
    </>
  );
}

// ── Frame ────────────────────────────────────────────────────────────────────

/** The main column and the Figma's side column: side by side from a 1080 px page, stacked below it. */
function Columns({ main, side }: { main: React.ReactNode; side: React.ReactNode }) {
  return (
    <div className="grid grid-cols-1 items-start gap-10 [@container(min-width:1080px)]:grid-cols-[minmax(0,1fr)_360px]">
      <div className="flex min-w-0 flex-col gap-10">{main}</div>
      <div className="flex min-w-0 flex-col gap-10">{side}</div>
    </div>
  );
}

/** Restrict while it is active; once restricted, Lift restriction sits in the banner that says why. */
function RestrictAction({ target, onAct }: { target: RestrictTarget; onAct: (t: RestrictTarget, a: "restrict") => void }) {
  if (target.status !== "active") return null;
  return (
    <Button type="button" hierarchy="secondary" size="md" className={TAP} onClick={() => onAct(target, "restrict")}>
      {`Restrict ${target.kind}`}
    </Button>
  );
}

function RestrictNote({
  status,
  r,
  what,
  onLift,
}: {
  status: ProjectStatus;
  r: (Restriction & { until: string }) | null;
  what: "project" | "product";
  onLift: () => void;
}) {
  if (!r || status === "active") return null;
  const why = reasonsWords(r.reasons, r.other).join(", ");
  if (status === "removed") {
    return (
      <Banner tone="info" title={`Removed on ${dayWords(r.until)}`}>
        {`The ${what} was restricted on ${dayWords(r.on)} for: ${why}. Nobody lifted the restriction in a week, so it was removed from IDEEZA for good.`}
      </Banner>
    );
  }
  return (
    <Banner
      tone="error"
      title={`Restricted for: ${why}`}
      action={
        <Button type="button" hierarchy="secondary" size="sm" className={cn("mt-4", TAP)} onClick={onLift}>
          Lift restriction
        </Button>
      }
    >
      {`Restricted on ${dayWords(r.on)}, locked with its progress, contributors and settings. It is removed from IDEEZA for good on ${dayWords(r.until)} unless you lift the restriction.`}
    </Banner>
  );
}

/** Off the Newsfeed by a report (Users › Reports), until its maker's appeal is approved. */
function TakenDownNote({ by, what }: { by: AdminReport | null; what: "project" | "product" }) {
  if (!by?.state.removed) return null;
  return (
    <Banner tone="info" title={`Removed from the Newsfeed on ${dayWords(dayKey(by.state.removed.at))}`}>
      {`The ${by.source === "project" && what === "product" ? "project it is part of" : what} was reported for: ${reasonsGiven(by).join(", ")} (${by.id} on Users › Reports).`}
    </Banner>
  );
}

// ── Overview ─────────────────────────────────────────────────────────────────

function PersonName({ person }: { person: AdminPerson }) {
  const name = person.userId ? (
    <Link href={`${adminHref("users/management")}?user=${encodeURIComponent(person.userId)}`} className={LINK}>
      {person.name}
    </Link>
  ) : (
    <span className="font-medium">{person.name}</span>
  );
  return <AvatarLabelGroup initials={person.initials} color={person.color} name={name} supporting={person.note ?? person.email ?? undefined} />;
}

function Cell({ label, children, className }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-2", className)}>
      <dt className={CAPTION}>{label}</dt>
      <dd className="m-0 flex min-w-0 flex-col gap-1 text-md leading-md text-text-primary">{children}</dd>
    </div>
  );
}

function Overview({ p, summary, counts }: { p: AdminProject; summary: string; counts: readonly [string, number][] }) {
  return (
    <Panel title="Overview">
      <dl className="m-0 grid grid-cols-1 gap-x-10 gap-y-8 [@container(min-width:560px)]:grid-cols-3">
        <Cell label="Created by">
          <PersonName person={p.creator} />
        </Cell>
        <Cell label="Project type">
          <span className="font-medium">{TYPE_WORD[p.type]}</span>
          <span className={CAPTION}>{TYPE_LINE[p.type]}</span>
        </Cell>
        <Cell label="Mint status">
          <MintWords mint={p.mint} />
        </Cell>
      </dl>
      <About text={summary} />
      <dl className="m-0 grid grid-cols-2 gap-x-10 gap-y-8 border-x-0 border-b-0 border-t border-solid border-border-subtle pt-8 [@container(min-width:560px)]:grid-cols-4">
        {counts.map(([label, n]) => (
          <Cell key={label} label={label}>
            <span className="text-xl font-semibold leading-xl tabular-nums">{n.toLocaleString("en-US")}</span>
          </Cell>
        ))}
      </dl>
    </Panel>
  );
}

/** What it is, three lines with Show more, as the Figma's. */
function About({ text }: { text: string }) {
  const [open, setOpen] = React.useState(false);
  const id = React.useId();
  if (!text) return null;
  const long = text.length > 280;
  return (
    <div className="flex flex-col items-start gap-2">
      <p id={id} className={cn("m-0 text-md leading-md text-text-secondary", long && !open && "line-clamp-3")}>
        {text}
      </p>
      {long && (
        <button
          type="button"
          aria-expanded={open}
          aria-controls={id}
          onClick={() => setOpen(!open)}
          className="cursor-pointer rounded-sm border-0 bg-transparent p-0 text-md font-medium leading-md text-text-brand outline-none hover:underline focus-visible:ring-2 focus-visible:ring-border-focus [@media(pointer:coarse)]:min-h-[var(--touch-min)]"
        >
          {open ? "Show less" : "Show more"}
        </button>
      )}
    </div>
  );
}

// ── Tabs ─────────────────────────────────────────────────────────────────────

type ProjectTab = "products" | "customers" | "contributors" | "media";
type ProductTab = "media" | "parts" | "customers" | "contributors";

function TabsPanel<V extends string>({
  label,
  tabs,
  value,
  onChange,
  children,
}: {
  label: string;
  tabs: readonly { value: V; label: string; count: number }[];
  value: V;
  onChange: (v: V) => void;
  children: React.ReactNode;
}) {
  const panelId = React.useId();
  const idOf = (v: V) => `${panelId}-tab-${v}`;
  return (
    <Panel>
      <PillTabs<V> label={label} items={tabs} value={value} onChange={onChange} panelId={panelId} idOf={idOf} />
      <div id={panelId} role="tabpanel" aria-labelledby={idOf(value)} className="min-w-0">
        {children}
      </div>
    </Panel>
  );
}

function mediaOf(products: readonly AdminProduct[]) {
  const out: { key: string; kind: "video" | "image"; src: string; poster: string | null; label: string }[] = [];
  for (const x of products) {
    if (x.video) out.push({ key: `v:${x.id}`, kind: "video", src: x.video, poster: x.image, label: `${x.name} video` });
  }
  for (const x of products) {
    if (x.image && !out.some((m) => m.kind === "image" && m.src === x.image)) out.push({ key: `i:${x.id}`, kind: "image", src: x.image, poster: null, label: x.name });
  }
  return out;
}

function ProjectTabs({ p }: { p: AdminProject }) {
  const [tab, setTab] = React.useState<ProjectTab>("products");
  const media = mediaOf(p.products);
  const tabs = [
    { value: "products" as const, label: "Products", count: p.products.length },
    { value: "customers" as const, label: "Customers", count: new Set(p.sales.map((s) => s.buyer.id)).size },
    { value: "contributors" as const, label: "Contributors", count: p.contributors.length },
    { value: "media" as const, label: "Media", count: media.length },
  ];
  return (
    <TabsPanel<ProjectTab> label="Project sections" tabs={tabs} value={tab} onChange={setTab}>
      {tab === "products" && <ProductGrid p={p} />}
      {tab === "customers" && <Customers sales={p.sales} empty="Nobody has bought from this project yet." />}
      {tab === "contributors" && <Contributors rows={p.contributors} creator={p.creator.name} />}
      {tab === "media" && <MediaGrid media={media} />}
    </TabsPanel>
  );
}

function ProductTabs({ p, x }: { p: AdminProject; x: AdminProduct }) {
  const [tab, setTab] = React.useState<ProductTab>("media");
  const media = mediaOf([x]);
  const sales = salesFor(p, x.id);
  const tabs = [
    { value: "media" as const, label: "Media", count: media.length },
    { value: "parts" as const, label: "Parts", count: x.parts.length },
    { value: "customers" as const, label: "Customers", count: new Set(sales.map((s) => s.buyer.id)).size },
    { value: "contributors" as const, label: "Contributors", count: p.contributors.length },
  ];
  return (
    <TabsPanel<ProductTab> label="Product sections" tabs={tabs} value={tab} onChange={setTab}>
      {tab === "media" && <MediaGrid media={media} />}
      {tab === "parts" && <Parts x={x} />}
      {tab === "customers" && <Customers sales={sales} empty="Nobody has bought a copy that holds this product yet." />}
      {tab === "contributors" && <Contributors rows={p.contributors} creator={p.creator.name} />}
    </TabsPanel>
  );
}

function Quiet({ children }: { children: React.ReactNode }) {
  return <p className="m-0 py-4 text-md leading-md text-text-secondary">{children}</p>;
}

function ProductGrid({ p }: { p: AdminProject }) {
  return (
    <ul role="list" className="m-0 grid list-none grid-cols-1 gap-6 p-0 [@container(min-width:560px)_and_(max-width:1279.98px)]:grid-cols-2 [@container(min-width:1280px)]:grid-cols-3">
      {p.products.map((x) => {
        const r = p.productRestrictions[x.id];
        return (
          <li key={x.id} className="min-w-0">
            <Link
              href={productHref(p.id, x.id)}
              className="group flex h-full min-w-0 flex-col overflow-hidden rounded-xl border border-solid border-border bg-bg-surface outline-none hover:border-border-strong focus-visible:ring-2 focus-visible:ring-border-focus"
            >
              <span className="relative block aspect-[16/10] w-full bg-bg-subtle">
                {x.image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={x.image} alt="" className="absolute inset-0 size-full object-cover" />
                ) : (
                  <span className="absolute inset-0 flex items-center justify-center text-[color:var(--color-icon-secondary)]">
                    <Icon icon={PackageIcon} size={32} />
                  </span>
                )}
              </span>
              <span className="flex min-w-0 flex-col gap-2 px-6 py-5">
                <span className="flex min-w-0 items-center justify-between gap-4">
                  <span className="truncate text-md font-semibold leading-md text-text-primary group-hover:text-text-brand">{x.name}</span>
                  {r && <StatusBadge status={r.status} />}
                </span>
                <span className="line-clamp-2 text-sm leading-sm text-text-secondary">{x.summary}</span>
                <span className={CAPTION}>{`${count(x.parts.length, "part")} · ${count(x.pieces.length, "piece")}`}</span>
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

/** One line a person (a customer, a contributor): who, what, and the facts at the end; stacked on a phone.
 *  Hairlines between, as the Contributors table's rows. */
function PersonRows<R>({ rows, rowKey, label, who, what, end }: {
  rows: readonly R[];
  rowKey: (r: R) => string;
  label: string;
  who: (r: R) => AdminPerson;
  what: (r: R) => React.ReactNode;
  end: (r: R) => React.ReactNode;
}) {
  return (
    <ul role="list" aria-label={label} className="m-0 flex list-none flex-col p-0">
      {rows.map((r, i) => {
        const p = who(r);
        return (
          <li
            key={rowKey(r)}
            className={cn(
              "grid grid-cols-1 items-center gap-x-8 gap-y-3 py-5 [@container(min-width:560px)]:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]",
              i > 0 && "border-x-0 border-b-0 border-t border-solid border-border-subtle",
            )}
          >
            <AvatarLabelGroup initials={p.initials} color={p.color} name={<span className="font-medium">{p.name}</span>} supporting={p.note ?? undefined} />
            <span className="min-w-0 text-md leading-md text-text-primary">{what(r)}</span>
            <span className="flex flex-col gap-1 [@container(min-width:560px)]:items-end [@container(min-width:560px)]:text-right">{end(r)}</span>
          </li>
        );
      })}
    </ul>
  );
}

function Customers({ sales, empty }: { sales: readonly AdminSale[]; empty: string }) {
  if (!sales.length) return <Quiet>{empty}</Quiet>;
  return (
    <PersonRows<AdminSale>
      rows={sales}
      rowKey={(s) => s.id}
      label="Customers"
      who={(s) => s.buyer}
      what={(s) => (s.copy ? `${s.name} · copy ${s.copy}` : s.name)}
      end={(s) => (
        <>
          <span className="whitespace-nowrap text-md font-semibold leading-md tabular-nums text-text-primary">{s.price}</span>
          <span className={cn(CAPTION, "whitespace-nowrap")}>{`Bought ${when(s.at)}`}</span>
        </>
      )}
    />
  );
}

function Contributors({ rows, creator }: { rows: readonly AdminContributor[]; creator: string }) {
  if (!rows.length) return <Quiet>{`Only ${creator} works on this project.`}</Quiet>;
  return (
    <PersonRows<AdminContributor>
      rows={rows}
      rowKey={(c) => c.id}
      label="Contributors"
      who={(c) => c.person}
      what={(c) => (c.share === null ? c.role : `${c.role} · ${c.share}% share`)}
      end={(c) => (
        <>
          <span className="whitespace-nowrap text-md leading-md text-text-primary">{c.status}</span>
          <span className={cn(CAPTION, "whitespace-nowrap")}>{`Added ${when(c.addedAt)}`}</span>
        </>
      )}
    />
  );
}

function MediaGrid({ media }: { media: ReturnType<typeof mediaOf> }) {
  if (!media.length) return <Quiet>No pictures or videos yet.</Quiet>;
  return (
    <ul role="list" className="m-0 grid list-none grid-cols-1 gap-6 p-0 [@container(min-width:560px)_and_(max-width:1279.98px)]:grid-cols-2 [@container(min-width:1280px)]:grid-cols-3">
      {media.map((m) => (
        <li key={m.key} className="flex min-w-0 flex-col gap-3">
          <span className="relative block aspect-[16/10] w-full overflow-hidden rounded-xl bg-bg-subtle">
            {m.kind === "video" ? (
              <video src={m.src} poster={m.poster ?? undefined} controls preload="none" aria-label={m.label} className="absolute inset-0 size-full object-cover" />
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={m.src} alt={m.label} className="absolute inset-0 size-full object-cover" />
            )}
          </span>
          <span className={CAPTION}>{m.kind === "video" ? `Video · ${m.label.replace(/ video$/, "")}` : `Picture · ${m.label}`}</span>
        </li>
      ))}
    </ul>
  );
}

function Parts({ x }: { x: AdminProduct }) {
  return (
    <div className="flex flex-col gap-8">
      {x.specs.length > 0 && (
        <section aria-label="Specs" className="flex flex-col gap-5">
          <h3 className="m-0 text-md font-semibold leading-md text-text-primary">Specs</h3>
          <Facts rows={x.specs.map((s) => [s.label, s.value] as [React.ReactNode, React.ReactNode])} />
        </section>
      )}
      {x.parts.length > 0 ? (
        <section aria-label={`Parts (${x.parts.length})`} className="flex flex-col gap-5">
          <h3 className="m-0 text-md font-semibold leading-md text-text-primary">{`Parts (${x.parts.length})`}</h3>
          <ul role="list" className="m-0 grid list-none grid-cols-1 gap-4 p-0 [@container(min-width:560px)]:grid-cols-2">
            {x.parts.map((part) => (
              <li key={part.name} className="flex min-w-0 items-center gap-5 rounded-lg bg-bg-subtle px-5 py-4">
                <PartThumb src={null} kind={/printed/i.test(part.name) ? "3d" : "pcb"} size={40} />
                <span className="flex min-w-0 flex-col gap-1">
                  <span className="text-md leading-md text-text-primary [overflow-wrap:anywhere]">{part.name}</span>
                  <span className={CAPTION}>{`${part.qty} × · ${part.use}`}</span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : (
        <Quiet>No parts listed yet.</Quiet>
      )}
    </div>
  );
}

// ── The side column ──────────────────────────────────────────────────────────

function Ownership({ p }: { p: AdminProject }) {
  return (
    <Panel title="Ownership">
      {p.holder ? (
        <div className="flex items-center justify-between gap-6">
          <PersonName person={p.holder.person} />
          <span className="shrink-0 text-xl font-semibold leading-xl text-text-brand tabular-nums">{`Owns ${p.holder.pct}%`}</span>
        </div>
      ) : (
        <Quiet>{`Not minted yet, so ${p.creator.name} owns the whole project.`}</Quiet>
      )}
    </Panel>
  );
}

function Marketplace({ p, productId }: { p: AdminProject; productId: string | null }) {
  const offers = productId ? offersFor(p, productId) : p.offers;
  const kinds = (["main", "physical", "virtual"] as const).filter((k) => offers.some((o) => o.kind === k));
  const [kind, setKind] = React.useState<NftKind | null>(null);
  const shown = kind && kinds.includes(kind as never) ? kind : (kinds[0] ?? null);
  const panelId = React.useId();
  return (
    <Panel title="Marketplace">
      {shown ? (
        <>
          <PillTabs<NftKind>
            label="NFT kinds"
            items={kinds.map((k) => ({ value: k, label: KIND_WORD[k] }))}
            value={shown}
            onChange={setKind}
            panelId={panelId}
            idOf={(k) => `${panelId}-${k}`}
          />
          <ul id={panelId} role="tabpanel" aria-labelledby={`${panelId}-${shown}`} className="m-0 flex list-none flex-col gap-5 p-0">
            {offers
              .filter((o) => o.kind === shown)
              .map((o) => (
                <li key={`${o.name}:${o.productId ?? "all"}`} className="flex items-start justify-between gap-6">
                  <span className="flex min-w-0 flex-col gap-1">
                    <span className="text-md font-medium leading-md text-text-primary">{o.name}</span>
                    <span className={CAPTION}>{[productId && o.productId === null ? "A copy of the whole project" : null, o.sold].filter(Boolean).join(" · ") || "On sale"}</span>
                  </span>
                  <span className="shrink-0 text-md font-semibold leading-md tabular-nums text-text-primary">{o.price}</span>
                </li>
              ))}
          </ul>
        </>
      ) : (
        <Quiet>{productId ? "No copies of it are on the Marketplace." : "Not on the Marketplace."}</Quiet>
      )}
      {p.chain && (
        <Facts
          className="border-x-0 border-b-0 border-t border-solid border-border-subtle pt-8"
          rows={[
            ["Collection", p.chain.collection],
            ["Blockchain", p.chain.network],
          ]}
        />
      )}
      {p.links.marketplace && (
        <a href={p.links.marketplace} target="_blank" rel="noreferrer" className={buttonVariants({ hierarchy: "secondary", size: "md", className: cn("w-full", TAP) })}>
          Open it on the Marketplace
        </a>
      )}
    </Panel>
  );
}

function BasicInfo({ p }: { p: AdminProject }) {
  const rows: [React.ReactNode, React.ReactNode][] = [
    ["Created at", dayWords(p.createdOn)],
    ["Activity", p.activity.label],
    ["Network", p.chain?.network ?? "Not minted"],
    ["Collection", p.chain?.collection ?? "Not minted"],
    ["NFT ID", p.chain ? (p.chain.tokenId !== null ? `#${p.chain.tokenId}` : p.mint === "lazy" ? "Given when first bought" : "Not recorded") : "Not minted"],
  ];
  return (
    <Panel title="Basic information">
      <Facts rows={rows} />
    </Panel>
  );
}

function LegalInfo() {
  return (
    <Panel title="Legal information">
      <Facts
        rows={[
          ["Patent", "None added"],
          ["Copyright", "None added"],
          ["Trademark", "None added"],
        ]}
      />
    </Panel>
  );
}

function NftActivity({ p, productId }: { p: AdminProject; productId: string | null }) {
  const keep = productId ? new Set(salesFor(p, productId).map((s) => `sold:${s.id}`)) : null;
  const events = keep ? p.events.filter((e) => !e.key.startsWith("sold:") || keep.has(e.key)) : p.events;
  return (
    <Panel title="NFT activity">
      {events.length ? (
        <ol className="m-0 flex list-none flex-col gap-6 p-0">
          {events.map((e) => (
            <li key={e.key} className="flex gap-5">
              <span aria-hidden className="mt-3 size-[8px] shrink-0 rounded-full bg-bg-brand" />
              <span className="flex min-w-0 flex-col gap-1">
                <span className="text-md leading-md text-text-primary">{e.title}</span>
                <span className={CAPTION}>{when(e.at)}</span>
              </span>
            </li>
          ))}
        </ol>
      ) : (
        <Quiet>Nothing has happened to its NFTs yet.</Quiet>
      )}
    </Panel>
  );
}

// ── Not found, loading ───────────────────────────────────────────────────────

function NotFound({ trail, what }: { trail: React.ReactNode; what: "project" | "product" }) {
  return (
    <>
      <PageHeader breadcrumb={trail} title={what === "project" ? "Project details" : "Product details"} />
      <div className="flex justify-center py-32">
        <StateCard
          tone="empty"
          icon={<Icon icon={Folder01Icon} size={32} />}
          title={`This ${what} isn't here`}
          body={`The link may be wrong, or the ${what} is no longer on the list.`}
          action={
            <Link href={PROJECTS_HREF} className={buttonVariants({ hierarchy: "secondary", size: "md", className: TAP })}>
              Back to projects
            </Link>
          }
        />
      </div>
    </>
  );
}

function Loading({ trail }: { trail: React.ReactNode }) {
  return (
    <>
      <PageHeader breadcrumb={trail} title={<Skeleton className="h-[28px] w-[240px] rounded-md" />} />
      <div aria-busy="true" aria-label="Loading" className="grid grid-cols-1 gap-10 [@container(min-width:1080px)]:grid-cols-[minmax(0,1fr)_360px]">
        <div className="flex flex-col gap-10">
          <Skeleton className="h-[240px] w-full rounded-xl" />
          <Skeleton className="h-[320px] w-full rounded-xl" />
        </div>
        <div className="flex flex-col gap-10">
          <Skeleton className="h-[120px] w-full rounded-xl" />
          <Skeleton className="h-[240px] w-full rounded-xl" />
        </div>
      </div>
    </>
  );
}
