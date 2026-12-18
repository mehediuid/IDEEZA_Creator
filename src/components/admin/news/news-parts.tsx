"use client";

// What the News & Update pages share: their addresses, the status badge, the delete question, and the
// toast a page shows when it is reached after something was done elsewhere (a post published, a post
// deleted from its own page), so the words and Undo survive the move between pages.

import * as React from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Delete02Icon } from "@hugeicons/core-free-icons";
import { Badge, ConfirmDialog, type BadgeTone } from "@/components/ideeza";
import { usePostToast } from "@/components/innovations/toast";
import { STATUS_WORD, type NewsPost, type NewsStatus } from "@/lib/admin/investor-news";
import { adminHref } from "../nav";
import type { AdminNewsApi } from "./use-admin-news";

export const TAP = "max-md:min-h-[var(--touch-min)] [@media(pointer:coarse)]:min-h-[var(--touch-min)]";
/** A held button looks held but stays focusable, so its reason is read (the Documents dialog's). */
export const HELD = "aria-disabled:cursor-not-allowed aria-disabled:opacity-[var(--opacity-disabled)]";

export const NEWS_TITLE = "News & Update";
export const NEWS_HREF = adminHref("investor/news");
export const NEW_NEWS_HREF = `${NEWS_HREF}/new`;
export const newsHref = (id: string) => `${NEWS_HREF}/${encodeURIComponent(id)}`;
export const editNewsHref = (id: string) => `${newsHref(id)}/edit`;

const TONE: Record<NewsStatus, BadgeTone> = { published: "success", waiting: "warning", rejected: "error" };

export function StatusBadge({ status }: { status: NewsStatus }) {
  return <Badge tone={TONE[status]}>{STATUS_WORD[status]}</Badge>;
}

/** Delete asks first (the Figma's "Delete Blog?"), then the caller offers Undo. */
export function DeleteDialog({ post, onCancel, onConfirm }: { post: NewsPost | null; onCancel: () => void; onConfirm: () => void }) {
  return (
    <ConfirmDialog
      open={!!post}
      title="Delete this update?"
      confirmLabel="Yes, delete"
      icon={Delete02Icon}
      onCancel={onCancel}
      onConfirm={onConfirm}
    >
      {post ? `“${post.title}” leaves the list, and investors can no longer read it. You can undo this right after.` : ""}
    </ConfirmDialog>
  );
}

/** Deletes a post and says so with Undo. */
export function useDeleteNews(api: Pick<AdminNewsApi, "remove" | "restore">) {
  const toast = usePostToast();
  return React.useCallback(
    (post: NewsPost) => {
      if (!api.remove(post.id)) {
        toast("This browser couldn't save that. Free some space and try again.");
        return false;
      }
      toast("Update deleted.", () => api.restore(post.id));
      return true;
    },
    [api, toast],
  );
}

/** Words a page says once on arrival (`?done=published` and friends), then the address is cleaned.
 *  `undo` gets what was done and the post it was done to (`?id=`), and gives the toast its Undo. */
export function useArrivalToast(words: Record<string, string>, undo?: (done: string, id: string | null) => (() => void) | undefined) {
  const search = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const toast = usePostToast();
  const done = search.get("done");
  const said = React.useRef<string | null>(null);
  React.useEffect(() => {
    if (!done || said.current === done) return;
    said.current = done;
    const text = words[done];
    if (text) {
      const u = undo?.(done, search.get("id"));
      if (u) toast(text, u);
      else toast(text);
    }
    const sp = new URLSearchParams(search.toString());
    sp.delete("done");
    sp.delete("id");
    const qs = sp.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }, [done, words, undo, toast, router, pathname, search]);
}
