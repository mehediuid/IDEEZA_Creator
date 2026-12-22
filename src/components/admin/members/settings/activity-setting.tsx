"use client";

// Members Manage › Settings › Activity Setting (Figma Super Admin V2 › Settings 1595:74390, its menus
// 1595:74713 / 1595:74883 / 1595:74551, and the Custom dialogs 1595:75234 / 1595:75053 / 1595:75414), in the
// panel's own parts: how the tracker works for the whole organization.
// - Breadcrumb Setting › Activity Setting; the title.
// - "Activity Requirement": Daily Minimum Requirement (4–12 hr, Custom) and Weekly Minimum Requirement
//   (20–60 hr, Custom), each a value badge opening its menu; Custom opens "Set Custom Daily / Weekly
//   Requirement".
// - The screenshot card: Screenshot Tracking, Screenshot Frequency (the presets, Custom → "Set Custom
//   Screenshot Frequency" with No of Screenshot and Time Interval), Screenshot Blur, Delete Screenshot,
//   Request permission for Instant screenshot request, Show screenshot Notification.
// - Activity, Apps, URL.
// - "Idle Time": Ask Member · Don't Ask Member · Never.
// - A change counts at once, from today (withOrgSettings: the days before keep what was set then), and says
//   itself in a toast with Undo. No Save button, as the Figma.
// Departures, as decisions:
// - The Figma's fifth card "Tacking" held the screenshot card's rows a second time (one frequency even had
//   no value): it's the same settings twice, so it's left out.
// - Idle Time's three are one choice, so they are radio rows (the owner's rule: pick-one is radio), not the
//   Figma's checkboxes.
// - The Daily menu's Custom opens its own dialog, "Set Custom Daily Requirement" (the Figma drew only the
//   Weekly one). Custom asks whole hours, 1 up to a day's 24 or a week's 168; a frequency takes at most one
//   screenshot a minute. What was typed wrong is said under the field.
// - The "Request permission for Instant screenshot request" row is in the card as most frames have it.
// - Helper lines copied from another row are said for their own row: Screenshot Frequency ("How often a
//   screenshot is taken while a member works"), Screenshot Blur ("Blur screenshots for security &
//   privacy"), Activity ("Control tracking activity for whole organization"); "aps" → "apps"; the badge
//   and menu read one way ("1 Shot/ 10 Minutes", "2 Shots/ 10 Minutes").
// - While Screenshot Tracking is off, the screenshot rows under it are greyed with why.

import * as React from "react";
import { Badge, Page, PageHeader, Skeleton } from "@/components/ideeza";
import { PostToastProvider } from "@/components/innovations/toast";
import { Breadcrumb } from "@/components/projects/details/breadcrumb";
import { RadioRow } from "@/components/messages/choice";
import { IDLE_RULES, IDLE_RULE_WORD, frequencyWords, orgSettingsOn, withOrgSettings, type OrgSettings } from "@/lib/admin/staff-tracking";
import type { HoursKind } from "@/lib/admin/members-leave-settings";
import { useToday } from "../use-members";
import {
  CustomFrequencyDialog,
  CustomHoursDialog,
  FrequencyMenu,
  HoursMenu,
  SETTINGS_HREF,
  SettingCard,
  SettingRow,
  ToggleRow,
  hoursWords,
  useTrackingChange,
} from "./setting-parts";

const TITLE = "Activity Setting";
const TRAIL = <Breadcrumb trail={[{ label: "Setting", href: SETTINGS_HREF }, { label: TITLE }]} />;
const META = <Badge tone="neutral">Prototype only</Badge>;
const SHOTS_OFF = "Turn on Screenshot Tracking to change this.";

type Open = { kind: "hours"; which: HoursKind } | { kind: "frequency" } | null;

export function ActivitySetting() {
  return (
    <PostToastProvider>
      <Page>
        <Settings />
      </Page>
    </PostToastProvider>
  );
}

const onOff = (on: boolean) => (on ? "on" : "off");

