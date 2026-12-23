"use client";

// User Management's dialogs (Figma 1003:17582), drawn with the panel's own parts:
// - Invite user: the Add contributor dialog's fields (contributors/parts Field + LockedField, DS
//   TextInput and SelectMenu), Cancel · Invite at the foot, Invite held with its reason.
// - Remove user account: the Figma's two steps — the reasons as the Messages report dialog's tick rows
//   (messages/choice CheckRow; Other opens a DS Textarea), then what happens with the 30 days said in a
//   DS Banner. Cancel / Back on the left of the danger button, as ConfirmDialog has them.
// - User details: a DS ModalFrame (a bottom sheet on a phone) with the person, the freelance Facts rows,
//   About and Top specialities.
// Deactivate, Reactivate, Restore and Cancel invitation are the DS ConfirmDialog (management-page.tsx).

import * as React from "react";
import { Delete02Icon, HelpCircleIcon } from "@hugeicons/core-free-icons";
import { Avatar, Badge, Banner, Button, IntentBadge, ModalFrame, SelectMenu, TextInput, Textarea, type BadgeTone } from "@/components/ideeza";
import { Facts } from "@/components/freelance/kit";
import { CheckRow } from "@/components/messages/choice";
import { Field, LockedField } from "@/components/projects/details/contributors/parts";
import { addDays, type DayKey } from "@/lib/blog/date-range";
import {
  EMAIL_MAX,
  EMPTY_INVITE,
  NAME_MAX,
  OTHER_REASON_MAX,
  PLANS,
  REMOVE_HOLD_DAYS,
  REMOVE_REASONS,
  STATUS_WORD,
  dayWords,
  inviteErrors,
  plural,
  reasonsWords,
  statusNoteOf,
  type AdminUser,
  type InviteForm,
  type PlanName,
  type RemoveReason,
} from "@/lib/admin/user-management";
import { cn } from "@/lib/utils";

const TAP = "max-md:min-h-[var(--touch-min)] [@media(pointer:coarse)]:min-h-[var(--touch-min)]";
const HELD = "aria-disabled:cursor-not-allowed aria-disabled:opacity-[var(--opacity-disabled)]";

// ── Status ───────────────────────────────────────────────────────────────────

const TONE: Record<AdminUser["status"], BadgeTone> = { active: "success", inactive: "warning", invited: "brand-outline", removed: "error" };

export function statusWordOf(u: AdminUser): string {
  return u.status === "invited" && u.invite?.expired ? "Invitation expired" : STATUS_WORD[u.status];
}

export function StatusBadge({ u }: { u: AdminUser }) {
  return <Badge tone={u.status === "invited" && u.invite?.expired ? "neutral" : TONE[u.status]}>{statusWordOf(u)}</Badge>;
}

/** The status and, under it, the day that matters (an invitation's end, a removed account's last day). */
export function StatusCell({ u }: { u: AdminUser }) {
  const note = statusNoteOf(u);
  return (
    <span className="inline-flex flex-col items-end gap-2 [@container(min-width:720px)]:items-start">
      <StatusBadge u={u} />
      {note && <span className="max-w-[160px] text-sm leading-sm text-text-secondary">{note}</span>}
    </span>
  );
}

function Foot({ children }: { children: React.ReactNode }) {
  return <div className="ml-auto flex flex-wrap items-center justify-end gap-6">{children}</div>;
}

// ── Invite user ──────────────────────────────────────────────────────────────

const PLAN_OPTIONS = PLANS.map((p) => ({ value: p, label: p }));

