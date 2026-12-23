"use client";

// The Template folder (Figma b19–b24): "Search template" and its filter, a dashed Create Template tile, then a
// dashed tile per template with its name (b19), "View" over it on hover (b20). A tile opens the template
// (?template=<id>, ?template=new to make one) in one bordered card (b21–b23): its head "← Templates" with the
// delete icon and Save Template at the right (Update Template once something changed, b23; held with why in
// a tooltip), then the name, the subject, and the message box holding IDEEZA's mail frame round the words
// (logo and social links above, the banner, the app line, help, unsubscribe, address and © under), and its
// attachments. Words in braces, {Name}, are filled in when a mail is written from it. Leaving with changes
// asks first.

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Add01Icon, AppStoreIcon, ArrowDown01Icon, ArrowLeft02Icon, Delete02Icon, Facebook01Icon, InstagramIcon, NewTwitterIcon, Note01Icon, PlayStoreIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Button, ConfirmDialog, Menu, SearchInput, StateCard, TextInput, buttonVariants } from "@/components/ideeza";
import { IdeezaLogo } from "@/components/brand/ideeza-logo";
import {
  ATTACH_ACCEPT,
  EMPTY_TEMPLATE_FORM,
  SUBJECT_MAX,
  SUPPORT,
  TEMPLATE_FILTERS,
  TEMPLATE_FILTER_WORD,
  TEMPLATE_NAME_MAX,
  filterTemplates,
  textOf,
  templateFormOf,
  templateHeldOf,
  type Mail,
  type Template,
  type TemplateFilter,
  type TemplateForm,
} from "@/lib/admin/email";
import { cn } from "@/lib/utils";
import { FileGrid, HELD, TAP, Tip, TipIcon } from "./email-parts";
import { MailEditor } from "./mail-editor";
import { mailFilesOf } from "./mail-files";

const YEAR = new Date().getFullYear();

/** The top of IDEEZA's mail frame round a template's words: the logo, X · Facebook · Instagram, the banner. */
export function TemplateHead({ banner }: { banner: string | null }) {
  return (
    <div className="flex flex-col gap-8 px-8 pt-8">
      <div className="flex items-center justify-between gap-4">
        <IdeezaLogo height={24} />
        <span aria-label="IDEEZA on X, Facebook and Instagram" role="img" className="flex items-center gap-4 text-text-secondary">
          <Icon icon={NewTwitterIcon} size={20} />
          <Icon icon={Facebook01Icon} size={20} />
          <Icon icon={InstagramIcon} size={20} />
        </span>
      </div>
      {banner && (
        // eslint-disable-next-line @next/next/no-img-element -- a stored picture of the mail, shown as is
        <img src={banner} alt="" className="block h-[180px] w-full rounded-xl object-cover" />
      )}
    </div>
  );
}

/** The foot of IDEEZA's mail frame: the app with its store badges, help and unsubscribe, the address, ©. */
export function TemplateFoot() {
  return (
    <div className="flex flex-col items-center gap-4 border-0 border-t border-solid border-border-subtle px-8 py-6 text-center">
      <p className="m-0 text-sm leading-sm text-text-secondary">Download our mobile app for Android & iPhone.</p>
      <span className="flex items-center gap-4 text-text-secondary">
        <span role="img" aria-label="App Store" className="inline-flex">
          <Icon icon={AppStoreIcon} size={24} />
        </span>
        <span role="img" aria-label="Google Play" className="inline-flex">
          <Icon icon={PlayStoreIcon} size={24} />
        </span>
      </span>
      <p className="m-0 text-sm leading-sm text-text-secondary">
        Questions? Contact us at <span className="text-text-brand">{SUPPORT.email}</span>. Don&apos;t want these emails? <span className="text-text-brand underline">Unsubscribe</span>
      </p>
      <p className="m-0 text-sm leading-sm text-text-tertiary">IDEEZA · Gulshan, Dhaka 1212, Bangladesh · © {YEAR} IDEEZA</p>
    </div>
  );
}

const TILE = "flex h-[204px] flex-col items-center justify-center gap-4 rounded-xl border border-dashed p-6 text-center outline-none transition-colors duration-fast focus-visible:ring-2 focus-visible:ring-border-focus motion-reduce:transition-none";

