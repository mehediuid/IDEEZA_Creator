"use client";

// The Process panel at the right of the 3D print page (owner, 2026-12-10, with the dev team's slicer: "the next page
// is this; every customisation option is here; ours will be like it — look at its UX, don't copy-paste it").
// Laid out as theirs: Process with its preset (Draft · Standard · Fine), Advanced, Reset to profile, Search settings,
// then the tabs Quality · Strength · Speed · 5-Axis · Support · Others · Machine, each value beside its name with its
// unit. Kept, with what changed in their UX:
//   - Advanced off keeps what a maker sets in each tab; on, the expert ones join them (line widths, size corrections,
//     patterns, gaps). Theirs led with eight line widths with Advanced off.
//   - Reset to profile says what it resets: "n settings changed · Reset to profile", and each changed value has its own
//     put-back (↺) beside its name with the default in its words; its tab carries a dot.
//   - It slices as soon as a value is set; there is no Slice step to forget.
//   - The tab row scrolls (‹ ›) where theirs cut "Machine" off.
//   - The filament's own settings open from Filament 1 · Edit in the left panel, as theirs do.
// Type is the page's: names 12, values 14, group headings 12 caps.

import * as React from "react";
import { Undo02Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import {
  IconButton,
  SearchInput,
  SelectMenu,
  TextInput,
  Toggle,
} from "@/components/ideeza";
import { TabStrip } from "@/components/projects/details/tab-strip";
import {
  ADVANCED_KEYS,
  changed,
  changedFields,
  defaultOf,
  FIELDS,
  numberWords,
  searchFields,
  TAB_LABEL,
  TABS,
  valueOf,
  withDefault,
  withValue,
  type Field,
  type TabId,
} from "@/lib/print/fields";
import { defaultSettings, QUALITY, type QualityId } from "@/lib/print/profiles";
import { RAIL_LINK } from "@/components/projects/details/rail-versions";
import { cn } from "@/lib/utils";
import type { PrintState } from "./use-print";

const VALUE = "text-md font-medium leading-md text-text-primary";
const LABEL = "text-sm font-medium leading-sm text-text-secondary";
const HELP = "text-sm leading-sm text-text-secondary";

/** A number field: the value and its unit, set on Enter or on leaving it, ↑ ↓ a step at a time; kept in its range. */
export function NumField({
  value,
  min,
  max,
  step,
  unit,
  label,
  onCommit,
  className,
}: {
  value: number;
  min: number;
  max: number;
  step: number;
  unit?: string;
  label: string;
  onCommit: (v: number) => void;
  className?: string;
}) {
  const shown = numberWords(value, step);
  const [draft, setDraft] = React.useState<string | null>(null);
  const fit = (n: number) => {
    const d = step >= 1 ? 0 : Math.min(3, Math.ceil(-Math.log10(step) - 1e-9));
    return Number(Math.max(min, Math.min(max, n)).toFixed(d));
  };
  const commit = (text: string) => {
    setDraft(null);
    const n = Number(text.replace(",", ".").trim());
    if (text.trim() === "" || !Number.isFinite(n)) return;
    const v = fit(n);
    if (v !== value) onCommit(v);
  };
  return (
    <TextInput
      size="sm"
      inputMode="decimal"
      value={draft ?? shown}
      onValueChange={setDraft}
      onBlur={() => draft !== null && commit(draft)}
      onKeyDown={(e) => {
        if (e.key === "Enter") commit(draft ?? shown);
        else if (e.key === "ArrowUp" || e.key === "ArrowDown") {
          e.preventDefault();
          setDraft(null);
          const v = fit(value + (e.key === "ArrowUp" ? step : -step));
          if (v !== value) onCommit(v);
        } else if (e.key === "Escape") setDraft(null);
      }}
      suffix={unit}
      aria-label={unit ? `${label}, ${unit}` : label}
      className="tabular-nums"
      containerClassName={className}
    />
  );
}

/** The default in words, for the put-it-back button's name. */
function words(f: Field, v: number | string | boolean): string {
  if (f.kind === "switch") return v ? f.on : f.off;
  if (f.kind === "choice")
    return f.options.find((o) => o.value === v)?.label ?? String(v);
  return `${numberWords(v as number, f.step)}${f.unit ? ` ${f.unit}` : ""}`;
}

/** One setting: its name (and, once changed, a button that puts it back) beside its control, a line of why under. */
function SettingRow({
  field: f,
  state,
  material,
  where,
}: {
  field: Field;
  state: PrintState;
  material: string | null;
  where?: string;
}) {
  const { settings, setSettings, printer } = state;
  const v = valueOf(f, settings, printer);
  const isChanged = changed(f, settings, printer, material);
  const set = (next: number | string | boolean) =>
    setSettings(withValue(f, settings, next));
  const back = words(f, defaultOf(f, settings, printer, material));
  const hintId = React.useId();
  return (
    <div className="flex flex-col gap-2">
      {where && (
        <span className="text-sm leading-sm text-text-tertiary">{where}</span>
      )}
      <div className="flex min-h-[32px] items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-1">
          <span className={cn(LABEL, isChanged && "text-text-primary")}>
            {f.label}
          </span>
          {isChanged && (
            <IconButton
              size="sm"
              hierarchy="ghost"
              aria-label={`Put ${f.label} back to ${back}`}
              title={`Back to ${back}`}
              icon={<Icon icon={Undo02Icon} />}
              onClick={() => setSettings(withDefault(f, settings, material))}
              className="-my-1 size-[28px]"
            />
          )}
        </div>
        {f.kind === "number" ? (
          <NumField
            value={v as number}
            min={f.min}
            max={f.max}
            step={f.step}
            unit={f.unit}
            label={f.label}
            onCommit={set}
            className="w-[128px] shrink-0"
          />
        ) : f.kind === "choice" ? (
          <SelectMenu
            value={v as string}
            onChange={set}
            options={f.options.map((o) => ({ value: o.value, label: o.label }))}
            placeholder={f.label}
            ariaLabel={f.label}
            className="w-[128px] shrink-0"
          />
        ) : (
          <Toggle
            checked={v as boolean}
            onChange={() => set(!v)}
            aria-label={f.label}
          />
        )}
      </div>
      {f.hint && (
        <p id={hintId} className={cn("m-0", HELP)}>
          {f.hint}
        </p>
      )}
    </div>
  );
}

/** How many settings of a tab the maker changed. */
function changedIn(
  tab: TabId,
  state: PrintState,
  material: string | null,
): number {
  return FIELDS.filter(
    (f) => f.tab === tab && changed(f, state.settings, state.printer, material),
  ).length;
}

/** A panel's section head, in caps as the dev slicer's: OBJECT, PRINT MODE, RESULT. */
export const SECTION =
  "m-0 text-sm font-semibold leading-sm uppercase tracking-caps text-text-tertiary";

/** How many settings are changed from the recommended start (the process's own, not a part's size or place). */
export function changedCount(
  state: PrintState,
  material: string | null,
): number {
  const { settings, printer } = state;
  return (
    changedFields(settings, printer, material).length +
    (settings.quality !== "standard" ? 1 : 0) +
    (settings.scale !== 100 ? 1 : 0)
  );
}

/** Reset to profile: every setting back to the recommended start; the plate (parts, copies, turns, places) stays. */
export function resetToProfile(
  state: PrintState,
  material: string | null,
): void {
  const s = state.settings;
  state.setSettings({
    ...defaultSettings(material),
    copies: s.copies,
    moves: s.moves,
    objects: s.objects,
    mode: s.mode,
  });
}

/** A list of settings by their groups. */
function Groups({
  fields,
  state,
  material,
}: {
  fields: Field[];
  state: PrintState;
  material: string | null;
}) {
  const groups: { group: string; fields: Field[] }[] = [];
  for (const f of fields) {
    const g = groups.find((x) => x.group === f.group);
    if (g) g.fields.push(f);
    else groups.push({ group: f.group, fields: [f] });
  }
  return (
    <div className="flex flex-col gap-8">
      {groups.map((g) => (
        <section
          key={g.group}
          aria-label={g.group}
          className="flex flex-col gap-5"
        >
          <h3 className={cn("m-0", VALUE)}>{g.group}</h3>
          {g.fields.map((f) => (
            <SettingRow
              key={f.key}
              field={f}
              state={state}
              material={material}
            />
          ))}
        </section>
      ))}
    </div>
  );
}

/** The filament's own settings (Filament 1 · Edit). */
export function FilamentFields({
  state,
  material,
}: {
  state: PrintState;
  material: string | null;
}) {
  return (
    <Groups
      fields={FIELDS.filter((f) => f.tab === "filament")}
      state={state}
      material={material}
    />
  );
}

/** The Process panel: preset, Advanced, Reset to profile, Search settings, and every setting in its tab. */
export function ProcessPanel({
  state,
  material,
  advanced,
  setAdvanced,
}: {
  state: PrintState;
  material: string | null;
  advanced: boolean;
  setAdvanced: (on: boolean) => void;
}) {
  const { settings, setSettings, printer } = state;
  const [tab, setTab] = React.useState<TabId>("quality");
  const [q, setQ] = React.useState("");
  const found = q.trim() ? searchFields(q) : null;
  const count = changedCount(state, material);
  const shown = FIELDS.filter(
    (f) =>
      f.tab === tab &&
      (advanced ||
        !ADVANCED_KEYS.has(f.key) ||
        changed(f, settings, printer, material)),
  );
  const hidden = FIELDS.filter((f) => f.tab === tab).length - shown.length;
  return (
    <div className="flex flex-col">
      <div className="flex flex-col gap-5 px-8 pb-6 pt-6">
        <div className="flex items-center justify-between gap-4">
          <h2 className="m-0 text-md font-semibold leading-md text-text-primary">
            Process
          </h2>
          <span className="flex items-center gap-2">
            <span aria-hidden className={LABEL}>
              Advanced
            </span>
            <Toggle
              checked={advanced}
              onChange={() => setAdvanced(!advanced)}
              aria-label="Advanced: the expert settings too"
            />
          </span>
        </div>
        <SelectMenu
          value={settings.quality}
          onChange={(v) =>
            setSettings({ ...settings, quality: v as QualityId })
          }
          options={QUALITY.map((x) => ({
            value: x.id,
            label: x.label,
            sub: `${x.layer} mm layers`,
          }))}
          placeholder="Process"
          ariaLabel="Process"
        />
        <p className={cn("m-0", HELP)}>
          {count > 0 ? (
            <>
              {count} {count === 1 ? "setting" : "settings"} changed{" "}
              <span aria-hidden className="text-text-tertiary">
                ·
              </span>{" "}
              <button
                type="button"
                className={cn(RAIL_LINK, "text-sm leading-sm")}
                onClick={() => resetToProfile(state, material)}
              >
                Reset to profile
              </button>
            </>
          ) : (
            "Every setting is the profile's own. Change one and it slices again by itself."
          )}
        </p>
        <SearchInput
          value={q}
          onValueChange={setQ}
          onClear={() => setQ("")}
          placeholder="Search settings"
          aria-label="Search settings"
        />
      </div>
      {found ? (
        <div className="flex flex-col gap-6 border-t border-solid border-border px-8 py-6">
          {found.length ? (
            <div
              role="list"
              aria-label="Settings found"
              className="flex flex-col gap-6"
            >
              {found.map((f) => (
                <div role="listitem" key={f.key}>
                  <SettingRow
                    field={f}
                    state={state}
                    material={material}
                    where={`${TAB_LABEL[f.tab]} · ${f.group}`}
                  />
                </div>
              ))}
            </div>
          ) : (
            <p className={cn("m-0", HELP)}>
              No setting is called that. Try another word, like speed, wall or
              fan.
            </p>
          )}
        </div>
      ) : (
        <>
          <TabStrip
            label="Process settings"
            groups={[
              TABS.map((t) => {
                const n = changedIn(t.id, state, material);
                return {
                  id: t.id,
                  label: t.label,
                  mark: n ? (
                    <span className="ml-2 inline-flex items-center">
                      <span
                        aria-hidden
                        className="size-3 rounded-full bg-[var(--color-icon-brand)]"
                      />
                      <span className="sr-only">, {n} changed</span>
                    </span>
                  ) : undefined,
                };
              }),
            ]}
            active={tab}
            onSelect={setTab}
            idOf={(id) => `print-tab-${id}`}
            panelOf={(id) => `print-panel-${id}`}
            rowClassName="px-6"
          />
          <div
            role="tabpanel"
            id={`print-panel-${tab}`}
            aria-labelledby={`print-tab-${tab}`}
            className="flex flex-col gap-6 px-8 py-6"
          >
            {tab === "fiveAxis" ? (
              <p className={cn("m-0", HELP)}>
                5-axis settings tilt the part while it prints.{" "}
                {printer ? printer.name : "This printer"} prints in 3 axes, flat
                layer on flat layer, so there is nothing to set here.
              </p>
            ) : (
              <Groups fields={shown} state={state} material={material} />
            )}
            {tab !== "fiveAxis" && hidden > 0 && (
              <p className={cn("m-0", HELP)}>
                {hidden} more in this tab with Advanced on.{" "}
                <button
                  type="button"
                  className={cn(RAIL_LINK, "text-sm leading-sm")}
                  onClick={() => setAdvanced(true)}
                >
                  Show them
                </button>
              </p>
            )}
          </div>
        </>
      )}
    </div>
  );
}
