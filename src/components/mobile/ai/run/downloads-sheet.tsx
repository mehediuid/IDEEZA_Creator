"use client";

// ⋯ › Download files on the phone's run screen (M09): the product's files, as the web's Download menu lists them
// (ai-workspace/header.tsx) — each with its piece's icon, its name and what it is ("CSV · 267 bytes",
// "ZIP · PlatformIO project · 7 files · 2 KB"), taken on its own with a tap; one not ready yet is greyed and says why.
// The sheet's one primary, Download all, takes every ready file in one .zip. The files are made here from the build
// (ai-workspace/downloads.tsx), the same files the web gives.
//
// The phone names and keeps them its own way (round 3 audit M10), here only, so the web's list is unchanged: each row
// is named by its piece as the tiles and the viewer say it (BOM, Firmware, Schematic for the netlist, 3D Module); a
// row shows only when it has a real file, or while its piece is still being made (then why, in the phone's words). So
// no 3D row for a stand-in model, and no board-files row: those are made in the PCB editor, on a computer.

import * as React from "react";
import { ArrowDown01Icon, Download04Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Button } from "@/components/ideeza/button";
import type { Run } from "@/components/ai-workspace/use-run";
import { downloadAllFiles, downloadFile, fileRowsOf, readyCount, type FileRow } from "@/components/ai-workspace/downloads";
import { issuesWords } from "@/components/ai-workspace/needs";
import { PIECE_NAME } from "@/lib/ai-run/status";
import { productsOf, type BuildItemKind, type BuildProduct } from "@/lib/create/history";
import { cn } from "@/lib/utils";
import { LIST_CARD, LIST_DIVIDERS, LIST_ROW } from "../../kit/list";
import { Sheet } from "../../kit/sheet";
import { useToast } from "../../kit/toast";
import { T } from "../../type";
import { PIECE_ICON } from "../build";

const isReady = (row: FileRow) => !!(row.text || row.bundle || row.glb);

/** A file row as the phone lists it: named by its piece, the piece it is shown under, and why it waits. */
type PhoneRow = FileRow & { shown: BuildItemKind };

/** The phone's own name and piece for each of the web's file rows; a row not here is never listed on the phone. */
const PHONE_FILE: Record<string, { name: string; shown: BuildItemKind; format?: (row: FileRow) => string }> = {
  parts: { name: "BOM", shown: "parts" },
  code: { name: "Firmware", shown: "code" },
  // Which pin joins which: the Schematic's connections, as a table.
  netlist: { name: "Schematic", shown: "wiring", format: (row) => `Netlist · ${row.format}` },
  model: { name: "3D Module", shown: "3d" },
};

/** The rows the phone lists, in the web's order: a real file, or a piece still on its way (with the phone's words). */
export function phoneFileRowsOf(rows: FileRow[], product: BuildProduct): PhoneRow[] {
  const out: PhoneRow[] = [];
  for (const row of rows) {
    const own = PHONE_FILE[row.key];
    if (!own) continue;
    const base = { ...row, name: own.name, shown: own.shown, format: own.format ? own.format(row) : row.format };
    if (isReady(row)) {
      out.push({ ...base, reason: undefined });
      continue;
    }
    // A model is listed only once there is a file of it: what the 3D view draws may be no file at all.
    if (row.key === "model") continue;
    const item = product.items.find((i) => i.kind === own.shown && i.status !== "skipped");
    if (!item || item.status === "ready") continue;
    const name = PIECE_NAME[own.shown];
    const reason =
      item.status === "failed"
        ? `The ${name} didn't finish.`
        : item.status === "building"
          ? `Ready once the ${name} is built.`
          : `Ready once the ${name} is built. It hasn't started yet.`;
    out.push({ ...base, reason });
  }
  return out;
}

export function DownloadsSheet({ r, productId, open, onClose }: { r: Run; productId: string; open: boolean; onClose: () => void }) {
  const toast = useToast();
  const job = r.job;
  const wp = r.products.find((p) => p.id === productId) ?? null;
  const bp = React.useMemo(() => (job ? (productsOf(job).find((p) => p.id === productId) ?? null) : null), [job, productId]);
  const powerWaits = (wp?.openQuestions ?? 0) > 0;
  const rows = React.useMemo(() => (job && bp ? phoneFileRowsOf(fileRowsOf(job, bp, powerWaits), bp) : []), [job, bp, powerWaits]);
  const ready = readyCount(rows);
  const [busy, setBusy] = React.useState<string | null>(null);

  // An open issue on the piece a file is listed under (an Assembly issue shows on the 3D Module's file, as on the web).
  const issuesOn = (row: PhoneRow) => r.openIssues.filter((i) => i.productId === productId && (i.piece === "assembly" ? "3d" : i.piece) === row.shown).length;

  const one = async (row: PhoneRow) => {
    if (busy) return;
    setBusy(row.key);
    const ok = await downloadFile(row);
    setBusy(null);
    if (!ok) toast({ title: "The 3D Module couldn't be downloaded. Try again.", lead: "error" });
  };
  const all = async () => {
    if (busy || !bp) return;
    setBusy("all");
    const whole = await downloadAllFiles(rows, bp);
    setBusy(null);
    if (!whole) toast({ title: "The 3D Module couldn't be added; the other files are in the .zip.", lead: "error" });
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Download files"
      description={
        rows.length === 0
          ? "The files come once the build makes them."
          : `${ready} of ${rows.length} ${rows.length === 1 ? "file" : "files"} ready${wp && r.products.length > 1 ? ` for ${wp.name}` : ""}.`
      }
      actions={
        <Button
          hierarchy="primary"
          size="lg"
          className="w-full"
          iconLeading={<Icon icon={Download04Icon} size={18} />}
          disabled={ready === 0 || busy !== null}
          loading={busy === "all"}
          onClick={() => void all()}
        >
          Download all
        </Button>
      }
    >
      {rows.length > 0 && (
        <ul className={cn(LIST_CARD, LIST_DIVIDERS)}>
          {rows.map((row) => {
            const can = isReady(row);
            const issues = can ? issuesOn(row) : 0;
            const hint = can ? [row.format, row.glb ? null : row.size, issues ? issuesWords(issues) : null].filter(Boolean).join(" · ") : row.reason;
            return (
              <li key={row.key}>
                <button
                  type="button"
                  disabled={!can || busy !== null}
                  aria-busy={busy === row.key || undefined}
                  onClick={() => void one(row)}
                  className={cn(LIST_ROW, "disabled:cursor-default disabled:hover:bg-transparent", !can && "opacity-[var(--opacity-disabled)]")}
                >
                  <span className="inline-flex shrink-0 text-[color:var(--color-icon-secondary)]">
                    <Icon icon={PIECE_ICON[row.shown]} size={20} />
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col gap-1">
                    <span className={cn(T.body, "truncate text-text-primary")}>{row.name}</span>
                    {hint && <span className={T.meta}>{hint}</span>}
                  </span>
                  {can && (
                    <span className="inline-flex shrink-0 text-[color:var(--color-icon-secondary)]">
                      <Icon icon={ArrowDown01Icon} size={16} />
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </Sheet>
  );
}
