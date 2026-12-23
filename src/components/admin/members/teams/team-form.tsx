"use client";

// Create New Team / Edit Team (Figma Super Admin V2 › Members Manage › Teams 1504:25871 … 1504:31531 and
// 6723:10832), the DS Drawer docked at the right with the Figma's one full-width button at its foot:
// - Team Name ("Write Team Name");
// - a grouped box: Assign project (one project: the team's own and the projects made here; "Project Name"),
//   Add Manager ("Unassigned", a searchable list of the Super Technicians and Admins working today:
//   "Search manager"), and — once a manager is picked, as drawn — Add Employee (several, ticked from a
//   searchable list of everyone else working today: "Search employee"; then "Add Another" and the people
//   picked, each with its × on hover);
// - Create (Edit Team: Save) held with the reason until the team can be made (lib/admin/staff-edits.ts
//   teamProblemOf: a name no other team has, a manager, at least one employee).
// Closing with something typed asks first (the panel's "Your changes won't be saved").
// Departures: the employee search says "Search employee" (the Figma copied the manager's words); Edit Team
// opens filled and its button says Save (the Figma left the name empty and the button "Create").

import * as React from "react";
import { Banner, Button, Drawer, SelectMenu, TextInput, type SelectOption } from "@/components/ideeza";
import { Field } from "@/components/projects/details/contributors/parts";
import { nextId, teamProblemOf, withTeam, type TeamRecord } from "@/lib/admin/staff-edits";
import { cn } from "@/lib/utils";
import { BOX, BoxRow, HELD, PersonPicker, PickedPeople, TAP, useLeaveGuard } from "../tasks/work-parts";
import { before, type TeamView, type WorkView } from "../tasks/work-view";
import type { WorkStore } from "@/lib/admin/staff-edits";

export function TeamFormDrawer({
  view,
  store,
  editing,
  onSave,
  onClose,
}: {
  view: WorkView;
  store: WorkStore | null;
  /** The team being edited, or null for a new one. */
  editing: TeamView | null;
  /** Writes the record; false when the browser refused. */
  onSave: (next: WorkStore, rec: TeamRecord, isNew: boolean) => boolean;
  onClose: () => void;
}) {
  const id = React.useId();
  const start = editing ? view.recordOf(editing) : null;
  const [name, setName] = React.useState(start?.name ?? "");
  const [project, setProject] = React.useState<string | null>(start?.project ?? editing?.projects[0] ?? null);
  const [manager, setManager] = React.useState<string | null>(start?.manager ?? null);
  const [members, setMembers] = React.useState<string[]>(start?.members ?? []);
  const [failed, setFailed] = React.useState(false);

  const taken = React.useMemo(() => new Set(view.teams.filter((t) => t.id !== editing?.id).map((t) => t.name.trim().toLowerCase())), [view.teams, editing]);
  const problem = teamProblemOf(name, manager, members, taken, editing?.name);
  const dirty = editing
    ? name !== start?.name || project !== (start?.project ?? editing.projects[0] ?? null) || manager !== start?.manager || members.join() !== start?.members.join()
    : !!(name.trim() || project || manager || members.length);
  const leave = useLeaveGuard(dirty, onClose);

  const managers = React.useMemo(() => view.people.filter((p) => p.roleType === "super-technician" || p.roleType === "admin"), [view.people]);
  const employees = React.useMemo(() => view.people.filter((p) => p.id !== manager), [view.people, manager]);
  const teamName = (pid: string) => {
    const t = view.teamOfPerson.get(pid);
    return t && t !== editing?.id ? view.teamById.get(t)?.name : null;
  };
  const lineOf = (p: { id: string; line: string }) => {
    const t = teamName(p.id);
    return t ? `${p.line} · ${t}` : p.line;
  };

  // Assign project: the team's own projects, and the projects made here.
  const projectOptions: SelectOption[] = React.useMemo(() => {
    const own = editing ? editing.projects : [];
    const made = view.projects.filter((p) => !p.sample && !own.includes(p.id)).map((p) => p.id);
    return [...own, ...made]
      .map((pid) => view.projectById.get(pid))
      .filter((p): p is NonNullable<typeof p> => !!p)
      .map((p) => ({ value: p.id, label: p.name, sub: p.id }));
  }, [editing, view.projects, view.projectById]);

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    if (problem) {
      document.getElementById(`${id}-name`)?.focus();
      return;
    }
    const s = before(store);
    const rec: TeamRecord = {
      id: editing?.id ?? nextId(s, "TEAM"),
      name: name.trim(),
      project,
      manager,
      members: members.filter((m) => m !== manager),
      createdOn: editing?.createdOn ?? view.today,
    };
    if (!onSave(withTeam(s, rec, !editing), rec, !editing)) setFailed(true);
  };

  return (
    <>
      <Drawer
        open
        onClose={leave.tryClose}
        covered={leave.asking}
        title={editing ? "Edit Team" : "Create New Team"}
        footer={
          <div className="flex flex-col gap-3">
            <Button
              type="submit"
              form={`${id}-form`}
              hierarchy="primary"
              size="lg"
              className={cn("w-full", TAP, HELD)}
              aria-disabled={!!problem || undefined}
              aria-describedby={problem ? `${id}-why` : undefined}
            >
              {editing ? "Save" : "Create"}
            </Button>
            {problem && (
              <span id={`${id}-why`} className="text-center text-sm leading-sm text-text-secondary">
                {problem}
              </span>
            )}
          </div>
        }
      >
        <form id={`${id}-form`} onSubmit={save} noValidate className="relative flex flex-col gap-10 [container-type:inline-size]">
          {failed && <Banner tone="error">This browser&rsquo;s storage is full, so the team wasn&rsquo;t saved.</Banner>}
          <Field label="Team Name" htmlFor={`${id}-name`}>
            <TextInput id={`${id}-name`} size="xl" value={name} onValueChange={setName} placeholder="Write Team Name" maxLength={60} autoComplete="off" />
          </Field>
          <div className={BOX}>
            <BoxRow label="Assign project" htmlFor={`${id}-project`}>
              <SelectMenu
                id={`${id}-project`}
                ariaLabel="Assign project"
                placeholder="Project Name"
                value={project}
                onChange={setProject}
                options={projectOptions}
                disabled={projectOptions.length === 0}
                hint={projectOptions.length === 0 ? "No project to assign yet: make one in Projects." : undefined}
              />
            </BoxRow>
            <BoxRow label="Add Manager">
              <PersonPicker
                label="Add Manager"
                mode="one"
                allowNone
                people={managers}
                search="Search manager"
                lineOf={lineOf}
                value={manager}
                onChange={(m) => {
                  setManager(m);
                  if (m) setMembers((x) => x.filter((p) => p !== m));
                }}
              />
            </BoxRow>
            {manager && (
              <BoxRow label="Add Employee">
                <div className="flex flex-col gap-2">
                  <PersonPicker label="Add Employee" mode="many" people={employees} search="Search employee" lineOf={lineOf} value={members} onChange={setMembers} />
                  <PickedPeople what="Employees added" people={members.map(view.personOf)} onRemove={(pid) => setMembers((x) => x.filter((p) => p !== pid))} />
                </div>
              </BoxRow>
            )}
          </div>
        </form>
      </Drawer>
      {leave.dialog}
    </>
  );
}
