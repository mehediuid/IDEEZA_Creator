// The Super Admin's side menu (Figma Super Admin V2 › Side Menu, 59:12460), in its order and words.
//
// The admin panel is built one page at a time (owner 2026-12-13: "we go one by one, start with the
// Dashboard"). Every row already opens its own address; a page not built yet shows the one quiet
// "comes next" card (app/(admin)/admin/[...section]/page.tsx), so the menu reads and moves as the
// Figma's. A group's rows come with its page: the Figma opens NFT Marketplace and Blockchain Network in
// the Side Menu, Users in its Analythics section (1156:8017: Dashboard, User Management, Orders,
// Projects & Products, Plan & Pricing, AI Credits, Waitlist, Reports) and Service Provider in its own
// (396:69746: Analytics, Service Providers, Documents, Capabilities, Dispute List), so those four list theirs; the other chevrons
// open their page for now. The Figma's "For you" rows were left out (owner 2026-12-13); Tutorial came back
// under its "For you" label once its page was built, then Authority Content (owner 2026-12-22); Tour Guide
// stays out.

import {
  Album02Icon,
  BookOpen01Icon,
  Analytics01Icon,
  BalanceScaleIcon,
  Call02Icon,
  CheckmarkCircle02Icon,
  Coins01Icon,
  CpuIcon,
  CreditCardIcon,
  DashboardSquare01Icon,
  DollarCircleIcon,
  File02Icon,
  Database01Icon,
  Database02Icon,
  Flag01Icon,
  Folder01Icon,
  Folder02Icon,
  HelpCircleIcon,
  HourglassIcon,
  JusticeScale01Icon,
  Invoice01Icon,
  Invoice03Icon,
  LegalDocument01Icon,
  Mail01Icon,
  Message01Icon,
  MoneyBag02Icon,
  MoneySend01Icon,
  News01Icon,
  Notebook01Icon,
  Notification01Icon,
  Payment01Icon,
  ChartLineData01Icon,
  ShoppingBag02Icon,
  ShoppingCart01Icon,
  ShoppingBasket01Icon,
  SlidersVerticalIcon,
  SmileIcon,
  TelegramIcon,
  StarIcon,
  Store01Icon,
  Sun03Icon,
  UserGroupIcon,
  UserIcon,
  UserMultipleIcon,
  Task01Icon,
  LiveStreaming02Icon,
  Clock01Icon,
  AppStoreIcon,
  Calendar03Icon,
  Agreement02Icon,
  Settings02Icon,
  UserListIcon,
  UserMultiple02Icon,
  UserSettings01Icon,
  UserSwitchIcon,
  Wrench01Icon,
  ChartIncreaseIcon,
  Agreement01Icon,
  GiftIcon,
  Layers01Icon,
  Rocket01Icon,
  Share08Icon,
  UserStar01Icon,
  Video01Icon,
} from "@hugeicons/core-free-icons";
import type { IconValue } from "@/components/dashboard/icon";

export type AdminNavItem = {
  label: string;
  /** The page's address under /admin ("" is the Dashboard). */
  slug: string;
  icon: IconValue;
  /** A sample count beside the row, as the Figma draws Messages and Email. */
  count?: number;
  /** A group the Figma draws with a chevron. */
  group?: boolean;
  children?: AdminNavItem[];
  /** Built: the Dashboard and Users › User Analytics, for now. */
  built?: boolean;
  /** The Figma's red dot after the label (Members Manage › Live Activity: people are working now). */
  live?: boolean;
  /** Lit only on its own address, not on the pages under it: Users › User Analytics is /admin/users, the
   *  group's other pages sit under it. */
  exact?: boolean;
};

export const ADMIN_HOME = "/admin";
export const adminHref = (slug: string) => (slug ? `${ADMIN_HOME}/${slug}` : ADMIN_HOME);

