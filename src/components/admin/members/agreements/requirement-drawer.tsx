"use client";

// New Requirement (Figma frames 08–19) and Edit (frame 25) — one DS Drawer, 800 wide (a full-screen sheet on
// a phone), with the Figma's stepper Rules · Content · Review and the Publish modal (frame 26):
// - Rules: Requirement Name ("e.g. Non-Disclosure Agreement"), Category (Agreement (signable) / Document
//   (upload), each with its line), Country (the country panel), Employee Type (one of All, Full Time, Part
//   Time, Contract, Intern); the amber "Overrides an existing rule" notice when a broader rule of the same
//   paper exists, or the same-scope clash as an error that holds Next. Errors under each field show after
//   the first Next press.
// - Content: the agreement editor or the document's upload rules (content-editor.tsx).
// - Review: "Rule summary" (Name · Category · Country · Employee type · Version "v1 (first publish)") and the
//   text as members will see it, every section a collapsible block.
// New: Cancel · Next: Content → Back · Next: Review → Back · Publish v1. A brand-new requirement publishes v1
// at once (nobody is on an older version, so no modal) and opens its details page.
// Edit: "Edit · {name}" + "Draft v{n}"; Category locked ("A new version keeps its category. Duplicate it to
// change the category."); the amber "Editing creates a new version" with our numbers; Save draft · Review &
// publish v{n} — on Review it opens "Publish version n?" (New members only · Recommended / For everyone,
// Effective from). Opening Edit makes no draft by itself: one is written only on Save draft or Publish.
// Leaving with changes asks first ("Discard this requirement?" / "Discard your changes?").
// Departures: the Employee Type placeholder is singular ("Select employee type": it is one pick); Country's
// Global is exclusive (it stands for every country, so ticking it clears the countries); the drawer's steps
// are all reachable from the stepper once passed (Edit: every step, the text is already there); "Effective
// from" is said once (the Figma wrote it twice); the Country panel's Apply is outlined (one brand fill: the
// drawer's own button); a new rule of the Trial Agreement family reaches people on a trial only, as the
// family's other rules do.

import * as React from "react";
import { ArrowRight01Icon, ArrowUp01Icon, Tick02Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Badge, Banner, Button, ConfirmDialog, Drawer, IconButton, ModalFrame, SelectMenu, TextInput } from "@/components/ideeza";
import { RadioRow } from "@/components/messages/choice";
import { Field, LockedField } from "@/components/projects/details/contributors/parts";
import { usePostToast } from "@/components/innovations/toast";
import { dayWords } from "@/lib/admin/payroll-actions";
import {
  CATEGORIES,
  CATEGORY_LINE,
  CATEGORY_WORD,
  GLOBAL_LABEL,
  GLOBAL_WORD,
  TYPE_RULES,
  changeSummaryOf,
  contentProblemsOf,
  countriesLongOf,
  draftOf,
  effectiveChoicesOf,
  familyOfName,
  latestOf,
  liveVersionOn,
  nextRequirementId,
  overrideOf,
  rulesProblemsOf,
  withDraftSaved,
  withEdit,
  withPublished,
  withRequirement,
  type AgreementContent,
  type Audience,
  type Category,
  type Content,
  type Countries,
  type DocumentContent,
  type Requirement,
  type Rules,
  type RulesForm,
  type TypeRule,
  type Version,
} from "@/lib/admin/agreements";
import type { DayKey } from "@/lib/blog/date-range";
import { cn } from "@/lib/utils";
import { useAgreementsStore, type RequirementRow } from "../use-agreements";
import { CountryPicker, HELD, STORAGE_FULL, SUPER_ADMIN, TAP, Tip, sampleValuesOf, SectionBody, UploadRules, type AgreementsData } from "./agreement-parts";
import { AgreementEditor, DocumentForm, blankSection } from "./content-editor";

type Step = 0 | 1 | 2;
const STEPS = ["Rules", "Content", "Review"] as const;

type Draft = { name: string; category: Category; countries: string[]; type: TypeRule | null; agreement: AgreementContent; document: DocumentContent };

