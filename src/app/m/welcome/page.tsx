"use client";

// AU-02 · Welcome was removed (owner 2026-12-01: "remove this screen totally"): the way in opens on
// Log In, which links to Sign up. The address stays for old links: it opens Log In with what it
// carried (`next`, `expired`, a provider's `error`), which Log In shows as Welcome did.

import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";

export default function WelcomePage() {
  const router = useRouter();
  const params = useSearchParams();
  const query = params.toString();
  React.useEffect(() => {
    router.replace(`/m/sign-in${query ? `?${query}` : ""}`);
  }, [router, query]);
  return null;
}
