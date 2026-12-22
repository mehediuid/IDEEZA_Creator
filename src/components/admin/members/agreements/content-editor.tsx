"use client";

// Step 2 "Content" of New Requirement / Edit (Figma frames 13–16, 18a, 18b for an Agreement; 19 for a
// Document), in the panel's own parts:
// - Agreement: the editor box — the toolbar B · I · U | H1 · H2 | • List · 1. List · Link and "{ }  Insert
//   variable" at its end; the agreement's title (editable: the Figma draws it as text, but a title has to
//   be written somewhere); "n sections · Members see each section as a separate collapsible block, in this
//   order."; the section cards and "+ Add section".
//   The toolbar writes the marks lib/admin/agreements.ts documents into the section being written: B, I, U
//   wrap the selection in **, *, __; H1, H2, • List and 1. List put "# ", "## ", "- ", "1. " before each
//   picked line (again takes it off); Link asks for the address and writes [words](https://…); a variable
//   goes in at the cursor as {{key}}.
//   A section card: drag handle (pointer drag reorders; keyboard users use Move up / Move down), its number,
//   name, the "Signature block" badge, the chevron that opens it, and ⋮ Rename · Duplicate section · Move up ·
//   Move down · Make signature block (one at a time) · Delete section (asks first, the 18b modal). An open card
//   holds the section's name ("Write section name here") and text ("Write here").
//   Next: Review with an empty section: the red banner "2 sections have no text yet…", the empty cards in
//   red with "This section is empty. Members would see an empty block." / "This section is empty."
// - Document: frame 19 — Accepted file formats (PDF · JPG · PNG · HEIC · DOCX, any number), Maximum file size,
//   Files required, Must stay valid for at least, Review SLA, and "Requirements shown to the member" (each
//   line removable, "Write Rules here and enter", "+  Add requirement line").
// Departures: section numbers count 1, 2, 3 (frame 15 numbered two cards "2"); the variable menu's sample
// values are the newest new member's on Members (the Figma's "Alex Morgan"); the variable menu lists
// {{payment.method}} under Compensation (the Figma's own text uses it, its menu didn't); a section whose
// text is in the card shows it open (frame 14 drew no "done" control: a card closes with its chevron).

import * as React from "react";
import { createPortal } from "react-dom";
import { Add01Icon, ArrowRight01Icon, ArrowUp01Icon, Cancel01Icon, DragDropVerticalIcon, MoreVerticalIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Badge, Banner, Button, ConfirmDialog, IconButton, Menu, ModalFrame, SearchInput, SelectMenu, TextInput, Textarea } from "@/components/ideeza";
import { PANEL, useAnchoredPanel } from "@/components/blog/list/popover";
import { Field } from "@/components/projects/details/contributors/parts";
import {
  FILES_REQUIRED,
  FILE_FORMATS,
  MAX_SIZES,
  REVIEW_SLA,
  VALIDITY,
  VARIABLE_GROUPS,
  emptySectionsOf,
  emptySectionsWords,
  type AgreementContent,
  type DocumentContent,
  type FileFormat,
  type Section,
} from "@/lib/admin/agreements";
import { cn } from "@/lib/utils";
import { TAP, type VariableValues } from "./agreement-parts";

let seq = 0;
export const newSectionId = () => `s-${Date.now().toString(36)}-${(seq++).toString(36)}`;
export const blankSection = (): Section => ({ id: newSectionId(), title: "", body: "" });

