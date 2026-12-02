"use client";

// Portfolio (plan SvLA8d9dXxoBGBi3gGNPuS), as the Freelancer Panel's profile has it: a tile per
// project with its cover, title and category line; opening one shows what the panel's project
// dialog shows — the title, the cover and the description. A project without a cover is a colour
// tile, as in the panel (D7).

import * as React from "react";
import { ModalFrame } from "@/components/ideeza";
import { Panel } from "@/components/freelance/kit";
import type { PortfolioItem } from "@/lib/freelance/types";

function Cover({ item, className }: { item: PortfolioItem; className: string }) {
  return (
    <span aria-hidden className={`relative block overflow-hidden rounded-lg ${className}`} style={{ background: item.tone }}>
      {item.cover && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={item.cover} alt="" className="absolute inset-0 h-full w-full object-cover" />
      )}
    </span>
  );
}

export function ProfilePortfolio({ items }: { items: readonly PortfolioItem[] }) {
  const [open, setOpen] = React.useState<PortfolioItem | null>(null);
  if (!items.length) return null;
  return (
    <Panel title="Portfolio">
      <ul role="list" className="m-0 grid grid-cols-2 gap-6 p-0 [@container(min-width:720px)]:grid-cols-3">
        {items.map((item) => (
          <li key={item.id} className="min-w-0">
            <button
              type="button"
              onClick={() => setOpen(item)}
              className="group flex w-full cursor-pointer flex-col gap-4 rounded-lg text-left outline-none focus-visible:ring-2 focus-visible:ring-border-focus focus-visible:ring-offset-2 focus-visible:ring-offset-bg-surface"
            >
              <Cover item={item} className="aspect-[4/3] w-full transition-opacity duration-fast group-hover:opacity-[var(--opacity-overlay)]" />
              <span className="flex min-w-0 flex-col gap-1">
                <span className="text-md font-semibold leading-md text-text-primary group-hover:underline group-hover:underline-offset-4">{item.title}</span>
                <span className="text-sm leading-sm text-text-secondary">{item.line}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
      {open && (
        <ModalFrame open sheet size="md" title={open.title} onClose={() => setOpen(null)}>
          <div className="flex flex-col gap-8">
            <Cover item={open} className="aspect-[16/10] w-full" />
            <p className="m-0 text-md leading-md text-text-secondary">{open.description}</p>
          </div>
        </ModalFrame>
      )}
    </Panel>
  );
}
