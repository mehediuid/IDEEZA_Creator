"use client";

// Add New Contributor (G07–G12, F29, F33). In the Figma's
// order: Select Role first — until a role is picked only Member (a search
// over the people IDEEZA knows, here the sample freelancers, D1) and a greyed
// Send Invitation show. With a role: Email, Starting Access (View Only · Edit),
// Modules they can work in, Access expires, Invite Link with Copy, and Send
// Invitation. An Owner also gets Splits' Share field and checks (D11), Enable vesting under it
// (vesting-fields.tsx: the share in parts that become theirs over time), and has
// full access with no end date, so those two fields read as locked; a Viewer
// only views. Edit with no module turns the field red and holds Send (G11);
// View Only locks the modules to "All modules · read-only" (G12).
//
// Send writes the row as Invited (contributor-access.ts checkInvite →
// invitedRow, or reinvited for someone whose access ended), through the
// projects store; useStoreWrite keeps the dialog open with the storage-full
// banner when the browser refuses the write. Nothing is emailed: invites are
// recorded and shown (G19, Prototype only); a sample freelancer accepts on
// their own a few seconds later.

import * as React from "react";
import { Copy01Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Banner, Button, ModalFrame, NumberInput, SearchInput, SelectMenu, TextInput, type SelectOption } from "@/components/ideeza";
import { CONTRIBUTOR_ROLES, ROLE_WORD, CONTRIBUTORS_MAX, majorityNote, newContributorId, shareHint } from "@/lib/manual/contributors";
import {
  EMAIL_MAX,
  accessChoicesOf,
  checkInvite,
  dayOf,
  emailProblem,
  invitedRow,
  reinvited,
  startingAccessOf,
  type KnownPerson,
} from "@/lib/manual/contributor-access";
import { maxShareFor } from "@/lib/manual/ownership";
import type { AccessLevel, Contributor, ContributorRole, ModuleId, OwnershipSplit } from "@/lib/manual/p2-types";
import { WRITE_FAILED } from "@/lib/manual/project-header";
import { useManualProjects, type ManualProject } from "@/lib/manual/projects";
import { FREELANCERS, matchesFreelancer } from "@/lib/freelance/people";
import { cn } from "@/lib/utils";
import { useStoreWrite } from "../use-store-write";
import { ModulePicker } from "./module-picker";
import { VestingFields } from "./vesting-fields";
import { rowsOf, type VestingRow } from "@/lib/manual/vesting";
import { Field, LockedField, PersonAvatar } from "./parts";

/** The time a write is stamped with, read when the control is pressed (never during render). */
const stamp = () => Date.now();

/** The people Member and Email can name (the sample freelancers, D1). */
export const KNOWN_PEOPLE: readonly KnownPerson[] = FREELANCERS.map((f) => ({ id: f.id, name: f.name, email: f.email, tone: f.tone }));

const ACCESS_OPTIONS: SelectOption<AccessLevel>[] = [
  { value: "view", label: "View Only" },
  { value: "edit", label: "Edit" },
];
const TAP = "max-md:min-h-[var(--touch-min)] [@media(pointer:coarse)]:min-h-[var(--touch-min)]";

/** Prototype only: a link that opens this project's Contributors tab (nobody else signs in to follow it). */
function inviteLinkOf(project: ManualProject, key: string): string {
  const origin = typeof window === "undefined" ? "" : window.location.origin;
  return `${origin}/projects/${encodeURIComponent(project.slug)}?tab=contributors&k=${key}`;
}

function newKey(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(4));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

