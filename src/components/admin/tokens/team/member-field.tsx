"use client";

// Add New Vesting's "Team User Name" (Figma Super Admin V2 › Team & Advisors 12858:35194): type a name or pick
// one — everyone working at IDEEZA today and the outside advisors (lib/admin/team-vesting.ts membersOf). A
// person who already has a vesting is greyed with "Already Vested" (the Figma's tag) and can't be picked.
// An ARIA combobox in the panel's parts: the DS TextInput, and the toolbar filters' floating panel (blog
// popover: portalled, `position: fixed`, measured off the field, flipped above when it doesn't fit), so the
// dialog's scrolling body never clips it. ↑ ↓ move, Enter picks, Escape closes; typing filters by name or
// role.

import * as React from "react";
import { createPortal } from "react-dom";
import { Badge, TextInput } from "@/components/ideeza";
import { PANEL, useAnchoredPanel } from "@/components/blog/list/popover";
import type { Member } from "@/lib/admin/team-vesting";
import { cn } from "@/lib/utils";

const SHOWN_MAX = 50;

export function MemberField({
  id,
  members,
  vested,
  value,
  onChange,
  error,
  disabled,
  hint,
}: {
  id: string;
  members: readonly Member[];
  /** Who already has a vesting (greyed). */
  vested: ReadonlySet<string>;
  value: string;
  onChange: (memberId: string) => void;
  error?: string;
  disabled?: boolean;
  hint?: string;
}) {
  const picked = members.find((m) => m.id === value) ?? null;
  const [query, setQuery] = React.useState(picked?.name ?? "");
  const [open, setOpen] = React.useState(false);
  const [active, setActive] = React.useState(0);
  const wrapRef = React.useRef<HTMLDivElement>(null);
  const panelRef = React.useRef<HTMLDivElement>(null);
  const listId = `${id}-list`;

  // Shown words follow a pick made elsewhere (an Edit opening, the form reset).
  const [seen, setSeen] = React.useState(value);
  if (seen !== value) {
    setSeen(value);
    setQuery(picked?.name ?? "");
  }

  const t = query.trim().toLowerCase();
  const typing = !!t && t !== picked?.name.toLowerCase();
  const matches = (typing ? members.filter((m) => m.name.toLowerCase().includes(t) || m.role.toLowerCase().includes(t)) : members).slice(0, SHOWN_MAX);
  const total = typing ? members.filter((m) => m.name.toLowerCase().includes(t) || m.role.toLowerCase().includes(t)).length : members.length;

  const close = () => setOpen(false);
  useAnchoredPanel({ open, triggerRef: wrapRef, panelRef, align: "start", onDismiss: close, remeasure: `${matches.length}|${t}` });
  React.useLayoutEffect(() => {
    if (open && panelRef.current && wrapRef.current) panelRef.current.style.width = `${wrapRef.current.offsetWidth}px`;
  }, [open, matches.length]);
  React.useEffect(() => {
    if (!open) return;
    document.getElementById(`${id}-opt-${active}`)?.scrollIntoView({ block: "nearest" });
  }, [open, active, id]);

  const pick = (m: Member) => {
    if (vested.has(m.id)) return;
    onChange(m.id);
    setQuery(m.name);
    setOpen(false);
  };
  const step = (dir: 1 | -1) => {
    if (!matches.length) return;
    let i = active;
    for (let n = 0; n < matches.length; n++) {
      i = (i + dir + matches.length) % matches.length;
      if (!vested.has(matches[i].id)) break;
    }
    setActive(i);
  };
  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!open) setOpen(true);
      else step(e.key === "ArrowDown" ? 1 : -1);
    } else if (e.key === "Enter" && open) {
      e.preventDefault();
      const m = matches[active];
      if (m) pick(m);
    } else if (e.key === "Escape" && open) {
      e.preventDefault();
      e.stopPropagation();
      setOpen(false);
    }
  };

  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="w-fit text-md leading-md text-[color:var(--color-input-label)]">
        Team User Name
      </label>
      <div ref={wrapRef}>
        <TextInput
          id={id}
          size="lg"
          value={query}
          disabled={disabled}
          placeholder="Write or Select Username"
          autoComplete="off"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={open}
          aria-controls={open ? listId : undefined}
          aria-activedescendant={open && matches[active] ? `${id}-opt-${active}` : undefined}
          invalid={!!error}
          aria-invalid={!!error || undefined}
          aria-describedby={error ? `${id}-err` : hint ? `${id}-hint` : undefined}
          onValueChange={(v) => {
            setQuery(v);
            setOpen(true);
            setActive(0);
            if (value && v.trim().toLowerCase() !== picked?.name.toLowerCase()) onChange("");
          }}
          onFocus={() => !disabled && setOpen(true)}
          onClick={() => !disabled && setOpen(true)}
          onKeyDown={onKeyDown}
        />
      </div>
      {error ? (
        <span id={`${id}-err`} role="alert" className="text-sm leading-sm text-[color:var(--color-input-error-text)]">
          {error}
        </span>
      ) : hint ? (
        <span id={`${id}-hint`} className="text-sm leading-sm text-[color:var(--color-input-helper)]">
          {hint}
        </span>
      ) : null}
      {open && typeof document !== "undefined"
        ? createPortal(
            <div ref={panelRef} className={cn(PANEL, "py-2")}>
              <ul id={listId} role="listbox" aria-label="Team members and advisors" className="m-0 list-none p-0">
                {matches.map((m, i) => {
                  const taken = vested.has(m.id);
                  return (
                    <li
                      key={m.id}
                      id={`${id}-opt-${i}`}
                      role="option"
                      aria-selected={m.id === value}
                      aria-disabled={taken || undefined}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => pick(m)}
                      onMouseEnter={() => !taken && setActive(i)}
                      className={cn(
                        "flex min-h-[40px] items-center justify-between gap-4 px-6 py-2",
                        taken ? "cursor-not-allowed text-text-disabled" : "cursor-pointer text-text-primary",
                        i === active && !taken && "bg-bg-subtle",
                      )}
                    >
                      <span className="flex min-w-0 flex-col">
                        <span className="truncate text-md leading-md">{m.name}</span>
                        <span className={cn("truncate text-sm leading-sm", taken ? "text-text-disabled" : "text-text-secondary")}>{m.role}</span>
                      </span>
                      {taken && <Badge tone="neutral">Already Vested</Badge>}
                    </li>
                  );
                })}
                {matches.length === 0 && (
                  <li className="px-6 py-4 text-md leading-md text-text-secondary">No one on the team or the advisors is named “{query.trim()}”.</li>
                )}
                {total > matches.length && (
                  <li className="px-6 py-3 text-sm leading-sm text-text-tertiary">{total - matches.length} more: type to narrow the list.</li>
                )}
              </ul>
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}
