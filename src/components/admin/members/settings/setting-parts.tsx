"use client";

// Members Manage › Settings' shared parts, used by Activity Setting and a member's settings:
// - SettingCard / SettingRow: the Figma's cards (a bordered box, an optional title, rows split by
//   hairlines: the setting's name over its helper line, the control at the far right; on a phone the control
//   drops under the words). A row that can't change now is greyed with why under its helper line.
// - ToggleRow: a row with the DS Toggle (A10).
// - HoursMenu / FrequencyMenu: the Figma's value badge ("7 hr", "1 Shot/ 10 Minutes") opening a DS Menu of
//   its presets with "Custom" under a hairline (the current value is the ticked row).
// - CustomHoursDialog ("Set Custom Daily Requirement" / "Set Custom Weekly Requirement") and
//   CustomFrequencyDialog ("Set Custom Screenshot Frequency"): the Figma's modals, Cancel · the one brand fill,
//   with the field's words under it when what was typed can't be used.
// - useTrackingChange: a change to the tracking record said in a toast with Undo (the record put back).

import * as React from "react";
import { ArrowDown01Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Button, Menu, ModalFrame, SelectMenu, TextInput, Toggle, type MenuItem, type MenuTriggerProps } from "@/components/ideeza";
import { Field } from "@/components/projects/details/contributors/parts";
import { TRIGGER, TRIGGER_IDLE } from "@/components/blog/list/popover";
import { usePostToast } from "@/components/innovations/toast";
import { FREQUENCY_PRESETS, INTERVALS, frequencyWords, type Frequency, type TrackingStore } from "@/lib/admin/staff-tracking";
import { HOURS_PRESETS, frequencyOf, frequencyProblemOf, hoursProblemOf, type HoursKind } from "@/lib/admin/members-leave-settings";
import { cn } from "@/lib/utils";
import { TAP } from "../../nft/nft-parts";
import { useTrackingStore } from "../use-members";

export const SETTINGS_HREF = "/admin/members/settings";
export const ACTIVITY_HREF = `${SETTINGS_HREF}/activity`;
export const TRACKING_HREF = `${SETTINGS_HREF}/tracking`;
export const memberSettingsHref = (id: string) => `${TRACKING_HREF}/${encodeURIComponent(id)}`;

const HELD = "aria-disabled:cursor-not-allowed aria-disabled:opacity-[var(--opacity-disabled)]";

// ── Cards and rows ───────────────────────────────────────────────────────────

export function SettingCard({ title, label, children }: { title?: string; label?: string; children: React.ReactNode }) {
  const id = React.useId();
  return (
    <section
      aria-labelledby={title ? id : undefined}
      aria-label={title ? undefined : label}
      className="flex flex-col rounded-2xl border border-solid border-border-subtle bg-bg-surface px-8 py-4"
    >
      {title && (
        <h2 id={id} className="m-0 pb-2 pt-4 text-md font-semibold leading-md text-text-primary">
          {title}
        </h2>
      )}
      <div className="flex flex-col divide-y divide-solid divide-border-subtle">{children}</div>
    </section>
  );
}

export function SettingRow({ label, help, held, control }: { label: string; help: string; held?: string | null; control: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-4 py-6 md:flex-row md:items-center md:justify-between md:gap-8">
      <div className="flex min-w-0 flex-col gap-1">
        <span className="text-md font-medium leading-md text-text-primary">{label}</span>
        <span className="text-sm leading-sm text-text-secondary">{help}</span>
        {held && <span className="text-sm leading-sm text-text-tertiary">{held}</span>}
      </div>
      <div className="flex shrink-0 items-center">{control}</div>
    </div>
  );
}

export function ToggleRow({
  label,
  help,
  checked,
  held,
  onChange,
}: {
  label: string;
  help: string;
  checked: boolean;
  held?: string | null;
  onChange: (on: boolean) => void;
}) {
  return (
    <SettingRow
      label={label}
      help={help}
      held={held}
      control={<Toggle checked={checked} disabled={!!held} aria-label={label} onChange={() => onChange(!checked)} />}
    />
  );
}

// ── The value menus ──────────────────────────────────────────────────────────

/** The Figma's value badge: the value and a chevron; greyed (and closed) while it can't change. */
function ValueTrigger({ props, words, label, held }: { props?: MenuTriggerProps; words: string; label: string; held?: boolean }) {
  return (
    <button
      {...props}
      type="button"
      aria-label={`${label}: ${words}`}
      aria-disabled={held || undefined}
      onClick={held ? undefined : props?.onClick}
      onKeyDown={held ? undefined : props?.onKeyDown}
      className={cn(TRIGGER, TRIGGER_IDLE, HELD, "gap-3 whitespace-nowrap")}
    >
      {words}
      <Icon icon={ArrowDown01Icon} size={16} className="text-text-secondary" />
    </button>
  );
}

function ValueMenu({ label, words, held, items }: { label: string; words: string; held?: boolean; items: MenuItem[] }) {
  if (held) return <ValueTrigger words={words} label={label} held />;
  return <Menu label={label} align="end" items={items} trigger={(props) => <ValueTrigger props={props} words={words} label={label} />} />;
}

export const hoursWords = (n: number) => `${n} hr`;

export function HoursMenu({
  kind,
  label,
  value,
  held,
  onPick,
  onCustom,
}: {
  kind: HoursKind;
  label: string;
  value: number;
  held?: boolean;
  onPick: (n: number) => void;
  onCustom: () => void;
}) {
  const presets = HOURS_PRESETS[kind];
  const custom = !presets.includes(value);
  const items: MenuItem[] = [
    ...presets.map((n) => ({ id: String(n), label: hoursWords(n), selected: n === value, onSelect: () => onPick(n) })),
    { id: "custom", label: "Custom", divider: true, selected: custom, hint: custom ? `${hoursWords(value)} now` : undefined, onSelect: onCustom },
  ];
  return <ValueMenu label={label} words={hoursWords(value)} held={held} items={items} />;
}

