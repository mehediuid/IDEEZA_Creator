"use client";

// Members Manage › Settings › Tracking Individual Member › Settings (Figma Super Admin V2 › Settings
// 1595:75895, "Tracking Individual Settings"), in the panel's own parts: one member's own tracking.
// - Breadcrumb Setting › Tracking Individual Member › Settings; the title.
// - The member card: DS Avatar with initials, name, designation, "ID: EMP-0001"; Joining Date, Current
//   Status (Active / In Active), Next promotion Date (their next work anniversary: Finance › Payroll's
//   increments and promotions come on it), Added By; Department (their work: "PCB, 3D Module" or their
//   department), Location (their office), Email.
// - Control Tracking (the tracker on or off for them); "Activity Requirement" with their Daily and Weekly
//   Minimum Requirement (the same menus and Custom dialogs as Activity Setting); App Tracker; Screenshot
//   Frequency.
// - A change counts from today and only for this member (withMemberSettings; what they haven't been given
//   follows Activity Setting), said in a toast with Undo. While Control Tracking is off the rows under it
//   are greyed with why.
// Departures, as decisions: one name, "Member" (the Figma's title and breadcrumb said "Tracking Individual
// Employee" here, "Member" everywhere else); Control Tracking's helper line was App Tracker's, so it says
// its own ("Track this member's time, activity and screenshots"), and Screenshot Frequency's says how often
// (the Figma's was Blur's); "Added By" is "Me", the signed-in Super Admin, as drawn; dates in the panel's
// day form; a member who isn't working here (or a new member not yet Active) shows a DS StateCard.

import * as React from "react";
import Link from "next/link";
import { UserSettings01Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Avatar, Badge, Page, PageHeader, Skeleton, StateCard, buttonVariants } from "@/components/ideeza";
import { PostToastProvider } from "@/components/innovations/toast";
import { Breadcrumb } from "@/components/projects/details/breadcrumb";
import { dayWords } from "@/lib/admin/payroll-actions";
import { workAreaOf, worksOnDay, type StaffMember } from "@/lib/admin/staff";
import { frequencyWords, memberSettingsOn, withMemberSettings, type MemberSettings as Own } from "@/lib/admin/staff-tracking";
import { nextAnniversaryOf, ownSettingsOf, type HoursKind } from "@/lib/admin/members-leave-settings";
import { initialsOf } from "../../finance/payroll/payroll-parts";
import { TAP } from "../../nft/nft-parts";
import { staffStatusOf, useMembersStore, useStaff, useToday } from "../use-members";
import {
  CustomFrequencyDialog,
  CustomHoursDialog,
  FrequencyMenu,
  HoursMenu,
  SETTINGS_HREF,
  SettingCard,
  SettingRow,
  TRACKING_HREF,
  ToggleRow,
  hoursWords,
  useTrackingChange,
} from "./setting-parts";

const TITLE = "Tracking Individual Member";
const TRAIL = <Breadcrumb trail={[{ label: "Setting", href: SETTINGS_HREF }, { label: TITLE, href: TRACKING_HREF }, { label: "Settings" }]} />;
const TRACKING_OFF = "Turn on Control Tracking to change this.";

type Open = { kind: "hours"; which: HoursKind } | { kind: "frequency" } | null;

export function MemberSettings({ memberId }: { memberId: string }) {
  return (
    <PostToastProvider>
      <Page>
        <Settings id={memberId} />
      </Page>
    </PostToastProvider>
  );
}

function Settings({ id }: { id: string }) {
  const today = useToday();
  const staff = useStaff(today);
  const members = useMembersStore();
  const { store, change } = useTrackingChange();
  const [open, setOpen] = React.useState<Open>(null);

  if (!today || !staff || !store || !members.store) return <Loading />;
  const m = staff.byId.get(id);
  if (!m || !worksOnDay(m, today) || members.store.deleted[id]) return <NotFound id={id} />;

  const now = memberSettingsOn(store, id, today);
  const first = m.name.split(" ")[0];
  const set = (patch: Partial<Own>, words: string) =>
    change((s) => withMemberSettings(s, id, today, { ...(ownSettingsOf(s, id, today) ?? { tracking: true }), ...patch }), `${words} for ${m.name} from today.`);
  const held = now.tracking ? null : TRACKING_OFF;
  const status = staffStatusOf(members.store, m, today);

  return (
    <>
      <PageHeader
        breadcrumb={TRAIL}
        title={TITLE}
        description={
          now.own
            ? `${first} has settings of their own; the rest follow Activity Setting.`
            : `${first} follows Activity Setting. A change here counts for ${first} alone, from today.`
        }
      />
      <div className="flex flex-col gap-8">
        <MemberCard m={m} status={status} today={today} />

        <SettingCard label="Control Tracking">
          <ToggleRow
            label="Control Tracking"
            help="Track this member's time, activity and screenshots"
            checked={now.tracking}
            onChange={(on) => set({ tracking: on }, `Control Tracking is ${on ? "on" : "off"}`)}
          />
        </SettingCard>

        <SettingCard title="Activity Requirement">
          <SettingRow
            label="Daily Minimum Requirement"
            help="Control minimum time requirement for daily activity"
            held={held}
            control={
              <HoursMenu
                kind="daily"
                label="Daily Minimum Requirement"
                value={now.dailyMin}
                held={!!held}
                onPick={(n) => set({ dailyMin: n }, `Daily Minimum Requirement is ${hoursWords(n)}`)}
                onCustom={() => setOpen({ kind: "hours", which: "daily" })}
              />
            }
          />
          <SettingRow
            label="Weekly Minimum Requirement"
            help="Control minimum time requirement for weekly activity"
            held={held}
            control={
              <HoursMenu
                kind="weekly"
                label="Weekly Minimum Requirement"
                value={now.weeklyMin}
                held={!!held}
                onPick={(n) => set({ weeklyMin: n }, `Weekly Minimum Requirement is ${hoursWords(n)}`)}
                onCustom={() => setOpen({ kind: "hours", which: "weekly" })}
              />
            }
          />
        </SettingCard>

        <SettingCard label="App Tracker and screenshots">
          <ToggleRow
            label="App Tracker"
            help="Enable app tracker to use app tracker to track activity"
            checked={now.apps}
            held={held}
            onChange={(on) => set({ apps: on }, `App Tracker is ${on ? "on" : "off"}`)}
          />
          <SettingRow
            label="Screenshot Frequency"
            help="How often a screenshot is taken while a member works"
            held={held}
            control={
              <FrequencyMenu
                value={now.frequency}
                held={!!held}
                onPick={(f) => set({ frequency: f }, `Screenshot Frequency is ${frequencyWords(f)}`)}
                onCustom={() => setOpen({ kind: "frequency" })}
              />
            }
          />
        </SettingCard>
      </div>

      {open?.kind === "hours" && (
        <CustomHoursDialog
          kind={open.which}
          onClose={() => setOpen(null)}
          onSet={(n) => {
            const ok =
              open.which === "daily"
                ? set({ dailyMin: n }, `Daily Minimum Requirement is ${hoursWords(n)}`)
                : set({ weeklyMin: n }, `Weekly Minimum Requirement is ${hoursWords(n)}`);
            if (ok) setOpen(null);
          }}
        />
      )}
      {open?.kind === "frequency" && (
        <CustomFrequencyDialog
          onClose={() => setOpen(null)}
          onSet={(f) => {
            if (set({ frequency: f }, `Screenshot Frequency is ${frequencyWords(f)}`)) setOpen(null);
          }}
        />
      )}
    </>
  );
}

