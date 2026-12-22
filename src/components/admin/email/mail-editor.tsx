"use client";

// The message box of every Email writing place (the composer, Reply, Forward, a template): the words, and
// the Figma's formatting bar inside the box's foot — the AI button at the left, then link · picture · bold ·
// underline · quote · align left · centre · align right · bulleted list at the right.
//
// It is written with TipTap, the library of the creator blog's editor (blog/editor/body-editor.tsx), with
// the tools the Figma draws: the blog's own body editor can't take underline or a mail's alignment (its
// schema is the blog's), so the mail keeps a small editor of its own on the same library, its HTML made by
// the editor's schema (nothing the schema doesn't know is ever kept). The picture tool attaches a picture or
// a file to the mail (the Figma draws no other way to attach one). The AI button stays greyed with why:
// writing with AI isn't part of Email yet. Each tool says what it does on hover and focus, and is pressed
// while it applies where the caret is.

import * as React from "react";
import { EditorContent, useEditor, type Editor } from "@tiptap/react";
import { Extension } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import { Placeholder } from "@tiptap/extensions";
import {
  Image01Icon,
  LeftToRightListBulletIcon,
  Link01Icon,
  QuoteDownIcon,
  SparklesIcon,
  TextAlignCenterIcon,
  TextAlignLeftIcon,
  TextAlignRightIcon,
  TextBoldIcon,
  TextUnderlineIcon,
} from "@hugeicons/core-free-icons";
import { Icon, type IconValue } from "@/components/dashboard/icon";
import { Button, IconButton, ModalFrame, TextInput } from "@/components/ideeza";
import { Field } from "@/components/projects/details/contributors/parts";
import { cn } from "@/lib/utils";
import { HELD, TAP_SQUARE, Tip } from "./email-parts";

type Align = "left" | "center" | "right";

/** Paragraph alignment, kept as the paragraph's own style (no new dependency). */
const TextAlign = Extension.create({
  name: "mailAlign",
  addGlobalAttributes() {
    return [
      {
        types: ["paragraph", "heading"],
        attributes: {
          align: {
            default: null,
            parseHTML: (el) => {
              const a = (el as HTMLElement).style.textAlign;
              return a === "center" || a === "right" ? a : null;
            },
            renderHTML: (attrs) => (attrs.align ? { style: `text-align: ${attrs.align}` } : {}),
          },
        },
      },
    ];
  },
});

const setAlign = (editor: Editor, align: Align) =>
  editor
    .chain()
    .focus()
    .updateAttributes("paragraph", { align: align === "left" ? null : align })
    .updateAttributes("heading", { align: align === "left" ? null : align })
    .run();
const alignNow = (editor: Editor): Align => (editor.getAttributes("paragraph").align as Align | null) ?? "left";

/** The words as an e-mail reads them: paragraphs, bold, underline, quotes, lists, links, alignment. */
export const MAIL_PROSE = cn(
  "text-md leading-md text-text-primary outline-none",
  "[&_p]:m-0 [&_p+p]:mt-4 [&_p]:min-h-[1lh] [&_strong]:font-semibold [&_u]:underline",
  "[&_a]:text-text-brand [&_a]:underline",
  "[&_ul]:my-2 [&_ul]:list-disc [&_ul]:pl-10 [&_ol]:my-2 [&_ol]:list-decimal [&_ol]:pl-10",
  "[&_blockquote]:my-2 [&_blockquote]:border-0 [&_blockquote]:border-l-2 [&_blockquote]:border-solid [&_blockquote]:border-border-strong [&_blockquote]:pl-6 [&_blockquote]:text-text-secondary",
  "[&_p.is-editor-empty:first-child]:before:pointer-events-none [&_p.is-editor-empty:first-child]:before:float-left [&_p.is-editor-empty:first-child]:before:h-0 [&_p.is-editor-empty:first-child]:before:text-text-tertiary [&_p.is-editor-empty:first-child]:before:content-[attr(data-placeholder)]",
);

const extensions = (placeholder: string) => [
  StarterKit.configure({
    heading: false,
    code: false,
    codeBlock: false,
    horizontalRule: false,
    strike: false,
    italic: false,
    link: { openOnClick: false, autolink: true, protocols: ["http", "https", "mailto"] },
  }),
  TextAlign,
  Placeholder.configure({ placeholder }),
];

const safeUrl = (raw: string): string | null => {
  const s = raw.trim();
  if (!s) return null;
  const withScheme = /^[a-z]+:/i.test(s) ? s : /^[^\s@]+@[^\s@]+$/.test(s) ? `mailto:${s}` : `https://${s}`;
  try {
    const u = new URL(withScheme);
    return ["http:", "https:", "mailto:"].includes(u.protocol) ? u.toString() : null;
  } catch {
    return null;
  }
};

