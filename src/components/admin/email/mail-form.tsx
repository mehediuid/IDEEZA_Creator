"use client";

// The writing fields Email shares (Figma b06–b18 composer, a16 Reply, a17 Forward), in DS parts:
// - The composer's fields are DS Text Inputs, as drawn: "To" with the addresses typed in it, the chosen
//   group as a DS Tag with ✕ (b15), and at its right "Cc" "Bcc" and the "Choose Group ▾" button; Cc opens
//   its row with "Bcc" at its right, Bcc its own (b11, b12). Leaving a field with a wrong address says
//   "Invalid email. Please enter a valid one." (the Figma's words). Then "Subject".
// - Choose Group lists the Groups folder, one a pick (b13); none yet: "No Group found" + Create Group (b14).
// - Reply's box opens with "Reply to Name (address)" and ✕ (a16); Forward's with "Forward to :" an address
//   and ✕ (a17).
// - The message (mail-editor), the files as full-width rows "name (size)" with ✕ (b10, a17).
// - The footer: the template button (✓ on the template the mail is written from, Reset) when the message is
//   empty or from a template (b07, b16–b18); "Save as Template" in its place once words are written by hand
//   (b10–b12); and "Send Email" with its paper plane (held with why in a tooltip).

import * as React from "react";
import { Add01Icon, ArrowDown01Icon, Cancel01Icon, Files02Icon, PackageOpenIcon, RotateLeft01Icon, SentIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Button, IconButton, Menu, ModalFrame, Tag, TextInput, type MenuItem } from "@/components/ideeza";
import { Field } from "@/components/projects/details/contributors/parts";
import {
  ATTACH_ACCEPT,
  SUBJECT_MAX,
  TEMPLATE_NAME_MAX,
  INVALID_EMAIL,
  addressProblemOf,
  fillVariable,
  firstOf,
  isEmptyBody,
  sendHeldOf,
  templateHeldOf,
  withTemplateApplied,
  type ComposeForm,
  type Directory,
  type Group,
  type Template,
} from "@/lib/admin/email";
import { cn } from "@/lib/utils";
import { FileRows, HELD, TAP, TAP_SQUARE, Tip } from "./email-parts";
import { MailEditor, type EditorSize, type MailEditorApi } from "./mail-editor";
import { mailFilesOf } from "./mail-files";
import { TemplateFoot, TemplateHead } from "./templates";

// ── Recipients ───────────────────────────────────────────────────────────────

/** The typed words as addresses: split at commas, semicolons and spaces, each once. */
const partsOf = (text: string) =>
  text
    .split(/[,;\s]+/)
    .map((x) => x.trim().toLowerCase())
    .filter((x, i, all) => x && all.indexOf(x) === i);

/** An address field drawn as the DS Text Input with its label as the field's prefix ("To", "Cc", "Bcc",
 *  "Forward to :"), the addresses typed in it as the Figma shows them ("To ideeza@gmail.com", b10), and the
 *  field's own controls at its right (Cc · Bcc · Choose Group). Leaving the field with a wrong address says
 *  "Invalid email. Please enter a valid one." (the Figma's words, b30). */
export function RecipientField({
  label,
  value,
  onChange,
  placeholder = "",
  action,
  autoFocus,
  name,
}: {
  label: string;
  value: string[];
  onChange: (v: string[]) => void;
  placeholder?: string;
  /** Controls inside the field at its right (Cc · Bcc · Choose Group, and the chosen group). */
  action?: React.ReactNode;
  autoFocus?: boolean;
  /** Read out for the field ("To"). */
  name?: string;
}) {
  const id = React.useId();
  const [text, setText] = React.useState(() => value.join(", "));
  const [error, setError] = React.useState<string | null>(null);
  // An outside change (a reply's sender) is written into the field.
  if (partsOf(text).join() !== value.join()) setText(value.join(", "));
  return (
    <div className="flex flex-col gap-1">
      <TextInput
        id={id}
        type="email"
        multiple
        size="lg"
        prefixText={label}
        aria-label={name ?? label}
        autoFocus={autoFocus}
        value={text}
        placeholder={placeholder}
        invalid={!!error}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        onValueChange={(v) => {
          setText(v);
          if (error) setError(null);
          onChange(partsOf(v));
        }}
        onBlur={() => setError(partsOf(text).some((x) => addressProblemOf(x, []) !== null) ? INVALID_EMAIL : null)}
        action={action}
      />
      {error && (
        <p id={`${id}-error`} role="alert" className="m-0 text-sm leading-sm text-text-error">
          {error}
        </p>
      )}
    </div>
  );
}