function Settings() {
  const today = useToday();
  const { store, change } = useTrackingChange();
  const [open, setOpen] = React.useState<Open>(null);
  const id = React.useId();

  if (!today || !store) return <Loading />;
  const org = orgSettingsOn(store, today);
  const set = (patch: Partial<OrgSettings>, words: string) =>
    change((s) => withOrgSettings(s, today, { ...orgSettingsOn(s, today), ...patch }), `${words} from today.`);
  const toggle = (key: keyof OrgSettings, label: string) => (on: boolean) => set({ [key]: on } as Partial<OrgSettings>, `${label} is ${onOff(on)}`);
  const shotsHeld = org.screenshots ? null : SHOTS_OFF;

  return (
    <>
      <PageHeader
        breadcrumb={TRAIL}
        title={TITLE}
        meta={META}
        description="A change counts for every member from today; the days before keep what was set then."
      />
      <div className="flex flex-col gap-8">
        <SettingCard title="Activity Requirement">
          <SettingRow
            label="Daily Minimum Requirement"
            help="Control minimum time requirement for daily activity"
            control={
              <HoursMenu
                kind="daily"
                label="Daily Minimum Requirement"
                value={org.dailyMin}
                onPick={(n) => set({ dailyMin: n }, `Daily Minimum Requirement is ${hoursWords(n)}`)}
                onCustom={() => setOpen({ kind: "hours", which: "daily" })}
              />
            }
          />
          <SettingRow
            label="Weekly Minimum Requirement"
            help="Control minimum time requirement for weekly activity"
            control={
              <HoursMenu
                kind="weekly"
                label="Weekly Minimum Requirement"
                value={org.weeklyMin}
                onPick={(n) => set({ weeklyMin: n }, `Weekly Minimum Requirement is ${hoursWords(n)}`)}
                onCustom={() => setOpen({ kind: "hours", which: "weekly" })}
              />
            }
          />
        </SettingCard>

        <SettingCard label="Screenshots">
          <ToggleRow
            label="Screenshot Tracking"
            help="Control tracking screenshots for whole organization"
            checked={org.screenshots}
            onChange={toggle("screenshots", "Screenshot Tracking")}
          />
          <SettingRow
            label="Screenshot Frequency"
            help="How often a screenshot is taken while a member works"
            held={shotsHeld}
            control={
              <FrequencyMenu
                value={org.frequency}
                held={!!shotsHeld}
                onPick={(f) => set({ frequency: f }, `Screenshot Frequency is ${frequencyWords(f)}`)}
                onCustom={() => setOpen({ kind: "frequency" })}
              />
            }
          />
          <ToggleRow
            label="Screenshot Blur"
            help="Blur screenshots for security & privacy"
            checked={org.blur}
            held={shotsHeld}
            onChange={toggle("blur", "Screenshot Blur")}
          />
          <ToggleRow
            label="Delete Screenshot"
            help="Allow user to delete screenshots"
            checked={org.memberDelete}
            held={shotsHeld}
            onChange={toggle("memberDelete", "Delete Screenshot")}
          />
          <ToggleRow
            label="Request permission for Instant screenshot request"
            help="Allow user to accept/ deny instant screenshot request"
            checked={org.instantRequest}
            held={shotsHeld}
            onChange={toggle("instantRequest", "Request permission for Instant screenshot request")}
          />
          <ToggleRow
            label="Show screenshot Notification"
            help="Allow user to see notification after the screenshot is taken"
            checked={org.shotNotice}
            held={shotsHeld}
            onChange={toggle("shotNotice", "Show screenshot Notification")}
          />
        </SettingCard>

        <SettingCard label="Activity, apps and URLs">
          <ToggleRow
            label="Activity"
            help="Control tracking activity for whole organization"
            checked={org.activity}
            onChange={toggle("activity", "Activity tracking")}
          />
          <ToggleRow label="Apps" help="Control tracking apps for whole organization" checked={org.apps} onChange={toggle("apps", "Apps tracking")} />
          <ToggleRow label="URL" help="Control tracking URLs for whole organization" checked={org.urls} onChange={toggle("urls", "URL tracking")} />
        </SettingCard>

        <SettingCard title="Idle Time">
          {/* relative: the radios' screen-reader inputs stay inside this box. */}
          <fieldset className="relative m-0 flex flex-col gap-1 border-0 px-0 py-4">
            <legend className="sr-only">Idle Time: when a member is idle</legend>
            {IDLE_RULES.map((rule) => (
              <RadioRow
                key={rule}
                name={`${id}-idle`}
                checked={org.idle === rule}
                onChange={() => set({ idle: rule }, `Idle Time: ${IDLE_RULE_WORD[rule]}`)}
                label={IDLE_RULE_WORD[rule]}
              />
            ))}
          </fieldset>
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

function Loading() {
  return (
    <>
      <PageHeader breadcrumb={TRAIL} title={TITLE} meta={META} />
      <div aria-busy="true" aria-label="Loading the settings" className="flex flex-col gap-8">
        {["h-[160px]", "h-[400px]", "h-[240px]", "h-[160px]"].map((h, i) => (
          <Skeleton key={i} className={`w-full rounded-2xl ${h}`} />
        ))}
      </div>
    </>
  );
}