type Mark = "bold" | "italic" | "underline" | "h1" | "h2" | "bullet" | "number";
const WRAP: Partial<Record<Mark, string>> = { bold: "**", italic: "*", underline: "__" };
const PREFIX: Partial<Record<Mark, string>> = { h1: "# ", h2: "## ", bullet: "- ", number: "1. " };
const ALL_PREFIX = /^(#{1,2} |- |\d+\. )/;

/** A mark written into a text at a selection; returns the new text and selection. */
function marked(text: string, start: number, end: number, mark: Mark): { text: string; start: number; end: number } {
  const wrap = WRAP[mark];
  if (wrap) {
    const sel = text.slice(start, end);
    const inner = sel || "text";
    const next = `${text.slice(0, start)}${wrap}${inner}${wrap}${text.slice(end)}`;
    return { text: next, start: start + wrap.length, end: start + wrap.length + inner.length };
  }
  const prefix = PREFIX[mark]!;
  const from = text.lastIndexOf("\n", start - 1) + 1;
  const toNl = text.indexOf("\n", end);
  const to = toNl === -1 ? text.length : toNl;
  const lines = text.slice(from, to).split("\n");
  const allOn = lines.every((l) => l.startsWith(prefix));
  const changed = lines.map((l) => (allOn ? l.slice(prefix.length) : `${prefix}${l.replace(ALL_PREFIX, "")}`)).join("\n");
  const next = text.slice(0, from) + changed + text.slice(to);
  return { text: next, start: from, end: from + changed.length };
}

/** The toolbar's tools: DS ghost Buttons at sm, the Figma's words. */
const TOOLS: readonly { mark: Mark | "link"; label: string; aria?: string; className?: string }[] = [
  { mark: "bold", label: "B", aria: "Bold", className: "font-semibold" },
  { mark: "italic", label: "I", aria: "Italic", className: "italic" },
  { mark: "underline", label: "U", aria: "Underline", className: "underline" },
  { mark: "h1", label: "H1", aria: "Heading 1" },
  { mark: "h2", label: "H2", aria: "Heading 2" },
  { mark: "bullet", label: "• List" },
  { mark: "number", label: "1. List" },
  { mark: "link", label: "Link" },
];

// ── The Agreement editor ─────────────────────────────────────────────────────

export function AgreementEditor({
  content,
  onChange,
  showErrors,
  deleteLine,
  samples,
  onCovered,
}: {
  content: AgreementContent;
  onChange: (c: AgreementContent) => void;
  showErrors: boolean;
  /** The 18b modal's second sentence (a new version's draft names who keeps what they signed). */
  deleteLine: string;
  samples: VariableValues;
  /** A dialog of the editor is open over the drawer (it owns the keyboard). */
  onCovered: (covered: boolean) => void;
}) {
  const id = React.useId();
  const [open, setOpen] = React.useState<Set<string>>(() => new Set(content.sections.slice(0, 1).map((s) => s.id)));
  const [asking, setAsking] = React.useState<Section | null>(null);
  const [linking, setLinking] = React.useState(false);
  const bodies = React.useRef(new Map<string, HTMLTextAreaElement>());
  const names = React.useRef(new Map<string, HTMLInputElement>());
  const cards = React.useRef(new Map<string, HTMLDivElement>());
  const last = React.useRef<{ id: string; start: number; end: number } | null>(null);
  const empty = showErrors ? new Set(emptySectionsOf(content)) : new Set<string>();

  React.useEffect(() => onCovered(!!asking || linking), [asking, linking, onCovered]);

  const setSections = (sections: Section[]) => onChange({ ...content, sections });
  const setSection = (sid: string, patch: Partial<Section>) => setSections(content.sections.map((s) => (s.id === sid ? { ...s, ...patch } : s)));
  const openOne = (sid: string, on = true) =>
    setOpen((o) => {
      const n = new Set(o);
      if (on) n.add(sid);
      else n.delete(sid);
      return n;
    });

  /** The section the toolbar writes into: the one last written in, else the first open one. */
  const target = (): { id: string; start: number; end: number } | null => {
    if (last.current && content.sections.some((s) => s.id === last.current!.id)) return last.current;
    const first = content.sections.find((s) => open.has(s.id)) ?? content.sections[0];
    if (!first) return null;
    openOne(first.id);
    return { id: first.id, start: first.body.length, end: first.body.length };
  };
  const writeInto = (t: { id: string; start: number; end: number }, next: { text: string; start: number; end: number }) => {
    setSection(t.id, { body: next.text });
    last.current = { id: t.id, start: next.start, end: next.end };
    // Two frames: the toolbar's menu closes first (its panel took the focus with it).
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        const el = bodies.current.get(t.id);
        if (!el) return;
        el.focus({ preventScroll: true });
        el.setSelectionRange(next.start, next.end);
      }),
    );
  };
  const applyMark = (m: Mark) => {
    const t = target();
    if (!t) return;
    const body = content.sections.find((s) => s.id === t.id)?.body ?? "";
    writeInto(t, marked(body, Math.min(t.start, body.length), Math.min(t.end, body.length), m));
  };
  const insert = (words: string) => {
    const t = target();
    if (!t) return;
    const body = content.sections.find((s) => s.id === t.id)?.body ?? "";
    const a = Math.min(t.start, body.length);
    const b = Math.min(t.end, body.length);
    const text = body.slice(0, a) + words + body.slice(b);
    writeInto(t, { text, start: a + words.length, end: a + words.length });
  };
  const addLink = (url: string) => {
    const t = target();
    if (!t) return;
    const body = content.sections.find((s) => s.id === t.id)?.body ?? "";
    const a = Math.min(t.start, body.length);
    const b = Math.min(t.end, body.length);
    const words = body.slice(a, b) || url.replace(/^https?:\/\//i, "");
    const link = `[${words}](${url})`;
    writeInto(t, { text: body.slice(0, a) + link + body.slice(b), start: a + link.length, end: a + link.length });
  };
  const remember = (sid: string, el: HTMLTextAreaElement) => {
    last.current = { id: sid, start: el.selectionStart, end: el.selectionEnd };
  };

  const move = (sid: string, by: number) => {
    const i = content.sections.findIndex((s) => s.id === sid);
    const j = i + by;
    if (i < 0 || j < 0 || j >= content.sections.length) return;
    const next = [...content.sections];
    [next[i], next[j]] = [next[j], next[i]];
    setSections(next);
  };
  const duplicate = (s: Section) => {
    const i = content.sections.findIndex((x) => x.id === s.id);
    const copy: Section = { id: newSectionId(), title: s.title ? `${s.title} (copy)` : "", body: s.body };
    setSections([...content.sections.slice(0, i + 1), copy, ...content.sections.slice(i + 1)]);
  };
  const makeSignature = (sid: string) =>
    setSections(content.sections.map((s) => (s.id === sid ? { ...s, signature: true as const } : { id: s.id, title: s.title, body: s.body })));
  const rename = (sid: string) => {
    openOne(sid);
    requestAnimationFrame(() => names.current.get(sid)?.focus());
  };
  const addSection = () => {
    const s = blankSection();
    setSections([...content.sections, s]);
    openOne(s.id);
    requestAnimationFrame(() => names.current.get(s.id)?.focus());
  };

  // Pointer drag on a card's handle: the card moves past the middle of the one it passes.
  const drag = React.useRef<string | null>(null);
  const onHandleDown = (e: React.PointerEvent, sid: string) => {
    if (e.button !== 0) return;
    drag.current = sid;
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onHandleMove = (e: React.PointerEvent) => {
    const sid = drag.current;
    if (!sid) return;
    const i = content.sections.findIndex((s) => s.id === sid);
    const above = content.sections[i - 1];
    const below = content.sections[i + 1];
    const mid = (x: Section | undefined) => {
      const r = x ? cards.current.get(x.id)?.getBoundingClientRect() : null;
      return r ? r.top + r.height / 2 : null;
    };
    const up = mid(above);
    const down = mid(below);
    if (up !== null && e.clientY < up) move(sid, -1);
    else if (down !== null && e.clientY > down) move(sid, 1);
  };
  const onHandleUp = () => {
    drag.current = null;
  };

  const n = content.sections.length;
  const emptyCount = showErrors ? emptySectionsOf(content).length : 0;

  return (
    <div className="flex flex-col overflow-hidden rounded-xl border border-solid border-border-subtle">
      <div role="toolbar" aria-label="Formatting" className="flex flex-wrap items-center gap-1 bg-bg-subtle px-4 py-3">
        {TOOLS.map((t) => (
          <Button
            key={t.mark}
            type="button"
            hierarchy="ghost"
            size="sm"
            className={cn(TAP, t.className)}
            aria-label={t.aria}
            onClick={() => (t.mark === "link" ? setLinking(true) : applyMark(t.mark))}
          >
            {t.label}
          </Button>
        ))}
        <span className="flex-1" />
        <VariableMenu samples={samples} onInsert={(key) => insert(`{{${key}}}`)} />
      </div>

      <div className="flex flex-col gap-6 px-8 py-8">
        <TextInput
          aria-label="Agreement title"
          size="xl"
          value={content.title}
          onValueChange={(title) => onChange({ ...content, title })}
          placeholder="Write the agreement’s title"
          maxLength={120}
          invalid={showErrors && !content.title.trim()}
          className="font-semibold"
        />
        {showErrors && !content.title.trim() && <span className="-mt-4 text-sm leading-sm text-text-error">Write the agreement’s title.</span>}
        <p className="m-0 text-sm leading-sm text-text-tertiary">
          {`${n} ${n === 1 ? "section" : "sections"} · Members see each section as a separate collapsible block, in this order.`}
        </p>
        {emptyCount > 0 && <Banner tone="error">{emptySectionsWords(emptyCount)}</Banner>}

        <ol className="m-0 flex list-none flex-col gap-5 p-0">
          {content.sections.map((s, i) => {
            const isOpen = open.has(s.id);
            const bad = empty.has(s.id) || (showErrors && !s.title.trim());
            return (
              <li
                key={s.id}
                ref={(el) => {
                  if (el) cards.current.set(s.id, el as unknown as HTMLDivElement);
                  else cards.current.delete(s.id);
                }}
                className={cn(
                  "flex flex-col overflow-hidden rounded-xl border border-solid bg-bg-surface",
                  bad ? "border-border-error" : isOpen ? "border-border-brand" : "border-border-subtle",
                )}
              >
                <div className={cn("flex items-center gap-3 px-4 py-2", isOpen && "bg-bg-brand-subtle")}>
                  <IconButton
                    type="button"
                    hierarchy="ghost"
                    size="sm"
                    aria-label={`Drag ${s.title || `section ${i + 1}`} to reorder`}
                    onPointerDown={(e) => onHandleDown(e, s.id)}
                    onPointerMove={onHandleMove}
                    onPointerUp={onHandleUp}
                    onPointerCancel={onHandleUp}
                    className="cursor-grab touch-none text-text-tertiary active:cursor-grabbing"
                    icon={<Icon icon={DragDropVerticalIcon} size={16} />}
                  />
                  <span className="w-[16px] shrink-0 text-sm leading-sm text-text-tertiary">{i + 1}</span>
                  <span className={cn("min-w-0 flex-1 truncate text-lg font-semibold leading-lg", s.title ? "text-text-primary" : "text-text-tertiary")}>
                    {s.title || "Untitled section"}
                  </span>
                  {s.signature && <Badge tone="brand">Signature block</Badge>}
                  <IconButton
                    type="button"
                    hierarchy="ghost"
                    size="sm"
                    aria-expanded={isOpen}
                    aria-controls={`${id}-${s.id}`}
                    aria-label={`${isOpen ? "Close" : "Open"} ${s.title || `section ${i + 1}`}`}
                    onClick={() => openOne(s.id, !isOpen)}
                    className={TAP}
                    icon={<Icon icon={isOpen ? ArrowUp01Icon : ArrowRight01Icon} size={16} />}
                  />
                  <Menu
                    label={`Section ${i + 1} actions`}
                    align="end"
                    items={[
                      { id: "rename", label: "Rename", onSelect: () => rename(s.id) },
                      { id: "duplicate", label: "Duplicate section", onSelect: () => duplicate(s) },
                      { id: "up", label: "Move up", disabled: i === 0, hint: i === 0 ? "It is the first section." : undefined, onSelect: () => move(s.id, -1) },
                      {
                        id: "down",
                        label: "Move down",
                        disabled: i === n - 1,
                        hint: i === n - 1 ? "It is the last section." : undefined,
                        onSelect: () => move(s.id, 1),
                      },
                      {
                        id: "signature",
                        label: "Make signature block",
                        disabled: !!s.signature,
                        hint: s.signature ? "It is the signature block. Making another section one moves it there." : undefined,
                        onSelect: () => makeSignature(s.id),
                      },
                      { id: "delete", label: "Delete section", danger: true, divider: true, onSelect: () => setAsking(s) },
                    ]}
                    trigger={(props) => (
                      <IconButton
                        {...props}
                        type="button"
                        hierarchy="ghost"
                        size="sm"
                        className={TAP}
                        aria-label={`Actions for ${s.title || `section ${i + 1}`}`}
                        icon={<Icon icon={MoreVerticalIcon} size={16} />}
                      />
                    )}
                  />
                </div>
                {!isOpen && empty.has(s.id) && <p className="m-0 px-8 pb-4 text-sm leading-sm text-text-error">This section is empty.</p>}
                {isOpen && (
                  <div id={`${id}-${s.id}`} className="flex flex-col gap-4 border-t border-solid border-border-subtle px-8 pb-8 pt-6">
                    <TextInput
                      ref={(el) => {
                        if (el) names.current.set(s.id, el);
                        else names.current.delete(s.id);
                      }}
                      aria-label={`Section ${i + 1} name`}
                      size="lg"
                      value={s.title}
                      onValueChange={(v) => setSection(s.id, { title: v })}
                      placeholder="Write section name here"
                      maxLength={80}
                      invalid={showErrors && !s.title.trim()}
                    />
                    {showErrors && !s.title.trim() && <span className="text-sm leading-sm text-text-error">Every section needs a name.</span>}
                    <Textarea
                      ref={(el) => {
                        if (el) bodies.current.set(s.id, el);
                        else bodies.current.delete(s.id);
                      }}
                      aria-label={`Section ${i + 1} text`}
                      value={s.body}
                      onValueChange={(v) => setSection(s.id, { body: v })}
                      onSelect={(e) => remember(s.id, e.currentTarget)}
                      onKeyUp={(e) => remember(s.id, e.currentTarget)}
                      onFocus={(e) => remember(s.id, e.currentTarget)}
                      onBlur={(e) => remember(s.id, e.currentTarget)}
                      onInput={(e) => remember(s.id, e.currentTarget)}
                      placeholder={empty.has(s.id) ? "Write the text for this section…" : "Write here"}
                      rows={6}
                      invalid={empty.has(s.id)}
                      maxLength={8000}
                    />
                    {empty.has(s.id) && <span className="text-sm leading-sm text-text-error">This section is empty. Members would see an empty block.</span>}
                  </div>
                )}
              </li>
            );
          })}
        </ol>
        {showErrors && n === 0 && <span className="text-sm leading-sm text-text-error">Add at least one section.</span>}
        <Button
          type="button"
          hierarchy="secondary"
          size="lg"
          className={cn("w-full", TAP)}
          onClick={addSection}
          iconLeading={<Icon icon={Add01Icon} size={18} />}
        >
          Add section
        </Button>
      </div>

      <ConfirmDialog
        open={!!asking}
        tone="danger"
        title={asking ? `Delete “${asking.title || "Untitled section"}”?` : ""}
        confirmLabel="Delete section"
        onCancel={() => setAsking(null)}
        onConfirm={() => {
          if (asking) setSections(content.sections.filter((s) => s.id !== asking.id));
          setAsking(null);
        }}
      >
        {`This section and everything written in it will be removed ${deleteLine}`}
      </ConfirmDialog>
      <LinkDialog open={linking} onClose={() => setLinking(false)} onAdd={(url) => addLink(url)} />
    </div>
  );
}

function LinkDialog({ open, onClose, onAdd }: { open: boolean; onClose: () => void; onAdd: (url: string) => void }) {
  const id = React.useId();
  const [url, setUrl] = React.useState("");
  const [tried, setTried] = React.useState(false);
  const ok = /^https?:\/\/[^\s.]+\.[^\s]+$/i.test(url.trim());
  const close = () => {
    setUrl("");
    setTried(false);
    onClose();
  };
  return (
    <ModalFrame
      open={open}
      onClose={close}
      title="Add a link"
      size="xs"
      sheet
      footer={
        <div className="flex w-full justify-end gap-4">
          <Button type="button" hierarchy="secondary" size="md" className={TAP} onClick={close}>
            Cancel
          </Button>
          <Button type="submit" form={`${id}-form`} hierarchy="primary" size="md" className={TAP}>
            Add link
          </Button>
        </div>
      }
    >
      <form
        id={`${id}-form`}
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          setTried(true);
          if (!ok) return;
          onAdd(url.trim());
          close();
        }}
      >
        <Field label="Address" htmlFor={`${id}-url`} error={tried && !ok ? "Write a web address that starts with https://" : null} errorId={`${id}-err`}>
          <TextInput
            id={`${id}-url`}
            value={url}
            onValueChange={setUrl}
            placeholder="https://"
            inputMode="url"
            autoComplete="off"
            invalid={tried && !ok}
            aria-describedby={tried && !ok ? `${id}-err` : undefined}
          />
        </Field>
      </form>
    </ModalFrame>
  );
}

