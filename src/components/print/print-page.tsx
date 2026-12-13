"use client";

// /projects/<id>/products/<pid>/print — the 3D print page, our own slicer (owner, 2026-12-10). Laid out as the dev
// team's slicer the owner sent ("the next page is this; every customisation option is here; ours will be like it —
// look at its UX, don't copy-paste it"): a bar across the top, the left panel (Printer, Filament, Object, Print mode,
// Result, Not printed — left-panel.tsx), the canvas in the middle (slicer-canvas.tsx), the Process panel at the right
// (settings-panel.tsx). From 960 px of page the three sit side by side, each scrolling on its own; narrower, the canvas
// comes first and the panels follow under it.
//
// The bar, theirs reworded: IDEEZA BETA → ‹ back to the product and "3D print · <name>"; NO MODEL → how many parts are
// on the plate; Open STL and Sample parts → Parts ▾ (the product's own parts, on the plate or left off); Engine and
// Theme left out (the app's theme is the page's); Slice plate and Export G-code → Print (it slices by itself, and Print
// connects your printer and sends the job — nothing is downloaded); "Load a model first" → why Print waits, or where
// it prints.

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowDown01Icon,
  ArrowLeft01Icon,
  ThreeDPrinterIcon,
} from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import {
  Badge,
  Button,
  buttonVariants,
  ConfirmDialog,
  IconButton,
  Menu,
  Spinner,
  StateCard,
} from "@/components/ideeza";
import {
  sendBlockOf,
  useSendToManufacturing,
} from "@/components/manufacturing/details/send-to-manufacturing";
import { RAIL_LINK } from "@/components/projects/details/rail-versions";
import { useProjectPageData } from "@/components/projects/details/use-project-page-data";
import {
  productsOf,
  type BuildJob,
  type BuildProduct,
} from "@/lib/create/history";
import type { ProjectProductLike } from "@/lib/manufacturing/from-project";
import { can } from "@/lib/manual/permissions";
import { productVersionView } from "@/lib/manual/product-page";
import { productRowsOf, type ProjectProduct } from "@/lib/manual/project-read";
import type { ManualProject } from "@/lib/manual/projects";
import { displayProductName } from "@/lib/manual/products-tab-view";
import { usePresell } from "@/lib/market/presell";
import { foundPrinter, usePrinterLink } from "@/lib/print/printer-link";
import { usePrintAdvanced } from "@/lib/print/store";
import { cn } from "@/lib/utils";
import { ConnectDialog } from "./connect-dialog";
import { LeftPanel } from "./left-panel";
import { PrintingWindow } from "./printing-window";
import { usePrintPress, type PrintPlace, type PrintPress } from "./print-place";
import { ProcessPanel } from "./settings-panel";
import { SlicerCanvas } from "./slicer-canvas";
import { usePrint, type PrintState } from "./use-print";

export function PrintPage({
  id,
  productId,
}: {
  id: string;
  productId: string;
}) {
  const data = useProjectPageData(id, "project");
  const ready = data.state === "ready" ? data : null;
  const project = ready?.project ?? null;
  const view = ready?.view ?? null;
  const viewer = ready?.viewer ?? null;
  const product = view?.products.find((p) => p.id === productId) ?? null;
  const version = React.useMemo(
    () =>
      product && view ? productVersionView(product, view.versions, null) : null,
    [product, view],
  );
  const job = version?.build.job ?? null;
  const shownId = version?.productId ?? null;
  const bp = React.useMemo(
    () =>
      job && shownId
        ? (productsOf(job).find((x) => x.id === shownId) ?? null)
        : null,
    [job, shownId],
  );

  if (data.state === "loading") {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Spinner />
      </div>
    );
  }
  if (!project || !view || !viewer || !product) {
    return (
      <Message
        title="This product isn't here"
        body="It may have been deleted, or it is in another browser."
        href="/projects"
        link="My projects"
      />
    );
  }
  const productHref = `/projects/${project.id}/products/${product.id}`;
  if (!can(viewer, "facts.seeOwnerOnly")) {
    return (
      <Message
        title="Print is for the product's maker"
        body="Buy a Physical NFT copy to print it on your own printer."
        href={productHref}
        link="Back to the product"
      />
    );
  }
  if (
    !job ||
    !bp ||
    !bp.items.some((i) => i.kind === "3d" && i.status === "ready")
  ) {
    return (
      <Message
        title="Nothing to print yet"
        body="The product's 3D Module isn't built. Build it first, then print it here."
        href={productHref}
        link="Back to the product"
      />
    );
  }
  return (
    <OwnerSlicer
      project={project}
      product={product}
      job={job}
      bp={bp}
      productHref={productHref}
    />
  );
}

