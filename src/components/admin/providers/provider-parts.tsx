"use client";

// Service Provider › Service Providers' parts, drawn with the panel's own parts:
// - StatusBadge / StatusCell: the Figma's five chips on DS Badge tones (Active success, Pending warning,
//   Reopened brand, Suspended error, Closed neutral), the day that matters under it.
// - NameCell: the DS avatar label group with Freelancer / Manufacturer under the name and the verified
//   mark beside it (User Management's).
// - InviteProviderDialog (the Figma's Invite user): User Management's invite form — Name, Email,
//   Service provider type (DS SelectMenu), Invitation expiry date — Cancel · Invite at the foot, Invite
//   held with its reason.
// - ProviderDetails (the Figma's Service provider details): a DS ModalFrame (a bottom sheet on a phone)
//   with the person, their three figures, the freelance Facts rows, About and Top services.
// - CLOSE_WORDS: the Figma's two Remove user account steps, as User Management's dialog, saying Close.

import * as React from "react";
import { CheckmarkBadge01Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Avatar, AvatarLabelGroup, Badge, Banner, Button, ModalFrame, SelectMenu, TextInput, type BadgeTone } from "@/components/ideeza";
import { Facts, Rating } from "@/components/freelance/kit";
import { Field } from "@/components/projects/details/contributors/parts";
import { addDays, type DayKey } from "@/lib/blog/date-range";
import {
  EMAIL_MAX,
  EMPTY_PROVIDER_INVITE,
  KINDS,
  KIND_WORD,
  NAME_MAX,
  STATUS_WORD,
  dayWords,
  inviteErrors,
  moneyWords,
  plural,
  reasonsWords,
  statusNoteOf,
  type ProviderInviteForm,
  type ProviderKind,
  type ProviderStatus,
  type ServiceProvider,
} from "@/lib/admin/service-providers";
import { cn } from "@/lib/utils";
import type { RemoveWords } from "../users/user-dialogs";

const TAP = "max-md:min-h-[var(--touch-min)] [@media(pointer:coarse)]:min-h-[var(--touch-min)]";
const HELD = "aria-disabled:cursor-not-allowed aria-disabled:opacity-[var(--opacity-disabled)]";
export const DASH = <span className="text-text-secondary">—</span>;

// ── Status ───────────────────────────────────────────────────────────────────

const TONE: Record<ProviderStatus, BadgeTone> = { active: "success", pending: "warning", reopened: "brand", suspended: "error", closed: "neutral" };

export function StatusBadge({ p }: { p: Pick<ServiceProvider, "status"> }) {
  return <Badge tone={TONE[p.status]}>{STATUS_WORD[p.status]}</Badge>;
}

/** The status and, under it, the day that matters (applied, an invitation's end, suspended since …). */
export function StatusCell({ p }: { p: ServiceProvider }) {
  const note = statusNoteOf(p);
  return (
    <span className="inline-flex flex-col items-end gap-2 [@container(min-width:720px)]:items-start">
      <StatusBadge p={p} />
      {note && <span className="max-w-[160px] text-sm leading-sm text-text-secondary">{note}</span>}
    </span>
  );
}

function VerifiedMark({ what = "identity verified" }: { what?: string }) {
  return (
    <span className="inline-flex shrink-0 text-[color:var(--color-icon-success)]">
      <Icon icon={CheckmarkBadge01Icon} size={16} />
      <span className="sr-only">, {what}</span>
    </span>
  );
}

export function NameCell({ p }: { p: ServiceProvider }) {
  return (
    <AvatarLabelGroup
      initials={p.initials}
      color={p.color}
      supporting={KIND_WORD[p.kind]}
      name={
        <span className="inline-flex items-center gap-3">
          <span className="truncate">{p.name}</span>
          {p.verified && <VerifiedMark />}
        </span>
      }
      className="min-w-[240px] max-w-[280px]"
    />
  );
}

/** An e-mail that breaks only after its @ ("kevin.lin@" / "example.com"), never mid-word. */
export function EmailWords({ email }: { email: string }) {
  const at = email.indexOf("@");
  if (at < 0) return <span className="[overflow-wrap:anywhere]">{email}</span>;
  return (
    <span>
      <span className="whitespace-nowrap">{email.slice(0, at + 1)}</span>
      <wbr />
      <span className="whitespace-nowrap">{email.slice(at + 1)}</span>
    </span>
  );
}

