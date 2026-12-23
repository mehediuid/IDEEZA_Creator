"use client";

// The Super Admin panel's frame, laid out as the Creator panel's (components/dashboard/app-shell.tsx):
// the sidebar beside the page from 768 px (its 48 px bar over the page below), and <main> beside it.
// What the Figma's top bar held (Connect Wallet, help, the bell, the account) sits in the sidebar's
// footer, as it does in the Creator panel (owner 2026-12-13: "the requirement from the Figma, the
// design in our style"). Lives in its own route group, src/app/(admin), never inside the Creator panel's.

import * as React from "react";
import { DenseTables } from "@/components/freelance/kit";
import { AdminSidebar } from "./admin-sidebar";

export function AdminShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex h-dvh w-full flex-col overflow-hidden bg-bg-page font-sans text-text-primary md:flex-row">
      <a
        href="#admin-main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-max focus:rounded-md focus:bg-bg-brand focus:px-4 focus:py-2 focus:text-sm focus:font-bold focus:text-text-on-brand focus:outline-none"
      >
        Skip to main content
      </a>
      <AdminSidebar />
      <main id="admin-main" tabIndex={-1} className="ds-scroll relative min-h-0 min-w-0 flex-1 overflow-y-auto outline-none">
        <DenseTables.Provider value>{children}</DenseTables.Provider>
      </main>
    </div>
  );
}
