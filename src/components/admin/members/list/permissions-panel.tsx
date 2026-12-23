"use client";

// Add New Member / Edit Member Details › Permissions (Figma part C frames 01–07, part B frame 30), by role:
// - Super Technician, Technician: "Default Permission" (the role's own, always on: ticked and locked) with
//   Customize, which opens "Additional permission": the groups the role may add (a parent such as Member
//   Manage ticks or unticks all of its pages, and reads "some" while only part is ticked). Its foot is
//   Cancel · Save; Save keeps the ticks and goes back to the defaults, which then list what was added.
// - Employee: the defaults only (no Customize, as drawn).
// - Admin: "Permission" as an accordion ("works like FAQ"), one group per side-menu group, the first open;
//   a parent (Finance, Income Sources, Payroll, Tokens, Member Manage) ticks its pages.
// Each tick is a button with role="checkbox" holding the DS Checkbox (the label is the button's name).
// Departures, as decisions: the defaults stay locked in Customize (they are always on; the Figma drew them
// as editable there); "Additional permission" (it read "Addition permission"); Admin's groups are
// made from the side menu (nav.ts), so a page added there can be ticked here.

import * as React from "react";
import { ArrowDown01Icon, ArrowUp01Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Button, Checkbox } from "@/components/ideeza";
import { DEFAULT_PERMISSIONS, adminPermissionsOf, permissionKey, type PermissionGroup } from "@/lib/admin/staff-members";
import { itemState, keysOfItem, permissionGroupsOf, toggledItem, toggledKey } from "@/lib/admin/members-list";
import type { RoleType } from "@/lib/admin/staff";
import { cn } from "@/lib/utils";
import { ADMIN_NAV } from "../../nav";
import { TAP } from "./list-parts";

/** An Admin's groups: the side menu's. */
export const ADMIN_GROUPS = adminPermissionsOf(ADMIN_NAV.flat());

const H3 = "m-0 text-lg font-semibold leading-lg text-text-primary";
const GROUP = "m-0 text-md font-medium leading-md text-text-secondary";

function Tick({ label, state, onToggle, locked }: { label: string; state: "on" | "mixed" | "off"; onToggle?: () => void; locked?: boolean }) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={state === "mixed" ? "mixed" : state === "on"}
      aria-disabled={locked || undefined}
      onClick={locked ? undefined : onToggle}
      className={cn(
        "flex w-full items-center gap-6 rounded-md px-2 py-2 text-left text-md font-regular leading-md text-text-primary outline-none focus-visible:ring-2 focus-visible:ring-border-focus",
        locked ? "cursor-default" : "cursor-pointer hover:bg-bg-subtle",
        TAP,
      )}
    >
      <Checkbox checked={state === "on"} indeterminate={state === "mixed"} decorative disabled={locked} />
      <span className="min-w-0 flex-1">{label}</span>
    </button>
  );
}

function Items({ group, picked, onPicked }: { group: PermissionGroup; picked: readonly string[]; onPicked: (p: string[]) => void }) {
  const set = new Set(picked);
  return (
    <ul className="m-0 flex list-none flex-col gap-1 p-0">
      {group.items.map((item) => (
        <li key={item.name} className="flex flex-col gap-1">
          <Tick label={item.name} state={itemState(set, group.label, item)} onToggle={() => onPicked(toggledItem(picked, group.label, item))} />
          {item.children && (
            <ul className="m-0 flex list-none flex-col gap-1 p-0 pl-16">
              {item.children.map((c) => {
                const key = permissionKey(group.label, c, item.name);
                return (
                  <li key={c}>
                    <Tick label={c} state={set.has(key) ? "on" : "off"} onToggle={() => onPicked(toggledKey(picked, key))} />
                  </li>
                );
              })}
            </ul>
          )}
        </li>
      ))}
    </ul>
  );
}

/** A picked key's words ("Member Manage › Analytics"), without the group's label. */
const keyWords = (key: string) => key.split(" › ").slice(1).join(" › ");

