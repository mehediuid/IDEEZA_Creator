"use client";

// Manage access (G14, F30): the person — name · role · project, their access
// chip — then Access level, Granted, Expires and Last opened; Editable modules
// as ticks (the same 21 as the picker, grouped, counted from the ticks);
// Starting Access and Access expires side by side; the Access activity
// timeline; "Remove contributor from this project"; Revoke access · Save
// changes.
//
// What can change follows the row (contributor-access.ts canManage): an
// Owner has full access and no end date (their share is Splits'), a request
// is answered in the Access Request drawer, and a declined or revoked person
// is invited again from Add Contributor — those rows read the facts and the
// timeline only. Save changes waits until something changed, and Edit with no
// module holds it with G11's message.

import * as React from "react";
import Link from "next/link";
import { Tick02Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Badge, Banner, Button, Drawer, SelectMenu, Tag, TextInput, type SelectOption } from "@/components/ideeza";
import { ROLE_WORD, savedMessage } from "@/lib/manual/contributors";
import {
  MODULES,
  MODULE_GROUPS,
  MODULES_REQUIRED,
  accessChipOf,
  accessChoicesOf,
  accessLevelText,
  accessOf,
  activityOf,
  canManage,
  dayOf,
  expiresAtOf,
  expiresProblem,
  expiresText,
  grantedText,
  lastOpenedText,
  managed,
  modulesOf,
  revokeBlock,
  statusOf,
  toggleModule,
} from "@/lib/manual/contributor-access";
import { earnHref } from "@/lib/manual/earn-route";
import type { AccessLevel, Contributor, ModuleId } from "@/lib/manual/p2-types";
import { WRITE_FAILED } from "@/lib/manual/project-header";
import { useManualProjects, type ManualProject } from "@/lib/manual/projects";
import { useStoreWrite } from "../use-store-write";
import { PersonAvatar, PHONE_TAP, StatusChip } from "./parts";

/** The time a write is stamped with, read when the control is pressed (never during render). */
const stamp = () => Date.now();

const ACCESS_OPTIONS: SelectOption<AccessLevel>[] = [
  { value: "view", label: "View Only" },
  { value: "edit", label: "Edit" },
];

