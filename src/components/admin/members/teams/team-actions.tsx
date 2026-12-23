"use client";

// What the Teams pages do to a team (Figma Super Admin V2 › Members Manage › Teams): make or save one (the
// drawer), delete it (the Figma's "Delete Team?" — from the list's ⋮ too), take someone off it. Each change
// says itself in a toast with Undo, which puts the admin's record back as it was.

import * as React from "react";
import { ConfirmDialog } from "@/components/ideeza";
import { usePostToast } from "@/components/innovations/toast";
import { withTeam, withoutTeam, type TeamRecord, type WorkStore } from "@/lib/admin/staff-edits";
import { STORAGE_FULL } from "../tasks/work-parts";
import { before, type TeamView, type WorkView } from "../tasks/work-view";
import { TeamFormDrawer } from "./team-form";

type Api = { view: WorkView | null; store: WorkStore | null; update: (f: (s: WorkStore) => WorkStore) => boolean; restore: (s: WorkStore) => boolean };

export function useTeamActions(api: Api, opts: { onDeleted?: (t: TeamView) => void } = {}) {
  const toast = usePostToast();
  const [form, setForm] = React.useState<{ editing: TeamView | null } | null>(null);
  const [deleting, setDeleting] = React.useState<TeamView | null>(null);

  const undoTo = (was: WorkStore) => () => {
    if (!api.restore(was)) toast(STORAGE_FULL);
  };

  const remove = (t: TeamView) => {
    const was = before(api.store);
    setDeleting(null);
    if (!api.update((s) => withoutTeam(s, t.id))) return toast(STORAGE_FULL);
    toast(`${t.name} is deleted. Its people stay at IDEEZA without a team.`, undoTo(was));
    opts.onDeleted?.(t);
  };

  const removeMember = (t: TeamView, person: string) => {
    if (!api.view) return;
    const was = before(api.store);
    const rec: TeamRecord = { ...api.view.recordOf(t), members: t.members.filter((m) => m !== person) };
    if (!api.update((s) => withTeam(s, rec, false))) return toast(STORAGE_FULL);
    toast(`${api.view.personOf(person).name} is off ${t.name}.`, undoTo(was));
  };

  const dialogs = (
    <>
      {form && api.view && (
        <TeamFormDrawer
          view={api.view}
          store={api.store}
          editing={form.editing}
          onClose={() => setForm(null)}
          onSave={(next, rec, isNew) => {
            const was = before(api.store);
            if (!api.restore(next)) return false;
            setForm(null);
            toast(isNew ? `${rec.name} is created.` : `Changes to ${rec.name} are saved.`, undoTo(was));
            return true;
          }}
        />
      )}
      <ConfirmDialog
        open={!!deleting}
        title="Delete Team?"
        confirmLabel="Yes, Delete"
        onConfirm={() => deleting && remove(deleting)}
        onCancel={() => setDeleting(null)}
      >
        {deleting ? `Are you sure you want to delete ${deleting.name}? Its people stay at IDEEZA without a team, and its projects stay in Projects.` : ""}
      </ConfirmDialog>
    </>
  );

  return {
    create: () => setForm({ editing: null }),
    edit: (t: TeamView) => setForm({ editing: t }),
    askDelete: (t: TeamView) => setDeleting(t),
    removeMember,
    dialogs,
    covered: !!form || !!deleting,
  };
}
