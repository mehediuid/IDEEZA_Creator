"use client";

// The Groups folder (Figma b25–b32): "Search group" and Create New +, then a grey card per group: the
// two-people mark, its name, ··· Edit · Delete, and "Total members: n" (the real count). The sample groups
// come from the records (every active manufacturer, every investor holding shares, the PCB technicians on
// Payroll …) and follow them until edited here.
// Create New Group / Edit Group (b27–b30): Group name, "Add Members" (Enter or a comma adds an address; a
// wrong one says "Invalid email. Please enter a valid one."), the members as grey rows with — to take one
// out; Cancel · Create Group / Update, held with why. Delete asks first and says it with Undo (b31, b32).

import * as React from "react";
import { Add01Icon, Delete02Icon, MinusSignIcon, MoreHorizontalIcon, PencilEdit02Icon, UserGroupIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Button, ConfirmDialog, IconButton, Menu, ModalFrame, SearchInput, StateCard, TextInput } from "@/components/ideeza";
import { Field } from "@/components/projects/details/contributors/parts";
import {
  EMPTY_GROUP_FORM,
  GROUP_NAME_MAX,
  addressProblemOf,
  filterGroups,
  groupHeldOf,
  membersWords,
  type Directory,
  type Group,
  type GroupForm,
} from "@/lib/admin/email";
import { cn } from "@/lib/utils";
import { HELD, TAP, TAP_SQUARE } from "./email-parts";

export function GroupsFolder({
  groups,
  dir,
  onSave,
  onDelete,
  createOpen,
  onCreateOpen,
}: {
  groups: readonly Group[];
  dir: Directory;
  /** `id` null: a new group. */
  onSave: (id: string | null, f: GroupForm) => void;
  onDelete: (g: Group) => void;
  /** The Create dialog asked for from outside (the composer's Create Group). */
  createOpen: boolean;
  onCreateOpen: (open: boolean) => void;
}) {
  const [q, setQ] = React.useState("");
  const [editing, setEditing] = React.useState<Group | null>(null);
  const [deleting, setDeleting] = React.useState<Group | null>(null);
  const shown = filterGroups(groups, q);
  return (
    <div className="flex flex-col gap-8">
      <div className="flex items-center gap-6">
        <SearchInput
          value={q}
          onValueChange={setQ}
          onClear={() => setQ("")}
          placeholder="Search group"
          aria-label="Search group: names and member addresses"
          containerClassName="min-w-0 flex-1"
        />
        <Button
          type="button"
          hierarchy="secondary"
          size="md"
          iconTrailing={<Icon icon={Add01Icon} size={16} />}
          className={cn("shrink-0 text-text-brand hover:text-text-brand", TAP)}
          onClick={() => onCreateOpen(true)}
        >
          Create New
        </Button>
      </div>
      {!groups.length ? (
        <div className="flex justify-center py-32">
          <StateCard tone="empty" icon={<Icon icon={UserGroupIcon} size={32} />} title="No groups yet" body="A group sends one mail to many people." />
        </div>
      ) : !shown.length ? (
        <div role="status" className="flex flex-col items-start gap-4 rounded-xl border border-solid border-border-subtle px-8 py-10">
          <p className="m-0 text-md leading-md text-text-primary">No group matches “{q.trim()}”.</p>
          <Button type="button" hierarchy="secondary" size="md" className={TAP} onClick={() => setQ("")}>
            Clear search
          </Button>
        </div>
      ) : (
        <ul className="m-0 grid list-none grid-cols-1 gap-6 p-0 md:grid-cols-2 xl:grid-cols-3">
          {shown.map((g) => (
            <li key={g.id} className="flex items-start gap-4 rounded-xl bg-bg-subtle p-8">
              <span aria-hidden className="inline-flex h-[20px] shrink-0 items-center text-text-secondary">
                <Icon icon={UserGroupIcon} size={16} />
              </span>
              <div className="flex min-w-0 flex-1 flex-col gap-2">
                <h3 className="m-0 truncate text-md font-semibold leading-md text-text-primary">{g.name}</h3>
                <p className="m-0 text-md leading-md text-text-secondary">{membersWords(g.members.length)}</p>
              </div>
              <Menu
                label={`${g.name} actions`}
                align="end"
                items={[
                  { id: "edit", label: "Edit", icon: <Icon icon={PencilEdit02Icon} size={16} />, onSelect: () => setEditing(g) },
                  { id: "delete", label: "Delete", icon: <Icon icon={Delete02Icon} size={16} />, danger: true, onSelect: () => setDeleting(g) },
                ]}
                trigger={(p) => (
                  <IconButton
                    {...p}
                    type="button"
                    hierarchy="ghost"
                    size="sm"
                    aria-label={`${g.name} actions`}
                    icon={<Icon icon={MoreHorizontalIcon} size={16} />}
                    className={cn("-my-2 text-text-secondary hover:text-text-primary", TAP_SQUARE)}
                  />
                )}
              />
            </li>
          ))}
        </ul>
      )}
      {(createOpen || editing) && (
        <GroupDialog
          group={editing}
          others={groups.filter((g) => g.id !== editing?.id)}
          dir={dir}
          onClose={() => {
            setEditing(null);
            onCreateOpen(false);
          }}
          onSave={(f) => {
            onSave(editing?.id ?? null, f);
            setEditing(null);
            onCreateOpen(false);
          }}
        />
      )}
      <ConfirmDialog
        open={!!deleting}
        title="Delete this group forever?"
        confirmLabel="Yes, Delete"
        tone="danger"
        icon={Delete02Icon}
        onConfirm={() => {
          if (deleting) onDelete(deleting);
          setDeleting(null);
        }}
        onCancel={() => setDeleting(null)}
      >
        Are you sure you want to delete this group forever?
      </ConfirmDialog>
    </div>
  );
}

