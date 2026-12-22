"use client";

// Super Admin › FAQ (Figma Super Admin V2 › FAQ, 17488:223561), every frame in the panel's own parts:
// the page header "All FAQ List" with "+ Add New FAQ" (the page's one brand fill), then the category
// cards, 7 a page (the Figma's seven), each an accordion: closed, its chevron, name, ⋮ and the grey line
// with its first question; open, the grey head band and one box per question, numbered ("1. Question: …",
// "Answer:", the answer, Delete · Edit). While this browser is read, seven loading bars (DS Skeleton);
// no category at all, the DS state card with "+ Add New FAQ" (the Figma's blank page).
//
// The questions are the ones creators read in Help (/m/help): lib/support/faq.ts FAQS, sorted into
// categories there. What is added, edited or deleted here is kept in this browser (ideeza:admin:faq,
// Prototype only) and is exactly what Help shows, in this order (faqsWith).
//
// Flows (the Figma's four sub-sections):
// - Add a category: "+ Add New FAQ" → the Add FAQ dialog (add-faq-dialog.tsx).
// - Add a question to a category: ⋮ › Add FAQ → the card opens with a new block (qa-editor.tsx):
//   "n. Question", "+ Add Q&A" for another, Delete · Save.
// - Edit a question: ⋮ › Edit (the card's first question, as frame 16) or its own Edit → the box becomes
//   the block, Delete · Save (Save with nothing changed closes it).
// - Delete a question (its Delete) or a category with its questions (⋮ › Delete): the Figma's one
//   popup; Yes, Delete.
// Every change says itself in a toast with Undo. One form is open at a time; opening another, closing
// its card, changing page or leaving the page with something typed asks first.
//
// Words fixed from the Figma: question numbers follow the card (it restarts at "1."), the delete popup
// says which delete it is, and "Category Name" / "How to I use IDEEZA Platform?" / Lorem are Help's real
// questions.

import * as React from "react";
import { Add01Icon, ArrowDown01Icon, ArrowUp01Icon, Delete02Icon, HelpCircleIcon, MoreVerticalIcon, PencilEdit02Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Badge, Button, ConfirmDialog, Divider, IconButton, Menu, Page, PageHeader, Skeleton, StateCard } from "@/components/ideeza";
import { Pager } from "@/components/freelance/kit";
import { PostToastProvider, usePostToast } from "@/components/innovations/toast";
import { ArticleBody } from "@/components/blog/article/article-body";
import {
  CATEGORIES_A_PAGE,
  EMPTY_QA,
  blankQa,
  categoriesOf,
  editedQuestion,
  plural,
  previewLineOf,
  qaOf,
  qaProblemsOf,
  sameQa,
  withNewCategory,
  withNewQuestions,
  withoutCategory,
  withoutQuestion,
  type AdminFaq,
  type AdminFaqCategory,
  type FaqRecord,
  type QaDraft,
} from "@/lib/admin/faq";
import { cn } from "@/lib/utils";
import { usePagedBy } from "../presell/presell-parts";
import { AddFaqDialog } from "./add-faq-dialog";
import { HeldButton, QaEditor, TAP } from "./qa-editor";
import { useAdminFaq } from "./use-admin-faq";

const FULL = "This browser’s storage is full, so the change wasn’t saved.";

export function FaqPage() {
  return (
    <PostToastProvider>
      <Page>
        <Faq />
      </Page>
    </PostToastProvider>
  );
}

// ── The one open form ────────────────────────────────────────────────────────

type Edit =
  | { kind: "qa"; categoryId: string; id: string; start: QaDraft; draft: QaDraft; tried: boolean }
  | { kind: "add"; categoryId: string; drafts: QaDraft[]; keys: string[]; tried: boolean[] };

function dirtyOf(e: Edit | null): boolean {
  if (!e) return false;
  if (e.kind === "qa") return !sameQa(e.draft, e.start);
  return e.drafts.some((d) => !blankQa(d));
}

