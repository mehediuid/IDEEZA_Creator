"use client";

// Writing a tutorial (Figma Super Admin V2 › Tutorial, frames 08–13 and 16–18), in the creator blog's own
// writing parts, the way Success Story and Investor › News & Update write: one card on the page, its top
// row the breadcrumb ("Tutorial › Add New Tutorial", "› Edit Tutorial") with Preview (secondary) and
// Publish / Update (brand) at the right, held — still focusable, the reason in the DS Tooltip — while the
// title, the category or the tutorial itself is missing (frames 08–09 draw them greyed). Under it Title,
// Tutorial Category (the creators' six categories), External Link (Optional) and Keywords, then the writing
// box: its "Title" (the article's heading) and the blog's own body editor ("+" for pictures, video, columns,
// alignment, lists and code).
//
// Preview (?preview=1, frame 13) is the creators' own tutorial page drawn here with the draft in its place:
// "Tutorial › Add New Tutorial › Preview" and "Close Preview". Publish opens the Figma's popup (frames 11/12,
// 17/18): the Thumbnail on the left (the category's cover on a tutorial creators already read, with Change
// Image; else the blog's picker, an upload or one of the tutorial's own pictures), and on the right the
// question, the topics (up to 5) and Publish Now / Update Now. A new tutorial becomes a new page at the end of
// its category; Edit changes the page in place. Leaving with changes asks first.
//
// Departures: Edit's breadcrumb said "Add New Tutorial"; the popup's "Do you publish your tutorial ?",
// "upto" and "your story" are fixed; the popup's "Give access to IDEEZA to future use" is left out (IDEEZA's
// own tutorial needs no permission from IDEEZA); Keywords, drawn only behind the popup (frames 11/12/17/18),
// sits after External Link as drawn there; the Figma's Add/Edit frames draw no sidebar, the panel keeps it.

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Alert02Icon, Cancel01Icon, Video01Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Banner, Button, ConfirmDialog, ModalFrame, Page, SelectMenu, Skeleton, StateCard, TextInput, Textarea, buttonVariants } from "@/components/ideeza";
import { Field } from "@/components/projects/details/contributors/parts";
import { Breadcrumb } from "@/components/projects/details/breadcrumb";
import { PostToastProvider, usePostToast } from "@/components/innovations/toast";
import type { BodyApi, BodyEditorProps } from "@/components/blog/editor/body-editor";
import { TagInput } from "@/components/blog/editor/tag-input";
import { TAG_HINT } from "@/components/blog/editor/editor-logic";
import { CoverPicker } from "@/components/blog/send/cover-picker";
import { TopicsField } from "@/components/blog/send/topics-field";
import { NARROW, useMedia } from "@/components/blog/send/use-media";
import { TopicView } from "@/components/tutorials/topic-page";
import { TutorialLinksContext } from "@/components/tutorials/links";
import { imagesOf } from "@/lib/blog/doc";
import { findPage } from "@/lib/tutorials/catalog";
import {
  EMPTY_TUTORIAL_FORM,
  PUBLISH_WORDS,
  TITLE_MAX,
  TOPICS_LABEL,
  TUTORIAL_CATEGORY_OPTIONS,
  TUTORIAL_MISSING_WORD,
  nextTutorialIdOf,
  placedOf,
  sameTutorialForm,
  tutorialFormOf,
  tutorialHeldReason,
  tutorialMissingOf,
  tutorialsWith,
  withWritten,
  writtenOf,
  type PlacedPage,
  type TutorialForm,
  type TutorialMissing,
  type TutorialsRecord,
  type VideoSlot,
} from "@/lib/admin/tutorials";
import { cn } from "@/lib/utils";
import { HeldButton, TAP, TUTORIALS_HREF, TUTORIALS_TITLE, tutorialHref } from "./tutorial-parts";
import { useTutorials, useTutorialsRecord } from "./use-tutorials";
import { STORY_CARD, STORY_TOP_ROW } from "../stories/story-reader";

