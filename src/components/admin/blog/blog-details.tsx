"use client";

// One blog (Figma Super Admin V2 › Blog › Blog Details, frames b12–b20), read as the blog reader draws it
// (blog-reader.tsx). The top row: the breadcrumb "Blog › Blog Details" and, while the blog waits for the
// IDEEZA team (Pending, Re-Submitted), the Figma's two buttons — Reject (secondary) and Approve (the page's
// one brand fill). The ⋮ after the read time holds the rest (Approved: View to Website · Feature · Post to
// Medium; Featured: … Unfeature …; Re-Submitted: Delete; Pending: none). Over the card, when changes were
// asked before, the Figma's Reject Reason panel: the latest reason folded, every reason with its day when
// opened. A creator's blog reads its own stored body: what was sent while it waits, what readers see once
// live.

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Alert02Icon, ArrowDown01Icon, News01Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Button, IconButton, IntentBadge, Page, Skeleton, StateCard, buttonVariants } from "@/components/ideeza";
import { Breadcrumb } from "@/components/projects/details/breadcrumb";
import { PostToastProvider, usePostToast } from "@/components/innovations/toast";
import { useBody } from "@/lib/blog/store";
import { blogById, dayOf, reasonLine, type AdminBlog } from "@/lib/admin/blog";
import { cn } from "@/lib/utils";
import { useArrivalToast } from "../news/news-parts";
import { ActionMenu, BLOG_HREF, BLOG_TITLE, TAP, useBlogActions } from "./blog-parts";
import { BLOG_CARD, BLOG_TOP_ROW, BlogReader, TOP_RULE } from "./blog-reader";
import { useAdminBlog, useNow, type AdminBlogApi } from "./use-admin-blog";

const TRAIL = <Breadcrumb trail={[{ label: BLOG_TITLE, href: BLOG_HREF }, { label: "Blog Details" }]} />;
const ARRIVAL = { published: "Blog published.", updated: "Blog updated.", saved: "Draft saved." };

export function BlogDetailsPage({ blogId }: { blogId: string }) {
  return (
    <PostToastProvider>
      <Page>
        <React.Suspense fallback={<Loading />}>
          <Details blogId={blogId} />
        </React.Suspense>
      </Page>
    </PostToastProvider>
  );
}

function Details({ blogId }: { blogId: string }) {
  const api = useAdminBlog();
  useArrivalToast(ARRIVAL);
  if (!api.rows) return <Loading />;
  const b = blogById(api.rows, blogId);
  if (!b) return <NotFound />;
  return b.origin === "creator" ? <CreatorBody b={b} api={api} /> : <View b={b} api={api} doc={b.doc} />;
}

/** A creator's blog: its stored body (sent, or live). */
function CreatorBody({ b, api }: { b: AdminBlog; api: AdminBlogApi }) {
  const body = useBody(b.id, b.body ?? "doc");
  if (!body.hydrated) return <Loading />;
  return <View b={b} api={api} doc={body.body.doc} />;
}

function View({ b, api, doc }: { b: AdminBlog; api: AdminBlogApi; doc: AdminBlog["doc"] }) {
  const router = useRouter();
  const toast = usePostToast();
  const now = useNow();
  const { run, node } = useBlogActions(api, {
    afterDelete: (x) => router.replace(`${BLOG_HREF}?done=deleted&id=${encodeURIComponent(x.id)}`),
  });
  const waits = b.status === "pending" || b.status === "resubmitted";

  const approve = () => {
    const undo = api.decide(b, "approve", []);
    if (!undo) return toast("This browser couldn't save that. Free some space and try again.");
    toast(`“${b.title}” approved. It's live on the IDEEZA Blog.`, undo);
  };

  const actions = waits ? (
    <>
      <Button type="button" hierarchy="secondary" size="md" className={TAP} onClick={() => run(b, "reject")}>
        Reject
      </Button>
      <Button type="button" hierarchy="primary" size="md" className={TAP} onClick={approve}>
        Approve
      </Button>
    </>
  ) : null;

  return (
    <>
      <BlogReader
        post={{
          title: b.title,
          categoryId: b.categoryId,
          writer: b.writer,
          day: b.status === "draft" ? null : dayOf(b.approvedAt ?? b.at),
          doc: doc ?? { type: "doc", content: [] },
          cover: b.cover,
          picture: b.picture,
          topics: b.topics,
          status: b.status,
        }}
        header={
          <>
            {TRAIL}
            {actions && <div className="flex flex-wrap items-center gap-4">{actions}</div>}
          </>
        }
        menu={now !== null ? <ActionMenu b={b} api={api} now={now} page onAction={(a) => run(b, a)} /> : null}
        before={b.rounds.length > 0 && (b.status === "resubmitted" || b.status === "rejected") ? <RejectReasons b={b} /> : null}
      />
      {node}
    </>
  );
}

