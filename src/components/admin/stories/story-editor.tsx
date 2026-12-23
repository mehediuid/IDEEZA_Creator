"use client";

// Writing a story (Figma Super Admin V2 › Success Story, frames 7–13, 16–17), in the creator blog's own
// writing parts, the way Investor › News & Update writes: one card on the page, its top row the
// breadcrumb ("Success Story › Create New Story", "› Edit Story") with Preview (secondary) and Publish /
// Update (brand) at the right, held — still focusable, the reason in the DS Tooltip — while the title or
// the story is missing. Under it Category (Optional: Project · Product) and Select
// Project/Product (Optional: the projects that stand Active on Users › Projects & Products and their
// products), then the writing card: the title and the blog's own body editor ("Start your story here…",
// "+" for pictures, video, columns, alignment, lists and code).
//
// Preview is the reader inside this page (?preview=1: "Success Story › Create New Story › Story Preview",
// Close Preview). Publish opens the Figma's popup: the Thumbnail on the left (the picked project's picture
// until another is chosen with Change Image — the blog's picker, upload or one of the story's own
// pictures), and on the right "Do you want to publish your story?", the topics (up to 5), "Give access to
// IDEEZA to future use" with its "?", and Publish Now (Update Now when editing). Pictures are kept in this
// browser under the story's id. Leaving with changes asks first. The title line is the DS Textarea with its
// edge made transparent, as the Blog editor draws it. Departures: the Figma's breadcrumb said "Create New Story" while editing; its popup headings
// ("Do you publish your story ?", "Do you Update your story ?") and "upto" are fixed; the Figma's
// "Project Title 01…12" list is our projects.

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Alert02Icon, Cancel01Icon, CheckmarkCircle02Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Banner, Button, ConfirmDialog, ModalFrame, Page, SelectMenu, Skeleton, StateCard, Textarea, buttonVariants } from "@/components/ideeza";
import { CheckRow } from "@/components/messages/choice";
import { Breadcrumb } from "@/components/projects/details/breadcrumb";
import { PostToastProvider, usePostToast } from "@/components/innovations/toast";
import type { BodyApi, BodyEditorProps } from "@/components/blog/editor/body-editor";
import { CoverPicker } from "@/components/blog/send/cover-picker";
import { TopicsField } from "@/components/blog/send/topics-field";
import { NARROW, useMedia } from "@/components/blog/send/use-media";
import { imagesOf } from "@/lib/blog/doc";
import type { AdminProject } from "@/lib/admin/projects";
import {
  ACCESS_HELP,
  ACCESS_WORD,
  CATEGORIES,
  CATEGORY_WORD,
  EMPTY_STORY_FORM,
  STORY_MISSING_WORD,
  TITLE_MAX,
  TOPICS_MAX,
  datePostedOf,
  nextStoryIdOf,
  publishWordsOf,
  sameStoryForm,
  storiesOf,
  storyFormOf,
  storyHeldReason,
  storyMissingOf,
  storyOf,
  storyRecordOf,
  subjectOf,
  subjectOptionsOf,
  subjectValue,
  withCategory,
  withStory,
  withSubject,
  type Story,
  type StoryCategory,
  type StoryForm,
  type StoryMissing,
} from "@/lib/admin/success-stories";
import { cn } from "@/lib/utils";
import { HeldButton, HelpTip, STORIES_CRUMB, STORIES_HREF, TAP, storyHref, useProjectRows } from "./story-parts";
import { STORY_CARD, STORY_TOP_ROW, StoryReader } from "./story-reader";
import { useStories } from "./use-stories";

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
/** The Figma draws the title flat in the writing box (no field edge): the DS Textarea with its edge and
 *  fill quiet, its own inset taken back so the title lines up with the writing under it (as the Blog
 *  editor draws it). */
const TITLE_FIELD =
  "-mx-7 border-transparent bg-transparent hover:border-transparent focus-within:border-transparent focus-within:shadow-none";

