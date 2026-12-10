// The Print page's words for the printer list, whether the parts fit, and supports.

import { PRINTERS, type PrinterId } from "@/lib/print/profiles";
import type { PrintState } from "./use-print";

export const PRINTER_OPTIONS: {
  value: PrinterId;
  label: string;
  sub?: string;
}[] = [
  ...PRINTERS.map((p) => ({
    value: p.id,
    label: p.name,
    sub: `${p.plate[0]} × ${p.plate[1]} × ${p.plate[2]} mm`,
  })),
  { value: "other", label: "Another printer", sub: "Set its plate size below" },
];

const mm = (s: readonly number[]) =>
  `${s.map((n) => Math.round(n)).join(" × ")} mm`;

/** Whether the parts fit the printer, in words: the line under Printer. */
export function fitWords(state: PrintState): {
  text: string;
  tone: "ok" | "warn" | "quiet";
} {
  const { result, printer, parts } = state;
  if (!printer)
    return { text: "Pick the printer you print on.", tone: "quiet" };
  if (parts.failed)
    return { text: "The 3D model couldn't be read.", tone: "warn" };
  if (!result) return { text: "Checking it fits…", tone: "quiet" };
  if (result.tooBig.length) {
    const t = result.tooBig[0];
    return {
      text: `The ${t.name.replace(/^Enclosure /, "").toLowerCase()} is ${mm(t.size)}; your printer takes ${mm(printer.plate)}.`,
      tone: "warn",
    };
  }
  const n = result.plates.length;
  return {
    text: n === 1 ? "Fits on one plate." : `Fits on ${n} plates.`,
    tone: "ok",
  };
}

/** Supports, in words, from the sliced layers. */
export function supportWords(state: PrintState): string {
  if (state.settings.supports === "off") return "Off";
  if (!state.result) return "Auto";
  const any = state.result.plates.some((p) =>
    p.layers.some((l) => l.paths.some((x) => x.kind === "support")),
  );
  return any ? "Added under parts that hang over" : "None needed";
}
