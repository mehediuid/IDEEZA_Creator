"use client";

// UX study U9 (owner approved): the empty Draft tab's card opens this DS dialog instead of sending
// people back to My projects to hunt. It lists, as radio cards (the pick-one rule):
// - your built projects that have something to make (the same check as the project's ⋯ item,
//   sendBlockOf): the main button "Make the draft" makes it and opens Manufacturing Details, as
//   Send to manufacturing does;
// - your Physical copies with units left and not for sale: a copy's draft is made on its own row
//   (its units and the copy's products are read there), so the main button opens that copy.
// Nothing to pick says so, with the way to build one.

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button, ModalFrame, Radio, buttonVariants } from "@/components/ideeza";
import { useUnitsLog } from "@/components/projects/purchased/units-store";
import { usePurchased } from "@/components/projects/purchased/use-purchased";
import { useCreateHistory } from "@/lib/create/history";
import { buildsOf, productsOfProject } from "@/lib/manual/project-read";
import { useManualProjects } from "@/lib/manual/projects";
import { copyTitleOf } from "@/lib/market/purchases";
import { copyUnitsOf } from "@/lib/market/units";
import type { ProjectProductLike } from "@/lib/manufacturing/from-project";
import { cn } from "@/lib/utils";
import { sendBlockOf, useSendToManufacturing } from "../details/send-to-manufacturing";
import { PartThumb } from "../kit";

type Choice =
  | { kind: "project"; key: string; name: string; image: string | null; line: string; project: { id: string; name: string; image: string | null }; products: ProjectProductLike[] }
  | { kind: "copy"; key: string; name: string; image: string | null; line: string; href: string };

const unitsWord = (n: number) => `${n} ${n === 1 ? "unit" : "units"}`;

function useChoices(): { ready: boolean; choices: Choice[] } {
  const { hydrated: projectsReady, projects } = useManualProjects();
  const { hydrated: historyReady, builds } = useCreateHistory();
  const { ready: boughtReady, buyer, purchases } = usePurchased();
  const log = useUnitsLog();
  const ready = projectsReady && historyReady && boughtReady;
  const choices = React.useMemo<Choice[]>(() => {
    if (!ready) return [];
    const own: Choice[] = projects.flatMap((p): Choice[] => {
      const rows = productsOfProject(p, buildsOf(p, builds)).filter((r) => r.dropped === null);
      const products: ProjectProductLike[] = rows.map((r) => ({ id: r.id, name: r.name, job: r.built?.ref.job ?? null, bp: r.built?.product ?? null }));
      const project = { id: p.id, name: p.name, image: null };
      if (sendBlockOf(project, products)) return [];
      const built = products.filter((x) => x.bp).length;
      const image = rows.find((r) => r.built?.product.conceptImageUrl)?.built?.product.conceptImageUrl ?? null;
      return [{ kind: "project", key: `p:${p.id}`, name: p.name, image, line: `Your project · ${built} ${built === 1 ? "product" : "products"} built`, project, products }];
    });
    const copies: Choice[] = purchases.flatMap((p) =>
      p.lines
        .filter((l) => l.kind === "physical" && l.unitsPerCopy !== null)
        .flatMap((l) =>
          l.copies.flatMap((c): Choice[] => {
            const units = copyUnitsOf(c.key, l.unitsPerCopy!, buyer.id, log);
            if (c.listing || units.left < 1) return [];
            const title = copyTitleOf(c.serial, c.of);
            return [
              {
                kind: "copy",
                key: `c:${c.key}`,
                name: l.product ? `${p.name} · ${l.product}` : p.name,
                image: p.cover,
                line: [title, l.use, `${unitsWord(units.left)} left`].filter(Boolean).join(" · "),
                href: `/projects/purchased/${encodeURIComponent(p.id)}?tab=physical`,
              },
            ];
          }),
        ),
    );
    return [...own, ...copies];
  }, [ready, projects, builds, purchases, buyer.id, log]);
  return { ready, choices };
}