function GroupMenu({
  groups,
  value,
  onChange,
  onCreateGroup,
}: {
  groups: readonly Group[];
  value: string | null;
  onChange: (id: string | null) => void;
  onCreateGroup: () => void;
}) {
  // The Figma's list (b13): one group a pick; none yet (b14): "No Group found" and Create Group, which opens
  // the Groups folder's Create New Group.
  const items: MenuItem[] = groups.length
    ? groups.map((g): MenuItem => ({ id: g.id, label: g.name, selected: g.id === value, onSelect: () => onChange(g.id) }))
    : [
        { id: "empty", label: "No Group found", icon: <Icon icon={PackageOpenIcon} size={16} />, disabled: true },
        { id: "create", label: "Create Group", icon: <Icon icon={Add01Icon} size={16} />, onSelect: onCreateGroup },
      ];
  return (
    <Menu
      label="Choose Group"
      align="end"
      items={items}
      trigger={(p) => (
        <Button
          {...p}
          type="button"
          hierarchy="secondary"
          size="sm"
          iconTrailing={<Icon icon={ArrowDown01Icon} size={14} />}
          className={cn("text-text-brand hover:text-text-brand", TAP)}
        >
          Choose Group
        </Button>
      )}
    />
  );
}

// ── The form ─────────────────────────────────────────────────────────────────

export type FormVariant = "compose" | "reply" | "forward";

