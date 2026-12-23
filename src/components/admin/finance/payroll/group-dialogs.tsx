"use client";

// Finance › Payroll › Employee Salaries › Salary Groups Settings: the dialogs (Figma Super Admin V2 › Payroll,
// 6083:129740, frames 05–18 and 21–24), drawn with the panel's own parts.
// - Add New Salary Group (05–14): Name, Salary Component as a field of chips with a list to tick (the
//   Figma's multi-select: each pick a DS Tag with ✕, a ✓ in the list), and the "+" beside it (DS Tooltip
//   "Add New Salary Component") that opens Add New Salary Component over it. Each picked component is a
//   locked row (Name · Type · Value Type · Monthly) with its "—" to take it out: it is the component as
//   the library holds it, so the group can't quietly change it. Cancel · Create, Create held until
//   the name and at least one component are right (groupProblemsOf).
// - Add New Salary Component (15–18): Name · Type · Value Type · Monthly ("$" for Fixed, "%" for Basic
//   Percent). Create adds it to the library and picks it in the group form behind.
// - Edit Salary Group (21–23): Group Name and every component row editable, "+ New Salary Component"
//   adds an empty row, "—" takes one out. Update held until something changed and every row is right.
// - Delete this Group? (24): the DS ConfirmDialog naming the group, "Yes, Delete".
//
// The lead's decisions: one money form ("$1,234.50"); Type reads "Earnings" / "Deductions" everywhere
// (the Figma mixed "Earning"); a group's change reaches the payslips from the first month not yet paid;
// a control that can't act now is greyed with why; each change is said in a toast with Undo (the pages).
// Departures, as decisions: the Figma's inline editable row inside Add New Salary Group (10–14) and the
// Add New Salary Component dialog (15–18) did the same job behind the same "+"; one way stays, the
// dialog, and its component joins the picks as a locked row. The three "Another Components" filler rows
// are the real library (every group's components and the ones added here).

import * as React from "react";
import { createPortal } from "react-dom";
import { ArrowDown01Icon, Delete02Icon, MinusSignIcon, PlusSignIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Badge, Banner, Button, Checkbox, ConfirmDialog, IconButton, ModalFrame, SelectMenu, Tag, TextInput } from "@/components/ideeza";
import { PANEL, useAnchoredPanel } from "@/components/blog/list/popover";
import { useHoverTip } from "@/components/blog/list/hover-tip";
import { Field } from "@/components/projects/details/contributors/parts";
import { centsWords } from "@/lib/admin/journal";
import { COMPONENT_TYPE_WORD, VALUE_TYPE_WORD, componentLibraryOf, type Component, type SalaryGroup } from "@/lib/admin/payroll";
import {
  COMPONENT_NAME_MAX,
  GROUP_NAME_MAX,
  componentOfRow,
  groupHasProblems,
  groupProblemsOf,
  rowOfComponent,
  worldOf,
  type ComponentRow,
  type PayrollStore,
} from "@/lib/admin/payroll-actions";
import { cn } from "@/lib/utils";
import { TAP } from "./payroll-parts";

export const HELD = "aria-disabled:cursor-not-allowed aria-disabled:opacity-[var(--opacity-disabled)]";

type RowProblems = ReturnType<typeof groupProblemsOf>["rows"][number];

/** "Earnings · Fixed · $500.00", "Deductions · Basic Percent · 10% of basic". */
export function componentWords(c: Component): string {
  return `${COMPONENT_TYPE_WORD[c.type]} · ${VALUE_TYPE_WORD[c.value]} · ${amountWords(c)}`;
}
/** A component's amount: "$500.00" a month, or "50% of basic". */
export const amountWords = (c: Component) => (c.value === "fixed" ? centsWords(c.amount) : `${c.amount / 100}% of basic`);

/** Every component a group may be made of: the groups' own and the ones added here. */
export const libraryOf = (s: PayrollStore) => componentLibraryOf(worldOf(s).groups, s.components);

