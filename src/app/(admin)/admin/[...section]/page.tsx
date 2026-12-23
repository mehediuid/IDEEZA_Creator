import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ComesNext } from "@/components/admin/comes-next";
import { adminItemOf } from "@/components/admin/nav";

type Props = { params: Promise<{ section: string[] }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const found = adminItemOf((await params).section.join("/"));
  return { title: found ? `${found.item.label} · IDEEZA Super Admin` : "IDEEZA Super Admin" };
}

/** A menu row whose page isn't built yet: the admin panel comes one page at a time. */
export default async function AdminSection({ params }: Props) {
  const found = adminItemOf((await params).section.join("/"));
  if (!found) notFound();
  return <ComesNext label={found.item.label} group={found.parent?.label} />;
}
