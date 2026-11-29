"use client";

// The Access Request drawer (G13): every pending request, newest first — the
// person, a Requested chip, what they asked for, when and how ("opened your
// invite link", "from your job post …", "already has view access"), the
// modules they want to work on, their note — with Decline and Grant view
// access / Grant edit access, and Decline all · Grant all in the footer.
//
// An edit request's modules are ticks (all on to start), because only the
// modules you tick stay editable; untick every one and Grant edit access waits
// with G11's message. The Figma's warning ends "and it expires automatically",
// but granting here sets no end date (Manage access does), so that half is left
// out rather than said untrue.
//
// DS Drawer: 550 px from `sm`, the whole screen below it.

import * as React from "react";
import { Tick02Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Banner, Button, Drawer, Tag } from "@/components/ideeza";
import { MODULES_REQUIRED, moduleLabel, requestLineOf, toggleModule } from "@/lib/manual/contributor-access";
import type { Contributor, ModuleId } from "@/lib/manual/p2-types";
import { PersonAvatar, PHONE_TAP, StatusChip } from "./parts";

export function RequestsDrawer({
  open,
  projectName,
  requests,
  now,
  covered,
  onClose,
  onGrant,
  onDecline,
  onGrantAll,
  onDeclineAll,
}: {
  open: boolean;
  projectName: string;
  requests: readonly Contributor[];
  now: number;
  covered?: boolean;
  onClose: () => void;
  onGrant: (c: Contributor, modules: ModuleId[]) => void;
  onDecline: (c: Contributor) => void;
  onGrantAll: (ticks: Readonly<Record<string, ModuleId[]>>) => void;
  onDeclineAll: () => void;
}) {
  // Each edit request's ticks, by row id; a request not touched yet ticks what it asked for.
  const [ticks, setTicks] = React.useState<Record<string, ModuleId[]>>({});
  const ticksOf = (c: Contributor): ModuleId[] => ticks[c.id] ?? c.wanted ?? [];
  const allTicks = Object.fromEntries(requests.map((c) => [c.id, ticksOf(c)]));
  const blocked = requests.some((c) => c.wantedAccess === "edit" && ticksOf(c).length === 0);
  const n = requests.length;

  return (
    <Drawer
      open={open}
      onClose={onClose}
      covered={covered}
      title="Access Request"
      description={`${n} pending ${n === 1 ? "request" : "requests"} · ${projectName}`}
      footer={
        n > 0 ? (
          <div className="flex flex-wrap items-center justify-end gap-4">
            <Button type="button" hierarchy="secondary" className={PHONE_TAP} onClick={onDeclineAll}>
              Decline all
            </Button>
            <Button type="button" className={PHONE_TAP} disabled={blocked} onClick={() => onGrantAll(allTicks)}>
              Grant all
            </Button>
          </div>
        ) : undefined
      }
    >
      {n === 0 ? (
        <p className="m-0 text-md leading-md text-text-secondary">Every request is answered.</p>
      ) : (
        <ul className="m-0 flex list-none flex-col gap-6 p-0">
          {requests.map((c) => {
            const edit = c.wantedAccess === "edit";
            const picked = ticksOf(c);
            const none = edit && picked.length === 0;
            return (
              <li key={c.id} className="flex flex-col gap-5 rounded-xl border border-solid border-border p-6">
                <div className="flex items-center gap-4">
                  <PersonAvatar c={c} size="md" />
                  <span className="min-w-0 flex-1 truncate text-lg font-semibold leading-lg text-text-primary">{c.name}</span>
                  <StatusChip status="requested" />
                </div>
                <p className="m-0 text-md leading-md text-text-secondary">{requestLineOf(c, now)}</p>
                {(c.wanted?.length ?? 0) > 0 && (
                  <div className="flex flex-col gap-3">
                    <span id={`want-${c.id}`} className="text-md font-medium leading-md text-text-primary">
                      Wants to work on
                    </span>
                    <div role={edit ? "group" : undefined} aria-labelledby={`want-${c.id}`} className="flex flex-wrap gap-2">
                      {(c.wanted ?? []).map((id) =>
                        edit ? (
                          <Tag
                            key={id}
                            size="sm"
                            selected={picked.includes(id)}
                            icon={picked.includes(id) ? <Icon icon={Tick02Icon} size={12} /> : undefined}
                            onClick={() => setTicks((t) => ({ ...t, [c.id]: toggleModule(ticksOf(c), id) }))}
                          >
                            {moduleLabel(id)}
                          </Tag>
                        ) : (
                          <Tag key={id} size="sm" selected>
                            {moduleLabel(id)}
                          </Tag>
                        ),
                      )}
                    </div>
                    {none && (
                      <span role="alert" className="text-sm leading-sm text-[color:var(--color-input-error-text)]">
                        {MODULES_REQUIRED}
                      </span>
                    )}
                  </div>
                )}
                {edit && (
                  <Banner tone="attention">Edit access lets them change your source files. Only the modules you tick stay editable.</Banner>
                )}
                {c.requestNote && <p className="m-0 max-w-[62ch] text-md leading-md text-text-primary">“{c.requestNote}”</p>}
                <div className="flex flex-wrap items-center justify-end gap-4">
                  <Button type="button" hierarchy="secondary" className={PHONE_TAP} onClick={() => onDecline(c)}>
                    Decline
                  </Button>
                  <Button type="button" className={PHONE_TAP} disabled={none} onClick={() => onGrant(c, picked)}>
                    {edit ? "Grant edit access" : "Grant view access"}
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </Drawer>
  );
}
