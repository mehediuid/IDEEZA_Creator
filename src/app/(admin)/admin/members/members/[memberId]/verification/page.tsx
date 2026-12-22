import { VerificationPage } from "@/components/admin/members/verification/verification-page";

export const metadata = { title: "Review Verification · IDEEZA Super Admin" };

export default async function Page({ params }: { params: Promise<{ memberId: string }> }) {
  const { memberId } = await params;
  return <VerificationPage memberId={decodeURIComponent(memberId)} />;
}
