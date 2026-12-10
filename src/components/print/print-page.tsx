"use client";

// /projects/<id>/products/<pid>/print — our own slicer (owner, 2026-12-10): the plate with the parts on it
// or every layer of the nozzle's lines, the print's properties beside it (printer, material, quality,
// infill, walls, supports, brim, scale, how many of each part), what isn't printed with Send to
// manufacturing, and Print, which saves the file for your printer. Computer only, like the editors.

import * as React from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { ThreeDPrinterIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import {
  Button,
  ConfirmDialog,
  NumberInput,
  ProgressBar,
  Segmented,
  SelectMenu,
  Slider,
  Spinner,
  StateCard,
  Toggle,
} from "@/components/ideeza";
import { Breadcrumb } from "@/components/projects/details/breadcrumb";
import { ProjectFrame } from "@/components/projects/details/frame";
import { RAIL_LINK } from "@/components/projects/details/rail-versions";
import { useProjectPageData } from "@/components/projects/details/use-project-page-data";
import { productsOf, type BuildJob, type BuildProduct } from "@/lib/create/history";
import { can } from "@/lib/manual/permissions";
import { productVersionView } from "@/lib/manual/product-page";
import { displayProductName } from "@/lib/manual/products-tab-view";
import { MATERIALS, materialOf, QUALITY, type MaterialId, type QualityId } from "@/lib/print/profiles";
import { durationWords, totalsOf, type PathKind } from "@/lib/print/slice";
import { cn } from "@/lib/utils";
import { KIND_LABEL, type PlateMode } from "./plate-canvas";
import { ConnectDialog } from "./connect-dialog";
import { fitWords, PRINTER_OPTIONS, supportWords } from "./print-words";
import { usePrintPress, type PrintPlace, type PrintPress } from "./print-place";
import { usePrint, type PrintState } from "./use-print";
import { foundPrinter, usePrinterLink } from "@/lib/print/printer-link";

const PlateCanvas = dynamic(() => import("./plate-canvas"), { ssr: false });

const KIND_DOT: Record<PathKind, string> = {
  outer: "bg-[var(--color-icon-brand)]",
  inner: "bg-[var(--color-icon-blue)]",
  solid: "bg-[var(--color-icon-warning)]",
  sparse: "bg-[var(--color-icon-success)]",
  support: "bg-[var(--color-text-tertiary)]",
  brim: "bg-[var(--color-text-secondary)]",
};

export function PrintPage({ id, productId }: { id: string; productId: string }) {
  const data = useProjectPageData(id, "project");
  const ready = data.state === "ready" ? data : null;
  const project = ready?.project ?? null;
  const view = ready?.view ?? null;
  const viewer = ready?.viewer ?? null;
  const product = view?.products.find((p) => p.id === productId) ?? null;
  const version = React.useMemo(() => (product && view ? productVersionView(product, view.versions, null) : null), [product, view]);
  const job = version?.build.job ?? null;
  const shownId = version?.productId ?? null;
  const bp = React.useMemo(() => (job && shownId ? (productsOf(job).find((x) => x.id === shownId) ?? null) : null), [job, shownId]);

  if (data.state === "loading") {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Spinner />
      </div>
    );
  }
  if (!project || !view || !viewer || !product) {
    return <Message title="This product isn't here" body="It may have been deleted, or it is in another browser." href="/projects" link="My projects" />;
  }
  const productHref = `/projects/${project.id}/products/${product.id}`;
  if (!can(viewer, "facts.seeOwnerOnly")) {
    return <Message title="Print is for the product's maker" body="Buy a Physical NFT copy to print it on your own printer." href={productHref} link="Back to the product" />;
  }
  if (!job || !bp || !bp.items.some((i) => i.kind === "3d" && i.status === "ready")) {
    return <Message title="Nothing to print yet" body="The product's 3D Module isn't built. Build it first, then print it here." href={productHref} link="Back to the product" />;
  }
  return <OwnerSlicer projectId={project.id} projectName={project.name} productId={product.id} productName={product.name} job={job} bp={bp} productHref={productHref} />;
}

function Message({ title, body, href, link }: { title: string; body: string; href: string; link: string }) {
  return (
    <div className="mx-auto flex max-w-[560px] flex-col items-center gap-6 px-6 py-24">
      <StateCard tone="empty" icon={<Icon icon={ThreeDPrinterIcon} size={24} />} title={title} body={body} />
      <Link href={href} className={cn(RAIL_LINK, "text-md")}>
        {link}
      </Link>
    </div>
  );
}

