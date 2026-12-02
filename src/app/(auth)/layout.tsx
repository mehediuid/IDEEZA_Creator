import * as React from "react";
import { AuthStage } from "@/components/auth/auth-stage";

// Sign up and Sign in (the demo sign-in, lib/account/auth.ts): outside the app
// shell. From `xl` (1280, the DS's wide width) the 3D stage fills the left, the height of the window and
// still while the form on the right scrolls; below `xl` a shorter stage sits
// above the form.
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-dvh w-full bg-bg-page font-sans text-text-primary xl:grid xl:grid-cols-[minmax(0,1.2fr)_minmax(460px,1fr)]">
      <div className="p-6 pb-0 xl:sticky xl:top-0 xl:h-dvh xl:p-8 xl:pr-0">
        <div className="h-[300px] xl:h-full">
          <AuthStage />
        </div>
      </div>
      <div className="flex min-w-0 flex-col xl:min-h-dvh">
        <main className="mx-auto flex w-full max-w-[420px] flex-1 flex-col justify-center gap-12 px-[var(--layout-page-inset)] py-20 xl:px-0 xl:py-32">
          {children}
        </main>
        <p className="m-0 px-[var(--layout-page-inset)] pb-12 text-center text-sm leading-sm text-text-tertiary">
          Demo: your account and your work stay in this browser.
        </p>
      </div>
    </div>
  );
}
