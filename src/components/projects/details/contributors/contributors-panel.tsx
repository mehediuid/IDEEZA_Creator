"use client";

// The project page's Contributors tab for its owner (G01–G19; D10, D11): who
// has access to this project, and how much. In the Figma's order: the
// sub-tabs All · Requests · Active · Ended with counts (G03), the "n pending ·
// Freelancers awaiting access approval" banner with Review requests (G04),
// search and + Add Contributor (G01), then one table — Name, Role, Access,
// Ownership, Status, ⋮ (G05, F31, G18) — ten rows a page, or the empty state
// (G02). Each row's ⋮ (G06, F34): Manage access, Downgrade to view only,
// Revoke access, Remove contributor, each confirmed in the Figma's words
// (G15–G17), the ones that don't apply greyed with why.
//
// One list of people (D11): these are the rows Earn › Money › Splits reads for
// the shares. Kept from the Team tab this replaces: Message on a row for
// someone on the team, Team conversation, and the plan's contributors note.
//
// Every write goes through the projects store (updateProject with the whole
// list, from contributor-access.ts's pure changes); a sold-in-full project
// (`can(…, view.canCtx)`) refuses each one, greyed with the reason.

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { PlusSignIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Badge, Banner, Button, ConfirmDialog, SearchInput, type MenuItem } from "@/components/ideeza";
import { ContributorsPlanNote } from "@/components/projects/project-limit";
import { usePaged, Pager } from "@/components/freelance/kit";
import { ROLE_WORD, removedMessage, teamOf } from "@/lib/manual/contributors";
import {
  declined,
  downgradeBlock,
  downgraded,
  firstName,
  granted,
  holdsShare,
  inTab,
  matchesContributor,
  modulesOf,
  moduleInLine,
  newestFirst,
  onProject,
  requestsOf,
  revokeBlock,
  revoked,
  tabCounts,
  type ContributorTab,
} from "@/lib/manual/contributor-access";
import type { Contributor, ModuleId } from "@/lib/manual/p2-types";
import { can } from "@/lib/manual/permissions";
import { useManualProjects } from "@/lib/manual/projects";
import { startHref } from "@/lib/messages/links";
import { ME } from "@/lib/messages/types";
import { cn } from "@/lib/utils";
import type { SlotProps } from "../slots";
import { AddContributorDialog } from "./add-contributor-dialog";
import { ContributorsTable } from "./contributors-table";
import { ManageAccessDrawer } from "./manage-access-drawer";
import { PHONE_TAP, SubTabs } from "./parts";
import { RequestsDrawer } from "./requests-drawer";
import { useSampleAccepts } from "./use-contributors";

/** The time a write is stamped with, read when the control is pressed (never during render). */
const stamp = () => Date.now();

const HEADS = ["Name", "Role", "Access", "Ownership", "Status"] as const;
const LOCKED = "This project is sold in full, so who has access can't change.";
const QUIET_LINK =
  "inline-flex min-h-[24px] items-center self-start rounded-sm text-md font-medium leading-md text-text-brand outline-none hover:text-text-brand-hover focus-visible:ring-2 focus-visible:ring-border-focus";

type Confirm = { kind: "downgrade" | "revoke" | "remove"; id: string };

/** "schematic or PCB Design" — the modules a downgrade takes away, in the Figma's sentence. */
function filesLine(c: Contributor): string {
  const names = modulesOf(c).map(moduleInLine);
  if (!names.length || names.length > 3) return "their editable modules";
  if (names.length === 1) return `${names[0]} files`;
  return `${names.slice(0, -1).join(", ")} or ${names[names.length - 1]} files`;
}

