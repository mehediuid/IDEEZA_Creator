"use client";

// Add New Member and Edit Member Details (Figma Super Admin V2 › Members, part B frames 20–42, part C
// frames 01–27), one dialog with the Figma's three tabs, Basic Info · Salary Details · Permissions:
// - Add: Basic Info (every field of the four role variants: Department one of the role's for an Admin or
//   Employee, several as chips for a Super Technician or Technician; Paid type Hourly adds Hourly Rate and
//   Payment Schedule and greys Salary Details; Essential Documents with Agreement and KYC locked on, IP
//   Assignment on, the optional two, the Trial Period dates and Require Additional Documents rows) →
//   Next → Salary Details (salary-card.tsx: Payroll's groups, Annual CTC, Special Allowance as what is
//   left) → Next → Permissions (permissions-panel.tsx) → Invite: the person joins the list as Invited
//   (withCandidate), said in a toast with Undo. Next and Invite stay greyed with the first thing missing
//   until the tab is complete; a press shows every error on it.
// - Edit, staff: Basic Info with Name, Email Address, Employee type and Paid type editable (and a
//   technician's crafts: Payroll doesn't keep those); Role Type, Designation and Joining Date read only,
//   changed from Finance › Payroll › Incr & Promotion (one place for a designation); their papers on file.
//   Salary Details on Payroll's record from the first month not yet paid (withSalary, as Employee
//   Salaries' Edit does). Permissions. Update keeps all three (withMemberEdit, withSalary,
//   withPermissions) with one toast and one Undo for both records.
// - Edit, a new member: the same three tabs, every field editable (withCandidateEdit); a new joining day
//   brings an Expired invitation back.
// Departures, as decisions: one title, "Add New Member" (the Figma's tabs said "Add New  Member" and
// "Add New  Members"); the e-mail's placeholder asks for an e-mail ("Type a name" in the Figma); Payment
// Schedule's "Bi-weekly" (it read "By Weekly"); Next held until the tab is complete (frame 18 drew Next on
// with empty names); the Country list is the panel's full one with its search ("Search your country").

import * as React from "react";
import { Delete02Icon, PlusSignIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Banner, Button, Checkbox, ModalFrame, SelectMenu, TextInput } from "@/components/ideeza";
import { usePostToast } from "@/components/innovations/toast";
import { Field, LockedField } from "@/components/projects/details/contributors/parts";
import { useHoverTip } from "@/components/blog/list/hover-tip";
import { TAB, TAB_OFF, TAB_ON } from "@/components/projects/details/tab-strip";
import { PickField } from "@/components/admin/finance/journal/pick-field";
import { AddGroupDialog, TipIconButton } from "@/components/admin/finance/payroll/group-dialogs";
import { COUNTRIES } from "@/lib/account/countries";
import type { DayKey } from "@/lib/blog/date-range";
import { employeeIn, groupIn, monthWords, payOf, splitOf, type Component } from "@/lib/admin/payroll";
import { firstOpenMonthOf, groupIdOf, withComponent, withGroup, withSalary, worldOf, type PayrollStore } from "@/lib/admin/payroll-actions";
import { CRAFT_WORD, ROLE_TYPES, ROLE_TYPE_WORD, type Craft, type RoleType, type StaffMember } from "@/lib/admin/staff";
import {
  DEFAULT_GROUP,
  DEPARTMENTS_BY_ROLE,
  EMAIL_RE,
  EMPLOYEE_TYPES,
  MANY_DEPARTMENTS,
  PAID_TYPES,
  SCHEDULES,
  basicProblemsOf,
  craftsOfDepartments,
  nameOf,
  nextCandidateId,
  sampleCandidatesOf,
  withCandidate,
  withCandidateEdit,
  withMemberEdit,
  withPermissions,
  type BasicForm,
  type BasicProblems,
  type Candidate,
  type EmployeeType,
  type MemberEdit,
  type MembersStore,
  type PaidType,
  type Papers,
  type Schedule,
} from "@/lib/admin/staff-members";
import { STAFF_EMPLOYEE_TYPE, STAFF_PAID_TYPE, keptPermissions, payrollBonusOf, type MemberRow } from "@/lib/admin/members-list";
import { cn } from "@/lib/utils";
import { startOfToday, useMembersStore, usePayroll } from "../use-members";
import { HELD, TAP } from "./list-parts";
import { MultiPick } from "./multi-pick";
import { PermissionsPanel } from "./permissions-panel";
import { EMPTY_SALARY, SalaryFields, readSalary, salaryTextsOf, type SalaryTexts } from "./salary-card";

export type MemberDialogTarget = { kind: "add" } | { kind: "edit-staff"; member: StaffMember } | { kind: "edit-new"; candidate: Candidate };

type Tab = "basic" | "salary" | "permissions";
const TAB_WORD: Record<Tab, string> = { basic: "Basic Info", salary: "Salary Details", permissions: "Permissions" };

