"use client";

// Finance › Payroll › Incr & Promotion: Add New … and Edit … (Figma Super Admin V2 › "Payroll", 6083:129740:
// Add New Increment 5913:261045…268873, Add New Promotion 5913:270489…270827, Add New Increment/Promotion
// 5913:275551…275893, Add New Decrement 5913:275219…275385, Add New Decrement/Demotion 5913:275722 /
// 5913:276064; Edit Increment 5905:161709…5913:240942, Edit Promotion 5913:245460…248651, Edit Increment/
// Promotion 5913:250337 / 251939, Edit Decrement 5913:253476 / 254968, Edit Decrement/Demotion 5913:256470 /
// 256641) and Add New Designation (5913:289049 / 290603), one component for all six types.
//
// The Figma's dialog (500 wide, two columns) in the panel's parts: a DS ModalFrame (a bottom sheet under
// 768), titled "Add New <type>" / "Edit <type>"; fields in the Figma's order and grid —
//   Type · User; [Current Designation · Promoted/Demoted Designation]; [Annual CTC ·] Date (Date the whole
//   row when the type has no Annual CTC); the "Update …" boxes; Description — then Cancel · Add Now / Update
//   as two equal halves, Add Now on the right.
// Picking another Type keeps every field that still applies (the title and the fields follow it).
//
// The lead's decisions (payroll-actions.ts holds the rules):
// - "Annual CTC" is the Annual CTC after the change; "Now $X a year · +10.0%" says what they have and the move.
// - "Update Annual CTC" / "Update Designation" mean "pay it from the month of the date"; unticked keeps the
//   change as a record only (effectWordsOf, said under each box). A Promotion or a Demotion shows "Update
//   Designation" (the Figma's Promotion had an Annual CTC box and no Annual CTC field).
// - Current Designation is shown locked: their designation before the date (payBeforeOf).
// - The User picker lists the people working here today (a search box, their designation under each name).
//   No "+ Add New Employee": there is no frame for an employee form.
// - The date: from the first month not yet paid for that person (firstOpenMonthOf), up to a year ahead.
// - Add Now / Update is held with why until the form has no problem (changeProblemsOf); after the first try
//   each problem shows on its field and the first one takes focus. Cancel or ✕ with anything changed asks.
// - "+ New Designation" opens Add New Designation over the form; the new designation joins the person's
//   department (withDesignation, `like` = their designation) and comes back picked. Said in a toast with Undo.

import * as React from "react";
import { Button, ConfirmDialog, ModalFrame, SelectMenu, TextInput, Textarea, Checkbox, type SelectOption } from "@/components/ideeza";
import { Field, LockedField } from "@/components/projects/details/contributors/parts";
import { addDays, isDayKey, type DayKey } from "@/lib/blog/date-range";
import { centsWords } from "@/lib/admin/journal";
import {
  CHANGE_TYPES,
  CHANGE_WORD,
  MOVES_CTC,
  MOVES_DESIGNATION,
  groupIn,
  isUp,
  monthKeyOf,
  monthStartOf,
  monthWords,
  roleIn,
  worksOn,
  type Change,
  type ChangeType,
} from "@/lib/admin/payroll";
import {
  DESCRIPTION_MAX,
  DESIGNATION_MAX,
  centsOf,
  changeFormOf,
  changeOfForm,
  changeProblemsOf,
  dayWords,
  designationProblemOf,
  emptyChangeForm,
  firstOpenMonthOf,
  nextChangeId,
  payBeforeOf,
  withDesignation,
  worldOf,
  type ChangeForm,
  type ChangeProblems,
  type PayrollStore,
} from "@/lib/admin/payroll-actions";
import { cn } from "@/lib/utils";
import { PickField, type PickOption } from "../journal/pick-field";
import { TAP } from "./payroll-parts";

const HELD = "aria-disabled:cursor-not-allowed aria-disabled:opacity-[var(--opacity-disabled)]";
/** Two columns from a 440 px dialog body (the Figma's 214 + 16 + 214), one below it. */
const GRID = "grid grid-cols-1 items-start gap-8 [@container(min-width:440px)]:grid-cols-2";
const WIDE = "[@container(min-width:440px)]:col-span-2";

