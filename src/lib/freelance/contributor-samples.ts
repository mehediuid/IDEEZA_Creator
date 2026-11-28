// The sample people on a project's Contributors tab (G19, Prototype only). Nobody else signs in
// yet, so the invites, the requests "from your job post" and "Last opened" come from the sample
// freelancers (people.ts, D1), planted once per account on one demo project the account owns —
// Heart Rate Band (lib/demo/demo-projects.ts: minted, private, nothing listed or sold, so an
// Owner's share takes nothing a buyer holds). One row in every state the Figma draws: an Owner
// with a share, Active with edit or view, Invited, two requests from the sample job "Smart Home
// Hub PCB" (one asking for more than the view access it has), Declined, Revoked and Ended.
// Times are before the moment it is planted.
//
// Pure, relative imports.

import type { AccessEvent, Contributor, ModuleId } from "../manual/p2-types";
import { freelancerOf } from "./people";

/** Set once this account's sample contributors are planted (or there was nowhere to plant them). */
export const SAMPLE_CONTRIBUTORS_KEY = "ideeza:contributors:samples";
/** The demo project they are planted on (demo-projects.ts's "band"). */
export const SAMPLE_CONTRIBUTORS_PROJECT = "proj_demo_band";
/** The sample job the requests came from (seed.ts). */
export const SAMPLE_JOB = { id: "s-job-hub", title: "Smart Home Hub PCB" } as const;

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

type Plan = {
  freelancer: string;
  role: Contributor["role"];
  share?: number;
  /** Days before planting the row was added. */
  added: number;
  fields: (now: number) => Partial<Contributor>;
  activity: (now: number) => AccessEvent[];
};

const job = { source: "job" as const, jobId: SAMPLE_JOB.id, jobTitle: SAMPLE_JOB.title };
const mods = (...ids: ModuleId[]): ModuleId[] => ids;