function OwnerSlicer({
  projectId,
  projectName,
  productId,
  productName,
  job,
  bp,
  productHref,
}: {
  projectId: string;
  projectName: string;
  productId: string;
  productName: string;
  job: BuildJob;
  bp: BuildProduct;
  productHref: string;
}) {
  const name = displayProductName(productName);
  const place = React.useMemo<PrintPlace>(
    () => ({ projectId, productId, title: productName, units: null, open: () => undefined }),
    [projectId, productId, productName],
  );
  React.useEffect(() => {
    document.title = `Print · ${name} · IDEEZA`;
  }, [name]);
  const view = useSlicer(job, bp, place);
  return (
    <div className="[container-type:inline-size]">
      <ProjectFrame
        breadcrumb={
          <Breadcrumb
            trail={[
              { label: "My projects", href: "/projects" },
              { label: projectName, href: `/projects/${projectId}` },
              { label: name, href: `${productHref}?tab=3d` },
              { label: "Print" },
            ]}
          />
        }
        main={
          <div className="flex flex-col gap-6">
            <header className="flex flex-col gap-2">
              <h1 className="text-2xl font-semibold text-text-primary">Print {name}</h1>
              <p className="text-md text-text-secondary">Connect your printer, check the plate and every layer, then Print.</p>
            </header>
            {view.main}
          </div>
        }
        rail={view.rail}
      />
      {view.dialogs}
    </div>
  );
}