const BLANK_AGREEMENT = (): AgreementContent => ({ kind: "agreement", title: "", sections: [blankSection()] });
const BLANK_DOCUMENT = (): DocumentContent => ({
  kind: "document",
  formats: ["PDF", "JPG", "PNG"],
  maxSize: "5 MB",
  files: "1 — one file",
  validity: "No minimum",
  sla: "24–72 hours",
  lines: [],
});
const countriesOf = (v: string[]): Countries | null => (v.includes(GLOBAL_WORD) ? "global" : v.length ? v : null);
const pickOf = (c: Countries): string[] => (c === "global" ? [GLOBAL_WORD] : [...c]);
const contentOf = (d: Draft): Content => (d.category === "agreement" ? d.agreement : d.document);

export type DrawerMode = { kind: "new" } | { kind: "edit"; row: RequirementRow };

export function RequirementDrawer({
  mode,
  data,
  onClose,
  onCreated,
}: {
  mode: DrawerMode;
  data: AgreementsData;
  onClose: () => void;
  onCreated?: (id: string) => void;
}) {
  const api = useAgreementsStore();
  const toast = usePostToast();
  const editing = mode.kind === "edit" ? mode.row.r : null;
  const live = editing ? liveVersionOn(editing, data.today) : null;
  const existingDraft = editing ? draftOf(editing) : null;
  const n = editing ? (existingDraft?.n ?? latestOf(editing).n + 1) : 1;
  const from: Version | null = editing ? (existingDraft ?? live ?? latestOf(editing)) : null;

  const start = React.useMemo<Draft>(() => {
    if (!editing || !from) return { name: "", category: "agreement", countries: [], type: null, agreement: BLANK_AGREEMENT(), document: BLANK_DOCUMENT() };
    const c = JSON.parse(JSON.stringify(from.content)) as Content;
    return {
      name: editing.name,
      category: editing.category,
      countries: pickOf(from.rules.countries),
      type: from.rules.employeeType,
      agreement: c.kind === "agreement" ? c : BLANK_AGREEMENT(),
      document: c.kind === "document" ? c : BLANK_DOCUMENT(),
    };
    // The drawer reads its start once (a requirement doesn't change under an open drawer).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [d, setD] = React.useState<Draft>(start);
  const [step, setStep] = React.useState<Step>(editing ? 1 : 0);
  const [tried, setTried] = React.useState<[boolean, boolean]>([false, false]);
  const [publishing, setPublishing] = React.useState(false);
  const [leaving, setLeaving] = React.useState(false);
  const [covered, setCovered] = React.useState(false);
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD((x) => ({ ...x, [k]: v }));

  const form: RulesForm = { name: d.name, category: d.category, countries: countriesOf(d.countries), employeeType: d.type };
  const problems = rulesProblemsOf(form, data.list, editing?.id);
  const clash = overrideOf(form, data.list, data.today, editing?.id);
  const rulesHeld = Object.values(problems)[0] ?? (clash?.kind === "same" ? clash.text : null);
  const content = contentOf(d);
  const contentHeld = contentProblemsOf(content);
  const dirty = JSON.stringify(d) !== JSON.stringify(start);
  const rules: Rules | null = form.countries && d.type ? { countries: form.countries, employeeType: d.type } : null;

  const tryClose = () => (dirty ? setLeaving(true) : onClose());

  const goContent = () => {
    setTried(([, b]) => [true, b]);
    if (rulesHeld) return;
    if (d.category === "agreement" && !d.agreement.title.trim()) set("agreement", { ...d.agreement, title: d.name.trim().toUpperCase() });
    setStep(1);
  };
  const goReview = () => {
    setTried([true, true]);
    if (rulesHeld) return setStep(0);
    if (contentHeld) return setStep(1);
    setStep(2);
  };

  /** The version as written here (the draft of version n). */
  const versionOf = (): Version => ({
    n,
    rules: rules!,
    content,
    publishedOn: null,
    effective: null,
    audience: "new",
    by: SUPER_ADMIN,
    summary: changeSummaryOf(live ?? (existingDraft ? null : from), { rules: rules!, content }),
    editedOn: data.today,
  });
  const write = (next: (r: Requirement) => Requirement, words: string) => {
    const before = api.store;
    if (!editing || !before) return;
    if (!api.update((s) => withEdit(s, next({ ...editing, name: d.name.trim() })))) return toast(STORAGE_FULL);
    toast(words, () => api.restore(before));
    onClose();
  };

  const saveDraft = () => {
    setTried(([, b]) => [true, b]);
    if (rulesHeld) return setStep(0);
    write((r) => withDraftSaved(r, versionOf()), `Draft v${n} of “${d.name.trim()}” saved`);
  };
  const publish = (audience: Audience, effective: DayKey) =>
    write(
      (r) => withPublished(withDraftSaved(r, versionOf()), audience, effective, data.today, SUPER_ADMIN),
      `v${n} of “${d.name.trim()}” published${effective > data.today ? ` from ${dayWords(effective)}` : ""}`,
    );

  const publishFirst = () => {
    const before = api.store;
    if (!before || !rules) return;
    const id = nextRequirementId(before);
    const family = familyOfName(d.name, data.list, d.category);
    const v: Version = { ...versionOf(), n: 1, publishedOn: data.today, effective: data.today, summary: "First publish" };
    const r: Requirement = {
      id,
      name: d.name.trim(),
      family,
      category: d.category,
      trialOnly: family === "trial",
      versions: [v],
      archivedOn: null,
      createdOn: data.today,
    };
    if (!api.update((s) => withRequirement(s, r))) return toast(STORAGE_FULL);
    toast(`“${r.name}” v1 published`, () => api.restore(before));
    onCreated?.(id);
  };

  const onMain = () => {
    if (step < 2) return editing ? goReview() : step === 0 ? goContent() : goReview();
    if (!editing) return publishFirst();
    if (!live) return publish("new", data.today);
    setPublishing(true);
  };
  const mainLabel = editing ? `Review & publish v${n}` : step === 0 ? "Next: Content" : step === 1 ? "Next: Review" : "Publish v1";
  const mainHeld = editing ? null : step === 0 ? rulesHeld : step === 1 ? contentHeld : null;
  const saveHeld = editing && rulesHeld ? rulesHeld : null;

  const title = editing ? (
    <span className="flex flex-wrap items-center gap-4">
      <span>{`Edit · ${editing.name}`}</span>
      <Badge tone="warning">{`Draft v${n}`}</Badge>
    </span>
  ) : (
    "New Requirement"
  );

  const footer = (
    <div className="grid grid-cols-2 gap-6">
      {editing ? (
        <Tip label={saveHeld} className="w-full">
          <Button
            type="button"
            hierarchy="secondary"
            size="xl"
            className={cn("w-full", TAP, HELD)}
            aria-disabled={saveHeld ? true : undefined}
            aria-label={saveHeld ? `Save draft: ${saveHeld}` : undefined}
            onClick={saveDraft}
          >
            Save draft
          </Button>
        </Tip>
      ) : (
        <Button type="button" hierarchy="secondary" size="xl" className={cn("w-full", TAP)} onClick={() => (step === 0 ? tryClose() : setStep((step - 1) as Step))}>
          {step === 0 ? "Cancel" : "Back"}
        </Button>
      )}
      <Tip label={mainHeld} className="w-full">
        <Button
          type="button"
          hierarchy="primary"
          size="xl"
          className={cn("w-full", TAP, HELD)}
          aria-disabled={mainHeld ? true : undefined}
          aria-label={mainHeld ? `${mainLabel}: ${mainHeld}` : undefined}
          onClick={onMain}
        >
          {mainLabel}
        </Button>
      </Tip>
    </div>
  );

  return (
    <>
      <Drawer open width={800} onClose={tryClose} covered={leaving || publishing || covered} title={title} footer={footer}>
        <div className="flex flex-col gap-10 [container-type:inline-size]">
          <Stepper
            step={step}
            reachable={(i) => (editing ? true : i < step)}
            onGo={(i) => {
              if (i === 2) goReview();
              else setStep(i);
            }}
          />
          {editing && live && (
            <Banner tone="attention" title="Editing creates a new version">
              {`v${live.n} stays live until you publish. The ${mode.kind === "edit" ? mode.row.usage.onCurrent.toLocaleString("en-US") : 0} members who already signed v${live.n} keep their signed copy — they are never asked to re-sign. Members mid-onboarding stay on v${live.n}.`}
            </Banner>
          )}
          {step === 0 && (
            <RulesStep
              d={d}
              set={set}
              editing={!!editing}
              problems={tried[0] ? problems : {}}
              clash={clash}
              onCategory={(c) => setD((x) => ({ ...x, category: c }))}
            />
          )}
          {step === 1 &&
            (d.category === "agreement" ? (
              <AgreementEditor
                content={d.agreement}
                onChange={(c) => set("agreement", c)}
                showErrors={tried[1]}
                deleteLine={
                  editing && live
                    ? `from the v${n} draft. Members who already signed v1–v${live.n} keep the version they signed — nothing changes for them.`
                    : "from this draft."
                }
                samples={sampleValuesOf(data)}
                onCovered={setCovered}
              />
            ) : (
              <DocumentForm content={d.document} onChange={(c) => set("document", c)} showErrors={tried[1]} />
            ))}
          {step === 2 && rules && <ReviewStep name={d.name.trim()} category={d.category} rules={rules} content={content} n={n} first={!editing || !live} />}
        </div>
      </Drawer>

      <ConfirmDialog
        open={leaving}
        tone="danger"
        title={editing ? "Discard your changes?" : "Discard this requirement?"}
        confirmLabel="Discard"
        cancelLabel="Keep editing"
        onCancel={() => setLeaving(false)}
        onConfirm={() => {
          setLeaving(false);
          onClose();
        }}
      >
        {editing ? `Your changes to the v${n} draft won’t be kept. Save draft keeps them.` : "What you’ve written here won’t be kept."}
      </ConfirmDialog>
      {publishing && editing && live && (
        <PublishModal
          n={n}
          live={live.n}
          signed={mode.kind === "edit" ? mode.row.usage.signed : 0}
          today={data.today}
          onCancel={() => setPublishing(false)}
          onPublish={(a, e) => {
            setPublishing(false);
            publish(a, e);
          }}
        />
      )}
    </>
  );
}

// ── The stepper ──────────────────────────────────────────────────────────────

function Stepper({ step, reachable, onGo }: { step: Step; reachable: (i: Step) => boolean; onGo: (i: Step) => void }) {
  return (
    <nav aria-label="Steps">
      <ol className="m-0 grid list-none grid-cols-3 p-0">
        {STEPS.map((label, idx) => {
          const i = idx as Step;
          const current = i === step;
          const done = i < step;
          const node = (
            <span
              aria-hidden
              className={cn(
                "relative z-sticky inline-flex size-16 shrink-0 items-center justify-center rounded-full border-2 border-solid",
                done && "border-transparent bg-bg-brand text-text-on-brand",
                current && "border-border-brand bg-bg-surface",
                !done && !current && "border-transparent bg-bg-brand-subtle",
              )}
            >
              {done ? (
                <Icon icon={Tick02Icon} size={16} strokeWidth={2.5} />
              ) : (
                <span
                  className={cn(
                    "size-5 rounded-full border-2 border-solid",
                    current ? "border-border-brand bg-bg-brand" : "border-border-brand bg-bg-surface",
                  )}
                />
              )}
            </span>
          );
          const inner = (
            <>
              <span className="rounded-full">{node}</span>
              <span className="text-center text-md leading-md text-text-tertiary">{label}</span>
              <span className="sr-only">{current ? ", current step" : done ? ", done" : ", not reached yet"}</span>
            </>
          );
          return (
            <li key={label} className="relative flex justify-center" aria-current={current ? "step" : undefined}>
              {i > 0 && <span aria-hidden className={cn("absolute left-0 right-1/2 top-12 h-1 -translate-y-1/2", i <= step ? "bg-bg-brand" : "bg-bg-brand-subtle")} />}
              {i < 2 && <span aria-hidden className={cn("absolute left-1/2 right-0 top-12 h-1 -translate-y-1/2", i < step ? "bg-bg-brand" : "bg-bg-brand-subtle")} />}
              <span className="flex flex-col items-center gap-4 px-2 pt-4">{inner}</span>
              {!current && reachable(i) && (
                <Button type="button" hierarchy="ghost" size="sm" className="absolute inset-0 h-auto opacity-0 focus-visible:opacity-100" onClick={() => onGo(i)}>
                  <span className="sr-only">{`Go to ${label}`}</span>
                </Button>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

// ── Step 1 — Rules ───────────────────────────────────────────────────────────

const CATEGORY_OPTIONS = CATEGORIES.map((c) => ({ value: c, label: CATEGORY_WORD[c], sub: CATEGORY_LINE[c] }));
const TYPE_OPTIONS = TYPE_RULES.map((t) => ({ value: t, label: t }));

function RulesStep({
  d,
  set,
  editing,
  problems,
  clash,
  onCategory,
}: {
  d: Draft;
  set: <K extends keyof Draft>(k: K, v: Draft[K]) => void;
  editing: boolean;
  problems: Partial<Record<"name" | "category" | "countries" | "employeeType", string>>;
  clash: ReturnType<typeof overrideOf>;
  onCategory: (c: Category) => void;
}) {
  const id = React.useId();
  return (
    <div className="flex flex-col gap-8">
      <Field label="Requirement Name" htmlFor={`${id}-name`} error={problems.name} errorId={`${id}-name-err`}>
        <TextInput
          id={`${id}-name`}
          size="lg"
          value={d.name}
          onValueChange={(v) => set("name", v)}
          placeholder="e.g. Non-Disclosure Agreement"
          maxLength={80}
          autoComplete="off"
          invalid={!!problems.name}
          aria-describedby={problems.name ? `${id}-name-err` : undefined}
        />
      </Field>
      {editing ? (
        <LockedField label="Category" value={CATEGORY_WORD[d.category]} hint="A new version keeps its category. Duplicate it to change the category." />
      ) : (
        <SelectMenu<Category>
          label="Category"
          value={d.category}
          onChange={onCategory}
          options={CATEGORY_OPTIONS}
          placeholder="Pick a category"
          error={problems.category}
        />
      )}
      <CountryPicker mode="field" value={d.countries} onApply={(v) => set("countries", v)} error={problems.countries} />
      {clash && (
        <Banner tone={clash.kind === "same" ? "error" : "attention"} title={clash.title}>
          {clash.text}
        </Banner>
      )}
      <SelectMenu<TypeRule>
        label="Employee Type"
        value={d.type}
        onChange={(v) => set("type", v)}
        options={TYPE_OPTIONS}
        placeholder="Select employee type"
        error={problems.employeeType}
      />
    </div>
  );
}

// ── Step 3 — Review ──────────────────────────────────────────────────────────

function ReviewStep({
  name,
  category,
  rules,
  content,
  n,
  first,
}: {
  name: string;
  category: Category;
  rules: Rules;
  content: Content;
  n: number;
  first: boolean;
}) {
  const rows: [string, React.ReactNode][] = [
    ["Name", name],
    ["Category", CATEGORY_WORD[category]],
    ["Country", rules.countries === "global" ? GLOBAL_LABEL : countriesLongOf(rules.countries)],
    ["Employee type", rules.employeeType],
    [
      "Version",
      <span key="v" className="font-semibold">
        {first && n === 1 ? "v1 (first publish)" : `v${n}`}
      </span>,
    ],
  ];
  return (
    <div className="flex flex-col gap-8">
      <section aria-label="Rule summary" className="flex flex-col overflow-hidden rounded-xl border border-solid border-border-subtle">
        <h3 className="m-0 bg-bg-subtle px-7 py-4 text-md font-semibold leading-md text-text-primary">Rule summary</h3>
        <dl className="m-0 flex flex-col px-7 py-2">
          {rows.map(([k, v]) => (
            <div key={k} className="flex flex-wrap items-baseline justify-between gap-x-8 gap-y-1 py-3">
              <dt className="text-md leading-md text-text-secondary">{k}</dt>
              <dd className="m-0 text-right text-md leading-md text-text-primary">{v}</dd>
            </div>
          ))}
        </dl>
      </section>
      {content.kind === "agreement" ? <PreviewSections content={content} /> : <UploadRules content={content} className="text-md leading-md" />}
    </div>
  );
}

/** The text as members see it: each section a collapsible block, in order (the first one open). */
export function PreviewSections({ content }: { content: AgreementContent }) {
  const [open, setOpen] = React.useState<Set<string>>(() => new Set(content.sections.slice(0, 1).map((s) => s.id)));
  const n = content.sections.length;
  return (
    <div className="flex flex-col gap-5">
      <p className="m-0 text-2xl font-semibold leading-2xl text-text-primary">{content.title}</p>
      <p className="m-0 text-sm leading-sm text-text-tertiary">{`${n} ${n === 1 ? "section" : "sections"} · Members see each section as a separate collapsible block, in this order.`}</p>
      <ol className="m-0 flex list-none flex-col gap-4 p-0">
        {content.sections.map((s, i) => {
          const on = open.has(s.id);
          return (
            <li key={s.id} className={cn("overflow-hidden rounded-xl border border-solid", on ? "border-border-brand" : "border-border-subtle")}>
              <div className={cn("flex items-center gap-4 px-7 py-2", on && "bg-bg-brand-subtle")}>
                <span className="w-[16px] shrink-0 text-sm leading-sm text-text-tertiary">{i + 1}</span>
                <span className="min-w-0 flex-1 text-lg font-semibold leading-lg text-text-primary">{s.title}</span>
                {s.signature && <Badge tone="brand">Signature block</Badge>}
                <IconButton
                  type="button"
                  hierarchy="ghost"
                  size="sm"
                  className={TAP}
                  aria-expanded={on}
                  aria-label={`${on ? "Close" : "Open"} ${s.title}`}
                  onClick={() =>
                    setOpen((o) => {
                      const x = new Set(o);
                      if (on) x.delete(s.id);
                      else x.add(s.id);
                      return x;
                    })
                  }
                  icon={<Icon icon={on ? ArrowUp01Icon : ArrowRight01Icon} size={16} />}
                />
              </div>
              {on && (
                <div className="flex flex-col gap-2 border-t border-solid border-border-subtle px-7 py-6 text-md leading-md text-text-secondary">
                  <SectionBody body={s.body} />
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

// ── The Publish modal ────────────────────────────────────────────────────────

function PublishModal({
  n,
  live,
  signed,
  today,
  onCancel,
  onPublish,
}: {
  n: number;
  live: number;
  signed: number;
  today: DayKey;
  onCancel: () => void;
  onPublish: (audience: Audience, effective: DayKey) => void;
}) {
  const uid = React.useId();
  const [audience, setAudience] = React.useState<Audience>("new");
  const choices = React.useMemo(() => {
    const seen = new Set<string>();
    return effectiveChoicesOf(today).filter((c) => (seen.has(c.day) ? false : (seen.add(c.day), true)));
  }, [today]);
  const [effective, setEffective] = React.useState<DayKey>(today);
  const older = n - 1 === 1 ? "v1" : `v1–v${n - 1}`;
  const cards: { value: Audience; title: string; line: string }[] = [
    {
      value: "new",
      title: "New members only  ·  Recommended",
      line: `Members already onboarding finish on the version they were assigned (v${live}). Nothing breaks mid-flow.`,
    },
    {
      value: "everyone",
      title: "For everyone",
      line: `All ${signed.toLocaleString("en-US")} ${signed === 1 ? "member" : "members"} on ${older} move to v${n}. They’ll be notified that the agreement was updated and can see what changed — no action needed from them.`,
    },
  ];
  return (
    <ModalFrame
      open
      onClose={onCancel}
      title={`Publish version ${n}?`}
      description={`v${n} becomes the live version for this rule. Signed copies of ${older} are untouched and stay legally valid.`}
      size="sm"
      sheet
      footer={
        <div className="flex w-full justify-end gap-4">
          <Button type="button" hierarchy="secondary" size="md" className={TAP} onClick={onCancel}>
            Cancel
          </Button>
          <Button type="button" hierarchy="primary" size="md" className={TAP} onClick={() => onPublish(audience, effective)}>
            {`Publish v${n}`}
          </Button>
        </div>
      }
    >
      <div className="flex flex-col gap-8">
        <div role="radiogroup" aria-labelledby={`${uid}-who`} className="flex flex-col gap-4">
          <span id={`${uid}-who`} className="text-md font-semibold leading-md text-text-primary">{`Who gets v${n}?`}</span>
          {cards.map((c) => (
            <div
              key={c.value}
              className={cn("rounded-xl border border-solid", audience === c.value ? "border-border-brand bg-bg-brand-subtle" : "border-border-subtle bg-bg-surface")}
            >
              <RadioRow name={`${uid}-audience`} checked={audience === c.value} onChange={() => setAudience(c.value)} label={c.title} hint={c.line} />
            </div>
          ))}
        </div>
        <SelectMenu<DayKey>
          label="Effective from"
          value={effective}
          onChange={setEffective}
          options={choices.map((c) => ({ value: c.day, label: `${c.label} · ${dayWords(c.day)}` }))}
          placeholder="Pick a day"
        />
      </div>
    </ModalFrame>
  );
}
