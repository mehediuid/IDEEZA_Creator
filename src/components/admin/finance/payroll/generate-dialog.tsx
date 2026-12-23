"use client";

// Generate payroll (the Figma's Generate button has no frame: the lead's decision 3). A DS ModalFrame
// that names the month, how many payslips it makes and what they come to (generatePreviewOf: everyone
// working in the month, on their salary as it stands), and what happens next: each payslip starts as
// Generated; one is paid from its Edit, which posts the expense in the Journal. Cancel · Generate (the
// dialog's one brand fill). Generating replaces the books' own month-end salaries for that month.

import * as React from "react";
import { Invoice01Icon } from "@hugeicons/core-free-icons";
import { Button, IntentBadge, ModalFrame } from "@/components/ideeza";
import { Facts } from "@/components/freelance/kit";
import { centsWords } from "@/lib/admin/journal";
import { monthWords, type MonthKey } from "@/lib/admin/payroll";
import { generatePreviewOf, type PayrollStore } from "@/lib/admin/payroll-actions";
import { TAP } from "./payroll-parts";

/** "300 payslips". */
export const payslipsWords = (n: number) => `${n.toLocaleString("en-US")} ${n === 1 ? "payslip" : "payslips"}`;

export function GenerateDialog({ store, month, onGenerate, onClose }: { store: PayrollStore; month: MonthKey; onGenerate: () => void; onClose: () => void }) {
  const preview = React.useMemo(() => generatePreviewOf(store, month), [store, month]);
  const words = monthWords(month);
  return (
    <ModalFrame
      open
      onClose={onClose}
      title="Generate payroll"
      description={`Make a payslip for everyone who works at IDEEZA in ${words}.`}
      icon={<IntentBadge tone="primary" icon={Invoice01Icon} />}
      size="xs"
      sheet
      footer={
        <div className="ml-auto flex flex-wrap items-center justify-end gap-6">
          <Button type="button" hierarchy="secondary" size="md" className={TAP} onClick={onClose}>
            Cancel
          </Button>
          <Button type="button" hierarchy="primary" size="md" className={TAP} onClick={onGenerate} disabled={preview.count === 0}>
            Generate
          </Button>
        </div>
      }
    >
      <div className="flex flex-col gap-8">
        <Facts
          rows={[
            ["Month", words],
            ["Payslips", payslipsWords(preview.count)],
            ["What it costs IDEEZA", centsWords(preview.gross)],
            ["Net salaries to pay", centsWords(preview.net)],
          ]}
        />
        <p className="m-0 text-md leading-md text-text-secondary">
          Each payslip starts as Generated, on the person&rsquo;s salary as it stands. Generating books what they cost in the Journal as
          owed; edit one to change it or mark it Paid, which books the payment.
        </p>
      </div>
    </ModalFrame>
  );
}