export function InviteUserDialog({
  rows,
  today,
  onInvite,
  onClose,
}: {
  rows: readonly AdminUser[];
  today: DayKey;
  /** False when the browser refused the write: the dialog stays open and says so. */
  onInvite: (form: InviteForm) => boolean;
  onClose: () => void;
}) {
  const [form, setForm] = React.useState<InviteForm>(EMPTY_INVITE);
  const [touched, setTouched] = React.useState<Partial<Record<keyof InviteForm, boolean>>>({});
  const [tried, setTried] = React.useState(false);
  const [failed, setFailed] = React.useState(false);
  const id = React.useId();
  const errors = inviteErrors(form, rows, today);
  const ok = Object.keys(errors).length === 0;
  const shown = (k: keyof InviteForm) => (tried || touched[k] ? errors[k as keyof typeof errors] : undefined);
  const set = <K extends keyof InviteForm>(k: K, v: InviteForm[K]) => setForm((f) => ({ ...f, [k]: v }));
  const touch = (k: keyof InviteForm) => setTouched((t) => ({ ...t, [k]: true }));
  const tomorrow = addDays(today, 1);
  // Rule 5: a held Invite says why, unless the reason already sits at its field.
  const firstMissing = !ok ? (Object.entries(errors).find(([k]) => !shown(k as keyof InviteForm))?.[1] ?? null) : null;

  const send = (e: React.FormEvent) => {
    e.preventDefault();
    setTried(true);
    if (!ok) return;
    if (!onInvite(form)) setFailed(true);
  };

  return (
    <ModalFrame open onClose={onClose} title="Invite user" size="sm" sheet>
      <form id={`${id}-form`} onSubmit={send} noValidate className="flex flex-col gap-8">
        {failed && <Banner tone="error">This browser&rsquo;s storage is full, so the invitation wasn&rsquo;t saved.</Banner>}
        <Field label="Name" htmlFor={`${id}-name`} error={shown("name")} errorId={`${id}-name-err`}>
          <TextInput
            id={`${id}-name`}
            size="lg"
            value={form.name}
            onValueChange={(v) => set("name", v)}
            onBlur={() => touch("name")}
            placeholder="Type their name"
            maxLength={NAME_MAX}
            autoComplete="off"
            invalid={!!shown("name")}
            aria-invalid={!!shown("name") || undefined}
            aria-describedby={shown("name") ? `${id}-name-err` : undefined}
          />
        </Field>
        <Field label="Email" htmlFor={`${id}-email`} error={shown("email")} errorId={`${id}-email-err`}>
          <TextInput
            id={`${id}-email`}
            size="lg"
            type="email"
            value={form.email}
            onValueChange={(v) => set("email", v)}
            onBlur={() => touch("email")}
            placeholder="e.g. name@example.com"
            maxLength={EMAIL_MAX}
            autoComplete="off"
            invalid={!!shown("email")}
            aria-invalid={!!shown("email") || undefined}
            aria-describedby={shown("email") ? `${id}-email-err` : undefined}
          />
        </Field>
        <SelectMenu<PlanName>
          id={`${id}-plan`}
          label="Pricing plan"
          placeholder="Pick a plan"
          value={form.plan}
          onChange={(v) => {
            set("plan", v);
            touch("plan");
          }}
          options={PLAN_OPTIONS}
          error={shown("plan")}
          hint="They start on this plan when they join."
        />
        {form.plan === "Free" ? (
          <LockedField label="Plan expiry date" value="No end date" hint="The Free plan doesn't end." />
        ) : (
          <Field
            label="Plan expiry date"
            htmlFor={`${id}-plan-ends`}
            error={shown("planEnds")}
            errorId={`${id}-plan-ends-err`}
            hint="Leave it empty to keep them on this plan until they change it."
          >
            <TextInput
              id={`${id}-plan-ends`}
              size="lg"
              type="date"
              value={form.planEnds}
              min={tomorrow}
              onValueChange={(v) => set("planEnds", v)}
              onBlur={() => touch("planEnds")}
              invalid={!!shown("planEnds")}
              aria-invalid={!!shown("planEnds") || undefined}
              aria-describedby={shown("planEnds") ? `${id}-plan-ends-err` : undefined}
            />
          </Field>
        )}
        <Field
          label="Invitation expiry date"
          htmlFor={`${id}-invite-ends`}
          error={shown("inviteEnds")}
          errorId={`${id}-invite-ends-err`}
          hint="Leave it empty and the invitation doesn't run out."
        >
          <TextInput
            id={`${id}-invite-ends`}
            size="lg"
            type="date"
            value={form.inviteEnds}
            min={tomorrow}
            onValueChange={(v) => set("inviteEnds", v)}
            onBlur={() => touch("inviteEnds")}
            invalid={!!shown("inviteEnds")}
            aria-invalid={!!shown("inviteEnds") || undefined}
            aria-describedby={shown("inviteEnds") ? `${id}-invite-ends-err` : undefined}
          />
        </Field>
        <div className="flex flex-col items-end gap-3">
          <Foot>
            <Button type="button" hierarchy="secondary" size="md" className={TAP} onClick={onClose}>
              Cancel
            </Button>
            <Button
              type="submit"
              hierarchy="primary"
              size="md"
              className={cn(TAP, HELD)}
              aria-disabled={!ok || undefined}
              aria-describedby={firstMissing ? `${id}-reason` : undefined}
            >
              Invite
            </Button>
          </Foot>
          {firstMissing && (
            <span id={`${id}-reason`} className="text-right text-sm leading-sm text-text-secondary">
              {firstMissing}
            </span>
          )}
        </div>
      </form>
    </ModalFrame>
  );
}