export type MailEditorApi = { focus: () => void; setHtml: (html: string) => void };

/** How tall the writing area is at least: a reply's box, the docked composer and a template, the large
 *  composer. */
export type EditorSize = "sm" | "md" | "lg";
const MIN_H: Record<EditorSize, string> = { sm: "min-h-[160px]", md: "min-h-[200px]", lg: "min-h-[320px]" };

export function MailEditor({
  value,
  onChange,
  placeholder = "Write your message here...",
  label,
  onAttach,
  size = "md",
  apiRef,
  describedBy,
  invalid,
  above,
  below,
  autoFocus,
}: {
  value: string;
  onChange: (html: string) => void;
  placeholder?: string;
  /** Read out for the writing area ("Message"). */
  label: string;
  /** The picture tool: the parent opens its file picker. */
  onAttach?: () => void;
  size?: EditorSize;
  apiRef?: React.RefObject<MailEditorApi | null>;
  describedBy?: string;
  invalid?: boolean;
  /** Drawn inside the box above the words (a template's header and banner, b17, b22). */
  above?: React.ReactNode;
  /** Drawn inside the box under the words (a template's foot). */
  below?: React.ReactNode;
  /** The caret in the words as soon as the box is ready (Reply). */
  autoFocus?: boolean;
}) {
  const latest = React.useRef(onChange);
  React.useLayoutEffect(() => {
    latest.current = onChange;
  });
  const [, setTick] = React.useState(0);
  const editor = useEditor({
    immediatelyRender: false,
    autofocus: autoFocus ? "end" : false,
    extensions: extensions(placeholder),
    content: value,
    editorProps: {
      attributes: {
        "aria-label": label,
        role: "textbox",
        "aria-multiline": "true",
        ...(describedBy ? { "aria-describedby": describedBy } : {}),
        ...(invalid ? { "aria-invalid": "true" } : {}),
        class: cn(MAIL_PROSE, "px-8 py-6", MIN_H[size]),
      },
    },
    onUpdate: ({ editor: e }) => latest.current(e.isEmpty ? "" : e.getHTML()),
    onSelectionUpdate: () => setTick((n) => n + 1),
    onTransaction: () => setTick((n) => n + 1),
  });

  React.useImperativeHandle(apiRef, () => ({
    focus: () => editor?.commands.focus("end"),
    setHtml: (html: string) => editor?.commands.setContent(html, { emitUpdate: false }),
  }));

  // A value set from outside (a template applied, Reset) that isn't what the editor holds.
  React.useEffect(() => {
    if (!editor) return;
    const now = editor.isEmpty ? "" : editor.getHTML();
    if (value !== now) editor.commands.setContent(value || "", { emitUpdate: false });
  }, [editor, value]);

  const [linking, setLinking] = React.useState(false);

  return (
    <div
      className={cn(
        "flex min-w-0 flex-col overflow-hidden rounded-xl border border-solid bg-bg-surface transition-colors duration-fast focus-within:border-border-focus motion-reduce:transition-none",
        invalid ? "border-border-error" : "border-border",
      )}
    >
      <div className="min-h-0 flex-1 overflow-y-auto">
        {above}
        {editor ? <EditorContent editor={editor} /> : <div aria-hidden className={MIN_H[size]} />}
        {below}
      </div>
      <Toolbar editor={editor} onAttach={onAttach} onLink={() => setLinking(true)} />
      {linking && editor && <LinkDialog editor={editor} onClose={() => setLinking(false)} />}
    </div>
  );
}

function ToolButton({ icon, label, pressed, onClick, held }: { icon: IconValue; label: string; pressed?: boolean; onClick?: () => void; held?: string }) {
  const name = held ? `${label}: ${held}` : label;
  return (
    <Tip label={name}>
      <IconButton
        type="button"
        hierarchy="ghost"
        size="sm"
        aria-label={name}
        aria-pressed={pressed === undefined ? undefined : pressed}
        aria-disabled={held ? true : undefined}
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => !held && onClick?.()}
        icon={<Icon icon={icon} size={20} />}
        className={cn("text-text-secondary hover:text-text-primary", pressed && "bg-bg-subtle text-text-brand hover:text-text-brand", HELD, TAP_SQUARE)}
      />
    </Tip>
  );
}

