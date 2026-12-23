// Super Admin › Members Manage › Teams, Projects and Tasks (Figma Super Admin V2 › Members Manage › Teams
// 1512:51179, Projects 1570:32671, Tasks 12988:41604). The samples are lib/admin/staff-work.ts's; what the
// admin makes or changes is lib/admin/staff-edits.ts's record (Prototype only). These check the rules the
// pages hold to and that every Figma word, column and menu row is on the pages, drawn with the panel's parts.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const E = await import("../../.tmp-test/lib/admin/staff-edits.js");
const src = (p) => readFileSync(new URL(`../../src/${p}`, import.meta.url), "utf8");
const M = "components/admin/members/";
const FILES = {
  teams: src(`${M}teams/teams-page.tsx`),
  teamForm: src(`${M}teams/team-form.tsx`),
  teamActions: src(`${M}teams/team-actions.tsx`),
  team: src(`${M}teams/team-page.tsx`),
  projects: src(`${M}projects/projects-page.tsx`),
  projectForm: src(`${M}projects/project-form.tsx`),
  projectActions: src(`${M}projects/project-actions.tsx`),
  project: src(`${M}projects/project-page.tsx`),
  tasks: src(`${M}tasks/tasks-page.tsx`),
  taskForm: src(`${M}tasks/task-form.tsx`),
  taskDetails: src(`${M}tasks/task-details.tsx`),
  parts: src(`${M}tasks/work-parts.tsx`),
  view: src(`${M}tasks/work-view.ts`),
};
const ALL = Object.values(FILES).join("\n");
const has = (file, words) => {
  for (const w of words) assert.ok(FILES[file].includes(w), `${file}: ${w}`);
};

test("WORK-1 a team needs a name nobody has, a manager and an employee", () => {
  const taken = new Set(["hardware"]);
  assert.equal(E.teamProblemOf("  ", "m1", ["m2"], taken), "Write the team's name.");
  assert.equal(E.teamProblemOf("Hardware", "m1", ["m2"], taken), "A team has this name already.");
  assert.equal(E.teamProblemOf("Hardware", "m1", ["m2"], taken, "Hardware"), null, "its own name, while editing");
  assert.equal(E.teamProblemOf("Firmware", null, [], taken), "Add the team's manager.");
  assert.equal(E.teamProblemOf("Firmware", "m1", [], taken), "Add at least one employee.");
  assert.equal(E.teamProblemOf("Firmware", "m1", ["m2"], taken), null);
});

test("WORK-2 a project needs a name, category, status and dates in order; a task a name", () => {
  const ok = { name: "Lamp", category: "PCB", status: "open", start: "2026-12-01", due: "2026-12-20" };
  assert.equal(E.projectProblemOf(ok), null);
  assert.equal(E.projectProblemOf({ ...ok, name: " " }), "Write the project's name.");
  assert.equal(E.projectProblemOf({ ...ok, category: "" }), "Choose a category.");
  assert.equal(E.projectProblemOf({ ...ok, due: "" }), "Choose the start and due dates.");
  assert.equal(E.projectProblemOf({ ...ok, due: "2026-11-30" }), "The due date can't be before the start date.");
  assert.equal(E.taskProblemOf({ name: "" }), "Write the task's name.");
  assert.equal(E.taskProblemOf({ name: "Route the board" }), null);
});

test("WORK-3 new ids count up; archive, likes and comments come and go; the record reads back", () => {
  let s = E.EMPTY_WORK;
  assert.equal(E.nextId(s, "TEAM"), "TEAM-A001");
  s = E.withTeam(s, { id: "TEAM-A001", name: "Firmware", manager: "m1", members: ["m2"], project: null, createdOn: "2026-12-21" }, true);
  assert.equal(E.nextId(s, "PRJ"), "PRJ-A002");
  s = E.withArchived(s, "p1", true);
  s = E.withArchived(s, "p1", true);
  assert.deepEqual(s.projects.archived, ["p1"]);
  assert.deepEqual(E.withArchived(s, "p1", false).projects.archived, []);
  s = E.withLiked(s, "s:IDZSP-1:0", true);
  s = E.withLiked(s, "s:IDZSP-1:0", true);
  assert.deepEqual(s.liked, ["s:IDZSP-1:0"]);
  assert.deepEqual(E.withLiked(s, "s:IDZSP-1:0", false).liked, []);
  s = E.withComment(s, { id: "c-1", task: "IDZSP-1", by: "super-admin", words: "Looks good", at: 1, replyTo: null, likes: 0 });
  const back = E.workStoreOf(JSON.parse(JSON.stringify(s)));
  assert.deepEqual(back.liked, ["s:IDZSP-1:0"]);
  assert.equal(back.comments.length, 1);
  assert.equal(back.teams.added[0].name, "Firmware");
  assert.equal(E.workStoreOf({ v: 1 }).liked?.length ?? 0, 0, "an older record has no likes");
});

