"use client";

// The Super Admin's sidebar. What it holds is the Figma's (Super Admin V2 › Super Admin nav 59:11164 +
// Side Menu 59:12460): Search, the menu's rows in its order and sections, the unread count on
// Email, Connect Wallet, help, the bell, and the Super Admin account. How it looks and
// works is the Creator panel's sidebar (components/dashboard/sidebar.tsx), owner 2026-12-13: "the
// requirement from the Figma, the design in our style". So there is no top bar: the logo heads the
// sidebar with the collapse button beside it, the 64 px rail shows the mark with the expand button
// under it, rows are 32 px, groups open under a hairline, and the account, wallet, help and bell sit
// in the footer. The collapsed choice is the Creator panel's own (sidebar-collapsed.ts), set on <html>
// before the first paint, so a folded sidebar never draws at 280 first. Below 768 px: a 48 px bar with
// the menu, the logo and the bell, and the sidebar as a drawer.
//
// Search narrows the rows as you type (the Figma's field); on the rail its icon opens the sidebar on it.
// Under "For you": Tutorial and Authority Content (owner 2026-12-22); the Figma's Tour Guide is still out.
// The account menu opens the Super Admin's Profile and Settings and switches Dark Mode.

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ArrowDown01Icon,
  ArrowUpRight01Icon,
  Cancel01Icon,
  HelpCircleIcon,
  Menu01Icon,
  Moon02Icon,
  Notification03Icon,
  Search01Icon,
  Settings02Icon,
  SidebarLeft01Icon,
  SidebarRight01Icon,
  UserIcon,
  Wallet01Icon,
} from "@hugeicons/core-free-icons";
import { IdeezaLogo } from "@/components/brand/ideeza-logo";
import { FloatingPanel } from "@/components/dashboard/sidebar-account";
import { BellButton, BellCount, bellLabelOf } from "@/components/notifications/notice-bell";
import { NoticePanelBody, onPanelKeyDown, type PanelPlace } from "@/components/notifications/notice-panel";
import { useDialogFocus } from "@/components/create/use-dialog-focus";
import { Icon, type IconValue } from "@/components/dashboard/icon";
import { useAdaptiveSidebar } from "@/components/dashboard/sidebar-collapsed";
import { Avatar, Divider, Menu, SearchInput } from "@/components/ideeza";
import { useTheme } from "@/components/theme-provider";
import { useWalletRequest } from "@/components/wallet/wallet-provider";
import { demoAddress, makerId, shortAddress } from "@/lib/wallet/demo-wallet";
import { useDemoWallet } from "@/lib/wallet/use-demo-wallet";
import { cn } from "@/lib/utils";
import { useAdminAccount } from "./account/use-admin-account";
import { markBellRead, useBell, type BellFeed } from "./use-bell";
import { ADMIN_HELP, ADMIN_NAV, ADMIN_PROFILE, ADMIN_SETTINGS, ADMIN_NAV_LABELS, adminHref, filterAdminNav, type AdminNavItem } from "./nav";
import { useInboxUnread } from "./email/use-unread";

const SEARCH_ID = "admin-menu-search";

const isOn = (pathname: string, slug: string) =>
  slug ? pathname === adminHref(slug) || pathname.startsWith(`${adminHref(slug)}/`) : pathname === adminHref("");

/** The bell's news for this admin (use-bell.ts). The sidebar's Notification row is another thing: the page
 *  where notifications are written and sent to IDEEZA's people. */
type Bell = BellFeed & { hydrated: boolean };
const NO_NEWS: Bell = { hydrated: false, list: [], groups: [], unread: 0, unreadList: [], isRead: () => true, projectName: () => null };
const BELL_PLACE: PanelPlace = {
  settingsHref: adminHref(ADMIN_SETTINGS.slug),
  allHref: null,
  empty: "No notifications yet. Reports, disputes, withdraw requests and whatever else waits for you show up here.",
  markRead: markBellRead,
};