/** "{ }  Insert variable" and its menu (frame 16): search, the four groups, each variable with a sample value. */
function VariableMenu({ samples, onInsert }: { samples: VariableValues; onInsert: (key: string) => void }) {
  const uid = React.useId();
  const [open, setOpen] = React.useState(false);
  const [q, setQ] = React.useState("");
  const triggerRef = React.useRef<HTMLButtonElement>(null);
  const panelRef = React.useRef<HTMLDivElement>(null);
  const searchRef = React.useRef<HTMLInputElement>(null);
  const close = React.useCallback((restore: boolean) => {
    setOpen(false);
    if (restore) triggerRef.current?.focus({ preventScroll: true });
  }, []);
  useAnchoredPanel({ open, triggerRef, panelRef, align: "end", onDismiss: close, remeasure: q });
  React.useLayoutEffect(() => {
    if (open) searchRef.current?.focus({ preventScroll: true });
  }, [open]);
  const t = q.trim().toLowerCase();
  const groups = VARIABLE_GROUPS.map((g) => ({ ...g, keys: g.keys.filter((k) => !t || k.includes(t) || (samples[k] ?? "").toLowerCase().includes(t)) })).filter(
    (g) => g.keys.length,
  );

  return (
    <>
      <Button
        ref={triggerRef}
        type="button"
        hierarchy="outline-brand"
        size="sm"
        className={TAP}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? `${uid}-panel` : undefined}
        onClick={() => {
          setQ("");
          setOpen((o) => !o);
        }}
      >
        {"{ } Insert variable"}
      </Button>
      {open
        ? createPortal(
            <div
              ref={panelRef}
              id={`${uid}-panel`}
              role="dialog"
              aria-label="Insert variable"
              onKeyDown={(e) => {
                if (e.key === "Escape") {
                  e.preventDefault();
                  close(true);
                }
              }}
              className={cn(PANEL, "flex w-[340px] max-w-[calc(100vw-16px)] flex-col overflow-hidden p-0")}
            >
              <div className="p-4">
                <SearchInput
                  ref={searchRef}
                  value={q}
                  onValueChange={setQ}
                  onClear={() => setQ("")}
                  placeholder="Search variables"
                  aria-label="Search variables"
                />
              </div>
              <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto px-2 pb-4">
                {groups.map((g) => (
                  <div key={g.group} role="group" aria-label={g.group} className="flex flex-col">
                    <span className="px-6 py-2 text-sm font-semibold uppercase leading-sm text-text-tertiary">{g.group}</span>
                    {g.keys.map((k) => (
                      <Button
                        key={k}
                        type="button"
                        hierarchy="ghost"
                        size="sm"
                        onClick={() => {
                          onInsert(k);
                          close(false);
                        }}
                        className={cn("w-full justify-between", TAP)}
                      >
                        <span className="text-text-brand">{`{{${k}}}`}</span>
                        <span className="min-w-0 truncate font-regular text-text-tertiary">{samples[k] || "—"}</span>
                      </Button>
                    ))}
                  </div>
                ))}
                {!groups.length && <p className="m-0 px-6 py-2 text-md leading-md text-text-secondary">{`No variable matches “${q.trim()}”.`}</p>}
              </div>
            </div>,
            document.body,
          )
        : null}
    </>
  );
}