function Toolbar({ editor, onAttach, onLink }: { editor: Editor | null; onAttach?: () => void; onLink: () => void }) {
  const on = (name: string) => !!editor?.isActive(name);
  const align = editor ? alignNow(editor) : "left";
  const ai = "Write with AI: not part of Email yet";
  return (
    <div role="toolbar" aria-label="Formatting" className="flex items-start justify-between gap-4 border-0 border-t border-solid border-border-subtle bg-bg-surface px-4 py-3">
      <Tip label={ai}>
        <IconButton type="button" hierarchy="primary" size="md" aria-label={ai} aria-disabled icon={<Icon icon={SparklesIcon} size={20} />} className={cn(HELD, TAP_SQUARE)} />
      </Tip>
      <div className="flex min-w-0 flex-wrap items-center justify-end gap-1">
        <ToolButton icon={Link01Icon} label="Link" pressed={on("link")} onClick={onLink} />
        <ToolButton icon={Image01Icon} label="Attach a picture or file" onClick={onAttach} held={onAttach ? undefined : "nothing can be attached here"} />
        <ToolButton icon={TextBoldIcon} label="Bold" pressed={on("bold")} onClick={() => editor?.chain().focus().toggleBold().run()} />
        <ToolButton icon={TextUnderlineIcon} label="Underline" pressed={on("underline")} onClick={() => editor?.chain().focus().toggleUnderline().run()} />
        <ToolButton icon={QuoteDownIcon} label="Quote" pressed={on("blockquote")} onClick={() => editor?.chain().focus().toggleBlockquote().run()} />
        <ToolButton icon={TextAlignLeftIcon} label="Align left" pressed={align === "left"} onClick={() => editor && setAlign(editor, "left")} />
        <ToolButton icon={TextAlignCenterIcon} label="Align centre" pressed={align === "center"} onClick={() => editor && setAlign(editor, "center")} />
        <ToolButton icon={TextAlignRightIcon} label="Align right" pressed={align === "right"} onClick={() => editor && setAlign(editor, "right")} />
        <ToolButton
          icon={LeftToRightListBulletIcon}
          label="Bulleted list"
          pressed={on("bulletList")}
          onClick={() => editor?.chain().focus().toggleBulletList().run()}
        />
      </div>
    </div>
  );
}

function LinkDialog({ editor, onClose }: { editor: Editor; onClose: () => void }) {
  const id = React.useId();
  const [url, setUrl] = React.useState(() => (editor.getAttributes("link").href as string | undefined) ?? "");
  const [tried, setTried] = React.useState(false);
  const href = safeUrl(url);
  const had = editor.isActive("link");
  const problem = !url.trim() ? "Type the address the link opens." : !href ? "That isn't a web or e-mail address." : null;
  const apply = () => {
    setTried(true);
    if (!href) return;
    const chain = editor.chain().focus().extendMarkRange("link");
    if (editor.state.selection.empty && !had) chain.insertContent({ type: "text", text: url.trim(), marks: [{ type: "link", attrs: { href } }] }).run();
    else chain.setLink({ href }).run();
    onClose();
  };
  return (
    <ModalFrame
      open
      onClose={onClose}
      title={had ? "Edit link" : "Add a link"}
      size="xs"
      sheet
      footer={
        <div className="ml-auto flex flex-wrap items-center justify-end gap-6">
          {had && (
            <Button
              type="button"
              hierarchy="ghost"
              size="md"
              onClick={() => {
                editor.chain().focus().extendMarkRange("link").unsetLink().run();
                onClose();
              }}
            >
              Remove link
            </Button>
          )}
          <Button type="button" hierarchy="secondary" size="md" onClick={onClose}>
            Cancel
          </Button>
          <Button type="button" hierarchy="primary" size="md" onClick={apply}>
            {had ? "Save link" : "Add link"}
          </Button>
        </div>
      }
    >
      <Field label="Address" htmlFor={id} error={tried ? problem : null} errorId={`${id}-error`}>
        <TextInput
          id={id}
          value={url}
          onValueChange={setUrl}
          placeholder="ideeza.com/help"
          invalid={tried && !!problem}
          aria-describedby={tried && problem ? `${id}-error` : undefined}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              apply();
            }
          }}
        />
      </Field>
    </ModalFrame>
  );
}

/** A mail's words, read only (the reading pane, a template's preview). */
export function MailBody({ html, className }: { html: string; className?: string }) {
  const editor = useEditor({
    immediatelyRender: false,
    editable: false,
    extensions: extensions(""),
    content: html,
    editorProps: { attributes: { class: cn(MAIL_PROSE, className) } },
  });
  React.useEffect(() => {
    if (editor && !editor.isDestroyed && editor.getHTML() !== html) editor.commands.setContent(html, { emitUpdate: false });
  }, [editor, html]);
  return editor ? <EditorContent editor={editor} /> : <div className={cn("text-md leading-md text-text-primary", className)} />;
}
