"use client";

// A05: Post a Job's four steps. A filled step shows a tick and can be clicked to go back to it;
// the current one is a ring; a step that can't be reached yet is grey. A step can be reached once
// every step before it is filled, so a draft opened on Review can still go back to the step its
// Post Job Now waits on. Below a 640 px container the labels give way to the current step's name
// (X11).

import * as React from "react";
import { Tick02Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { JOB_STEPS, JOB_STEP_LABEL, type JobStep } from "@/lib/freelance/rules";
import { cn } from "@/lib/utils";

export function Stepper({
  current,
  filled,
  onGo,
}: {
  current: JobStep;
  /** Whether each of the first three steps is filled (Review has nothing of its own). */
  filled: (step: JobStep) => boolean;
  onGo: (step: JobStep) => void;
}) {
  const at = JOB_STEPS.indexOf(current);
  return (
    <nav aria-label="Post a Job steps" className="flex flex-col gap-[8px]">
      <ol className="m-0 grid list-none grid-cols-4 p-0">
        {JOB_STEPS.map((step, i) => {
          const reachable = JOB_STEPS.slice(0, i).every(filled);
          const isCurrent = step === current;
          const done = !isCurrent && step !== "review" && reachable && filled(step);
          const canGo = !isCurrent && reachable;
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
            <span
              aria-hidden
              className={cn(
                "hidden text-center text-sm leading-sm [@container(min-width:640px)]:block",
                isCurrent || done ? "font-medium text-text-brand" : "text-text-tertiary",
              )}
            >
              {JOB_STEP_LABEL[step]}
            </span>
          );
          const state = isCurrent ? "current step" : done ? "done" : canGo ? (step === "review" ? "ready" : "not filled yet") : "not reached yet";
          return (
            <li key={step} className="relative flex justify-center" aria-current={isCurrent ? "step" : undefined}>
              {/* The track joins the nodes' centres: a half on each side, none past the ends. */}
              {i > 0 && <span aria-hidden className="absolute left-0 right-1/2 top-[21px] h-[2px] bg-border" />}
              {i < JOB_STEPS.length - 1 && <span aria-hidden className="absolute left-1/2 right-0 top-[21px] h-[2px] bg-border" />}
              {canGo ? (
                <button
                  type="button"
                  onClick={() => onGo(step)}
                  className="group flex min-h-[44px] min-w-[44px] flex-col items-center justify-start gap-[8px] rounded-lg px-[4px] pt-[8px] outline-none focus-visible:ring-2 focus-visible:ring-border-focus"
                >
                  <span className="rounded-full transition-shadow duration-fast group-hover:shadow-focus-brand">{node}</span>
                  {label}
                  <span className="sr-only">
                    {JOB_STEP_LABEL[step]}, {state}
                  </span>
                </button>
              ) : (
                <span className="flex min-h-[44px] min-w-[44px] flex-col items-center justify-start gap-[8px] px-[4px] pt-[8px]">
                  {node}
                  {label}
                  <span className="sr-only">
                    {JOB_STEP_LABEL[step]}, {state}
                  </span>
                </span>
              )}
            </li>
          );
        })}
      </ol>
      <p aria-hidden className="m-0 text-center text-sm font-medium leading-sm text-text-brand [@container(min-width:640px)]:hidden">
        Step {at + 1} of {JOB_STEPS.length} · {JOB_STEP_LABEL[current]}
      </p>
    </nav>
  );
}
