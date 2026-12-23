"use client";

// "Add New Job Post" — the Figma's long form (2054:75107 / 2054:75353, every field of the post; its short
// version 2054:72872 … 2054:74107 is the same form's top half) — and "Edit Job Post" (2054:74517, the same
// form, its button "Update"), in the panel's parts: the DS Drawer at the right (a full screen on a phone),
// as Investor › Contact's form, the Invite user dialog's fields, and one full-width button at its foot,
// held — still focusable — with the first reason under it; after a press every field says its own.
// - Job Title (DS TextInput), Job Type, Recruiter Department (Members Manage's departments, grouped), Work
//   Model, Skill Level (DS SelectMenu), Compensation Range (DS TextInput), Compensation Type, Set Deadline
//   (the panel's date field), Location (IDEEZA's offices or Remote), Country Restriction (Optional: DS Tags
//   with ✕ over a DS SelectMenu to add from — the DS select can't hold chips inside it; only for a remote
//   job), Job Description (the blog's editor), Skills Requirement (DS Tags: type one, Enter or a comma adds
//   it), Extra Benefits (Optional) and Required Documents (Optional) (the blog's editor).
// - Picking Remote as the Work Model sets the Location to Remote; leaving Remote takes the countries off.
// - Leaving with changes (✕, Escape, the scrim) asks first.

import * as React from "react";
import { Alert02Icon } from "@hugeicons/core-free-icons";
import { Banner, Button, ConfirmDialog, Drawer, SelectMenu, Tag, TextInput, type SelectOption } from "@/components/ideeza";
import { Field } from "@/components/projects/details/contributors/parts";
import { COUNTRIES } from "@/lib/account/countries";
import { addDays, type DayKey } from "@/lib/blog/date-range";
import {
  COMP_TYPES,
  COMP_TYPE_WORD,
  DEPARTMENT_GROUPS,
  JOB_TYPES,
  JOB_TYPE_WORD,
  LOCATIONS,
  RANGE_MAX,
  SKILL_LEVELS,
  SKILL_LEVEL_WORD,
  SKILL_MAX,
  TITLE_MAX,
  WORK_MODELS,
  WORK_MODEL_WORD,
  countryName,
  firstJobProblemOf,
  jobProblemsOf,
  sameJobForm,
  skillProblemOf,
  type CompType,
  type Job,
  type JobField,
  type JobForm,
  type JobLocation,
  type JobType,
  type SkillLevel,
  type WorkModel,
} from "@/lib/admin/career";
import { cn } from "@/lib/utils";
import { RichField } from "./rich-field";

const TAP = "max-md:min-h-[var(--touch-min)] [@media(pointer:coarse)]:min-h-[var(--touch-min)]";
const HELD = "aria-disabled:cursor-not-allowed aria-disabled:opacity-[var(--opacity-disabled)]";

const opts = <T extends string>(list: readonly T[], word: Record<T, string>): SelectOption<T>[] => list.map((v) => ({ value: v, label: word[v] }));
const JOB_TYPE_OPTIONS = opts(JOB_TYPES, JOB_TYPE_WORD);
const WORK_MODEL_OPTIONS = opts(WORK_MODELS, WORK_MODEL_WORD);
const LEVEL_OPTIONS = opts(SKILL_LEVELS, SKILL_LEVEL_WORD);
const COMP_OPTIONS = opts(COMP_TYPES, COMP_TYPE_WORD);
const DEPARTMENT_SELECT: SelectOption[] = DEPARTMENT_GROUPS.flatMap((g) => g.options.map((o) => ({ value: o, label: o, section: g.heading })));
const LOCATION_OPTIONS: SelectOption<JobLocation>[] = LOCATIONS.map((l) => ({ value: l, label: l }));