export const TUTORIAL_CRUMB = "Tutorial";

// ── The writing area's code (the blog editor's, loaded as the news editor loads it) ──

type BodyModule = { default: React.ComponentType<BodyEditorProps> };
let bodyChunk: Promise<BodyModule> | null = null;

function loadBody(): Promise<BodyModule> {
  if (!bodyChunk) {
    bodyChunk = import("@/components/blog/editor/body-editor").catch((e: unknown) => {
      bodyChunk = null;
      throw e;
    });
  }
  return bodyChunk;
}

function BodyLoaded({ Body, ...props }: BodyEditorProps & { Body: React.ComponentType<BodyEditorProps> }) {
  return <Body {...props} />;
}

/** A failed download of the writing area's code: a banner in its place, Try again asks again. */
class BodyBoundary extends React.Component<{ onRetry: () => void; children: React.ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <Banner
        tone="error"
        title="The writing area didn't load."
        action={
          <Button
            type="button"
            hierarchy="secondary"
            size="md"
            className={TAP}
            onClick={() => {
              this.setState({ failed: false });
              this.props.onRetry();
            }}
          >
            Try again
          </Button>
        }
      >
        Check your connection, then try again.
      </Banner>
    );
  }
}

const TOUCH = "(pointer: coarse), (max-width: 767px)";
/** Keywords as frame 11 draws them: the chips' field alone. Its steady hint is read out, not shown; a warning (a full list, a word too long) still shows. */
const KEYWORDS = "gap-2 [&>p:not(.font-semibold)]:sr-only";
/** The writing box's title, flat as the Figma draws it (the Blog editor's way). */
const TITLE_FIELD = "-mx-7 border-transparent bg-transparent hover:border-transparent focus-within:border-transparent focus-within:shadow-none";

/** The record as it was before the last Publish / Update, for the arrival toast's Undo. */
let beforePublish: { id: string; record: TutorialsRecord } | null = null;
function rememberBefore(id: string, record: TutorialsRecord) {
  beforePublish = { id, record };
}
/** The moment a tutorial is written (outside render: Publish runs on a press). */
const stamp = () => Date.now();
export function takeBeforePublish(id: string): TutorialsRecord | null {
  const b = beforePublish && beforePublish.id === id ? beforePublish.record : null;
  beforePublish = null;
  return b;
}

// ── The page ─────────────────────────────────────────────────────────────────

export function TutorialEditorPage({ tutorialId }: { tutorialId: string | null }) {
  return (
    <PostToastProvider>
      <Page>
        <React.Suspense fallback={<EditorSkeleton />}>
          <Editor tutorialId={tutorialId} />
        </React.Suspense>
      </Page>
    </PostToastProvider>
  );
}

function Editor({ tutorialId }: { tutorialId: string | null }) {
  const { store, categories } = useTutorials();
  if (!store || !categories) return <EditorSkeleton />;
  const placed = tutorialId ? (placedOf(categories, store).find((p) => p.id === tutorialId) ?? null) : null;
  if (tutorialId && !placed) return <NotFound crumb="Edit Tutorial" />;
  return <Workspace key={tutorialId ?? "new"} placed={placed} newId={nextTutorialIdOf(store)} />;
}

function Problem({ id, text }: { id: string; text: string }) {
  return (
    <p id={id} role="alert" className="m-0 text-sm leading-sm text-text-error">
      {text}
    </p>
  );
}

const CATEGORY_OPTIONS = TUTORIAL_CATEGORY_OPTIONS.map((o) => ({ value: o.value, label: o.label }));