// ── Remove user account ──────────────────────────────────────────────────────

/** What the two steps say. User Management removes an account; Service Providers closes one (its menu,
 *  dialog and status say Close), with the same reasons and the same 30 days. */
export type RemoveWords = {
  title: string;
  question: (name: string) => string;
  button: string;
  confirm: string;
  failed: string;
  lead: (name: string) => string;
  /** "Removed for", "Closed for". */
  why: string;
  /** "restore", "reopen". */
  undo: string;
};

export const REMOVE_USER_WORDS: RemoveWords = {
  title: "Remove user account",
  question: (name) => `Why are you removing ${name}'s account? Pick every reason that fits.`,
  button: "Remove user",
  confirm: "Yes, remove this account",
  failed: "This browser's storage is full, so the account wasn't removed.",
  lead: (name) => `${name}'s account is removed with all of their progress, contributors and settings.`,
  why: "Removed for",
  undo: "restore",
};

export function RemoveUserDialog({
  u,
  today,
  onRemove,
  onClose,
  words = REMOVE_USER_WORDS,
}: {
  u: Pick<AdminUser, "name">;
  today: DayKey;
  onRemove: (reasons: RemoveReason[], other: string) => boolean;
  onClose: () => void;
  words?: RemoveWords;
}) {
  const [step, setStep] = React.useState<"why" | "sure">("why");
  const [reasons, setReasons] = React.useState<RemoveReason[]>([]);
  const [other, setOther] = React.useState("");
  const [tried, setTried] = React.useState(false);
  const [failed, setFailed] = React.useState(false);
  const id = React.useId();
  const otherOn = reasons.includes("other");
  const problem = !reasons.length ? "Pick at least one reason." : otherOn && !other.trim() ? "Write the reason for Other." : null;
  const first = u.name.split(/\s+/)[0];
  const purge = dayWords(addDays(today, REMOVE_HOLD_DAYS));
  const tick = (r: RemoveReason, on: boolean) => setReasons((rs) => (on ? [...rs, r] : rs.filter((x) => x !== r)));

  if (step === "why") {
    return (
      <ModalFrame
        open
        onClose={onClose}
        title={words.title}
        description={words.question(u.name)}
        icon={<IntentBadge tone="danger" icon={HelpCircleIcon} />}
        size="sm"
        sheet
        footer={
          <div className="flex w-full flex-col items-end gap-3">
            <Foot>
              <Button type="button" hierarchy="secondary" size="md" className={TAP} onClick={onClose}>
                Cancel
              </Button>
              <Button
                type="button"
                hierarchy="danger"
                size="md"
                className={cn(TAP, HELD)}
                aria-disabled={!!problem || undefined}
                aria-describedby={problem && tried ? `${id}-problem` : undefined}
                onClick={() => {
                  setTried(true);
                  if (!problem) setStep("sure");
                }}
              >
                {words.button}
              </Button>
            </Foot>
          </div>
        }
      >
        <div className="flex flex-col gap-6">
          <fieldset className="m-0 flex flex-col gap-1 border-0 p-0">
            <legend className="sr-only">Reasons for removing the account</legend>
            {REMOVE_REASONS.map(([key, word]) => (
              <CheckRow key={key} checked={reasons.includes(key)} onChange={(on) => tick(key, on)} label={word} />
            ))}
          </fieldset>
          {otherOn && (
            <Textarea
              aria-label="The reason, in your words"
              placeholder="Write the reason"
              value={other}
              onValueChange={setOther}
              maxLength={OTHER_REASON_MAX}
              rows={3}
              invalid={tried && !other.trim()}
              autoFocus
            />
          )}
          {tried && problem && (
            <span id={`${id}-problem`} role="alert" className="text-sm leading-sm text-[color:var(--color-input-error-text)]">
              {problem}
            </span>
          )}
        </div>
      </ModalFrame>
    );
  }

  const why = reasonsWords(reasons, other);
  return (
    <ModalFrame
      open
      onClose={onClose}
      title={words.title}
      role="alertdialog"
      icon={<IntentBadge tone="danger" icon={Delete02Icon} />}
      size="sm"
      sheet
      bodyContinuesHeader
      footer={
        <Foot>
          <Button type="button" hierarchy="secondary" size="md" className={TAP} onClick={() => setStep("why")}>
            Back
          </Button>
          <Button
            type="button"
            hierarchy="danger"
            size="md"
            className={TAP}
            onClick={() => {
              if (!onRemove(reasons, other)) setFailed(true);
            }}
          >
            {words.confirm}
          </Button>
        </Foot>
      }
    >
      <div className="flex flex-col gap-8 pr-4">
        {failed && <Banner tone="error">{words.failed}</Banner>}
        <p className="m-0 text-md leading-md text-text-secondary">{words.lead(u.name)}</p>
        <Banner tone="error" title={`${words.why}: ${why.join(", ")}`}>
          The account is held for {REMOVE_HOLD_DAYS} days first, until {purge}. If {first} gets in touch in that time, you can {words.undo} it from this list. After that it is deleted for good.
        </Banner>
      </div>
    </ModalFrame>
  );
}