const PLANS: readonly Plan[] = [
  {
    freelancer: "kael",
    role: "coOwner",
    share: 10,
    added: 40,
    fields: (now) => ({ status: "active", source: "invite", invitedAt: now - 40 * DAY, grantedAt: now - 39 * DAY, lastOpenedAt: now - DAY, lastOpenedModule: "schematic" }),
    activity: (now) => [
      { kind: "invited", at: now - 40 * DAY, by: "you" },
      { kind: "accepted", at: now - 39 * DAY },
      { kind: "opened", at: now - DAY, module: "schematic" },
    ],
  },
  {
    freelancer: "sarah",
    role: "editor",
    added: 21,
    fields: (now) => ({
      status: "active",
      source: "invite",
      access: "edit",
      modules: mods("schematic", "pcb", "code", "3d"),
      invitedAt: now - 21 * DAY,
      grantedAt: now - 20 * DAY,
      lastOpenedAt: now - DAY - 3 * HOUR,
      lastOpenedModule: "pcb",
    }),
    activity: (now) => [
      { kind: "invited", at: now - 21 * DAY, by: "you", access: "edit" },
      { kind: "accepted", at: now - 20 * DAY },
      { kind: "opened", at: now - DAY - 3 * HOUR, module: "pcb" },
    ],
  },
  {
    freelancer: "tanvir",
    role: "freelancer",
    added: 18,
    fields: (now) => ({
      status: "active",
      ...job,
      access: "edit",
      modules: mods("schematic", "pcb"),
      expiresAt: now + 9 * DAY,
      grantedAt: now - 14 * DAY,
      lastOpenedAt: now - 2 * HOUR,
      lastOpenedModule: "schematic",
    }),
    activity: (now) => [
      { kind: "requested", at: now - 18 * DAY, source: "job" },
      { kind: "granted", at: now - 17 * DAY, by: "you", access: "view" },
      { kind: "upgraded", at: now - 14 * DAY, by: "you" },
      { kind: "opened", at: now - 2 * HOUR, module: "schematic" },
    ],
  },
  {
    freelancer: "kurt",
    role: "freelancer",
    added: 31,
    fields: (now) => ({
      status: "active",
      ...job,
      access: "edit",
      modules: mods("pcb", "bom"),
      grantedAt: now - 30 * DAY,
      lastOpenedAt: now - 3 * HOUR,
      lastOpenedModule: "pcb",
    }),
    activity: (now) => [
      { kind: "requested", at: now - 31 * DAY, source: "job" },
      { kind: "granted", at: now - 30 * DAY, by: "you", access: "edit" },
      { kind: "opened", at: now - 3 * HOUR, module: "pcb" },
    ],
  },
  {
    freelancer: "samir",
    role: "freelancer",
    added: 0,
    fields: (now) => ({
      status: "requested",
      ...job,
      requestedAt: now - 2 * HOUR,
      wantedAccess: "view",
      wanted: mods("pcb", "code"),
      requestNote:
        "I've designed 6 BLE sensor boards on ESP32-S3 and can take the schematic plus the firmware. Happy to start with a review of your current sheet.",
    }),
    activity: (now) => [{ kind: "requested", at: now - 2 * HOUR, source: "job" }],
  },
  {
    freelancer: "cameron",
    role: "editor",
    added: 11,
    fields: (now) => ({
      status: "requested",
      ...job,
      access: "view",
      grantedAt: now - 10 * DAY,
      lastOpenedAt: now - DAY - 2 * HOUR,
      lastOpenedModule: "schematic",
      requestedAt: now - DAY,
      wantedAccess: "edit",
      wanted: mods("schematic", "pcb", "code", "bom"),
      requestNote: "Review is done. I need edit access on the schematic and PCB to fix the 12 DRC violations and re-run the parts audit.",
    }),
    activity: (now) => [
      { kind: "requested", at: now - 11 * DAY, source: "job" },
      { kind: "granted", at: now - 10 * DAY, by: "you", access: "view" },
      { kind: "opened", at: now - DAY - 2 * HOUR, module: "schematic" },
      { kind: "requested", at: now - DAY, source: "job" },
    ],
  },
  {
    freelancer: "david",
    role: "freelancer",
    added: 0,
    fields: (now) => ({ status: "invited", source: "invite", access: "edit", modules: mods("pcb", "bom"), invitedAt: now - 3 * HOUR }),
    activity: (now) => [{ kind: "invited", at: now - 3 * HOUR, by: "you", access: "edit" }],
  },
  {
    freelancer: "aiko",
    role: "viewer",
    added: 6,
    fields: () => ({ status: "declined", source: "link" }),
    activity: (now) => [
      { kind: "requested", at: now - 6 * DAY, source: "link" },
      { kind: "declined", at: now - 5 * DAY, by: "you" },
    ],
  },
  {
    freelancer: "klaus",
    role: "freelancer",
    added: 26,
    fields: (now) => ({
      status: "revoked",
      source: "invite",
      access: "edit",
      modules: mods("3d"),
      invitedAt: now - 26 * DAY,
      grantedAt: now - 25 * DAY,
      lastOpenedAt: now - 7 * DAY,
      lastOpenedModule: "3d",
    }),
    activity: (now) => [
      { kind: "invited", at: now - 26 * DAY, by: "you", access: "edit" },
      { kind: "accepted", at: now - 25 * DAY },
      { kind: "opened", at: now - 7 * DAY, module: "3d" },
      { kind: "revoked", at: now - 6 * DAY, by: "you" },
    ],
  },
  {
    freelancer: "nick",
    role: "viewer",
    added: 24,
    fields: (now) => ({
      status: "active",
      source: "invite",
      access: "view",
      expiresAt: now - 3 * DAY,
      invitedAt: now - 24 * DAY,
      grantedAt: now - 23 * DAY,
      lastOpenedAt: now - 5 * DAY,
      lastOpenedModule: "preview",
    }),
    activity: (now) => [
      { kind: "invited", at: now - 24 * DAY, by: "you", access: "view" },
      { kind: "accepted", at: now - 23 * DAY },
      { kind: "opened", at: now - 5 * DAY, module: "preview" },
    ],
  },
];

/** The sample rows, as of `now`. */
export function sampleContributorsOf(now: number): Contributor[] {
  return PLANS.map((p) => {
    const f = freelancerOf(p.freelancer);
    return {
      id: `ctb_sample_${f.id}`,
      name: f.name,
      role: p.role,
      share: p.role === "coOwner" ? (p.share ?? 0) : 0,
      addedAt: now - p.added * DAY - HOUR,
      email: f.email,
      tone: f.tone,
      freelancerId: f.id,
      ...p.fields(now),
      activity: p.activity(now),
    };
  });
}

/** Plant on the demo project only while nobody is on it, so a maker's own people are never mixed in. */
export function plantsOn(project: { contributors?: readonly unknown[] } | null | undefined): boolean {
  return !!project && (project.contributors?.length ?? 0) === 0;
}