export function RatingCell({ p }: { p: Pick<ServiceProvider, "rating" | "reviews"> }) {
  if (p.rating === null)
    return (
      <span className="text-text-secondary">
        <span aria-hidden>—</span>
        <span className="sr-only">No rating yet</span>
      </span>
    );
  return <Rating f={{ rating: p.rating, reviews: p.reviews }} compact />;
}

/** Has done work here (an application or invitation hasn't). */
export const hasWorked = (p: Pick<ServiceProvider, "joined" | "applied" | "invite">) => !!p.joined && !p.applied && !p.invite;

// ── Close account (the Figma's Remove user account) ──────────────────────────

export const CLOSE_WORDS: RemoveWords = {
  title: "Close account",
  question: (name) => `Why are you closing ${name}'s account? Pick every reason that fits.`,
  button: "Close account",
  confirm: "Yes, close this account",
  failed: "This browser's storage is full, so the account wasn't closed.",
  lead: (name) => `Once it's closed, ${name} can't sign in, take new work or get paid, and creators no longer find them.`,
  why: "Closed for",
  undo: "reopen",
};

// ── Invite service provider ──────────────────────────────────────────────────

const KIND_OPTIONS = KINDS.map((k) => ({ value: k, label: KIND_WORD[k] }));

function Foot({ children }: { children: React.ReactNode }) {
  return <div className="ml-auto flex flex-wrap items-center justify-end gap-6">{children}</div>;
}