export function AdminSidebar() {
  const { collapsed, toggle: toggleCollapsed, narrow } = useAdaptiveSidebar();
  // The page the drawer was opened on: a drawer is for getting somewhere, so arriving closes it.
  const pathname = usePathname();
  const [openOn, setOpenOn] = React.useState<string | null>(null);
  const drawerOpen = openOn === pathname;
  const news = useBell();
  const bell: Bell = news ? { ...news, hydrated: true } : NO_NEWS;

  return (
    <>
      <MobileBar bell={bell} onOpenMenu={() => setOpenOn(pathname)} />
      <aside
        aria-label="Admin navigation"
        data-admin-sidebar=""
        data-collapsed={collapsed}
        data-narrow-open={narrow && !collapsed ? "" : undefined}
        className={cn(
          "hidden h-full shrink-0 flex-col border-r border-border bg-bg-page md:flex",
          collapsed ? "w-[var(--layout-sidebar-collapsed)]" : "w-[var(--layout-sidebar)]",
        )}
      >
        <SidebarBody bell={bell} collapsed={collapsed} onToggle={toggleCollapsed} />
      </aside>
      {drawerOpen && <SidebarDrawer onClose={() => setOpenOn(null)} />}
    </>
  );
}

function SidebarBody({ collapsed, bell, onToggle, onClose }: { collapsed: boolean; /** Left out in the drawer: it is in the phone's bar. */ bell?: Bell; onToggle: () => void; onClose?: () => void }) {
  const [query, setQuery] = React.useState("");
  const searching = !!query.trim();
  const sections = ADMIN_NAV.map((s, i) => ({ items: filterAdminNav(s, query), label: ADMIN_NAV_LABELS[i] })).filter((s) => s.items.length);

  return (
    <>
      <Brand collapsed={collapsed} onToggle={onToggle} onClose={onClose} />

      <div className={collapsed ? "flex flex-col gap-4 px-6 pt-6" : "px-8 pt-8"}>
        {collapsed ? (
          <>
            <RailButton label="Expand sidebar" icon={SidebarRight01Icon} onClick={onToggle} expanded={false} />
            <RailButton
              label="Search the menu"
              icon={Search01Icon}
              onClick={() => {
                onToggle();
                window.setTimeout(() => document.getElementById(SEARCH_ID)?.focus());
              }}
            />
          </>
        ) : (
          <SearchInput
            id={SEARCH_ID}
            aria-label="Search the menu"
            placeholder="Search"
            value={query}
            onValueChange={setQuery}
            onClear={() => setQuery("")}
          />
        )}
      </div>

      <nav aria-label="Sections" className="ds-scroll mt-8 min-h-0 flex-1 overflow-y-auto overflow-x-hidden px-6 pb-6">
        {sections.length === 0 ? (
          <p role="status" className="m-0 px-5 py-2 text-md leading-md text-text-tertiary">
            No page called “{query.trim()}”.
          </p>
        ) : (
          sections.map((section, i) => (
            <React.Fragment key={i}>
              {/* A labelled section (the Figma's "For you") opens with its caps label, not a line; on the rail a line. */}
              {section.label && !collapsed ? (
                <p className="m-0 px-5 pb-2 pt-8 text-xs font-medium uppercase leading-xs tracking-wide text-text-tertiary">{section.label}</p>
              ) : (
                i > 0 && <Divider className="my-4" />
              )}
              <ul role="list" aria-label={section.label ?? undefined} className="m-0 flex list-none flex-col gap-1 p-0">
                {section.items.map((item) =>
                  item.children?.length ? (
                    <NavGroup key={item.slug} item={item} collapsed={collapsed} searching={searching} />
                  ) : (
                    <NavRow key={item.slug} item={item} collapsed={collapsed} />
                  ),
                )}
              </ul>
            </React.Fragment>
          ))
        )}
      </nav>

      <Footer collapsed={collapsed} bell={bell} />
    </>
  );
}

/** The phone's own bar, as the Creator panel's: the menu, the logo, and the bell, 48 px tall. */
function MobileBar({ bell, onOpenMenu }: { bell: Bell; onOpenMenu: () => void }) {
  return (
    <div className="flex h-[48px] shrink-0 items-center gap-4 border-b border-border bg-bg-page px-6 md:hidden">
      <button type="button" onClick={onOpenMenu} aria-label="Open the menu" aria-haspopup="dialog" className={PHONE_BUTTON}>
        <Icon icon={Menu01Icon} />
      </button>
      <Link
        href={adminHref("")}
        aria-label="IDEEZA Super Admin — Dashboard"
        className="flex min-w-0 flex-1 items-center rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-border-focus"
      >
        <IdeezaLogo height={24} decorative className="shrink-0" />
      </Link>
      <BellButton look="phone" feed={bell} place={BELL_PLACE} />
    </div>
  );
}