// ── Small parts the two pages share ──────────────────────────────────────────

/** An icon button with the DS Tooltip on hover or focus: what it does, or, greyed, why it can't now. */
export function TipIconButton({
  icon,
  label,
  tip,
  held,
  onPress,
  hierarchy = "ghost",
  size = "sm",
  className,
}: {
  icon: React.ReactNode;
  /** Its name for a screen reader ("Edit Nusrat Ahmed's salary"). */
  label: string;
  /** The tooltip while it can act; none when the icon says it. */
  tip?: string;
  /** Why it can't act now: greyed, said in the tooltip and to a screen reader. */
  held?: string | null;
  onPress: () => void;
  hierarchy?: "ghost" | "secondary";
  size?: "sm" | "lg";
  className?: string;
}) {
  const words = held ?? tip ?? "";
  const { setAnchor, show, hide, node } = useHoverTip(words, "center", { wrap: !!held });
  return (
    <>
      <IconButton
        ref={setAnchor}
        type="button"
        hierarchy={hierarchy}
        size={size}
        icon={icon}
        aria-label={held ? `${label}: ${held}` : label}
        aria-disabled={held ? true : undefined}
        onPointerEnter={words ? show : undefined}
        onPointerLeave={words ? () => hide() : undefined}
        onFocus={words ? show : undefined}
        onBlur={words ? () => hide(true) : undefined}
        onClick={() => {
          if (!held) onPress();
        }}
        className={cn(
          "relative z-sticky",
          hierarchy === "ghost" && "text-[color:var(--color-icon-default)]",
          size === "sm" && "max-md:size-[var(--touch-min)] [@media(pointer:coarse)]:size-[var(--touch-min)]",
          HELD,
          className,
        )}
      />
      {words && node}
    </>
  );
}

/** A list's Salary Component cell: the first names on one line, the rest as "+n" (the Figma's pill), every
 *  name in the DS Tooltip on hover or focus and to a screen reader. */
export function ComponentNames({ names, max = 3 }: { names: readonly string[]; max?: number }) {
  const shown = names.slice(0, max);
  const more = names.length - shown.length;
  const all = names.join(", ");
  const { setAnchor, show, hide, node } = useHoverTip(all, "start", { wrap: true });
  if (!names.length) return <span className="text-text-tertiary">None</span>;
  return (
    <span className="inline-flex max-w-full min-w-0 items-center gap-3">
      <span className="min-w-0 truncate" aria-hidden={more > 0 || undefined}>
        {shown.join(", ")}
      </span>
      {more > 0 && (
        <>
          <span
            ref={setAnchor}
            // A focus stop only to read every name: the tooltip opens on focus as on hover.
            tabIndex={0}
            onPointerEnter={show}
            onPointerLeave={() => hide()}
            onFocus={show}
            onBlur={() => hide(true)}
            className="relative z-sticky inline-flex shrink-0 rounded-full outline-none focus-visible:ring-2 focus-visible:ring-border-focus"
          >
            <Badge tone="neutral">{`+${more}`}</Badge>
            <span className="sr-only">{`Salary components: ${all}`}</span>
          </span>
          {node}
        </>
      )}
    </span>
  );
}

// ── Component rows (Add New Salary Group's locked ones, Edit Salary Group's own) ──

const TYPE_OPTIONS = (["earning", "deduction"] as const).map((v) => ({ value: v, label: COMPONENT_TYPE_WORD[v] }));
const VALUE_OPTIONS = (["fixed", "percent"] as const).map((v) => ({ value: v, label: VALUE_TYPE_WORD[v] }));

export const BLANK_ROW: ComponentRow = { name: "", type: null, value: null, amount: "" };

/** One component a row: Name · Type · Value Type · Monthly and its "—", each labelled as the Figma draws
 *  them. Four across from a 440 px dialog body, two under it. `locked`: the picked components of Add New
 *  Salary Group, greyed as the Figma's. */
