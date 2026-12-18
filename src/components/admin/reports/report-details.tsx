"use client";

// A report's details (Figma 2531:61454 › Report Details, its Blog · Comment · Project and Message ·
// Profile versions, and the one that shows an appeal): a DS ModalFrame over the list (a bottom sheet on
// a phone), opened by ?report=<id> so Back closes it. One dialog for every source, holding everything
// the Figma's versions show:
// - the source (Source › Project › name, a link to where the admin reads it) and the status;
// - what was reported: its picture, or the comment's or message's words;
// - the facts of the Figma's appeal version — Report ID, the reported profile, the source and its
//   details, the reporting dates, the status and the action taken;
// - every report on it (Reporter's name · Report type · Reporting date · Solved by · Status), the
//   freelance DataTable the other admin pages use; the Figma's ⋮ on each report is left out, as nothing
//   is drawn in it;
// - the appeal, when there is one, with its pictures; Appeal details (to decide it) while it waits;
// - the decisions as the Figma's header button had them: Remove from Newsfeed for what shows on the
//   Newsfeed, Issue warning for a profile or a message, with Deny report beside them.

import * as React from "react";
import Link from "next/link";
import { AvatarLabelGroup, Button, ModalFrame, linkVariants } from "@/components/ideeza";
import { DataTable, Facts, type Column } from "@/components/freelance/kit";
import { PartThumb } from "@/components/manufacturing/kit";
import {
  REMOVABLE,
  SOURCE_WORD,
  actionWords,
  canDo,
  momentWords,
  plural,
  reportStatusOf,
  type AdminReport,
  type OneReport,
  type ReportAction,
  type ReportPerson,
  type ReportTarget,
} from "@/lib/admin/reports";
import { cn } from "@/lib/utils";
import { adminHref } from "../nav";
import { productHref, projectHref } from "../projects/projects-page";
import { FileTiles, FileViewer, StatusBadge } from "./report-parts";

const TAP = "max-md:min-h-[var(--touch-min)] [@media(pointer:coarse)]:min-h-[var(--touch-min)]";
const CAPTION = "text-sm leading-sm text-text-secondary";
const LINK = linkVariants({ color: "brand", size: "md" });

/** Where the admin reads what was reported. */
export function targetHref(t: ReportTarget): string | null {
  if (!t.href) return null;
  if (t.href.kind === "project") return projectHref(t.href.projectId);
  if (t.href.kind === "product") return productHref(t.href.projectId, t.href.productId);
  return userHref(t.href.userId);
}

export const userHref = (id: string) => `${adminHref("users/management")}?user=${encodeURIComponent(id)}`;

function PersonLink({ p }: { p: ReportPerson }) {
  return p.userId ? (
    <Link href={userHref(p.userId)} className={LINK}>
      {p.name}
    </Link>
  ) : (
    <span>{p.name}</span>
  );
}

const moment = (at: number) => {
  const m = momentWords(at);
  return `${m.day}, ${m.time}`;
};

// ── Every report on it ───────────────────────────────────────────────────────

function columnsOf(c: AdminReport): readonly Column<OneReport>[] {
  return [
    {
      key: "by",
      label: "Reporter's name",
      cell: (r) => <AvatarLabelGroup initials={r.by.initials} color={r.by.color} name={r.by.name} supporting={r.by.email ?? undefined} className="max-w-[220px]" />,
    },
    {
      key: "type",
      label: "Report type",
      cell: (r) => (
        <span className="flex max-w-[260px] flex-col gap-1">
          <span>{r.type}</span>
          {r.note && <span className={cn(CAPTION, "[overflow-wrap:anywhere]")}>{`“${r.note}”`}</span>}
        </span>
      ),
    },
    {
      key: "at",
      label: "Reporting date",
      cell: (r) => {
        const m = momentWords(r.at);
        return (
          <span className="flex flex-col gap-1">
            <span className="whitespace-nowrap">{m.day}</span>
            <span className={CAPTION}>{m.time}</span>
          </span>
        );
      },
    },
    { key: "solved", label: "Solved by", cell: (r) => reportStatusOf(c, r).by ?? <span className="text-text-tertiary">Not yet</span> },
    { key: "status", label: "Status", cell: (r) => <StatusBadge status={reportStatusOf(c, r).status} /> },
  ];
}

// ── What was reported ────────────────────────────────────────────────────────

function Reported({ c }: { c: AdminReport }) {
  const href = targetHref(c.target);
  const name = href ? (
    <Link href={href} className={cn(LINK, "inline [overflow-wrap:anywhere]")}>
      {c.target.name}
    </Link>
  ) : (
    <span className="font-medium text-text-primary [overflow-wrap:anywhere]">{c.target.name}</span>
  );
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-6">
        <div className="flex min-w-0 items-center gap-6">
          {c.target.image && <PartThumb src={c.target.image} size={64} />}
          <div className="flex min-w-0 flex-col gap-2">
            <p className="m-0 text-lg leading-lg text-text-primary">
              <span className="text-text-secondary">{`Source › ${SOURCE_WORD[c.source]} › `}</span>
              {name}
            </p>
            {c.target.context && <p className={cn(CAPTION, "m-0")}>{c.target.context}</p>}
          </div>
        </div>
        <StatusBadge status={c.status} />
      </div>
      {c.target.quote && (
        <figure className="m-0 flex flex-col gap-3 rounded-lg bg-bg-subtle px-6 py-5">
          <figcaption className={CAPTION}>{c.source === "message" ? `${c.owner.name} wrote, in a message` : `${c.owner.name} wrote`}</figcaption>
          <blockquote className="m-0 text-md leading-md text-text-primary [overflow-wrap:anywhere]">{c.target.quote}</blockquote>
        </figure>
      )}
    </div>
  );
}

