"use client";

// Post a Job's first three steps (plan A06–A18), each the fields of its Figma frame in the
// Figma's order: Job Details (S02), Budget & Scope (S03–S05), Skills & Preferences (S06). The page
// (post-job-page.tsx) owns the form and the buttons; a step only edits the form.

import * as React from "react";
import { Cancel01Icon, CloudUploadIcon, PlusSignIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Button, IconButton, SelectMenu, Tag, TextInput, Textarea, type SelectOption } from "@/components/ideeza";
import { AttachmentGrid } from "@/components/freelance/kit";
import { CATEGORIES, DURATIONS, EXPERIENCE, PAY_TYPES, VISIBILITY } from "@/lib/freelance/catalog";
import { ACCEPT, attachmentOf, fileProblem } from "@/lib/freelance/files";
import {
  addMilestoneRow,
  addSkill,
  dateInputOf,
  milestonesFooter,
  msOfDateInput,
  removeMilestoneRow,
  setMilestone,
  setPayType,
  setRange,
  skillSuggestions,
  type JobForm,
} from "@/lib/freelance/job-posts";
import { dayStart } from "@/lib/freelance/money";
import { ATTACHMENTS_MAX, DESCRIPTION_MAX, MILESTONES_MAX, SKILLS_MAX, TITLE_MAX, type JobInput } from "@/lib/freelance/rules";
import type { CategoryId, DurationId, Experience, PayType, Visibility } from "@/lib/freelance/types";
import { cn } from "@/lib/utils";
import { Field, RadioCards, TAP } from "./fields";

type Edit = (fn: (f: JobForm) => JobForm) => void;
const setInput = (patch: Partial<JobInput>) => (f: JobForm): JobForm => ({ ...f, input: { ...f.input, ...patch } });

// ─────────────────────────── Job Details (S02) ───────────────────────────

export function DetailsStep({ form, edit }: { form: JobForm; edit: Edit }) {
  const id = React.useId();
  const { input } = form;
  return (
    <>
      <Field label="Job Title" htmlFor={`${id}-title`}>
        <TextInput
          id={`${id}-title`}
          size="lg"
          value={input.title}
          maxLength={TITLE_MAX}
          placeholder="Write a short job title"
          onValueChange={(v) => edit(setInput({ title: v }))}
        />
      </Field>
      <SelectMenu<CategoryId>
        label="Category"
        placeholder="Select a category…"
        value={input.category}
        options={CATEGORIES.map((c) => ({ value: c.id, label: c.label }))}
        onChange={(v) => edit(setInput({ category: v }))}
      />
      <Field label="Description" htmlFor={`${id}-desc`} hint="Describe the project, deliverables, tech stack, and any constraints." hintId={`${id}-desc-hint`}>
        <Textarea
          id={`${id}-desc`}
          rows={5}
          value={input.description}
          maxLength={DESCRIPTION_MAX}
          placeholder="Describe your Project"
          aria-describedby={`${id}-desc-hint`}
          onValueChange={(v) => edit(setInput({ description: v }))}
        />
      </Field>
      <Attachments form={form} edit={edit} />
    </>
  );
}