/** The form, with one Name for staff (their record keeps one name). */
type Form = BasicForm & { name: string };

const NO_PAPERS: Papers = { ip: true, dataProcessing: false, serviceLevel: false, trial: null, extra: [] };
const EMPTY_FORM: Form = {
  name: "",
  firstName: "",
  lastName: "",
  country: "",
  email: "",
  roleType: null,
  departments: [],
  employeeType: null,
  paidType: null,
  hourlyRate: "",
  schedule: null,
  designation: "",
  joining: "",
  papers: NO_PAPERS,
};

const formOfCandidate = (c: Candidate): Form => ({
  name: nameOf(c),
  firstName: c.firstName,
  lastName: c.lastName,
  country: c.country,
  email: c.email,
  roleType: c.roleType,
  departments: [...c.departments],
  employeeType: c.employeeType,
  paidType: c.paidType,
  hourlyRate: c.hourlyRate === null ? "" : String(c.hourlyRate),
  schedule: c.schedule,
  designation: c.designation,
  joining: c.joining,
  papers: { ...c.papers, extra: c.papers.extra.map((x) => ({ ...x })) },
});

function formOfStaff(m: StaffMember, edit: MemberEdit | undefined): Form {
  const crafts = edit?.crafts && edit.crafts.length ? edit.crafts : m.crafts;
  return {
    ...EMPTY_FORM,
    name: edit?.name ?? m.name,
    email: edit?.email ?? m.email,
    country: edit?.country ?? "",
    roleType: m.roleType,
    departments: crafts.length ? crafts.map((c) => CRAFT_WORD[c]) : m.department ? [m.department] : [],
    employeeType: edit?.employeeType ?? STAFF_EMPLOYEE_TYPE,
    paidType: edit?.paidType ?? STAFF_PAID_TYPE,
    designation: m.designation,
    joining: m.joined,
  };
}

/** What stops Update on a staff member's Basic Info. */
function staffProblemsOf(f: Form, taken: ReadonlySet<string>, own: string): BasicProblems & { name?: string } {
  const p: BasicProblems & { name?: string } = {};
  if (!f.name.trim()) p.name = "Type their name.";
  const email = f.email.trim().toLowerCase();
  if (!email) p.email = "Type an e-mail address.";
  else if (!EMAIL_RE.test(email)) p.email = "This doesn't look like an e-mail address.";
  else if (taken.has(email) && email !== own) p.email = "Someone on the Members list has this e-mail.";
  if (!f.departments.length) p.departments = "Choose a department.";
  if (!f.employeeType) p.employeeType = "Choose an employee type.";
  return p;
}

const COUNTRY_OPTIONS = COUNTRIES.map((c) => ({ value: c.name, label: c.name }));
const FILE_TYPES = ["JPEG", "PNG", "PDF"] as const;
const PAIR = "grid grid-cols-1 gap-6 [@container(min-width:400px)]:grid-cols-2";
const CARD = "flex flex-col gap-6 rounded-xl border border-solid border-border-subtle px-6 py-6";

/** A sample payout the new member "sends" with their papers (Prototype only). */
function samplePayout(c: { id: string; country: string }, holder: string): Candidate["payout"] {
  const n = Number(c.id.replace(/\D/g, "")) || 1;
  return {
    method: "bank",
    country: c.country || "Bangladesh",
    bank: "Dutch-Bangla Bank",
    holder,
    account: `${1000 + n * 37}-${String(20000000 + n * 7919).slice(0, 8)}-${String(10 + n).padStart(2, "0")}`,
    swift: "DBBLBDDH",
    currency: "BDT",
    email: "",
  };
}

const stamp = () => Date.now();

