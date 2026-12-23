import type { Metadata } from "next";
import { VersionsPage } from "@/components/admin/legal/versions-page";

export const metadata: Metadata = { title: "Version List · IDEEZA Super Admin" };

/** Legal › an agreement's Version List (Figma Super Admin V2 › Legal › Terms & condition). */
export default async function AdminLegalAgreement({ params }: { params: Promise<{ agreementId: string }> }) {
  const { agreementId } = await params;
  return <VersionsPage agreementId={decodeURIComponent(agreementId)} />;
}