export function ManageAccessDrawer({
  project,
  contributor: c,
  now,
  locked,
  covered,
  onClose,
  onRevoke,
  onRemove,
  onReviewRequests,
  announce,
}: {
  project: ManualProject;
  contributor: Contributor;
  now: number;
  /** The project is sold in full: nothing about its people changes (the lock). */
  locked: boolean;
  covered?: boolean;
  onClose: () => void;
  onRevoke: (c: Contributor) => void;
  onRemove: (c: Contributor) => void;
  onReviewRequests: () => void;
  announce: (message: string) => void;
}) {
  const { updateProject } = useManualProjects();
  const list = project.contributors ?? [];
  const editable = canManage(c, now) && !locked;
  const choices = accessChoicesOf(c.role);
  const level = accessOf(c);

  const [access, setAccess] = React.useState<AccessLevel>(level === "edit" ? "edit" : "view");
  const [ticks, setTicks] = React.useState<ModuleId[]>(modulesOf(c));
  const [day, setDay] = React.useState(c.expiresAt !== undefined && c.role !== "coOwner" ? dayOf(c.expiresAt) : "");
  const [pending, setPending] = React.useState<Contributor | null>(null);
  const uid = React.useId();

  const expiresError = expiresProblem(day, now);
  const next = managed(c, { access, modules: ticks, expiresAt: day ? (expiresAtOf(day) ?? null) : null }, now);
  const changed = next !== c;
  const noModules = access === "edit" && ticks.length === 0;
  const status = statusOf(c, now);
  const chip = accessChipOf(c, now);
  const granted = grantedText(c);
  const opened = lastOpenedText(c, now);
  const activity = activityOf(c, now);
  const revokeWhy = locked ? "This project is sold in full." : revokeBlock(c, now);

  const applied = pending !== null && list.includes(pending);
  const write = useStoreWrite(applied, () => {
    if (pending) announce(savedMessage(pending));
    onClose();
  });

  const save = () => {
    if (!changed || noModules || expiresError || write.saving) return;
    const at = stamp();
    const row = managed(c, { access, modules: ticks, expiresAt: day ? (expiresAtOf(day) ?? null) : null }, at);
    write.start();
    updateProject(project.id, { contributors: list.map((x) => (x.id === c.id ? row : x)) });
    setPending(row);
  };

  const facts: [string, string][] = [
    ["Access level", accessLevelText(c)],
    ...(granted ? ([["Granted", granted]] as [string, string][]) : []),
    ["Expires", expiresText(c, now)],
    ...(opened ? ([["Last opened", opened]] as [string, string][]) : []),
  ];

  return (
    <Drawer
      open
      onClose={() => !write.saving && onClose()}
      covered={covered}
      title="Manage access"
      description={`${c.name} · ${ROLE_WORD[c.role]} · ${project.name}`}
      footer={
        revokeWhy === null || editable ? (
          <div className="flex flex-wrap items-center justify-end gap-4">
            {revokeWhy === null && (
              <Button type="button" hierarchy="secondary" className={PHONE_TAP} onClick={() => onRevoke(c)}>
                Revoke access
              </Button>
            )}
            {editable && (
              <Button type="button" className={PHONE_TAP} disabled={!changed || noModules || !!expiresError || write.saving} onClick={save}>
                {write.saving ? "Saving…" : "Save changes"}
              </Button>
            )}
          </div>
        ) : undefined
      }
    >
      <div className="flex flex-col gap-8">
        {write.failed && <Banner tone="error">{WRITE_FAILED}</Banner>}

        <section aria-label="Their access" className="flex flex-col gap-5">
          <div className="flex items-center gap-4">
            <PersonAvatar c={c} size="md" />
            <span className="min-w-0 flex-1 truncate text-lg font-semibold leading-lg text-text-primary">{c.name}</span>
            {chip ? <Badge tone="success">{chip}</Badge> : <StatusChip status={status} />}
          </div>
          <dl className="m-0 flex flex-col gap-3">
            {facts.map(([k, v]) => (
              <div key={k} className="flex items-baseline justify-between gap-6">
                <dt className="text-md leading-md text-text-primary">{k}</dt>
                <dd className="m-0 text-right text-md leading-md text-text-secondary">{v}</dd>
              </div>
            ))}
          </dl>
        </section>

        {c.role === "coOwner" && (
          <p className="m-0 border-t border-solid border-border-subtle pt-6 text-md leading-md text-text-secondary">
            An Owner has full access to every module, with no end date. Their share is in{" "}
            <Link href={`${earnHref(project.id, "splits")}`} className="font-medium text-text-brand hover:text-text-brand-hover">
              Earn › Money › Splits
            </Link>
            .
          </p>
        )}

        {status === "requested" && !editable && (
          <div className="flex flex-col items-start gap-3 border-t border-solid border-border-subtle pt-6">
            <p className="m-0 text-md leading-md text-text-secondary">They asked for access. Answer them in Review requests.</p>
            <Button type="button" hierarchy="secondary" size="sm" className={PHONE_TAP} onClick={onReviewRequests}>
              Review requests
            </Button>
          </div>
        )}

        {editable && (
          <section aria-label="Change their access" className="flex flex-col gap-6 border-t border-solid border-border-subtle pt-6">
            <div className="flex flex-col gap-3">
              <span className="text-md font-medium leading-md text-text-primary">
                Editable modules
              </span>
              {access === "edit" ? (
                <>
                  {MODULE_GROUPS.map((g) => (
                    <div key={g.id} role="group" aria-label={g.label} className="flex flex-col gap-2">
                      <span className={g.id === "restricted" ? "text-sm leading-sm text-text-warning" : "text-sm leading-sm text-text-tertiary"}>{g.label}</span>
                      <div className="flex flex-wrap gap-2">
                        {MODULES.filter((m) => m.group === g.id).map((m) => {
                          const on = ticks.includes(m.id);
                          return (
                            <Tag
                              key={m.id}
                              size="sm"
                              selected={on}
                              icon={on ? <Icon icon={Tick02Icon} size={12} /> : undefined}
                              onClick={() => setTicks((t) => toggleModule(t, m.id))}
                            >
                              {m.label}
                            </Tag>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                  {noModules ? (
                    <span role="alert" className="text-sm leading-sm text-[color:var(--color-input-error-text)]">
                      {MODULES_REQUIRED}
                    </span>
                  ) : (
                    <span className="text-sm leading-sm text-text-secondary">
                      {ticks.length} {ticks.length === 1 ? "module" : "modules"} editable
                    </span>
                  )}
                </>
              ) : (
                <span className="text-sm leading-sm text-text-secondary">
                  {choices.includes("edit")
                    ? "View access opens every module — switch Starting Access to Edit to pick a scope."
                    : "A Viewer only views: every module, read-only."}
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
              {choices.length > 1 ? (
                <SelectMenu<AccessLevel> label="Starting Access" placeholder="Choose access" value={access} onChange={setAccess} options={ACCESS_OPTIONS} />
              ) : (
                <SelectMenu value={null} onChange={() => {}} options={[]} placeholder="View Only" label="Starting Access" disabled />
              )}
              <div className="flex flex-col gap-2">
                <label htmlFor={`${uid}-expires`} className="w-fit text-md leading-md text-[color:var(--color-input-label)]">
                  Access expires
                </label>
                <TextInput
                  id={`${uid}-expires`}
                  size="lg"
                  type="date"
                  value={day}
                  min={dayOf(now + 86_400_000)}
                  onValueChange={setDay}
                  invalid={!!expiresError}
                  aria-invalid={!!expiresError || undefined}
                />
                {expiresError && (
                  <span role="alert" className="text-sm leading-sm text-[color:var(--color-input-error-text)]">
                    {expiresError}
                  </span>
                )}
              </div>
            </div>
          </section>
        )}

        {activity.length > 0 && (
          <section aria-labelledby={`${uid}-activity`} className="flex flex-col gap-4 border-t border-solid border-border-subtle pt-6">
            <h3 id={`${uid}-activity`} className="m-0 text-md font-medium leading-md text-text-primary">
              Access activity
            </h3>
            <ol className="m-0 flex list-none flex-col p-0">
              {activity.map((a, i) => (
                <li key={a.key} className="relative flex gap-4 pb-5 last:pb-0">
                  {i < activity.length - 1 && <span aria-hidden className="absolute bottom-0 left-[3px] top-[14px] w-px bg-border" />}
                  <span aria-hidden className={i === 0 ? "mt-[6px] size-[7px] shrink-0 rounded-full bg-bg-brand" : "mt-[6px] size-[7px] shrink-0 rounded-full bg-border-strong"} />
                  <span className="flex min-w-0 flex-col">
                    <span className="text-md leading-md text-text-primary">{a.text}</span>
                    <span className="text-sm leading-sm text-text-secondary">{a.when}</span>
                  </span>
                </li>
              ))}
            </ol>
          </section>
        )}

        {!locked && (
          <button
            type="button"
            onClick={() => onRemove(c)}
            className="self-start rounded-sm text-md font-medium leading-md text-text-error outline-none hover:brightness-90 focus-visible:ring-2 focus-visible:ring-border-focus max-md:min-h-[var(--touch-min)]"
          >
            Remove contributor from this project
          </button>
        )}
      </div>
    </Drawer>
  );
}
