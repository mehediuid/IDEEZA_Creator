"use client";

// Create Latest Version / Edit Version (Figma Super Admin V2 › Legal, frames 8–11): Version Name, Point 01
// (Heading, Description), "+ Add Another Point" for Point 02 and on, Upload PDF, Cancel · Create (Update
// when editing). A bottom sheet on a phone. Required fields are marked from the start and hold the main
// button with the reason; a field's problem shows under it after the first press; Cancel with changes asks
// first. The chosen PDF is kept in this browser only when the version is created or updated (Prototype
// only). The file field is the DS Text Input with its prefix segment ("Choose File" / "Chosen File") and
// the upload or × button inside. Word fixes: the Figma's "Type Contract Name" placeholder is the next
// version's name, its asterisks show from the start, "No Chosen file" reads "No file chosen"; a later
// point left empty is left out (the Figma draws no remove button).

import * as React from "react";
import { Alert02Icon, Cancel01Icon, PlusSignIcon, Upload04Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Banner, Button, ConfirmDialog, IconButton, ModalFrame, TextInput, Textarea } from "@/components/ideeza";
import { Field } from "@/components/projects/details/contributors/parts";
import {
  DESCRIPTION_MAX,
  EMPTY_POINT,
  HEADING_MAX,
  hasProblems,
  newVersionForm,
  nextVersionName,
  pdfProblem,
  pointLabel,
  sameVersionForm,
  sizeWords,
  versionFormOf,
  versionHeldReason,
  versionName,
  versionOf,
  versionProblemsOf,
  type Version,
  type VersionForm,
} from "@/lib/admin/legal";
import { cn } from "@/lib/utils";
import { HELD, TAP } from "../stories/story-parts";
import { SAMPLE_NO_FILE, keepPdf } from "./legal-parts";

const PENDING = "pending";