export function StartDraftDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { ready, choices } = useChoices();
  const [picked, setPicked] = React.useState<string | null>(null);
  const [refused, setRefused] = React.useState<string | null>(null);
  const send = useSendToManufacturing();
  const router = useRouter();
  const refs = React.useRef<(HTMLButtonElement | null)[]>([]);
  const choice = choices.find((c) => c.key === picked) ?? choices[0] ?? null;
  const reasonId = React.useId();

  const go = () => {
    if (!choice) return;
    if (choice.kind === "copy") return router.push(choice.href);
    setRefused(send(choice.project, choice.products));
  };
  const pick = (i: number) => {
    const c = choices[(i + choices.length) % choices.length];
    setPicked(c.key);
    setRefused(null);
    refs.current[(i + choices.length) % choices.length]?.focus();
  };

  const own = choices.filter((c) => c.kind === "project");
  const copies = choices.filter((c) => c.kind === "copy");
  const card = (c: Choice) => {
    const i = choices.indexOf(c);
    const on = choice?.key === c.key;
    return (
      <button
        key={c.key}
        ref={(el) => {
          refs.current[i] = el;
        }}
        type="button"
        role="radio"
        aria-checked={on}
        tabIndex={on ? 0 : -1}
        onClick={() => pick(i)}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" || e.key === "ArrowRight") {
            e.preventDefault();
            pick(i + 1);
          } else if (e.key === "ArrowUp" || e.key === "ArrowLeft") {
            e.preventDefault();
            pick(i - 1);
          }
        }}
        style={{ borderWidth: "var(--border-width-1-5)" }}
        className={cn(
          "flex w-full cursor-pointer items-center gap-[12px] rounded-xl border-solid bg-[var(--color-input-bg)] p-[12px] text-left outline-none transition-[border-color,box-shadow] duration-fast focus-visible:shadow-focus-brand motion-reduce:transition-none",
          on ? "border-[var(--color-border-brand)]" : "border-[var(--color-input-border)] hover:border-[var(--color-input-border-hover)]",
        )}
      >
        <PartThumb src={c.image} size={40} />
        <span className="flex min-w-0 flex-1 flex-col gap-[2px]">
          <span className={cn("text-md font-semibold leading-md [overflow-wrap:anywhere]", on ? "text-text-brand" : "text-text-primary")}>{c.name}</span>
          <span className="text-sm leading-sm text-text-secondary">{c.line}</span>
        </span>
        <Radio checked={on} decorative size="sm" className="shrink-0" />
      </button>
    );
  };
  const group = (title: string, list: Choice[]) =>
    list.length > 0 && (
      <div className="flex flex-col gap-[8px]">
        <h3 className="m-0 text-sm font-semibold leading-sm text-text-secondary">{title}</h3>
        {list.map(card)}
      </div>
    );

  return (
    <ModalFrame
      open={open}
      onClose={onClose}
      sheet
      size="sm"
      title="What do you want to manufacture?"
      description="Pick a built project or a Physical copy with units left. Its boards and 3D parts become a draft."
      footer={
        choice ? (
          <div className="flex flex-col items-stretch gap-[8px]">
            <Button type="button" hierarchy="primary" size="lg" onClick={go} aria-describedby={refused ? reasonId : undefined} className="[@media(pointer:coarse)]:min-h-[var(--touch-min)]">
              {choice.kind === "copy" ? "Open the copy" : "Make the draft"}
            </Button>
            {choice.kind === "copy" && <p className="m-0 text-sm leading-sm text-text-secondary">Its Send to manufacturing makes the draft, up to the units left.</p>}
            {refused && (
              <p id={reasonId} role="alert" className="m-0 text-sm leading-sm text-[color:var(--color-input-error-text)]">
                {refused}
              </p>
            )}
          </div>
        ) : ready ? (
          <Link href="/projects" className={buttonVariants({ hierarchy: "primary", size: "lg", className: "w-full [@media(pointer:coarse)]:min-h-[var(--touch-min)]" })}>
            Go to My projects
          </Link>
        ) : undefined
      }
    >
      {!ready ? (
        <p className="m-0 text-md leading-md text-text-secondary">Reading your projects…</p>
      ) : choices.length === 0 ? (
        <p className="m-0 text-md leading-md text-text-secondary">Nothing is built yet. Build a project first, then send it from here or from its page.</p>
      ) : (
        <div role="radiogroup" aria-label="What to manufacture" className="flex flex-col gap-[16px]">
          {group("Your projects", own)}
          {group("Your Physical copies", copies)}
        </div>
      )}
    </ModalFrame>
  );
}