// ── The page ─────────────────────────────────────────────────────────────────

export function StoryEditorPage({ storyId }: { storyId: string | null }) {
  return (
    <PostToastProvider>
      <Page>
        <React.Suspense fallback={<EditorSkeleton />}>
          <Editor storyId={storyId} />
        </React.Suspense>
      </Page>
    </PostToastProvider>
  );
}

function Editor({ storyId }: { storyId: string | null }) {
  const { store } = useStories();
  const projects = useProjectRows();
  if (!store || !projects) return <EditorSkeleton />;
  const story = storyId ? storyOf(storiesOf(store, projects), storyId) : null;
  if (storyId && !story) return <NotFound />;
  return <Workspace key={storyId ?? "new"} story={story} newId={nextStoryIdOf(store)} projects={projects} />;
}

function FieldLabel({ htmlFor, name }: { htmlFor: string; name: string }) {
  return (
    <label htmlFor={htmlFor} className="w-fit text-md font-medium leading-md text-text-primary">
      {name} <span className="text-sm font-regular leading-sm text-text-secondary">(Optional)</span>
    </label>
  );
}

function Problem({ id, text }: { id: string; text: string }) {
  return (
    <p id={id} role="alert" className="m-0 text-sm leading-sm text-text-error">
      {text}
    </p>
  );
}

const CATEGORY_OPTIONS = CATEGORIES.map((c) => ({ value: c, label: CATEGORY_WORD[c] }));