// ── The Document form ────────────────────────────────────────────────────────

const opts = (xs: readonly string[]) => xs.map((x) => ({ value: x, label: x }));

export function DocumentForm({ content, onChange, showErrors }: { content: DocumentContent; onChange: (c: DocumentContent) => void; showErrors: boolean }) {
  const id = React.useId();
  const [line, setLine] = React.useState("");
  const lineRef = React.useRef<HTMLInputElement>(null);
  const set = <K extends keyof DocumentContent>(k: K, v: DocumentContent[K]) => onChange({ ...content, [k]: v });
  const toggle = (f: FileFormat) =>
    set("formats", content.formats.includes(f) ? content.formats.filter((x) => x !== f) : FILE_FORMATS.filter((x) => x === f || content.formats.includes(x)));
  const addLine = () => {
    const t = line.trim();
    if (!t) {
      lineRef.current?.focus();
      return;
    }
    set("lines", [...content.lines, t]);
    setLine("");
    lineRef.current?.focus();
  };
  const noFormats = showErrors && !content.formats.length;
  const noLines = showErrors && !content.lines.some((l) => l.trim());

  return (
    <div className="flex flex-col gap-8 [container-type:inline-size]">
      <div role="group" aria-labelledby={`${id}-formats`} className="flex flex-col gap-4">
        <span id={`${id}-formats`} className="text-md font-medium leading-md text-text-primary">
          Accepted file formats
        </span>
        <div className="flex flex-wrap gap-4">
          {FILE_FORMATS.map((f) => {
            const on = content.formats.includes(f);
            return (
              <Button key={f} type="button" hierarchy={on ? "outline-brand" : "secondary"} size="md" aria-pressed={on} onClick={() => toggle(f)} className={TAP}>
                {f}
              </Button>
            );
          })}
        </div>
        {noFormats && <span className="text-sm leading-sm text-text-error">Pick at least one file format.</span>}
      </div>
      <div className="grid grid-cols-1 gap-8 [@container(min-width:520px)]:grid-cols-2">
        <SelectMenu label="Maximum file size" value={content.maxSize} onChange={(v) => set("maxSize", v)} options={opts(MAX_SIZES)} placeholder="Pick a size" />
        <SelectMenu label="Files required" value={content.files} onChange={(v) => set("files", v)} options={opts(FILES_REQUIRED)} placeholder="Pick how many" />
        <SelectMenu
          label="Must stay valid for at least"
          value={content.validity}
          onChange={(v) => set("validity", v)}
          options={opts(VALIDITY)}
          placeholder="Pick how long"
        />
        <SelectMenu label="Review SLA" value={content.sla} onChange={(v) => set("sla", v)} options={opts(REVIEW_SLA)} placeholder="Pick a time" />
      </div>
      <section
        aria-labelledby={`${id}-lines`}
        className={cn("flex flex-col overflow-hidden rounded-xl border border-solid", noLines ? "border-border-error" : "border-border-subtle")}
      >
        <h3 id={`${id}-lines`} className="m-0 bg-bg-subtle px-7 py-4 text-md font-semibold leading-md text-text-primary">
          Requirements shown to the member
        </h3>
        <div className="flex flex-col gap-4 px-7 py-6">
          {content.lines.length > 0 && (
            <ul className="m-0 flex list-disc flex-col gap-1 pl-8">
              {content.lines.map((l, i) => (
                <li key={`${i}:${l}`} className="text-md leading-md text-text-secondary">
                  <span className="flex items-center gap-4">
                    <span className="min-w-0 flex-1">{l}</span>
                    <IconButton
                      type="button"
                      hierarchy="ghost"
                      size="sm"
                      className={TAP}
                      aria-label={`Remove “${l}”`}
                      onClick={() =>
                        set(
                          "lines",
                          content.lines.filter((_, j) => j !== i),
                        )
                      }
                      icon={<Icon icon={Cancel01Icon} size={16} />}
                    />
                  </span>
                </li>
              ))}
            </ul>
          )}
          <TextInput
            ref={lineRef}
            aria-label="A requirement line"
            size="lg"
            value={line}
            onValueChange={setLine}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                addLine();
              }
            }}
            placeholder="Write Rules here and enter"
            maxLength={160}
          />
          <Button
            type="button"
            hierarchy="ghost"
            size="sm"
            onClick={addLine}
            className={cn("w-fit text-text-brand hover:text-text-brand", TAP)}
            iconLeading={<Icon icon={Add01Icon} size={14} />}
          >
            Add requirement line
          </Button>
          {noLines && <span className="text-sm leading-sm text-text-error">Write at least one line for the member.</span>}
        </div>
      </section>
    </div>
  );
}