export function MemberDialog({
  target,
  today,
  now,
  rows,
  onClose,
  onDone,
}: {
  target: MemberDialogTarget;
  today: DayKey;
  now: number;
  rows: readonly MemberRow[];
  onClose: () => void;
  /** After an invitation: the list shows everyone again, so the new row is in sight. */
  onDone: () => void;
}) {
  const uid = React.useId();
  const toast = usePostToast();
  const members = useMembersStore();
  const payroll = usePayroll();
  const pay: PayrollStore | null = payroll.store;
  const groups = React.useMemo(() => (pay ? worldOf(pay).groups : []), [pay]);
  const isStaff = target.kind === "edit-staff";
  const isAdd = target.kind === "add";
  const staffId = target.kind === "edit-staff" ? target.member.id : null;

  // The staff member's pay now: what Salary Details starts from.
  const staffPay = React.useMemo(() => {
    if (!pay || !staffId) return null;
    const w = worldOf(pay);
    const e = employeeIn(w, staffId);
    if (!e) return null;
    const from = firstOpenMonthOf(pay, staffId, today);
    const p = payOf(e, from, w);
    const g = groupIn(w, p.group);
    return { from, group: p.group, ctc: p.ctc, bonus: p.bonus, basic: splitOf(p.ctc, p.bonus, g).basic };
  }, [pay, staffId, today]);

  const initial = React.useMemo(() => {
    if (target.kind === "add") return { form: EMPTY_FORM, salary: EMPTY_SALARY, picked: [] as string[] };
    if (target.kind === "edit-new") {
      const c = target.candidate;
      return {
        form: formOfCandidate(c),
        salary: c.salary
          ? { ...salaryTextsOf(c.salary.group, c.salary.ctc, c.salary.basic, c.salary.bonus) }
          : { ...EMPTY_SALARY, group: DEFAULT_GROUP[c.roleType] },
        picked: [...c.permissions],
      };
    }
    const m = target.member;
    return {
      form: formOfStaff(m, members.store?.edits[m.id]),
      salary: EMPTY_SALARY,
      picked: [...(members.store?.permissions[m.id] ?? [])],
    };
    // The dialog starts from what was there when it opened.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [tab, setTab] = React.useState<Tab>("basic");
  const [form, setForm] = React.useState<Form>(initial.form);
  const [salary, setSalary] = React.useState<SalaryTexts>(initial.salary);
  const [salaryTouched, setSalaryTouched] = React.useState(false);
  const [picked, setPicked] = React.useState<string[]>(initial.picked);
  const [draft, setDraft] = React.useState<string[]>(initial.picked);
  const [customizing, setCustomizing] = React.useState(false);
  const [tried, setTried] = React.useState<Record<Tab, boolean>>({ basic: false, salary: false, permissions: false });
  const [addingGroup, setAddingGroup] = React.useState(false);
  const [failed, setFailed] = React.useState(false);

  // Staff salary texts arrive with Payroll's record (read after the first paint).
  const salaryTexts: SalaryTexts = isStaff && !salaryTouched && staffPay ? salaryTextsOf(staffPay.group, staffPay.ctc, staffPay.basic, staffPay.bonus) : salary;
  const setSalaryTexts = (t: SalaryTexts) => {
    setSalaryTouched(true);
    setSalary(t);
  };

  const ownEmail =
    target.kind === "edit-staff"
      ? form.email && (rows.find((r) => r.id === target.member.id)?.email ?? "").toLowerCase()
      : target.kind === "edit-new"
        ? target.candidate.email.toLowerCase()
        : "";
  const taken = React.useMemo(() => new Set(rows.map((r) => r.email.toLowerCase())), [rows]);
  const basicProblems: BasicProblems & { name?: string } = isStaff
    ? staffProblemsOf(form, taken, ownEmail || "")
    : basicProblemsOf(form, today, taken, ownEmail || undefined);
  const hourly = form.paidType === "Hourly";
  const salaryRead = readSalary(salaryTexts, groups);
  const basicOk = Object.keys(basicProblems).length === 0;
  const salaryOk = hourly || Object.keys(salaryRead.problems).length === 0;
  const permsOk = !!form.roleType;

  const firstOf = (p: object) => (Object.values(p)[0] as string | undefined) ?? null;
  const salaryHeld = hourly ? "Paid by the hour: their pay is the Hourly Rate on Basic Info." : null;

  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm((f) => ({ ...f, [k]: v }));
  const setPapers = (p: Partial<Papers>) => setForm((f) => ({ ...f, papers: { ...f.papers, ...p } }));
  const onRole = (r: RoleType) => {
    setForm((f) => ({ ...f, roleType: r, departments: [] }));
    setPicked((p) => keptPermissions(p, r));
    setDraft((p) => keptPermissions(p, r));
    if (!salaryTexts.group) setSalary((s) => ({ ...s, group: DEFAULT_GROUP[r] }));
  };

  // ── Writes ──────────────────────────────────────────────────────────────────

  const salaryOfForm = (): Candidate["salary"] =>
    hourly || !salaryRead.group || salaryRead.ctc === null || salaryRead.basic === null
      ? null
      : { group: salaryRead.group.id, ctc: salaryRead.ctc, basic: salaryRead.basic, bonus: salaryRead.bonus ?? 0 };

  const candidateOfForm = (base: Candidate | null, id: string): Candidate => {
    const name = `${form.firstName.trim()} ${form.lastName.trim()}`.trim();
    return {
      id,
      firstName: form.firstName.trim(),
      lastName: form.lastName.trim(),
      country: form.country,
      email: form.email.trim().toLowerCase(),
      roleType: form.roleType as RoleType,
      departments: form.departments,
      employeeType: form.employeeType as EmployeeType,
      paidType: form.paidType as PaidType,
      hourlyRate: hourly ? Number(form.hourlyRate) : null,
      schedule: hourly ? form.schedule : null,
      designation: form.designation.trim(),
      joining: form.joining as DayKey,
      papers: { ...form.papers, extra: form.papers.extra.map((x) => ({ ...x, name: x.name.trim() })) },
      salary: salaryOfForm(),
      permissions: picked,
      invitedAt: base?.invitedAt ?? stamp(),
      openedAfter: base?.openedAfter ?? null,
      sentAfter: base?.sentAfter ?? null,
      payout: base?.payout ?? samplePayout({ id, country: form.country }, name),
    };
  };

  const invite = () => {
    const before = members.store;
    if (!before) return;
    const samples = sampleCandidatesOf(today, startOfToday(now)).length;
    const id = nextCandidateId(before, samples);
    const c = candidateOfForm(null, id);
    if (!members.update((s) => withCandidate(s, c))) return setFailed(true);
    onClose();
    onDone();
    toast(`Invitation sent to ${c.email}.`, () => members.restore(before));
  };

  const updateCandidate = (base: Candidate) => {
    const before = members.store;
    if (!before) return;
    const c = candidateOfForm(base, base.id);
    if (!members.update((s) => withCandidateEdit(s, c))) return setFailed(true);
    onClose();
    toast(`${nameOf(c)}'s details are updated.`, () => members.restore(before));
  };

  const updateStaff = (m: StaffMember) => {
    const before = members.store;
    const payBefore = payroll.store;
    if (!before || !payBefore) return;
    const edit: MemberEdit = {
      name: form.name.trim(),
      email: form.email.trim().toLowerCase(),
      employeeType: form.employeeType ?? undefined,
      paidType: form.paidType ?? undefined,
    };
    if (m.crafts.length) edit.crafts = craftsOfDepartments(form.departments) as Craft[];
    const salaryChanged =
      salaryTouched &&
      staffPay &&
      salaryRead.group &&
      salaryRead.ctc !== null &&
      (salaryRead.group.id !== staffPay.group ||
        salaryRead.ctc !== staffPay.ctc ||
        payrollBonusOf(salaryRead.card) !== staffPay.bonus ||
        salaryRead.basic !== staffPay.basic);
    const nextMembers = (s: MembersStore) => withPermissions(withMemberEdit(s, m.id, edit), m.id, picked);
    if (!members.update(nextMembers)) return setFailed(true);
    if (salaryChanged && staffPay && salaryRead.group && salaryRead.ctc !== null) {
      const ok = payroll.update((p) =>
        withSalary(p, {
          employee: m.id,
          from: staffPay.from,
          group: salaryRead.group!.id,
          ctc: salaryRead.ctc!,
          bonus: payrollBonusOf(salaryRead.card),
          at: stamp(),
        }),
      );
      if (!ok) {
        members.restore(before);
        return setFailed(true);
      }
    }
    onClose();
    toast(
      salaryChanged && staffPay
        ? `${edit.name}'s details are updated. Payroll pays the new salary from the ${monthWords(staffPay.from)} payslip.`
        : `${edit.name}'s details are updated.`,
      () => {
        members.restore(before);
        if (salaryChanged) payroll.restore(payBefore);
      },
    );
  };

  /** Add New Salary Group's Create, into Payroll's record, said with Undo; picks the new group here. */
  const createGroup = (name: string, components: Component[]) => {
    const before = payroll.store;
    if (!before) return false;
    const id = groupIdOf(name, before);
    if (!payroll.update((s) => ({ ...withGroup(s, { id, name, components }), seq: Math.max(s.seq, before.seq) + 1 }))) return false;
    toast(`The ${name} salary group is created.`, () => payroll.restore(before));
    setAddingGroup(false);
    setSalaryTexts({ ...salaryTexts, group: id });
    return true;
  };
  const addComponent = (c: Component) => {
    const before = payroll.store;
    if (!before || !payroll.update((s) => withComponent(s, c))) return false;
    toast(`${c.name} is added to the salary components.`, () => payroll.restore(before));
    return true;
  };

  // ── The foot ────────────────────────────────────────────────────────────────

  const next: Tab | null = tab === "basic" ? (hourly ? "permissions" : "salary") : tab === "salary" ? "permissions" : null;
  const done = () => {
    if (target.kind === "add") invite();
    else if (target.kind === "edit-new") updateCandidate(target.candidate);
    else updateStaff(target.member);
  };
  /** Why the main button waits: the tab's own first problem, then any other tab's. */
  const heldOf = (): string | null => {
    if (tab === "basic") return basicOk ? null : firstOf(basicProblems);
    if (tab === "salary") return salaryOk ? null : firstOf(salaryRead.problems);
    if (!basicOk) return `Basic Info isn't complete: ${firstOf(basicProblems)}`;
    if (!salaryOk) return `Salary Details isn't complete: ${firstOf(salaryRead.problems)}`;
    return permsOk ? null : "Choose a role type on Basic Info first.";
  };
  // Edit's Update keeps every tab at once, so it waits for all of them.
  const updateHeld = (): string | null =>
    !basicOk ? `Basic Info isn't complete: ${firstOf(basicProblems)}` : !salaryOk ? `Salary Details isn't complete: ${firstOf(salaryRead.problems)}` : null;

  let main: { label: string; held: string | null; act: () => void };
  if (customizing) {
    main = {
      label: "Save",
      held: null,
      act: () => {
        setPicked(draft);
        setCustomizing(false);
      },
    };
  } else if (isAdd) {
    main =
      tab === "permissions"
        ? { label: "Invite", held: heldOf(), act: done }
        : {
            label: "Next",
            held: heldOf(),
            act: () => next && setTab(next),
          };
  } else {
    main =
      tab === "basic"
        ? { label: "Next", held: basicOk ? null : firstOf(basicProblems), act: () => next && setTab(next) }
        : { label: "Update", held: updateHeld(), act: done };
  }
  const press = () => {
    setTried((t) => ({ ...t, [tab]: true, ...(main.label === "Invite" || main.label === "Update" ? { basic: true, salary: true } : {}) }));
    if (main.held) return;
    main.act();
  };

  const title = isAdd ? "Add New Member" : "Edit Member Details";
  const reason = main.held;

  return (
    <>
      <ModalFrame
        open
        onClose={onClose}
        title={title}
        size="md"
        sheet
        covered={addingGroup}
        footer={
          <div className="flex w-full flex-col items-end gap-3">
            <div className="ml-auto flex flex-wrap items-center justify-end gap-6">
              <Button
                type="button"
                hierarchy="secondary"
                size="md"
                className={TAP}
                onClick={() => {
                  if (customizing) {
                    setDraft(picked);
                    setCustomizing(false);
                  } else onClose();
                }}
              >
                Cancel
              </Button>
              <Button
                type="button"
                hierarchy="primary"
                size="md"
                className={cn(TAP, HELD)}
                aria-disabled={reason ? true : undefined}
                aria-describedby={reason ? `${uid}-reason` : undefined}
                onClick={press}
              >
                {main.label}
              </Button>
            </div>
            {reason && (
              <span id={`${uid}-reason`} className="text-right text-sm leading-sm text-text-secondary">
                {reason}
              </span>
            )}
          </div>
        }
      >
        <div className="flex flex-col gap-8 [container-type:inline-size]">
          {failed && <Banner tone="error">This browser&rsquo;s storage is full, so nothing was saved.</Banner>}
          <Tabs
            uid={uid}
            tab={tab}
            onTab={(t) => {
              setCustomizing(false);
              setTab(t);
            }}
            held={{ salary: salaryHeld }}
          />
          <div role="tabpanel" id={`${uid}-panel`} aria-labelledby={`${uid}-tab-${tab}`}>
            {tab === "basic" && (
              <BasicInfo
                uid={uid}
                target={target}
                form={form}
                set={set}
                setPapers={setPapers}
                onRole={onRole}
                problems={basicProblems}
                tried={tried.basic}
                today={today}
              />
            )}
            {tab === "salary" &&
              (hourly ? (
                <p className="m-0 text-md leading-md text-text-secondary">{salaryHeld}</p>
              ) : isStaff && !staffPay ? (
                <p className="m-0 text-md leading-md text-text-secondary">Reading Payroll…</p>
              ) : (
                <div className="flex flex-col gap-6">
                  {isStaff && staffPay && (
                    <p className="m-0 text-sm leading-sm text-text-secondary">{`From the ${monthWords(staffPay.from)} payslip. Paid payslips stay as they were.`}</p>
                  )}
                  <SalaryFields texts={salaryTexts} onTexts={setSalaryTexts} groups={groups} tried={tried.salary} onAddGroup={() => setAddingGroup(true)} />
                </div>
              ))}
            {tab === "permissions" && (
              <PermissionsPanel
                role={form.roleType}
                picked={picked}
                draft={draft}
                onDraft={setDraft}
                customizing={customizing}
                onCustomize={() => {
                  setDraft(picked);
                  setCustomizing(true);
                }}
                onPicked={(p) => {
                  setPicked(p);
                  setDraft(p);
                }}
              />
            )}
          </div>
        </div>
      </ModalFrame>
      {addingGroup && pay && <AddGroupDialog store={pay} onClose={() => setAddingGroup(false)} onCreate={createGroup} onAddComponent={addComponent} />}
    </>
  );
}

// ── Tabs ─────────────────────────────────────────────────────────────────────

function Tabs({ uid, tab, onTab, held }: { uid: string; tab: Tab; onTab: (t: Tab) => void; held: Partial<Record<Tab, string | null>> }) {
  const order: Tab[] = ["basic", "salary", "permissions"];
  const refs = React.useRef(new Map<Tab, HTMLButtonElement>());
  const onKey = (e: React.KeyboardEvent, from: Tab) => {
    const open = order.filter((t) => !held[t]);
    const i = open.indexOf(from);
    const to = e.key === "ArrowRight" ? open[(i + 1) % open.length] : e.key === "ArrowLeft" ? open[(i - 1 + open.length) % open.length] : null;
    if (!to) return;
    e.preventDefault();
    onTab(to);
    refs.current.get(to)?.focus();
  };
  return (
    <div role="tablist" aria-label="Member details" className="relative grid grid-cols-3 border-0 border-b border-solid border-border-subtle">
      {order.map((t) => (
        <TabButton
          key={t}
          uid={uid}
          t={t}
          on={tab === t}
          held={held[t] ?? null}
          refCb={(el) => {
            if (el) refs.current.set(t, el);
          }}
          onPress={() => onTab(t)}
          onKey={(e) => onKey(e, t)}
        />
      ))}
    </div>
  );
}

function TabButton({
  uid,
  t,
  on,
  held,
  refCb,
  onPress,
  onKey,
}: {
  uid: string;
  t: Tab;
  on: boolean;
  held: string | null;
  refCb: (el: HTMLButtonElement | null) => void;
  onPress: () => void;
  onKey: (e: React.KeyboardEvent) => void;
}) {
  const { setAnchor, show, hide, node } = useHoverTip(held ?? "", "center", { wrap: true });
  return (
    <>
      <button
        ref={(el) => {
          refCb(el);
          setAnchor(el);
        }}
        id={`${uid}-tab-${t}`}
        type="button"
        role="tab"
        aria-selected={on}
        aria-controls={on ? `${uid}-panel` : undefined}
        aria-disabled={held ? true : undefined}
        aria-describedby={held ? `${uid}-tab-${t}-why` : undefined}
        tabIndex={on ? 0 : -1}
        onClick={() => {
          if (!held) onPress();
        }}
        onKeyDown={onKey}
        onPointerEnter={held ? show : undefined}
        onPointerLeave={held ? () => hide() : undefined}
        onFocus={held ? show : undefined}
        onBlur={held ? () => hide(true) : undefined}
        className={cn(TAB, "justify-center px-2", on ? TAB_ON : TAB_OFF, HELD)}
      >
        {TAB_WORD[t]}
      </button>
      {held && (
        <span id={`${uid}-tab-${t}-why`} className="sr-only">
          {held}
        </span>
      )}
      {held && node}
    </>
  );
}

// ── Basic Info ───────────────────────────────────────────────────────────────

function BasicInfo({
  uid,
  target,
  form,
  set,
  setPapers,
  onRole,
  problems,
  tried,
  today,
}: {
  uid: string;
  target: MemberDialogTarget;
  form: Form;
  set: <K extends keyof Form>(k: K, v: Form[K]) => void;
  setPapers: (p: Partial<Papers>) => void;
  onRole: (r: RoleType) => void;
  problems: BasicProblems & { name?: string };
  tried: boolean;
  today: DayKey;
}) {
  const staff = target.kind === "edit-staff" ? target.member : null;
  const err = (k: keyof (BasicProblems & { name?: string })) => (tried ? problems[k] : undefined);
  const text = (
    k: "firstName" | "lastName" | "email" | "designation" | "name",
    label: string,
    placeholder: string,
    opts: { type?: string; full?: boolean } = {},
  ) => (
    <Field label={label} htmlFor={`${uid}-${k}`} error={err(k)} errorId={`${uid}-${k}-err`}>
      <TextInput
        id={`${uid}-${k}`}
        size="lg"
        type={opts.type}
        value={form[k]}
        onValueChange={(v) => set(k, v)}
        placeholder={placeholder}
        autoComplete="off"
        invalid={!!err(k)}
        aria-invalid={err(k) ? true : undefined}
        aria-describedby={err(k) ? `${uid}-${k}-err` : undefined}
      />
    </Field>
  );
  const role = form.roleType;
  const many = !!role && MANY_DEPARTMENTS.has(role);
  const fromPayroll = "Changed from Finance › Payroll › Incr & Promotion.";

  return (
    <div className="flex flex-col gap-8">
      {staff ? (
        text("name", "Name", "Type their name")
      ) : (
        <div className={PAIR}>
          {text("firstName", "First Name", "Type first name")}
          {text("lastName", "Last Name", "Type last name")}
        </div>
      )}
      {!staff && (
        <PickField
          look="field"
          label="Country"
          value={form.country || null}
          onChange={(v) => set("country", v)}
          options={COUNTRY_OPTIONS}
          placeholder="Select Country"
          search
          searchPlaceholder="Search your country"
          error={err("country")}
        />
      )}
      {text("email", "Email Address", "Type an e-mail address", { type: "email" })}

      <div className={PAIR}>
        {staff ? (
          <LockedField label="Role Type" value={ROLE_TYPE_WORD[staff.roleType]} hint={fromPayroll} />
        ) : (
          <SelectMenu<RoleType>
            label="Role Type"
            placeholder="Select Role type"
            value={role}
            onChange={onRole}
            options={ROLE_TYPES.map((r) => ({ value: r, label: ROLE_TYPE_WORD[r] }))}
            error={err("roleType")}
          />
        )}
        {staff && !staff.crafts.length ? (
          <LockedField label="Department" value={form.departments.join(", ") || "—"} hint={fromPayroll} />
        ) : many ? (
          <MultiPick
            label="Department"
            options={DEPARTMENTS_BY_ROLE[role!]}
            value={form.departments}
            onChange={(v) => set("departments", v)}
            placeholder="Select Department"
            error={err("departments")}
          />
        ) : (
          <SelectMenu
            label="Department"
            placeholder="Select Department"
            value={form.departments[0] ?? null}
            onChange={(v) => set("departments", [v])}
            options={(role ? DEPARTMENTS_BY_ROLE[role] : []).map((d) => ({ value: d, label: d }))}
            disabled={!role}
            hint={role ? undefined : "Choose a role type first."}
            error={err("departments")}
          />
        )}
      </div>

      <div className={PAIR}>
        <SelectMenu<EmployeeType>
          label="Employee type"
          placeholder="Select Employee type"
          value={form.employeeType}
          onChange={(v) => set("employeeType", v)}
          options={EMPLOYEE_TYPES.map((t) => ({ value: t, label: t }))}
          error={err("employeeType")}
        />
        <SelectMenu<PaidType>
          label="Paid type"
          placeholder="Select paid type"
          value={form.paidType}
          onChange={(v) => set("paidType", v)}
          options={PAID_TYPES.map((t) =>
            staff && t === "Hourly"
              ? { value: t, label: t, sub: "On the monthly Payroll: Employee Salaries sets their pay", disabled: true }
              : { value: t, label: t },
          )}
          error={err("paidType")}
        />
      </div>

      {form.paidType === "Hourly" && (
        <div className={PAIR}>
          <Field label="Hourly Rate" htmlFor={`${uid}-rate`} error={err("hourlyRate")} errorId={`${uid}-rate-err`}>
            <TextInput
              id={`${uid}-rate`}
              size="lg"
              inputMode="decimal"
              prefixText="$"
              value={form.hourlyRate}
              onValueChange={(v) => set("hourlyRate", v)}
              placeholder="50"
              autoComplete="off"
              invalid={!!err("hourlyRate")}
              aria-invalid={err("hourlyRate") ? true : undefined}
            />
          </Field>
          <SelectMenu<Schedule>
            label="Payment Schedule"
            placeholder="Select schedule"
            value={form.schedule}
            onChange={(v) => set("schedule", v)}
            options={SCHEDULES.map((s) => ({ value: s, label: s }))}
            error={err("schedule")}
          />
        </div>
      )}

      <div className={PAIR}>
        {staff ? <LockedField label="Designation" value={form.designation} hint={fromPayroll} /> : text("designation", "Designation", "Type Designation")}
        {staff ? (
          <LockedField label="Joining Date" value={form.joining || "—"} hint="Their first day at IDEEZA." />
        ) : (
          <Field label="Joining Date" htmlFor={`${uid}-joining`} error={err("joining")} errorId={`${uid}-joining-err`}>
            <TextInput
              id={`${uid}-joining`}
              size="lg"
              type="date"
              min={today}
              value={form.joining}
              onValueChange={(v) => set("joining", v as DayKey | "")}
              invalid={!!err("joining")}
              aria-invalid={err("joining") ? true : undefined}
              aria-describedby={err("joining") ? `${uid}-joining-err` : undefined}
            />
          </Field>
        )}
      </div>

      {staff ? <PapersOnFile /> : <EssentialDocuments uid={uid} papers={form.papers} setPapers={setPapers} err={err} today={today} joining={form.joining} />}
    </div>
  );
}

function DocTick({ label, checked, onChange, locked }: { label: string; checked: boolean; onChange?: () => void; locked?: boolean }) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-disabled={locked || undefined}
      onClick={locked ? undefined : onChange}
      className={cn(
        "flex items-center gap-4 rounded-md px-1 py-1 text-left text-md font-regular leading-md text-text-primary outline-none focus-visible:ring-2 focus-visible:ring-border-focus",
        locked ? "cursor-default" : "cursor-pointer",
        TAP,
      )}
    >
      <Checkbox checked={checked} decorative disabled={locked} size="sm" />
      <span>{label}</span>
    </button>
  );
}

