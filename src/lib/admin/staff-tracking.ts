// Members Manage › Settings: how the tracker works for the whole organization and for one member (Figma
// Super Admin V2 › Members Manage › Settings 1595:74375).
//
// Prototype only. A change counts from the day it's made: the days before keep what was set then (the
// samples ran on the defaults), so a past day's screenshots never change. Defaults: a 7-hour day and a
// 35-hour week, one screenshot every ten minutes, blurred; the tracker records activity, apps and sites.
// Relative imports only (node:test loads this).

import { type DayKey } from "../blog/date-range";

export type IdleRule = "ask" | "dont-ask" | "never";
export const IDLE_RULES: readonly IdleRule[] = ["ask", "dont-ask", "never"];
export const IDLE_RULE_WORD: Record<IdleRule, string> = { ask: "Ask Member", "dont-ask": "Don\u2019t Ask Member", never: "Never" };

/** A screenshot frequency: how many shots in how many minutes. */
export type Frequency = { shots: number; minutes: number };

export const FREQUENCY_PRESETS: readonly { label: string; value: Frequency }[] = [
  { label: "1 Shot/ 10 Minutes", value: { shots: 1, minutes: 10 } },
  { label: "2 Shots/ 10 Minutes", value: { shots: 2, minutes: 10 } },
  { label: "3 Shots/ 10 Minutes", value: { shots: 3, minutes: 10 } },
  { label: "12 Shots/ Hour", value: { shots: 12, minutes: 60 } },
  { label: "20 Shots/ Hour", value: { shots: 20, minutes: 60 } },
];
/** The custom frequency's intervals (minutes). */
export const INTERVALS: readonly { label: string; minutes: number }[] = [
  { label: "Every Minute", minutes: 1 },
  { label: "10 Minutes", minutes: 10 },
  { label: "20 Minutes", minutes: 20 },
  { label: "30 Minutes", minutes: 30 },
  { label: "Every Hour", minutes: 60 },
];

export function frequencyWords(f: Frequency): string {
  const preset = FREQUENCY_PRESETS.find((p) => p.value.shots === f.shots && p.value.minutes === f.minutes);
  if (preset) return preset.label;
  const shots = `${f.shots} ${f.shots === 1 ? "Shot" : "Shots"}`;
  return f.minutes === 60 ? `${shots}/ Hour` : f.minutes === 1 ? `${shots}/ Minute` : `${shots}/ ${f.minutes} Minutes`;
}
/** Shots in every ten minutes, for counting a day's screenshots. */
export const perTenOf = (f: Frequency) => (f.shots * 10) / f.minutes;

/** Hours a day and a week (the menus' choices). */
export const DAILY_HOURS: readonly number[] = [4, 5, 6, 7, 8, 9, 10, 11, 12];
export const WEEKLY_HOURS: readonly number[] = [20, 25, 30, 35, 40, 45, 50, 55, 60];

export type OrgSettings = {
  dailyMin: number;
  weeklyMin: number;
  screenshots: boolean;
  frequency: Frequency;
  blur: boolean;
  memberDelete: boolean;
  instantRequest: boolean;
  shotNotice: boolean;
  activity: boolean;
  apps: boolean;
  urls: boolean;
  idle: IdleRule;
};

export const DEFAULT_SETTINGS: OrgSettings = {
  dailyMin: 7,
  weeklyMin: 35,
  screenshots: true,
  frequency: { shots: 1, minutes: 10 },
  blur: true,
  memberDelete: false,
  instantRequest: false,
  shotNotice: false,
  activity: true,
  apps: true,
  urls: true,
  idle: "ask",
};

/** One member's own settings (unset: the organization's). Tracking off stops the tracker for them. */
export type MemberSettings = { tracking: boolean; dailyMin?: number; weeklyMin?: number; apps?: boolean; frequency?: Frequency };

/** A setting as it stood from a day on. */
type Dated<T> = { from: DayKey; value: T };

export type TrackingStore = {
  v: 1;
  org: Dated<OrgSettings>[];
  members: Record<string, Dated<MemberSettings>[]>;
  /** Screenshots the admin deleted: "<member>:<day>:<slot minute>". */
  deletedShots: string[];
  /** The days someone was deactivated on Members, put on the record when it is read; never kept in it. */
  pauses?: Readonly<Record<string, readonly Pause[]>>;
};

/** Days someone's time isn't tracked because they were deactivated (`to` null: still). */
export type Pause = { from: DayKey; to: DayKey | null };
export const withPauses = (s: TrackingStore, pauses: Readonly<Record<string, readonly Pause[]>>): TrackingStore => (Object.keys(pauses).length ? { ...s, pauses } : s);
export function keptTrackingOf(s: TrackingStore): TrackingStore {
  const out = { ...s };
  delete out.pauses;
  return out;
}
const pausedOn = (s: TrackingStore, id: string, day: DayKey) => (s.pauses?.[id] ?? []).some((p) => p.from <= day && (!p.to || day <= p.to));

