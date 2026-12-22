"use client";

// Members Manage › Members › Review Verification (Figma Super Admin V2 › Members, part C frames 51–70), one
// new member's papers in the panel's parts, laid out as Dispute details is (breadcrumb, a header card, then
// the work):
// - Breadcrumb "Members List › Review Verification"; the header: DS Avatar, name, e-mail, designation, the
//   joining day, the status chip (Verification Pending / Verification Approved, Expired once the joining day
//   passed) and Edit (the list's Edit Member Details).
// - The steps (Offer Letter, KYC, NDA Review & Sign, Trial Agreement with a trial only, Government Issued ID,
//   Utility Bill, Photo, Payment Details), each with its state; the picked step's paper beside them (under
//   them in a narrow page). Opens on the first paper waiting for a decision.
// - A paper that was sent: Reject · Approve; a rejected one: Approve only (as drawn), with the reason it was
//   rejected. Reject asks why (10 characters at least; the Figma's warning about the 7 days) and notifies
//   them. The last approval makes them Active: a monthly-paid member joins Finance › Payroll from their
//   joining day (as EMP-…, with the salary set on Add New Member); someone paid by the hour is Active
//   without a payslip. Every decision says itself in a toast with Undo (both records put back).
// - Sample new members move by themselves: a rejected paper comes back two minutes later; the page keeps
//   up (it reads the time every 15 seconds).
// Departures, as decisions: Download greyed (a sample paper has no file); a step not sent yet says so (the
// Figma has no such state); one word per state ("Rejected", "Approved", "Submitted", "Not sent yet").

import * as React from "react";
import Link from "next/link";
import { CheckmarkCircle02Icon, Clock01Icon, CancelCircleIcon, PencilEdit02Icon, UserMultipleIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Badge, Banner, Button, ModalFrame, Page, Skeleton, StateCard, Textarea, buttonVariants } from "@/components/ideeza";
import { PostToastProvider, usePostToast } from "@/components/innovations/toast";
import { Breadcrumb } from "@/components/projects/details/breadcrumb";
import { Field } from "@/components/projects/details/contributors/parts";
import type { DayKey } from "@/lib/blog/date-range";
import { dayWords, worldOf } from "@/lib/admin/payroll-actions";
import { groupIn } from "@/lib/admin/payroll";
import {
  APPROVABLE,
  EMPTY_MEMBERS,
  STEP_WORD,
  candidateViewOf,
  candidatesIn,
  decisionsIn,
  hireOf,
  nameOf,
  sampleCandidatesOf,
  sampleDecisionsOf,
  stepsOf,
  withCandidateEdit,
  withDecision,
  withHired,
  type Decision,
  type PaperState,
  type Payout,
  type Step,
} from "@/lib/admin/staff-members";
import { isLastApproval, payrollBonusOf, salaryCardOf } from "@/lib/admin/members-list";
import { cn } from "@/lib/utils";
import { startOfToday, useMembersStore, useNow, usePayroll, useToday } from "../use-members";
import { HELD, MEMBERS_HREF, MemberAvatar, TAP, profileHref } from "../list/list-parts";
import { MemberDialog } from "../list/member-dialog";
import { useMemberRows } from "../list/members-page";
import { PANEL_TITLE, PaperBody, PaymentEdit, PaymentView, momentWords } from "./papers";

const MINUTE = 60_000;
const REASON_MIN = 10;

export function VerificationPage({ memberId }: { memberId: string }) {
  return (
    <PostToastProvider>
      <Page>
        <Verification memberId={memberId} />
      </Page>
    </PostToastProvider>
  );
}

const TRAIL = <Breadcrumb trail={[{ label: "Members List", href: MEMBERS_HREF }, { label: "Review Verification" }]} />;

/** A step's state in words. */
function stateWord(step: Step, s: PaperState): string {
  if (step === "offer") return s === "approved" ? "Accepted" : "Not opened yet";
  if (step === "kyc") return s === "approved" ? "Approved" : "Not done yet";
  return s === "waiting" ? "Not sent yet" : s === "submitted" ? "Submitted" : s === "approved" ? "Approved" : "Rejected";
}
const STATE_TONE: Record<PaperState, "success" | "error" | "warning" | "neutral"> = {
  approved: "success",
  rejected: "error",
  submitted: "warning",
  waiting: "neutral",
};