/** Leaving the page (a link, the tab's close) with something typed asks first. */
function useLeaveGuard(dirty: boolean, ask: (go: () => void) => void) {
  const dirtyRef = React.useRef(dirty);
  const askRef = React.useRef(ask);
  React.useLayoutEffect(() => {
    dirtyRef.current = dirty;
    askRef.current = ask;
  });
  React.useEffect(() => {
    const onUnload = (e: BeforeUnloadEvent) => {
      if (dirtyRef.current) e.preventDefault();
    };
    const onClick = (e: MouseEvent) => {
      if (!dirtyRef.current || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a[href]");
      if (!(a instanceof HTMLAnchorElement) || a.target === "_blank" || a.hasAttribute("download")) return;
      const url = new URL(a.href, window.location.href);
      if (url.origin !== window.location.origin || url.pathname === window.location.pathname) return;
      e.preventDefault();
      e.stopPropagation();
      askRef.current(() => window.location.assign(`${url.pathname}${url.search}${url.hash}`));
    };
    window.addEventListener("beforeunload", onUnload);
    document.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener("beforeunload", onUnload);
      document.removeEventListener("click", onClick, true);
    };
  }, []);
}

type Deleting = { kind: "category"; c: AdminFaqCategory } | { kind: "qa"; c: AdminFaqCategory; q: AdminFaq; n: number };

// ── The page ─────────────────────────────────────────────────────────────────