export function ComponentRows({
  uid,
  rows,
  locked,
  problems,
  onChange,
  onRemove,
}: {
  uid: string;
  rows: readonly ComponentRow[];
  locked?: boolean;
  /** Shown once the form was sent. */
  problems?: readonly RowProblems[] | null;
  onChange?: (i: number, patch: Partial<ComponentRow>) => void;
  onRemove: (i: number) => void;
}) {
  const id = (i: number, k: string) => `${uid}-r${i}-${k}`;
  return (
    <ol role="list" className="m-0 flex list-none flex-col gap-6 p-0 [container-type:inline-size]">
      {rows.map((r, i) => {
        const p = problems?.[i] ?? {};
        const name = r.name.trim() || `row ${i + 1}`;
        return (
          <li
            key={i}
            aria-label={r.name.trim() || `Salary component ${i + 1}`}
            className="grid grid-cols-2 items-start gap-x-4 gap-y-4 border-b border-solid border-border-subtle pb-6 last:border-b-0 last:pb-0 [@container(min-width:440px)]:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_minmax(0,1.15fr)_minmax(0,1fr)_auto] [@container(min-width:440px)]:border-b-0 [@container(min-width:440px)]:pb-0"
          >
            <div className="col-span-2 min-w-0 [@container(min-width:440px)]:col-span-1">
              <Field label="Name" htmlFor={id(i, "name")} error={p.name} errorId={`${id(i, "name")}-err`}>
                <TextInput
                  id={id(i, "name")}
                  size="lg"
                  value={r.name}
                  disabled={locked}
                  title={locked ? r.name : undefined}
                  onValueChange={(v) => onChange?.(i, { name: v })}
                  placeholder="Enter name"
                  maxLength={COMPONENT_NAME_MAX}
                  autoComplete="off"
                  invalid={!!p.name}
                  aria-invalid={p.name ? true : undefined}
                  aria-describedby={p.name ? `${id(i, "name")}-err` : undefined}
                />
              </Field>
            </div>
            <SelectMenu
              id={id(i, "type")}
              label="Type"
              placeholder="Type"
              value={r.type}
              onChange={(v) => onChange?.(i, { type: v })}
              options={TYPE_OPTIONS}
              disabled={locked}
              error={p.type}
              className="min-w-0"
            />
            <SelectMenu
              id={id(i, "value")}
              label="Value Type"
              placeholder="Value"
              value={r.value}
              onChange={(v) => onChange?.(i, { value: v })}
              options={VALUE_OPTIONS}
              disabled={locked}
              error={p.value}
              className="min-w-0"
            />
            <div className="min-w-0">
              <Field label="Monthly" htmlFor={id(i, "amount")} error={p.amount} errorId={`${id(i, "amount")}-err`}>
                <TextInput
                  id={id(i, "amount")}
                  size="lg"
                  inputMode="decimal"
                  value={r.amount}
                  disabled={locked}
                  onValueChange={(v) => onChange?.(i, { amount: v })}
                  placeholder="Enter amount"
                  autoComplete="off"
                  {...(r.value === "percent" ? { suffix: "%" } : { prefixText: "$" })}
                  invalid={!!p.amount}
                  aria-invalid={p.amount ? true : undefined}
                  aria-describedby={p.amount ? `${id(i, "amount")}-err` : undefined}
                />
              </Field>
            </div>
            {/* Under the labels' line, on the fields' own: the Figma's square "—". */}
            <div className="flex pt-[calc(var(--line-height-md)+var(--spacing-2))]">
              <IconButton
                type="button"
                hierarchy="secondary"
                size="lg"
                icon={<Icon icon={MinusSignIcon} size={16} />}
                aria-label={`Remove ${name}`}
                onClick={() => onRemove(i)}
                className="max-md:size-[var(--touch-min)] [@media(pointer:coarse)]:size-[var(--touch-min)]"
              />
            </div>
          </li>
        );
      })}
    </ol>
  );
}