const sameFrequency = (a: Frequency, b: Frequency) => a.shots === b.shots && a.minutes === b.minutes;

export function FrequencyMenu({ value, held, onPick, onCustom }: { value: Frequency; held?: boolean; onPick: (f: Frequency) => void; onCustom: () => void }) {
  const custom = !FREQUENCY_PRESETS.some((p) => sameFrequency(p.value, value));
  const items: MenuItem[] = [
    ...FREQUENCY_PRESETS.map((p) => ({ id: p.label, label: p.label, selected: sameFrequency(p.value, value), onSelect: () => onPick(p.value) })),
    { id: "custom", label: "Custom", divider: true, selected: custom, hint: custom ? `${frequencyWords(value)} now` : undefined, onSelect: onCustom },
  ];
  return <ValueMenu label="Screenshot Frequency" words={frequencyWords(value)} held={held} items={items} />;
}

// ── The Custom dialogs ───────────────────────────────────────────────────────

const HOURS_TITLE: Record<HoursKind, string> = { daily: "Set Custom Daily Requirement", weekly: "Set Custom Weekly Requirement" };

/** "Time Requirement (Required)" in hours; Set Time keeps it. */
export function CustomHoursDialog({ kind, onSet, onClose }: { kind: HoursKind; onSet: (hours: number) => void; onClose: () => void }) {
  const [text, setText] = React.useState("");
  const [tried, setTried] = React.useState(false);
  const id = React.useId();
  const problem = hoursProblemOf(text, kind);
  const set = () => {
    setTried(true);
    if (!problem) onSet(Number(text.trim()));
  };
  return (
    <ModalFrame
      open
      onClose={onClose}
      title={HOURS_TITLE[kind]}
      size="xs"
      sheet
      footer={
        <div className="ml-auto flex flex-wrap items-center justify-end gap-6">
          <Button type="button" hierarchy="secondary" size="md" className={TAP} onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form={`${id}-form`} hierarchy="primary" size="md" className={TAP}>
            Set Time
          </Button>
        </div>
      }
    >
      <form
        id={`${id}-form`}
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          set();
        }}
      >
        <Field label="Time Requirement (Required)" htmlFor={`${id}-hours`} error={tried ? problem : null} errorId={`${id}-error`}>
          <TextInput
            id={`${id}-hours`}
            inputMode="numeric"
            placeholder="ex. 10"
            suffix="hr"
            value={text}
            onValueChange={setText}
            invalid={tried && !!problem}
            aria-describedby={tried && problem ? `${id}-error` : undefined}
            autoFocus
          />
        </Field>
      </form>
    </ModalFrame>
  );
}

/** "No of Screenshot (Required)" and "Time Interval (Required)"; Set Frequency keeps them. */
export function CustomFrequencyDialog({ onSet, onClose }: { onSet: (f: Frequency) => void; onClose: () => void }) {
  const [shots, setShots] = React.useState("");
  const [minutes, setMinutes] = React.useState<number | null>(null);
  const [tried, setTried] = React.useState(false);
  const id = React.useId();
  const problem = frequencyProblemOf(shots, minutes);
  const set = () => {
    setTried(true);
    if (!problem.shots && !problem.interval && minutes !== null) onSet(frequencyOf(shots, minutes));
  };
  return (
    <ModalFrame
      open
      onClose={onClose}
      title="Set Custom Screenshot Frequency"
      size="xs"
      sheet
      footer={
        <div className="ml-auto flex flex-wrap items-center justify-end gap-6">
          <Button type="button" hierarchy="secondary" size="md" className={TAP} onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form={`${id}-form`} hierarchy="primary" size="md" className={TAP}>
            Set Frequency
          </Button>
        </div>
      }
    >
      <form
        id={`${id}-form`}
        noValidate
        className="flex flex-col gap-8"
        onSubmit={(e) => {
          e.preventDefault();
          set();
        }}
      >
        <Field label="No of Screenshot (Required)" htmlFor={`${id}-shots`} error={tried ? problem.shots : null} errorId={`${id}-shots-error`}>
          <TextInput
            id={`${id}-shots`}
            inputMode="numeric"
            placeholder="ex. 10"
            value={shots}
            onValueChange={setShots}
            invalid={tried && !!problem.shots}
            aria-describedby={tried && problem.shots ? `${id}-shots-error` : undefined}
            autoFocus
          />
        </Field>
        <SelectMenu
          label="Time Interval (Required)"
          placeholder="Set time interval"
          value={minutes === null ? null : String(minutes)}
          onChange={(v) => setMinutes(Number(v))}
          options={INTERVALS.map((i) => ({ label: i.label, value: String(i.minutes) }))}
          error={tried && problem.interval ? problem.interval : undefined}
        />
      </form>
    </ModalFrame>
  );
}

// ── Changes with Undo ────────────────────────────────────────────────────────

/** Change the tracking record and say it in a toast with Undo. False when it couldn't be kept. */
export function useTrackingChange() {
  const toast = usePostToast();
  const { store, update, restore } = useTrackingStore();
  const change = React.useCallback(
    (fn: (s: TrackingStore) => TrackingStore, words: string): boolean => {
      if (!store) return false;
      const before = store;
      if (!update(fn)) {
        toast("This browser's storage is full, so the change wasn't kept.");
        return false;
      }
      toast(words, () => {
        restore(before);
      });
      return true;
    },
    [store, update, restore, toast],
  );
  return { store, change };
}