export function AddContributorDialog({
  project,
  ownership,
  now,
  onClose,
  announce,
}: {
  project: ManualProject;
  /** `view.ownership`: what an Owner can be given, as Splits' dialog reads it. */
  ownership: OwnershipSplit;
  now: number;
  onClose: () => void;
  announce: (message: string) => void;
}) {
  const { updateProject } = useManualProjects();
  const list = React.useMemo(() => project.contributors ?? [], [project.contributors]);
  const maxShare = maxShareFor(ownership, null);

  const [role, setRole] = React.useState<ContributorRole | null>(null);
  const [member, setMember] = React.useState<KnownPerson | null>(null);
  const [memberQuery, setMemberQuery] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [emailTouched, setEmailTouched] = React.useState(false);
  const [access, setAccess] = React.useState<AccessLevel>("view");
  const [modules, setModules] = React.useState<ModuleId[]>([]);
  const [expires, setExpires] = React.useState("");
  const [share, setShare] = React.useState("");
  const [shareTouched, setShareTouched] = React.useState(false);
  const [vestingOn, setVestingOn] = React.useState(false);
  const [vestingRows, setVestingRows] = React.useState<VestingRow[]>([]);
  const [vestingTouched, setVestingTouched] = React.useState(false);
  const [key] = React.useState(newKey);
  const [copied, setCopied] = React.useState(false);
  const [pending, setPending] = React.useState<Contributor | null>(null);

  const ids = {
    role: React.useId(),
    email: React.useId(),
    emailErr: React.useId(),
    share: React.useId(),
    shareHint: React.useId(),
    modulesLabel: React.useId(),
    modulesMsg: React.useId(),
    expires: React.useId(),
    expiresErr: React.useId(),
    link: React.useId(),
    reason: React.useId(),
  };

  const check = checkInvite(
    { role, email, access, modules, expires, share, vesting: vestingOn ? vestingRows : null },
    { list, people: KNOWN_PEOPLE, now, maxShare, max: CONTRIBUTORS_MAX },
  );
  const errors = check.ok ? {} : check.errors;
  const choices = role ? accessChoicesOf(role) : [];
  const level = choices.includes(access) ? access : choices[0];
  const link = inviteLinkOf(project, key);

  const applied = pending !== null && list.includes(pending);
  const write = useStoreWrite(applied, () => {
    if (pending) announce(`${pending.name} invited as ${ROLE_WORD[pending.role]}.`);
    onClose();
  });

  const pickRole = (r: ContributorRole) => {
    setRole(r);
    setAccess(startingAccessOf(r));
  };

  const pickMember = (p: KnownPerson) => {
    setMember(p);
    setMemberQuery(p.name);
    setEmail(p.email);
    setEmailTouched(true);
  };

  const copy = () => {
    void navigator.clipboard?.writeText(link).then(() => {
      setCopied(true);
      announce("Invite link copied.");
      window.setTimeout(() => setCopied(false), 2000);
    });
  };

  const send = (e: React.FormEvent) => {
    e.preventDefault();
    if (write.saving || !check.ok) return;
    const at = stamp();
    const v = check.value;
    const row = v.target.kind === "again" ? reinvited(v.target.contributor, v, at) : invitedRow(newContributorId(), v, at);
    const next = v.target.kind === "again" ? list.map((c) => (c.id === row.id ? row : c)) : [...list, row];
    write.start();
    updateProject(project.id, { contributors: next });
    setPending(row);
  };

  // A well-formed email that is already on the project says so at once; a malformed one once left.
  // Rule 5: a held Send says why, unless the reason already sits at its field.
  const emailError = emailTouched || (email.trim() !== "" && !emailProblem(email)) ? errors.email : undefined;
  const shareError = shareTouched ? errors.share : undefined;
  const reason = !check.ok
    ? errors.role ??
      (!emailError ? errors.email : undefined) ??
      (!shareError ? errors.share : undefined) ??
      (!vestingTouched ? errors.vesting : undefined) ??
      null
    : null;
  const toggleVesting = () => {
    if (!vestingOn && !vestingRows.length) setVestingRows(rowsOf(undefined, share));
    setVestingOn(!vestingOn);
  };
  const editRows = (rows: VestingRow[]) => {
    setVestingRows(rows);
    setVestingTouched(true);
  };

  const memberMatches = memberQuery.trim() && memberQuery !== member?.name ? FREELANCERS.filter((f) => matchesFreelancer(f, memberQuery)).slice(0, 5) : [];
  const roleOptions: SelectOption<ContributorRole>[] = CONTRIBUTOR_ROLES.map((r) => ({
    value: r,
    label: ROLE_WORD[r],
    ...(r === "coOwner" && maxShare === 0 ? { disabled: true, sub: "You have no share left to give." } : null),
  }));
  const majority = role === "coOwner" ? majorityNote(check.ok ? check.value.name : email, Number(share) || 0) : null;

  return (
    <ModalFrame open onClose={() => !write.saving && onClose()} title="Add New Contributor" size="sm">
      <form onSubmit={send} noValidate className="flex flex-col gap-8">
        {write.failed && <Banner tone="error">{WRITE_FAILED}</Banner>}

        <SelectMenu<ContributorRole>
          id={ids.role}
          label="Select Role"
          placeholder="Select A Role"
          value={role}
          onChange={pickRole}
          options={roleOptions}
        />

        {!role ? (
          <Field label="Member" htmlFor={`${ids.email}-member`}>
            <SearchInput
              id={`${ids.email}-member`}
              value={memberQuery}
              onValueChange={(q) => {
                setMemberQuery(q);
                if (member && q !== member.name) setMember(null);
              }}
              onClear={() => {
                setMemberQuery("");
                setMember(null);
              }}
              placeholder="Search member"
              autoComplete="off"
            />
            {memberMatches.length > 0 && (
              <ul className="m-0 flex list-none flex-col gap-1 rounded-xl border border-solid border-border-subtle p-2">
                {memberMatches.map((f) => (
                  <li key={f.id}>
                    <button
                      type="button"
                      onClick={() => pickMember({ id: f.id, name: f.name, email: f.email, tone: f.tone })}
                      className={cn(
                        "flex w-full items-center gap-4 rounded-md px-4 py-3 text-left outline-none hover:bg-bg-subtle focus-visible:ring-2 focus-visible:ring-border-focus",
                        TAP,
                      )}
                    >
                      <PersonAvatar c={f} size="sm" />
                      <span className="min-w-0">
                        <span className="block truncate text-md font-medium leading-md text-text-primary">{f.name}</span>
                        <span className="block truncate text-sm leading-sm text-text-secondary">
                          {f.role} · {f.email}
                        </span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </Field>
        ) : (
          <>
            <Field label="Email" htmlFor={ids.email} error={emailError} errorId={ids.emailErr}>
              <TextInput
                id={ids.email}
                size="lg"
                type="email"
                value={email}
                onValueChange={(v) => {
                  setEmail(v);
                  if (member && v.trim().toLowerCase() !== member.email) setMember(null);
                }}
                onBlur={() => setEmailTouched(true)}
                placeholder="e.g. name@example.com"
                maxLength={EMAIL_MAX}
                autoComplete="off"
                invalid={!!emailError}
                aria-invalid={!!emailError || undefined}
                aria-describedby={emailError ? ids.emailErr : undefined}
              />
            </Field>

            {role === "coOwner" && (
              <Field label="Share (%)" htmlFor={ids.share} error={shareError} errorId={`${ids.share}-err`} hint={shareHint(maxShare, ownership.reserved)} hintId={ids.shareHint}>
                <NumberInput
                  id={ids.share}
                  value={share}
                  onChange={(v) => {
                    setShare(v);
                    // A single part follows the share until the parts are worked on by hand.
                    if (vestingRows.length === 1 && !vestingTouched) setVestingRows([{ ...vestingRows[0], share: v }]);
                  }}
                  onBlur={() => setShareTouched(true)}
                  min={1}
                  max={maxShare}
                  size="lg"
                  stepsWhat="share"
                  ariaDescribedBy={shareError ? `${ids.share}-err` : ids.shareHint}
                />
                {majority && <span className="text-sm leading-sm text-text-secondary">{majority}</span>}
              </Field>
            )}

            {role === "coOwner" && (
              <VestingFields
                on={vestingOn}
                onToggle={toggleVesting}
                rows={vestingRows}
                onRows={editRows}
                share={Number.isInteger(Number(share)) && Number(share) > 0 ? Number(share) : 0}
                from={now}
                now={now}
                showError={vestingTouched}
              />
            )}

            {role === "coOwner" ? (
              <LockedField label="Starting Access" value="Full" hint="An Owner has full access to every module." />
            ) : role === "viewer" ? (
              <LockedField label="Starting Access" value="View Only" hint="A Viewer only views." />
            ) : (
              <SelectMenu<AccessLevel> label="Starting Access" placeholder="Choose access" value={level ?? null} onChange={setAccess} options={ACCESS_OPTIONS} />
            )}

            {level === "edit" ? (
              <Field
                label="Modules they can work in"
                labelId={ids.modulesLabel}
                error={errors.modules}
                errorId={ids.modulesMsg}
                hint="View access opens every module. Edit access only unlocks the modules you tick here."
                hintId={ids.modulesMsg}
              >
                <ModulePicker value={modules} onChange={setModules} labelId={ids.modulesLabel} describedBy={ids.modulesMsg} invalid={!!errors.modules} />
              </Field>
            ) : (
              <LockedField
                label="Modules they can work in"
                value={role === "coOwner" ? "All modules · full access" : "All modules · read-only"}
                hint={
                  role === "coOwner"
                    ? "An Owner works in every module."
                    : role === "viewer"
                      ? "View access opens every module."
                      : "View access opens every module — switch Starting Access to Edit to pick a scope."
                }
              />
            )}

            {role !== "coOwner" && (
              <Field label="Access expires" htmlFor={ids.expires} error={errors.expires} errorId={ids.expiresErr} hint="Leave it empty for no end date.">
                <TextInput
                  id={ids.expires}
                  size="lg"
                  type="date"
                  value={expires}
                  min={dayOf(now + 86_400_000)}
                  onValueChange={setExpires}
                  invalid={!!errors.expires}
                  aria-invalid={!!errors.expires || undefined}
                  aria-describedby={errors.expires ? ids.expiresErr : undefined}
                />
              </Field>
            )}

            {/* F29: the Figma labels this field "Access expires"; it is the invite link. */}
            <Field label="Invite Link" htmlFor={ids.link}>
              <div className="flex items-center gap-4">
                <TextInput id={ids.link} size="lg" value={link} readOnly containerClassName="min-w-0 flex-1" onFocus={(e) => e.currentTarget.select()} />
                <Button type="button" hierarchy="secondary" size="lg" className={TAP} iconLeading={<Icon icon={Copy01Icon} size={16} />} onClick={copy}>
                  {copied ? "Copied" : "Copy"}
                </Button>
              </div>
            </Field>
          </>
        )}

        <div className="flex flex-col gap-2">
          <Button
            type="submit"
            hierarchy="primary"
            size="lg"
            className={cn("w-full", TAP)}
            disabled={!check.ok || write.saving}
            aria-describedby={reason ? ids.reason : undefined}
          >
            {write.saving ? "Sending…" : "Send Invitation"}
          </Button>
          {reason && (
            <span id={ids.reason} className="text-center text-sm leading-sm text-text-secondary">
              {reason}
            </span>
          )}
        </div>
      </form>
    </ModalFrame>
  );
}