// ── Salary Component: a field of chips and a list to tick (the Figma's multi-select) ──

const OPTION =
  "flex w-full shrink-0 cursor-pointer items-center gap-6 rounded-md px-6 py-4 text-left outline-none transition-colors duration-fast motion-reduce:transition-none focus:bg-bg-subtle focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-border-focus [@media(pointer:coarse)]:min-h-[var(--touch-min)]";

function ComponentPicker({
  library,
  picked,
  onChange,
  labelId,
  describedBy,
  invalid,
}: {
  library: readonly Component[];
  picked: readonly string[];
  onChange: (names: string[]) => void;
  labelId: string;
  describedBy?: string;
  invalid?: boolean;
}) {
  const panelId = React.useId();
  const [open, setOpen] = React.useState(false);
  const fieldRef = React.useRef<HTMLDivElement>(null);
  const buttonRef = React.useRef<HTMLButtonElement>(null);
  const panelRef = React.useRef<HTMLDivElement>(null);
  const rowRefs = React.useRef<(HTMLButtonElement | null)[]>([]);
  const focusFirst = React.useRef(false);

  const close = React.useCallback((restoreFocus: boolean) => {
    setOpen(false);
    if (restoreFocus) buttonRef.current?.focus({ preventScroll: true });
  }, []);
  // As wide as the field, set before the panel is placed under it.
  React.useLayoutEffect(() => {
    if (open && panelRef.current && fieldRef.current) panelRef.current.style.width = `${fieldRef.current.offsetWidth}px`;
  }, [open]);
  useAnchoredPanel({ open, triggerRef: fieldRef, panelRef, align: "start", onDismiss: close, remeasure: picked.length });

  React.useLayoutEffect(() => {
    if (!open || !focusFirst.current) return;
    focusFirst.current = false;
    rowRefs.current[0]?.focus({ preventScroll: true });
  }, [open]);

  const toggle = (name: string) => onChange(picked.includes(name) ? picked.filter((x) => x !== name) : [...picked, name]);

  const onRowKey = (e: React.KeyboardEvent, i: number) => {
    const n = library.length;
    const to = e.key === "ArrowDown" ? (i + 1) % n : e.key === "ArrowUp" ? (i - 1 + n) % n : e.key === "Home" ? 0 : e.key === "End" ? n - 1 : null;
    if (to !== null) {
      e.preventDefault();
      rowRefs.current[to]?.focus({ preventScroll: true });
    } else if (e.key === "Escape") {
      // Prevented: the dialog around the field stays open.
      e.preventDefault();
      close(true);
    } else if (e.key === "Tab") close(false);
  };

  return (
    <>
      <div
        ref={fieldRef}
        onClick={(e) => {
          if ((e.target as HTMLElement).closest("button")) return;
          focusFirst.current = true;
          setOpen((o) => !o);
        }}
        className={cn(
          "flex min-h-[40px] w-full min-w-0 cursor-pointer items-center gap-4 rounded-[var(--radius-xl)] border-[length:var(--border-width-1-5)] border-solid bg-[var(--color-input-bg)] py-2 pl-4 pr-2 transition-[border-color] duration-fast",
          invalid
            ? "border-[var(--color-input-border-error)]"
            : open
              ? "border-[var(--color-input-border-focus)]"
              : "border-[var(--color-input-border)] hover:border-[var(--color-input-border-hover)]",
        )}
      >
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
          {picked.length ? (
            picked.map((n) => (
              <Tag key={n} size="sm" selected onDismiss={() => onChange(picked.filter((x) => x !== n))} dismissLabel={`Remove ${n}`}>
                {n}
              </Tag>
            ))
          ) : (
            <span className="px-2 text-md leading-md text-[color:var(--color-input-placeholder)]">Select salary components</span>
          )}
        </div>
        <button
          ref={buttonRef}
          type="button"
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-controls={open ? panelId : undefined}
          aria-labelledby={labelId}
          aria-describedby={describedBy}
          onClick={() => {
            focusFirst.current = true;
            setOpen((o) => !o);
          }}
          onKeyDown={(e) => {
            if (open || e.key !== "ArrowDown") return;
            e.preventDefault();
            focusFirst.current = true;
            setOpen(true);
          }}
          className="inline-flex size-[32px] shrink-0 items-center justify-center rounded-lg text-[color:var(--color-icon-default)] outline-none hover:bg-bg-subtle focus-visible:ring-2 focus-visible:ring-border-focus [@media(pointer:coarse)]:size-[var(--touch-min)]"
        >
          <Icon icon={ArrowDown01Icon} size={16} />
        </button>
      </div>
      {open
        ? createPortal(
            <div
              ref={panelRef}
              id={panelId}
              role="listbox"
              aria-multiselectable
              aria-labelledby={labelId}
              className={cn(PANEL, "flex min-w-[240px] max-w-[calc(100vw-16px)] flex-col gap-1 p-2")}
            >
              {library.map((c, i) => {
                const on = picked.includes(c.name);
                return (
                  <button
                    key={c.name}
                    ref={(el) => {
                      rowRefs.current[i] = el;
                    }}
                    type="button"
                    role="option"
                    aria-selected={on}
                    tabIndex={-1}
                    onClick={() => toggle(c.name)}
                    onKeyDown={(e) => onRowKey(e, i)}
                    onPointerMove={(e) => {
                      if (document.activeElement !== e.currentTarget) e.currentTarget.focus({ preventScroll: true });
                    }}
                    className={cn(OPTION, on && "bg-bg-brand-subtle")}
                  >
                    <Checkbox checked={on} decorative size="sm" />
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="truncate text-md font-medium leading-md text-text-primary">{c.name}</span>
                      <span className="truncate text-sm leading-sm text-text-secondary">{componentWords(c)}</span>
                    </span>
                  </button>
                );
              })}
            </div>,
            document.body,
          )
        : null}
    </>
  );
}

