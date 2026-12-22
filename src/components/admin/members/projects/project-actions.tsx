"use client";

// What the Projects pages do to a project (Figma Super Admin V2 › Members Manage › Projects): make or save
// one (the drawer, project-form.tsx), archive it (asks first: its tasks stay, it leaves the Assign project
// and task Project lists) and unarchive it. Each change says itself in a toast with Undo.

import * as React from "react";
import { Archive02Icon } from "@hugeicons/core-free-icons";
import { ConfirmDialog } from "@/components/ideeza";
import { usePostToast } from "@/components/innovations/toast";
import { withArchived, type WorkStore } from "@/lib/admin/staff-edits";
import { STORAGE_FULL, countWords } from "../tasks/work-parts";
import { before, type ProjectView, type WorkView } from "../tasks/work-view";
import { ProjectFormDrawer } from "./project-form";

type Api = { view: WorkView | null; store: WorkStore | null; update: (f: (s: WorkStore) => WorkStore) => boolean; restore: (s: WorkStore) => boolean };

export function useProjectActions(api: Api) {
  const toast = usePostToast();
  const [form, setForm] = React.useState<{ editing: ProjectView | null } | null>(null);
  const [archiving, setArchiving] = React.useState<ProjectView | null>(null);
  const undoTo = (was: WorkStore) => () => {
    if (!api.restore(was)) toast(STORAGE_FULL);
  };

  const setArchived = (p: ProjectView, on: boolean) => {
    const was = before(api.store);
    setArchiving(null);
    if (!api.update((s) => withArchived(s, p.id, on))) return toast(STORAGE_FULL);
    toast(on ? `${p.name} is archived.` : `${p.name} is back from the archive.`, undoTo(was));
  };

  const dialogs = (
    <>
      {form && api.view && (
        <ProjectFormDrawer
          view={api.view}
          store={api.store}
          editing={form.editing}
          onClose={() => setForm(null)}
          onSave={(next, name, isNew, tasks) => {
            const was = before(api.store);
            if (!api.restore(next)) return false;
            setForm(null);
            toast(isNew ? `${name} is created${tasks ? ` with ${countWords(tasks, "task")}` : ""}.` : `Changes to ${name} are saved${tasks ? `, and ${countWords(tasks, "task")} added` : ""}.`, undoTo(was));
            return true;
          }}
        />
      )}
      <ConfirmDialog
        open={!!archiving}
        tone="primary"
        icon={Archive02Icon}
        title="Archive this project?"
        confirmLabel="Archive"
        onConfirm={() => archiving && setArchived(archiving, true)}
        onCancel={() => setArchiving(null)}
      >
        {archiving ? `${archiving.name} keeps its tasks and tracked time, and leaves the lists you assign projects from. You can unarchive it any time.` : ""}
      </ConfirmDialog>
    </>
  );

  return {
    create: () => setForm({ editing: null }),
    edit: (p: ProjectView) => setForm({ editing: p }),
    archive: (p: ProjectView) => (p.archived ? setArchived(p, false) : setArchiving(p)),
    dialogs,
  };
}