function Workspace({ placed, newId }: { placed: PlacedPage | null; newId: string }) {
  const { store, update } = useTutorialsRecord();
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams();
  const toast = usePostToast();
  const touch = useMedia(TOUCH);
  const ids = React.useId();
  const [id] = React.useState(() => placed?.id ?? newId);
  const [opened] = React.useState<{ form: TutorialForm; slots: VideoSlot[] }>(() =>
    placed ? tutorialFormOf(placed) : { form: EMPTY_TUTORIAL_FORM, slots: [] },
  );
  const start = opened.form;
  const [form, setForm] = React.useState<TutorialForm>(start);
  const [tried, setTried] = React.useState(false);
  const [adding, setAdding] = React.useState({ done: 0, total: 0 });
  const [publishing, setPublishing] = React.useState(false);
  const [leave, setLeave] = React.useState<string | null>(null);
  const [Body, setBody] = React.useState(() => React.lazy(loadBody));
  const apiRef = React.useRef<BodyApi | null>(null);
  const titleRef = React.useRef<HTMLInputElement>(null);
  const headingRef = React.useRef<HTMLTextAreaElement>(null);
  const done = React.useRef(false);
  const editing = !!placed;
  const place = placed ? { categorySlug: placed.category.slug, pageSlug: placed.page.slug } : null;

  const preview = search.get("preview") === "1";
  const [seenWithout, setSeenWithout] = React.useState(!preview);
  if (!preview && !seenWithout) setSeenWithout(true);

  const set = React.useCallback((patch: Partial<TutorialForm>) => setForm((f) => ({ ...f, ...patch })), []);
  const dirty = !sameTutorialForm(form, start);
  const missing = tutorialMissingOf(form);
  const held = tutorialHeldReason(form, editing);
  const crumb = editing ? "Edit Tutorial" : "Add New Tutorial";

  React.useLayoutEffect(() => {
    const el = headingRef.current;
    if (!el) return;
    const fit = () => {
      el.style.height = "auto";
      el.style.height = `${el.scrollHeight}px`;
    };
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, [form.heading, preview]);

  // Leaving with changes asks first: any link on the page (the sidebar's too), and the tab's own close.
  const dirtyRef = React.useRef(dirty);
  React.useLayoutEffect(() => {
    dirtyRef.current = dirty;
  });
  React.useEffect(() => {
    const onUnload = (e: BeforeUnloadEvent) => {
      if (!dirtyRef.current || done.current) return;
      e.preventDefault();
    };
    const onClick = (e: MouseEvent) => {
      if (!dirtyRef.current || done.current || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a[href]");
      if (!(a instanceof HTMLAnchorElement) || a.target === "_blank" || a.hasAttribute("download")) return;
      const url = new URL(a.href, window.location.href);
      if (url.origin !== window.location.origin || url.pathname === window.location.pathname) return;
      e.preventDefault();
      e.stopPropagation();
      setLeave(`${url.pathname}${url.search}${url.hash}`);
    };
    window.addEventListener("beforeunload", onUnload);
    document.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener("beforeunload", onUnload);
      document.removeEventListener("click", onClick, true);
    };
  }, []);

  const showMissing = (m: readonly TutorialMissing[]) => {
    setTried(true);
    if (m[0] === "title") titleRef.current?.focus();
    else if (m[0] === "category") document.getElementById(`${ids}-category`)?.focus();
    else if (m[0] === "link") document.getElementById(`${ids}-link`)?.focus();
    else if (m[0] === "body") apiRef.current?.focus("end");
  };

  const stillAdding = adding.total > 0 && adding.done < adding.total;

  const openPreview = () => {
    if (missing.length) return showMissing(missing);
    const sp = new URLSearchParams(search.toString());
    sp.set("preview", "1");
    router.push(`${pathname}?${sp.toString()}`, { scroll: false });
  };
  const closePreview = () => {
    if (seenWithout) router.back();
    else router.replace(pathname, { scroll: false });
  };

  const requestPublish = () => {
    if (missing.length) return showMissing(missing);
    if (stillAdding) return toast("Wait for the pictures to finish adding.");
    setPublishing(true);
  };

  const publish = (): boolean => {
    if (!store) return false;
    const w = writtenOf(store, form, id, stamp(), place, opened.slots);
    if (!w) return false;
    const before = store;
    if (!update((s) => withWritten(s, id, w))) return false;
    rememberBefore(id, before);
    done.current = true;
    setPublishing(false);
    router.replace(`${tutorialHref(id)}?done=${editing ? "updated" : "published"}`);
    return true;
  };

  const problemOf = (m: TutorialMissing) => (tried && missing.includes(m) ? TUTORIAL_MISSING_WORD[m] : null);

  if (preview && store) {
    // A new tutorial is previewed where it will land: after every page already added to its category.
    const draft = writtenOf(store, form, id, Number.MAX_SAFE_INTEGER, place, opened.slots);
    const categories = draft ? tutorialsWith(withWritten(store, id, draft)) : null;
    const match = draft && categories ? findPage(categories, draft.category, draft.slug) : null;
    if (categories && match) {
      const hrefs = new Map(placedOf(categories, store).map((p) => [`${p.category.slug}/${p.page.slug}`, tutorialHref(p.id)]));
      return (
        <TutorialLinksContext.Provider value={{ preview: true, hrefOf: (c, p) => hrefs.get(`${c}/${p}`) ?? TUTORIALS_HREF }}>
          <TopicView
            categories={categories}
            match={match}
            progress={undefined}
            lead={<Breadcrumb trail={[{ label: TUTORIAL_CRUMB, href: TUTORIALS_HREF }, { label: crumb, href: pathname }, { label: "Preview" }]} />}
            end={
              <Button type="button" hierarchy="ghost" size="md" className={TAP} iconTrailing={<Icon icon={Cancel01Icon} size={16} />} onClick={closePreview}>
                Close Preview
              </Button>
            }
          />
        </TutorialLinksContext.Provider>
      );
    }
  }

  const titleProblem = problemOf("title");
  const categoryProblem = problemOf("category");
  const linkProblem = problemOf("link");
  const bodyProblem = problemOf("body");

  return (
    <div className={STORY_CARD}>
      <h1 className="sr-only">{crumb}</h1>
      <div className={STORY_TOP_ROW}>
        <Breadcrumb trail={[{ label: TUTORIAL_CRUMB, href: TUTORIALS_HREF }, { label: crumb }]} />
        <div className="flex flex-wrap items-center justify-end gap-4 max-md:w-full">
          <HeldButton type="button" hierarchy="secondary" size="md" held={held} onClick={openPreview}>
            Preview
          </HeldButton>
          <HeldButton type="button" hierarchy="primary" size="md" held={held} onClick={requestPublish}>
            {editing ? "Update" : "Publish"}
          </HeldButton>
        </div>
      </div>

      <div className="flex flex-col gap-12 pt-16">
        <Field label="Title" htmlFor={`${ids}-title`} error={titleProblem} errorId={`${ids}-title-problem`}>
          <TextInput
            ref={titleRef}
            id={`${ids}-title`}
            value={form.title}
            onValueChange={(title) => set({ title })}
            placeholder="Enter tutorial title here"
            maxLength={TITLE_MAX}
            invalid={!!titleProblem}
            aria-describedby={titleProblem ? `${ids}-title-problem` : undefined}
          />
        </Field>

        <Field label="Tutorial Category" htmlFor={`${ids}-category`} error={categoryProblem} errorId={`${ids}-category-problem`}>
          <SelectMenu<string>
            id={`${ids}-category`}
            ariaLabel="Tutorial Category"
            placeholder="Select Tutorial Category"
            value={form.category}
            options={CATEGORY_OPTIONS}
            onChange={(category) => set({ category })}
          />
        </Field>

        <Field label="External Link (Optional)" htmlFor={`${ids}-link`} error={linkProblem} errorId={`${ids}-link-problem`}>
          <TextInput
            id={`${ids}-link`}
            value={form.link}
            onValueChange={(link) => set({ link })}
            placeholder="Enter external link here"
            inputMode="url"
            invalid={!!linkProblem}
            aria-describedby={linkProblem ? `${ids}-link-problem` : undefined}
          />
        </Field>

        <Field label="Keywords" htmlFor={`${ids}-keywords`}>
          <TagInput id={`${ids}-keywords`} value={form.keywords} onChange={(keywords) => set({ keywords })} noun="tag" hint={TAG_HINT} className={KEYWORDS} />
        </Field>

        <section
          aria-label="Writing"
          onMouseDown={(e) => {
            if (e.target !== e.currentTarget) return;
            e.preventDefault();
            apiRef.current?.focus("end");
          }}
          className="flex min-h-[480px] flex-col gap-12 rounded-xl border border-solid border-border px-8 py-10 md:px-24 md:py-24"
        >
          <Textarea
            ref={headingRef}
            rows={1}
            aria-label="Title"
            aria-multiline="false"
            placeholder="Title"
            maxLength={TITLE_MAX}
            value={form.heading}
            onValueChange={(v) => set({ heading: v.replace(/\s*\n+\s*/g, " ") })}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                apiRef.current?.focus("start");
              }
            }}
            className="resize-none overflow-hidden pt-0 pb-0 text-3xl font-semibold leading-3xl"
            containerClassName={TITLE_FIELD}
          />
          <div className="flex flex-col gap-4">
            <p id={`${ids}-body-hint`} className="sr-only">
              {touch
                ? "Use Add in the bar under the writing for images, headings, lists and more."
                : "Type / on an empty line to add images, headings, lists and more."}
            </p>
            <BodyBoundary onRetry={() => setBody(() => React.lazy(loadBody))}>
              <React.Suspense fallback={<BodySkeleton />}>
                <BodyLoaded
                  Body={Body}
                  initialDoc={form.doc}
                  editable
                  touch={touch}
                  apiRef={apiRef}
                  ensureArticle={() => id}
                  onChange={(doc) => set({ doc })}
                  onBlur={() => {}}
                  onExitUp={() => {
                    const el = headingRef.current;
                    if (!el) return;
                    el.focus();
                    el.setSelectionRange(el.value.length, el.value.length);
                  }}
                  onContentError={() => toast("Part of this tutorial can't be shown here.")}
                  describedBy={[bodyProblem ? `${ids}-body-problem` : null, `${ids}-body-hint`].filter(Boolean).join(" ")}
                  invalid={!!bodyProblem}
                  onAdding={setAdding}
                  onPlaced={() => {}}
                  onAnnounce={() => {}}
                  onPasteLoss={(line) => toast(line)}
                  onEscape={() => headingRef.current?.focus()}
                />
              </React.Suspense>
            </BodyBoundary>
            {bodyProblem && <Problem id={`${ids}-body-problem`} text={bodyProblem} />}
          </div>
        </section>
      </div>

      <PublishDialog open={publishing} id={id} editing={editing} form={form} onChange={set} onClose={() => setPublishing(false)} onPublish={publish} />
      <ConfirmDialog
        open={leave !== null}
        title={editing ? "Leave without updating?" : "Leave without publishing?"}
        confirmLabel="Leave"
        cancelLabel="Keep writing"
        icon={Alert02Icon}
        onCancel={() => setLeave(null)}
        onConfirm={() => {
          const to = leave;
          setLeave(null);
          done.current = true;
          if (to) router.push(to);
        }}
      >
        {`What you changed here isn't kept until you ${editing ? "update" : "publish"} the tutorial.`}
      </ConfirmDialog>
    </div>
  );
}