export function MailForm({
  variant,
  form,
  onChange,
  dir,
  groups,
  templates,
  onSend,
  onSaveTemplate,
  onCreateGroup,
  replyTo,
  bodySize = "md",
  autoFocusBody,
  onDiscard,
}: {
  variant: FormVariant;
  form: ComposeForm;
  onChange: (f: ComposeForm) => void;
  dir: Directory;
  groups: readonly Group[];
  templates: readonly Template[];
  onSend: () => void;
  onSaveTemplate: (name: string) => void;
  onCreateGroup: () => void;
  /** Reply: "Reply to Name (address)" over the box. */
  replyTo?: string;
  bodySize?: EditorSize;
  autoFocusBody?: boolean;
  /** Reply and Forward: close the box without sending. */
  onDiscard?: () => void;
}) {
  const heldId = React.useId();
  const fileRef = React.useRef<HTMLInputElement>(null);
  const editorRef = React.useRef<MailEditorApi | null>(null);
  // The Figma's "Cc Bcc" (b10–b12): Cc opens its row (Bcc then waits at its right), Bcc its own row.
  const [ccOpen, setCcOpen] = React.useState(form.cc.length > 0);
  const [bccOpen, setBccOpen] = React.useState(form.bcc.length > 0);
  const [fileProblem, setFileProblem] = React.useState<string | null>(null);
  const [naming, setNaming] = React.useState(false);
  const held = sendHeldOf(form);
  const group = form.group ? groups.find((g) => g.id === form.group) : null;
  const set = (patch: Partial<ComposeForm>) => onChange({ ...form, ...patch });
  const written = !isEmptyBody(form.body);
  const tpl = form.template ? templates.find((t) => t.id === form.template) : null;

  const attach = async (list: FileList | null) => {
    if (!list?.length) return;
    const { files, problem } = await mailFilesOf(list, form.files.length);
    setFileProblem(problem);
    if (files.length) onChange({ ...form, files: [...form.files, ...files] });
  };

  // The template menu (b16, b18): the templates, the one the mail is written from ticked, and Reset to
  // put its words back.
  const templateItems: MenuItem[] = [
    ...templates.map((t): MenuItem => ({
      id: t.id,
      label: t.name,
      selected: t.id === form.template,
      onSelect: () => onChange(withTemplateApplied(form, t, dir)),
    })),
    ...(tpl
      ? [
          {
            id: "reset",
            label: "Reset",
            icon: <Icon icon={RotateLeft01Icon} size={16} />,
            divider: true,
            onSelect: () =>
              onChange(withTemplateApplied({ ...form, subject: "", files: form.files.filter((f) => !tpl.files.some((x) => x.name === f.name)) }, tpl, dir)),
          } satisfies MenuItem,
        ]
      : []),
    ...(!templates.length ? [{ id: "none", label: "No templates yet", disabled: true } satisfies MenuItem] : []),
  ];

  const ccButton = (onClick: () => void, word: string) => (
    <Button type="button" hierarchy="ghost" size="sm" className={cn("px-2 font-regular tracking-normal", TAP)} onClick={onClick}>
      {word}
    </Button>
  );
  const closeButton = onDiscard && (
    <IconButton
      type="button"
      hierarchy="ghost"
      size="sm"
      aria-label={variant === "reply" ? "Close the reply" : "Close the forward"}
      onClick={onDiscard}
      icon={<Icon icon={Cancel01Icon} size={16} />}
      className={cn("ml-auto text-text-secondary hover:text-text-primary", TAP_SQUARE)}
    />
  );
  // With words written by hand the footer offers Save as Template in the template button's place (b10–b12);
  // empty, or written from a template, the template button (b07, b16–b18).
  const offerSave = variant === "compose" && written && !form.template;
  const editor = (
    <MailEditor
      apiRef={editorRef}
      label="Message"
      value={form.body}
      onChange={(body) => set({ body })}
      size={bodySize}
      onAttach={() => fileRef.current?.click()}
      autoFocus={autoFocusBody}
      above={variant === "compose" && tpl ? <TemplateHead banner={tpl.banner} /> : undefined}
      below={variant === "compose" && tpl ? <TemplateFoot /> : undefined}
    />
  );
  const boxed = variant !== "compose";
  const send = (
    <Button
      type="button"
      hierarchy="primary"
      size="md"
      iconTrailing={<Icon icon={SentIcon} size={16} />}
      aria-disabled={held ? true : undefined}
      aria-describedby={held ? heldId : undefined}
      className={cn(TAP, HELD)}
      onClick={() => !held && onSend()}
    >
      Send Email
    </Button>
  );

  return (
    <div className="flex min-h-0 flex-col gap-4">
      {variant === "reply" && (
        // The reply box's head (a16): whom it answers and ✕.
        <div className="flex items-center gap-4 border-0 border-b border-solid border-border-subtle py-2 pl-8 pr-4">
          <p className="m-0 min-w-0 flex-1 text-md font-medium leading-md text-text-primary">Reply to {replyTo}</p>
          {closeButton}
        </div>
      )}
      {variant === "forward" && (
        // The forward box's head (a17): "Forward to :" an address, and ✕.
        <div className="flex items-start gap-2 border-0 border-b border-solid border-border-subtle py-4 pl-8 pr-4">
          <div className="min-w-0 flex-1">
            <RecipientField label="Forward to :" name="Forward to" value={form.to} onChange={(to) => set({ to })} placeholder="Enter an email here" autoFocus />
          </div>
          <span className="pt-1">{closeButton}</span>
        </div>
      )}
      {variant === "compose" && (
        <div className="flex flex-col gap-4">
          <RecipientField
            label="To"
            value={form.to}
            onChange={(to) => {
              // A template's {Name} is filled once the mail goes to one person the panel knows.
              const name = to.length === 1 && !form.group ? dir.get(to[0]) : undefined;
              if (name && (form.body.includes("{Name}") || form.subject.includes("{Name}")))
                set({ to, body: fillVariable(form.body, "Name", firstOf(name)), subject: fillVariable(form.subject, "Name", firstOf(name)) });
              else set({ to });
            }}
            action={
              <span className="flex shrink-0 items-center gap-2">
                {group && (
                  <Tag size="sm" onDismiss={() => set({ group: null })} dismissLabel={`Send to no group: remove ${group.name}`}>
                    {group.name}
                  </Tag>
                )}
                {!ccOpen && ccButton(() => setCcOpen(true), "Cc")}
                {!bccOpen && !ccOpen && ccButton(() => setBccOpen(true), "Bcc")}
                <GroupMenu groups={groups} value={form.group} onChange={(g) => set({ group: g })} onCreateGroup={onCreateGroup} />
              </span>
            }
          />
          {ccOpen && <RecipientField label="Cc" value={form.cc} onChange={(cc) => set({ cc })} action={!bccOpen ? ccButton(() => setBccOpen(true), "Bcc") : undefined} />}
          {bccOpen && <RecipientField label="Bcc" value={form.bcc} onChange={(bcc) => set({ bcc })} />}
          <TextInput size="lg" aria-label="Subject" value={form.subject} maxLength={SUBJECT_MAX} placeholder="Subject" onValueChange={(subject) => set({ subject })} />
        </div>
      )}
      <div className={cn("flex min-h-0 flex-col gap-4", boxed && "px-8")}>
        {editor}
        <input
          ref={fileRef}
          type="file"
          multiple
          accept={ATTACH_ACCEPT}
          className="sr-only"
          tabIndex={-1}
          aria-hidden
          onChange={(e) => {
            void attach(e.target.files);
            e.target.value = "";
          }}
        />
        {fileProblem && (
          <p role="alert" className="m-0 text-sm leading-sm text-text-error">
            {fileProblem}
          </p>
        )}
        {form.files.length > 0 && <FileRows files={form.files} onRemove={(i) => set({ files: form.files.filter((_, j) => j !== i) })} />}
      </div>
      <div className={cn("flex flex-wrap items-center justify-end gap-4", boxed && "px-8 pb-8")}>
        {offerSave ? (
          <Button type="button" hierarchy="secondary" size="md" className={cn("text-text-brand hover:text-text-brand", TAP)} onClick={() => setNaming(true)}>
            Save as Template
          </Button>
        ) : (
          <Menu
            label="Templates"
            align="end"
            items={templateItems}
            trigger={(p) => (
              <IconButton
                {...p}
                type="button"
                hierarchy="secondary"
                size="md"
                aria-label={tpl ? `Template: ${tpl.name}` : "Write from a template"}
                icon={<Icon icon={Files02Icon} size={20} />}
                className={cn("text-text-brand", TAP_SQUARE)}
              />
            )}
          />
        )}
        {held ? <Tip label={held}>{send}</Tip> : send}
        {held && (
          <span id={heldId} className="sr-only">
            {held}
          </span>
        )}
      </div>
      {naming && (
        <NameTemplateDialog
          initial={form.subject.trim().slice(0, TEMPLATE_NAME_MAX)}
          templates={templates}
          body={form.body}
          onClose={() => setNaming(false)}
          onSave={(name) => {
            setNaming(false);
            onSaveTemplate(name);
          }}
        />
      )}
    </div>
  );
}