/** The sidebar as a drawer over the page below 768 px: the same body, closed by its ✕, the scrim, or
 *  Escape, with focus held inside and handed back to the menu button. */
function SidebarDrawer({ onClose }: { onClose: () => void }) {
  const panelRef = React.useRef<HTMLElement>(null);
  useDialogFocus(true, panelRef);
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-overlay md:hidden">
      <div aria-hidden onClick={onClose} className="absolute inset-0 bg-[var(--color-modal-scrim)]" />
      <aside
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label="Admin navigation"
        className="relative flex h-full w-[var(--layout-sidebar)] max-w-[85vw] flex-col border-r border-border bg-bg-page shadow-3"
      >
        <SidebarBody collapsed={false} onToggle={onClose} onClose={onClose} />
      </aside>
    </div>
  );
}

/** The logo and, beside it, the button that collapses the sidebar (✕ in the drawer). Collapsed, the
 *  mark stands alone and the expand button sits under it, where it can be seen. */
function Brand({ collapsed, onToggle, onClose }: { collapsed: boolean; onToggle: () => void; onClose?: () => void }) {
  if (collapsed) {
    return (
      <div className="flex h-[64px] shrink-0 items-center justify-center border-b border-border px-6">
        <Link
          href={adminHref("")}
          aria-label="IDEEZA Super Admin — Dashboard"
          className="inline-flex size-[44px] items-center justify-center rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-border-focus"
        >
          <IdeezaLogo mark height={26} decorative />
        </Link>
      </div>
    );
  }
  return (
    <div className="flex h-[64px] shrink-0 items-center gap-6 border-b border-border px-10">
      <Link
        href={adminHref("")}
        aria-label="IDEEZA Super Admin — Dashboard"
        className="flex min-w-0 flex-1 items-center rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-border-focus"
      >
        <IdeezaLogo height={28} decorative className="shrink-0" />
      </Link>
      <button
        type="button"
        onClick={onClose ?? onToggle}
        aria-label={onClose ? "Close the menu" : "Collapse sidebar"}
        aria-expanded={onClose ? undefined : true}
        title={onClose ? "Close the menu" : "Collapse sidebar"}
        className="inline-flex size-[40px] shrink-0 items-center justify-center rounded-lg text-text-tertiary outline-none transition-colors duration-fast hover:bg-bg-surface-raised hover:text-text-primary focus-visible:ring-2 focus-visible:ring-border-focus"
      >
        <Icon icon={onClose ? Cancel01Icon : SidebarLeft01Icon} />
      </button>
    </div>
  );
}

/** A control on the collapsed rail (expand, search): bordered and filled, so it reads as one. */
function RailButton({ label, icon, onClick, expanded }: { label: string; icon: IconValue; onClick: () => void; expanded?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      aria-expanded={expanded}
      title={label}
      className="flex h-[40px] w-full items-center justify-center rounded-lg border border-border bg-bg-surface text-text-secondary outline-none transition-colors duration-fast hover:border-border-strong hover:text-text-primary focus-visible:ring-2 focus-visible:ring-border-focus"
    >
      <Icon icon={icon} />
    </button>
  );
}

const ROW =
  "relative flex h-[32px] items-center rounded-md text-md text-text-primary outline-none transition-colors duration-fast focus-visible:ring-2 focus-visible:ring-border-focus";

/** A group whose rows the Figma names (Users, NFT Marketplace, Blockchain Network): its header opens and closes
 *  them, open while you are on one of them or a search keeps them. On the rail its rows show as icons
 *  under a hairline. */
