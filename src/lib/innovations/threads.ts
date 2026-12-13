// One conversation per project and one per product (gap 6, owner 2026-12-13):
// the same comments on the project page, its Explore marketplace page and its
// Innovations post; the same comments on a product's page wherever it opens.
//
// - A project's thread is its post's id (`mine:<projectId>`, `sample:<feed>`),
//   so once the project is shared the post shows the very same comments, and a
//   comment written before sharing is never lost: the key never changes.
// - A product's thread is `product:<project thread>:<product id>`. It can't
//   meet a post id ("mine:" / "sample:" never start with "product:").
// - A project that nobody else can see (a Draft, or kept Private, and not
//   shared on Innovations) has no comments and no counts: there is no visitor.
//
// Pure. Relative imports only.

import { postIdOfProject, postIdOfSample } from "./slug";

export const PRODUCT_THREAD = "product:";

/** This browser's own project: its post id, which is its thread. */
export const projectThreadId = (projectId: string) => postIdOfProject(projectId);
/** A sample's project: its sample post's id. */
export const sampleThreadId = (feedId: string) => postIdOfSample(feedId);
/** One product of a project, from the project's thread. */
export const productThreadId = (projectThread: string, productId: string) => `${PRODUCT_THREAD}${projectThread}:${productId}`;

/** A thread of this browser's own project or one of its products: the maker's rules apply there. */
export function isOwnThread(threadId: string | null | undefined): boolean {
  if (!threadId) return false;
  return threadId.startsWith("mine:") || threadId.startsWith(`${PRODUCT_THREAD}mine:`);
}

/** Whether people other than the maker can see the project, so it can be commented on and counted. */
export function threadOpenFor(status: string, shared: boolean): boolean {
  return shared || (status !== "draft" && status !== "private");
}