function Workspace({ story, newId, projects }: { story: Story | null; newId: string; projects: readonly AdminProject[] }) {
  const { update } = useStories();
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams();
  const toast = usePostToast();
  const touch = useMedia(TOUCH);
  const ids = React.useId();
  const [id] = React.useState(() => story?.id ?? newId);
  const [start] = React.useState<StoryForm>(() => (story ? storyFormOf(story) : EMPTY_STORY_FORM));
  const [form, setForm] = React.useState<StoryForm>(start);
  const [tried, setTried] = React.useState(false);
  const [adding, setAdding] = React.useState({ done: 0, total: 0 });
  const [publishing, setPublishing] = React.useState(false);
  const [leave, setLeave] = React.useState<string | null>(null);
  const [Body, setBody] = React.useState(() => React.lazy(loadBody));
  const apiRef = React.useRef<BodyApi | null>(null);
  const titleRef = React.useRef<HTMLTextAreaElement>(null);
  const categoryId = `${ids}-category`;
  const subjectId = `${ids}-subject`;
  const done = React.useRef(false);
  const editing = !!story;

  const preview = search.get("preview") === "1";
  const [seenWithout, setSeenWithout] = React.useState(!preview);
  if (!preview && !seenWithout) setSeenWithout(true);

  const set = React.useCallback((patch: Partial<StoryForm>) => setForm((f) => ({ ...f, ...patch })), []);
  const dirty = !sameStoryForm(form, start);
  const missing = storyMissingOf(form);
  const held = storyHeldReason(form, editing);
  const crumb = editing ? "Edit Story" : "Create New Story";
  const options = React.useMemo(() => subjectOptionsOf(projects, form.category), [projects, form.category]);
  // A story about a project that no longer stands Active keeps it, read-only in the picker's words.
  const subjectValueNow = form.subject ? subjectValue(form.subject) : null;
  const subjectShown = subjectValueNow && options.some((o) => o.value === subjectValueNow) ? subjectValueNow : null;

  React.useLayoutEffect(() => {
    const el = titleRef.current;
    if (!el) return;
    const fit = () => {
      el.style.height = "auto";
      el.style.height = `${el.scrollHeight}px`;
    };
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, [form.title, preview]);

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

  const showMissing = (m: readonly StoryMissing[]) => {
    setTried(true);
    if (m[0] === "title") titleRef.current?.focus();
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
    const record = storyRecordOf(form, id, Date.now(), story);
    if (!record || !update((s) => withStory(s, record))) return false;
    done.current = true;
    setPublishing(false);
    router.replace(`${storyHref(id)}?done=${editing ? "updated" : "published"}`);
    return true;
  };

  const problemOf = (m: StoryMissing) => (tried && missing.includes(m) ? STORY_MISSING_WORD[m] : null);
  const about = subjectOf(projects, form.subject);

  if (preview) {
    return (
      <StoryReader
        story={{
          title: form.title,
          person: about?.project.creator ?? null,
          dateLine: story ? datePostedOf(story) : "Not published yet",
          doc: form.doc,
          cover: form.cover,
          picture: form.picture,
          topics: form.topics,
        }}
        header={
          <>
            <Breadcrumb trail={[{ label: STORIES_CRUMB, href: STORIES_HREF }, { label: crumb, href: pathname }, { label: "Story Preview" }]} />
            <Button type="button" hierarchy="ghost" size="md" className={TAP} iconTrailing={<Icon icon={Cancel01Icon} size={16} />} onClick={closePreview}>
              Close Preview
            </Button>
          </>
        }
      />
    );
  }

  const titleProblem = problemOf("title");
  const bodyProblem = problemOf("body");

  return (
    <div className={STORY_CARD}>
      <h1 className="sr-only">{crumb}</h1>
      <div className={STORY_TOP_ROW}>
        <Breadcrumb trail={[{ label: STORIES_CRUMB, href: STORIES_HREF }, { label: crumb }]} />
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
        <div className="flex flex-col gap-4">
          <FieldLabel htmlFor={categoryId} name="Category" />
          <SelectMenu<StoryCategory>
            id={categoryId}
            ariaLabel="Category (Optional)"
            placeholder="Select Category"
            value={form.category}
            options={CATEGORY_OPTIONS}
            onChange={(c) => setForm((f) => withCategory(f, c))}
          />
        </div>

        <div className="flex flex-col gap-4">
          <FieldLabel htmlFor={subjectId} name="Select Project/Product" />
          <SelectMenu<string>
            id={subjectId}
            ariaLabel="Select Project/Product (Optional)"
            placeholder="Select Project or Product"
            value={subjectShown}
            options={options.map((o) => ({ value: o.value, label: o.label, sub: o.sub, section: o.section }))}
            onChange={(v) => {
              const o = options.find((x) => x.value === v);
              if (o) setForm((f) => withSubject(f, o));
            }}
          />
        </div>

        <section
          aria-label="Writing"
          onMouseDown={(e) => {
            if (e.target !== e.currentTarget) return;
            e.preventDefault();
            apiRef.current?.focus("end");
          }}
          className="flex min-h-[480px] flex-col gap-12 rounded-xl border border-solid border-border px-8 py-10 md:px-24 md:py-24"
        >
          <div className="flex flex-col gap-4">
            <Textarea
              ref={titleRef}
              rows={1}
              aria-label="Title"
              aria-multiline="false"
              invalid={!!titleProblem}
              placeholder="Title"
              maxLength={TITLE_MAX}
              value={form.title}
              aria-invalid={!!titleProblem || undefined}
              aria-describedby={titleProblem ? `${ids}-title-problem` : undefined}
              onValueChange={(v) => set({ title: v.replace(/\s*\n+\s*/g, " ") })}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  apiRef.current?.focus("start");
                }
              }}
              className="resize-none overflow-hidden pt-0 pb-0 text-3xl font-semibold leading-3xl"
              containerClassName={TITLE_FIELD}
            />
            {titleProblem && <Problem id={`${ids}-title-problem`} text={titleProblem} />}
          </div>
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
                    const el = titleRef.current;
                    if (!el) return;
                    el.focus();
                    el.setSelectionRange(el.value.length, el.value.length);
                  }}
                  onContentError={() => toast("Part of this story can't be shown here.")}
                  describedBy={[bodyProblem ? `${ids}-body-problem` : null, `${ids}-body-hint`].filter(Boolean).join(" ")}
                  invalid={!!bodyProblem}
                  onAdding={setAdding}
                  onPlaced={() => {}}
                  onAnnounce={() => {}}
                  onPasteLoss={(line) => toast(line)}
                  onEscape={() => titleRef.current?.focus()}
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
        {`What you changed here isn't kept until you ${editing ? "update" : "publish"} the story.`}
      </ConfirmDialog>
    </div>
  );
}

