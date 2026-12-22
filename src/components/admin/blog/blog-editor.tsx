"use client";

// Writing a blog as the IDEEZA team (Figma Super Admin V2 › Blog › Create New Blog, frames b01–b10), in the
// creator blog's own writing parts: one white card, its top row the breadcrumb "Blog › Create New Blog" (or
// "› Edit Blog"), the word "Drafted" once a draft is kept, then Preview (outline brand) and Publish (the
// page's one brand fill) — held, still focusable, their reason in a DS tooltip, while the category, the
// title or the body is missing. Under it Blog Category (Required), Tag (Optional: the creator editor's
// chips, up to 5) and Tag Link (Optional: an ideeza.com address; the Figma draws it in the same slot in
// frames b04–b09), then the writing box: the title and the blog's own body editor ("Start your story
// here…", "+" for pictures and more).
//
// A new blog or a draft is kept as a Draft as you write (the Figma's "Drafted"); a published one keeps
// its changes until Update, and leaving with changes asks first. Preview opens the blog as it reads, in
// this page (?preview=1, "Close Preview" and Back close it). Publish opens the Figma's dialog: the
// Thumbnail (the blog's own pictures or an upload — required, it is the blog's card picture), "Do you
// want to publish your blog?", the topics (up to 5), "Give access to IDEEZA to future use" (locked on
// once posted to Medium) and Save and Publish (Update for a published blog). The team's own blog goes
// live at once (no review). Pictures are kept under the blog's id in the blog file store.

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Alert02Icon, Cancel01Icon, News01Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Banner, Button, ConfirmDialog, ModalFrame, Page, SelectMenu, Skeleton, StateCard, TextInput, Textarea, buttonVariants } from "@/components/ideeza";
import { useHoverTip } from "@/components/blog/list/hover-tip";
import { Breadcrumb } from "@/components/projects/details/breadcrumb";
import { PostToastProvider, usePostToast } from "@/components/innovations/toast";
import type { BodyApi, BodyEditorProps } from "@/components/blog/editor/body-editor";
import { TagInput } from "@/components/blog/editor/tag-input";
import { CoverPicker } from "@/components/blog/send/cover-picker";
import { ReuseField } from "@/components/blog/send/reuse-field";
import { openSupport } from "@/components/blog/send/support";
import { TopicsField } from "@/components/blog/send/topics-field";
import { NARROW, useMedia } from "@/components/blog/send/use-media";
import { imagesOf } from "@/lib/blog/doc";
import { TAG_LINK_PLACEHOLDER, ideezaHref } from "@/lib/blog/tag-link";
import {
  CATEGORY_OPTIONS,
  EMPTY_FORM,
  MISSING_WORD,
  SUPER_ADMIN,
  TITLE_MAX,
  TOPICS_MAX,
  formOf,
  hasWriting,
  heldReason,
  linkWords,
  missingOf,
  nextTeamIdOf,
  publishWords,
  sameForm,
  teamRecordById,
  teamRecordOf,
  type BlogForm,
  type Missing,
  type TeamRecord,
} from "@/lib/admin/blog";
import { cn } from "@/lib/utils";
import { BLOG_HREF, BLOG_TITLE, HELD, TAP, blogHref } from "./blog-parts";
import { BLOG_CARD, BLOG_TOP_ROW, BlogReader } from "./blog-reader";
import { useAdminBlog } from "./use-admin-blog";

// ── The writing area's code (loaded as the creator editor loads it) ──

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
 *  fill quiet, its own 14 px inset taken back so the title lines up with the writing under it. */
const TITLE_FIELD =
  "-mx-7 border-transparent bg-transparent hover:border-transparent focus-within:border-transparent focus-within:shadow-none";
const AUTOSAVE_MS = 800;
const BROWSER_FULL = "This browser couldn't save that. Free some space and try again.";

// ── The page ─────────────────────────────────────────────────────────────────

export function BlogEditorPage({ blogId }: { blogId: string | null }) {
  return (
    <PostToastProvider>
      <Page>
        <React.Suspense fallback={<EditorSkeleton />}>
          <Editor blogId={blogId} />
        </React.Suspense>
      </Page>
    </PostToastProvider>
  );
}

function Editor({ blogId }: { blogId: string | null }) {
  const api = useAdminBlog();
  const { store } = api;
  if (!store) return <EditorSkeleton />;
  const rec = blogId ? teamRecordById(store, blogId) : null;
  if (blogId && (!rec || store.deleted.includes(blogId))) return <NotFound />;
  return <Workspace key={blogId ?? "new"} rec={rec} newId={nextTeamIdOf(store)} medium={blogId ? (store.medium.find((m) => m.id === blogId) ?? null) : null} save={api.save} />;
}

