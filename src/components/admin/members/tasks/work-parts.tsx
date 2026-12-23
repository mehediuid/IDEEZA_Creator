"use client";

// The parts Members Manage › Teams, Projects and Tasks share (Figma Super Admin V2 › Members Manage),
// drawn from the panel's own parts:
// - people: the DS Avatar with initials (the staff have no photos), a stack of two and a "n+" bubble, and
//   the Figma's "Unassigned" (a dashed round mark);
// - the Figma's coloured pills as DS Badges: Priority (High error, Medium warning, Low brand), a task's
//   status (To Do neutral, In Progress warning, In Review brand, Completed success; each with its icon, as
//   the Figma's table draws them) and a project's (Open brand, In Progress warning, Completed success,
//   Archived neutral);
// - the person picker (the Figma's "Unassigned" row that opens a searchable list: one person, or several
//   with ticks) — an ARIA listbox in the toolbar filters' floating panel (blog popover), so a drawer's
//   scrolling body never clips it;
// - a date field (the DS TextInput as a date, as every panel form draws it), the "Due date" filter;
// - Attachment: "(File type: jpg, png, csv, docx)", Browse, each file a 116 px tile with a trash button;
//   a picture opens full size. A sample's files draw as neutral "Sample file" tiles (nothing is kept);
// - the leave-without-saving question (the Figma's "Your changes won't be saved").

import * as React from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import {
  Add01Icon,
  ArrowDown01Icon,
  Calendar03Icon,
  Delete02Icon,
  File02Icon,
  HourglassIcon,
  Loading03Icon,
  Task01Icon,
  TickDouble01Icon,
  Upload04Icon,
  UserIcon,
} from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Avatar, Badge, Button, Checkbox, ConfirmDialog, ModalFrame, TextInput, type BadgeTone } from "@/components/ideeza";
import { PANEL, TRIGGER, TRIGGER_IDLE, TRIGGER_ON, useAnchoredPanel } from "@/components/blog/list/popover";
import { shrink } from "@/components/manufacturing/orders/dispute-files";
import { dayWords } from "@/lib/admin/payroll-actions";
import { ATTACHMENT_KINDS, attachmentProblemOf, type Attachment } from "@/lib/admin/staff-edits";
import { PRIORITY_WORD, PROJECT_STATUS_WORD, TASK_STATUS_WORD, type Priority, type ProjectStatus, type TaskStatus } from "@/lib/admin/staff-work";
import { hoursOf } from "@/lib/admin/work-day";
import type { DayKey } from "@/lib/blog/date-range";
import { cn } from "@/lib/utils";
import { adminHref } from "../../nav";
import type { Person } from "./work-view";

export const TAP = "max-md:min-h-[var(--touch-min)] [@media(pointer:coarse)]:min-h-[var(--touch-min)]";
export const HELD = "aria-disabled:cursor-not-allowed aria-disabled:opacity-[var(--opacity-disabled)]";

export const TEAMS_HREF = adminHref("members/teams");
export const PROJECTS_HREF = adminHref("members/projects");
export const TASKS_HREF = adminHref("members/tasks");
export const teamHref = (id: string) => `${TEAMS_HREF}/${encodeURIComponent(id)}`;
export const projectHref = (id: string, fromTeam?: string) => `${PROJECTS_HREF}/${encodeURIComponent(id)}${fromTeam ? `?team=${encodeURIComponent(fromTeam)}` : ""}`;
export const profileHref = (id: string) => `${adminHref("members/members")}/${encodeURIComponent(id)}`;