function Faq() {
  const toast = usePostToast();
  const { store, update, restore } = useAdminFaq();
  const [open, setOpen] = React.useState<ReadonlySet<string>>(() => new Set());
  const [edit, setEdit] = React.useState<Edit | null>(null);
  const [adding, setAdding] = React.useState(false);
  const [deleting, setDeleting] = React.useState<Deleting | null>(null);
  const [discard, setDiscard] = React.useState<{ go: () => void } | null>(null);
  const categories = React.useMemo(() => (store ? categoriesOf(store) : []), [store]);
  const { page, setPage, pageCount, pageRows } = usePagedBy(categories, CATEGORIES_A_PAGE, "faq");
  const dirty = dirtyOf(edit);

  /** Runs `go` now, or after "Discard your changes?" when a form has something typed. */
  const guard = React.useCallback((go: () => void) => (dirty ? setDiscard({ go }) : go()), [dirty]);
  useLeaveGuard(dirty, (go) => setDiscard({ go }));

  if (!store) return <Loading />;

  const openCard = (id: string) => setOpen((s) => new Set(s).add(id));
  const change = (next: FaqRecord | null, words: string): boolean => {
    if (!next) return false;
    const before = store;
    if (!update(() => next)) {
      toast(FULL);
      return false;
    }
    toast(words, () => restore(before));
    return true;
  };

  const toggle = (c: AdminFaqCategory) => {
    if (!open.has(c.id)) return openCard(c.id);
    const close = () => {
      if (edit?.categoryId === c.id) setEdit(null);
      setOpen((s) => {
        const next = new Set(s);
        next.delete(c.id);
        return next;
      });
    };
    if (edit?.categoryId === c.id) guard(close);
    else close();
  };

  const startAdd = (c: AdminFaqCategory) =>
    guard(() => {
      openCard(c.id);
      setEdit({ kind: "add", categoryId: c.id, drafts: [EMPTY_QA], keys: [`new-${Date.now()}`], tried: [false] });
    });
  const startEdit = (c: AdminFaqCategory, q: AdminFaq) => guard(() => setEdit({ kind: "qa", categoryId: c.id, id: q.id, start: qaOf(q), draft: qaOf(q), tried: false }));
  /** ⋮ › Edit: the card opens on its first question being edited (frame 16); an empty card gets a new one. */
  const editFirst = (c: AdminFaqCategory) => {
    const q = c.questions[0];
    if (!q) return startAdd(c);
    guard(() => {
      openCard(c.id);
      setEdit({ kind: "qa", categoryId: c.id, id: q.id, start: qaOf(q), draft: qaOf(q), tried: false });
    });
  };

  const confirmDelete = () => {
    if (!deleting) return;
    const d = deleting;
    setDeleting(null);
    if (d.kind === "category") {
      if (edit?.categoryId === d.c.id) setEdit(null);
      change(withoutCategory(store, d.c.id), `“${d.c.name}” and ${plural(d.c.questions.length, "question")} were deleted.`);
    } else {
      if (edit?.kind === "qa" && edit.id === d.q.id) setEdit(null);
      change(withoutQuestion(store, d.q.id), `Question ${d.n} was deleted from “${d.c.name}”.`);
    }
  };

  const header = (
    <PageHeader
      title="All FAQ List"
      meta={<Badge tone="neutral">Sample FAQs</Badge>}
      actions={categories.length > 0 ? <AddButton hierarchy={edit ? "secondary" : "primary"} onClick={() => guard(() => setAdding(true))} /> : undefined}
    />
  );

  return (
    <>
      {header}
      <Divider />
      {categories.length === 0 ? (
        <div className="flex justify-center py-32">
          <StateCard
            tone="empty"
            icon={<Icon icon={HelpCircleIcon} size={32} />}
            title="No FAQ found. Please create a new FAQ."
            action={<AddButton hierarchy="secondary" onClick={() => setAdding(true)} />}
          />
        </div>
      ) : (
        <div className="flex flex-col gap-8">
          <ul role="list" aria-label="FAQ categories" className="m-0 flex list-none flex-col gap-4 p-0">
            {pageRows.map((c) => (
              <li key={c.id}>
                <CategoryCard
                  c={c}
                  record={store}
                  open={open.has(c.id)}
                  edit={edit?.categoryId === c.id ? edit : null}
                  setEdit={setEdit}
                  onToggle={() => toggle(c)}
                  onEdit={() => editFirst(c)}
                  onAdd={() => startAdd(c)}
                  onDelete={() => setDeleting({ kind: "category", c })}
                  onEditQa={(q) => startEdit(c, q)}
                  onDeleteQa={(q, n) => setDeleting({ kind: "qa", c, q, n })}
                  change={change}
                />
              </li>
            ))}
          </ul>
          <Pager page={page} pageCount={pageCount} onChange={(p) => guard(() => setPage(p))} />
        </div>
      )}
      {adding && (
        <AddFaqDialog
          record={store}
          onClose={() => setAdding(false)}
          onSave={(d) => {
            const made = withNewCategory(store, d);
            if (!made || !change(made.record, `“${d.name.trim()}” was added.`)) return false;
            setAdding(false);
            setPage(1);
            openCard(made.id);
            return true;
          }}
        />
      )}
      <ConfirmDialog
        open={!!deleting}
        title="Are you sure you want to delete this FAQ?"
        confirmLabel="Yes, Delete"
        tone="primary"
        icon={HelpCircleIcon}
        onConfirm={confirmDelete}
        onCancel={() => setDeleting(null)}
      >
        {deleting?.kind === "category" ? "Do you want to delete this FAQ category with its questions?" : "Do you want to delete this question?"}
      </ConfirmDialog>
      <ConfirmDialog
        open={!!discard}
        title="Discard your changes?"
        confirmLabel="Discard"
        onConfirm={() => {
          const go = discard?.go;
          setDiscard(null);
          setEdit(null);
          go?.();
        }}
        onCancel={() => setDiscard(null)}
      >
        What you typed isn’t saved and will be lost.
      </ConfirmDialog>
    </>
  );
}

// ── A category ───────────────────────────────────────────────────────────────