export const TRACKING_KEY = "ideeza:admin:members:tracking";
export const EMPTY_TRACKING: TrackingStore = { v: 1, org: [], members: {}, deletedShots: [] };

const isFreq = (v: unknown): v is Frequency =>
  !!v && typeof v === "object" && typeof (v as Frequency).shots === "number" && typeof (v as Frequency).minutes === "number" && (v as Frequency).shots > 0 && (v as Frequency).minutes > 0;

function orgOf(v: unknown): OrgSettings | null {
  if (!v || typeof v !== "object") return null;
  const o = { ...DEFAULT_SETTINGS, ...(v as Partial<OrgSettings>) };
  if (typeof o.dailyMin !== "number" || typeof o.weeklyMin !== "number" || !isFreq(o.frequency) || !IDLE_RULES.includes(o.idle)) return null;
  return o;
}

export function trackingStoreOf(raw: unknown): TrackingStore {
  if (!raw || typeof raw !== "object" || (raw as { v?: unknown }).v !== 1) return EMPTY_TRACKING;
  const r = raw as Record<string, unknown>;
  const org = Array.isArray(r.org)
    ? r.org.flatMap((x) => {
        const d = x as Dated<unknown>;
        const value = orgOf(d?.value);
        return value && typeof d.from === "string" ? [{ from: d.from, value }] : [];
      })
    : [];
  const members: TrackingStore["members"] = {};
  if (r.members && typeof r.members === "object")
    for (const [id, list] of Object.entries(r.members as Record<string, unknown>)) {
      if (!Array.isArray(list)) continue;
      members[id] = list.flatMap((x) => {
        const d = x as Dated<MemberSettings>;
        return d && typeof d.from === "string" && d.value && typeof d.value.tracking === "boolean" ? [{ from: d.from, value: d.value }] : [];
      });
    }
  const deletedShots = Array.isArray(r.deletedShots) ? r.deletedShots.filter((x): x is string => typeof x === "string") : [];
  return { v: 1, org, members, deletedShots };
}

const latest = <T>(list: Dated<T>[] | undefined, day: DayKey): T | null => {
  let out: T | null = null;
  for (const d of list ?? []) if (d.from <= day) out = d.value;
  return out;
};

/** The organization's settings on a day. */
export const orgSettingsOn = (s: TrackingStore, day: DayKey): OrgSettings => latest(s.org, day) ?? DEFAULT_SETTINGS;

/** One member's settings on a day: theirs where set, else the organization's. */
export function memberSettingsOn(s: TrackingStore, id: string, day: DayKey): OrgSettings & { tracking: boolean; own: boolean } {
  const org = orgSettingsOn(s, day);
  const mine = latest(s.members[id], day);
  if (!mine) return { ...org, tracking: true, own: false };
  return {
    ...org,
    dailyMin: mine.dailyMin ?? org.dailyMin,
    weeklyMin: mine.weeklyMin ?? org.weeklyMin,
    apps: mine.apps ?? org.apps,
    frequency: mine.frequency ?? org.frequency,
    tracking: mine.tracking,
    own: true,
  };
}

/** Set the organization's settings from a day on (a change the same day replaces that day's). */
export function withOrgSettings(s: TrackingStore, day: DayKey, value: OrgSettings): TrackingStore {
  const org = [...s.org.filter((d) => d.from !== day), { from: day, value }].sort((a, b) => (a.from < b.from ? -1 : 1));
  return { ...s, org };
}

export function withMemberSettings(s: TrackingStore, id: string, day: DayKey, value: MemberSettings): TrackingStore {
  const list = [...(s.members[id] ?? []).filter((d) => d.from !== day), { from: day, value }].sort((a, b) => (a.from < b.from ? -1 : 1));
  return { ...s, members: { ...s.members, [id]: list } };
}

export const shotKey = (id: string, day: DayKey, slotFrom: number) => `${id}:${day}:${slotFrom}`;
export const withoutShot = (s: TrackingStore, key: string): TrackingStore => (s.deletedShots.includes(key) ? s : { ...s, deletedShots: [...s.deletedShots, key] });
export const withShot = (s: TrackingStore, key: string): TrackingStore => ({ ...s, deletedShots: s.deletedShots.filter((k) => k !== key) });

/** Is the tracker recording someone on a day: their own switch is on and they weren't deactivated. */
export const isTrackedOn = (s: TrackingStore, id: string, day: DayKey) => memberSettingsOn(s, id, day).tracking && !pausedOn(s, id, day);
/** Has someone any day the tracker didn't record (their switch off, or deactivated)? */
export const hasUntrackedDays = (s: TrackingStore, id: string) => (s.members[id] ?? []).some((d) => !d.value.tracking) || !!s.pauses?.[id]?.length;
export const anyUntrackedDays = (s: TrackingStore) => Object.keys({ ...s.members, ...s.pauses }).some((id) => hasUntrackedDays(s, id));