function GroupDialog({
  group,
  others,
  dir,
  onClose,
  onSave,
}: {
  group: Group | null;
  others: readonly Group[];
  dir: Directory;
  onClose: () => void;
  onSave: (f: GroupForm) => void;
}) {
  const nameId = React.useId();
  const addId = React.useId();
  const heldId = React.useId();
  const [form, setForm] = React.useState<GroupForm>(group ? { name: group.name, members: [...group.members] } : EMPTY_GROUP_FORM);
  const [typed, setTyped] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [tried, setTried] = React.useState(false);
  const changed = !group || form.name !== group.name || form.members.join() !== group.members.join();
  const held = groupHeldOf(form, others) ?? (!changed ? "Change something first." : null);
  const add = () => {
    const parts = typed
      .split(/[,;\s]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    let list = form.members;
    for (const p of parts) {
      const problem = addressProblemOf(p, list);
      if (problem) {
        setError(problem);
        setTyped(p);
        setForm((f) => ({ ...f, members: list }));
        return;
      }
      list = [...list, p.toLowerCase()];
    }
    setForm((f) => ({ ...f, members: list }));
    setTyped("");
    setError(null);
  };
  return (
    <ModalFrame
      open
      onClose={onClose}
      title={group ? "Edit Group" : "Create New Group"}
      size="sm"
      sheet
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
              aria-disabled={held ? true : undefined}
              aria-describedby={held && tried ? heldId : undefined}
              className={cn(TAP, HELD)}
              onClick={() => {
                setTried(true);
                if (!held) onSave({ name: form.name.trim(), members: form.members });
              }}
            >
              {group ? "Update" : "Create Group"}
            </Button>
          </div>
          {held && tried && (
            <p id={heldId} className="m-0 text-sm leading-sm text-text-secondary">
              {held}
            </p>
          )}
        </div>
      }
    >
      <div className="flex flex-col gap-6">
        <Field label="Group name" htmlFor={nameId}>
          <TextInput id={nameId} value={form.name} maxLength={GROUP_NAME_MAX} onValueChange={(name) => setForm({ ...form, name })} placeholder="eg. Developer Wizard" />
        </Field>
        <div className="flex flex-col gap-4">
          <Field label="Add Members" htmlFor={addId} error={error} errorId={`${addId}-e`}>
            <TextInput
              id={addId}
              type="email"
              value={typed}
              onValueChange={(v) => {
                setTyped(v);
                if (error) setError(null);
              }}
              placeholder="Enter an email here..."
              invalid={!!error}
              aria-describedby={error ? `${addId}-e` : undefined}
              onKeyDown={(e) => {
                if ((e.key === "Enter" || e.key === ",") && typed.trim()) {
                  e.preventDefault();
                  add();
                }
              }}
              onBlur={() => typed.trim() && add()}
            />
          </Field>
          {form.members.length > 0 && (
            <ul aria-label={membersWords(form.members.length)} className="relative m-0 flex max-h-[280px] list-none flex-col gap-2 overflow-y-auto p-0">
              {form.members.map((e) => (
                <li key={e} className="flex shrink-0 items-center gap-2">
                  <span className="min-w-0 flex-1 truncate rounded-md bg-bg-subtle px-6 py-3 text-md leading-md text-text-primary" title={dir.get(e) ?? undefined}>
                    {e}
                  </span>
                  <IconButton
                    type="button"
                    hierarchy="secondary"
                    size="md"
                    aria-label={`Take ${dir.get(e) ?? e} out of the group`}
                    onClick={() => setForm((f) => ({ ...f, members: f.members.filter((x) => x !== e) }))}
                    icon={<Icon icon={MinusSignIcon} size={16} />}
                    className={TAP_SQUARE}
                  />
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </ModalFrame>
  );
}
