"use client";

// What the Legal pages share: their addresses, and a version's PDF — kept in this browser's file store
// (the blog's, under "legal-<agreement>", Prototype only: a real upload goes to a server) and opened in a
// new tab. A sample version keeps no file: "Sample: no file kept".

import { Pdf01Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { linkVariants } from "@/components/ideeza";
import { putBlogFile, useBlogFileUrl } from "@/lib/blog/files";
import { sizeWords, type VersionFile } from "@/lib/admin/legal";
import { cn } from "@/lib/utils";
import { adminHref } from "../nav";

export const LEGAL_HREF = adminHref("legal");
export const agreementHref = (id: string) => `${LEGAL_HREF}/${encodeURIComponent(id)}`;

/** Keeps a chosen PDF in this browser; the kept file's record, or null when the browser refused it. */
export async function keepPdf(file: File, agreementId: string, versionKey: string): Promise<VersionFile | null> {
  const key = `legal-${agreementId}-${versionKey}-${Date.now()}.pdf`;
  const r = await putBlogFile({ key, articleId: `legal-${agreementId}`, blob: file, createdAt: Date.now() });
  return r.ok ? { key, name: file.name, size: file.size } : null;
}

/** A kept PDF as a link that opens it; while the browser reads it, its name alone. */
export function PdfLink({ file }: { file: VersionFile }) {
  const { url, missing } = useBlogFileUrl(file.key);
  const words = `${file.name} (${sizeWords(file.size)})`;
  if (missing) return <span className="text-md leading-md text-text-secondary">{`${words} · not in this browser any more`}</span>;
  if (!url) return <span className="text-md leading-md text-text-primary">{words}</span>;
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(
        linkVariants({ color: "brand", size: "md" }),
        "inline-flex min-w-0 items-center gap-2 [overflow-wrap:anywhere] [@media(pointer:coarse)]:min-h-[var(--touch-min)]",
      )}
    >
      <Icon icon={Pdf01Icon} size={16} />
      {words}
      <span className="sr-only">(opens in a new tab)</span>
    </a>
  );
}

export const SAMPLE_NO_FILE = "Sample: no file kept";
export type { VersionFile };