function Verification({ memberId }: { memberId: string }) {
  const today = useToday();
  const now = useNow();
  const members = useMembersStore();
  const payroll = usePayroll();
  const toast = usePostToast();
  const rows = useMemberRows();
  const [picked, setPicked] = React.useState<Step | null>(null);
  const [rejecting, setRejecting] = React.useState<Step | null>(null);
  const [editingPay, setEditingPay] = React.useState(false);
  const [editing, setEditing] = React.useState(false);

  const data = React.useMemo(() => {
    if (!today || now === null) return null;
    const s = members.store ?? EMPTY_MEMBERS;
    const samples = sampleCandidatesOf(today, startOfToday(now));
    const c = candidatesIn(s, samples).find((x) => x.id === memberId) ?? null;
    if (!c) return { c: null } as const;
    const decisions = decisionsIn(s, sampleDecisionsOf(samples));
    return { c, decisions, view: candidateViewOf(c, decisions, now, today), hired: s.hired[c.id] ?? null };
  }, [members.store, today, now, memberId]);

  if (!data || !members.store || !payroll.store || !today || now === null) return <Loading />;
  if (!data.c) {
    return (
      <>
        {TRAIL}
        <div className="flex justify-center py-32">
          <StateCard
            tone="empty"
            icon={<Icon icon={UserMultipleIcon} size={32} />}
            title="This new member isn't on the list"
            body="They may have been deleted, or the link is old. Review Verification is for people on their way in."
            action={
              <Link href={MEMBERS_HREF} className={cn(buttonVariants({ hierarchy: "secondary", size: "md" }), TAP)}>
                Back to Members
              </Link>
            }
          />
        </div>
      </>
    );
  }
  const { c, decisions, view, hired } = data;
  const steps = stepsOf(c);
  const step = picked && steps.includes(picked) ? picked : (steps.find((x) => APPROVABLE.has(x) && view.papers[x] === "submitted") ?? steps[0]);
  const sentAt = c.invitedAt + (c.sentAfter ?? 3) * MINUTE;
  const openedAt = c.invitedAt + (c.openedAfter ?? 1) * MINUTE;
  const decision: Decision | undefined = decisions[`${c.id}:${step}`];
  const state = view.papers[step];
  const name = nameOf(c);

  const approve = (st: Step) => {
    const before = members.store;
    const payBefore = payroll.store;
    if (!before || !payBefore) return;
    const at = Date.now();
    const d: Decision = { state: "approved", reason: null, at };
    const last = isLastApproval(view, st);
    if (!last) {
      if (!members.update((s) => withDecision(s, `${c.id}:${st}`, d))) return toast("This browser's storage is full, so the decision wasn't saved.");
      const left = view.total - view.approved - 1;
      return toast(`${STEP_WORD[st]} is approved. ${left} ${left === 1 ? "paper" : "papers"} left to approve.`, () => members.restore(before));
    }
    const w = worldOf(payBefore);
    const hire = hireOf(c, payBefore.staff.length, w.roles, at);
    if (!hire) {
      if (!members.update((s) => withDecision(s, `${c.id}:${st}`, d))) return toast("This browser's storage is full, so the decision wasn't saved.");
      return toast(`${name} is Active. They're paid by the hour, so they aren't on the monthly Payroll.`, () => members.restore(before));
    }
    // Payroll keeps the Special Allowance left over inside the bonus, so its basic is the one set here.
    if (c.salary) {
      const bonus = payrollBonusOf(salaryCardOf(c.salary.ctc, c.salary.basic, c.salary.bonus, groupIn(w, c.salary.group)));
      hire.employee.bonus = bonus;
      hire.salary.bonus = bonus;
    }
    const ok = payroll.update((p) => ({
      ...p,
      staff: [...p.staff, hire.employee],
      roles: hire.role ? [...p.roles, hire.role] : p.roles,
      salaries: [...p.salaries, hire.salary],
    }));
    if (!ok) return toast("This browser's storage is full, so the decision wasn't saved.");
    if (!members.update((s) => withHired(withDecision(s, `${c.id}:${st}`, d), c.id, hire.employee.id))) {
      payroll.restore(payBefore);
      return toast("This browser's storage is full, so the decision wasn't saved.");
    }
    toast(`${name} is Active and on Payroll from ${dayWords(c.joining)}.`, () => {
      members.restore(before);
      payroll.restore(payBefore);
    });
  };

  const reject = (st: Step, reason: string) => {
    const before = members.store;
    if (!before || !members.update((s) => withDecision(s, `${c.id}:${st}`, { state: "rejected", reason, at: Date.now() }))) {
      return toast("This browser's storage is full, so the decision wasn't saved.");
    }
    setRejecting(null);
    toast(`${STEP_WORD[st]} is rejected. ${c.firstName} is told why and asked to send it again.`, () => members.restore(before));
  };

  const updatePayout = (p: Payout) => {
    const before = members.store;
    if (!before || !members.update((s) => withCandidateEdit(s, { ...c, payout: p })))
      return toast("This browser's storage is full, so the change wasn't saved.");
    setEditingPay(false);
    toast(`${c.firstName}'s payment details are updated.`, () => members.restore(before));
  };

  const chip =
    view.stage === "active" ? (
      <Badge tone="success">Verification Approved</Badge>
    ) : view.stage === "expired" ? (
      <Badge tone="error">Expired</Badge>
    ) : (
      <Badge tone="warning">Verification Pending</Badge>
    );
  const canDecide = APPROVABLE.has(step) && (state === "submitted" || state === "rejected") && view.stage !== "active";

  return (
    <>
      {TRAIL}
      <h1 className="sr-only">Review Verification: {name}</h1>
      <section aria-label={name} className="flex flex-wrap items-center gap-6 rounded-xl border border-solid border-border-subtle bg-bg-surface px-8 py-8">
        <MemberAvatar name={name} online={null} size="xl" />
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <div className="flex flex-wrap items-center gap-4">
            <span className="text-xl font-semibold leading-xl text-text-primary">{name}</span>
            {chip}
          </div>
          <span className="break-all text-md leading-md text-text-secondary">{c.email}</span>
          <span className="text-md leading-md text-text-secondary">
            {c.designation} ·{" "}
            {c.joining < today ? `Was to join on ${dayWords(c.joining)}` : c.joining === today ? "Joins today" : `Joins on ${dayWords(c.joining)}`}
          </span>
        </div>
        {!hired && (
          <Button
            type="button"
            hierarchy="secondary"
            size="md"
            className={TAP}
            iconLeading={<Icon icon={PencilEdit02Icon} size={16} />}
            onClick={() => setEditing(true)}
          >
            Edit
          </Button>
        )}
      </section>

      {hired && (
        <Banner tone="good" title={`${name} is Active`} action={<Link href={profileHref(hired)}>View profile</Link>}>
          {`Every paper is approved. They're on Finance › Payroll as ${hired} from ${dayWords(c.joining)}.`}
        </Banner>
      )}
      {!hired && view.stage === "active" && (
        <Banner tone="good" title={`${name} is Active`}>
          Every paper is approved. They&rsquo;re paid by the hour, so they aren&rsquo;t on the monthly Payroll.
        </Banner>
      )}
      {view.stage === "expired" && (
        <Banner tone="error" title="The invitation expired">
          {`The joining day, ${dayWords(c.joining)}, passed before every paper was approved. Edit sets a new joining day.`}
        </Banner>
      )}
      {view.stage === "invited" && <Banner tone="info">{`Invited ${momentWords(c.invitedAt)}. They haven't opened the invitation yet.`}</Banner>}

      <div className="[container-type:inline-size]">
        <div className="grid grid-cols-1 gap-8 [@container(min-width:880px)]:grid-cols-[296px_minmax(0,1fr)]">
          <nav aria-label="Verification steps">
            <ol className="m-0 flex list-none flex-col gap-2 rounded-xl border border-solid border-border-subtle bg-bg-surface p-3">
              {steps.map((s, i) => {
                const on = s === step;
                const st = view.papers[s];
                return (
                  <li key={s}>
                    <button
                      type="button"
                      aria-current={on ? "step" : undefined}
                      onClick={() => {
                        setPicked(s);
                        setEditingPay(false);
                      }}
                      className={cn(
                        "flex w-full cursor-pointer items-center gap-4 rounded-lg px-4 py-4 text-left outline-none focus-visible:ring-2 focus-visible:ring-border-focus",
                        on ? "bg-bg-brand-subtle" : "hover:bg-bg-subtle",
                        TAP,
                      )}
                    >
                      <StepMark state={s === "payment" && st === "submitted" ? "approved" : st} index={i + 1} />
                      <span className="flex min-w-0 flex-1 flex-col">
                        <span className={cn("text-md leading-md", on ? "font-semibold text-text-brand" : "font-medium text-text-primary")}>{STEP_WORD[s]}</span>
                        <span className="text-sm leading-sm text-text-secondary">{stateWord(s, st)}</span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ol>
          </nav>

          <section
            aria-labelledby="paper-title"
            className="flex flex-col gap-8 rounded-xl border border-solid border-border-subtle bg-bg-surface px-8 py-8 [container-type:inline-size]"
          >
            <div className="flex flex-wrap items-center justify-between gap-4">
              <h2 id="paper-title" className="m-0 text-lg font-semibold leading-lg text-text-primary">
                {PANEL_TITLE[step]}
              </h2>
              <Badge tone={STATE_TONE[state]}>{stateWord(step, state)}</Badge>
            </div>

            {state === "waiting" ? (
              <p className="m-0 text-md leading-md text-text-secondary">
                {step === "offer" || step === "kyc"
                  ? `${c.firstName} hasn't opened the invitation yet. This comes as soon as they do.`
                  : `${c.firstName} hasn't sent it yet. It comes here as soon as they do.`}
              </p>
            ) : step === "payment" ? (
              editingPay ? (
                <PaymentEdit c={c} onCancel={() => setEditingPay(false)} onUpdate={updatePayout} />
              ) : (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <p className="m-0 text-sm leading-sm text-text-secondary">Sent {momentWords(sentAt)}. Where IDEEZA pays them; nothing here to approve.</p>
                    <Button
                      type="button"
                      hierarchy="secondary"
                      size="md"
                      className={TAP}
                      iconLeading={<Icon icon={PencilEdit02Icon} size={16} />}
                      onClick={() => setEditingPay(true)}
                    >
                      Edit
                    </Button>
                  </div>
                  <PaymentView p={c.payout} />
                </>
              )
            ) : (
              <>
                {state === "rejected" && decision?.reason && (
                  <Banner tone="error" title={`Rejected ${momentWords(decision.at)}`}>
                    {`${decision.reason} Waiting for ${c.firstName} to send it again.`}
                  </Banner>
                )}
                {state === "approved" && APPROVABLE.has(step) && decision?.state === "approved" && (
                  <Banner tone="good">{`Approved ${momentWords(decision.at)}.`}</Banner>
                )}
                {state === "submitted" && APPROVABLE.has(step) && decision?.state === "rejected" && (
                  <Banner tone="info">{`Sent again after it was rejected for: ${decision.reason ?? "no reason given"}`}</Banner>
                )}
                <PaperBody step={step} c={c} sentAt={sentAt} acceptedAt={openedAt} />
              </>
            )}

            {canDecide && (
              <Decide
                step={step}
                rejected={state === "rejected"}
                last={isLastApproval(view, step)}
                monthly={c.paidType === "Monthly"}
                joining={c.joining}
                noSalary={c.paidType === "Monthly" && !c.salary}
                onReject={() => setRejecting(step)}
                onApprove={() => approve(step)}
              />
            )}
          </section>
        </div>
      </div>

      {rejecting && <RejectDialog step={rejecting} name={c.firstName} onCancel={() => setRejecting(null)} onReject={(reason) => reject(rejecting, reason)} />}
      {editing && rows && (
        <MemberDialog
          target={{ kind: "edit-new", candidate: c }}
          today={today}
          now={now}
          rows={rows.rows}
          onClose={() => setEditing(false)}
          onDone={() => {}}
        />
      )}
    </>
  );
}

function StepMark({ state, index }: { state: PaperState; index: number }) {
  if (state === "approved")
    return (
      <span className="inline-flex shrink-0 text-[color:var(--color-icon-success)]">
        <Icon icon={CheckmarkCircle02Icon} size={24} />
      </span>
    );
  if (state === "rejected")
    return (
      <span className="inline-flex shrink-0 text-[color:var(--color-icon-error)]">
        <Icon icon={CancelCircleIcon} size={24} />
      </span>
    );
  if (state === "submitted")
    return (
      <span className="inline-flex shrink-0 text-[color:var(--color-icon-warning)]">
        <Icon icon={Clock01Icon} size={24} />
      </span>
    );
  return (
    <span
      aria-hidden
      className="inline-flex size-[24px] shrink-0 items-center justify-center rounded-full border border-solid border-border text-xs leading-xs text-text-secondary"
    >
      {index}
    </span>
  );
}

function Decide({
  step,
  rejected,
  last,
  monthly,
  joining,
  noSalary,
  onReject,
  onApprove,
}: {
  step: Step;
  rejected: boolean;
  last: boolean;
  monthly: boolean;
  joining: DayKey;
  /** Paid monthly with no salary set yet: Payroll can't pay them, so the last approval waits. */
  noSalary: boolean;
  onReject: () => void;
  onApprove: () => void;
}) {
  const uid = React.useId();
  const held = last && noSalary ? "Set their salary first: Edit, then Salary Details. Payroll pays them from it." : null;
  return (
    <div className="flex flex-col items-end gap-3 border-0 border-t border-solid border-border-subtle pt-6">
      {last && !held && (
        <p className="m-0 text-right text-sm leading-sm text-text-secondary">
          {monthly
            ? `The last paper: approving it makes them Active and puts them on Payroll from ${dayWords(joining)}.`
            : "The last paper: approving it makes them Active."}
        </p>
      )}
      <div className="flex flex-wrap justify-end gap-6">
        {!rejected && (
          <Button type="button" hierarchy="secondary" size="md" className={TAP} onClick={onReject}>
            Reject
          </Button>
        )}
        <Button
          type="button"
          hierarchy="primary"
          size="md"
          className={cn(TAP, HELD)}
          aria-disabled={held ? true : undefined}
          aria-describedby={held ? `${uid}-held` : undefined}
          onClick={held ? undefined : onApprove}
          aria-label={`Approve the ${STEP_WORD[step]}`}
        >
          Approve
        </Button>
      </div>
      {held && (
        <span id={`${uid}-held`} className="text-right text-sm leading-sm text-text-secondary">
          {held}
        </span>
      )}
    </div>
  );
}

function RejectDialog({ step, name, onCancel, onReject }: { step: Step; name: string; onCancel: () => void; onReject: (reason: string) => void }) {
  const uid = React.useId();
  const [reason, setReason] = React.useState("");
  const [tried, setTried] = React.useState(false);
  const short = reason.trim().length < REASON_MIN;
  const held = short ? `Write the reason in ${REASON_MIN} characters or more.` : null;
  return (
    <ModalFrame
      open
      onClose={onCancel}
      title={`Reject ${STEP_WORD[step]}`}
      description={`${name} is told why and asked to send it again.`}
      size="sm"
      sheet
      footer={
        <div className="flex w-full flex-col items-end gap-3">
          <div className="flex flex-wrap justify-end gap-6">
            <Button type="button" hierarchy="secondary" size="md" className={TAP} onClick={onCancel}>
              Cancel
            </Button>
            <Button
              type="button"
              hierarchy="danger"
              size="md"
              className={cn(TAP, HELD)}
              aria-disabled={held ? true : undefined}
              aria-describedby={held ? `${uid}-held` : undefined}
              onClick={() => {
                setTried(true);
                if (!held) onReject(reason.trim());
              }}
            >
              Reject &amp; Notify Member
            </Button>
          </div>
          {held && (
            <span id={`${uid}-held`} className="text-right text-sm leading-sm text-text-secondary">
              {held}
            </span>
          )}
        </div>
      }
    >
      <div className="flex flex-col gap-6">
        <Field
          label="Rejection Reason"
          htmlFor={`${uid}-reason`}
          error={tried && short ? `Minimum ${REASON_MIN} characters required.` : undefined}
          errorId={`${uid}-err`}
          hint={`Minimum ${REASON_MIN} characters required · ${reason.trim().length} so far`}
          hintId={`${uid}-hint`}
        >
          <Textarea
            id={`${uid}-reason`}
            rows={4}
            value={reason}
            onValueChange={setReason}
            placeholder="Please provide a clear reason for rejection. This will be sent to the member."
            invalid={tried && short}
            aria-describedby={tried && short ? `${uid}-err` : `${uid}-hint`}
          />
        </Field>
        <Banner tone="attention" title="Warning">
          If they don&rsquo;t send it again within 7 days, the invitation is cancelled.
        </Banner>
      </div>
    </ModalFrame>
  );
}

function Loading() {
  return (
    <>
      {TRAIL}
      <div aria-busy="true" aria-label="Loading the papers" className="flex flex-col gap-8">
        <Skeleton className="h-[112px] w-full rounded-xl" />
        <div className="grid grid-cols-1 gap-8 md:grid-cols-[296px_minmax(0,1fr)]">
          <Skeleton className="h-[420px] w-full rounded-xl" />
          <Skeleton className="h-[420px] w-full rounded-xl" />
        </div>
      </div>
    </>
  );
}