function NameTemplateDialog({
  initial,
  templates,
  body,
  onClose,
  onSave,
}: {
  initial: string;
  templates: readonly Template[];
  body: string;
  onClose: () => void;
  onSave: (name: string) => void;
}) {
  const id = React.useId();
  const [name, setName] = React.useState(initial);
  const [tried, setTried] = React.useState(false);
  const held = templateHeldOf({ name, subject: "", body, files: [] }, templates);
  const save = () => {
    setTried(true);
    if (!held) onSave(name.trim());
  };
  return (
    <ModalFrame
      open
      onClose={onClose}
      title="Save as Template"
      size="xs"
      sheet
      footer={
        <div className="ml-auto flex flex-wrap items-center justify-end gap-6">
          <Button type="button" hierarchy="secondary" size="md" className={TAP} onClick={onClose}>
            Cancel
          </Button>
          <Button type="button" hierarchy="primary" size="md" aria-disabled={held ? true : undefined} className={cn(TAP, HELD)} onClick={save}>
            Save Template
          </Button>
        </div>
      }
    >
      <Field label="Email Template Name" htmlFor={id} error={tried ? held : null} errorId={`${id}-error`}>
        <TextInput
          id={id}
          value={name}
          maxLength={TEMPLATE_NAME_MAX}
          onValueChange={setName}
          invalid={tried && !!held}
          aria-describedby={tried && held ? `${id}-error` : undefined}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              save();
            }
          }}
        />
      </Field>
    </ModalFrame>
  );
}