const TYPE_OPTIONS: SelectOption<ChangeType>[] = CHANGE_TYPES.map((t) => ({ value: t, label: CHANGE_WORD[t] }));

/** The form's field names, as a sentence says them (Add Now's held line). */
const FIELD_WORDS: Record<keyof ChangeProblems, string> = {
  employee: "the user",
  to: "the new designation",
  ctc: "the Annual CTC",
  date: "the date",
  description: "a shorter description",
};
const FIELD_ORDER: (keyof ChangeProblems)[] = ["employee", "to", "ctc", "date", "description"];

const listWords = (xs: string[]) => (xs.length <= 1 ? (xs[0] ?? "") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);

/** "Add Now waits for the user, the date and the Annual CTC." */
export function heldWordsOf(p: ChangeProblems, button: string): string | null {
  const keys = FIELD_ORDER.filter((k) => p[k]);
  if (keys.length === 0) return null;
  return `${button} waits for ${listWords(keys.map((k) => FIELD_WORDS[k]))}.`;
}

/** "+10.0%" / "−5.0%" (a real minus), the move from what they have now. */
export function moveWords(now: number, next: number): string | null {
  if (now <= 0 || next <= 0 || now === next) return null;
  const pct = ((next - now) / now) * 100;
  return `${pct > 0 ? "+" : "−"}${Math.abs(pct).toFixed(1)}%`;
}

const promotedLabel = (t: ChangeType) => (isUp(t) ? "Promoted Designation" : "Demoted Designation");

