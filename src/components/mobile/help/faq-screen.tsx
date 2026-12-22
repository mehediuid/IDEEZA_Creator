"use client";

// Help and Support (/m/help; mobile Figma "Faq and Contact Support" ›
// FAQs): search, the questions in the one FAQ accordion (lib/support/faq.ts —
// what the app really does, in the web's words), each answer with the screen
// that does it, and the ways on: Contact support (the top bar's button),
// Report a problem, Tutorials and the web Support menu's Tour guide (the
// phone tour again, from Home). `?q=`
// keeps the search in the address; a search that lands on one question opens
// it once, and it closes like any other. The screen is titled Help, as the
// rows that open it say. Until the first product is made, "Your first
// product" brings back the first-product guide (the web Tour Guide panel's
// guide button and its words), so ✕ on the guide's strip is never final.
//
// The questions are what the IDEEZA team left in Super Admin › FAQ (lib/support/faq.ts faqsWith over
// this browser's ideeza:admin:faq record), in its order; an answer written there is drawn with the
// blog's article renderer, its title over it, and a question's link stays.

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight01Icon, BubbleChatQuestionIcon, Bug01Icon, Compass01Icon, Mortarboard02Icon, Navigation03Icon, Search01Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { SearchInput } from "@/components/ideeza/search-input";
import { GUIDE_TITLE } from "@/components/tour/guide-card";
import { updateTour, useTourRecord } from "@/components/tour/use-tour";
import { useAuth } from "@/lib/account/auth";
import { updatePhone } from "@/lib/account/phone";
import { ArticleBody } from "@/components/blog/article/article-body";
import { parseStored, useStoredKey } from "@/lib/key-store";
import { FAQS, FAQ_ADMIN_KEY, faqRecordOf, faqsWith, searchFaqs, type FaqItem } from "@/lib/support/faq";
import { withGuide } from "@/lib/tour/state";
import type { GuideState } from "@/lib/tour/types";
import { cn } from "@/lib/utils";
import { ListCard, ListRow } from "../kit/list";
import { EmptyState } from "../kit/state";
import { usePhoneGuide } from "../guide/use-guide";
import { Screen } from "../screen";
import { TopBar } from "../top-bar";
import { T } from "../type";
import { FaqList } from "./faq-list";

/** Help's questions as the IDEEZA team left them in this browser. */
function useFaqs(): FaqItem[] {
  const { raw } = useStoredKey(FAQ_ADMIN_KEY);
  return React.useMemo(() => faqsWith(faqRecordOf(parseStored(raw).value)), [raw]);
}

/** An answer written in Super Admin › FAQ: its title, then the body as a blog reads it. */
function WrittenAnswer({ f }: { f: FaqItem }) {
  if (!f.doc) return null;
  return (
    <div className="flex w-full flex-col gap-3">
      {f.title && <p className={T.rowTitle}>{f.title}</p>}
      <ArticleBody doc={f.doc} className={cn(T.body, "[&_p]:mt-4 [&_p:first-child]:mt-0")} />
    </div>
  );
}

export function FaqScreen() {
  const router = useRouter();
  const params = useSearchParams();
  const faqs = useFaqs();
  const [query, setQuery] = React.useState(() => params.get("q") ?? "");
  const [open, setOpen] = React.useState<string | null>(() => {
    const first = searchFaqs(FAQS, params.get("q") ?? "");
    return (params.get("q") ?? "").trim() && first.length === 1 ? first[0].id : null;
  });
  const shown = searchFaqs(faqs, query);
  // The web Support menu's Tour guide: the phone tour plays again from Home (account/phone-tour.tsx).
  const retakeTour = () => {
    updatePhone({ tourPending: true });
    router.push("/m");
  };

  const type = (v: string) => {
    setQuery(v);
    const hits = searchFaqs(faqs, v);
    setOpen(v.trim() && hits.length === 1 ? hits[0].id : null);
    // The address follows without a navigation (no fetch, no history entry).
    const q = new URLSearchParams(window.location.search);
    if (v.trim()) q.set("q", v);
    else q.delete("q");
    const search = q.toString();
    window.history.replaceState(null, "", `${window.location.pathname}${search ? `?${search}` : ""}`);
  };

  return (
    <Screen top={<TopBar back="/m/profile" title="Help" actions={[{ icon: BubbleChatQuestionIcon, label: "Contact support", onClick: () => router.push("/m/help/contact") }]} />} className="px-8 pb-12 pt-4">
      <div className="flex flex-col gap-8">
        <SearchInput size="xl" aria-label="Search the questions" placeholder="Enter a search term here" value={query} onValueChange={type} onClear={() => type("")} />
        {shown.length === 0 ? (
          <EmptyState
            icon={Search01Icon}
            title={`Nothing about “${query.trim()}”`}
            body="Try other words, or ask us: Contact support reaches the IDEEZA team."
            action={{ label: "Clear search", onClick: () => type("") }}
          />
        ) : (
          <FaqList
            label="Questions"
            items={shown}
            open={open}
            onToggle={(id) => setOpen(open === id ? null : id)}
            answer={(f) => (f.doc ? <WrittenAnswer f={f} /> : null)}
            extra={(f) =>
              f.link ? (
                <Link href={f.link.href} className={cn(T.rowTitle, "inline-flex min-h-[44px] items-center gap-2 text-text-brand hover:underline")}>
                  {f.link.label}
                  <Icon icon={ArrowRight01Icon} size={16} />
                </Link>
              ) : null
            }
          />
        )}
        <section aria-labelledby="more-help" className="flex flex-col gap-4">
          <h2 id="more-help" className={T.section}>
            Still need help?
          </h2>
          <ListCard>
            <ListRow icon={BubbleChatQuestionIcon} title="Contact support" meta="Write to the IDEEZA team" href="/m/help/contact" />
            <ListRow icon={Bug01Icon} title="Report a problem" meta="Something broken, slow or confusing" href="/m/help/report?from=/m/help" />
            <ListRow icon={Mortarboard02Icon} title="Tutorials" meta="Learn IDEEZA step by step" href="/m/tutorials" />
            <FirstProductRow />
            <ListRow icon={Navigation03Icon} title="Tour guide" meta="Take the tour again" onClick={retakeTour} />
          </ListCard>
        </section>
      </div>
    </Screen>
  );
}

/** The web Tour Guide panel's guide button, by the guide's state. */
const GUIDE_BUTTON: Record<GuideState, string> = {
  off: "Start the guide",
  open: "Show the guide",
  small: "Show the guide",
  closed: "Show the guide again",
  done: "Show the guide",
};

/** "Your first product": while the first product isn't made, it opens the guide again (after ✕ on
 *  its strip too) and goes where its step happens, where the strip shows it (guide/use-guide). */
function FirstProductRow() {
  const router = useRouter();
  const { signedIn } = useAuth();
  const rec = useTourRecord();
  const guide = usePhoneGuide();
  const state = rec?.guide ?? "off";
  if (!signedIn || !guide?.now || state === "done") return null;
  const show = () => {
    updateTour((prev) => withGuide(prev, "open"));
    router.push(guide.href ?? "/m/ai");
  };
  return <ListRow icon={Compass01Icon} title={GUIDE_TITLE} meta={GUIDE_BUTTON[state]} onClick={show} />;
}