/** The Figma's Reject Reason panel (b15 folded, b16 open): the latest reason, then every one. */
function RejectReasons({ b }: { b: AdminBlog }) {
  const [open, setOpen] = React.useState(false);
  const listId = React.useId();
  const lines = [...b.rounds].reverse().flatMap((r) => r.reasons.map((x, i) => ({ key: `${r.at}-${i}`, text: reasonLine(x), day: dayOf(r.at) })));
  if (!lines.length) return null;
  const shown = open ? lines : lines.slice(0, 1);
  return (
    <section aria-labelledby={`${listId}-h`} className={cn(BLOG_CARD, "flex-row items-start gap-8")}>
      <span className="shrink-0">
        <IntentBadge tone="danger" icon={Alert02Icon} />
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-4">
        <h2 id={`${listId}-h`} className="m-0 text-lg font-semibold leading-lg text-text-primary">
          Reject Reason
        </h2>
        <ul id={listId} className="m-0 flex list-none flex-col p-0 [&>li+li]:border-0 [&>li+li]:border-t [&>li+li]:border-solid [&>li+li]:border-border-subtle">
          {shown.map((l) => (
            <li key={l.key} className="flex flex-wrap items-baseline justify-between gap-x-8 gap-y-1 py-3">
              <span className="min-w-0 text-md leading-md text-text-secondary">{l.text}</span>
              <span className="shrink-0 text-sm leading-sm text-text-secondary">{l.day}</span>
            </li>
          ))}
        </ul>
      </div>
      {lines.length > 1 && (
        <IconButton
          type="button"
          hierarchy="ghost"
          size="lg"
          aria-expanded={open}
          aria-controls={listId}
          aria-label={open ? "Show the latest reason only" : `Show all ${lines.length} reasons`}
          onClick={() => setOpen((o) => !o)}
          icon={<Icon icon={ArrowDown01Icon} size={20} className={cn("transition-transform duration-fast motion-reduce:transition-none", open && "rotate-180")} />}
          className="max-md:size-[var(--touch-min)]"
        />
      )}
    </section>
  );
}

function NotFound() {
  return (
    <div className={BLOG_CARD}>
      <div className={cn(BLOG_TOP_ROW, TOP_RULE)}>{TRAIL}</div>
      <div className="flex justify-center py-24">
        <StateCard
          tone="empty"
          icon={<Icon icon={News01Icon} size={32} />}
          title="We can't find this blog"
          body="It may have been deleted, or the link is incomplete."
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

function Loading() {
  return (
    <div className={BLOG_CARD} aria-busy="true" aria-label="Loading the blog">
      <div className={cn(BLOG_TOP_ROW, TOP_RULE)}>
        <Skeleton shape="text" size="md" className="w-1/4" />
      </div>
      <div className="flex flex-col gap-8 pt-12">
        <Skeleton shape="text" size="lg" className="w-2/3" />
        <Skeleton shape="text" size="lg" className="w-full" />
        <Skeleton shape="text" size="lg" className="w-11/12" />
        <Skeleton shape="text" size="lg" className="w-4/5" />
      </div>
    </div>
  );
}