function FieldLabel({ htmlFor, name, need }: { htmlFor: string; name: string; need: "Required" | "Optional" }) {
  return (
    <label htmlFor={htmlFor} className="w-fit text-md font-medium leading-md text-text-primary">
      {name} <span className="text-sm font-regular leading-md text-text-secondary">({need})</span>
    </label>
  );
}

/** A field's error, as the DS fields draw theirs. */
function Problem({ id, text }: { id: string; text: string }) {
  return (
    <p id={id} role="alert" className="m-0 text-sm leading-sm text-text-error">
      {text}
    </p>
  );
}

/** A top-row button that may be held: its reason in the DS tooltip on hover and focus. */
function HeldButton({ held, hierarchy, onClick, children }: { held: string | null; hierarchy: "primary" | "outline-brand"; onClick: () => void; children: React.ReactNode }) {
  const { setAnchor, show, hide, node } = useHoverTip(held ?? "", "center", { wrap: true });
  return (
    <>
      <Button
        ref={setAnchor}
        type="button"
        hierarchy={hierarchy}
        size="md"
        className={cn(TAP, HELD, "max-md:flex-1")}
        aria-disabled={!!held || undefined}
        aria-description={held ?? undefined}
        onPointerEnter={() => held && show()}
        onPointerLeave={() => hide()}
        onFocus={() => held && show()}
        onBlur={() => hide(true)}
        onClick={onClick}
      >
        {children}
      </Button>
      {held && node}
    </>
  );
}

