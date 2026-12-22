"use client";

// Writing an update (Figma Super Admin V2 › News & Update › Create New Blog, filled and empty), in the
// creator blog's own writing parts: one white card on the page, its top row the breadcrumb ("News &
// Update › New update", or "› Edit update") with Preview (secondary) and Publish (the page's one brand
// fill) at the right, held — still focusable, the reason under them — while the category, the title or
// the body is missing. Under it Category (required, the investor news categories) and Tag link
// (optional, an ideeza.com address), then the writing card as the blog editor draws it: the title, and
// the blog's own body editor ("Start your story here…", "+" for pictures, video, columns, alignment,
// lists and code). The body editor's "IDEEZA project" tool lists the creator projects of this browser;
// it has no switch to leave it out, so it stays.
//
// Preview is a reading view of what is written, inside this page (?preview=1, so Back closes it, as
// "Close preview" does): nothing is lost. Publish asks "Publish this update?" with the Thumbnail (the
// blog's picker, from the update's own pictures or an upload) and Topics (up to 5), then "Publish now"
// keeps it and opens the post. The Super Admin's update is published at once; an edit keeps its day
// and adds "Updated". Pictures are stored under the post's id (news-1015 …) in the blog's file store.
// Leaving with changes asks first (any link on the page; the tab's own close asks through the browser).

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Alert02Icon, Cancel01Icon, News01Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Banner, Button, ConfirmDialog, ModalFrame, Page, SelectMenu, Skeleton, StateCard, TextInput, buttonVariants } from "@/components/ideeza";
import { Breadcrumb } from "@/components/projects/details/breadcrumb";
import { PostToastProvider, usePostToast } from "@/components/innovations/toast";
import type { BodyApi, BodyEditorProps } from "@/components/blog/editor/body-editor";
import { CoverPicker } from "@/components/blog/send/cover-picker";
import { TopicsField } from "@/components/blog/send/topics-field";
import { NARROW, useMedia } from "@/components/blog/send/use-media";
import { imagesOf } from "@/lib/blog/doc";
import { TAG_LINK_PLACEHOLDER } from "@/lib/blog/tag-link";
import {
  CATEGORIES,
  CATEGORY_WORD,
  EMPTY_FORM,
  MISSING_WORD,
  TITLE_MAX,
  TOPICS_MAX,
  dateLineOf,
  formOf,
  heldReason,
  linkWords,
  missingOf,
  nextIdOf,
  postOf,
  postsOf,
  publishWords,
  recordOf,
  sameForm,
  type Missing,
  type NewsCategory,
  type NewsForm,
  type NewsPost,
  type NewsRecord,
} from "@/lib/admin/investor-news";
import { ideezaHref } from "@/lib/blog/tag-link";
import { cn } from "@/lib/utils";
import { HELD, NEWS_HREF, NEWS_TITLE, TAP, newsHref } from "./news-parts";
import { NEWS_CARD, NEWS_TOP_ROW, NewsReader } from "./news-reader";
import { useAdminNews } from "./use-admin-news";

// ── The writing area's code (the blog editor's, loaded as editor-shell.tsx loads it) ──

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

/** The writing area once its code is here. */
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

// ── The page ─────────────────────────────────────────────────────────────────

export function NewsEditorPage({ postId }: { postId: string | null }) {
  return (
    <PostToastProvider>
      <Page>
        <React.Suspense fallback={<EditorSkeleton />}>
          <Editor postId={postId} />
        </React.Suspense>
      </Page>
    </PostToastProvider>
  );
}

function Editor({ postId }: { postId: string | null }) {
  const api = useAdminNews();
  const { store } = api;
  if (!store) return <EditorSkeleton />;
  const post = postId ? postOf(postsOf(store), postId) : null;
  if (postId && !post) return <NotFound />;
  return <Workspace key={postId ?? "new"} post={post} newId={nextIdOf(store)} save={api.save} />;
}

