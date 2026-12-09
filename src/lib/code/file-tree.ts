// Files named with their paths ("src/main.cpp") as a code editor's explorer shows them (owner 2026-12-08: "with the
// file list and the folders"): folders first, then files, each in name order without regard to case, as VS Code sorts
// them; a folder's files under it.
//
// Pure (node:test).

export type TreeNode =
  | { kind: "folder"; name: string; path: string; children: TreeNode[] }
  | { kind: "file"; name: string; path: string };

/** A path's last part: "src/main.cpp" → "main.cpp". */
export const baseNameOf = (path: string) => path.slice(path.lastIndexOf("/") + 1);

/** The folders a path sits in: "src/drive/motor.cpp" → ["src", "src/drive"]. */
export function foldersOf(path: string): string[] {
  const parts = path.split("/").slice(0, -1);
  return parts.map((_, i) => parts.slice(0, i + 1).join("/"));
}

const byName = (a: TreeNode, b: TreeNode) =>
  a.kind !== b.kind ? (a.kind === "folder" ? -1 : 1) : a.name.localeCompare(b.name, undefined, { sensitivity: "base" });

export function fileTreeOf(paths: string[]): TreeNode[] {
  const root: TreeNode[] = [];
  const folders = new Map<string, TreeNode[]>([["", root]]);
  for (const path of paths) {
    let at = "";
    for (const folder of foldersOf(path)) {
      if (!folders.has(folder)) {
        const node: TreeNode = { kind: "folder", name: baseNameOf(folder), path: folder, children: [] };
        folders.get(at)!.push(node);
        folders.set(folder, node.children);
      }
      at = folder;
    }
    folders.get(at)!.push({ kind: "file", name: baseNameOf(path), path });
  }
  const sort = (list: TreeNode[]) => {
    list.sort(byName);
    for (const n of list) if (n.kind === "folder") sort(n.children);
  };
  sort(root);
  return root;
}

/** The rows an explorer shows, top to bottom, with each row's depth: a folder's files only while it is open. */
export function visibleRowsOf(tree: TreeNode[], open: ReadonlySet<string>, depth = 0): Array<{ node: TreeNode; depth: number }> {
  return tree.flatMap((node) => [
    { node, depth },
    ...(node.kind === "folder" && open.has(node.path) ? visibleRowsOf(node.children, open, depth + 1) : []),
  ]);
}