// ── The Figma's publish popup (frames 11/12, 17/18) ──────────────────────────

function PublishDialog({
  open,
  id,
  editing,
  form,
  onChange,
  onClose,
  onPublish,
}: {
  open: boolean;
  id: string;
  editing: boolean;
  form: TutorialForm;
  onChange: (p: Partial<TutorialForm>) => void;
  onClose: () => void;
  onPublish: () => boolean;
}) {
  const narrow = useMedia(NARROW);
  const ids = React.useId();
  const [failed, setFailed] = React.useState(false);
  const words = PUBLISH_WORDS[editing ? "update" : "publish"];
  const images = React.useMemo(() => imagesOf(form.doc), [form.doc]);

  const action = (
    <Button type="button" hierarchy="primary" size="md" className={cn("w-full", TAP)} onClick={() => setFailed(!onPublish())}>
      {words.button}
    </Button>
  );

  return (
    <ModalFrame open={open} onClose={onClose} title={words.question} size="lg" sheet bodyClassName="mt-0 pb-10" footer={narrow ? action : undefined}>
      <div className="grid gap-x-12 gap-y-8 md:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-4">
          <h3 className="m-0 text-md font-semibold leading-md text-text-primary">Thumbnail</h3>
          {!form.cover && form.picture ? (
            <div className="relative overflow-hidden rounded-xl border border-solid border-border-subtle bg-bg-subtle">
              {/* eslint-disable-next-line @next/next/no-img-element -- a picture from the site (the category's cover) */}
              <img src={form.picture} alt="" className="aspect-[3/2] w-full object-cover" />
              <div className="absolute bottom-6 left-6">
                <Button type="button" hierarchy="secondary" size="sm" className={TAP} onClick={() => onChange({ picture: null })}>
                  Change Image
                </Button>
              </div>
            </div>
          ) : (
            <CoverPicker articleId={id} value={form.cover} onChange={(cover) => onChange({ cover })} images={images} idPrefix={ids} showLegend={false} />
          )}
        </div>
        <div className="flex min-w-0 flex-col gap-8">
          <TopicsField id={`${ids}-topics`} label={TOPICS_LABEL} value={form.topics} onChange={(topics) => onChange({ topics })} />
          <div className="mt-auto flex flex-col gap-6 pt-4">
            {failed && <Banner tone="error">This browser couldn&apos;t save the tutorial. Free some space and try again.</Banner>}
            {!narrow && action}
          </div>
        </div>
      </div>
    </ModalFrame>
  );
}