export function InviteProviderDialog({
  rows,
  today,
  onInvite,
  onClose,
}: {
  rows: readonly ServiceProvider[];
  today: DayKey;
  /** False when the browser refused the write: the dialog stays open and says so. */
  onInvite: (form: ProviderInviteForm) => boolean;
  onClose: () => void;
}) {
  const [form, setForm] = React.useState<ProviderInviteForm>(EMPTY_PROVIDER_INVITE);
  const [touched, setTouched] = React.useState<Partial<Record<keyof ProviderInviteForm, boolean>>>({});
  const [tried, setTried] = React.useState(false);
  const [failed, setFailed] = React.useState(false);
  const id = React.useId();
  const errors = inviteErrors(form, rows, today);
  const ok = Object.keys(errors).length === 0;
  const shown = (k: keyof ProviderInviteForm) => (tried || touched[k] ? errors[k] : undefined);
  const set = <K extends keyof ProviderInviteForm>(k: K, v: ProviderInviteForm[K]) => setForm((f) => ({ ...f, [k]: v }));
  const touch = (k: keyof ProviderInviteForm) => setTouched((t) => ({ ...t, [k]: true }));
  // A held Invite says why, unless the reason already sits at its field.
  const firstMissing = !ok ? (Object.entries(errors).find(([k]) => !shown(k as keyof ProviderInviteForm))?.[1] ?? null) : null;

  const send = (e: React.FormEvent) => {
    e.preventDefault();
    setTried(true);
    if (!ok) return;
    if (!onInvite(form)) setFailed(true);
  };

  return (
    <ModalFrame open onClose={onClose} title="Invite service provider" size="sm" sheet>
      <form onSubmit={send} noValidate className="flex flex-col gap-8">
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
        <SelectMenu<ProviderKind>
          id={`${id}-kind`}
          label="Service provider type"
          placeholder="Pick freelancer or manufacturer"
          value={form.kind}
          onChange={(v) => {
            set("kind", v);
            touch("kind");
          }}
          options={KIND_OPTIONS}
          error={shown("kind")}
          hint="What they do for creators on IDEEZA."
        />
        <Field
          label="Invitation expiry date"
          htmlFor={`${id}-ends`}
          error={shown("ends")}
          errorId={`${id}-ends-err`}
          hint="Leave it empty and the invitation doesn't run out."
        >
          <TextInput
            id={`${id}-ends`}
            size="lg"
            type="date"
            value={form.ends}
            min={addDays(today, 1)}
            onValueChange={(v) => set("ends", v)}
            onBlur={() => touch("ends")}
            invalid={!!shown("ends")}
            aria-invalid={!!shown("ends") || undefined}
            aria-describedby={shown("ends") ? `${id}-ends-err` : undefined}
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

// ── Service provider details ─────────────────────────────────────────────────

/** "87 complete orders · ★ 4.9 · 1,840 hours worked" (a manufacturer: "· 98% on time"). */
function Figures({ p }: { p: ServiceProvider }) {
  if (!hasWorked(p)) return null;
  const third = p.kind === "freelancer" ? (p.hours !== null ? `${p.hours.toLocaleString("en-US")} hours worked` : null) : p.onTimePct !== null ? `${p.onTimePct}% on time` : null;
  return (
    <span className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-sm leading-sm text-text-secondary tabular-nums">
      <span>{plural(p.completed, "complete order")}</span>
      <RatingCell p={p} />
      {third && <span>{third}</span>}
    </span>
  );
}

export function ProviderDetails({ p, onClose }: { p: ServiceProvider; onClose: () => void }) {
  const first = p.name.split(/\s+/)[0];
  const rows: [React.ReactNode, React.ReactNode][] = [["E-mail", <span key="e" className="[overflow-wrap:anywhere]">{p.email}</span>]];
  if (p.invite) {
    rows.push(
      ["Service provider type", KIND_WORD[p.kind]],
      ["Invitation sent", dayWords(p.invite.sentOn)],
      [p.invite.expired ? "Invitation ran out" : "Invitation ends", p.invite.ends ? dayWords(p.invite.ends) : "Doesn't run out"],
    );
  } else {
    if (p.employees) rows.push(["Employees", p.employees]);
    rows.push(
      ["Total earning", hasWorked(p) ? moneyWords(p.earned) : "None yet"],
      ["Complete orders", hasWorked(p) ? p.completed.toLocaleString("en-US") : "None yet"],
      [p.applied ? "Applied" : "Joining date", p.applied ? dayWords(p.applied) : p.joined ? dayWords(p.joined) : "—"],
      ["Location", p.location || "—"],
      ["Website", "Not added"],
      ["Blog posts", "None yet"],
      ["User type", p.type],
    );
  }
  rows.push([
    "Status",
    <span key="s" className="inline-flex flex-wrap items-center gap-3">
      <StatusBadge p={p} />
      {statusNoteOf(p) && <span className="text-sm leading-sm text-text-secondary">{statusNoteOf(p)}</span>}
    </span>,
  ]);

  return (
    <ModalFrame open onClose={onClose} title="Service provider details" size="sm" sheet>
      <div className="flex flex-col gap-10">
        <div className="flex flex-col items-center gap-4 text-center">
          <Avatar size="lg" initials={p.initials} color={p.color} />
          <div className="flex flex-col gap-1">
            <span className="inline-flex items-center justify-center gap-3 text-xl font-semibold leading-xl text-text-primary">
              {p.name}
              {p.verified && <VerifiedMark />}
            </span>
            <span className="text-md leading-md text-text-secondary">{KIND_WORD[p.kind]}</span>
          </div>
          <Figures p={p} />
        </div>

        {p.closure && (
          <Banner tone="error" title={p.closure.rejected ? `Application rejected on ${dayWords(p.closure.on)}` : `Closed on ${dayWords(p.closure.on)}`}>
            {p.closure.rejected
              ? `${first} can't work on IDEEZA. The application is deleted for good on ${dayWords(p.closure.purgeOn)}.`
              : `For: ${reasonsWords(p.closure.reasons, p.closure.other).join(", ")}. It is deleted for good on ${dayWords(p.closure.purgeOn)} unless you reopen it.`}
          </Banner>
        )}

        <Facts rows={rows} />

        {!p.invite && (
          <>
            <section className="flex flex-col gap-4">
              <h3 className="m-0 text-md font-semibold leading-md text-text-primary">About</h3>
              <p className="m-0 whitespace-pre-line rounded-xl bg-bg-subtle px-8 py-6 text-md leading-md text-text-secondary">
                {p.about || `${first} hasn't written an About yet.`}
              </p>
            </section>
            <section className="flex flex-col gap-4">
              <h3 className="m-0 text-md font-semibold leading-md text-text-primary">Top services</h3>
              {p.services.length ? (
                <div className="rounded-xl bg-bg-subtle px-8 py-6">
                  <ul role="list" className="m-0 flex list-none flex-col gap-4 p-0">
                    {p.services.map((s) => (
                      <li key={s} className="text-md leading-md text-text-primary">
                        {s}
                      </li>
                    ))}
                  </ul>
                </div>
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