function AddButton({ hierarchy, onClick }: { hierarchy: "primary" | "secondary"; onClick: () => void }) {
  return (
    <Button type="button" hierarchy={hierarchy} size="md" className={TAP} iconLeading={<Icon icon={Add01Icon} size={16} />} onClick={onClick}>
      Add New FAQ
    </Button>
  );
}

function CategoryMenu({ c, onEdit, onAdd, onDelete }: { c: AdminFaqCategory; onEdit: () => void; onAdd: () => void; onDelete: () => void }) {
  return (
    <Menu
      label={`Manage ${c.name}`}
      align="end"
      items={[
        { id: "edit", label: "Edit", icon: <Icon icon={PencilEdit02Icon} size={20} />, onSelect: onEdit },
        { id: "delete", label: "Delete", icon: <Icon icon={Delete02Icon} size={20} />, onSelect: onDelete },
        { id: "add", label: "Add FAQ", icon: <Icon icon={Add01Icon} size={20} />, onSelect: onAdd },
      ]}
      trigger={(props) => (
        <IconButton {...props} type="button" hierarchy="ghost" size="sm" aria-label={`More for ${c.name}`} icon={<Icon icon={MoreVerticalIcon} size={16} />} className={ROW_ICON} />
      )}
    />
  );
}

const ROW_ICON = "text-text-secondary max-md:size-[var(--touch-min)] [@media(pointer:coarse)]:size-[var(--touch-min)]";
/** Chevron · name · ⋮, and the first question's line under the name (closed). */
const HEAD = "grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-4";

function CategoryCard({
  c,
  record,
  open,
  edit,
  setEdit,
  onToggle,
  onEdit,
  onAdd,
  onDelete,
  onEditQa,
  onDeleteQa,
  change,
}: {
  c: AdminFaqCategory;
  record: FaqRecord;
  open: boolean;
  edit: Edit | null;
  setEdit: React.Dispatch<React.SetStateAction<Edit | null>>;
  onToggle: () => void;
  onEdit: () => void;
  onAdd: () => void;
  onDelete: () => void;
  onEditQa: (q: AdminFaq) => void;
  onDeleteQa: (q: AdminFaq, n: number) => void;
  change: (next: FaqRecord | null, words: string) => boolean;
}) {
  const ids = React.useId();
  const panelId = `${ids}-panel`;
  const head = (
    <>
      <IconButton
        type="button"
        hierarchy="ghost"
        size="sm"
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        aria-label={`${open ? "Close" : "Open"} ${c.name}`}
        icon={<Icon icon={open ? ArrowUp01Icon : ArrowDown01Icon} size={16} />}
        className={ROW_ICON}
        onClick={onToggle}
      />
      <span onClick={onToggle} className="min-w-0 cursor-pointer truncate text-lg font-medium leading-lg text-text-primary">
        {c.name}
      </span>
      <CategoryMenu c={c} onEdit={onEdit} onAdd={onAdd} onDelete={onDelete} />
    </>
  );

  if (!open) {
    return (
      <section aria-label={c.name} className={cn(HEAD, "gap-y-2 rounded-xl border border-solid border-border bg-bg-surface px-8 py-8 transition-colors duration-fast hover:bg-bg-subtle")}>
        {head}
        <p className="col-start-2 m-0 truncate text-md leading-md text-text-tertiary">{previewLineOf(c)}</p>
      </section>
    );
  }

  return (
    <section aria-label={c.name} className="flex flex-col gap-6 rounded-xl border border-solid border-border bg-bg-surface px-6 py-6">
      <div className={cn(HEAD, "rounded-lg bg-bg-subtle px-4 py-2")}>{head}</div>
      <div id={panelId} className="flex flex-col gap-6">
        {c.questions.length === 0 && !(edit?.kind === "add") && <p className="m-0 px-4 text-md leading-md text-text-tertiary">{previewLineOf(c)}</p>}
        {c.questions.map((q, i) =>
          edit?.kind === "qa" && edit.id === q.id ? (
            <EditQaBox key={q.id} q={q} n={i + 1} edit={edit} record={record} setEdit={setEdit} onDelete={() => onDeleteQa(q, i + 1)} onAddAfter={onAdd} change={change} />
          ) : (
            <QaBox key={q.id} q={q} n={i + 1} onEdit={() => onEditQa(q)} onDelete={() => onDeleteQa(q, i + 1)} />
          ),
        )}
        {edit?.kind === "add" && <NewQaBoxes c={c} edit={edit} record={record} setEdit={setEdit} change={change} />}
      </div>
    </section>
  );
}