/** A09: the drop zone (click or drag), then the files as thumbnails with remove. */
function Attachments({ form, edit }: { form: JobForm; edit: Edit }) {
  const inputRef = React.useRef<HTMLInputElement | null>(null);
  const [over, setOver] = React.useState(false);
  const [problems, setProblems] = React.useState<string[]>([]);
  const errorId = React.useId();
  const files = form.input.attachments;
  const full = files.length >= ATTACHMENTS_MAX;

  const add = async (list: FileList | null) => {
    if (!list?.length) return;
    const room = ATTACHMENTS_MAX - files.length;
    const found: string[] = [];
    const ok: File[] = [];
    for (const file of Array.from(list)) {
      const problem = fileProblem(file);
      if (problem) found.push(problem);
      else if (ok.length < room) ok.push(file);
      else found.push(`${file.name} wasn't added: a job takes up to ${ATTACHMENTS_MAX} files.`);
    }
    setProblems(found);
    if (!ok.length) return;
    const added = await Promise.all(ok.map(attachmentOf));
    edit((f) => ({ ...f, input: { ...f.input, attachments: [...f.input.attachments, ...added].slice(0, ATTACHMENTS_MAX) } }));
  };

  return (
    <div className="flex flex-col gap-[var(--spacing-2)]">
      <p className="m-0 text-md leading-md text-[color:var(--color-input-label)]">Attachments (optional)</p>
      <button
        type="button"
        disabled={full}
        aria-describedby={problems.length ? errorId : undefined}
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => {
          if (full) return;
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          if (!full) void add(e.dataTransfer.files);
        }}
        className={cn(
          "flex min-h-[96px] w-full flex-col items-center justify-center gap-[4px] rounded-xl border-[length:var(--border-width-1-5)] border-dashed px-[16px] py-[20px] text-center outline-none transition-colors duration-fast focus-visible:ring-2 focus-visible:ring-border-focus",
          full
            ? "cursor-not-allowed border-[var(--color-input-border-disabled)] bg-[var(--color-input-bg-disabled)]"
            : over
              ? "border-border-brand bg-bg-brand-subtle"
              : "border-[var(--color-input-border)] bg-[var(--color-input-bg)] hover:border-[var(--color-input-border-hover)]",
        )}
      >
        <span aria-hidden className={full ? "text-text-disabled" : "text-[color:var(--color-icon-default)]"}>
          <Icon icon={CloudUploadIcon} size={20} />
        </span>
        <span className={cn("text-md font-medium leading-md", full ? "text-text-disabled" : "text-text-primary")}>
          {full ? `You've added ${ATTACHMENTS_MAX} files, the most a job takes` : "Click or drag a file to upload"}
        </span>
        <span className={cn("text-sm leading-sm", full ? "text-text-disabled" : "text-text-secondary")}>PNG, JPG, PDF, DOC, GIF, Video or DOCX</span>
      </button>
      <input
        ref={inputRef}
        type="file"
        multiple
        accept={ACCEPT}
        className="sr-only"
        tabIndex={-1}
        aria-hidden
        onChange={(e) => {
          void add(e.currentTarget.files);
          e.currentTarget.value = "";
        }}
      />
      {problems.length > 0 && (
        <ul id={errorId} role="alert" className="m-0 flex list-none flex-col gap-[2px] p-0">
          {problems.map((p) => (
            <li key={p} className="text-sm leading-sm text-[color:var(--color-input-error-text)]">
              {p}
            </li>
          ))}
        </ul>
      )}
      {files.length > 0 && (
        <div className="pt-[8px]">
          <AttachmentGrid
            files={files}
            onRemove={(fileId) => edit((f) => ({ ...f, input: { ...f.input, attachments: f.input.attachments.filter((a) => a.id !== fileId) } }))}
          />
        </div>
      )}
    </div>
  );
}

// ─────────────────────────── Budget & Scope (S03–S05) ───────────────────────────

export function BudgetStep({ form, edit, now, payTypeLocked }: { form: JobForm; edit: Edit; now: number; payTypeLocked: string | null }) {
  const id = React.useId();
  const { input, typed } = form;
  const pt = input.payType;
  return (
    <>
      <RadioCards<PayType>
        label="How do you want to pay?"
        labelId={`${id}-pay`}
        value={pt}
        describedBy={payTypeLocked ? `${id}-locked` : undefined}
        options={PAY_TYPES.map((p) => ({ value: p.id, label: p.label, line: p.line, disabled: !!payTypeLocked && p.id !== pt }))}
        onChange={(v) => edit((f) => setPayType(f, v))}
      />
      {payTypeLocked && (
        <p id={`${id}-locked`} className="m-0 -mt-[8px] text-sm leading-sm text-text-secondary">
          {payTypeLocked}
        </p>
      )}
      {pt === "milestone" ? (
        <Milestones form={form} edit={edit} now={now} />
      ) : (
        <div className="grid grid-cols-1 gap-[16px] [@container(min-width:560px)]:grid-cols-2">
          <Field label={pt === "hourly" ? "Min Rate ($/hr)" : "Min Budget ($)"} htmlFor={`${id}-min`}>
            <TextInput
              id={`${id}-min`}
              size="lg"
              inputMode="decimal"
              value={typed[pt].min}
              placeholder={pt === "hourly" ? "e.g. 30" : "e.g. 1500"}
              onValueChange={(v) => edit((f) => setRange(f, "min", v))}
            />
          </Field>
          <Field label={pt === "hourly" ? "Max Rate ($/hr)" : "Max Budget ($)"} htmlFor={`${id}-max`}>
            <TextInput
              id={`${id}-max`}
              size="lg"
              inputMode="decimal"
              value={typed[pt].max}
              placeholder={pt === "hourly" ? "e.g. 60" : "e.g. 2500"}
              invalid={input.min > 0 && input.max > 0 && input.max < input.min}
              onValueChange={(v) => edit((f) => setRange(f, "max", v))}
            />
          </Field>
        </div>
      )}
      <SelectMenu<DurationId>
        label="Project Duration"
        placeholder="Select a duration…"
        value={input.duration}
        options={DURATIONS.map((d) => ({ value: d.id, label: d.label }))}
        onChange={(v) => edit(setInput({ duration: v }))}
      />
    </>
  );
}