export function ContributorsPanel({ project, view, viewer, now, announce }: SlotProps) {
  const router = useRouter();
  const { updateProject } = useManualProjects();
  const list = React.useMemo(() => project.contributors ?? [], [project.contributors]);
  const canInvite = can(viewer, "people.invite", view.canCtx);
  const locked = !can(viewer, "people.manage", view.canCtx);
  useSampleAccepts(project.id, list, !locked);

  const [tab, setTab] = React.useState<ContributorTab>("all");
  const [query, setQuery] = React.useState("");
  const [adding, setAdding] = React.useState(false);
  const [managing, setManaging] = React.useState<string | null>(null);
  const [requestsOpen, setRequestsOpen] = React.useState(false);
  const [confirm, setConfirm] = React.useState<Confirm | null>(null);
  const listId = React.useId();
  const lockId = React.useId();

  const counts = tabCounts(list, now);
  const requests = requestsOf(list);
  const team = teamOf(list, now);
  const teamIds = new Set(team.map((t) => t.id));
  const rows = newestFirst(list.filter((c) => inTab(c, tab, now) && matchesContributor(c, query, ROLE_WORD[c.role])));
  const { page, setPage, pageCount, pageRows } = usePaged(rows, `${tab}|${query}`);
  const managed = managing ? (list.find((c) => c.id === managing) ?? null) : null;
  const confirming = confirm ? (list.find((c) => c.id === confirm.id) ?? null) : null;

  const writeList = (next: Contributor[]) => updateProject(project.id, { contributors: next });
  const writeRow = (row: Contributor) => writeList(list.map((c) => (c.id === row.id ? row : c)));

  const grant = (c: Contributor, modules: ModuleId[]) => {
    const access = c.wantedAccess ?? "view";
    writeRow(granted(c, { access, modules }, stamp()));
    announce(`${c.name} now has ${access} access.`);
  };
  const decline = (c: Contributor) => {
    writeRow(declined(c, stamp()));
    announce(`${c.name}'s request is declined.`);
  };
  const grantAll = (ticks: Readonly<Record<string, ModuleId[]>>) => {
    const at = stamp();
    writeList(list.map((c) => (c.status === "requested" ? granted(c, { access: c.wantedAccess ?? "view", modules: ticks[c.id] ?? c.wanted ?? [] }, at) : c)));
    setRequestsOpen(false);
    announce(`${requests.length === 1 ? "1 request" : `${requests.length} requests`} granted.`);
  };
  const declineAll = () => {
    const at = stamp();
    writeList(list.map((c) => (c.status === "requested" ? declined(c, at) : c)));
    setRequestsOpen(false);
    announce(`${requests.length === 1 ? "1 request" : `${requests.length} requests`} declined.`);
  };

  const runConfirm = () => {
    if (!confirm || !confirming) return setConfirm(null);
    const at = stamp();
    if (confirm.kind === "downgrade") {
      writeRow(downgraded(confirming, at));
      announce(`${confirming.name} now views only.`);
    } else if (confirm.kind === "revoke") {
      writeRow(revoked(confirming, at));
      setManaging(null);
      announce(`${confirming.name}'s access is revoked.`);
    } else {
      writeList(list.filter((c) => c.id !== confirming.id));
      setManaging(null);
      announce(removedMessage(confirming));
    }
    setConfirm(null);
  };

  const menuOf = (c: Contributor): MenuItem[] => {
    const down = locked ? LOCKED : downgradeBlock(c, now);
    const rev = locked ? LOCKED : revokeBlock(c, now);
    return [
      { id: "manage", label: "Manage access", onSelect: () => setManaging(c.id) },
      ...(teamIds.has(c.id)
        ? [
            {
              id: "message",
              label: "Message",
              onSelect: () => router.push(startHref({ kind: "direct", to: c.id, projectId: project.id, about: { kind: "team" } }, ME)),
            },
          ]
        : []),
      { id: "downgrade", label: "Downgrade to view only", disabled: !!down, hint: down ?? undefined, onSelect: () => setConfirm({ kind: "downgrade", id: c.id }) },
      { id: "revoke", label: "Revoke access", danger: true, disabled: !!rev, hint: rev ?? undefined, onSelect: () => setConfirm({ kind: "revoke", id: c.id }) },
      {
        id: "remove",
        label: "Remove contributor",
        danger: true,
        disabled: locked,
        hint: locked ? LOCKED : undefined,
        onSelect: () => setConfirm({ kind: "remove", id: c.id }),
      },
    ];
  };

  const addButton = (
    <Button
      type="button"
      className={PHONE_TAP}
      iconLeading={<Icon icon={PlusSignIcon} size={16} />}
      aria-disabled={!canInvite || undefined}
      aria-describedby={!canInvite ? lockId : undefined}
      onClick={() => canInvite && setAdding(true)}
    >
      Add Contributor
    </Button>
  );
  const giveBack = (c: Contributor) => (holdsShare(c) ? ` Their ${c.share}% comes back to you.` : "");

  return (
    <div className="flex flex-col gap-8">
      <h2 className="sr-only">Contributors</h2>

      {list.length > 0 && <SubTabs active={tab} counts={counts} onSelect={setTab} controls={listId} />}

      {requests.length > 0 && (
        <Banner
          tone="attention"
          action={
            <button
              type="button"
              onClick={() => setRequestsOpen(true)}
              className={cn("rounded-sm outline-none hover:underline focus-visible:ring-2 focus-visible:ring-border-focus", PHONE_TAP)}
            >
              Review requests
            </button>
          }
        >
          <span className="inline-flex flex-wrap items-center gap-3">
            <Badge tone="warning">{requests.length} pending</Badge>
            Freelancers awaiting access approval
          </span>
        </Banner>
      )}

      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-4">
          <SearchInput
            value={query}
            onValueChange={setQuery}
            onClear={() => setQuery("")}
            placeholder="Search..."
            aria-label="Search contributors"
            containerClassName="min-w-[200px] flex-1"
          />
          {addButton}
        </div>
        {!canInvite && (
          <p id={lockId} className="m-0 text-sm leading-sm text-text-secondary">
            {LOCKED}
          </p>
        )}
      </div>

      {list.length === 0 ? (
        <div className="[container-type:inline-size]">
          <div className="overflow-hidden rounded-xl border border-solid border-border">
            <div aria-hidden className="hidden grid-cols-5 bg-bg-subtle [@container(min-width:560px)]:grid">
              {HEADS.map((h) => (
                <span key={h} className="px-[16px] py-[12px] text-sm font-semibold leading-sm text-text-secondary">
                  {h}
                </span>
              ))}
            </div>
            <div className="flex flex-col items-center gap-3 px-8 py-12 text-center">
              <p className="m-0 text-lg font-semibold leading-lg text-text-primary">No contributors yet</p>
              <p className="m-0 max-w-[44ch] text-md leading-md text-text-secondary">Invite a freelancer or share a link to give access to this project.</p>
              <div className="mt-3">{addButton}</div>
              <ContributorsPlanNote count={0} className="mt-2 text-center" />
            </div>
          </div>
        </div>
      ) : rows.length === 0 ? (
        <p id={listId} className="m-0 text-md leading-md text-text-secondary">
          {query.trim() ? `No one matches “${query.trim()}”.` : "Nobody here yet."}
        </p>
      ) : (
        <ContributorsTable id={listId} caption={`People with access to ${project.name}`} rows={pageRows} now={now} menuOf={menuOf} />
      )}

      <Pager page={page} pageCount={pageCount} onChange={setPage} />

      {team.length > 0 && (
        <div className="flex flex-col items-start gap-2">
          <Link href={startHref({ kind: "team", projectId: project.id }, ME)} className={cn(QUIET_LINK, PHONE_TAP)}>
            Team conversation
          </Link>
          <ContributorsPlanNote count={list.filter((c) => onProject(c, now)).length} />
        </div>
      )}

      {adding && (
        <AddContributorDialog
          project={project}
          ownership={view.ownership}
          now={now}
          onClose={() => setAdding(false)}
          announce={announce}
        />
      )}

      <RequestsDrawer
        open={requestsOpen}
        projectName={project.name}
        requests={requests}
        now={now}
        onClose={() => setRequestsOpen(false)}
        onGrant={grant}
        onDecline={decline}
        onGrantAll={grantAll}
        onDeclineAll={declineAll}
      />

      {managed && (
        <ManageAccessDrawer
          key={managed.id}
          project={project}
          contributor={managed}
          now={now}
          locked={locked}
          covered={confirm !== null}
          onClose={() => setManaging(null)}
          onRevoke={(c) => setConfirm({ kind: "revoke", id: c.id })}
          onRemove={(c) => setConfirm({ kind: "remove", id: c.id })}
          onReviewRequests={() => {
            setManaging(null);
            setRequestsOpen(true);
          }}
          announce={announce}
        />
      )}

      {confirm && confirming && confirm.kind === "revoke" && (
        <ConfirmDialog open title={`Revoke access for ${confirming.name}?`} confirmLabel="Revoke access" onConfirm={runConfirm} onCancel={() => setConfirm(null)}>
          {`They lose edit and view access to ${project.name} immediately. Their comments and history stay on the project. You can invite them again later.${giveBack(confirming)}`}
        </ConfirmDialog>
      )}
      {confirm && confirming && confirm.kind === "remove" && (
        <ConfirmDialog
          open
          title={`Remove ${confirming.name} from this project?`}
          confirmLabel="Remove contributor"
          onConfirm={runConfirm}
          onCancel={() => setConfirm(null)}
        >
          {`They are removed from the contributor list and lose all access. Anything they authored stays credited to them. This cannot be undone.${giveBack(confirming)}`}
        </ConfirmDialog>
      )}
      {confirm && confirming && confirm.kind === "downgrade" && (
        <ConfirmDialog
          open
          tone="primary"
          title={`Downgrade ${firstName(confirming.name)} to view only?`}
          confirmLabel="Downgrade access"
          onConfirm={runConfirm}
          onCancel={() => setConfirm(null)}
        >
          {`They keep read access to every module but can no longer change ${filesLine(confirming)}. Any unsaved work in their session is discarded.`}
        </ConfirmDialog>
      )}
    </div>
  );
}