export function TemplatesFolder({
  templates,
  mails,
  hrefOf,
  newHref,
}: {
  templates: readonly Template[];
  mails: readonly Mail[];
  hrefOf: (t: Template) => string;
  newHref: string;
}) {
  const [q, setQ] = React.useState("");
  const [filter, setFilter] = React.useState<TemplateFilter>("all");
  const shown = filterTemplates(templates, q, filter, mails);
  const filtered = !!q.trim() || filter !== "all";
  return (
    <div className="flex flex-col gap-8">
      <div className="flex items-center gap-6">
        <SearchInput
          value={q}
          onValueChange={setQ}
          onClear={() => setQ("")}
          placeholder="Search template"
          aria-label="Search template: names and subjects"
          containerClassName="min-w-0 flex-1"
        />
        <Menu
          label="Show"
          align="end"
          items={TEMPLATE_FILTERS.map((f) => ({ id: f, label: TEMPLATE_FILTER_WORD[f], selected: f === filter, onSelect: () => setFilter(f) }))}
          trigger={(p) => (
            <Button
              {...p}
              type="button"
              hierarchy="secondary"
              size="lg"
              aria-label={`Show: ${TEMPLATE_FILTER_WORD[filter]}`}
              iconTrailing={<Icon icon={ArrowDown01Icon} size={16} />}
              className={cn(filter !== "all" && "text-text-brand hover:text-text-brand", TAP)}
            >
              {TEMPLATE_FILTER_WORD[filter]}
            </Button>
          )}
        />
      </div>
      {!templates.length ? (
        <div className="flex justify-center py-32">
          <StateCard
            tone="empty"
            icon={<Icon icon={Note01Icon} size={32} />}
            title="No templates yet"
            body="A template keeps a mail you send often."
            action={
              <Link href={newHref} scroll={false} className={buttonVariants({ hierarchy: "secondary", size: "md" })}>
                Create Template
              </Link>
            }
          />
        </div>
      ) : filtered && !shown.length ? (
        <div role="status" className="flex flex-col items-start gap-4 rounded-xl border border-solid border-border-subtle px-8 py-10">
          <p className="m-0 text-md leading-md text-text-primary">
            {q.trim() ? `No template matches “${q.trim()}”.` : `No template is ${TEMPLATE_FILTER_WORD[filter].toLowerCase()}.`}
          </p>
          <Button
            type="button"
            hierarchy="secondary"
            size="md"
            className={TAP}
            onClick={() => {
              setQ("");
              setFilter("all");
            }}
          >
            Clear filters
          </Button>
        </div>
      ) : (
        <ul className="m-0 grid list-none grid-cols-[repeat(auto-fill,minmax(152px,1fr))] gap-6 p-0">
          {!filtered && (
            <li>
              <Link href={newHref} scroll={false} className={cn(TILE, "border-border-brand text-text-primary hover:bg-bg-brand-subtle")}>
                <Icon icon={Add01Icon} size={24} />
                <span className="text-md leading-md">Create Template</span>
              </Link>
            </li>
          )}
          {shown.map((t) => (
            <li key={t.id}>
              <Link href={hrefOf(t)} scroll={false} aria-label={`View ${t.name}`} className={cn(TILE, "group/card relative border-border-strong")}>
                <span className="line-clamp-3 break-words text-md leading-md text-text-primary">{t.name}</span>
                <span
                  aria-hidden
                  className="absolute inset-0 hidden items-center justify-center [@media(hover:hover)]:group-hover/card:flex group-focus-visible/card:flex"
                >
                  <span className="absolute inset-0 rounded-xl bg-bg-overlay opacity-[var(--opacity-overlay)]" />
                  <span className={cn(buttonVariants({ hierarchy: "secondary", size: "sm" }), "relative text-text-brand hover:text-text-brand")}>View</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function TemplateView({
  template,
  others,
  backHref,
  onSave,
  onDelete,
}: {
  /** null: a new one. */
  template: Template | null;
  others: readonly Template[];
  backHref: string;
  onSave: (f: TemplateForm) => void;
  onDelete: () => void;
}) {
  const router = useRouter();
  const nameId = React.useId();
  const heldId = React.useId();
  const fileRef = React.useRef<HTMLInputElement>(null);
  const base = React.useMemo(() => (template ? templateFormOf(template) : EMPTY_TEMPLATE_FORM), [template]);
  const [form, setForm] = React.useState<TemplateForm>(base);
  const [tried, setTried] = React.useState(false);
  const [leaving, setLeaving] = React.useState(false);
  const [deleting, setDeleting] = React.useState(false);
  const [fileProblem, setFileProblem] = React.useState<string | null>(null);
  const changed = JSON.stringify(form) !== JSON.stringify(base);
  const held = templateHeldOf(form, others) ?? (template && !changed ? "Change something first." : null);
  const noName = tried && !form.name.trim();

  const back = () => (changed ? setLeaving(true) : router.push(backHref, { scroll: false }));
  const attach = async (list: FileList | null) => {
    if (!list?.length) return;
    const { files, problem } = await mailFilesOf(list, form.files.length);
    setFileProblem(problem);
    if (files.length) setForm((f) => ({ ...f, files: [...f.files, ...files] }));
  };

  // b22 → b23: the header's button says "Save Template" until something changes, then "Update Template".
  const saveWord = template && changed ? "Update Template" : "Save Template";
  const save = (
    <Button
      type="button"
      hierarchy="primary"
      size="md"
      aria-disabled={held ? true : undefined}
      aria-describedby={held ? heldId : undefined}
      className={cn(TAP, HELD)}
      onClick={() => {
        setTried(true);
        if (!held) onSave(form);
      }}
    >
      {saveWord}
    </Button>
  );
  return (
    <div className="flex flex-col rounded-xl border border-solid border-border">
      <div className="flex flex-wrap items-center gap-4 border-0 border-b border-solid border-border-subtle px-4 py-4 md:px-8">
        <Button type="button" hierarchy="ghost" size="md" iconLeading={<Icon icon={ArrowLeft02Icon} size={16} />} className={cn("px-2", TAP)} onClick={back}>
          {template ? "Templates" : "Template"}
        </Button>
        <h2 className="sr-only">{template ? template.name : "Create Template"}</h2>
        <span className="ml-auto flex items-center gap-4">
          {template && <TipIcon icon={Delete02Icon} label="Delete this template" onClick={() => setDeleting(true)} size="md" side="bottom" />}
          {held ? <Tip label={held}>{save}</Tip> : save}
          {held && (
            <span id={heldId} className="sr-only">
              {held}
            </span>
          )}
        </span>
      </div>

      <div className="flex flex-col gap-4 px-4 py-8 md:px-8">
        <div className="flex flex-col gap-1">
          <TextInput
            id={nameId}
            size="lg"
            aria-label="Email Template Name"
            value={form.name}
            maxLength={TEMPLATE_NAME_MAX}
            onValueChange={(name) => setForm({ ...form, name })}
            placeholder="Email Template Name"
            invalid={noName}
            aria-describedby={noName ? `${nameId}-e` : undefined}
          />
          {noName && (
            <p id={`${nameId}-e`} role="alert" className="m-0 text-sm leading-sm text-text-error">
              Name the template first.
            </p>
          )}
        </div>
        <TextInput
          size="lg"
          aria-label="Subject"
          value={form.subject}
          maxLength={SUBJECT_MAX}
          onValueChange={(subject) => setForm({ ...form, subject })}
          placeholder="Subject"
        />

        <MailEditor
          label="Template message"
          value={form.body}
          onChange={(body) => setForm({ ...form, body })}
          size="md"
          onAttach={() => fileRef.current?.click()}
          invalid={tried && !textOf(form.body)}
          above={<TemplateHead banner={template?.banner ?? null} />}
          below={<TemplateFoot />}
        />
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

        {form.files.length > 0 && (
          <section aria-label="Attachments" className="flex flex-col gap-4 pt-4">
            <h3 className="m-0 text-lg font-medium leading-lg text-text-primary">Attachments</h3>
            <FileGrid files={form.files} onRemove={(i) => setForm({ ...form, files: form.files.filter((_, j) => j !== i) })} columns={3} />
          </section>
        )}
      </div>

      <ConfirmDialog
        open={leaving}
        title="Leave without saving?"
        confirmLabel="Leave"
        tone="danger"
        onConfirm={() => {
          setLeaving(false);
          router.push(backHref, { scroll: false });
        }}
        onCancel={() => setLeaving(false)}
      >
        The changes to this template will be lost.
      </ConfirmDialog>
      <ConfirmDialog
        open={deleting}
        title="Delete this template forever?"
        confirmLabel="Yes, Delete"
        tone="danger"
        icon={Delete02Icon}
        onConfirm={() => {
          setDeleting(false);
          onDelete();
        }}
        onCancel={() => setDeleting(false)}
      >
        Are you sure you want to delete this template forever?
      </ConfirmDialog>
    </div>
  );
}