/** The panel's day form ("8-Sep-2099"), or "-" for none. */
export const dayOr = (d: DayKey | null | undefined) => (d ? dayWords(d) : "-");
/** Time Worked: "10h 26m", or "-" while nothing has been tracked on it. */
export const workedWords = (min: number, started: boolean) => (started || min > 0 ? hoursOf(min) : "-");
export const countWords = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`;
export const STORAGE_FULL = "This browser's storage is full, so the change wasn't kept.";

/** The moment something is made (read when the button is pressed, never while drawing). */
export const stampNow = () => Date.now();

// ── People ───────────────────────────────────────────────────────────────────

export function PersonAvatar({ person, size = "sm", named = false }: { person: Person; size?: "xs" | "sm" | "md" | "lg"; named?: boolean }) {
  return <Avatar initials={person.initials} size={size} label={named ? person.name : undefined} />;
}

/** An avatar and the name beside it. */
export function PersonName({ person, sub }: { person: Person; sub?: string }) {
  return (
    <span className="flex min-w-0 items-center gap-4">
      <PersonAvatar person={person} />
      <span className="flex min-w-0 flex-col">
        <span className="truncate font-medium text-text-primary">{person.name}</span>
        {sub && <span className="truncate text-sm leading-sm text-text-secondary">{sub}</span>}
      </span>
    </span>
  );
}

/** The Figma's "Unassigned": a dashed round mark with a person in it. */
export function UnassignedMark({ words = true }: { words?: boolean }) {
  return (
    <span className="inline-flex items-center gap-4 text-text-secondary">
      <span aria-hidden className="inline-flex size-[32px] shrink-0 items-center justify-center rounded-full border border-dashed border-border-strong text-text-tertiary">
        <Icon icon={UserIcon} size={16} />
      </span>
      {words ? <span>Unassigned</span> : <span className="sr-only">Unassigned</span>}
    </span>
  );
}

/** Two avatars and "n+" for the rest (the Figma's Assignee cell); one person shows alone. */
export function AvatarStack({ people, max = 2 }: { people: Person[]; max?: number }) {
  if (!people.length) return <UnassignedMark />;
  const shown = people.slice(0, max);
  const rest = people.length - shown.length;
  return (
    <span className="inline-flex items-center" title={people.map((p) => p.name).join(", ")}>
      <span className="sr-only">{people.map((p) => p.name).join(", ")}</span>
      {shown.map((p, i) => (
        <span key={p.id} className={cn("rounded-full ring-2 ring-bg-surface", i > 0 && "-ml-3")}>
          <PersonAvatar person={p} />
        </span>
      ))}
      {rest > 0 && (
        <span aria-hidden className="-ml-3 inline-flex size-[32px] items-center justify-center rounded-full bg-bg-brand-subtle text-sm font-semibold leading-sm text-text-brand ring-2 ring-bg-surface">
          {rest}+
        </span>
      )}
    </span>
  );
}

// ── Badges ───────────────────────────────────────────────────────────────────

const PRIORITY_TONE: Record<Priority, BadgeTone> = { high: "error", medium: "warning", low: "brand" };
export const PriorityBadge = ({ p }: { p: Priority }) => <Badge tone={PRIORITY_TONE[p]}>{PRIORITY_WORD[p]}</Badge>;

const TASK_TONE: Record<TaskStatus, BadgeTone> = { todo: "neutral", progress: "warning", review: "brand", done: "success" };
const TASK_ICON = { todo: Task01Icon, progress: Loading03Icon, review: HourglassIcon, done: TickDouble01Icon } as const;
export const TaskStatusBadge = ({ s }: { s: TaskStatus }) => (
  <Badge tone={TASK_TONE[s]} icon={<Icon icon={TASK_ICON[s]} size={12} />}>
    {TASK_STATUS_WORD[s]}
  </Badge>
);

const PROJECT_TONE: Record<ProjectStatus, BadgeTone> = { open: "brand", progress: "warning", done: "success" };
export const ProjectStatusBadge = ({ s, archived }: { s: ProjectStatus; archived?: boolean }) =>
  archived ? <Badge tone="neutral">Archived</Badge> : <Badge tone={PROJECT_TONE[s]}>{PROJECT_STATUS_WORD[s]}</Badge>;

// ── The person picker ────────────────────────────────────────────────────────

const SHOWN_MAX = 60;

type PickerProps = {
  label: string;
  people: readonly Person[];
  search: string;
  /** What each person's second line says (their designation by default). */
  lineOf?: (p: Person) => string;
  /** Someone who can't be picked, and why (greyed with the reason). */
  heldOf?: (p: Person) => string | null;
  /** "Unassigned" at the top of a one-person list (the Figma's first row). */
  allowNone?: boolean;
  /** The trigger: the Figma's "Unassigned" row (default) or a toolbar filter chip. */
  look?: "field" | "chip";
  disabled?: boolean;
  /** Why it is greyed. */
  disabledWhy?: string;
  /** A several-people field's words once someone is picked (the Figma's "Add Another", or "4 Selected"). */
  manyWords?: (n: number) => string;
  className?: string;
} & ({ mode: "one"; value: string | null; onChange: (id: string | null) => void } | { mode: "many"; value: string[]; onChange: (ids: string[]) => void });

export function PersonPicker(props: PickerProps) {
  const { label, people, search, lineOf = (p) => p.line, heldOf, look = "field", disabled } = props;
  const id = React.useId();
  const [open, setOpen] = React.useState(false);
  const [q, setQ] = React.useState("");
  const [active, setActive] = React.useState(0);
  const triggerRef = React.useRef<HTMLButtonElement>(null);
  const panelRef = React.useRef<HTMLDivElement>(null);
  const inputRef = React.useRef<HTMLInputElement>(null);

  const picked = props.mode === "one" ? (props.value ? [props.value] : []) : props.value;
  const t = q.trim().toLowerCase();
  const all = t ? people.filter((p) => p.name.toLowerCase().includes(t) || lineOf(p).toLowerCase().includes(t)) : people;
  const rows: (Person | null)[] = [...(props.mode === "one" && props.allowNone && !t ? [null] : []), ...all.slice(0, SHOWN_MAX)];

  const close = React.useCallback((restore: boolean) => {
    setOpen(false);
    setQ("");
    if (restore) triggerRef.current?.focus({ preventScroll: true });
  }, []);
  useAnchoredPanel({ open, triggerRef, panelRef, align: "start", onDismiss: close, remeasure: `${rows.length}|${t}` });
  React.useLayoutEffect(() => {
    if (!open) return;
    if (panelRef.current && triggerRef.current && look === "field") panelRef.current.style.width = `${Math.max(280, triggerRef.current.offsetWidth)}px`;
    inputRef.current?.focus({ preventScroll: true });
  }, [open, look]);
  React.useEffect(() => {
    if (open) document.getElementById(`${id}-opt-${active}`)?.scrollIntoView({ block: "nearest" });
  }, [open, active, id]);

  const choose = (p: Person | null) => {
    if (p && heldOf?.(p)) return;
    if (props.mode === "one") {
      props.onChange(p?.id ?? null);
      close(true);
    } else if (p) {
      props.onChange(props.value.includes(p.id) ? props.value.filter((x) => x !== p.id) : [...props.value, p.id]);
    }
  };
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => (rows.length ? (a + (e.key === "ArrowDown" ? 1 : -1) + rows.length) % rows.length : 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (rows[active] !== undefined) choose(rows[active]);
    } else if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      close(true);
    }
  };

  const one = props.mode === "one" && props.value ? people.find((p) => p.id === props.value) : null;
  const triggerWords =
    look === "chip"
      ? picked.length
        ? `${label} · ${picked.length}`
        : label
      : props.mode === "many"
        ? picked.length
          ? (props.manyWords ?? (() => "Add Another"))(picked.length)
          : "Unassigned"
        : (one?.name ?? "Unassigned");

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? `${id}-list` : undefined}
        aria-label={`${label}: ${look === "chip" ? (picked.length ? `${picked.length} picked` : "anyone") : triggerWords}`}
        aria-disabled={disabled || undefined}
        title={disabled ? props.disabledWhy : undefined}
        onClick={() => !disabled && (open ? close(false) : setOpen(true))}
        onKeyDown={(e) => {
          if (!disabled && !open && (e.key === "ArrowDown" || e.key === "Enter" || e.key === " ")) {
            e.preventDefault();
            setOpen(true);
          }
        }}
        className={cn(
          look === "chip"
            ? cn(TRIGGER, picked.length ? TRIGGER_ON : TRIGGER_IDLE)
            : "inline-flex min-h-[40px] w-full min-w-0 cursor-pointer items-center justify-between gap-4 rounded-lg px-2 py-1 text-left text-md leading-md text-text-primary outline-none hover:bg-bg-subtle focus-visible:ring-2 focus-visible:ring-border-focus",
          HELD,
          TAP,
          props.className,
        )}
      >
        <span className="flex min-w-0 items-center gap-4">
          {look === "field" && (one ? <PersonAvatar person={one} /> : <UnassignedMark words={false} />)}
          <span className={cn("truncate", look === "field" && !one && (picked.length ? props.mode === "many" && "font-medium text-text-brand" : "text-text-secondary"))}>{triggerWords}</span>
        </span>
        <Icon icon={ArrowDown01Icon} size={16} />
      </button>
      {open && typeof document !== "undefined"
        ? createPortal(
            <div ref={panelRef} className={cn(PANEL, "flex w-[320px] max-w-[calc(100vw-16px)] flex-col py-3")} onKeyDown={onKey}>
              <div className="px-4 pb-3">
                <TextInput
                  ref={inputRef}
                  size="md"
                  value={q}
                  onValueChange={(v) => {
                    setQ(v);
                    setActive(0);
                  }}
                  placeholder={search}
                  aria-label={search}
                  role="combobox"
                  aria-expanded
                  aria-controls={`${id}-list`}
                  aria-activedescendant={rows[active] !== undefined ? `${id}-opt-${active}` : undefined}
                  autoComplete="off"
                />
              </div>
              <ul id={`${id}-list`} role="listbox" aria-label={label} aria-multiselectable={props.mode === "many" || undefined} className="m-0 max-h-[280px] list-none overflow-y-auto p-0">
                {rows.map((p, i) => {
                  const held = p ? (heldOf?.(p) ?? null) : null;
                  const on = p ? picked.includes(p.id) : picked.length === 0;
                  return (
                    <li
                      key={p?.id ?? "none"}
                      id={`${id}-opt-${i}`}
                      role="option"
                      aria-selected={on}
                      aria-disabled={held ? true : undefined}
                      title={held ?? undefined}
                      onMouseDown={(e) => e.preventDefault()}
                      onMouseEnter={() => setActive(i)}
                      onClick={() => choose(p)}
                      className={cn(
                        "flex min-h-[44px] cursor-pointer items-center justify-between gap-4 px-6 py-2",
                        i === active && "bg-bg-subtle",
                        on && props.mode === "many" && "bg-bg-brand-subtle",
                        held && "cursor-not-allowed text-text-disabled",
                      )}
                    >
                      {p ? (
                        <span className="flex min-w-0 items-center gap-4">
                          <PersonAvatar person={p} />
                          <span className="flex min-w-0 flex-col">
                            <span className={cn("truncate text-md leading-md", held ? "text-text-disabled" : "text-text-primary")}>{p.name}</span>
                            <span className="truncate text-sm leading-sm text-text-secondary">{held ?? lineOf(p)}</span>
                          </span>
                        </span>
                      ) : (
                        <UnassignedMark />
                      )}
                      {props.mode === "many" && p && <Checkbox checked={on} decorative size="sm" />}
                    </li>
                  );
                })}
                {all.length === 0 && <li className="px-6 py-4 text-md leading-md text-text-secondary">No one is named “{q.trim()}”.</li>}
                {all.length > SHOWN_MAX && <li className="px-6 py-3 text-sm leading-sm text-text-tertiary">{all.length - SHOWN_MAX} more: type to narrow the list.</li>}
              </ul>
            </div>,
            document.body,
          )
        : null}
    </>
  );
}

/** The people picked, each a row with its avatar and an × to take them off (the Figma's list under "Add
 *  Another"). */
export function PickedPeople({ people, onRemove, what }: { people: Person[]; onRemove: (id: string) => void; what: string }) {
  if (!people.length) return null;
  return (
    <ul role="list" aria-label={what} className="m-0 flex list-none flex-col gap-1 p-0">
      {people.map((p) => (
        <li key={p.id} className="group flex min-h-[40px] items-center justify-between gap-4 rounded-lg px-2 hover:bg-bg-subtle">
          <PersonName person={p} />
          <button
            type="button"
            aria-label={`Remove ${p.name}`}
            onClick={() => onRemove(p.id)}
            className={cn(
              "inline-flex size-[28px] shrink-0 items-center justify-center rounded-full text-text-secondary outline-none hover:bg-bg-surface hover:text-text-primary focus-visible:ring-2 focus-visible:ring-border-focus md:opacity-0 md:group-hover:opacity-100 md:focus-visible:opacity-100",
              TAP,
            )}
          >
            ×
          </button>
        </li>
      ))}
    </ul>
  );
}

// ── Forms ────────────────────────────────────────────────────────────────────

/** A label on the left, its control on the right (the Figma's grouped box rows); one under the other in
 *  a narrow drawer. */
export function BoxRow({ label, htmlFor, sub, children }: { label: string; htmlFor?: string; sub?: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-1 items-start gap-3 [@container(min-width:440px)]:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
      <div className="flex min-h-[40px] flex-col justify-center">
        {htmlFor ? (
          <label htmlFor={htmlFor} className="text-md font-medium leading-md text-text-primary">
            {label}
          </label>
        ) : (
          <span className="text-md font-medium leading-md text-text-primary">{label}</span>
        )}
        {sub && <span className="text-sm leading-sm text-text-secondary">{sub}</span>}
      </div>
      <div className="min-w-0">{children}</div>
    </div>
  );
}

export const BOX = "flex flex-col gap-6 rounded-xl border border-solid border-border-subtle px-8 py-8";

/** A day picked with the browser's calendar (the panel's date field). */
export function DateField({ id, value, onChange, min, label }: { id: string; value: DayKey | null; onChange: (d: DayKey | null) => void; min?: DayKey; label: string }) {
  return (
    <TextInput
      id={id}
      size="md"
      type="date"
      value={value ?? ""}
      min={min}
      aria-label={label}
      onValueChange={(v) => onChange(/^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null)}
    />
  );
}

/** The Figma's "Due date" filter: one day from a calendar, Clear to show every day. */
export function DueDateFilter({ value, onChange }: { value: DayKey | null; onChange: (d: DayKey | null) => void }) {
  const [open, setOpen] = React.useState(false);
  const triggerRef = React.useRef<HTMLButtonElement>(null);
  const panelRef = React.useRef<HTMLDivElement>(null);
  const inputId = React.useId();
  const close = React.useCallback((restore: boolean) => {
    setOpen(false);
    if (restore) triggerRef.current?.focus({ preventScroll: true });
  }, []);
  useAnchoredPanel({ open, triggerRef, panelRef, align: "end", onDismiss: close });
  React.useLayoutEffect(() => {
    if (open) document.getElementById(inputId)?.focus({ preventScroll: true });
  }, [open, inputId]);
  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className={cn(TRIGGER, value ? TRIGGER_ON : TRIGGER_IDLE)}
      >
        <span className="truncate">{value ? `Due · ${dayWords(value)}` : "Due date"}</span>
        <Icon icon={Calendar03Icon} size={16} />
      </button>
      {open && typeof document !== "undefined"
        ? createPortal(
            <div
              ref={panelRef}
              role="dialog"
              aria-label="Due date"
              className={cn(PANEL, "flex w-[280px] flex-col gap-4 px-6 py-6")}
              onKeyDown={(e) => {
                if (e.key === "Escape") {
                  e.preventDefault();
                  e.stopPropagation();
                  close(true);
                }
              }}
            >
              <label htmlFor={inputId} className="text-md font-medium leading-md text-text-primary">
                Tasks due on
              </label>
              <DateField id={inputId} value={value} onChange={onChange} label="Tasks due on" />
              <div className="flex justify-end gap-4">
                <Button type="button" hierarchy="ghost" size="sm" disabled={!value} onClick={() => onChange(null)}>
                  Clear
                </Button>
                <Button type="button" hierarchy="secondary" size="sm" onClick={() => close(true)}>
                  Done
                </Button>
              </div>
            </div>,
            document.body,
          )
        : null}
    </>
  );
}

// ── Attachments ──────────────────────────────────────────────────────────────

const ACCEPT = ".jpg,.jpeg,.png,.csv,.docx,image/jpeg,image/png,text/csv,application/vnd.openxmlformats-officedocument.wordprocessingml.document";
const isPicture = (a: Attachment) => (a.kind === "jpg" || a.kind === "png") && !!a.data;
const sizeWords = (b: number) => (b >= 1_000_000 ? `${(b / 1_000_000).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1000))} KB`);
export const FILE_TYPES = "(File type: jpg, png, csv, docx)";
const ATTACH_MAX = 6;

/** "Attachment" + "(File type: jpg, png, csv, docx)" on the left, Browse on the right, the files under. */
export function AttachmentField({ id, files, onChange }: { id: string; files: Attachment[]; onChange: (next: Attachment[]) => void }) {
  const input = React.useRef<HTMLInputElement>(null);
  const [problem, setProblem] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(0);
  const full = files.length >= ATTACH_MAX;
  const add = async (list: FileList | null) => {
    if (!list?.length) return;
    setProblem(null);
    const picked = Array.from(list).slice(0, ATTACH_MAX - files.length);
    setBusy(picked.length);
    const next: Attachment[] = [];
    let refused: string | null = null;
    for (const f of picked) {
      const why = attachmentProblemOf(f.name, f.size);
      if (why) {
        refused = `${f.name}: ${why}`;
        continue;
      }
      const ext = (f.name.split(".").pop() ?? "").toLowerCase();
      const kind = (ext === "jpeg" ? "jpg" : ext) as Attachment["kind"];
      const data = kind === "jpg" || kind === "png" ? ((await shrink(f)) ?? null) : null;
      next.push({ name: f.name, size: f.size, kind, data });
    }
    setBusy(0);
    if (refused) setProblem(refused);
    if (next.length) onChange([...files, ...next]);
  };
  return (
    <div className="flex flex-col gap-4">
      <BoxRow label="Attachment" sub={FILE_TYPES}>
        <Button
          type="button"
          hierarchy="secondary"
          size="md"
          className={cn("w-full border-dashed", TAP, HELD)}
          aria-disabled={full || undefined}
          aria-describedby={`${id}-files-line`}
          iconLeading={<Icon icon={Upload04Icon} size={16} />}
          onClick={() => !full && input.current?.click()}
        >
          Browse
        </Button>
        <input ref={input} id={id} type="file" multiple accept={ACCEPT} className="sr-only" tabIndex={-1} aria-hidden onChange={(e) => void add(e.target.files).then(() => (e.target.value = ""))} />
      </BoxRow>
      <AttachmentTiles files={files} uploading={busy} onRemove={(i) => onChange(files.filter((_, k) => k !== i))} />
      <span id={`${id}-files-line`} role={problem ? "alert" : undefined} className={cn("text-sm leading-sm", problem ? "text-[color:var(--color-input-error-text)]" : "text-text-secondary")}>
        {problem ?? (full ? `Up to ${ATTACH_MAX} files. Remove one to add another.` : `${ATTACHMENT_KINDS.join(", ")} files up to 10 MB.`)}
      </span>
    </div>
  );
}

/** Files as 116 px tiles (a picture shows itself; a sample's file or a csv/docx shows its kind); a tile
 *  opens full size. `onRemove` adds the Figma's trash button to each. */
export function AttachmentTiles({ files, onRemove, uploading = 0 }: { files: Attachment[]; onRemove?: (i: number) => void; uploading?: number }) {
  const [open, setOpen] = React.useState<number | null>(null);
  if (!files.length && !uploading) return null;
  const shown = open === null ? null : files[open];
  return (
    <>
      <ul role="list" aria-label="Attachments" className="m-0 flex list-none flex-wrap gap-6 p-0">
        {files.map((f, i) => (
          <li key={`${f.name}:${i}`} className="relative">
            <button
              type="button"
              onClick={() => setOpen(i)}
              aria-label={`Open ${f.name}`}
              className="flex size-[116px] flex-col items-center justify-center gap-2 overflow-hidden rounded-lg border border-solid border-border bg-bg-subtle px-3 text-center outline-none focus-visible:ring-2 focus-visible:ring-border-focus"
            >
              {isPicture(f) ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={f.data as string} alt="" className="size-full object-cover" />
              ) : (
                <>
                  <span aria-hidden className="text-text-secondary">
                    <Icon icon={File02Icon} size={20} />
                  </span>
                  <span className="line-clamp-2 break-all text-xs leading-xs text-text-primary">{f.name}</span>
                  <span className="text-xs leading-xs text-text-tertiary">{f.data === null && (f.kind === "jpg" || f.kind === "png") ? "Sample file" : sizeWords(f.size)}</span>
                </>
              )}
            </button>
            {onRemove && (
              <button
                type="button"
                onClick={() => onRemove(i)}
                aria-label={`Remove ${f.name}`}
                className="absolute right-2 top-2 inline-flex size-[28px] items-center justify-center rounded-md border border-solid border-border bg-bg-surface text-text-secondary outline-none hover:text-text-primary focus-visible:ring-2 focus-visible:ring-border-focus"
              >
                <Icon icon={Delete02Icon} size={14} />
              </button>
            )}
          </li>
        ))}
        {Array.from({ length: uploading }, (_, i) => (
          <li key={`up-${i}`} aria-label="Uploading" className="flex size-[116px] items-center justify-center rounded-lg border border-solid border-border bg-bg-brand-subtle">
            <span aria-hidden className="size-[32px] animate-spin rounded-full border-2 border-solid border-border-brand border-t-transparent motion-reduce:animate-none" />
          </li>
        ))}
      </ul>
      {shown && (
        <ModalFrame open title={shown.name} onClose={() => setOpen(null)} size="lg" sheet>
          {isPicture(shown) ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={shown.data as string} alt={shown.name} className="max-h-[70vh] w-full rounded-lg object-contain" />
          ) : (
            <div className="flex aspect-[16/10] w-full flex-col items-center justify-center gap-4 rounded-lg border border-solid border-border bg-bg-subtle px-8 text-center">
              <span aria-hidden className="text-text-secondary">
                <Icon icon={File02Icon} size={32} />
              </span>
              <span className="text-lg font-semibold leading-lg text-text-primary">{shown.name}</span>
              <span className="text-md leading-md text-text-secondary">
                {shown.data === null && (shown.kind === "jpg" || shown.kind === "png")
                  ? "Sample file: the sample work keeps no picture."
                  : `${shown.kind.toUpperCase()} · ${sizeWords(shown.size)}. This prototype keeps the file's name and size only.`}
              </span>
            </div>
          )}
        </ModalFrame>
      )}
    </>
  );
}