// ── The foot every form here has (the dialog's own foot): Cancel · the action, held with its reason ──

function FormFoot({ uid, action, reason, onCancel }: { uid: string; action: string; reason: string | null; onCancel: () => void }) {
  return (
    <div className="flex w-full flex-col items-end gap-3">
      <div className="ml-auto flex flex-wrap items-center justify-end gap-6">
        <Button type="button" hierarchy="secondary" size="md" className={TAP} onClick={onCancel}>
          Cancel
        </Button>
        <Button
          type="submit"
          form={`${uid}-form`}
          hierarchy="primary"
          size="md"
          className={cn(TAP, HELD)}
          aria-disabled={reason ? true : undefined}
          aria-describedby={reason ? `${uid}-reason` : undefined}
        >
          {action}
        </Button>
      </div>
      {reason && (
        <span id={`${uid}-reason`} className="text-right text-sm leading-sm text-text-secondary">
          {reason}
        </span>
      )}
    </div>
  );
}

const STORAGE_FULL = "This browser's storage is full, so it wasn't saved.";

// ── Add New Salary Component ─────────────────────────────────────────────────

/** What's wrong in Add New Salary Component: groupProblemsOf's row rules, and a name the library has. */
export function componentProblemsOf(s: PayrollStore, r: ComponentRow): RowProblems {
  const p: RowProblems = { ...groupProblemsOf(s, "", [r], null).rows[0] };
  const n = r.name.trim();
  if (n && libraryOf(s).some((c) => c.name.toLowerCase() === n.toLowerCase())) p.name = `There's a salary component called ${n} already.`;
  return p;
}

