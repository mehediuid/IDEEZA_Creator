"use client";

// The Dispute Center's Attachment field (H05: jpg, png, csv, docx, up to 6), shared with Request
// Refund (UX study U26) and the Super Admin's Send New Documents (its own types, count and reader):
// the picked files as tiles with ✕, an "Add file" slot, and the hidden file input (named "Add file",
// out of the Tab order: the slot is the control, U33). A file that can't be added reports why
// through `onProblem`.

import * as React from "react";
import { Add01Icon, Cancel01Icon, File02Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { DISPUTE_FILES_MAX, DISPUTE_FILE_TYPES } from "@/lib/manufacturing/catalog";
import { isImageFile } from "@/lib/manufacturing/orders-view";
import type { DisputeFile } from "@/lib/manufacturing/rules";
import { DISPUTE_ACCEPT, disputeFileOf } from "./dispute-files";

export function AttachmentField({
  files,
  onFiles,
  onProblem,
  label = "Attachment",
  max = DISPUTE_FILES_MAX,
  types = DISPUTE_FILE_TYPES,
  accept = DISPUTE_ACCEPT,
  readFile = disputeFileOf,
  describedBy,
  fieldLabel = false,
}: {
  files: DisputeFile[];
  onFiles: (next: DisputeFile[]) => void;
  onProblem: (reason: string | null) => void;
  label?: string;
  /** How many files it takes (the Dispute Center's 6). */
  max?: number;
  /** The kinds it names after its label. */
  types?: readonly string[];
  /** What the file picker offers. */
  accept?: string;
  /** A picked file as one to keep, or why it can't be added. */
  readFile?: (file: File) => Promise<DisputeFile | string>;
  /** An id of words about the field (its error), read with the Add file slot. */
  describedBy?: string;
  /** Label it as a form's other fields are (contributors Field), not as a section. */
  fieldLabel?: boolean;
}) {
  const [busy, setBusy] = React.useState(false);
  const inputRef = React.useRef<HTMLInputElement>(null);
  const typesId = React.useId();

  const add = async (list: FileList | null) => {
    if (!list?.length) return;
    setBusy(true);
    onProblem(null);
    const room = Math.max(0, max - files.length);
    const read = await Promise.all(Array.from(list).slice(0, room).map(readFile));
    setBusy(false);
    const bad = read.find((r): r is string => typeof r === "string");
    if (bad) onProblem(bad);
    else if (list.length > room) onProblem(`Up to ${max} files.`);
    onFiles([...files, ...read.filter((r): r is DisputeFile => typeof r !== "string")]);
    if (inputRef.current) inputRef.current.value = "";
  };

  return (
    <div className="flex flex-col gap-4">
      <p id={typesId} className={fieldLabel ? "m-0 flex flex-wrap items-baseline gap-x-3 text-md leading-md text-[color:var(--color-input-label)]" : "m-0 flex flex-wrap items-baseline gap-x-3 text-md font-semibold leading-md text-text-primary"}>
        {label} <span className="text-sm font-regular leading-sm text-text-secondary">{`(File type: ${types.join(", ")})`}</span>
      </p>
      <ul role="list" aria-labelledby={typesId} className="m-0 flex flex-wrap gap-4 p-0">
        {files.map((f, i) => (
          <li key={`${f.name}-${i}`} className="relative">
            <span className="flex size-[96px] flex-col items-center justify-center gap-1 overflow-hidden rounded-lg border border-solid border-border bg-bg-subtle px-2 text-center">
              {f.url && isImageFile(f) ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={f.url} alt="" className="size-full object-cover" />
              ) : (
                <>
                  <span aria-hidden className="text-text-secondary">
                    <Icon icon={File02Icon} size={20} />
                  </span>
                  <span className="line-clamp-2 break-all text-sm leading-sm text-text-primary">{f.name}</span>
                </>
              )}
            </span>
            <button
              type="button"
              aria-label={`Remove ${f.name}`}
              onClick={() => onFiles(files.filter((_, j) => j !== i))}
              className="absolute -right-3 -top-3 inline-flex size-[24px] items-center justify-center rounded-full border border-solid border-border bg-bg-surface text-text-secondary shadow-1 outline-none hover:text-text-primary focus-visible:ring-2 focus-visible:ring-border-focus"
            >
              <Icon icon={Cancel01Icon} size={12} />
            </button>
          </li>
        ))}
        {files.length < max && (
          <li>
            <button
              type="button"
              disabled={busy}
              aria-describedby={describedBy}
              onClick={() => inputRef.current?.click()}
              className="flex size-[96px] flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-border-strong bg-bg-subtle text-text-secondary outline-none transition-colors duration-fast hover:border-border-brand hover:text-text-brand focus-visible:ring-2 focus-visible:ring-border-focus disabled:cursor-wait"
            >
              <Icon icon={Add01Icon} size={20} />
              <span className="text-sm leading-sm">{busy ? "Adding…" : "Add file"}</span>
            </button>
          </li>
        )}
      </ul>
      <input ref={inputRef} type="file" multiple accept={accept} aria-label="Add file" tabIndex={-1} className="sr-only" onChange={(e) => void add(e.target.files)} />
    </div>
  );
}