/** The menu's sections, split by the Figma's hairlines. */
export const ADMIN_NAV: AdminNavItem[][] = [
  [
    { label: "Dashboard", slug: "", icon: DashboardSquare01Icon, built: true },
    {
      label: "Users",
      slug: "users",
      icon: UserIcon,
      group: true,
      children: [
        { label: "User Analytics", slug: "users", icon: Analytics01Icon, built: true, exact: true },
        { label: "User Management", slug: "users/management", icon: UserListIcon, built: true },
        { label: "Orders", slug: "users/orders", icon: ShoppingCart01Icon, built: true },
        { label: "Projects & Products", slug: "users/projects", icon: Folder01Icon, built: true },
        { label: "Plan & Pricing", slug: "users/plans", icon: CreditCardIcon, built: true },
        // The Figma's Plan & Pricing page holds the AI Credit System too (13869:99102), and its Users
        // list names it "Ai Credits" after Plan & Pricing.
        { label: "AI Credits", slug: "users/credits", icon: Coins01Icon, built: true },
        { label: "Waitlist", slug: "users/waitlist", icon: HourglassIcon },
        { label: "Reports", slug: "users/reports", icon: Flag01Icon, built: true },
      ],
    },
    {
      // The Figma's Service Provider rows (its Side Menu, open on 396:69746 Analythics).
      label: "Service Provider",
      slug: "service-provider",
      icon: UserSettings01Icon,
      group: true,
      children: [
        { label: "Analytics", slug: "service-provider", icon: Analytics01Icon, built: true, exact: true },
        { label: "Service Providers", slug: "service-provider/providers", icon: UserMultiple02Icon, built: true },
        { label: "Documents", slug: "service-provider/documents", icon: File02Icon, built: true },
        { label: "Capabilities", slug: "service-provider/capabilities", icon: Wrench01Icon, built: true },
        { label: "Dispute List", slug: "service-provider/disputes", icon: JusticeScale01Icon, built: true },
      ],
    },
    {
      // The Figma's Investor rows (its Side Menu, open on 2634:60715 Analythics).
      label: "Investor",
      slug: "investor",
      icon: MoneyBag02Icon,
      group: true,
      children: [
        { label: "Analytics", slug: "investor", icon: Analytics01Icon, built: true, exact: true },
        { label: "Contact", slug: "investor/contact", icon: Call02Icon, built: true },
        { label: "Documents", slug: "investor/documents", icon: File02Icon, built: true },
        { label: "News & Update", slug: "investor/news", icon: News01Icon, built: true },
      ],
    },
    {
      // The Figma's Finance rows (its Side Menu, open on 16420:24636 Finance Analytics). Income Sources
      // opens its own rows (7540:130579: Report, Subscriptions, Premium Parts, Service Providers, and the
      // later AI Credits); Payroll opens its three (6083:129740: Payroll, Incr & Promotion, Employee Salaries;
      // Salary Groups Settings sits under Employee Salaries, which stays lit there).
      label: "Finance",
      slug: "finance",
      icon: Invoice01Icon,
      group: true,
      children: [
        { label: "Analytics", slug: "finance", icon: Analytics01Icon, built: true, exact: true },
        { label: "Journal", slug: "finance/journal", icon: Notebook01Icon, built: true },
        { label: "Profit & Loss", slug: "finance/profit-and-loss", icon: ChartLineData01Icon, built: true },
        { label: "Balance Sheet", slug: "finance/balance-sheet", icon: Invoice03Icon, built: true },
        { label: "Trial Balance", slug: "finance/trial-balance", icon: BalanceScaleIcon, built: true },
        { label: "Chart of Accounts", slug: "finance/chart-of-accounts", icon: Folder01Icon, built: true },
        { label: "Payers & Payees", slug: "finance/payers-and-payees", icon: UserSwitchIcon, built: true },
        {
          label: "Income Sources",
          slug: "finance/income-sources",
          icon: DollarCircleIcon,
          group: true,
          children: [
            { label: "Report", slug: "finance/income-sources", icon: Analytics01Icon, built: true, exact: true },
            { label: "Subscriptions", slug: "finance/income-sources/subscriptions", icon: CreditCardIcon, built: true },
            { label: "Premium Parts", slug: "finance/income-sources/premium-parts", icon: CpuIcon, built: true },
            { label: "Service Providers", slug: "finance/income-sources/service-providers", icon: UserGroupIcon, built: true },
            { label: "AI Credits", slug: "finance/income-sources/ai-credits", icon: Coins01Icon, built: true },
          ],
        },
        {
          label: "Payroll",
          slug: "finance/payroll",
          icon: Payment01Icon,
          group: true,
          children: [
            { label: "Payroll", slug: "finance/payroll", icon: Payment01Icon, built: true, exact: true },
            { label: "Incr & Promotion", slug: "finance/payroll/increments", icon: ChartIncreaseIcon, built: true },
            { label: "Employee Salaries", slug: "finance/payroll/salaries", icon: UserListIcon, built: true },
          ],
        },
        { label: "Withdraw Request", slug: "finance/withdraw-requests", icon: MoneySend01Icon, built: true },
      ],
    },
    {
      label: "NFT Marketplace",
      slug: "nft-marketplace",
      icon: Sun03Icon,
      group: true,
      children: [
        { label: "Marketplace", slug: "nft-marketplace/marketplace", icon: Store01Icon, built: true },
        { label: "Purchase History", slug: "nft-marketplace/purchase-history", icon: ShoppingBasket01Icon, built: true },
      ],
    },
    {
      label: "Blockchain Network",
      slug: "blockchain-network",
      icon: Database01Icon,
      group: true,
      children: [
        { label: "Blockchain Network", slug: "blockchain-network/network", icon: Database02Icon, built: true },
        { label: "Collections", slug: "blockchain-network/collections", icon: Album02Icon, built: true },
      ],
    },
    {
      label: "Products",
      slug: "products",
      icon: SlidersVerticalIcon,
      group: true,
      children: [
        { label: "Telegram Bot", slug: "products/telegram-bot", icon: TelegramIcon },
        { label: "Campaign", slug: "products/campaign", icon: Folder02Icon, built: true },
        { label: "Utility Project", slug: "products/utility-project", icon: SlidersVerticalIcon, built: true },
      ],
    },
    {
      label: "Tokens",
      slug: "tokens",
      icon: Coins01Icon,
      group: true,
      children: [
        { label: "Analytics", slug: "tokens", icon: Analytics01Icon, built: true, exact: true },
        { label: "$IDZ Token", slug: "tokens/idz-token", icon: Coins01Icon, built: true },
        { label: "ICO", slug: "tokens/ico", icon: Rocket01Icon, built: true },
        { label: "Private Sale", slug: "tokens/private-sale", icon: Agreement01Icon, built: true },
        { label: "Airdrop", slug: "tokens/airdrop", icon: GiftIcon, built: true },
        { label: "ICO Refer", slug: "tokens/ico-refer", icon: Share08Icon, built: true },
        { label: "Stake", slug: "tokens/stake", icon: Layers01Icon, built: true },
        { label: "Team & Advisors", slug: "tokens/team-advisors", icon: UserStar01Icon, built: true },
      ],
    },
  ],
  [
    {
      label: "Members Manage",
      slug: "members",
      icon: UserGroupIcon,
      group: true,
      children: [
        { label: "Analytics", slug: "members", icon: Analytics01Icon, built: true, exact: true },
        { label: "Members", slug: "members/members", icon: UserMultipleIcon, built: true },
        { label: "Teams", slug: "members/teams", icon: UserGroupIcon, built: true },
        { label: "Tasks", slug: "members/tasks", icon: Task01Icon, built: true },
        { label: "Projects", slug: "members/projects", icon: Folder01Icon, built: true },
        { label: "Live Activity", slug: "members/live", icon: LiveStreaming02Icon, built: true, live: true },
        { label: "Time & Activity", slug: "members/time", icon: Clock01Icon, built: true },
        { label: "Apps & URL", slug: "members/apps", icon: AppStoreIcon, built: true },
        { label: "Leave Request", slug: "members/leave", icon: Calendar03Icon, built: true },
        { label: "Agreement Management", slug: "members/agreements", icon: Agreement02Icon, built: true },
        { label: "Settings", slug: "members/settings", icon: Settings02Icon, built: true },
      ],
    },
  ],
  [
    { label: "Messages", slug: "messages", icon: Message01Icon, count: 15 },
    { label: "Notification", slug: "notification", icon: Notification01Icon, built: true },
    { label: "Email", slug: "email", icon: Mail01Icon, built: true },
    { label: "Career", slug: "career", icon: ShoppingBag02Icon, built: true },
    { label: "Avatars", slug: "avatars", icon: SmileIcon, built: true },
    { label: "Success Story", slug: "success-story", icon: CheckmarkCircle02Icon, built: true },
    { label: "FAQ", slug: "faq", icon: HelpCircleIcon, built: true },
    { label: "Legal", slug: "legal", icon: LegalDocument01Icon, built: true },
    { label: "Blog", slug: "blog", icon: News01Icon, built: true },
    { label: "Feedback", slug: "feedback", icon: StarIcon, built: true },
  ],
  [
    { label: "Tutorial", slug: "tutorial", icon: Video01Icon, built: true },
    { label: "Authority Content", slug: "authority-content", icon: BookOpen01Icon, built: true },
  ],
];