export function AddComponentDialog({ store, onCreate, onClose }: { store: PayrollStore; onCreate: (c: Component) => boolean; onClose: () => void }) {
  const uid = React.useId();
  const [row, setRow] = React.useState<ComponentRow>(BLANK_ROW);
  const [tried, setTried] = React.useState(false);
  const [failed, setFailed] = React.useState(false);
  const problems = componentProblemsOf(store, row);
  const wrong = Object.values(problems).filter(Boolean) as string[];
  const shown = (k: keyof RowProblems) => (tried ? problems[k] : undefined);
  const set = (patch: Partial<ComponentRow>) => setRow((r) => ({ ...r, ...patch }));
  const reason = !tried && wrong.length ? "Fill in the name, type, value type and monthly amount." : null;

  const send = (e: React.FormEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setTried(true);
    if (wrong.length) return;
    if (!onCreate(componentOfRow(row))) setFailed(true);
  };

  return (
    <ModalFrame
      open
      onClose={onClose}
      title="Add New Salary Component"
      size="sm"
      sheet
      footer={<FormFoot uid={uid} action="Create" reason={reason} onCancel={onClose} />}
    >
      <form id={`${uid}-form`} onSubmit={send} noValidate className="flex flex-col gap-8">
        {failed && <Banner tone="error">{STORAGE_FULL}</Banner>}
        <Field label="Name" htmlFor={`${uid}-name`} error={shown("name")} errorId={`${uid}-name-err`}>
          <TextInput
            id={`${uid}-name`}
            size="lg"
            value={row.name}
            onValueChange={(v) => set({ name: v })}
            placeholder="Enter component name"
            maxLength={COMPONENT_NAME_MAX}
            autoComplete="off"
            invalid={!!shown("name")}
            aria-invalid={shown("name") ? true : undefined}
            aria-describedby={shown("name") ? `${uid}-name-err` : undefined}
          />
        </Field>
        <div className="grid grid-cols-1 items-start gap-8 [@media(min-width:420px)]:grid-cols-2">
          <SelectMenu
            id={`${uid}-type`}
            label="Type"
            placeholder="Select type"
            value={row.type}
            onChange={(v) => set({ type: v })}
            options={TYPE_OPTIONS}
            error={shown("type")}
            hint="An earning adds to the pay, a deduction comes off it."
          />
          <SelectMenu
            id={`${uid}-value`}
            label="Value Type"
            placeholder="Select value type"
            value={row.value}
            onChange={(v) => set({ value: v })}
            options={VALUE_OPTIONS}
            error={shown("value")}
            hint="Fixed is dollars a month; Basic Percent, a share of the basic."
          />
        </div>
        <Field label="Monthly" htmlFor={`${uid}-amount`} error={shown("amount")} errorId={`${uid}-amount-err`}>
          <TextInput
            id={`${uid}-amount`}
            size="lg"
            inputMode="decimal"
            value={row.amount}
            onValueChange={(v) => set({ amount: v })}
            placeholder="Enter monthly amount"
            autoComplete="off"
            {...(row.value === "percent" ? { suffix: "%" } : { prefixText: "$" })}
            invalid={!!shown("amount")}
            aria-invalid={shown("amount") ? true : undefined}
            aria-describedby={shown("amount") ? `${uid}-amount-err` : undefined}
          />
        </Field>
      </form>
    </ModalFrame>
  );
}

// ── Add New Salary Group ─────────────────────────────────────────────────────

