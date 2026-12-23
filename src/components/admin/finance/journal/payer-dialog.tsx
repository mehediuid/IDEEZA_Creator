"use client";

// Add new payer / payee (Figma Super Admin V2 › Add New Journal Entry › "Add New Payer", JE-10), opened
// from a people field's "Add new payer" (Counterparty, Received From) or "Add new payee" (an Expense
// entry's Payee). It is Finance › Payers & Payees' Add Counterparty form (payers/counterparty-dialog.tsx:
// one form for a payer, a payee or both, the Figma handoff's §12), with the role the field asked for
// ticked and the Journal's own words. The new one is kept in this browser (Prototype only) and the field
// that opened the dialog picks it.

import { CounterpartyDialog } from "../payers/counterparty-dialog";
import type { PayerKind } from "@/lib/admin/payers";

export { JOURNAL_FILE_TYPES, readJournalFile } from "../payers/counterparty-dialog";

export function AddPayerDialog({ open, kind, onClose, onAdded }: { open: boolean; kind: PayerKind; onClose: () => void; onAdded: (name: string) => void }) {
  // A fresh form each time it opens (the dialog mounts with it).
  if (!open) return null;
  return (
    <CounterpartyDialog
      editing={null}
      kind={kind}
      title={kind === "payer" ? "Add new payer" : "Add new payee"}
      submitLabel={kind === "payer" ? "Add payer" : "Add payee"}
      onClose={onClose}
      onSaved={(p) => onAdded(p.name)}
    />
  );
}