function Workspace({
  rec,
  newId,
  medium,
  save,
}: {
  rec: TeamRecord | null;
  newId: string;
  medium: { at: number } | null;
  save: (r: TeamRecord) => (() => void) | null;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams();
  const toast = usePostToast();
  const touch = useMedia(TOUCH);
  const ids = React.useId();
  const [id] = React.useState(() => rec?.id ?? newId);
  const [start] = React.useState<BlogForm>(() => (rec ? formOf(rec) : EMPTY_FORM));
  const [form, setForm] = React.useState<BlogForm>(start);
  /** What is kept now (a draft kept while writing, or the record opened). */
  const [kept, setKept] = React.useState<TeamRecord | null>(rec);
  const [keptForm, setKeptForm] = React.useState<BlogForm>(start);
  const [tried, setTried] = React.useState(false);
  const [adding, setAdding] = React.useState({ done: 0, total: 0 });
  const [publishing, setPublishing] = React.useState(false);
  const [leave, setLeave] = React.useState<string | null>(null);
  const [Body, setBody] = React.useState(() => React.lazy(loadBody));
  const apiRef = React.useRef<BodyApi | null>(null);
  const titleRef = React.useRef<HTMLTextAreaElement>(null);
  const categoryId = `${ids}-category`;
  const tagsId = `${ids}-tags`;
  const linkId = `${ids}-link`;
  const done = React.useRef(false);

  const preview = search.get("preview") === "1";
  const [seenWithout, setSeenWithout] = React.useState(!preview);
  if (!preview && !seenWithout) setSeenWithout(true);

  const set = React.useCallback((patch: Partial<BlogForm>) => setForm((f) => ({ ...f, ...patch })), []);
  const published = kept?.published ?? false;
  /** A new blog or a draft keeps itself as you write; a published one waits for Update. */
  const drafting = !published && !kept?.postedAt;
  const dirty = !sameForm(form, keptForm);
  const missing = missingOf(form);
  const held = heldReason(form);
  const crumb = rec ? "Edit Blog" : "Create New Blog";
  const words = publishWords(kept);

  // The draft keeps itself a moment after the last change.
  React.useEffect(() => {
    if (!drafting || !dirty || !hasWriting(form) || done.current) return;
    const t = window.setTimeout(() => {
      const next = teamRecordOf(form, id, Date.now(), kept, false);
      if (!next) return;
      if (!save(next)) return toast(BROWSER_FULL);
      setKept(next);
      setKeptForm(form);
    }, AUTOSAVE_MS);
    return () => window.clearTimeout(t);
  }, [drafting, dirty, form, id, kept, save, toast]);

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

  // Leaving with changes not kept asks first.
  const askRef = React.useRef(false);
  React.useLayoutEffect(() => {
    askRef.current = dirty && !drafting;
  });
  React.useEffect(() => {
    const onUnload = (e: BeforeUnloadEvent) => {
      if (!askRef.current || done.current) return;
      e.preventDefault();
    };
    const onClick = (e: MouseEvent) => {
      if (!askRef.current || done.current || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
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

  const showMissing = (m: readonly Missing[]) => {
    setTried(true);
    const first = m[0];
    if (first === "category") document.getElementById(categoryId)?.focus();
    else if (first === "link") document.getElementById(linkId)?.focus();
    else if (first === "title") titleRef.current?.focus();
    else if (first === "body") apiRef.current?.focus("end");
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
    const record = teamRecordOf(form, id, Date.now(), kept, true);
    if (!record || !save(record)) return false;
    done.current = true;
    setPublishing(false);
    router.replace(`${blogHref(id)}?done=${published ? "updated" : "published"}`);
    return true;
  };

  const problemOf = (m: Missing) => (tried && missing.includes(m) ? MISSING_WORD[m] : null);
  const writer = SUPER_ADMIN;

  // ── Preview (b11) ──
  if (preview) {
    return (
      <BlogReader
        post={{ title: form.title, categoryId: form.categoryId, writer, day: null, doc: form.doc, cover: form.cover, picture: null, topics: form.topics, status: null }}
        header={
          <>
            <Breadcrumb trail={[{ label: BLOG_TITLE, href: BLOG_HREF }, { label: crumb, href: pathname }, { label: "Blog Preview" }]} />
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
  const categoryProblem = problemOf("category");
  const linkProblem = form.tagLink.trim() && !ideezaHref(form.tagLink) ? MISSING_WORD.link : null;

  return (
    <div className={BLOG_CARD}>
      <h1 className="sr-only">{crumb}</h1>
      <div className={BLOG_TOP_ROW}>
        <Breadcrumb trail={[{ label: BLOG_TITLE, href: BLOG_HREF }, { label: crumb }]} />
        <div className="flex flex-wrap items-center justify-end gap-4 max-md:w-full">
          {drafting && kept && !dirty && (
            <span role="status" className="text-md font-medium leading-md text-text-tertiary max-md:w-full">
              Drafted
            </span>
          )}
          <HeldButton held={held} hierarchy="outline-brand" onClick={openPreview}>
            Preview
          </HeldButton>
          <HeldButton held={held} hierarchy="primary" onClick={requestPublish}>
            {published ? "Update" : "Publish"}
          </HeldButton>
        </div>
      </div>

      <div className="flex flex-col gap-12 pt-12">
        <div className="flex flex-col gap-4">
          <FieldLabel htmlFor={categoryId} name="Blog Category" need="Required" />
          <SelectMenu<string>
            id={categoryId}
            ariaLabel="Blog Category (Required)"
            placeholder="Select Category"
            value={form.categoryId}
            options={CATEGORY_OPTIONS}
            error={categoryProblem ?? undefined}
            onChange={(categoryId) => set({ categoryId })}
          />
        </div>

        <div className="flex flex-col gap-4">
          <FieldLabel htmlFor={tagsId} name="Tag" need="Optional" />
          <TagInput id={tagsId} value={form.topics} noun="tag" hint="" onChange={(topics) => set({ topics })} />
        </div>

        <div className="flex flex-col gap-4">
          <FieldLabel htmlFor={linkId} name="Tag Link" need="Optional" />
          <TextInput
            id={linkId}
            type="text"
            inputMode="url"
            autoComplete="off"
            spellCheck={false}
            value={form.tagLink}
            onValueChange={(tagLink) => set({ tagLink })}
            onBlur={() => {
              const href = form.tagLink.trim() ? ideezaHref(form.tagLink) : null;
              if (href) set({ tagLink: linkWords(href) });
            }}
            placeholder={TAG_LINK_PLACEHOLDER}
            invalid={!!linkProblem}
            aria-describedby={linkProblem ? `${linkId}-problem` : undefined}
            className={TAP}
          />
          {linkProblem && <Problem id={`${linkId}-problem`} text={linkProblem} />}
        </div>

        <section
          aria-label="Writing"
          onMouseDown={(e) => {
            if (e.target !== e.currentTarget) return;
            e.preventDefault();
            apiRef.current?.focus("end");
          }}
          className="flex min-h-[480px] flex-col gap-12 rounded-xl border border-solid border-border-subtle px-8 py-10 md:px-24 md:py-24"
        >
          <div className="flex flex-col gap-4">
            <Textarea
              ref={titleRef}
              rows={1}
              aria-label="Title"
              aria-multiline="false"
              placeholder="Title"
              maxLength={TITLE_MAX}
              value={form.title}
              invalid={!!titleProblem}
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
              {touch ? "Use Add in the bar under the writing for images, headings, lists and more." : "Type / on an empty line to add images, headings, lists and more."}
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
                  onContentError={() => toast("Part of this blog can't be shown here.")}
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

      <PublishDialog
        open={publishing}
        id={id}
        words={words}
        form={form}
        medium={medium}
        onChange={set}
        onClose={() => setPublishing(false)}
        onPublish={publish}
      />
      <ConfirmDialog
        open={leave !== null}
        title="Leave without updating?"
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
        Readers keep seeing the blog as it was. What you changed here isn&apos;t kept until you press Update.
      </ConfirmDialog>
    </div>
  );
}

// ── Publish (b04–b09) ────────────────────────────────────────────────────────

/** The Figma's publish dialog: the Thumbnail on the left; the question, the topics, the access tick and
 *  the one action on the right (a bottom sheet on a phone, the action at its foot). The thumbnail is
 *  required: it is the blog's card picture (and Medium's). */
function PublishDialog({
  open,
  id,
  words,
  form,
  medium,
  onChange,
  onClose,
  onPublish,
}: {
  open: boolean;
  id: string;
  words: { button: string };
  form: BlogForm;
  medium: { at: number } | null;
  onChange: (p: Partial<BlogForm>) => void;
  onClose: () => void;
  onPublish: () => boolean;
}) {
  const narrow = useMedia(NARROW);
  const ids = React.useId();
  const headingRef = React.useRef<HTMLHeadingElement>(null);
  const [failed, setFailed] = React.useState(false);
  const [tried, setTried] = React.useState(false);
  const images = React.useMemo(() => imagesOf(form.doc), [form.doc]);
  const held = form.cover ? null : "Choose or upload a thumbnail first.";
  const title = "Do you want to publish your blog?";

  const action = (
    <div className="flex w-full flex-col gap-4">
      <Button
        type="button"
        hierarchy="primary"
        size="xl"
        className={cn("w-full", TAP, HELD)}
        aria-disabled={!!held || undefined}
        aria-describedby={held ? `${ids}-held` : undefined}
        onClick={() => {
          if (held) return setTried(true);
          setFailed(!onPublish());
        }}
      >
        {words.button}
      </Button>
      {held && (
        <p id={`${ids}-held`} role={tried ? "alert" : undefined} className={cn("m-0 text-sm leading-sm", tried ? "text-text-error" : "text-text-secondary")}>
          {held}
        </p>
      )}
    </div>
  );

  return (
    <ModalFrame
      open={open}
      onClose={onClose}
      title={title}
      labelledBy={`${ids}-q`}
      initialFocus={headingRef}
      size="lg"
      sheet
      bodyClassName="mt-0 pb-10"
      footer={narrow ? action : undefined}
    >
      <div className="grid gap-x-12 gap-y-8 md:grid-cols-2 md:gap-y-6">
        <h2 ref={headingRef} id={`${ids}-q`} tabIndex={-1} className="m-0 text-md font-semibold leading-md text-text-primary outline-none md:col-start-2 md:row-start-1">
          {title}
        </h2>
        <div className="min-w-0 md:col-start-1 md:row-span-2 md:row-start-1">
          <CoverPicker articleId={id} value={form.cover} onChange={(cover) => onChange({ cover })} images={images} idPrefix={ids} />
        </div>
        <div className="flex min-w-0 flex-col gap-8 md:col-start-2 md:row-start-2">
          <TopicsField
            id={`${ids}-topics`}
            label={`Add or change topics (up to ${TOPICS_MAX}) so readers know what your story is about`}
            value={form.topics}
            onChange={(topics) => onChange({ topics })}
          />
          <ReuseField
            checked={form.reuse || !!medium}
            onChange={(reuse) => onChange({ reuse })}
            sharedOn={medium ? { where: "Medium", at: medium.at } : null}
            onContactSupport={() => openSupport(`Blog ${id}: access for future use`)}
            idPrefix={ids}
          />
          {failed && <Banner tone="error">{BROWSER_FULL}</Banner>}
          <div className="mt-auto pt-4">{!narrow && action}</div>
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

function EditorSkeleton() {
  return (
    <div className={BLOG_CARD} aria-busy="true" aria-label="Loading the editor">
      <div className={BLOG_TOP_ROW}>
        <Skeleton shape="text" size="md" className="w-1/4" />
      </div>
      <div className="flex flex-col gap-12 pt-10">
        {[0, 1, 2].map((i) => (
          <div key={i} className="flex flex-col gap-4">
            <Skeleton shape="text" size="md" className="w-1/5" />
            <Skeleton shape="block" className="h-[40px] w-full rounded-lg" />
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

function NotFound() {
  return (
    <div className={BLOG_CARD}>
      <div className={BLOG_TOP_ROW}>
        <Breadcrumb trail={[{ label: BLOG_TITLE, href: BLOG_HREF }, { label: "Edit Blog" }]} />
      </div>
      <div className="flex justify-center py-24">
        <StateCard
          tone="empty"
          icon={<Icon icon={News01Icon} size={32} />}
          title="We can't edit this blog here"
          body="It may have been deleted, or it is a creator's blog: only its writer edits it."
          titleAs="h1"
          action={
            <Link href={BLOG_HREF} className={cn(buttonVariants({ hierarchy: "secondary", size: "md" }), "no-underline", TAP)}>
              Back to Blog
            </Link>
          }
        />
      </div>
    </div>
  );
}