export function AddGroupDialog({
  store,
  covered,
  onCreate,
  onAddComponent,
  onClose,
}: {
  store: PayrollStore;
  /** Another dialog is open over this one (Edit Salary Details' own cover is handled there). */
  covered?: boolean;
  /** False when the browser refused the write. */
  onCreate: (name: string, components: Component[]) => boolean;
  onAddComponent: (c: Component) => boolean;
  onClose: () => void;
}) {
  const uid = React.useId();
  const [name, setName] = React.useState("");
  const [picked, setPicked] = React.useState<Component[]>([]);
  const [tried, setTried] = React.useState(false);
  const [failed, setFailed] = React.useState(false);
  const [adding, setAdding] = React.useState(false);
  const library = libraryOf(store);
  const rows = picked.map(rowOfComponent);
  const problems = groupProblemsOf(store, name, rows, null);
  const wrong = groupHasProblems(problems);
  const reason =
    !tried && wrong ? (problems.name && !name.trim() ? "Name the group and pick its salary components." : (problems.name ?? problems.list ?? null)) : null;

  const pick = (names: string[]) =>
    setPicked(names.map((n) => picked.find((c) => c.name === n) ?? library.find((c) => c.name === n)).filter((c): c is Component => !!c));

  const send = (e: React.FormEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setTried(true);
    if (wrong) return;
    if (!onCreate(name.trim(), picked)) setFailed(true);
  };

  return (
    <>
      <ModalFrame
        open
        onClose={onClose}
        title="Add New Salary Group"
        size="lg"
        sheet
        covered={covered || adding}
        footer={<FormFoot uid={uid} action="Create" reason={reason} onCancel={onClose} />}
      >
        <form id={`${uid}-form`} onSubmit={send} noValidate className="flex flex-col gap-8">
          {failed && <Banner tone="error">{STORAGE_FULL}</Banner>}
          <Field label="Name" htmlFor={`${uid}-name`} error={tried ? problems.name : undefined} errorId={`${uid}-name-err`}>
            <TextInput
              id={`${uid}-name`}
              size="lg"
              value={name}
              onValueChange={setName}
              placeholder="Enter salary group name"
              maxLength={GROUP_NAME_MAX}
              autoComplete="off"
              invalid={tried && !!problems.name}
              aria-invalid={tried && problems.name ? true : undefined}
              aria-describedby={tried && problems.name ? `${uid}-name-err` : undefined}
            />
          </Field>
          <Field
            label="Salary Component"
            labelId={`${uid}-components`}
            error={tried ? problems.list : undefined}
            errorId={`${uid}-components-err`}
            hint="Each one is added as the library holds it. Make a new one with +."
            hintId={`${uid}-components-hint`}
          >
            <div className="flex items-start gap-4">
              <div className="min-w-0 flex-1">
                <ComponentPicker
                  library={library}
                  picked={picked.map((c) => c.name)}
                  onChange={pick}
                  labelId={`${uid}-components`}
                  describedBy={tried && problems.list ? `${uid}-components-err` : `${uid}-components-hint`}
                  invalid={tried && !!problems.list}
                />
              </div>
              <TipIconButton
                hierarchy="secondary"
                size="lg"
                icon={
                  <span className="inline-flex text-[color:var(--color-icon-brand)]">
                    <Icon icon={PlusSignIcon} size={18} />
                  </span>
                }
                label="Add New Salary Component"
                tip="Add New Salary Component"
                onPress={() => setAdding(true)}
              />
            </div>
          </Field>
          {rows.length > 0 && (
            <section aria-label="Picked salary components" className="flex flex-col gap-6">
              <ComponentRows
                uid={uid}
                rows={rows}
                locked
                problems={tried ? problems.rows : null}
                onRemove={(i) => setPicked((p) => p.filter((_, j) => j !== i))}
              />
            </section>
          )}
        </form>
      </ModalFrame>
      {adding && (
        <AddComponentDialog
          store={store}
          onClose={() => setAdding(false)}
          onCreate={(c) => {
            if (!onAddComponent(c)) return false;
            setPicked((p) => [...p, c]);
            setAdding(false);
            return true;
          }}
        />
      )}
    </>
  );
}

// ── Edit Salary Group ────────────────────────────────────────────────────────

