// Any address that is no page of IDEEZA. Outside the app shell's route groups,
// so it stands alone; the gate leaves it open to everyone (`needsSignIn`).
import type { Metadata } from "next";
import { PageNotFound } from "@/components/app-chrome/page-not-found";

export const metadata: Metadata = { title: "Page not found · IDEEZA" };

export default function NotFound() {
  return (
    <main>
      <PageNotFound />
    </main>
  );
}