// ── User details ─────────────────────────────────────────────────────────────

export function UserDetailsDialog({ u, onClose }: { u: AdminUser; onClose: () => void }) {
  const invited = u.status === "invited";
  const rows: [React.ReactNode, React.ReactNode][] = [
    ["Email", <span key="e" className="[overflow-wrap:anywhere]">{u.email}</span>],
    ["Package plan", u.planEnds ? `${u.plan} · until ${dayWords(u.planEnds)}` : u.plan],
  ];
  if (invited && u.invite) {
    rows.push(["Invitation sent", dayWords(u.invite.sentOn)]);
    rows.push([u.invite.expired ? "Invitation expired" : "Invitation ends", u.invite.ends ? dayWords(u.invite.ends) : "Doesn't run out"]);
  } else {
    rows.push(
      ["User type", u.type],
      ["Created products", u.products.toLocaleString("en-US")],
      ["Created projects", u.projects.toLocaleString("en-US")],
      ["Blog posts", u.blogPosts.toLocaleString("en-US")],
      ["Joining date", u.joined ? dayWords(u.joined) : "—"],
      ["Location", u.location || "—"],
      ["Identity", u.verified ? "Verified" : "Not verified"],
    );
  }
  rows.push(["Status", <StatusBadge key="s" u={u} />]);

  return (
    <ModalFrame open onClose={onClose} title="User details" size="sm" sheet>
      <div className="flex flex-col gap-10">
        <div className="flex flex-col items-center gap-3 text-center">
          <Avatar size="lg" initials={u.initials} color={u.color} />
          <div className="flex flex-col gap-1">
            <span className="text-xl font-semibold leading-xl text-text-primary">{u.name}</span>
            {u.designation && <span className="text-md leading-md text-text-secondary">{u.designation}</span>}
          </div>
          {!invited && (
            <span className="text-sm leading-sm text-text-secondary tabular-nums">
              {plural(u.followers, "follower")} · {u.following.toLocaleString("en-US")} following
            </span>
          )}
        </div>

        {u.removal && (
          <Banner tone="error" title={`Removed on ${dayWords(u.removal.on)}`}>
            For: {reasonsWords(u.removal.reasons, u.removal.other).join(", ")}. It is deleted for good on {dayWords(u.removal.purgeOn)} unless you restore it.
          </Banner>
        )}

        <Facts rows={rows} />

        {!invited && (
          <>
            <section className="flex flex-col gap-4">
              <h3 className="m-0 text-md font-semibold leading-md text-text-primary">About</h3>
              <p className="m-0 whitespace-pre-line rounded-xl bg-bg-subtle px-8 py-6 text-md leading-md text-text-secondary">
                {u.bio || `${u.name.split(/\s+/)[0]} hasn't written an About yet.`}
              </p>
            </section>
            <section className="flex flex-col gap-4">
              <h3 className="m-0 text-md font-semibold leading-md text-text-primary">Top specialities</h3>
              {u.specialities.length ? (
                <dl className="m-0 flex flex-col gap-4 rounded-xl bg-bg-subtle px-8 py-6">
                  {u.specialities.map((s) => (
                    <div key={s.skill} className="flex items-baseline justify-between gap-8">
                      <dt className="text-md leading-md text-text-primary">{s.skill}</dt>
                      <dd className="m-0 whitespace-nowrap text-md leading-md text-text-secondary">{s.years}</dd>
                    </div>
                  ))}
                </dl>
              ) : (
                <p className="m-0 rounded-xl bg-bg-subtle px-8 py-6 text-md leading-md text-text-secondary">None added yet.</p>
              )}
            </section>
          </>
        )}
      </div>
    </ModalFrame>
  );
}
