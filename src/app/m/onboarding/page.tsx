"use client";

// Onboarding: the first time the app opens signed out (the gate sends it
// here), then Log In (Welcome was removed, owner 2026-12-01). Skip, or Continue
// on the last screen, opens Log In with where the person was going.

import { useRouter, useSearchParams } from "next/navigation";
import { Onboarding } from "@/components/mobile/account/onboarding";
import { mobileNext, updatePhone } from "@/lib/account/phone";

export default function OnboardingPage() {
  const router = useRouter();
  const next = mobileNext(useSearchParams().get("next"));
  return (
    <Onboarding
      onDone={() => {
        updatePhone({ onboarded: true });
        router.replace(next === "/m" ? "/m/sign-in" : `/m/sign-in?next=${encodeURIComponent(next)}`);
      }}
    />
  );
}