// ── Leaving with changes ─────────────────────────────────────────────────────

/** The Figma's "Your changes won't be saved" (a drawer closed with something typed in it). */
export function LeaveDialog({ open, onStay, onDiscard, stayLabel = "Cancel" }: { open: boolean; onStay: () => void; onDiscard: () => void; stayLabel?: string }) {
  return (
    <ConfirmDialog open={open} title="Your changes won’t be saved" confirmLabel="Discard" cancelLabel={stayLabel} onConfirm={onDiscard} onCancel={onStay}>
      We won’t be able to save your data if you move away from this page.
    </ConfirmDialog>
  );
}

/** A drawer that asks before it closes with changes in it. */
export function useLeaveGuard(dirty: boolean, onClose: () => void) {
  const [asking, setAsking] = React.useState(false);
  const tryClose = React.useCallback(() => (dirty ? setAsking(true) : onClose()), [dirty, onClose]);
  const dialog = <LeaveDialog open={asking} onStay={() => setAsking(false)} onDiscard={onClose} />;
  return { tryClose, asking, dialog };
}

// ── Little bits ──────────────────────────────────────────────────────────────

/** A link styled as the panel's text links. */
export function TextLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="rounded-sm font-medium text-text-link outline-none hover:text-text-link-hover focus-visible:ring-2 focus-visible:ring-border-focus">
      {children}
    </Link>
  );
}

/** The Figma's "+ Add Task" row under a table (brand words, no fill: the page's one brand button stays
 *  the header's). Held with the reason when it can't act. */
export function AddRowButton({ children, onClick, held }: { children: React.ReactNode; onClick: () => void; held?: string | null }) {
  const why = React.useId();
  return (
    <span className="flex flex-col items-start gap-1">
      <button
        type="button"
        aria-disabled={held ? true : undefined}
        aria-describedby={held ? why : undefined}
        onClick={() => !held && onClick()}
        className={cn(
          "inline-flex min-h-[40px] items-center gap-3 rounded-lg px-4 text-md font-semibold leading-md text-text-brand outline-none transition-colors duration-fast hover:bg-bg-subtle focus-visible:ring-2 focus-visible:ring-border-focus motion-reduce:transition-none",
          HELD,
          TAP,
        )}
      >
        <Icon icon={Add01Icon} size={18} />
        {children}
      </button>
      {held && (
        <span id={why} className="px-4 text-sm leading-sm text-text-secondary">
          {held}
        </span>
      )}
    </span>
  );
}