function Message({
  title,
  body,
  href,
  link,
}: {
  title: string;
  body: string;
  href: string;
  link: string;
}) {
  return (
    <div className="mx-auto flex max-w-[560px] flex-col items-center gap-6 px-6 py-24">
      <StateCard
        tone="empty"
        icon={<Icon icon={ThreeDPrinterIcon} size={24} />}
        title={title}
        body={body}
      />
      <Link href={href} className={cn(RAIL_LINK, "text-md leading-md")}>
        {link}
      </Link>
    </div>
  );
}

/** Send to manufacturing for the product, as its ⋯ menu does: the board and parts a filament printer can't make. */
function useManufacture(
  project: ManualProject,
  product: ProjectProduct,
): NonNullable<PrintPlace["manufacture"]> {
  const send = useSendToManufacturing();
  const [refused, setRefused] = React.useState<string | null>(null);
  const { store: presell } = usePresell();
  const target = React.useMemo(() => {
    void presell;
    const mfgProject = { id: project.id, name: project.name, image: null };
    const products: ProjectProductLike[] = [
      {
        id: product.id,
        name: product.name,
        job: product.built?.ref.job ?? null,
        bp: product.built?.product ?? null,
      },
    ];
    const only =
      productRowsOf(project).length > 1
        ? { productId: product.id, productName: product.name }
        : null;
    return {
      project: mfgProject,
      products,
      only,
      block: sendBlockOf(mfgProject, products, null, only),
    };
  }, [project, product.id, product.name, product.built, presell]);
  return {
    block: target.block,
    refused,
    run: () =>
      setRefused(send(target.project, target.products, null, target.only)),
  };
}

function OwnerSlicer({
  project,
  product,
  job,
  bp,
  productHref,
}: {
  project: ManualProject;
  product: ProjectProduct;
  job: BuildJob;
  bp: BuildProduct;
  productHref: string;
}) {
  const name = displayProductName(product.name);
  const manufacture = useManufacture(project, product);
  const router = useRouter();
  const place = React.useMemo<PrintPlace>(
    () => ({
      projectId: project.id,
      productId: product.id,
      title: product.name,
      units: null,
      open: () => undefined,
      manufacture,
    }),
    [project.id, product.id, product.name, manufacture],
  );
  React.useEffect(() => {
    document.title = `3D print · ${name} · IDEEZA`;
  }, [name]);
  // "Printing · n %" on the product opens this page with ?watch=1: the Printing window opens at once.
  const search = useSearchParams();
  const [watchFirst] = React.useState(() => search.get("watch") === "1");
  React.useEffect(() => {
    if (watchFirst) router.replace(window.location.pathname, { scroll: false });
  }, [watchFirst, router]);
  const slicer = useSlicer(job, bp, place, watchFirst);
  return (
    <SlicerWorkspace
      name={name}
      slicer={slicer}
      back={
        <IconButton
          hierarchy="ghost"
          size="sm"
          aria-label={`Back to ${name}`}
          icon={<Icon icon={ArrowLeft01Icon} />}
          onClick={() => router.push(`${productHref}?tab=3d`)}
        />
      }
    />
  );
}

export type Slicer = {
  state: PrintState;
  press: PrintPress;
  place: PrintPlace;
  picked: string | null;
  setPicked: (k: string | null) => void;
  overhangs: boolean;
  setOverhangs: (on: boolean) => void;
  connect: () => void;
  dialogs: React.ReactNode;
};