// ── A question, read ─────────────────────────────────────────────────────────

const BOX = "flex flex-col gap-4 rounded-xl border border-solid border-border px-8 py-8";
const BOX_EDITING = "flex flex-col gap-4 rounded-xl border-1-5 border-solid border-border-brand px-8 py-8";

function QaBox({ q, n, onEdit, onDelete }: { q: AdminFaq; n: number; onEdit: () => void; onDelete: () => void }) {
  return (
    <article aria-label={`Question ${n}`} className={BOX}>
      <h3 className="m-0 text-lg font-medium leading-lg text-text-primary [overflow-wrap:anywhere]">{`${n}. Question: ${q.q}`}</h3>
      <p className="m-0 text-lg font-medium leading-lg text-text-primary">Answer:</p>
      {q.title && <p className="m-0 text-md font-semibold leading-md text-text-primary">{q.title}</p>}
      {q.written ? (
        <ArticleBody doc={q.doc} className="text-md leading-md text-text-primary [&_p]:mt-4 [&_p]:max-w-none [&_p:first-child]:mt-0" />
      ) : (
        <p className="m-0 text-md leading-md text-text-primary">{q.a}</p>
      )}
      <div className="flex justify-end gap-4">
        <Button type="button" hierarchy="secondary" size="md" className={TAP} aria-label={`Delete question ${n}`} onClick={onDelete}>
          Delete
        </Button>
        <Button type="button" hierarchy="secondary" size="md" className={TAP} aria-label={`Edit question ${n}`} onClick={onEdit}>
          Edit
        </Button>
      </div>
    </article>
  );
}

// ── A question, being edited ─────────────────────────────────────────────────

function EditQaBox({
  q,
  n,
  edit,
  record,
  setEdit,
  onDelete,
  onAddAfter,
  change,
}: {
  q: AdminFaq;
  n: number;
  edit: Extract<Edit, { kind: "qa" }>;
  record: FaqRecord;
  setEdit: React.Dispatch<React.SetStateAction<Edit | null>>;
  onDelete: () => void;
  onAddAfter: () => void;
  change: (next: FaqRecord | null, words: string) => boolean;
}) {
  const problems = qaProblemsOf(edit.draft);
  const held = problems.q ?? problems.doc ?? problems.title ?? null;
  const changed = !sameQa(edit.draft, edit.start);
  const save = () => {
    if (held) return setEdit({ ...edit, tried: true });
    if (!changed) return setEdit(null);
    if (change(editedQuestion(record, q.id, edit.draft), `Question ${n} was saved.`)) setEdit(null);
  };
  return (
    <div className={BOX_EDITING}>
      <QaEditor
        number={n}
        value={edit.draft}
        onChange={(draft) => setEdit((e) => (e?.kind === "qa" && e.id === q.id ? { ...e, draft } : e))}
        problems={edit.tried ? problems : null}
        fileId={`faq-${q.id}`}
        addQa={changed ? undefined : onAddAfter}
        autoFocus
      >
        <InlineButtons held={held} onDelete={onDelete} onSave={save} n={n} />
      </QaEditor>
    </div>
  );
}