// ── The Figma's publish popup ────────────────────────────────────────────────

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
  form: StoryForm;
  onChange: (p: Partial<StoryForm>) => void;
  onClose: () => void;
  onPublish: () => boolean;
}) {
  const narrow = useMedia(NARROW);
  const ids = React.useId();
  const [failed, setFailed] = React.useState(false);
  const words = publishWordsOf(editing);
  const images = React.useMemo(() => imagesOf(form.doc), [form.doc]);

  const action = (
    <Button type="button" hierarchy="primary" size="md" className={cn("w-full", TAP)} onClick={() => setFailed(!onPublish())}>
      {words.button}
    </Button>
  );

  return (
    <ModalFrame
      open={open}
      onClose={onClose}
      title={words.question}
      size="lg"
      sheet
      bodyClassName="mt-0 pb-10"
      footer={narrow ? action : undefined}
    >
      <div className="grid gap-x-12 gap-y-8 md:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-4">
          <h3 className="m-0 text-md font-semibold leading-md text-text-primary">Thumbnail</h3>
          {!form.cover && form.picture ? (
            <div className="relative overflow-hidden rounded-xl border border-solid border-border-subtle bg-bg-subtle">
              {/* eslint-disable-next-line @next/next/no-img-element -- the picked project's own picture from the site */}
              <img src={form.picture} alt="" className="aspect-[3/2] w-full object-cover" />
              <div className="absolute bottom-6 left-6">
                <Button type="button" hierarchy="secondary" size="sm" className={TAP} onClick={() => onChange({ picture: null })}>
                  Change Image
                </Button>
              </div>
            </div>
          ) : (
            <CoverPicker articleId={id} value={form.cover} onChange={(cover) => onChange({ cover })} images={images} idPrefix={ids} />
          )}
        </div>
        <div className="flex min-w-0 flex-col gap-8">
          <TopicsField
            id={`${ids}-topics`}
            label={`Add or change topics (up to ${TOPICS_MAX}) so readers know what your story is about`}
            value={form.topics}
            onChange={(topics) => onChange({ topics })}
          />
          <div className="mt-auto flex flex-col gap-6 pt-4">
            <div className="relative flex items-center gap-2">
              <CheckRow checked={form.access} onChange={(access) => onChange({ access })} label={ACCESS_WORD} />
              <HelpTip label="What giving access means" text={ACCESS_HELP} />
            </div>
            {failed && <Banner tone="error">This browser couldn&apos;t save the story. Free some space and try again.</Banner>}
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
        {[0, 1].map((i) => (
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

export function NotFound({ crumb = "Edit Story" }: { crumb?: string }) {
  return (
    <div className={STORY_CARD}>
      <div className={STORY_TOP_ROW}>
        <Breadcrumb trail={[{ label: STORIES_CRUMB, href: STORIES_HREF }, { label: crumb }]} />
      </div>
      <div className="flex justify-center py-24">
        <StateCard
          tone="empty"
          icon={<Icon icon={CheckmarkCircle02Icon} size={32} />}
          title="We can't find this story"
          body="It may have been deleted, or the link is incomplete."
          titleAs="h1"
          action={
            <Link href={STORIES_HREF} className={cn(buttonVariants({ hierarchy: "secondary", size: "md" }), "no-underline", TAP)}>
              Back to Manage Stories
            </Link>
          }
        />
      </div>
    </div>
  );
}