function NavGroup({ item, collapsed, searching }: { item: AdminNavItem; collapsed: boolean; searching: boolean }) {
  const pathname = usePathname();
  const kids = item.children ?? [];
  const inside = kids.some((c) => isOn(pathname, c.slug));
  const [open, setOpen] = React.useState<boolean | null>(null);
  const shown = searching || (open ?? inside);
  const listId = React.useId();
  if (collapsed) {
    return (
      <li className="mt-2 border-t border-border pt-2">
        <ul role="list" aria-label={item.label} className="m-0 flex list-none flex-col gap-1 p-0">
          {kids.map((c) => (
            <NavRow key={c.slug} item={c} collapsed />
          ))}
        </ul>
      </li>
    );
  }
  return (
    <li>
      <button
        type="button"
        aria-expanded={shown}
        aria-controls={listId}
        onClick={() => setOpen(!shown)}
        className={cn(ROW, "w-full gap-6 px-5 text-left font-regular hover:bg-bg-surface-raised")}
      >
        <span aria-hidden className="shrink-0">
          <Icon icon={item.icon} />
        </span>
        <span className="flex-1 truncate">{item.label}</span>
        <span aria-hidden className={cn("shrink-0 text-text-secondary transition-transform duration-fast", shown && "rotate-180")}>
          <Icon icon={ArrowDown01Icon} />
        </span>
      </button>
      {shown && (
        <ul id={listId} role="list" className="m-0 ml-[var(--spacing-9)] mt-1 flex list-none flex-col gap-1 border-l border-border p-0 pl-4">
          {kids.map((c) => (c.children?.length ? <NavSubGroup key={`${c.slug}-group`} item={c} searching={searching} /> : <NavRow key={c.slug} item={c} collapsed={false} />))}
        </ul>
      )}
    </li>
  );
}

/** A row inside a group that opens rows of its own (Finance › Income Sources): its header opens and closes
 *  them, open while you are on one of them or a search keeps them. Its rows have no icon, as the Figma
 *  draws them. On the rail the group's row is one icon that opens its first page. */
function NavSubGroup({ item, searching }: { item: AdminNavItem; searching: boolean }) {
  const pathname = usePathname();
  const kids = item.children ?? [];
  const inside = kids.some((c) => (c.exact ? pathname === adminHref(c.slug) : isOn(pathname, c.slug)));
  const [open, setOpen] = React.useState<boolean | null>(null);
  const shown = searching || (open ?? inside);
  const listId = React.useId();
  return (
    <li>
      <button
        type="button"
        aria-expanded={shown}
        aria-controls={listId}
        onClick={() => setOpen(!shown)}
        className={cn(ROW, "w-full gap-6 px-5 text-left font-regular hover:bg-bg-surface-raised")}
      >
        <span aria-hidden className="shrink-0">
          <Icon icon={item.icon} />
        </span>
        <span className="flex-1 truncate">{item.label}</span>
        <span aria-hidden className={cn("shrink-0 text-text-secondary transition-transform duration-fast", shown && "rotate-180")}>
          <Icon icon={ArrowDown01Icon} />
        </span>
      </button>
      {shown && (
        <ul id={listId} role="list" aria-label={item.label} className="m-0 ml-[var(--spacing-9)] mt-1 flex list-none flex-col gap-1 border-l border-border p-0 pl-4">
          {kids.map((c) => (
            <NavSubRow key={c.slug + (c.exact ? "-exact" : "")} item={c} />
          ))}
        </ul>
      )}
    </li>
  );
}

/** A row of a row's own group: its name alone, lit on its page. */
function NavSubRow({ item }: { item: AdminNavItem }) {
  const pathname = usePathname();
  const on = item.exact ? pathname === adminHref(item.slug) : isOn(pathname, item.slug);
  return (
    <li>
      <Link
        href={adminHref(item.slug)}
        aria-current={on ? "page" : undefined}
        className={cn(ROW, "px-5", on ? "bg-bg-surface-raised font-medium" : "font-regular hover:bg-bg-surface-raised")}
      >
        <span className="flex-1 truncate">{item.label}</span>
      </Link>
    </li>
  );
}

/** A page's row. A row the Figma draws with a chevron but whose rows aren't drawn yet (Finance, Investor…)
 *  opens its page and keeps the chevron. Email carries its unread count, a dot on the rail; Messages gets one when its page is built. */
function NavRow({ item, collapsed }: { item: AdminNavItem; collapsed: boolean }) {
  return item.slug === "email" ? <EmailNavRow item={item} collapsed={collapsed} /> : <PageRow item={item} collapsed={collapsed} count={0} />;
}

/** Email's row counts the Inbox's unread mail (Email's own record), not a sample number. */
function EmailNavRow({ item, collapsed }: { item: AdminNavItem; collapsed: boolean }) {
  const unread = useInboxUnread();
  return <PageRow item={item} collapsed={collapsed} count={unread ?? 0} />;
}