/** The slicer's state, for the 3D print page and a bought copy's print: the print, its press, the part picked, and
 *  the dialogs (connect the printer, a copy's units). */
export function useSlicer(
  job: BuildJob,
  bp: BuildProduct,
  place: PrintPlace,
  /** Open the Printing window at once: 3D print opened from the product's "Printing · n %". */
  watchFirst = false,
): Slicer {
  const state = usePrint(place.projectId, job, bp);
  const press = usePrintPress(state, place, watchFirst);
  const [connectOnly, setConnectOnly] = React.useState(false);
  const [, setLink] = usePrinterLink();
  // The part picked on the plate or in the Object list: both show it.
  const [picked, setPicked] = React.useState<string | null>(null);
  const [overhangs, setOverhangs] = React.useState(false);
  const { printer } = state;
  const dialogs = (
    <>
      <ConnectDialog
        open={press.connecting || connectOnly}
        printer={printer}
        printAfter={press.connecting}
        onConnected={() => {
          if (press.connecting) press.connected();
          else {
            if (printer) setLink(foundPrinter(printer.id, printer.name));
            setConnectOnly(false);
          }
        }}
        onClose={() => {
          press.closeConnect();
          setConnectOnly(false);
        }}
      />
      <ConfirmDialog
        open={!!press.asking}
        title="Print uses your copy's units"
        confirmLabel={
          press.asking && press.asking.units > 1
            ? `Print · use ${press.asking.units} units`
            : "Print · use 1 unit"
        }
        tone="primary"
        icon={ThreeDPrinterIcon}
        onConfirm={press.confirm}
        onCancel={press.cancel}
      >
        {press.asking
          ? `This copy can make ${press.asking.left} more unit${press.asking.left === 1 ? "" : "s"}. Printing uses ${press.asking.units}.`
          : ""}
      </ConfirmDialog>
    </>
  );
  return {
    state,
    press,
    place,
    picked,
    setPicked,
    overhangs,
    setOverhangs,
    connect: () => setConnectOnly(true),
    dialogs,
  };
}