export function PermissionsPanel({
  role,
  picked,
  draft,
  onDraft,
  customizing,
  onCustomize,
  onPicked,
}: {
  role: RoleType | null;
  /** What is kept (the additions, or an Admin's pages). */
  picked: readonly string[];
  /** What Customize is editing (a copy of `picked`). */
  draft: readonly string[];
  onDraft: (p: string[]) => void;
  customizing: boolean;
  onCustomize: () => void;
  /** An Admin's ticks are kept as they are made (no Customize step). */
  onPicked: (p: string[]) => void;
}) {
  const [open, setOpen] = React.useState<string | null>(null);
  if (!role) return <p className="m-0 text-md leading-md text-text-secondary">Choose a role type on Basic Info first: the permissions follow it.</p>;

  if (role === "admin") {
    const groups = permissionGroupsOf("admin", ADMIN_GROUPS);
    const shownOpen = open ?? groups[0]?.label ?? null;
    const set = new Set(picked);
    return (
      <div className="flex flex-col gap-6">
        <h3 className={H3}>Permission</h3>
        <div className="flex flex-col gap-3">
          {groups.map((g) => {
            const on = shownOpen === g.label;
            const count = g.items.flatMap((i) => keysOfItem(g.label, i)).filter((k) => set.has(k)).length;
            const panelId = `perm-${g.label.replace(/\W+/g, "-")}`;
            return (
              <section key={g.label} className="overflow-hidden rounded-lg border border-solid border-border-subtle">
                <h4 className="m-0">
                  <button
                    type="button"
                    aria-expanded={on}
                    aria-controls={panelId}
                    onClick={() => setOpen(on ? "" : g.label)}
                    className={cn(
                      "flex w-full cursor-pointer items-center justify-between gap-6 bg-bg-subtle px-6 py-4 text-left text-md font-medium leading-md text-text-primary outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-border-focus",
                      TAP,
                    )}
                  >
                    <span>{g.label}</span>
                    <span className="inline-flex items-center gap-4 text-sm leading-sm text-text-secondary">
                      {count > 0 && `${count} on`}
                      <Icon icon={on ? ArrowUp01Icon : ArrowDown01Icon} size={16} />
                    </span>
                  </button>
                </h4>
                {on && (
                  <div id={panelId} className="px-4 py-4">
                    <Items group={g} picked={picked} onPicked={onPicked} />
                  </div>
                )}
              </section>
            );
          })}
        </div>
      </div>
    );
  }

  const defaults = DEFAULT_PERMISSIONS[role];
  const groups = permissionGroupsOf(role, ADMIN_GROUPS);
  const canCustomize = groups.length > 0;
  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h3 className={H3}>Default Permission</h3>
        {canCustomize && !customizing && (
          <Button type="button" hierarchy="secondary" size="md" className={TAP} onClick={onCustomize}>
            Customize
          </Button>
        )}
      </div>
      <div className="flex flex-col gap-3">
        <p className={GROUP}>Permission</p>
        <ul className="m-0 flex list-none flex-col gap-1 p-0">
          {defaults.map((d) => (
            <li key={d}>
              <Tick label={d} state="on" locked />
            </li>
          ))}
        </ul>
        <p className="m-0 text-sm leading-sm text-text-secondary">
          Every {role === "employee" ? "Employee" : role === "technician" ? "Technician" : "Super Technician"} has these.
        </p>
      </div>
      {customizing ? (
        <>
          <hr className="m-0 border-0 border-t border-solid border-border-subtle" />
          <div className="flex flex-col gap-6">
            <h3 className={H3}>Additional permission</h3>
            {groups.map((g) => (
              <div key={g.label} className="flex flex-col gap-3">
                <p className={GROUP}>{g.label}</p>
                <Items group={g} picked={draft} onPicked={onDraft} />
              </div>
            ))}
          </div>
        </>
      ) : (
        picked.length > 0 && (
          <>
            <hr className="m-0 border-0 border-t border-solid border-border-subtle" />
            <div className="flex flex-col gap-3">
              <h3 className={H3}>Additional permission</h3>
              <ul className="m-0 flex list-none flex-col gap-1 p-0">
                {picked.map((k) => (
                  <li key={k}>
                    <Tick label={keyWords(k)} state="on" locked />
                  </li>
                ))}
              </ul>
            </div>
          </>
        )
      )}
    </div>
  );
}