// ── States ───────────────────────────────────────────────────────────────────

function BodySkeleton() {
  return (
    <div aria-hidden className="flex flex-col gap-6">
      <Skeleton shape="text" size="lg" className="w-full" />
      <Skeleton shape="text" size="lg" className="w-11/12" />
      <Skeleton shape="text" size="lg" className="w-3/4" />
    </div>
  );
}

export function EditorSkeleton() {
  return (
    <div className={STORY_CARD} aria-busy="true" aria-label="Loading the editor">
      <div className={STORY_TOP_ROW}>
        <Skeleton shape="text" size="md" />
      </div>
      <div className="flex flex-col gap-12 pt-16">
        {[0, 1, 2].map((i) => (
          <div key={i} className="flex flex-col gap-4">
            <Skeleton shape="text" size="md" className="w-1/5" />
            <Skeleton shape="block" className="h-20 w-full rounded-lg" />
          </div>
        ))}
        <div className="flex flex-col gap-8 rounded-xl border border-solid border-border-subtle px-8 py-10 md:px-24 md:py-24">
          <Skeleton shape="text" size="lg" className="w-2/3" />
          <BodySkeleton />
        </div>
      </div>
    </div>
  );
}

export function NotFound({ crumb }: { crumb: string }) {
  return (
    <div className={STORY_CARD}>
      <div className={STORY_TOP_ROW}>
        <Breadcrumb trail={[{ label: TUTORIAL_CRUMB, href: TUTORIALS_HREF }, { label: crumb }]} />
      </div>
      <div className="flex justify-center py-24">
        <StateCard
          tone="empty"
          icon={<Icon icon={Video01Icon} size={32} />}
          title="We can't find this tutorial"
          body="It may have been deleted, or the link is incomplete."
          titleAs="h1"
          action={
            <Link href={TUTORIALS_HREF} className={cn(buttonVariants({ hierarchy: "secondary", size: "md" }), "no-underline", TAP)}>
              Back to {TUTORIALS_TITLE}
            </Link>
          }
        />
      </div>
    </div>
  );
}
