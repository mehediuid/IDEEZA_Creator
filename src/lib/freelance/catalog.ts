// The fixed lists the freelance screens choose from: categories (D8), durations, experience,
// pay types, skill suggestions, and the reasons a refund, cancellation or dispute names (with the
// Figma's typos fixed: F17, F23). Pure, relative imports.

import type {
  CancelReason,
  CategoryId,
  DisputeReason,
  DurationId,
  Experience,
  HoursReason,
  PayType,
  RefundReason,
  Visibility,
} from "./types";

/** D8: the three the Figma shows on jobs, then Firmware and Code (its orders are firmware work) and Other. */
export const CATEGORIES: readonly { id: CategoryId; label: string }[] = [
  { id: "pcb", label: "Circuit Board Design" },
  { id: "3d", label: "Three-Dimensional Modeling" },
  { id: "uiux", label: "User Interface and Experience Design" },
  { id: "firmware", label: "Firmware and Code" },
  { id: "other", label: "Other" },
];

export const categoryLabel = (id: CategoryId | null): string => CATEGORIES.find((c) => c.id === id)?.label ?? "No category";

export const DURATIONS: readonly { id: DurationId; label: string }[] = [
  { id: "lt1w", label: "Less than 1 week" },
  { id: "1to4w", label: "1 to 4 weeks" },
  { id: "1to3m", label: "1-3 months" },
  { id: "3to6m", label: "3-6 months" },
  { id: "gt6m", label: "More than 6 months" },
];

export const durationLabel = (id: DurationId | null): string => DURATIONS.find((d) => d.id === id)?.label ?? "Not set";

export const PAY_TYPES: readonly { id: PayType; label: string; line: string }[] = [
  { id: "fixed", label: "Fixed Price", line: "Pay a set price for the project" },
  { id: "hourly", label: "Hourly Rate", line: "Pay by the hour" },
  { id: "milestone", label: "Milestone", line: "Pay per deliverable" },
];

/** The short word tables and chips use: Fixed · Hourly · Milestone. */
export const PAY_WORD: Record<PayType, string> = { fixed: "Fixed", hourly: "Hourly", milestone: "Milestone" };
export const PAY_LABEL: Record<PayType, string> = { fixed: "Fixed Price", hourly: "Hourly Rate", milestone: "Milestone" };

export const EXPERIENCE: readonly { id: Experience; label: string; line: string }[] = [
  { id: "entry", label: "Entry", line: "Looking for low cost" },
  { id: "intermediate", label: "Intermediate", line: "Balanced cost & quality" },
  { id: "expert", label: "Expert", line: "Top-tier talent" },
];

export const experienceLabel = (id: Experience): string => EXPERIENCE.find((e) => e.id === id)?.label ?? "";

export const VISIBILITY: readonly { id: Visibility; label: string }[] = [
  { id: "public", label: "Public" },
  { id: "private", label: "Private" },
];

/** What the skill field suggests as you type; any other skill is kept as typed. */
export const SKILL_SUGGESTIONS: readonly string[] = [
  "PCB Design",
  "KiCad",
  "Altium Designer",
  "Schematic Capture",
  "High-Speed Layout",
  "RF Design",
  "Power Electronics",
  "Embedded C",
  "ESP32",
  "STM32",
  "Arduino",
  "Bluetooth Low Energy",
  "Firmware",
  "RTOS",
  "3D Modeling",
  "Fusion 360",
  "SolidWorks",
  "Enclosure Design",
  "Standard FDM",
  "Flexible FDM",
  "Injection Molding",
  "Figma",
  "UI Design",
  "UX Research",
  "BOM Sourcing",
  "DFM Review",
];

export const REFUND_REASONS: readonly { id: RefundReason; label: string; hourlyOnly?: true }[] = [
  { id: "notCompleted", label: "Work not completed" },
  { id: "poorQuality", label: "Poor quality of work" },
  { id: "wrongHours", label: "Incorrect hours billed", hourlyOnly: true },
  { id: "other", label: "Other" },
];

export const CANCEL_REASONS: readonly { id: CancelReason; label: string }[] = [
  { id: "noLongerNeeded", label: "I no longer need this work" },
  { id: "unresponsive", label: "Freelancer is unresponsive" },
  { id: "outOfScope", label: "Work does not meet agreed scope" },
  { id: "duplicate", label: "Duplicate order" },
  { id: "mutual", label: "Mutually agreed" },
];

export const DISPUTE_REASONS: readonly { id: DisputeReason; label: string }[] = [
  { id: "notAsDescribed", label: "Work not as described" },
  { id: "incomplete", label: "Deliverable incomplete" },
  { id: "quality", label: "Quality below agreed standard" },
  { id: "missedDeadline", label: "Missed deadline" },
  { id: "other", label: "Other" },
];

export const HOURS_REASONS: readonly { id: HoursReason; label: string; line: string }[] = [
  { id: "manualNotAuthorized", label: "Manual time not authorized", line: "Time was added manually without approval" },
  { id: "idle", label: "Excessive idle time", line: "Low keyboard and mouse activity in work diary" },
  { id: "unrelated", label: "Unrelated work", line: "Freelancer was working on non-project tasks" },
  { id: "noMemos", label: "Missing work memos", line: "Time segments have empty descriptions" },
];

/** Weekly limit choices (B21, C26); any other whole number of hours is typed. */
export const WEEKLY_LIMITS: readonly number[] = [20, 40, 60];

/** Job Posts, Orders and Payments show this many rows a page. */
export const PAGE_SIZE = 10;
