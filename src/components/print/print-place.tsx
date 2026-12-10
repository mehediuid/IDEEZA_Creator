"use client";

// Where a product is printed from (owner, 2026-12-10): the product page lets its maker print, the Purchased
// page a Physical NFT copy's holder (one unit a print). No place given = no Print (a buyer's view, a
// preview, a post).
//
// The Print press (`usePrintPress`) is the Print page's: why it waits, the unit question for a copy, the
// printer connected first when it isn't, the job sent to it, and the print running on it — no file to
// download (owner: "Print connects the printer and prints, done").

import * as React from "react";
import { addPrintJob, foundPrinter, stopPrintJob, usePrinterLink, usePrintJobs, type PrintJob } from "@/lib/print/printer-link";
import { totalsOf } from "@/lib/print/slice";
import type { PrintState } from "./use-print";

export type PrintPlace = {
  projectId: string;
  productId: string;
  /** The product's name. */
  title: string;
  /** A Physical NFT copy's units: how many are left and the way to take them. Null for your own product. */
  units: { left: number; take: (n: number) => boolean } | null;
  /** Opens the Print page. */
  open: () => void;
};

export const PrintPlaceContext = React.createContext<PrintPlace | null>(null);

export function usePrintPlace(): PrintPlace | null {
  return React.useContext(PrintPlaceContext);
}

export function printHref(projectId: string, productId: string): string {
  return `/projects/${projectId}/products/${productId}/print`;
}

/** How many units a print makes: the most copies of any one part on the plates. */
export function unitsOf(state: PrintState): number {
  const counts = state.parts.printed.map((p) => state.settings.copies[p.id] ?? 1);
  return Math.max(1, ...counts);
}

export type JobView = { job: PrintJob; status: "printing" | "done" | "stopped"; progress: number; layer: number; endsAt: number };

/** This product's latest print, where it stands now. */
export function useJobView(projectId: string, productId: string): JobView | null {
  const jobs = usePrintJobs();
  const job = [...jobs].reverse().find((j) => j.projectId === projectId && j.productId === productId) ?? null;
  const [now, setNow] = React.useState(() => Date.now());
  const running = !!job && !job.stoppedAt && now < job.startedAt + job.seconds * 1000;
  React.useEffect(() => {
    if (!running) return;
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, [running]);
  if (!job) return null;
  const endsAt = job.startedAt + job.seconds * 1000;
  const at = job.stoppedAt ?? Math.min(now, endsAt);
  const progress = Math.max(0, Math.min(1, (at - job.startedAt) / (job.seconds * 1000)));
  return {
    job,
    status: job.stoppedAt ? "stopped" : now >= endsAt ? "done" : "printing",
    progress,
    layer: Math.max(1, Math.ceil(progress * job.layers)),
    endsAt,
  };
}

export type PrintPress = {
  /** Why Print can't go yet, in words; null when it can. */
  waits: string | null;
  press: () => void;
  /** A copy's print asks first: the question while it is open. */
  asking: { units: number; left: number } | null;
  confirm: () => void;
  cancel: () => void;
  /** The printer isn't connected yet: the Connect dialog is open. */
  connecting: boolean;
  /** Connected from the dialog: the print it was opened for goes on. */
  connected: () => void;
  closeConnect: () => void;
  /** Sending the job to the printer, 0–100; null when not sending. */
  sending: number | null;
  job: JobView | null;
  stop: () => void;
};

const SEND_MS = 2400;

export function usePrintPress(state: PrintState, place: PrintPlace): PrintPress {
  const [asking, setAsking] = React.useState<{ units: number; left: number } | null>(null);
  const [connecting, setConnecting] = React.useState(false);
  const [sending, setSending] = React.useState<number | null>(null);
  const [link, setLink] = usePrinterLink();
  const job = useJobView(place.projectId, place.productId);
  const { printer, result, parts } = state;
  const units = unitsOf(state);
  const printing = job?.status === "printing";

  const waits = !parts.printed.length
    ? "This product has no case to print."
    : parts.failed
      ? "The 3D model couldn't be read. Try again in a moment."
      : !printer
        ? "Pick your printer first."
        : !result
          ? "Getting the print ready…"
          : result.tooBig.length
            ? "A part is bigger than your printer. Scale it to fit first."
            : !result.plates.length
              ? "Nothing is on the plate."
              : printing
                ? `${job!.job.printerName} is printing this now.`
                : sending !== null
                  ? "Sending it to your printer…"
                  : place.units && place.units.left < units
                    ? place.units.left === 0
                      ? "This copy has no units left."
                      : `This copy has ${place.units.left} unit${place.units.left === 1 ? "" : "s"} left; the plate makes ${units}.`
                    : null;

  const send = React.useCallback(() => {
    if (!printer || !result) return;
    if (place.units && !place.units.take(units)) return;
    const totals = totalsOf(result);
    setSending(0);
    const t0 = Date.now();
    const tick = window.setInterval(() => {
      const p = Math.min(100, Math.round(((Date.now() - t0) / SEND_MS) * 100));
      setSending(p);
      if (p >= 100) {
        window.clearInterval(tick);
        addPrintJob({
          id: `pj_${Date.now().toString(36)}`,
          projectId: place.projectId,
          productId: place.productId,
          title: place.title,
          printerName: printer.name,
          startedAt: Date.now(),
          seconds: totals.seconds,
          layers: totals.layers,
          stoppedAt: null,
        });
        setSending(null);
      }
    }, 120);
  }, [printer, result, place, units]);

  const go = React.useCallback(() => {
    if (!printer) return;
    if (!link || link.printerId !== printer.id) setConnecting(true);
    else send();
  }, [printer, link, send]);

  return {
    waits,
    press: () => {
      if (waits) return;
      if (place.units) setAsking({ units, left: place.units.left });
      else go();
    },
    asking,
    confirm: () => {
      setAsking(null);
      go();
    },
    cancel: () => setAsking(null),
    connecting,
    connected: () => {
      if (printer) setLink(foundPrinter(printer.id, printer.name));
      setConnecting(false);
      send();
    },
    closeConnect: () => setConnecting(false),
    sending,
    job,
    stop: () => {
      if (job) stopPrintJob(job.job.id, Date.now());
    },
  };
}