/** A section's caps label, as the Figma draws "For you" over Tutorial (index = ADMIN_NAV's). */
export const ADMIN_NAV_LABELS: readonly (string | null)[] = ADMIN_NAV.map((_, i) => (i === ADMIN_NAV.length - 1 ? "For you" : null));

/** The Figma's help icon (the top bar's ?, in the sidebar's footer here): a page of its own, not a menu row. */
export const ADMIN_HELP: AdminNavItem = { label: "Help", slug: "help", icon: HelpCircleIcon };

/** The Super Admin's own pages, in the account menu at the sidebar's foot (the Figma's View Profile and
 *  Settings), not menu rows. */
export const ADMIN_PROFILE: AdminNavItem = { label: "Profile", slug: "profile", icon: UserIcon, built: true };
export const ADMIN_SETTINGS: AdminNavItem = { label: "Settings", slug: "settings", icon: Settings02Icon, built: true };

/** The row a page's address names, with the group it sits in. */
export function adminItemOf(slug: string): { item: AdminNavItem; parent?: AdminNavItem } | null {
  for (const i of [...ADMIN_NAV.flat(), ADMIN_HELP, ADMIN_PROFILE, ADMIN_SETTINGS]) {
    // A group's first page can share its address (Users › User Analytics is /admin/users): the page wins.
    const child = i.children?.find((c) => c.slug === slug);
    if (child) return { item: child, parent: i };
    if (i.slug === slug) return { item: i };
  }
  return null;
}

/** The rows whose name holds the words searched for, a group kept with the rows of it that match
 *  (or all of them when the group's own name matches). */
export function filterAdminNav(items: AdminNavItem[], query: string): AdminNavItem[] {
  const q = query.trim().toLowerCase();
  if (!q) return items;
  const hit = (i: AdminNavItem) => i.label.toLowerCase().includes(q);
  // A row that matches keeps all of its rows; otherwise only its rows that match (at any depth) show.
  const keep = (i: AdminNavItem): AdminNavItem[] => {
    if (hit(i)) return [i];
    const kids = i.children?.flatMap(keep) ?? [];
    return kids.length ? [{ ...i, children: kids }] : [];
  };
  return items.flatMap(keep);
}