export function ChangeFormDialog({
  store,
  today,
  editing,
  designationOf,
  onClose,
  onSave,
  onDesignation,
}: {
  store: PayrollStore;
  today: DayKey;
  /** The change being edited; none for Add New. */
  editing: Change | null;
  /** Each person's designation now (the User picker's line under a name). */
  designationOf: ReadonlyMap<string, string>;
  onClose: () => void;
  /** Saves the change (with its toast); false when this browser couldn't keep it. */
  onSave: (c: Change, isNew: boolean) => boolean;
  /** Adds a designation (with its toast); `undo` runs when the toast's Undo is pressed. */
  onDesignation: (next: (s: PayrollStore) => PayrollStore, words: string, undo: () => void) => boolean;
}) {
  const uid = React.useId();
  const contentRef = React.useRef<HTMLDivElement>(null);
  const [form, setForm] = React.useState<ChangeForm>(() => (editing ? changeFormOf(editing) : emptyChangeForm()));
  const [baseline] = React.useState(() => JSON.stringify(form));
  const [tried, setTried] = React.useState(false);
  const [layer, setLayer] = React.useState<"discard" | "designation" | null>(null);
  const [failed, setFailed] = React.useState(false);

  const set = (patch: Partial<ChangeForm>) => setForm((f) => ({ ...f, ...patch }));
  const world = React.useMemo(() => worldOf(store), [store]);
  const person = form.employee ? (world.employees.find((e) => e.id === form.employee) ?? null) : null;
  const open = person ? firstOpenMonthOf(store, person.id, today) : monthKeyOf(today);
  const minDay = monthStartOf(open);
  const maxDay = addDays(today, 366);
  // What they have before the change: on its date, or, before a date is picked, the first open month.
  const before = person ? payBeforeOf(store, person.id, form.date || monthStartOf(open), editing?.id) : null;

  const problems = changeProblemsOf(store, form, today, editing ?? undefined);
  // The Annual CTC speaks as soon as one is typed (an increment that lowers pay, say); the rest after the first try.
  const mark = (k: keyof ChangeProblems) => (tried || (k === "ctc" && !!person && form.ctc.trim() !== "") ? problems[k] : undefined);
  const button = editing ? "Update" : "Add Now";
  const held = heldWordsOf(problems, button);
  const dirty = JSON.stringify(form) !== baseline;
  const title = `${editing ? "Edit" : "Add New"} ${CHANGE_WORD[form.type]}`;
  const movesCtc = MOVES_CTC.has(form.type);
  const movesRole = MOVES_DESIGNATION.has(form.type);

  // The people working here today (and, editing, the person the change is for).
  const people = React.useMemo<PickOption[]>(
    () =>
      world.employees
        .filter((e) => worksOn(e, today) || e.id === editing?.employee)
        .map((e) => ({ value: e.id, label: e.name, sub: designationOf.get(e.id) ?? "" }))
        .sort((a, b) => a.label.localeCompare(b.label)),
    [today, editing, designationOf, world],
  );
  const currentRole = before?.role ?? null;
  const roles: PickOption[] = world.roles.filter((r) => r.name !== currentRole).map((r) => ({ value: r.name, label: r.name, sub: r.department }));

  const requestClose = () => (dirty ? setLayer("discard") : onClose());

  const submit = () => {
    if (Object.keys(problems).length > 0) {
      setTried(true);
      window.requestAnimationFrame(() => {
        const el = contentRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]');
        el?.focus({ preventScroll: true });
        el?.scrollIntoView({ block: "nearest" });
      });
      return;
    }
    const c = changeOfForm(store, form, editing?.id ?? nextChangeId(store));
    if (!onSave(c, !editing)) setFailed(true);
  };

  // Each box's line: what ticking it does, or that the change stays a record.
  const ctcCents = centsOf(form.ctc);
  const month = form.date ? monthWords(monthKeyOf(form.date)) : null;
  const ctcLine = form.applyCtc
    ? `Paid ${ctcCents ? `${centsWords(ctcCents)} a year` : "the new Annual CTC"} from the ${month ?? "date's month"} payslip.`
    : "A record only: their payslips keep the Annual CTC they have.";
  const roleLine = form.applyDesignation
    ? `${form.to ?? "The new designation"} from the ${month ?? "date's month"} payslip.`
    : "A record only: their payslips keep the designation they have.";

  const nowLine =
    before && movesCtc
      ? [`Now ${centsWords(before.ctc)} a year`, ctcCents ? moveWords(before.ctc, ctcCents) : null].filter(Boolean).join(" · ")
      : "Their Annual CTC after the change.";

  const designationField = movesRole && (
    <>
      <LockedField
        label="Current Designation"
        value={before?.role || "Pick the user first"}
        hint={person ? (form.date ? `Their designation before ${dayWords(form.date)}.` : "Their designation now.") : "It comes from the user you pick."}
      />
      <PickField
        look="field"
        id={`${uid}-to`}
        label={promotedLabel(form.type)}
        value={form.to}
        onChange={(v) => set({ to: v })}
        options={roles}
        placeholder="Select Designation"
        error={mark("to")}
        add={{ label: "New Designation", at: "bottom", onAdd: () => setLayer("designation") }}
      />
    </>
  );

  const dateField = (
    <div className={cn(!movesCtc && WIDE)}>
      <Field
        label="Date"
        htmlFor={`${uid}-date`}
        error={mark("date")}
        errorId={`${uid}-date-err`}
        hint={`From ${dayWords(minDay)}: earlier payslips are paid.`}
        hintId={`${uid}-date-hint`}
      >
        <TextInput
          id={`${uid}-date`}
          size="lg"
          type="date"
          value={form.date}
          min={minDay}
          max={maxDay}
          onValueChange={(v) => set({ date: isDayKey(v) ? v : "" })}
          invalid={!!mark("date")}
          aria-invalid={mark("date") ? true : undefined}
          aria-describedby={mark("date") ? `${uid}-date-err` : `${uid}-date-hint`}
        />
      </Field>
    </div>
  );

  return (
    <>
      <ModalFrame
        open
        onClose={requestClose}
        covered={!!layer}
        size="sm"
        sheet
        title={title}
        footer={
          <div className="flex w-full flex-col items-end gap-3">
            <div className="ml-auto flex flex-wrap items-center justify-end gap-6">
              <Button type="button" hierarchy="secondary" size="md" className={TAP} onClick={requestClose}>
                Cancel
              </Button>
              <Button
                type="button"
                hierarchy="primary"
                size="md"
                className={cn(TAP, HELD)}
                aria-disabled={!!held || undefined}
                aria-describedby={held ? `${uid}-held` : undefined}
                onClick={submit}
              >
                {button}
              </Button>
            </div>
            {(held || failed) && (
              <p id={`${uid}-held`} role="status" className="m-0 text-right text-sm leading-sm text-text-secondary">
                {failed ? "This browser couldn't save it: its storage is full." : held}
              </p>
            )}
          </div>
        }
      >
        <div ref={contentRef} className="relative flex flex-col gap-8 [container-type:inline-size]">
          <div className={GRID}>
            <SelectMenu<ChangeType> label="Type" value={form.type} onChange={(t) => set({ type: t })} options={TYPE_OPTIONS} placeholder="Select Type" />
            <PickField
              look="field"
              id={`${uid}-user`}
              label="User"
              value={form.employee}
              onChange={(v) => set({ employee: v })}
              options={people}
              placeholder="Select User"
              search
              searchPlaceholder="Search user"
              avatars
              error={mark("employee")}
            />
            {designationField}
            {movesCtc && (
              <Field label="Annual CTC" htmlFor={`${uid}-ctc`} error={mark("ctc")} errorId={`${uid}-ctc-err`} hint={nowLine} hintId={`${uid}-ctc-hint`}>
                <TextInput
                  id={`${uid}-ctc`}
                  size="lg"
                  inputMode="decimal"
                  prefixText="$"
                  value={form.ctc}
                  onValueChange={(v) => set({ ctc: v })}
                  placeholder="Enter annual CTC"
                  invalid={!!mark("ctc")}
                  aria-invalid={mark("ctc") ? true : undefined}
                  aria-describedby={mark("ctc") ? `${uid}-ctc-err` : `${uid}-ctc-hint`}
                />
              </Field>
            )}
            {dateField}
          </div>

          <div className="flex flex-col gap-6">
            {movesCtc && (
              <CheckLine
                id={`${uid}-apply-ctc`}
                label="Update Annual CTC"
                checked={form.applyCtc}
                line={ctcLine}
                onToggle={() => set({ applyCtc: !form.applyCtc })}
              />
            )}
            {movesRole && (
              <CheckLine
                id={`${uid}-apply-role`}
                label="Update Designation"
                checked={form.applyDesignation}
                line={roleLine}
                onToggle={() => set({ applyDesignation: !form.applyDesignation })}
              />
            )}
          </div>

          <Field
            label="Description"
            htmlFor={`${uid}-desc`}
            error={mark("description")}
            errorId={`${uid}-desc-err`}
            hint={`${form.description.length} of ${DESCRIPTION_MAX} characters.`}
            hintId={`${uid}-desc-hint`}
          >
            <Textarea
              id={`${uid}-desc`}
              value={form.description}
              onValueChange={(v) => set({ description: v })}
              placeholder="Write a description"
              rows={4}
              invalid={!!mark("description")}
              aria-invalid={mark("description") ? true : undefined}
              aria-describedby={mark("description") ? `${uid}-desc-err` : `${uid}-desc-hint`}
            />
          </Field>
        </div>
      </ModalFrame>

      <ConfirmDialog
        open={layer === "discard"}
        title="Discard your changes?"
        confirmLabel="Discard"
        cancelLabel="Keep editing"
        tone="danger"
        onConfirm={onClose}
        onCancel={() => setLayer(null)}
      >
        {editing ? "What you changed isn’t saved." : "What you filled in isn’t saved."}
      </ConfirmDialog>

      {layer === "designation" && (
        <DesignationDialog
          store={store}
          personName={person?.name ?? null}
          likeName={before?.role ?? null}
          onClose={() => setLayer(null)}
          onAdd={(name) => {
            const like = before ? roleIn(world, before.role) : null;
            const ok = onDesignation(
              (s) => withDesignation(s, name, like),
              `${name} added to the designations${like ? `, in ${like.department}` : ""}.`,
              () => setForm((f) => (f.to === name ? { ...f, to: null } : f)),
            );
            if (!ok) return false;
            set({ to: name });
            setLayer(null);
            return true;
          }}
        />
      )}
    </>
  );
}