/** The slicer itself, for the Print page and a bought copy's print: the view, the properties, and the dialogs. */
export function useSlicer(job: BuildJob, bp: BuildProduct, place: PrintPlace): { main: React.ReactNode; rail: React.ReactNode; dialogs: React.ReactNode } {
  const state = usePrint(place.projectId, job, bp);
  const press = usePrintPress(state, place);
  const [mode, setMode] = React.useState<PlateMode>("plate");
  const [plateIx, setPlateIx] = React.useState(0);
  const [layer, setLayer] = React.useState<number | null>(null);
  const [connectOnly, setConnectOnly] = React.useState(false);
  const [link, setLink] = usePrinterLink();
  const { result, printer } = state;
  const plates = result?.plates ?? [];
  const plate = plates[Math.min(plateIx, Math.max(0, plates.length - 1))] ?? null;
  const layers = plate?.layers.length ?? 0;
  const shown = layer === null ? layers - 1 : Math.min(layer, layers - 1);
  const totals = result && !result.tooBig.length ? totalsOf(result) : null;

  const kindsShown = React.useMemo(() => {
    const s = new Set<PathKind>();
    plate?.layers.forEach((l) => l.paths.forEach((p) => s.add(p.kind)));
    return (Object.keys(KIND_LABEL) as PathKind[]).filter((k) => s.has(k));
  }, [plate]);

  const main = (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col overflow-hidden rounded-2xl border border-solid border-border bg-bg-surface">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-solid border-border px-4 py-3">
          <Segmented
            label="View"
            size="sm"
            tone="tint"
            value={mode}
            onChange={setMode}
            options={[
              { value: "plate", label: "Plate" },
              { value: "layers", label: "Layers" },
            ]}
          />
          {plates.length > 1 && (
            <Segmented
              label="Plate"
              size="sm"
              tone="tint"
              value={String(Math.min(plateIx, plates.length - 1))}
              onChange={(v) => {
                setPlateIx(Number(v));
                setLayer(null);
              }}
              options={plates.map((_, i) => ({ value: String(i), label: `Plate ${i + 1}` }))}
            />
          )}
        </div>
        <div className="relative h-[min(600px,62vh)] min-h-[360px] bg-bg-page">
          {printer ? (
            <PlateCanvas plate={plate} printer={printer} mode={mode} layer={Math.max(0, shown)} />
          ) : (
            <div className="flex h-full items-center justify-center p-6">
              <StateCard
                tone="empty"
                icon={<Icon icon={ThreeDPrinterIcon} size={24} />}
                title="Pick your printer"
                body="The plate, the time and the print follow the printer you print on."
              />
            </div>
          )}
          {printer && state.slicing && (
            <div className="pointer-events-none absolute left-4 top-4 inline-flex items-center gap-2 rounded-full bg-bg-surface px-3 py-1 text-sm text-text-secondary">
              <Spinner size={16} /> Slicing…
            </div>
          )}
        </div>
        {mode === "layers" && layers > 0 && (
          <div className="flex flex-col gap-3 border-t border-solid border-border px-4 py-3">
            <div className="flex items-center gap-4">
              <Slider
                value={shown + 1}
                min={1}
                max={layers}
                onValueChange={(v) => setLayer(v - 1)}
                aria-label="Layer"
                valueLabel={(v) => `Layer ${v}`}
                className="min-w-0 flex-1"
              />
              <span className="shrink-0 text-sm tabular-nums text-text-secondary">
                Layer {shown + 1} of {layers} · {plate!.layers[shown].z.toFixed(2)} mm
              </span>
            </div>
            <ul role="list" className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-text-secondary">
              {kindsShown.map((k) => (
                <li key={k} className="inline-flex items-center gap-2">
                  <span aria-hidden className={cn("size-2 rounded-full", KIND_DOT[k])} />
                  {KIND_LABEL[k]}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      <JobCard press={press} />

      <div className="flex flex-col gap-4 rounded-2xl border border-solid border-border bg-bg-surface p-5 [@container(min-width:720px)]:flex-row [@container(min-width:720px)]:items-center">
        <dl className="m-0 grid min-w-0 flex-1 grid-cols-2 gap-x-6 gap-y-2 [@container(min-width:560px)]:grid-cols-4">
          <Total label="Time">{totals ? durationWords(totals.seconds) : "—"}</Total>
          <Total label="Filament">{totals ? `${Math.round(totals.grams)} g · ${totals.meters.toFixed(1)} m` : "—"}</Total>
          <Total label="Layers">{totals ? totals.layers : "—"}</Total>
          <Total label="Plates">{result && !result.tooBig.length ? plates.length : "—"}</Total>
        </dl>
        <Button
          type="button"
          hierarchy="primary"
          size="md"
          iconLeading={<Icon icon={ThreeDPrinterIcon} size={16} />}
          aria-disabled={press.waits ? true : undefined}
          onClick={press.press}
          className={cn("[@container(min-width:720px)]:min-w-[160px]", press.waits && "opacity-[var(--opacity-disabled)]")}
        >
          Print
        </Button>
      </div>
      <p aria-live="polite" className="-mt-2 text-sm leading-relaxed text-text-secondary empty:hidden">
        {press.sending === null && !press.job?.status.startsWith("print") ? (press.waits ?? "") : ""}
      </p>
    </div>
  );

  const dialogs = (
    <>
      <ConnectDialog
        open={press.connecting || connectOnly}
        printer={printer}
        printAfter={press.connecting}
        onConnected={() => {
          if (press.connecting) press.connected();
          else if (printer) {
            setLink(foundPrinter(printer.id, printer.name));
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
        confirmLabel={press.asking && press.asking.units > 1 ? `Print · use ${press.asking.units} units` : "Print · use 1 unit"}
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

  const connected = !!printer && link?.printerId === printer.id;
  return {
    main,
    rail: (
      <Properties
        state={state}
        units={place.units}
        connection={
          printer ? (
            connected ? (
              <span className="inline-flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="inline-flex items-center gap-2 text-text-success">
                  <span aria-hidden className="size-2 rounded-full bg-[var(--color-icon-success)]" />
                  Connected
                </span>
                <button type="button" className={RAIL_LINK} onClick={() => setLink(null)}>
                  Disconnect
                </button>
              </span>
            ) : (
              <span className="inline-flex flex-wrap items-center gap-x-3 gap-y-1">
                <span>Not connected</span>
                <button type="button" className={RAIL_LINK} onClick={() => setConnectOnly(true)}>
                  Connect
                </button>
              </span>
            )
          ) : null
        }
      />
    ),
    dialogs,
  };
}

/** What the printer is doing with this product: sending, printing (with the layer and when it's done), done, stopped. */
function JobCard({ press }: { press: PrintPress }) {
  const clock = (t: number) => new Date(t).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  if (press.sending !== null) {
    return (
      <section aria-live="polite" className="flex flex-col gap-3 rounded-2xl border border-solid border-border bg-bg-surface p-5">
        <p className="m-0 inline-flex items-center gap-2 text-md font-semibold text-text-primary">
          <Spinner size={16} /> Sending it to your printer
        </p>
        <ProgressBar value={press.sending} label="Sending to the printer" size="sm" />
      </section>
    );
  }
  const j = press.job;
  if (!j) return null;
  const pct = Math.round(j.progress * 100);
  return (
    <section aria-live="polite" className="flex flex-col gap-3 rounded-2xl border border-solid border-border bg-bg-surface p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="m-0 text-md font-semibold text-text-primary">
          {j.status === "printing"
            ? `Printing on ${j.job.printerName} · ${pct} %`
            : j.status === "done"
              ? `Printed on ${j.job.printerName}`
              : `Stopped on ${j.job.printerName}`}
        </p>
        {j.status === "printing" && (
          <Button type="button" hierarchy="secondary" size="sm" onClick={press.stop}>
            Stop print
          </Button>
        )}
      </div>
      {j.status === "printing" && <ProgressBar value={pct} label="Print progress" size="sm" />}
      <p className="m-0 text-sm text-text-secondary">
        {j.status === "printing"
          ? `Layer ${j.layer} of ${j.job.layers} · done about ${clock(j.endsAt)}`
          : j.status === "done"
            ? `Finished at ${clock(j.endsAt)}. Take it off the plate once it has cooled.`
            : `Stopped at layer ${j.layer} of ${j.job.layers}. Print starts it again from the first layer.`}
      </p>
    </section>
  );
}

function Total({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <dt className="text-sm text-text-secondary">{label}</dt>
      <dd className="m-0 text-md font-semibold tabular-nums text-text-primary">{children}</dd>
    </div>
  );
}

function Group({ title, children, hint }: { title: string; children: React.ReactNode; hint?: React.ReactNode }) {
  const id = React.useId();
  return (
    <section aria-labelledby={id} className="flex flex-col gap-3">
      <h2 id={id} className="text-md font-semibold text-text-primary">
        {title}
      </h2>
      {children}
      {hint ? <div className="text-sm leading-relaxed text-text-secondary">{hint}</div> : null}
    </section>
  );
}

function Properties({
  state,
  connection,
  units,
}: {
  state: PrintState;
  connection: React.ReactNode;
  units: PrintPlace["units"];
}) {
  const { settings, setSettings, result, parts } = state;
  const set = (patch: Partial<typeof settings>) => setSettings({ ...settings, ...patch });
  const fit = fitWords(state);
  const mat = materialOf(settings.material);
  const quality = QUALITY.find((q) => q.id === settings.quality)!;
  const other = state.choice.id === "other";
  const setOther = (i: 0 | 1 | 2 | 3, v: string) => {
    const n = Number(v);
    if (!Number.isFinite(n)) return;
    const o = state.choice.other;
    const plate: [number, number, number] = [...o.plate];
    if (i !== 3) plate[i] = Math.max(50, Math.min(1000, Math.round(n)));
    state.setChoice({ ...state.choice, other: { plate, nozzle: i === 3 ? Math.max(0.2, Math.min(1.2, n)) : o.nozzle } });
  };

  return (
    <aside aria-label="Print properties" className="flex min-w-0 flex-col gap-8 rounded-2xl border border-solid border-border bg-bg-surface p-6">
      <Group
        title="Printer"
        hint={
          <span className="flex flex-col gap-1">
            <span className={fit.tone === "ok" ? "text-text-success" : fit.tone === "warn" ? "text-text-warning" : undefined}>{fit.text}</span>
            {connection}
            {units && <span>Each print uses 1 unit of your copy · {units.left} left</span>}
          </span>
        }
      >
        <SelectMenu
          value={state.choice.id}
          onChange={(v) => state.setChoice({ ...state.choice, id: v })}
          options={PRINTER_OPTIONS}
          placeholder="Pick your printer"
          ariaLabel="Printer"
        />
        {other && (
          <div className="grid grid-cols-2 gap-3">
            {(["Width", "Depth", "Height"] as const).map((label, i) => (
              <label key={label} className="flex flex-col gap-1 text-sm text-text-secondary">
                {label}, mm
                <NumberInput
                  value={String(state.choice.other.plate[i])}
                  onChange={(v) => setOther(i as 0 | 1 | 2, v)}
                  min={50}
                  max={1000}
                  step={10}
                  ariaLabel={`Plate ${label.toLowerCase()}`}
                  stepsWhat={`plate ${label.toLowerCase()}`}
                />
              </label>
            ))}
            <label className="flex flex-col gap-1 text-sm text-text-secondary">
              Nozzle, mm
              <NumberInput
                value={String(state.choice.other.nozzle)}
                onChange={(v) => setOther(3, v)}
                min={0.2}
                max={1.2}
                step={0.2}
                ariaLabel="Nozzle"
                stepsWhat="nozzle"
              />
            </label>
          </div>
        )}
      </Group>

      <Group title="Material" hint={`${mat.note} · nozzle ${mat.nozzleC} °C, bed ${mat.bedC} °C`}>
        <Segmented
          label="Material"
          tone="tint"
          size="sm"
          value={settings.material}
          onChange={(v) => set({ material: v as MaterialId })}
          options={MATERIALS.map((m) => ({ value: m.id, label: m.id }))}
        />
      </Group>

      <Group title="Quality" hint={`${quality.layer} mm layers`}>
        <Segmented
          label="Quality"
          tone="tint"
          size="sm"
          value={settings.quality}
          onChange={(v) => set({ quality: v as QualityId })}
          options={QUALITY.map((q) => ({ value: q.id, label: q.label }))}
        />
      </Group>

      <Group title={`Infill · ${settings.infill} %`} hint="How full the inside is. 15 % is plenty for a case.">
        <Slider value={settings.infill} min={0} max={100} step={5} onValueChange={(v) => set({ infill: v })} aria-label="Infill" valueLabel={(v) => `${v} %`} />
      </Group>

      <Group title="Walls">
        <Segmented
          label="Walls"
          tone="tint"
          size="sm"
          value={String(settings.walls)}
          onChange={(v) => set({ walls: Number(v) as 2 | 3 | 4 })}
          options={[
            { value: "2", label: "2" },
            { value: "3", label: "3" },
            { value: "4", label: "4" },
          ]}
        />
      </Group>

      <Group title="Supports and brim">
        <Row label="Supports where it hangs over" sub={supportWords(state)}>
          <Toggle checked={settings.supports === "auto"} onChange={() => set({ supports: settings.supports === "auto" ? "off" : "auto" })} aria-label="Supports" />
        </Row>
        <Row label="Brim" sub="A thin rim round the first layer, so it stays down">
          <Toggle checked={settings.brim} onChange={() => set({ brim: !settings.brim })} aria-label="Brim" />
        </Row>
      </Group>

      {(settings.scale !== 100 || (result?.tooBig.length ?? 0) > 0) && (
        <Group
          title={`Scale · ${settings.scale} %`}
          hint={
            result?.fitScale ? (
              <button type="button" className={RAIL_LINK} onClick={() => set({ scale: result.fitScale! })}>
                Scale to fit ({result.fitScale} %)
              </button>
            ) : (
              "Printed smaller than the real product."
            )
          }
        >
          <Slider value={settings.scale} min={10} max={100} step={1} onValueChange={(v) => set({ scale: v })} aria-label="Scale" valueLabel={(v) => `${v} %`} />
        </Group>
      )}

      <Group title="On the plate">
        <ul role="list" className="flex flex-col gap-3">
          {parts.printed.map((p) => (
            <li key={p.id} className="flex items-center justify-between gap-3">
              <span className="flex min-w-0 flex-col">
                <span className="text-md font-medium text-text-primary">{p.name}</span>
                <span className="text-sm text-text-secondary">{p.size.map((n) => Math.round(n)).join(" × ")} mm</span>
              </span>
              <NumberInput
                size="sm"
                value={String(settings.copies[p.id] ?? 1)}
                onChange={(v) => {
                  const n = Math.max(0, Math.min(10, Math.round(Number(v) || 0)));
                  set({ copies: { ...settings.copies, [p.id]: n } });
                }}
                min={0}
                max={10}
                ariaLabel={`How many of the ${p.name}`}
                stepsWhat={p.name}
                className="w-[112px] shrink-0"
              />
            </li>
          ))}
        </ul>
      </Group>

      {parts.notPrinted.length > 0 && (
        <Group title="Not printed" hint="A filament printer can't make a circuit board or chips. Send to manufacturing makes them.">
          <ul role="list" className="flex flex-col gap-1 text-sm text-text-secondary">
            {parts.notPrinted.slice(0, 8).map((p) => (
              <li key={p.ref + p.name}>
                {p.name} <span className="text-text-tertiary">· {p.ref}</span>
              </li>
            ))}
            {parts.notPrinted.length > 8 && <li>and {parts.notPrinted.length - 8} more</li>}
          </ul>
        </Group>
      )}

      <button type="button" className={cn(RAIL_LINK, "self-start text-sm")} onClick={state.resetSettings}>
        Back to the recommended settings
      </button>
    </aside>
  );
}

function Row({ label, sub, children }: { label: string; sub: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <span className="flex min-w-0 flex-col">
        <span className="text-md text-text-primary">{label}</span>
        <span className="text-sm text-text-secondary">{sub}</span>
      </span>
      {children}
    </div>
  );
}