/** The 3D print page: the bar, then the left panel, the canvas and the Process panel. */
export function SlicerWorkspace({
  name,
  slicer,
  back,
  headId,
}: {
  name: string;
  slicer: Slicer;
  back: React.ReactNode;
  headId?: string;
}) {
  const { state, press, place, picked, setPicked, overhangs, setOverhangs } =
    slicer;
  const [advanced, setAdvanced] = usePrintAdvanced();
  const [link] = usePrinterLink();
  const { printer, result, parts, settings, setSettings } = state;
  const onPlate = result?.plates.reduce((n, p) => n + p.placed.length, 0) ?? 0;
  const connected = !!printer && link?.printerId === printer.id;
  const printing = press.job?.status === "printing";
  const sending = press.sending !== null;
  const busy = printing || sending;
  const status =
    press.waits ??
    (printer
      ? connected
        ? `Ready to print on ${printer.name}`
        : `Print connects ${printer.name} first`
      : null);
  return (
    <div className="flex h-full min-h-0 flex-col [container-type:inline-size]">
      <header className="flex h-[48px] shrink-0 items-center gap-3 border-b border-solid border-border bg-bg-surface px-6">
        {back}
        <h1
          id={headId}
          className="m-0 min-w-0 truncate text-md font-semibold leading-md text-text-primary"
        >
          3D print{" "}
          <span className="font-regular text-text-secondary">· {name}</span>
        </h1>
        <Badge tone="neutral" className="[@container(max-width:639px)]:hidden">
          {onPlate} {onPlate === 1 ? "part" : "parts"} on the plate
        </Badge>
        {parts.printed.length > 0 && (
          <Menu
            label="Parts on the plate"
            items={parts.printed.map((p) => {
              const n = settings.copies[p.id] ?? 1;
              return {
                id: p.id,
                label: p.name,
                hint:
                  n === 0
                    ? "Left off the plate"
                    : n > 1
                      ? `${n} copies`
                      : undefined,
                checked: n > 0,
                onSelect: () =>
                  setSettings({
                    ...settings,
                    copies: { ...settings.copies, [p.id]: n > 0 ? 0 : 1 },
                  }),
              };
            })}
            trigger={(t) => (
              <button
                type="button"
                {...t}
                className={cn(
                  buttonVariants({ hierarchy: "secondary", size: "sm" }),
                  "shrink-0",
                )}
              >
                Parts
                <Icon icon={ArrowDown01Icon} size={14} />
              </button>
            )}
          />
        )}
        <div className="ml-auto flex min-w-0 items-center gap-4">
          {status && (
            <p
              id="print-status"
              aria-live="polite"
              className="m-0 min-w-0 truncate text-sm leading-sm text-text-secondary [@container(max-width:559px)]:hidden"
            >
              {state.slicing && !press.waits ? (
                <span className="inline-flex items-center gap-2">
                  <Spinner size={16} /> Slicing…
                </span>
              ) : (
                status
              )}
            </p>
          )}
          {busy ? (
            // While it sends or prints, the bar's button opens the Printing window (it is what is going on).
            <Button
              type="button"
              hierarchy="primary"
              size="sm"
              iconLeading={
                sending ? (
                  <Spinner size={16} />
                ) : (
                  <Icon icon={ThreeDPrinterIcon} size={16} />
                )
              }
              aria-haspopup="dialog"
              onClick={press.watch}
              className="shrink-0 tabular-nums"
            >
              {sending
                ? "Sending"
                : `Printing · ${Math.round((press.job?.progress ?? 0) * 100)} %`}
            </Button>
          ) : (
            <Button
              type="button"
              hierarchy="primary"
              size="sm"
              iconLeading={<Icon icon={ThreeDPrinterIcon} size={16} />}
              aria-disabled={press.waits ? true : undefined}
              aria-describedby={status ? "print-status" : undefined}
              onClick={press.press}
              className={cn(
                "shrink-0",
                press.waits && "opacity-[var(--opacity-disabled)]",
              )}
            >
              Print
            </Button>
          )}
        </div>
      </header>
      <div
        className={cn(
          "ds-scroll flex min-h-0 flex-1 flex-col overflow-y-auto",
          "[@container(min-width:960px)]:grid [@container(min-width:960px)_and_(max-width:1279px)]:grid-cols-[296px_minmax(0,1fr)_304px] [@container(min-width:1280px)]:grid-cols-[312px_minmax(0,1fr)_328px] [@container(min-width:960px)]:overflow-hidden",
        )}
      >
        <aside
          aria-label="Print setup"
          className={cn(
            "ds-scroll order-2 border-t border-solid border-border bg-bg-surface",
            "[@container(min-width:960px)]:order-none [@container(min-width:960px)]:min-h-0 [@container(min-width:960px)]:overflow-y-auto [@container(min-width:960px)]:border-r [@container(min-width:960px)]:border-t-0",
          )}
        >
          <LeftPanel
            state={state}
            press={press}
            place={place}
            picked={picked}
            setPicked={setPicked}
            overhangs={overhangs}
            setOverhangs={setOverhangs}
            onConnect={slicer.connect}
          />
        </aside>
        <div
          className={cn(
            "order-1 flex h-[560px] shrink-0 flex-col",
            "[@container(min-width:960px)]:order-none [@container(min-width:960px)]:h-auto [@container(min-width:960px)]:min-h-0",
          )}
        >
          <SlicerCanvas
            state={state}
            picked={picked}
            setPicked={setPicked}
            overhangs={overhangs}
          />
        </div>
        <aside
          aria-label="Process"
          className={cn(
            "ds-scroll order-3 border-t border-solid border-border bg-bg-surface",
            "[@container(min-width:960px)]:order-none [@container(min-width:960px)]:min-h-0 [@container(min-width:960px)]:overflow-y-auto [@container(min-width:960px)]:border-l [@container(min-width:960px)]:border-t-0",
          )}
        >
          <ProcessPanel
            state={state}
            material={parts.material}
            advanced={advanced}
            setAdvanced={setAdvanced}
          />
        </aside>
      </div>
      {slicer.dialogs}
      <PrintingWindow name={name} state={state} press={press} />
    </div>
  );
}