function FieldLabel({ htmlFor, name, need }: { htmlFor: string; name: string; need: "Required" | "Optional" }) {
  return (
    <label htmlFor={htmlFor} className="w-fit text-md font-medium leading-md text-text-primary">
      {name} <span className="text-sm font-regular leading-md text-text-secondary">({need})</span>
    </label>
  );
}

/** What is wrong with a field, said beside it (the blog editor's one error pattern). */
function Problem({ id, text }: { id: string; text: string }) {
  return (
    <p id={id} role="alert" className="m-0 flex items-start gap-3 text-md font-semibold leading-md text-text-error">
      <span aria-hidden className="mt-1 shrink-0">
        <Icon icon={Alert02Icon} size={16} />
      </span>
      {text}
    </p>
  );
}

const CATEGORY_OPTIONS = CATEGORIES.map((c) => ({ value: c, label: CATEGORY_WORD[c] }));

function Workspace({ post, newId, save }: { post: NewsPost | null; newId: string; save: (r: NewsRecord) => boolean }) {
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams();
  const toast = usePostToast();
  const touch = useMedia(TOUCH);
  const ids = React.useId();
  const [id] = React.useState(() => post?.id ?? newId);
  const [start] = React.useState<NewsForm>(() => (post ? formOf(post) : EMPTY_FORM));
  const [form, setForm] = React.useState<NewsForm>(start);
  const [tried, setTried] = React.useState(false);
  const [adding, setAdding] = React.useState({ done: 0, total: 0 });
  const [publishing, setPublishing] = React.useState(false);
  const [leave, setLeave] = React.useState<string | null>(null);
  const [Body, setBody] = React.useState(() => React.lazy(loadBody));
  const apiRef = React.useRef<BodyApi | null>(null);
  const titleRef = React.useRef<HTMLTextAreaElement>(null);
  const categoryId = `${ids}-category`;
  const linkId = `${ids}-link`;
  const reasonId = `${ids}-held`;
  const done = React.useRef(false);

  const preview = search.get("preview") === "1";
  const [seenWithout, setSeenWithout] = React.useState(!preview);
  if (!preview && !seenWithout) setSeenWithout(true);

  const set = React.useCallback((patch: Partial<NewsForm>) => setForm((f) => ({ ...f, ...patch })), []);
  const dirty = !sameForm(form, start);
  const missing = missingOf(form);
  const held = heldReason(form);
  const crumb = post ? "Edit update" : "New update";
  const words = publishWords(post);

  // The title grows with its words.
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

  /** A held button's press: every missing field says why, and the first takes the keyboard. */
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
    const record = recordOf(form, id, Date.now(), post);
    if (!record || !save(record)) return false;
    done.current = true;
    setPublishing(false);
    const arrival = !post ? "published" : post.status === "published" ? "changed" : "saved";
    router.replace(`${newsHref(id)}?done=${arrival}`);
    return true;
  };

  const problemOf = (m: Missing) => (tried && missing.includes(m) ? MISSING_WORD[m] : null);

  // ── Preview ──
  if (preview) {
    const tagLink = form.tagLink.trim() ? ideezaHref(form.tagLink) : null;
    return (
      <NewsReader
        post={{
          title: form.title,
          category: form.category,
          writer: post?.writer ?? "super",
          dateLine: post ? dateLineOf(post) : "Not published yet",
          doc: form.doc,
          cover: form.cover,
          topics: form.topics,
          tagLink,
        }}
        header={
          <>
            <Breadcrumb trail={[{ label: NEWS_TITLE, href: NEWS_HREF }, { label: crumb, href: pathname }, { label: "Preview" }]} />
            <Button type="button" hierarchy="ghost" size="md" className={TAP} iconTrailing={<Icon icon={Cancel01Icon} size={16} />} onClick={closePreview}>
              Close preview
            </Button>
          </>
        }
      />
    );
  }

  // ── Writing ──
  const titleProblem = problemOf("title");
  const bodyProblem = problemOf("body");
  const categoryProblem = problemOf("category");
  const linkProblem = form.tagLink.trim() && !ideezaHref(form.tagLink) ? MISSING_WORD.link : null;

  return (
    <div className={NEWS_CARD}>
      <h1 className="sr-only">{crumb}</h1>
      <div className={NEWS_TOP_ROW}>
        <Breadcrumb trail={[{ label: NEWS_TITLE, href: NEWS_HREF }, { label: crumb }]} />
        <div className="flex flex-col items-end gap-3 max-md:w-full max-md:items-stretch">
          <div className="flex flex-wrap items-center justify-end gap-4">
            <Button
              type="button"
              hierarchy="secondary"
              size="md"
              className={cn(TAP, HELD, "max-md:flex-1")}
              aria-disabled={!!held || undefined}
              aria-describedby={held ? reasonId : undefined}
              onClick={openPreview}
            >
              Preview
            </Button>
            <Button
              type="button"
              hierarchy="primary"
              size="md"
              className={cn(TAP, HELD, "max-md:flex-1")}
              aria-disabled={!!held || undefined}
              aria-describedby={held ? reasonId : undefined}
              onClick={requestPublish}
            >
              {post && post.status !== "published" ? words.button : "Publish"}
            </Button>
          </div>
          {held && (
            <span id={reasonId} className="text-right text-sm leading-sm text-text-secondary max-md:text-left">
              {held}
            </span>
          )}
        </div>
      </div>

      <div className="flex flex-col gap-12 pt-10">
        {post && post.status !== "published" && (
          <Banner tone={post.status === "waiting" ? "attention" : "error"} title={post.status === "waiting" ? "An Admin wrote this update" : "You rejected this update"}>
            {words.line}
          </Banner>
        )}

        <div className="flex flex-col gap-4">
          <FieldLabel htmlFor={categoryId} name="Category" need="Required" />
          <SelectMenu<NewsCategory>
            id={categoryId}
            ariaLabel="Category (Required)"
            placeholder="Choose a category"
            value={form.category}
            options={CATEGORY_OPTIONS}
            error={categoryProblem ?? undefined}
            className={cn(categoryProblem && "[&>span:last-child]:sr-only")}
            onChange={(category) => set({ category })}
          />
          {categoryProblem && <Problem id={`${categoryId}-problem`} text={categoryProblem} />}
        </div>

        <div className="flex flex-col gap-4">
          <FieldLabel htmlFor={linkId} name="Tag link" need="Optional" />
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
            aria-describedby={linkProblem ? `${linkId}-problem` : `${linkId}-hint`}
            className={TAP}
          />
          {linkProblem ? (
            <Problem id={`${linkId}-problem`} text={linkProblem} />
          ) : (
            <p id={`${linkId}-hint`} className="m-0 text-sm leading-sm text-text-secondary">
              A page on ideeza.com the update points to. Investors get a link to it.
            </p>
          )}
        </div>

        <section
          aria-label="Writing"
          // A click on the card's empty space below the words continues the update.
          onMouseDown={(e) => {
            if (e.target !== e.currentTarget) return;
            e.preventDefault();
            apiRef.current?.focus("end");
          }}
          className="flex min-h-[480px] flex-col gap-12 rounded-xl border border-solid border-border-subtle px-8 py-10 md:px-24 md:py-24"
        >
          <div className="flex flex-col gap-4">
            <textarea
              ref={titleRef}
              rows={1}
              aria-label="Title"
              aria-multiline="false"
              placeholder="Title"
              maxLength={TITLE_MAX}
              value={form.title}
              aria-invalid={!!titleProblem || undefined}
              aria-describedby={titleProblem ? `${ids}-title-problem` : undefined}
              onChange={(e) => set({ title: e.target.value.replace(/\s*\n+\s*/g, " ") })}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  apiRef.current?.focus("start");
                }
              }}
              className="w-full resize-none overflow-hidden bg-transparent p-0 text-4xl font-semibold leading-4xl text-text-primary outline-none placeholder:text-text-tertiary max-md:leading-3xl"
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
                  onContentError={() => toast("Part of this update can't be shown here.")}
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

      <PublishDialog open={publishing} id={id} post={post} form={form} onChange={set} onClose={() => setPublishing(false)} onPublish={publish} />
      <ConfirmDialog
        open={leave !== null}
        title="Leave without publishing?"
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
        What you changed here isn&apos;t kept until you publish it.
      </ConfirmDialog>
    </div>
  );
}