/** A14: Define Milestones — a numbered row each (deliverable, amount, target date, ×), + Add
 *  Milestone, and the count and total counted from the rows (F5). */
function Milestones({ form, edit, now }: { form: JobForm; edit: Edit; now: number }) {
  const id = React.useId();
  const rows = form.input.milestones;
  const footer = milestonesFooter(rows);
  const full = rows.length >= MILESTONES_MAX;
  const today = dateInputOf(dayStart(now));
  return (
    <section aria-labelledby={`${id}-h`} className="flex flex-col gap-[12px] rounded-xl bg-bg-subtle px-[16px] py-[16px]">
      <div className="flex flex-wrap items-center justify-between gap-[8px]">
        <h3 id={`${id}-h`} className="m-0 text-md font-semibold leading-md text-text-primary">
          Define Milestones
        </h3>
        <Button
          type="button"
          hierarchy="tonal"
          size="md"
          disabled={full}
          title={full ? `A job takes up to ${MILESTONES_MAX} milestones.` : undefined}
          iconLeading={<Icon icon={PlusSignIcon} size={16} />}
          className={TAP}
          onClick={() => edit(addMilestoneRow)}
        >
          Add Milestone
        </Button>
      </div>
      {/* Column heads over the fields from a 640 px container; below it each field keeps its own label. */}
      <div aria-hidden className="hidden grid-cols-[24px_minmax(0,1fr)_140px_160px_36px] gap-[8px] text-sm leading-sm text-text-secondary [@container(min-width:640px)]:grid">
        <span />
        <span>Deliverable</span>
        <span>Amount</span>
        <span>Target Date</span>
        <span />
      </div>
      <ol className="m-0 flex list-none flex-col gap-[12px] p-0 [@container(min-width:640px)]:gap-[8px]">
        {rows.map((m, i) => {
          const n = i + 1;
          return (
            <li
              key={m.id}
              className="grid grid-cols-[24px_minmax(0,1fr)_36px] items-center gap-[8px] [@container(min-width:640px)]:grid-cols-[24px_minmax(0,1fr)_140px_160px_36px]"
            >
              <span aria-hidden className="inline-flex size-[24px] items-center justify-center rounded-full bg-bg-brand-subtle text-sm font-medium leading-sm text-text-brand">
                {n}
              </span>
              <TextInput
                aria-label={`Milestone ${n} deliverable`}
                value={m.title}
                placeholder={`Milestone ${n}`}
                maxLength={TITLE_MAX}
                onValueChange={(v) => edit((f) => setMilestone(f, m.id, { title: v }))}
              />
              <IconButton
                aria-label={`Remove milestone ${n}`}
                hierarchy="ghost"
                size="md"
                icon={<Icon icon={Cancel01Icon} size={18} />}
                className="col-start-3 row-start-1 [@container(min-width:640px)]:col-start-5 [@media(pointer:coarse)]:size-[var(--touch-min)]"
                onClick={() => edit((f) => removeMilestoneRow(f, m.id))}
              />
              <div className="col-span-2 col-start-2 grid grid-cols-2 gap-[8px] [@container(min-width:640px)]:col-span-2 [@container(min-width:640px)]:col-start-3 [@container(min-width:640px)]:row-start-1 [@container(min-width:640px)]:grid-cols-[140px_160px]">
                <TextInput
                  aria-label={`Milestone ${n} amount in dollars`}
                  inputMode="decimal"
                  prefixText="$"
                  value={form.typed.amounts[m.id] ?? ""}
                  placeholder="0"
                  onValueChange={(v) => edit((f) => setMilestone(f, m.id, { amount: v }))}
                />
                <TextInput
                  aria-label={`Milestone ${n} target date`}
                  type="date"
                  min={today}
                  value={dateInputOf(m.due)}
                  onValueChange={(v) => edit((f) => setMilestone(f, m.id, { due: msOfDateInput(v) }))}
                />
              </div>
            </li>
          );
        })}
      </ol>
      {!rows.length && <p className="m-0 text-md leading-md text-text-secondary">Add the first milestone to split the work into paid steps.</p>}
      <div className="flex items-center justify-between gap-[12px] border-t border-solid border-border pt-[12px]">
        <span className="text-md leading-md text-text-secondary">{footer.count}</span>
        <span className="text-md font-semibold leading-md tabular-nums text-text-primary">{footer.total}</span>
      </div>
    </section>
  );
}