function InlineButtons({ held, onDelete, onSave, n }: { held: string | null; onDelete: () => void; onSave: () => void; n: number }) {
  return (
    <div className="flex justify-end gap-4">
      <Button type="button" hierarchy="secondary" size="md" className={TAP} aria-label={`Delete question ${n}`} onClick={onDelete}>
        Delete
      </Button>
      <HeldButton hierarchy="primary" size="md" held={held} aria-label={`Save question ${n}`} onClick={onSave}>
        Save
      </HeldButton>
    </div>
  );
}

// ── New questions in a card (⋮ › Add FAQ) ────────────────────────────────────

function NewQaBoxes({
  c,
  edit,
  record,
  setEdit,
  change,
}: {
  c: AdminFaqCategory;
  edit: Extract<Edit, { kind: "add" }>;
  record: FaqRecord;
  setEdit: React.Dispatch<React.SetStateAction<Edit | null>>;
  change: (next: FaqRecord | null, words: string) => boolean;
}) {
  const [asking, setAsking] = React.useState<number | null>(null);
  const setDraft = (i: number, draft: QaDraft) =>
    setEdit((e) => (e?.kind === "add" && e.categoryId === c.id ? { ...e, drafts: e.drafts.map((d, j) => (j === i ? draft : d)) } : e));
  const drop = (i: number) =>
    setEdit((e) => {
      if (e?.kind !== "add") return e;
      const drafts = e.drafts.filter((_, j) => j !== i);
      return drafts.length ? { ...e, drafts, keys: e.keys.filter((_, j) => j !== i), tried: e.tried.filter((_, j) => j !== i) } : null;
    });
  const addQa = () => setEdit((e) => (e?.kind === "add" ? { ...e, drafts: [...e.drafts, EMPTY_QA], keys: [...e.keys, `new-${Date.now()}`], tried: [...e.tried, false] } : e));
  const save = (i: number) => {
    const draft = edit.drafts[i];
    if (Object.keys(qaProblemsOf(draft)).length) return setEdit({ ...edit, tried: edit.tried.map((t, j) => (j === i ? true : t)) });
    const made = withNewQuestions(record, c.id, [draft]);
    if (made && change(made.record, `Question ${c.questions.length + 1} was added to “${c.name}”.`)) drop(i);
  };
  return (
    <>
      {edit.drafts.map((d, i) => {
        const problems = qaProblemsOf(d);
        const n = c.questions.length + i + 1;
        return (
          <div key={edit.keys[i]} className={BOX_EDITING}>
            <QaEditor
              number={n}
              value={d}
              onChange={(next) => setDraft(i, next)}
              problems={edit.tried[i] ? problems : null}
              fileId={`faq-new-${c.id}-${i + 1}`}
              addQa={i === edit.drafts.length - 1 ? addQa : undefined}
              autoFocus={i === edit.drafts.length - 1}
            >
              <InlineButtons n={n} held={problems.q ?? problems.doc ?? problems.title ?? null} onDelete={() => (blankQa(d) ? drop(i) : setAsking(i))} onSave={() => save(i)} />
            </QaEditor>
          </div>
        );
      })}
      <ConfirmDialog
        open={asking !== null}
        title="Discard this new question?"
        confirmLabel="Discard"
        onConfirm={() => {
          if (asking !== null) drop(asking);
          setAsking(null);
        }}
        onCancel={() => setAsking(null)}
      >
        It isn’t saved yet, so it won’t show in Help.
      </ConfirmDialog>
    </>
  );
}

// ── Loading (seven bars, as the Figma's) ─────────────────────────────────────

function Loading() {
  return (
    <>
      <PageHeader title="All FAQ List" meta={<Badge tone="neutral">Sample FAQs</Badge>} />
      <div aria-busy="true" aria-label="Loading the FAQ" className="flex flex-col gap-4">
        {Array.from({ length: CATEGORIES_A_PAGE }, (_, i) => (
          <Skeleton key={i} className="h-40 w-full rounded-xl" />
        ))}
      </div>
    </>
  );
}