// ── Publish ──────────────────────────────────────────────────────────────────

/** The Figma's publish dialog: the Thumbnail on the left; the question, Topics and the one action on
 *  the right (a bottom sheet on a phone, the action at its foot). The Figma's reuse-consent box is left
 *  out: it is a creator's consent for IDEEZA to reuse their blog, and IDEEZA's own update needs none. */
function PublishDialog({
  open,
  id,
  post,
  form,
  onChange,
  onClose,
  onPublish,
}: {
  open: boolean;
  id: string;
  post: NewsPost | null;
  form: NewsForm;
  onChange: (p: Partial<NewsForm>) => void;
  onClose: () => void;
  onPublish: () => boolean;
}) {
  const narrow = useMedia(NARROW);
  const ids = React.useId();
  const headingRef = React.useRef<HTMLHeadingElement>(null);
  const [failed, setFailed] = React.useState(false);
  const words = publishWords(post);
  const images = React.useMemo(() => imagesOf(form.doc), [form.doc]);

  const action = (
    <div className="flex w-full flex-col gap-4">
      <Button
        type="button"
        hierarchy="primary"
        size="xl"
        className={cn("w-full", TAP)}
        aria-describedby={`${ids}-line`}
        onClick={() => setFailed(!onPublish())}
      >
        {words.button}
      </Button>
      <p id={`${ids}-line`} className="m-0 text-sm leading-sm text-text-secondary">
        {words.line}
      </p>
    </div>
  );

  return (
    <ModalFrame
      open={open}
      onClose={onClose}
      title={words.title}
      labelledBy={`${ids}-q`}
      initialFocus={headingRef}
      size="lg"
      sheet
      bodyClassName="mt-0 pb-10"
      footer={narrow ? action : undefined}
    >
      <div className="grid gap-x-12 gap-y-8 md:grid-cols-2 md:gap-y-6">
        <h2 ref={headingRef} id={`${ids}-q`} tabIndex={-1} className="m-0 text-md font-semibold leading-md text-text-primary outline-none md:col-start-2 md:row-start-1">
          {words.title}
        </h2>
        <div className="min-w-0 md:col-start-1 md:row-span-2 md:row-start-1">
          <CoverPicker articleId={id} value={form.cover} onChange={(cover) => onChange({ cover })} images={images} idPrefix={ids} />
        </div>
        <div className="flex min-w-0 flex-col gap-8 md:col-start-2 md:row-start-2">
          <TopicsField
            id={`${ids}-topics`}
            label={`Add or change topics (up to ${TOPICS_MAX}) so investors know what the update is about`}
            value={form.topics}
            onChange={(topics) => onChange({ topics })}
          />
          {failed && <Banner tone="error">This browser couldn&apos;t save the update. Free some space and try again.</Banner>}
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
    <div className={NEWS_CARD} aria-busy="true" aria-label="Loading the editor">
      <div className={NEWS_TOP_ROW}>
        <Skeleton shape="text" size="md" className="w-[220px]" />
      </div>
      <div className="flex flex-col gap-12 pt-10">
        {[0, 1].map((i) => (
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
    <div className={NEWS_CARD}>
      <div className={NEWS_TOP_ROW}>
        <Breadcrumb trail={[{ label: NEWS_TITLE, href: NEWS_HREF }, { label: "Edit update" }]} />
      </div>
      <div className="flex justify-center py-24">
        <StateCard
          tone="empty"
          icon={<Icon icon={News01Icon} size={32} />}
          title="We can't find this update"
          body="It may have been deleted, or the link is incomplete."
          titleAs="h1"
          action={
            <Link href={NEWS_HREF} className={cn(buttonVariants({ hierarchy: "secondary", size: "md" }), "no-underline", TAP)}>
              Back to News & Update
            </Link>
          }
        />
      </div>
    </div>
  );
}
