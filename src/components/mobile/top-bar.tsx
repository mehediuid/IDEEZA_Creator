"use client";

// Figma "Mobile / Top bar" (Shared kit 10600:21, Project Details 10325:20):
// 56 tall, Back on the left, the title centred (Heading/H6, text/primary) and a
// right slot of 44 px buttons (⋯, settings, search). With no Back the left slot
// stays empty, so the title keeps the centre. Owner 2026-12-01 (first on a
// conversation, then "do it everywhere"): Back is a chevron (arrow-left-01) and
// every button is a plain icon (A02 Ghost, still 44 to tap), not a boxed
// Secondary; the buttons sit at the screen's edges so the chevron lines up with
// the 16 px gutter. `plain={false}` keeps the old boxed look.
//
// Back never pushes: it goes to the previous screen when the app has one in
// this tab's history (nav-trail.ts), else it replaces this screen with its
// parent (`back="/m/projects"`, or Home for `back`). So a deep link's Back
// stays in the app, and two screens can't send each other round in a loop.
//
// Its buttons show the DS Secondary hover / pressed fills (the A02 Secondary
// icon button draws none), so a tap answers under the finger (lens 16).

import * as React from "react";
import { ArrowLeft01Icon, ArrowLeft02Icon, MoreHorizontalIcon } from "@hugeicons/core-free-icons";
import { Icon, type IconValue } from "@/components/dashboard/icon";
import { IconButton } from "@/components/ideeza/icon-button";
import { cn } from "@/lib/utils";
import { PRESSED_SECONDARY } from "./kit/press";
import { useGoBack } from "./nav-trail";
import { T } from "./type";

export type TopBarAction = { icon: IconValue; label: string; onClick: () => void };

export function TopBar({
  title,
  back,
  onBack,
  titleAs: TitleTag = "h1",
  actions = [],
  align = "center",
  plain = true,
  className,
}: {
  title?: React.ReactNode;
  /** Draws Back: the previous screen; when there is none in the app, this parent path (`true`: Home). */
  back?: string | true;
  /** Called in place of Back, with the Back to run once it is safe: a form with unsaved
   *  changes asks first (`onBack={(goBack) => (dirty ? setLeaving(() => goBack) : goBack())}`). */
  onBack?: (goBack: () => void) => void;
  /** The title's element: `p` when the page has its own h1 (a product page whose name scrolls into the bar). */
  titleAs?: "h1" | "p";
  actions?: TopBarAction[];
  /** `start`: the title sits beside Back, as a chat app's header (a conversation: avatar, name, role). */
  align?: "center" | "start";
  /** Back and the actions as plain icons (DS ghost), Back a chevron, at the screen's edges: every
   *  bar since 2026-12-01 (owner). `false`: the boxed Secondary buttons. Still 44 px targets. */
  plain?: boolean;
  className?: string;
}) {
  const goBack = useGoBack(typeof back === "string" ? back : "/m");
  const slot = "flex min-w-[44px] shrink-0 items-center gap-4";
  return (
    <header
      className={cn(
        "flex h-[56px] shrink-0 items-center justify-between gap-4 px-8",
        // A conversation's bar: the 44 px buttons sit at the screen's edges, so the chevron and ⋯ line up
        // with the page's 16 px gutter, and the avatar follows Back with no extra gap (owner 2026-12-01).
        plain && "gap-0 px-0",
        className,
      )}
    >
      <div className={slot}>
        {back && (
          <IconButton
            hierarchy={plain ? "ghost" : "secondary"}
            size="xl"
            aria-label="Back"
            className={plain ? undefined : PRESSED_SECONDARY}
            // A conversation's plain bar uses the chevron, as chat apps do (owner 2026-12-01).
            icon={<Icon icon={plain ? ArrowLeft01Icon : ArrowLeft02Icon} size={22} />}
            onClick={onBack ? () => onBack(goBack) : goBack}
          />
        )}
      </div>
      {title != null && (
        <TitleTag className={cn(T.screenTitle, "min-w-0 flex-1 truncate", align === "start" ? "text-left" : "text-center")}>{title}</TitleTag>
      )}
      <div className={cn(slot, "justify-end")}>
        {actions.map((a) => (
          <IconButton
            key={a.label}
            hierarchy={plain ? "ghost" : "secondary"}
            size="xl"
            aria-label={a.label}
            className={plain ? undefined : PRESSED_SECONDARY}
            icon={<Icon icon={a.icon} size={22} />}
            onClick={a.onClick}
          />
        ))}
      </div>
    </header>
  );
}

/** The ⋯ every surface's menu opens from (KIT-RB-01…05). */
export const MORE_ICON = MoreHorizontalIcon;
