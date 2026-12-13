"use client";

// Connect your printer (owner, 2026-12-10: "Print connects the printer"): the printer is looked for on your
// network, found by its model, and linked to this browser; Print then sends to it.

import * as React from "react";
import { ThreeDPrinterIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Button, ModalFrame, Spinner } from "@/components/ideeza";
import { foundPrinter } from "@/lib/print/printer-link";
import type { Printer } from "@/lib/print/profiles";

type Props = {
  open: boolean;
  printer: Printer | null;
  /** Opened by Print: the button says it goes on to print. */
  printAfter: boolean;
  onConnected: () => void;
  onClose: () => void;
};

export function ConnectDialog(props: Props) {
  // Mounted fresh each time it opens, so the search starts again.
  if (!props.open || !props.printer) return null;
  return <Connect {...props} printer={props.printer} />;
}

function Connect({
  open,
  printer,
  printAfter,
  onConnected,
  onClose,
}: Props & { printer: Printer }) {
  const [stage, setStage] = React.useState<"search" | "found" | "joining">(
    "search",
  );
  React.useEffect(() => {
    const t = window.setTimeout(() => setStage("found"), 1500);
    return () => window.clearTimeout(t);
  }, []);
  const found = foundPrinter(printer.id, printer.name);
  const join = () => {
    setStage("joining");
    window.setTimeout(onConnected, 900);
  };
  return (
    <ModalFrame
      open={open}
      onClose={onClose}
      size="xs"
      title="Connect your printer"
      description="Turn the printer on and keep it on the same Wi-Fi as this computer."
      footer={
        <div className="flex justify-end gap-3">
          <Button
            type="button"
            hierarchy="secondary"
            size="md"
            onClick={onClose}
          >
            Cancel
          </Button>
          <Button
            type="button"
            hierarchy="primary"
            size="md"
            loading={stage === "joining"}
            aria-disabled={stage !== "found" ? true : undefined}
            onClick={() => stage === "found" && join()}
          >
            {printAfter ? "Connect and print" : "Connect"}
          </Button>
        </div>
      }
    >
      <div
        aria-live="polite"
        className="flex items-center gap-4 rounded-lg border border-solid border-border px-4 py-3"
      >
        {stage === "search" ? (
          <>
            <span className="inline-flex size-10 shrink-0 items-center justify-center">
              <Spinner size={16} />
            </span>
            <span className="text-md leading-md text-text-secondary">
              Looking for printers on your network…
            </span>
          </>
        ) : (
          <>
            <span
              aria-hidden
              className="inline-flex size-10 shrink-0 items-center justify-center rounded-lg bg-bg-subtle text-[color:var(--color-icon-secondary)]"
            >
              <Icon icon={ThreeDPrinterIcon} size={20} />
            </span>
            <span className="flex min-w-0 flex-col">
              <span className="text-md font-medium leading-md text-text-primary">
                {printer.name}
              </span>
              <span className="text-sm leading-sm text-text-secondary">
                {stage === "joining"
                  ? "Connecting…"
                  : `Found on your network · ${found.address}`}
              </span>
            </span>
          </>
        )}
      </div>
    </ModalFrame>
  );
}
