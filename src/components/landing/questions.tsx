"use client";

// "Questions" (website plan 2026-12-06, part 9 "what nags a visitor"), added
// after Start Free and before the closing call to action. Drawn in the page's
// pattern: the section header, What You Can Do's glass cards, the page's type.
// Each question opens in place (a native <details>, so it works with the
// keyboard and screen readers and needs no script). The answers say only what
// the product does today: the picture is an AI concept, selling runs on a
// test network, and the costs come from the plan data.
//
// A client module: CARD_GLASS lives in a client module.

import { ArrowDown01Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { LandingSectionHeader } from "@/components/landing/section-header";
import { CARD_GLASS } from "@/components/landing/what-you-can-do";
import { planOf } from "@/lib/create/plans";
import { WHOLE_PRODUCT_COSTS } from "@/lib/create/pieces";
import { cn } from "@/lib/utils";

type Question = { q: string; a: string };

function questions(): Question[] {
  const free = planOf("free");
  const cheapest = planOf("tinkerer");
  return [
    {
      q: "Do I need to know engineering?",
      a: "No. Describe your idea in plain words and IDEEZA AI makes the picture, the schematic, the board, the code and the parts list. If you are an engineer, you can open every editor and change anything.",
    },
    {
      q: "Is it a picture or a real design?",
      a: "Both, and IDEEZA says which is which. The picture is an AI concept. The schematic, the board, the code and the parts list are design files you can open, change and download.",
    },
    {
      q: "Who owns what I make?",
      a: "You do. When you publish a project, you choose: keep it private, give it away, or sell it.",
    },
    {
      q: "How can I sell it?",
      a: "Three ways. The Main NFT sells the whole project. A Physical NFT is a copy others can build. A Virtual NFT is the 3D model for visual use. When a copy sells again, you get a royalty. Selling runs on a test network today.",
    },
    {
      q: "What does it cost?",
      a: `The Free plan gives you ${free.credits} AI credits, once. A whole product uses ${WHOLE_PRODUCT_COSTS} credits, at Low, Medium or High quality. Paid plans start at $${cheapest.monthly} a month and add credits every month.`,
    },
    {
      q: "How do I get it made?",
      a: "From your project, choose Send to manufacturing: pick a manufacturer that can build it, compare their quotes, pay, and follow the order until it arrives.",
    },
  ];
}

export function Questions() {
  return (
    <section aria-labelledby="questions-title" className="relative bg-[var(--color-bg-page)]">
      <div className="relative mx-auto flex w-full max-w-[1260px] flex-col items-center gap-24 px-8 py-40 xl:gap-32 xl:px-0 xl:py-48">
        <LandingSectionHeader id="questions-title" eyebrow="Questions" title="Questions You Might Have" />

        <ul className="m-0 flex w-full max-w-[860px] list-none flex-col gap-8 p-0">
          {questions().map((item) => (
            <li key={item.q}>
              <details className={cn("group relative rounded-2xl", CARD_GLASS)}>
                <summary className="flex cursor-pointer list-none items-center justify-between gap-8 rounded-2xl px-12 py-10 outline-none focus-visible:shadow-focus-brand [&::-webkit-details-marker]:hidden">
                  <span className="font-display text-2xl font-semibold leading-2xl tracking-normal text-[color:var(--color-text-primary)]">{item.q}</span>
                  <Icon
                    icon={ArrowDown01Icon}
                    size={24}
                    className="shrink-0 text-[color:var(--color-text-secondary)] transition-transform duration-normal ease-decelerate group-open:rotate-180 motion-reduce:transition-none"
                  />
                </summary>
                <p className="px-12 pb-10 font-display text-xl font-regular leading-xl tracking-normal text-[color:var(--color-text-secondary)]">{item.a}</p>
              </details>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