function FactsOf({ c }: { c: AdminReport }) {
  const first = c.reports[0]!;
  const rows: [React.ReactNode, React.ReactNode][] = [
    ["Report ID", c.id],
    ["Reported profile", <PersonLink key="p" p={c.owner} />],
    ["Report source", SOURCE_WORD[c.source]],
    ["Source details", c.target.context ? `${c.target.name} · ${c.target.context}` : c.target.name],
    ["First reported", moment(first.at)],
    ["Last reported", moment(c.lastAt)],
    ["Status", <StatusBadge key="s" status={c.status} />],
    ["Action", actionWords(c) ?? "None yet"],
  ];
  // Two columns from a wide dialog, one under it.
  return (
    <div className="grid grid-cols-1 gap-5 [@container(min-width:720px)]:grid-cols-2 [@container(min-width:720px)]:gap-x-12">
      <Facts rows={rows.slice(0, 4)} />
      <Facts rows={rows.slice(4)} />
    </div>
  );
}

function AppealBlock({ c }: { c: AdminReport }) {
  const a = c.state.appeal!;
  const [viewer, setViewer] = React.useState<number | null>(null);
  const waiting = !a.decision;
  return (
    <section aria-label="Appeal" className="flex flex-col gap-6 rounded-xl border border-solid border-border px-8 py-6">
      <div className="flex flex-col gap-1">
          <h3 className="m-0 text-md font-semibold leading-md text-text-primary">Appeal</h3>
          <p className={cn(CAPTION, "m-0")}>
            {`${c.owner.name} asked on ${momentWords(a.at).day} to undo ${a.against === "removed" ? "the removal" : "the warning"}. ${
              waiting ? "It waits for you." : `${a.decision!.kind === "approved" ? "Approved" : "Rejected"} on ${momentWords(a.decision!.at).day} by ${a.decision!.by}.`
            }`}
          </p>
      </div>
      <p className="m-0 whitespace-pre-line text-md leading-md text-text-primary">{a.reason}</p>
      <FileTiles files={a.files} onOpen={setViewer} label="attached picture" />
      {viewer !== null && <FileViewer files={a.files} index={viewer} onIndex={setViewer} onClose={() => setViewer(null)} label="Attached picture" />}
    </section>
  );
}

// ── The dialog ───────────────────────────────────────────────────────────────

export function ReportDetails({
  c,
  covered,
  onAction,
  onClose,
}: {
  c: AdminReport;
  covered: boolean;
  onAction: (a: ReportAction) => void;
  onClose: () => void;
}) {
  const content = REMOVABLE.has(c.source);
  const can = (a: ReportAction) => canDo(c, a);
  const buttons: React.ReactNode[] = [];
  if (can("deny"))
    buttons.push(
      <Button key="deny" type="button" hierarchy="secondary" size="md" className={TAP} onClick={() => onAction("deny")}>
        Deny report
      </Button>,
    );
  // The Figma's header button: Remove from Newsfeed for what shows on the Newsfeed, Issue warning for a
  // profile or a message. While an appeal waits, deciding it comes first.
  const appealWaits = c.status === "appealed";
  if (can("warn"))
    buttons.push(
      <Button key="warn" type="button" hierarchy={content || appealWaits ? "secondary" : "primary"} size="md" className={TAP} onClick={() => onAction("warn")}>
        Issue warning
      </Button>,
    );
  if (content && can("remove"))
    buttons.push(
      <Button key="remove" type="button" hierarchy="danger" size="md" className={TAP} onClick={() => onAction("remove")}>
        Remove from Newsfeed
      </Button>,
    );
  if (appealWaits)
    buttons.push(
      <Button key="appeal" type="button" hierarchy="primary" size="md" className={TAP} onClick={() => onAction("appeal")}>
        Appeal details
      </Button>,
    );

  return (
    <ModalFrame
      open
      onClose={onClose}
      covered={covered}
      title="Report details"
      description={`${c.id} · ${plural(c.reports.length, "report")}`}
      size="lg"
      sheet
      footer={buttons.length ? <div className="ml-auto flex flex-wrap items-center justify-end gap-6">{buttons}</div> : undefined}
    >
      <div className="flex flex-col gap-10 [container-type:inline-size]">
        <Reported c={c} />
        <FactsOf c={c} />
        {c.state.appeal && <AppealBlock c={c} />}
        <section aria-label={`Reports (${c.reports.length})`} className="flex flex-col gap-5">
          <h3 className="m-0 text-md font-semibold leading-md text-text-primary">{`Reports (${c.reports.length})`}</h3>
          <DataTable<OneReport> caption={`Reports on ${c.target.name}`} columns={columnsOf(c)} rows={[...c.reports].reverse()} rowKey={(r) => r.id} />
        </section>
      </div>
    </ModalFrame>
  );
}