// ── The member card ──────────────────────────────────────────────────────────

function FactList({ rows, label }: { rows: [string, React.ReactNode][]; label: string }) {
  return (
    <dl aria-label={label} className="m-0 grid grid-cols-[minmax(0,140px)_minmax(0,1fr)] items-center gap-x-8 gap-y-4">
      {rows.map(([k, v]) => (
        <React.Fragment key={k}>
          <dt className="text-md font-medium leading-md text-text-primary">{k}</dt>
          <dd className="m-0 min-w-0 text-md leading-md text-text-secondary [overflow-wrap:anywhere]">{v}</dd>
        </React.Fragment>
      ))}
    </dl>
  );
}

function MemberCard({ m, status, today }: { m: StaffMember; status: string; today: string }) {
  return (
    <section
      aria-label={`${m.name}'s details`}
      className="flex flex-col gap-8 rounded-2xl border border-solid border-border-subtle bg-bg-surface px-8 py-8 xl:flex-row xl:items-start xl:justify-between"
    >
      <div className="flex min-w-0 flex-col gap-4">
        <Avatar initials={initialsOf(m.name)} size="xl" />
        <div className="flex min-w-0 flex-col gap-1">
          <span className="text-xl font-medium leading-xl text-text-primary">{m.name}</span>
          <span className="text-md leading-md text-text-secondary">{m.designation}</span>
          <span className="text-sm leading-sm text-text-primary">
            <span className="font-medium">ID:</span> <span className="tabular-nums">{m.id}</span>
          </span>
        </div>
      </div>
      <div className="flex min-w-0 flex-col gap-8 md:flex-row md:gap-12">
        <FactList
          label="Work"
          rows={[
            ["Joining Date", dayWords(m.joined)],
            ["Current Status", status === "active" ? <Badge tone="success">Active</Badge> : <Badge tone="neutral">In Active</Badge>],
            ["Next promotion Date", dayWords(nextAnniversaryOf(m.joined, today))],
            ["Added By", "Me"],
          ]}
        />
        <div aria-hidden className="hidden w-px self-stretch bg-[color:var(--color-border-subtle)] md:block" />
        <FactList
          label="Contact"
          rows={[
            ["Department", workAreaOf(m)],
            ["Location", m.office],
            ["Email", m.email],
          ]}
        />
      </div>
    </section>
  );
}

function NotFound({ id }: { id: string }) {
  return (
    <>
      <PageHeader breadcrumb={TRAIL} title={TITLE} />
      <div className="flex justify-center py-24">
        <StateCard
          tone="empty"
          icon={<Icon icon={UserSettings01Icon} size={32} />}
          title="This member isn't tracked"
          body={
            id.startsWith("NEW-")
              ? "A new member is tracked once their papers are approved and they're Active."
              : `No one working at IDEEZA today has the ID ${id}. They may have left, or been deleted.`
          }
          action={
            <Link href={TRACKING_HREF} className={buttonVariants({ hierarchy: "secondary", size: "md", className: TAP })}>
              Back to Tracking Individual Member
            </Link>
          }
        />
      </div>
    </>
  );
}

function Loading() {
  return (
    <>
      <PageHeader breadcrumb={TRAIL} title={TITLE} />
      <div aria-busy="true" aria-label="Loading the member's settings" className="flex flex-col gap-8">
        <Skeleton className="h-[180px] w-full rounded-2xl" />
        <Skeleton className="h-[96px] w-full rounded-2xl" />
        <Skeleton className="h-[200px] w-full rounded-2xl" />
        <Skeleton className="h-[200px] w-full rounded-2xl" />
      </div>
    </>
  );
}