function PageRow({ item, collapsed, count }: { item: AdminNavItem; collapsed: boolean; count: number }) {
  const pathname = usePathname();
  const on = item.exact ? pathname === adminHref(item.slug) : isOn(pathname, item.slug);
  return (
    <li>
      <Link
        href={adminHref(item.slug)}
        aria-current={on ? "page" : undefined}
        aria-label={collapsed || count ? `${item.label}${count ? `, ${count} new` : ""}` : undefined}
        title={collapsed ? item.label : undefined}
        className={cn(
          ROW,
          collapsed ? "justify-center px-0" : "gap-6 px-5",
          on ? "bg-bg-surface-raised font-medium" : "font-regular hover:bg-bg-surface-raised",
        )}
      >
        <span aria-hidden className="shrink-0">
          <Icon icon={item.icon} />
        </span>
        {!collapsed && (
          <span className="flex min-w-0 flex-1 items-center gap-3">
            <span className="truncate">{item.label}</span>
            {item.live && <span aria-hidden className="inline-flex size-[8px] shrink-0 rounded-full bg-[var(--color-icon-error)]" />}
          </span>
        )}
        {!collapsed && item.group && (
          <span aria-hidden className="shrink-0 text-text-secondary">
            <Icon icon={ArrowDown01Icon} />
          </span>
        )}
        {count > 0 &&
          (collapsed ? (
            <span aria-hidden className="absolute right-7 top-2 inline-flex size-[8px] rounded-full bg-bg-brand" />
          ) : (
            <span
              aria-hidden
              className="inline-flex h-[20px] min-w-[20px] shrink-0 items-center justify-center rounded-full bg-bg-brand px-3 text-md font-semibold leading-md tabular-nums text-text-on-brand"
            >
              {count > 99 ? "99+" : count}
            </span>
          ))}
      </Link>
    </li>
  );
}

// The Creator panel's footer buttons: Figma A01 Button, Secondary, icon-only SM (32 px, a 1.5 px edge).
const FOOTER_BUTTON =
  "relative inline-flex size-[32px] shrink-0 items-center justify-center rounded-lg border-[length:var(--border-width-1-5)] border-solid border-[var(--color-button-secondary-border)] bg-[var(--color-button-secondary-bg)] text-text-secondary outline-none transition-colors duration-fast hover:bg-bg-subtle hover:text-text-primary focus-visible:ring-2 focus-visible:ring-border-focus max-md:size-[var(--touch-min)] [@media(pointer:coarse)]:size-[var(--touch-min)]";
const PHONE_BUTTON =
  "relative inline-flex size-[var(--touch-min)] shrink-0 items-center justify-center rounded-lg text-text-secondary outline-none transition-colors duration-fast hover:bg-bg-surface-raised hover:text-text-primary focus-visible:ring-2 focus-visible:ring-border-focus";

/** The account, the wallet, help and the bell, as the Creator panel's footer row; on the rail they
 *  stack, the account last. In the drawer the bell is left out: it is in the phone's bar. */
function Footer({ collapsed, bell: feed }: { collapsed: boolean; bell?: Bell }) {
  const wallet = <WalletButton />;
  const help = (
    <Link href={adminHref(ADMIN_HELP.slug)} aria-label="Help" title="Help" className={FOOTER_BUTTON}>
      <Icon icon={HelpCircleIcon} />
    </Link>
  );
  const bell = feed ? <FooterBell feed={feed} collapsed={collapsed} /> : null;
  return (
    <div className="shrink-0 border-t border-border p-6">
      {collapsed ? (
        <div className="flex flex-col items-center gap-6">
          {wallet}
          {help}
          {bell}
          <AccountMenu collapsed />
        </div>
      ) : (
        // 8 px apart, not the Creator panel's 10: with help beside the wallet and the bell, "Super Admin" fits whole.
        <div data-footer="" className="flex items-center gap-4">
          <AccountMenu collapsed={false} />
          {wallet}
          {help}
          {bell}
        </div>
      )}
    </div>
  );
}