test("WORK-4 Teams: the Figma's words, columns, menu and drawers", () => {
  has("teams", ["Teams", "Create New Team", "Search by team name", '"Team Name"', '"Manager"', '"Employee"', '"Project"', '"Created On"', '"View Details"', '"Edit"', '"Delete"', "No teams found"]);
  has("teamForm", ["Create New Team", "Edit Team", "Write Team Name", "Assign project", "Project Name", "Add Manager", "Search manager", "Add Employee", '"Save"', '"Create"']);
  has("teamActions", ["Delete Team?", "Yes, Delete", "toast("]);
  has("team", ["Team details", "Team Details", "Edit Team", "Delete Team", "Created on : ", "Team Members", "Assigned Projects", "Search by member name", "Search by project name", "Team Manager", "Remove from team", "View Details"]);
});

test("WORK-5 Projects: the list, the drawer with its tasks, the details", () => {
  has("projects", ["Create Project", "Search by project name or ID", 'name="Priority"', 'name="Status"', '"Project Name"', '"Category"', '"Time Worked"', '"Start Date"', '"Deadline"', '"Status"', '"View Details"', '"Edit Project"', '"Archive"', '"Unarchive"', "No projects found", "Create New Project"]);
  has("projectForm", ["Create Project", "Edit Project", "Write Project name...", "Select Category", "Write your project description here...", "Choose status", "Start Date", "Due Date", "Add People", "Search member...", "Add Task", '"Task Name"', '"Assignee"', '"Priority"', "Add people first"]);
  has("projectActions", ["Archive this project?"]);
  has("project", ["Project Details", "Edit Project", "Progress Report", '"Daily"', '"Weekly"', '"Monthly"', "Active time", "Neutral & idle time", "Add Task"]);
  has("parts", ["Your changes won’t be saved", "We won’t be able to save your data if you move away from this page.", '"Discard"', "(File type: jpg, png, csv, docx)", "Browse"]);
});

test("WORK-6 Tasks: the list, quick create, the drawers and Task Details", () => {
  has("tasks", ["Add Task", "Search by task ID or name", 'name="Status"', "Select Assignee", 'name="Priority"', "Write task name...", "Project Name", "Cancel", "No tasks found", "Add New Task", '"View Details"', '"Edit Task"']);
  has("tasks", ['"Task ID"', '"Task Name"', '"Project"', '"Time Worked"', '"Assignee"', '"Priority"', '"Status"', '"Due date"']);
  has("taskForm", ['"Edit Task"', '"Create"', '"Update"', "Write task name...", "Enter category", "Write your task description here...", "Search Member", "Selected", "Due Date", "AttachmentField"]);
  has("taskDetails", ["Task Details", "Task ID", "Category", "Creation Date", "Start Date", "Total Time Worked", "Assign to me", "Time tracking", "Active time", "Activity", '"All"', '"Comments"', '"Work log"', '"History"', "Newest first", "Like", "Reply", "View All", "Write comment", "View more"]);
});

test("WORK-7 drawn with the panel's parts; DS values only", () => {
  for (const part of ["DataTable", "Pager", "Drawer", "ConfirmDialog", "PageHeader", "PillTabs", "SearchInput", "FilterMenu", "SelectMenu", "StateCard", "Skeleton", "usePostToast", "Breadcrumb", "BarChart", "Badge"])
    assert.ok(ALL.includes(part), part);
  assert.ok(!/<table[\s>]/.test(ALL), "no hand-drawn table");
  assert.ok(!/#[0-9a-fA-F]{3,8}\b/.test(ALL.replace(/#(editions|m)-/g, "")), "no hex colours");
  assert.ok(!/font-normal/.test(ALL), "font-regular, not font-normal");
  assert.ok(!/\b(sm|lg|2xl):[a-z]/.test(ALL.replace(/\[@container[^\]]*\]/g, "")), "md / xl breakpoints only");
  assert.ok(!/rgba?\(|hsl\(/.test(ALL), "no colours of our own");
});

test("WORK-8 the ~40,000 sample tasks are filtered once and shown 13 at a time", () => {
  assert.ok(/useMemo\(\(\) => \(view \? filterTasks\(view\.tasks, f\)/.test(FILES.tasks));
  assert.ok(/PER_PAGE = 13/.test(FILES.tasks) && /usePagedBy\(listed, PER_PAGE/.test(FILES.tasks));
  assert.ok(/PER_PAGE = 13/.test(FILES.projects));
});
