"use client";

// Secure Checkout's three steps (F01, CO-22 / CO-19 / CO-06): Review · Shipping · Make Payment. A
// passed step wears a tick and can be clicked to go back to it; the current one is a ring; a step
// not reached yet is grey and can't be clicked (Continue takes you there). Below a 640 px container
// the labels give way to the current step's name (rule 8).

import { Tick02Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { CHECKOUT_STEPS, type CheckoutStepId } from "@/lib/manufacturing/checkout";
import { cn } from "@/lib/utils";

export function CheckoutStepper({ current, onGo }: { current: CheckoutStepId; onGo: (step: CheckoutStepId) => void }) {
  const at = CHECKOUT_STEPS.findIndex((s) => s.id === current);
  return (
    <nav aria-label="Checkout steps" className="flex flex-col gap-[8px]">
      <ol className="m-0 grid list-none grid-cols-3 p-0">
        {CHECKOUT_STEPS.map((step, i) => {
          const isCurrent = i === at;
          const done = i < at;
          const node = (
            <span
              aria-hidden
              className={cn(
                "relative z-[1] inline-flex size-[28px] shrink-0 items-center justify-center rounded-full border-2 border-solid",
                done && "border-transparent bg-bg-brand text-text-on-brand",
                isCurrent && "border-border-brand bg-bg-surface",
                !done && !isCurrent && "border-border bg-bg-subtle",
              )}
            >
              {done ? (
                <Icon icon={Tick02Icon} size={16} strokeWidth={2.5} />
              ) : (
                <span className={cn("size-[10px] rounded-full border-2 border-solid", isCurrent ? "border-border-brand bg-bg-brand" : "border-border-strong bg-bg-surface")} />
              )}
            </span>
          );
          const label = (
            <span aria-hidden className={cn("hidden text-center text-sm leading-sm [@container(min-width:640px)]:block", isCurrent || done ? "font-medium text-text-brand" : "text-text-tertiary")}>
              {step.label}
            </span>
          );
          const state = isCurrent ? "current step" : done ? "done" : "not reached yet";
          return (
            <li key={step.id} className="relative flex justify-center" aria-current={isCurrent ? "step" : undefined}>
              {/* The track joins the nodes' centres; the part already passed is brand. */}
              {i > 0 && <span aria-hidden className={cn("absolute left-0 right-1/2 top-[21px] h-[2px]", i <= at ? "bg-bg-brand" : "bg-border")} />}
              {i < CHECKOUT_STEPS.length - 1 && <span aria-hidden className={cn("absolute left-1/2 right-0 top-[21px] h-[2px]", i < at ? "bg-bg-brand" : "bg-border")} />}
              {done ? (
                <button
                  type="button"
                  onClick={() => onGo(step.id)}
                  className="group flex min-h-[44px] min-w-[44px] flex-col items-center justify-start gap-[8px] rounded-lg px-[4px] pt-[8px] outline-none focus-visible:ring-2 focus-visible:ring-border-focus"
                >
                  <span className="rounded-full transition-shadow duration-fast group-hover:shadow-focus-brand">{node}</span>
                  {label}
                  <span className="sr-only">
                    {step.label}, {state}
                  </span>
                </button>
              ) : (
                <span className="flex min-h-[44px] min-w-[44px] flex-col items-center justify-start gap-[8px] px-[4px] pt-[8px]">
                  {node}
                  {label}
                  <span className="sr-only">
                    {step.label}, {state}
                  </span>
                </span>
              )}
            </li>
          );
        })}
      </ol>
      <p aria-hidden className="m-0 text-center text-sm font-medium leading-sm text-text-brand [@container(min-width:640px)]:hidden">
        Step {at + 1} of {CHECKOUT_STEPS.length} · {CHECKOUT_STEPS[at]?.label}
      </p>
    </nav>
  );
}