/** The bell and its panel, as the Creator panel's: over the footer, beside the rail when it is folded. */
function FooterBell({ feed, collapsed }: { feed: Bell; collapsed: boolean }) {
  const [open, setOpen] = React.useState<"first" | "panel" | null>(null);
  const buttonRef = React.useRef<HTMLButtonElement>(null);
  const panelRef = React.useRef<HTMLDivElement>(null);
  const frameRef = React.useRef<HTMLElement | null>(null);
  const id = React.useId();
  React.useLayoutEffect(() => {
    frameRef.current = buttonRef.current?.closest<HTMLElement>(collapsed ? "aside" : "[data-footer]") ?? null;
  });
  React.useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      const t = e.target as Element;
      if (!buttonRef.current?.contains(t) && !panelRef.current?.contains(t) && !t.closest?.('[role="menu"]')) setOpen(null);
    };
    document.addEventListener("pointerdown", onDown, true);
    return () => document.removeEventListener("pointerdown", onDown, true);
  }, [open]);
  const close = () => {
    buttonRef.current?.focus({ preventScroll: true });
    setOpen(null);
  };
  const label = feed.hydrated ? bellLabelOf(feed) : "Notifications";
  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        // A keyboard press has no pointer detail: it opens on the first notice, a pointer on the panel.
        onClick={(e) => (open ? close() : setOpen(e.detail === 0 ? "first" : "panel"))}
        aria-haspopup="dialog"
        aria-expanded={!!open}
        aria-controls={open ? id : undefined}
        aria-label={label}
        title={label}
        className={cn(FOOTER_BUTTON, open && "bg-bg-subtle text-text-primary")}
      >
        <Icon icon={Notification03Icon} />
        <BellCount count={feed.unread} className="-right-3 -top-3" />
      </button>
      {open && (
        <FloatingPanel
          id={id}
          role="dialog"
          aria-label="Notifications"
          anchorRef={buttonRef}
          frameRef={frameRef}
          side={collapsed ? "right" : "top"}
          tone="surface"
          panelRef={panelRef}
          initialFocus={open}
          onKeyDown={(e) => onPanelKeyDown(e, panelRef.current, close)}
        >
          <NoticePanelBody feed={feed} variant="rail" place={BELL_PLACE} onPick={() => setOpen(null)} />
        </FloatingPanel>
      )}
    </>
  );
}

/** The Figma's Connect Wallet: this browser's Demo wallet, the one the Creator panel connects. */
function WalletButton() {
  const wallet = useDemoWallet();
  const { openManage } = useWalletRequest();
  const id = wallet ? makerId(wallet.account) : null;
  const connected = !!(wallet && id && wallet.identities[id]?.connected);
  const label = connected && id ? `Wallet ${shortAddress(demoAddress(id))}` : "Connect Wallet";
  return (
    <button type="button" onClick={openManage} aria-label={label} title={label} className={FOOTER_BUTTON}>
      <Icon icon={Wallet01Icon} />
    </button>
  );
}

/** The Figma's account menu: View Profile, Settings, Dark Mode. Its Logout is left out: there is no admin
 *  sign-in in the prototype, so nothing would be signed out. */
function AccountMenu({ collapsed }: { collapsed: boolean }) {
  const { store } = useAdminAccount();
  const { resolvedTheme, setTheme } = useTheme();
  return (
    <Menu
      label="Super Admin"
      align="start"
      items={[
        { id: "profile", label: "View Profile", icon: <Icon icon={UserIcon} size={16} />, href: adminHref(ADMIN_PROFILE.slug) },
        { id: "settings", label: "Settings", icon: <Icon icon={Settings02Icon} size={16} />, href: adminHref(ADMIN_SETTINGS.slug) },
        { id: "dark", label: "Dark Mode", icon: <Icon icon={Moon02Icon} size={16} />, checked: resolvedTheme === "dark", onSelect: () => setTheme(resolvedTheme === "dark" ? "light" : "dark") },
        { id: "creator", label: "Open the Creator panel", icon: <Icon icon={ArrowUpRight01Icon} size={16} />, href: "/", divider: true },
      ]}
      trigger={(props, { open }) => (
        <button
          {...props}
          type="button"
          aria-label="Super Admin — account menu"
          title={collapsed ? "Super Admin — account" : undefined}
          className={cn(
            "flex items-center rounded-lg outline-none transition-colors duration-fast hover:bg-bg-surface-raised focus-visible:ring-2 focus-visible:ring-border-focus",
            collapsed ? "size-[40px] justify-center max-md:size-[var(--touch-min)]" : "min-w-0 flex-1 gap-4 p-2 max-md:min-h-[var(--touch-min)]",
            open && "bg-bg-surface-raised",
          )}
        >
          <Avatar initials="SA" src={store?.profile.photo ?? undefined} size="sm" />
          {!collapsed && <span className="min-w-0 flex-1 truncate text-left text-md font-medium leading-md text-text-primary">Super Admin</span>}
        </button>
      )}
    />
  );
}