function EssentialDocuments({
  uid,
  papers,
  setPapers,
  err,
  today,
  joining,
}: {
  uid: string;
  papers: Papers;
  setPapers: (p: Partial<Papers>) => void;
  err: (k: "trial" | "extra") => string | undefined;
  today: DayKey;
  joining: DayKey | "";
}) {
  const trial = papers.trial;
  const setTrial = (from: string, to: string) => setPapers({ trial: from || to ? ({ from, to } as Papers["trial"]) : null });
  const extraOn = papers.extra.length > 0;
  const setExtra = (extra: Papers["extra"]) => setPapers({ extra });
  return (
    <section aria-labelledby={`${uid}-docs`} className={CARD}>
      <div className="flex flex-col gap-1">
        <h3 id={`${uid}-docs`} className="m-0 text-md font-semibold leading-md text-text-primary">
          Essential Documents
        </h3>
        <p className="m-0 text-sm leading-sm text-text-secondary">Required for account activation</p>
      </div>
      <div className={PAIR}>
        <DocTick label="Agreement" checked locked />
        <DocTick label="KYC" checked locked />
        <DocTick label="IP Assignment" checked={papers.ip} onChange={() => setPapers({ ip: !papers.ip })} />
        <DocTick label="Data Processing Agreement" checked={papers.dataProcessing} onChange={() => setPapers({ dataProcessing: !papers.dataProcessing })} />
        <DocTick label="Service Level Agreement" checked={papers.serviceLevel} onChange={() => setPapers({ serviceLevel: !papers.serviceLevel })} />
      </div>
      <Field
        label="Trial Period"
        labelId={`${uid}-trial`}
        error={err("trial")}
        errorId={`${uid}-trial-err`}
        hint="Leave it empty for no trial. With one, they sign a Trial Agreement too."
      >
        <div className={PAIR}>
          <TextInput
            size="lg"
            type="date"
            aria-label="Trial Period, from"
            min={today}
            value={trial?.from ?? ""}
            onValueChange={(v) => setTrial(v, trial?.to ?? "")}
            placeholder="Select Date"
          />
          <TextInput
            size="lg"
            type="date"
            aria-label="Trial Period, to"
            min={trial?.from || joining || today}
            value={trial?.to ?? ""}
            onValueChange={(v) => setTrial(trial?.from ?? "", v)}
            placeholder="Select Date"
          />
        </div>
      </Field>
      <hr className="m-0 border-0 border-t border-solid border-border-subtle" />
      <DocTick label="Require Additional Documents" checked={extraOn} onChange={() => setExtra(extraOn ? [] : [{ name: "", type: "PDF" }])} />
      {extraOn && (
        <div className="flex flex-col gap-6">
          {papers.extra.map((x, i) => (
            <Field key={i} label="Document Name" htmlFor={`${uid}-extra-${i}`}>
              <div className="flex items-start gap-3">
                <TextInput
                  id={`${uid}-extra-${i}`}
                  size="lg"
                  value={x.name}
                  onValueChange={(v) => setExtra(papers.extra.map((y, j) => (j === i ? { ...y, name: v } : y)))}
                  placeholder="e.g. Utility bill"
                  autoComplete="off"
                  containerClassName="min-w-0 flex-1"
                />
                <SelectMenu<(typeof FILE_TYPES)[number]>
                  ariaLabel={`File type for document ${i + 1}`}
                  placeholder="Type"
                  value={x.type}
                  onChange={(v) => setExtra(papers.extra.map((y, j) => (j === i ? { ...y, type: v } : y)))}
                  options={FILE_TYPES.map((t) => ({ value: t, label: t }))}
                  className="w-[112px] shrink-0"
                />
                <TipIconButton
                  hierarchy="ghost"
                  size="lg"
                  icon={
                    <span className="inline-flex text-[color:var(--color-icon-error)]">
                      <Icon icon={Delete02Icon} size={18} />
                    </span>
                  }
                  label={`Remove ${x.name.trim() || `document ${i + 1}`}`}
                  tip="Remove"
                  onPress={() => setExtra(papers.extra.filter((_, j) => j !== i))}
                />
              </div>
            </Field>
          ))}
          {err("extra") && (
            <span role="alert" className="text-sm leading-sm text-[color:var(--color-input-error-text)]">
              {err("extra")}
            </span>
          )}
          <Button
            type="button"
            hierarchy="secondary"
            size="md"
            className={cn(TAP, "w-full")}
            iconLeading={<Icon icon={PlusSignIcon} size={16} />}
            onClick={() => setExtra([...papers.extra, { name: "", type: "PDF" }])}
          >
            Add another document
          </Button>
        </div>
      )}
    </section>
  );
}

/** A staff member's papers (Figma part B frame 28): on file since they joined. */
function PapersOnFile() {
  return (
    <section aria-label="Essential Documents" className={CARD}>
      <div className="flex flex-col gap-1">
        <h3 className="m-0 text-md font-semibold leading-md text-text-primary">Essential Documents</h3>
        <p className="m-0 text-sm leading-sm text-text-secondary">Required for account activation · on file since they joined</p>
      </div>
      <div className={PAIR}>
        <DocTick label="NDA" checked locked />
        <DocTick label="NID / Passport" checked locked />
        <DocTick label="Photo" checked locked />
      </div>
      <hr className="m-0 border-0 border-t border-solid border-border-subtle" />
      <div className="flex flex-col gap-1">
        <DocTick label="Require Additional Documents" checked={false} locked />
        <p className="m-0 text-sm leading-sm text-text-secondary">They joined already: ask them for a paper in Messages.</p>
      </div>
    </section>
  );
}
