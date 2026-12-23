"use client";

// One update (Figma Super Admin V2 › News & Update › Blog Details), read as investors read it
// (news-reader.tsx), in the blog reader's card. The top row: the breadcrumb "News & Update › Update
// details", the status, and the page's buttons. A post an Admin wrote that waits for the Super Admin
// says so under its title and has the Figma's two buttons as actions — Reject (secondary) and Approve
// (the page's one brand fill); Reject asks why (required, a DS Textarea) and the post shows the reason
// from then on. Every other post has Edit and a ⋮ with Delete (the list's row menu). Approve, Reject
// and Delete each offer Undo; Delete goes back to the list, which says it with Undo.

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Cancel01Icon, CheckmarkCircle02Icon, MoreVerticalIcon, News01Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Banner, Button, Menu, ModalFrame, Page, Skeleton, StateCard, Textarea, buttonVariants, type MenuItem } from "@/components/ideeza";
import { Breadcrumb } from "@/components/projects/details/breadcrumb";
import { PostToastProvider, usePostToast } from "@/components/innovations/toast";
import { REASON_MAX, dateLineOf, dayWords, decisionOf, postOf, postsOf, reasonProblem, type NewsPost } from "@/lib/admin/investor-news";
import { cn } from "@/lib/utils";
import { DeleteDialog, HELD, NEWS_HREF, NEWS_TITLE, StatusBadge, TAP, editNewsHref, useArrivalToast } from "./news-parts";
import { NEWS_CARD, NEWS_TOP_ROW, NewsReader } from "./news-reader";
import { useAdminNews } from "./use-admin-news";

const TRAIL = <Breadcrumb trail={[{ label: NEWS_TITLE, href: NEWS_HREF }, { label: "Update details" }]} />;

export function NewsPostPage({ postId }: { postId: string }) {
  return (
    <PostToastProvider>
      <Page>
        <React.Suspense fallback={<Loading />}>
          <PostView postId={postId} />
        </React.Suspense>
      </Page>
    </PostToastProvider>
  );
}

const ARRIVAL = { published: "Update published.", saved: "Changes saved.", changed: "Changes published." };

