"use client";

// AU-11 · Terms / Privacy viewer: a full-height sheet over Create account (an
// in-app web view on a phone), so the form underneath keeps what was typed.
// The words are the Terms & Conditions in force on Super Admin › Legal
// (lib/support/legal.ts), section by section.

import * as React from "react";
import { parseStored, useStoredKey } from "@/lib/key-store";
import { LEGAL_KEY, inForceOf, legalStoreOf } from "@/lib/support/legal";
import { Sheet } from "../kit/sheet";
import { T } from "../type";

const DAY = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" });

export function TermsSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { raw } = useStoredKey(LEGAL_KEY);
  const terms = React.useMemo(() => inForceOf(legalStoreOf(parseStored(raw).value), "terms"), [raw]);
  const updated = terms ? DAY.format(new Date(`${terms.version.updatedOn ?? terms.version.createdOn}T00:00:00`)) : null;
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={terms?.title ?? "Terms & Conditions"}
      description={updated ? `ideeza.com/terms · Updated ${updated}` : "The terms aren't published right now."}
    >
      {(terms?.version.points ?? []).map((s, i) => (
        <section key={i} className="flex flex-col gap-2">
          <h3 className={T.section}>{s.heading}</h3>
          <p className={T.body}>{s.description}</p>
        </section>
      ))}
    </Sheet>
  );
}