export function JobFormDrawer({
  original,
  initial,
  articleId,
  today,
  onSave,
  onClose,
}: {
  /** The post being edited; null for a new one. */
  original: Job | null;
  initial: JobForm;
  /** The post's id: its pictures are stored under it. */
  articleId: string;
  today: DayKey;
  /** False when the browser refused the write: the drawer stays open and says so. */
  onSave: (form: JobForm) => boolean;
  onClose: () => void;
}) {
  const id = React.useId();
  const [form, setForm] = React.useState<JobForm>(initial);
  const [touched, setTouched] = React.useState<Partial<Record<JobField, boolean>>>({});
  const [tried, setTried] = React.useState(false);
  const [failed, setFailed] = React.useState(false);
  const [leaving, setLeaving] = React.useState(false);
  const formRef = React.useRef<HTMLFormElement>(null);
  const problems = jobProblemsOf(form, today, original);
  const ok = !firstJobProblemOf(problems);
  const shown = (k: JobField) => (tried || touched[k] ? problems[k] : undefined);
  const touch = (k: JobField) => setTouched((t) => ({ ...t, [k]: true }));
  const set = <K extends keyof JobForm>(k: K, v: JobForm[K]) => setForm((f) => ({ ...f, [k]: v }));
  const held = !ok && !tried ? firstJobProblemOf(problems) : null;
  const dirty = !sameJobForm(form, initial);

  const close = () => (dirty ? setLeaving(true) : onClose());
  const save = (e: React.FormEvent) => {
    e.preventDefault();
    setTried(true);
    if (!ok) {
      window.requestAnimationFrame(() => formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
      return;
    }
    if (!onSave(form)) setFailed(true);
  };

  const select = <T extends string>(
    k: "jobType" | "workModel" | "level" | "compType",
    label: string,
    placeholder: string,
    options: SelectOption<T>[],
    onPick?: (v: T) => void,
  ) => (
    <SelectMenu<T>
      id={`${id}-${k}`}
      label={label}
      placeholder={placeholder}
      value={form[k] as T | null}
      onChange={(v) => {
        set(k, v as JobForm[typeof k]);
        touch(k);
        onPick?.(v);
      }}
      options={options}
      error={shown(k)}
    />
  );

  return (
    <>
      <Drawer
        open
        covered={leaving}
        onClose={close}
        title={original ? "Edit Job Post" : "Add New Job Post"}
        footer={
          <div className="flex flex-col gap-3">
            <Button
              type="submit"
              form={`${id}-form`}
              hierarchy="primary"
              size="md"
              className={cn("w-full", TAP, HELD)}
              aria-disabled={!ok || undefined}
              aria-describedby={held ? `${id}-reason` : undefined}
            >
              {original ? "Update" : "Add Now"}
            </Button>
            {held && (
              <span id={`${id}-reason`} className="text-center text-sm leading-sm text-text-secondary">
                {held}
              </span>
            )}
          </div>
        }
      >
        <form id={`${id}-form`} ref={formRef} onSubmit={save} noValidate className="relative flex flex-col gap-8 [container-type:inline-size]">
          {failed && (
            <Banner tone="error">This browser&rsquo;s storage is full, so the job post wasn&rsquo;t saved. Take a picture or two out and try again.</Banner>
          )}
          <Field label="Job Title" htmlFor={`${id}-title`} error={shown("title")} errorId={`${id}-title-err`}>
            <TextInput
              id={`${id}-title`}
              size="lg"
              value={form.title}
              onValueChange={(v) => set("title", v)}
              onBlur={() => touch("title")}
              placeholder="ex. UX/UI Designer"
              maxLength={TITLE_MAX}
              autoComplete="off"
              invalid={!!shown("title")}
              aria-invalid={!!shown("title") || undefined}
              aria-describedby={shown("title") ? `${id}-title-err` : undefined}
            />
          </Field>
          {select<JobType>("jobType", "Job Type", "Select Job Type", JOB_TYPE_OPTIONS)}
          <SelectMenu
            id={`${id}-department`}
            label="Recruiter Department"
            placeholder="Select Department"
            value={form.department}
            onChange={(v) => {
              set("department", v);
              touch("department");
            }}
            options={DEPARTMENT_SELECT}
            error={shown("department")}
          />
          {select<WorkModel>("workModel", "Work Model", "Select Work Model", WORK_MODEL_OPTIONS, (v) => {
            if (v === "remote") setForm((f) => ({ ...f, location: "Remote" }));
          })}
          {select<SkillLevel>("level", "Skill Level", "Select Skill Level", LEVEL_OPTIONS)}
          <Field label="Compensation Range" htmlFor={`${id}-range`} error={shown("range")} errorId={`${id}-range-err`}>
            <TextInput
              id={`${id}-range`}
              size="lg"
              value={form.range}
              onValueChange={(v) => set("range", v)}
              onBlur={() => touch("range")}
              placeholder="e.g. $40k-$80k"
              maxLength={RANGE_MAX}
              autoComplete="off"
              inputMode="text"
              invalid={!!shown("range")}
              aria-invalid={!!shown("range") || undefined}
              aria-describedby={shown("range") ? `${id}-range-err` : undefined}
            />
          </Field>
          {select<CompType>("compType", "Compensation Type", "Select Compensation Type", COMP_OPTIONS)}
          <Field label="Set Deadline" htmlFor={`${id}-deadline`} error={shown("deadline")} errorId={`${id}-deadline-err`}>
            <TextInput
              id={`${id}-deadline`}
              size="lg"
              type="date"
              value={form.deadline}
              min={addDays(today, 1)}
              onValueChange={(v) => set("deadline", v)}
              onBlur={() => touch("deadline")}
              invalid={!!shown("deadline")}
              aria-invalid={!!shown("deadline") || undefined}
              aria-describedby={shown("deadline") ? `${id}-deadline-err` : undefined}
            />
          </Field>
          <SelectMenu<JobLocation>
            id={`${id}-location`}
            label="Location"
            placeholder="Select Location"
            value={form.location}
            onChange={(v) => {
              setForm((f) => ({ ...f, location: v, countries: v === "Remote" ? f.countries : [] }));
              touch("location");
            }}
            options={LOCATION_OPTIONS}
            error={shown("location")}
          />
          <Countries
            id={`${id}-countries`}
            remote={form.location === "Remote"}
            value={form.countries}
            error={shown("countries")}
            onChange={(countries) => {
              set("countries", countries);
              touch("countries");
            }}
          />
          <RichField
            id={`${id}-description`}
            label="Job Description"
            hint="Write your job description and responsibilities here."
            value={form.description}
            onChange={(d) => set("description", d)}
            onBlur={() => touch("description")}
            articleId={articleId}
            error={shown("description")}
          />
          <Skills id={`${id}-skills`} value={form.skills} error={shown("skills")} onChange={(skills) => set("skills", skills)} onBlur={() => touch("skills")} />
          <RichField
            id={`${id}-benefits`}
            label="Extra Benefits"
            optional
            hint="Write your extra benefits here."
            value={form.benefits}
            onChange={(d) => set("benefits", d)}
            articleId={`${articleId}-benefits`}
          />
          <RichField
            id={`${id}-documents`}
            label="Required Documents"
            optional
            hint="Write your job documents requirements here."
            value={form.documents}
            onChange={(d) => set("documents", d)}
            articleId={`${articleId}-documents`}
          />
        </form>
      </Drawer>
      <ConfirmDialog
        open={leaving}
        title="Discard your changes?"
        confirmLabel="Discard"
        cancelLabel="Keep editing"
        icon={Alert02Icon}
        onCancel={() => setLeaving(false)}
        onConfirm={() => {
          setLeaving(false);
          onClose();
        }}
      >
        {original ? "What you changed in this job post isn't kept." : "The job post isn't added, and what you wrote is lost."}
      </ConfirmDialog>
    </>
  );
}

// ── Country Restriction ──────────────────────────────────────────────────────

const COUNTRY_OPTIONS: SelectOption[] = COUNTRIES.map((c) => ({ value: c.code, label: c.name }));

function Countries({ id, remote, value, error, onChange }: { id: string; remote: boolean; value: string[]; error?: string; onChange: (v: string[]) => void }) {
  const options = COUNTRY_OPTIONS.filter((o) => !value.includes(o.value));
  return (
    <Field label="Country Restriction (Optional)" labelId={`${id}-label`}>
      {value.length > 0 && (
        <ul role="list" aria-labelledby={`${id}-label`} className="m-0 flex list-none flex-wrap gap-3 p-0">
          {value.map((code) => (
            <li key={code}>
              <Tag size="md" onDismiss={() => onChange(value.filter((c) => c !== code))} dismissLabel={`Remove ${countryName(code)}`}>
                {countryName(code)}
              </Tag>
            </li>
          ))}
        </ul>
      )}
      <SelectMenu
        id={id}
        ariaLabel="Add a country to the restriction"
        placeholder={remote ? "Select countries" : "Only for a remote job"}
        value={null}
        disabled={!remote}
        onChange={(code) => onChange([...value, code])}
        options={options}
        error={error}
        hint="You can pick multiple countries from the dropdown."
      />
    </Field>
  );
}

// ── Skills Requirement ───────────────────────────────────────────────────────

function Skills({ id, value, error, onChange, onBlur }: { id: string; value: string[]; error?: string; onChange: (v: string[]) => void; onBlur: () => void }) {
  const [text, setText] = React.useState("");
  const [note, setNote] = React.useState<string | null>(null);
  const add = () => {
    const s = text.trim().replace(/,+$/, "").trim();
    if (!s) return;
    const problem = skillProblemOf(s, value);
    if (problem) {
      setNote(problem);
      return;
    }
    onChange([...value, s]);
    setText("");
    setNote(null);
  };
  const shownError = note ?? error;
  return (
    <Field label="Skills Requirement" htmlFor={id} error={shownError} errorId={`${id}-err`}>
      {value.length > 0 && (
        <ul role="list" aria-label="Skills" className="m-0 flex list-none flex-wrap gap-3 p-0">
          {value.map((s) => (
            <li key={s}>
              <Tag size="md" onDismiss={() => onChange(value.filter((x) => x !== s))} dismissLabel={`Remove ${s}`}>
                {s}
              </Tag>
            </li>
          ))}
        </ul>
      )}
      <TextInput
        id={id}
        size="lg"
        value={text}
        onValueChange={(v) => {
          if (v.endsWith(",")) {
            setText(v);
            window.queueMicrotask(add);
            return;
          }
          setText(v);
          setNote(null);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            add();
          } else if (e.key === "Backspace" && !text && value.length) {
            onChange(value.slice(0, -1));
          }
        }}
        onBlur={() => {
          add();
          onBlur();
        }}
        placeholder="Write your skills requirements here"
        maxLength={SKILL_MAX + 1}
        autoComplete="off"
        invalid={!!shownError}
        aria-invalid={!!shownError || undefined}
        aria-describedby={shownError ? `${id}-err` : undefined}
      />
    </Field>
  );
}