export function VersionDialog({
  agreementId,
  versions,
  editing,
  today,
  onCancel,
  onSave,
}: {
  agreementId: string;
  versions: readonly Version[];
  editing: Version | null;
  today: string;
  onCancel: () => void;
  onSave: (v: Version) => boolean;
}) {
  const ids = React.useId();
  const [start] = React.useState<VersionForm>(() => (editing ? versionFormOf(editing) : newVersionForm()));
  const [form, setForm] = React.useState<VersionForm>(start);
  const [chosen, setChosen] = React.useState<File | null>(null);
  const [fileError, setFileError] = React.useState<string | null>(null);
  const [tried, setTried] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const [failed, setFailed] = React.useState(false);
  const [asking, setAsking] = React.useState(false);
  const nameRef = React.useRef<HTMLInputElement>(null);
  const fileRef = React.useRef<HTMLInputElement>(null);

  const problems = versionProblemsOf(form, versions, editing);
  const held = versionHeldReason(problems, !!editing);
  const shown = tried ? problems : {};
  // The reason under the button until the first press; after it each field says its own problem.
  const heldLine = tried && hasProblems(problems) ? null : held;
  const dirty = !sameVersionForm(form, start);
  const placeholder = editing ? editing.name : nextVersionName(versions);

  const setPoint = (i: number, patch: Partial<typeof EMPTY_POINT>) =>
    setForm((f) => ({ ...f, points: f.points.map((p, j) => (j === i ? { ...p, ...patch } : p)) }));

  const choose = (file: File | undefined) => {
    if (!file) return;
    const problem = pdfProblem(file);
    if (problem) {
      setFileError(problem);
      return;
    }
    setFileError(null);
    setChosen(file);
    setForm((f) => ({ ...f, file: { key: PENDING, name: file.name, size: file.size } }));
  };

  const clearFile = () => {
    setChosen(null);
    setForm((f) => ({ ...f, file: null, sampleNoFile: false }));
    if (fileRef.current) fileRef.current.value = "";
  };

  const close = () => (dirty ? setAsking(true) : onCancel());

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTried(true);
    if (hasProblems(problems)) {
      if (problems.name) nameRef.current?.focus();
      else document.getElementById(problems.heading ? `${ids}-h0` : problems.description ? `${ids}-d0` : `${ids}-file`)?.focus();
      return;
    }
    setBusy(true);
    let next = form;
    if (chosen && form.file?.key === PENDING) {
      const kept = await keepPdf(chosen, agreementId, (versionName(form.name) ?? "version").replace(/\./g, "-"));
      if (!kept) {
        setBusy(false);
        setFailed(true);
        return;
      }
      next = { ...form, file: kept };
    }
    const v = versionOf(next, agreementId, versions, editing, today);
    setBusy(false);
    setFailed(!v || !onSave(v));
  };

  const file = form.file;

  return (
    <>
      <ModalFrame open onClose={close} title={editing ? "Edit Version" : "Create Latest Version"} size="sm" sheet initialFocus={nameRef}>
        <form onSubmit={submit} className="relative flex flex-col gap-10" noValidate>
          <Field label="Version Name *" htmlFor={`${ids}-name`} error={shown.name}>
            <TextInput
              size="lg"
              ref={nameRef}
              id={`${ids}-name`}
              value={form.name}
              onValueChange={(name) => setForm((f) => ({ ...f, name }))}
              onBlur={() => {
                const n = versionName(form.name);
                if (n) setForm((f) => ({ ...f, name: n }));
              }}
              placeholder={placeholder}
              autoComplete="off"
              spellCheck={false}
              invalid={!!shown.name}
              aria-required="true"
              className={TAP}
            />
          </Field>

          {form.points.map((p, i) => {
            const later = i > 0 ? shown.later?.[i] : undefined;
            return (
              <fieldset key={i} className="m-0 flex min-w-0 flex-col gap-6 border-0 p-0">
                <legend className="mb-6 p-0 text-md font-semibold leading-md text-text-primary">{i === 0 ? `${pointLabel(i)} *` : pointLabel(i)}</legend>
                <Field label="Heading" htmlFor={`${ids}-h${i}`} error={i === 0 ? shown.heading : undefined}>
                  <TextInput
                    size="lg"
                    id={`${ids}-h${i}`}
                    value={p.heading}
                    onValueChange={(heading) => setPoint(i, { heading })}
                    placeholder="Type version heading here"
                    maxLength={HEADING_MAX}
                    invalid={i === 0 ? !!shown.heading : !!later}
                    aria-required={i === 0 || undefined}
                    className={TAP}
                  />
                </Field>
                <Field label="Description" htmlFor={`${ids}-d${i}`} error={i === 0 ? shown.description : later}>
                  <Textarea
                    id={`${ids}-d${i}`}
                    value={p.description}
                    onValueChange={(description) => setPoint(i, { description })}
                    placeholder="Enter version description"
                    rows={4}
                    maxLength={DESCRIPTION_MAX}
                    invalid={i === 0 ? !!shown.description : !!later}
                    aria-required={i === 0 || undefined}
                  />
                </Field>
              </fieldset>
            );
          })}

          <Button
            type="button"
            hierarchy="secondary"
            size="md"
            className={cn("w-full", TAP)}
            iconLeading={<Icon icon={PlusSignIcon} size={16} />}
            onClick={() => {
              setForm((f) => ({ ...f, points: [...f.points, { ...EMPTY_POINT }] }));
              requestAnimationFrame(() => document.getElementById(`${ids}-h${form.points.length}`)?.focus());
            }}
          >
            Add Another Point
          </Button>

          <Field label="Upload PDF *" htmlFor={`${ids}-file`} error={fileError ?? shown.file}>
            <input
              ref={fileRef}
              type="file"
              accept="application/pdf,.pdf"
              className="sr-only"
              tabIndex={-1}
              aria-hidden
              onChange={(e) => choose(e.target.files?.[0])}
            />
            <TextInput
              size="lg"
              id={`${ids}-file`}
              readOnly
              prefixText={file ? "Chosen File" : "Choose File"}
              value={file ? `${file.name} (${sizeWords(file.size)})` : form.sampleNoFile ? SAMPLE_NO_FILE : ""}
              placeholder="No file chosen"
              invalid={!!(fileError || shown.file)}
              aria-required="true"
              className="cursor-pointer"
              onClick={() => fileRef.current?.click()}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  fileRef.current?.click();
                }
              }}
              action={
                file ? (
                  <IconButton type="button" aria-label={`Remove ${file.name}`} hierarchy="ghost" size="sm" onClick={clearFile} icon={<Icon icon={Cancel01Icon} size={16} />} />
                ) : (
                  <IconButton type="button" aria-label="Choose a PDF" hierarchy="ghost" size="sm" onClick={() => fileRef.current?.click()} icon={<Icon icon={Upload04Icon} size={16} />} />
                )
              }
            />
          </Field>

          {failed && <Banner tone="error">This browser couldn&apos;t keep the version. Free some space and try again.</Banner>}

          <div className="flex flex-col items-end gap-3">
            <div className="flex w-full flex-wrap items-center justify-end gap-6">
              <Button type="button" hierarchy="secondary" size="md" className={cn(TAP, "max-md:flex-1")} onClick={close}>
                Cancel
              </Button>
              <Button
                type="submit"
                hierarchy="primary"
                size="md"
                className={cn(TAP, HELD, "max-md:flex-1")}
                aria-disabled={!!held || busy || undefined}
                aria-describedby={heldLine ? `${ids}-held` : undefined}
              >
                {editing ? "Update" : "Create"}
              </Button>
            </div>
            {heldLine && (
              <span id={`${ids}-held`} className="text-right text-sm leading-sm text-text-secondary">
                {heldLine}
              </span>
            )}
          </div>
        </form>
      </ModalFrame>
      <ConfirmDialog
        open={asking}
        title="Discard your changes?"
        confirmLabel="Discard"
        cancelLabel="Keep editing"
        icon={Alert02Icon}
        onCancel={() => setAsking(false)}
        onConfirm={() => {
          setAsking(false);
          onCancel();
        }}
      >
        {editing ? `What you changed in ${editing.name} isn't kept.` : "The version you started isn't kept."}
      </ConfirmDialog>
    </>
  );
}