/** One of the "Update …" boxes: the DS checkbox inside a button (the whole label takes the tap), what it
 *  does said under the label. */
function CheckLine({ id, label, checked, line, onToggle }: { id: string; label: string; checked: boolean; line: string; onToggle: () => void }) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-labelledby={`${id}-label`}
      aria-describedby={`${id}-line`}
      onClick={onToggle}
      className={cn("flex w-fit items-start gap-4 rounded-md p-1 text-left outline-none focus-visible:ring-2 focus-visible:ring-border-focus", TAP)}
    >
      <Checkbox checked={checked} size="sm" decorative />
      <span className="flex flex-col gap-1">
        <span id={`${id}-label`} className="text-md font-medium leading-md text-text-primary">
          {label}
        </span>
        <span id={`${id}-line`} className="text-sm leading-sm text-text-secondary">
          {line}
        </span>
      </span>
    </button>
  );
}

// ── Add New Designation ──────────────────────────────────────────────────────

function DesignationDialog({
  store,
  personName,
  likeName,
  onClose,
  onAdd,
}: {
  store: PayrollStore;
  personName: string | null;
  likeName: string | null;
  onClose: () => void;
  /** False when this browser couldn't keep it. */
  onAdd: (name: string) => boolean;
}) {
  const uid = React.useId();
  const [name, setName] = React.useState("");
  const [tried, setTried] = React.useState(false);
  const [failed, setFailed] = React.useState(false);
  const problem = designationProblemOf(store, name);
  const like = likeName ? roleIn(worldOf(store), likeName) : null;
  const group = like ? groupIn(worldOf(store), like.group) : null;
  const hint = like
    ? `It joins ${like.department}${group ? `, on the ${group.name} salary group` : ""}, as ${personName ? `${personName}'s` : "their"} ${likeName} does.`
    : `Up to ${DESIGNATION_MAX} characters.`;
  const error = tried ? (problem ?? undefined) : undefined;

  const add = () => {
    if (problem) {
      setTried(true);
      return;
    }
    if (!onAdd(name.trim())) setFailed(true);
  };

  return (
    <ModalFrame
      open
      onClose={onClose}
      size="sm"
      sheet
      title="Add New Designation"
      footer={
        <div className="flex w-full flex-col items-end gap-3">
          <div className="ml-auto flex flex-wrap items-center justify-end gap-6">
            <Button type="button" hierarchy="secondary" size="md" className={TAP} onClick={onClose}>
              Cancel
            </Button>
            <Button
              type="button"
              hierarchy="primary"
              size="md"
              className={cn(TAP, HELD)}
              aria-disabled={!!problem || undefined}
              aria-describedby={problem ? `${uid}-held` : undefined}
              onClick={add}
            >
              Add Now
            </Button>
          </div>
          {(failed || problem) && (
            <p id={`${uid}-held`} role="status" className="m-0 text-right text-sm leading-sm text-text-secondary">
              {failed ? "This browser couldn't save it: its storage is full." : name.trim() ? problem : "Add Now waits for the designation's name."}
            </p>
          )}
        </div>
      }
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          add();
        }}
      >
        <Field label="Designation Name" htmlFor={`${uid}-name`} error={error} errorId={`${uid}-err`} hint={hint} hintId={`${uid}-hint`}>
          <TextInput
            id={`${uid}-name`}
            size="lg"
            value={name}
            onValueChange={setName}
            placeholder="Enter designation"
            maxLength={DESIGNATION_MAX + 10}
            invalid={!!error}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? `${uid}-err` : `${uid}-hint`}
          />
        </Field>
      </form>
    </ModalFrame>
  );
}