function PostView({ postId }: { postId: string }) {
  const api = useAdminNews();
  const { store } = api;
  const router = useRouter();
  const toast = usePostToast();
  const [asking, setAsking] = React.useState<"delete" | "reject" | null>(null);
  useArrivalToast(ARRIVAL);
  const { decide: keep } = api;
  /** The Super Admin's word, kept now; null when it couldn't be (a missing reason, a full browser). */
  const decide = React.useCallback(
    (id: string, kind: "approve" | "reject", reason = "") => {
      const d = decisionOf(id, kind, Date.now(), reason);
      return d && keep(d) ? d : null;
    },
    [keep],
  );

  const posts = React.useMemo(() => (store ? postsOf(store) : []), [store]);
  if (!store) return <Loading />;
  const post = postOf(posts, postId);
  if (!post) {
    return (
      <div className={NEWS_CARD}>
        <div className={NEWS_TOP_ROW}>{TRAIL}</div>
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

  const approve = () => {
    const d = decide(post.id, "approve");
    if (!d) return toast("This browser couldn't save that. Free some space and try again.");
    toast("Update approved and published.", () => api.undecide(d.id, d.at));
  };

  const reject = (reason: string): boolean => {
    const d = decide(post.id, "reject", reason);
    if (!d) return false;
    setAsking(null);
    toast("Update rejected.", () => api.undecide(d.id, d.at));
    return true;
  };

  const remove = () => {
    setAsking(null);
    if (!api.remove(post.id)) return toast("This browser couldn't save that. Free some space and try again.");
    router.replace(`${NEWS_HREF}?done=deleted&id=${encodeURIComponent(post.id)}`);
  };

  const actions =
    post.status === "waiting" ? (
      <>
        <Button type="button" hierarchy="secondary" size="md" className={TAP} iconLeading={<Icon icon={Cancel01Icon} size={16} />} onClick={() => setAsking("reject")}>
          Reject
        </Button>
        <Button type="button" hierarchy="primary" size="md" className={TAP} iconLeading={<Icon icon={CheckmarkCircle02Icon} size={16} />} onClick={approve}>
          Approve
        </Button>
      </>
    ) : (
      <>
        <Link href={editNewsHref(post.id)} className={cn(buttonVariants({ hierarchy: "secondary", size: "md" }), "no-underline", TAP)}>
          Edit
        </Link>
        <PostMenu post={post} onDelete={() => setAsking("delete")} />
      </>
    );

  return (
    <>
      <NewsReader
        post={{ ...post, dateLine: dateLineOf(post) }}
        header={
          <>
            {TRAIL}
            <div className="flex flex-wrap items-center gap-4">
              <StatusBadge status={post.status} />
              {actions}
            </div>
          </>
        }
        notice={<Notice post={post} />}
      />
      <DeleteDialog post={asking === "delete" ? post : null} onCancel={() => setAsking(null)} onConfirm={remove} />
      {asking === "reject" && <RejectDialog title={post.title} onCancel={() => setAsking(null)} onReject={reject} />}
    </>
  );
}

function Notice({ post }: { post: NewsPost }) {
  if (post.status === "waiting")
    return (
      <Banner tone="attention" title="Waiting for your approval">
        {`An Admin wrote this update on ${dayWords(post.postedAt)}. Investors can read it once you approve it.`}
      </Banner>
    );
  if (post.status === "rejected")
    return (
      <Banner tone="error" title={post.decidedAt ? `You rejected this update on ${dayWords(post.decidedAt)}` : "You rejected this update"}>
        {`${post.reason ?? "No reason was given."} Investors can't read it.`}
      </Banner>
    );
  return null;
}

function PostMenu({ post, onDelete }: { post: NewsPost; onDelete: () => void }) {
  const items: MenuItem[] = [{ id: "delete", label: "Delete", danger: true, onSelect: onDelete }];
  return (
    <Menu
      label={`Manage “${post.title}”`}
      items={items}
      align="end"
      trigger={(props) => (
        <button
          {...props}
          type="button"
          aria-label={`More for “${post.title}”`}
          className="inline-flex size-[40px] shrink-0 cursor-pointer items-center justify-center rounded-lg text-text-secondary outline-none hover:bg-bg-subtle hover:text-text-primary focus-visible:ring-2 focus-visible:ring-border-focus max-md:size-[var(--touch-min)] [@media(pointer:coarse)]:size-[var(--touch-min)]"
        >
          <Icon icon={MoreVerticalIcon} size={20} />
        </button>
      )}
    />
  );
}

/** Reject asks why: the Admin reads it on the post. */
function RejectDialog({ title, onCancel, onReject }: { title: string; onCancel: () => void; onReject: (reason: string) => boolean }) {
  const [reason, setReason] = React.useState("");
  const [tried, setTried] = React.useState(false);
  const [failed, setFailed] = React.useState(false);
  const fieldRef = React.useRef<HTMLTextAreaElement>(null);
  const id = React.useId();
  const problem = reasonProblem(reason);
  const shown = tried ? problem : null;
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setTried(true);
    if (problem) return fieldRef.current?.focus();
    setFailed(!onReject(reason));
  };
  return (
    <ModalFrame
      open
      onClose={onCancel}
      title="Reject this update?"
      description={`Say why. The Admin who wrote “${title}” reads it on the update.`}
      size="sm"
      sheet
      initialFocus={fieldRef}
    >
      <form onSubmit={submit} className="flex flex-col gap-10" noValidate>
        <div className="flex flex-col gap-2">
          <label htmlFor={`${id}-reason`} className="text-md font-medium leading-md text-text-primary">
            Why are you rejecting it?
          </label>
          <Textarea
            ref={fieldRef}
            id={`${id}-reason`}
            value={reason}
            onValueChange={setReason}
            rows={4}
            maxLength={REASON_MAX}
            invalid={!!shown}
            aria-required="true"
            aria-describedby={`${id}-help`}
          />
          {shown ? (
            <span id={`${id}-help`} role="alert" className="text-sm leading-sm text-[color:var(--color-input-error-text)]">
              {shown}
            </span>
          ) : (
            <span id={`${id}-help`} className="text-sm leading-sm text-[color:var(--color-input-helper)]">
              {`${reason.trim().length} of ${REASON_MAX} characters.`}
            </span>
          )}
        </div>
        {failed && <Banner tone="error">This browser couldn&apos;t save that. Free some space and try again.</Banner>}
        <div className="ml-auto flex flex-wrap items-center justify-end gap-6">
          <Button type="button" hierarchy="secondary" size="md" className={TAP} onClick={onCancel}>
            Cancel
          </Button>
          <Button type="submit" hierarchy="danger" size="md" className={cn(TAP, HELD)} aria-disabled={!!problem || undefined}>
            Reject update
          </Button>
        </div>
      </form>
    </ModalFrame>
  );
}

function Loading() {
  return (
    <div className={NEWS_CARD} aria-busy="true" aria-label="Loading the update">
      <div className={NEWS_TOP_ROW}>
        <Skeleton shape="text" size="md" className="w-[220px]" />
      </div>
      <div className="flex flex-col gap-8 pt-12">
        <Skeleton shape="text" size="lg" className="h-[28px] w-[70%]" />
        <Skeleton shape="text" size="lg" className="w-full" />
        <Skeleton shape="text" size="lg" className="w-[90%]" />
        <Skeleton shape="text" size="lg" className="w-[80%]" />
      </div>
    </div>
  );
}