export function EditGroupDialog({
  store,
  group,
  members,
  onUpdate,
  onClose,
}: {
  store: PayrollStore;
  group: SalaryGroup;
  /** How many people are in it today. */
  members: number;
  onUpdate: (g: SalaryGroup) => boolean;
  onClose: () => void;
}) {
  const uid = React.useId();
  const start = React.useMemo(() => ({ name: group.name, rows: group.components.map(rowOfComponent) }), [group]);
  const [name, setName] = React.useState(start.name);
  const [rows, setRows] = React.useState<ComponentRow[]>(start.rows);
  const [tried, setTried] = React.useState(false);
  const [failed, setFailed] = React.useState(false);
  const problems = groupProblemsOf(store, name, rows, group.id);
  const wrong = groupHasProblems(problems);
  const changed = name.trim() !== start.name || JSON.stringify(rows) !== JSON.stringify(start.rows);
  const reason = !changed ? "Change something first." : !tried && wrong ? "Fill in every row: name, type, value type and monthly amount." : null;

  const add = () => {
    const at = rows.length;
    setRows((r) => [...r, BLANK_ROW]);
    requestAnimationFrame(() => document.getElementById(`${uid}-r${at}-name`)?.focus());
  };

  const send = (e: React.FormEvent) => {
    e.preventDefault();
    setTried(true);
    if (wrong || !changed) return;
    if (!onUpdate({ ...group, name: name.trim(), components: rows.map(componentOfRow) })) setFailed(true);
  };

  return (
    <ModalFrame
      open
      onClose={onClose}
      title="Edit Salary Group"
      description={`${members === 1 ? "1 person is" : `${members.toLocaleString("en-US")} people are`} in this group. Their payslips not paid yet follow what you change; paid ones stay as they were.`}
      size="lg"
      sheet
      footer={<FormFoot uid={uid} action="Update" reason={reason} onCancel={onClose} />}
    >
      <form id={`${uid}-form`} onSubmit={send} noValidate className="flex flex-col gap-8">
        {failed && <Banner tone="error">{STORAGE_FULL}</Banner>}
        <Field label="Group Name" htmlFor={`${uid}-name`} error={tried ? problems.name : undefined} errorId={`${uid}-name-err`}>
          <TextInput
            id={`${uid}-name`}
            size="lg"
            value={name}
            onValueChange={setName}
            placeholder="Enter salary group name"
            maxLength={GROUP_NAME_MAX}
            autoComplete="off"
            invalid={tried && !!problems.name}
            aria-invalid={tried && problems.name ? true : undefined}
            aria-describedby={tried && problems.name ? `${uid}-name-err` : undefined}
          />
        </Field>
        <section aria-labelledby={`${uid}-components`} className="flex flex-col gap-6">
          <h3 id={`${uid}-components`} className="m-0 text-lg font-semibold leading-lg text-text-primary">
            Salary Components
          </h3>
          {tried && problems.list && (
            <p role="alert" className="m-0 text-sm leading-sm text-[color:var(--color-input-error-text)]">
              {problems.list}
            </p>
          )}
          <ComponentRows
            uid={uid}
            rows={rows}
            problems={tried ? problems.rows : null}
            onChange={(i, patch) => setRows((r) => r.map((x, j) => (j === i ? { ...x, ...patch } : x)))}
            onRemove={(i) => setRows((r) => r.filter((_, j) => j !== i))}
          />
          <Button
            type="button"
            hierarchy="secondary"
            size="md"
            className={cn("w-full text-text-brand", TAP)}
            iconLeading={
              <span className="inline-flex text-[color:var(--color-icon-brand)]">
                <Icon icon={PlusSignIcon} size={16} />
              </span>
            }
            onClick={add}
          >
            New Salary Component
          </Button>
        </section>
      </form>
    </ModalFrame>
  );
}

// ── Delete this Group? ───────────────────────────────────────────────────────

export function DeleteGroupDialog({ group, onConfirm, onCancel }: { group: SalaryGroup; onConfirm: () => void; onCancel: () => void }) {
  return (
    <ConfirmDialog open title="Delete this group?" confirmLabel="Yes, Delete" onConfirm={onConfirm} onCancel={onCancel} icon={Delete02Icon}>
      {`Are you sure you want to delete the ${group.name} group?`}
    </ConfirmDialog>
  );
}