// ─────────────────────────── Skills & Preferences (S06) ───────────────────────────

export function SkillsStep({ form, edit }: { form: JobForm; edit: Edit }) {
  const id = React.useId();
  const { input } = form;
  const [typed, setTyped] = React.useState("");
  const [active, setActive] = React.useState(-1);
  const suggestions = skillSuggestions(typed, input.skills);
  const full = input.skills.length >= SKILLS_MAX;
  const listId = `${id}-suggest`;

  const commit = (text: string) => {
    edit(setInput({ skills: addSkill(input.skills, text) }));
    setTyped("");
    setActive(-1);
  };

  return (
    <>
      <div className="flex flex-col gap-[var(--spacing-2)]">
        <label htmlFor={`${id}-skill`} className="w-fit text-md leading-md text-[color:var(--color-input-label)]">
          Required Skills
        </label>
        {input.skills.length > 0 && (
          <ul role="list" aria-label="Required skills" className="m-0 flex list-none flex-wrap gap-[8px] p-0 pb-[4px]">
            {input.skills.map((s) => (
              <li key={s}>
                <Tag selected size="lg" onDismiss={() => edit(setInput({ skills: input.skills.filter((x) => x !== s) }))} dismissLabel={`Remove ${s}`}>
                  {s}
                </Tag>
              </li>
            ))}
          </ul>
        )}
        <div className="relative">
          <TextInput
            id={`${id}-skill`}
            size="lg"
            value={typed}
            disabled={full}
            maxLength={40}
            placeholder={full ? `You've added ${SKILLS_MAX} skills, the most a job takes` : "Search a skill and press Enter..."}
            role="combobox"
            aria-expanded={suggestions.length > 0}
            aria-controls={suggestions.length ? listId : undefined}
            aria-autocomplete="list"
            aria-activedescendant={active >= 0 && suggestions[active] ? `${listId}-${active}` : undefined}
            onValueChange={(v) => {
              setTyped(v);
              setActive(-1);
            }}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown" && suggestions.length) {
                e.preventDefault();
                setActive((a) => (a + 1) % suggestions.length);
              } else if (e.key === "ArrowUp" && suggestions.length) {
                e.preventDefault();
                setActive((a) => (a <= 0 ? suggestions.length - 1 : a - 1));
              } else if (e.key === "Enter") {
                e.preventDefault();
                commit(active >= 0 && suggestions[active] ? suggestions[active] : typed);
              } else if (e.key === "Escape" && typed) {
                e.preventDefault();
                setTyped("");
                setActive(-1);
              } else if (e.key === "Backspace" && !typed && input.skills.length) {
                edit(setInput({ skills: input.skills.slice(0, -1) }));
              }
            }}
          />
          {suggestions.length > 0 && (
            <ul
              id={listId}
              role="listbox"
              aria-label="Suggested skills"
              className="absolute inset-x-0 top-[calc(100%+4px)] z-dropdown m-0 flex list-none flex-col gap-[2px] rounded-lg border border-solid border-border bg-bg-surface p-[4px] shadow-2"
            >
              {suggestions.map((s, i) => (
                <li
                  key={s}
                  id={`${listId}-${i}`}
                  role="option"
                  aria-selected={i === active}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => commit(s)}
                  onMouseEnter={() => setActive(i)}
                  className={cn(
                    "flex min-h-[32px] cursor-pointer items-center rounded-md px-[12px] py-[6px] text-md leading-md text-text-primary [@media(pointer:coarse)]:min-h-[var(--touch-min)]",
                    i === active && "bg-bg-subtle",
                  )}
                >
                  {s}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
      <RadioCards<Experience>
        label="Experience Level"
        labelId={`${id}-exp`}
        value={input.experience}
        options={EXPERIENCE.map((e) => ({ value: e.id, label: e.label, line: e.line }))}
        onChange={(v) => edit(setInput({ experience: v }))}
      />
      <SelectMenu<Visibility>
        label="Job Visibility"
        placeholder="Public"
        value={input.visibility}
        options={VISIBILITY.map((v) => ({ value: v.id, label: v.label }))}
        onChange={(v) => edit(setInput({ visibility: v }))}
      />
    </>
  );
}
