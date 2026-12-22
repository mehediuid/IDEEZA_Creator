// Where a report came from, in the maker's words. Pure, relative imports
// only (node:test).
//
// Not `document.title`: today's titles don't agree with each other ("IDEEZA —
// PCB Software" beside "Messages · IDEEZA"), and a title names a person in
// Messages. The labels here are the words already on screen: the sidebar's,
// the editors' step names (STEP_LABELS), the project page's tabs.
//
// The pathname gives the page and which record to name; the names come from
// the stores at open time (`namesFor`). Messages never names anyone, and a
// query value is read only when it picks a tab: never `q`, `to` or `as`.

import { settingsPageAt } from "../settings/registry";

const STEP_PAGE: Record<string, string> = {
  pcb: "PCB Design",
  code: "Code",
  "3d": "3D Module",
  three: "3D Module",
  assembly: "Assembly",
  wiring: "Peripheral Wiring",
  preview: "Product Preview",
  brief: "Mint",
};

const PROJECT_TAB: Record<string, string> = {
  media: "Media",
  network: "Network",
  team: "Contributors",
  contributors: "Contributors",
};

const EARN_SECTION: Record<string, string> = {
  sell: "Sell",
  plan: "Business plan",
  money: "Money",
};

/** Finance's pages by their address. */
/** Finance › Payroll's pages, by the address after /admin/finance/payroll/. */
const PAYROLL_PAGES: Record<string, { name: string; route: string }> = {
  "": { name: "", route: "/admin/finance/payroll" },
  increments: { name: "Incr & Promotion", route: "/admin/finance/payroll/increments" },
  salaries: { name: "Employee Salaries", route: "/admin/finance/payroll/salaries" },
  "salaries/groups": { name: "Employee Salaries › Salary Groups Settings", route: "/admin/finance/payroll/salaries/groups" },
};

const INCOME_PAGES: Record<string, string> = {
  subscriptions: "Subscriptions",
  "premium-parts": "Premium Parts",
  "service-providers": "Service Providers",
  "ai-credits": "AI Credits",
};
const FINANCE_PAGES: Record<string, string> = {
  "profit-and-loss": "Profit & Loss",
  "balance-sheet": "Balance Sheet",
  "trial-balance": "Trial Balance",
  "chart-of-accounts": "Chart of Accounts",
  "payers-and-payees": "Payers & Payees",
  "withdraw-requests": "Withdraw Request",
};

export type PageRef = {
  page: string;
  /** The pattern, ids replaced, e.g. "/projects/[id]/products/[productId]". */
  route: string;
  /** Which project to name: an id or a slug, or the active one on the
   *  legacy flat editor routes. */
  project?: { key: string } | { active: true };
  productId?: string;
};

/** The mobile prototype's screens (/m), by their first segment. */
const MOBILE_PAGES: Record<string, string> = {
  "": "Home",
  earn: "Earn Coin",
  ai: "AI",
  messages: "Message",
  profile: "Profile",
  kit: "Shared kit",
  welcome: "Welcome",
  "sign-in": "Sign in",
  "sign-up": "Create account",
  verify: "Verify email",
  reset: "Reset password",
  "signing-in": "Signing you in",
  "add-email": "Add your email",
  link: "Link accounts",
  source: "Where did you hear about IDEEZA?",
  "welcome-map": "Welcome map",
};

/** The web screen a phone screen under /m/projects or /m/ai/chat stands for; null for the rest. */
function mobileTwinOf(rest: string[], search: string): PageRef | null {
  const [a, b, c, d] = rest;
  if (a === "ai" && b === "chat" && c) return { page: "AI chat", route: "/chat/[chatId]" };
  if (a !== "projects" || !b || b === "purchased") return null;
  const project = { key: b };
  if (c === "market") return { page: "Marketplace listing", route: "/marketplace/[id]", project };
  if (c === "preview") return { page: "Project page · Preview as buyer", route: "/projects/[id]", project };
  if (c === "products" && d && new URLSearchParams(search).get("view") === "market") {
    return { page: "Marketplace listing › Product", route: "/marketplace/[id]/products/[productId]", project, productId: d };
  }
  return pageRefFor(`/${rest.map((s) => encodeURIComponent(s)).join("/")}`, search);
}

export function pageRefFor(pathname: string, search = ""): PageRef {
  const parts = pathname.split("?")[0].split("#")[0].split("/").filter(Boolean).map(safeDecode);
  const q = new URLSearchParams(search);
  const [a, b, c, d, e] = parts;

  if (parts.length === 0) return { page: "Home", route: "/" };

  switch (a) {
    case "m": {
      // A phone screen with a web twin reads as that screen, "Mobile › " in front, and names its project and
      // product as the web's does (SET-2): a project, its product, its Earn and mint; the shop screen is the
      // marketplace listing; the AI chat.
      const twin = mobileTwinOf(parts.slice(1), search);
      if (twin) return { ...twin, page: `Mobile › ${twin.page}`, route: `/m${twin.route}` };
      // A screen this table doesn't name yet still reads as itself ("earn-history" → "Earn history").
      const name = MOBILE_PAGES[b ?? ""] ?? (b ? b.charAt(0).toUpperCase() + b.slice(1).replace(/-/g, " ") : "");
      return { page: name ? `Mobile › ${name}` : "Mobile", route: b ? `/m/${b}` : "/m" };
    }
    case "admin": {
      // The Super Admin panel (src/app/(admin)): the Dashboard, then a page per menu row ("purchase-history" →
      // "Purchase history").
      const rest = parts.slice(1);
      // Users › User Analytics has its own page at /admin/users.
      if (rest.length === 1 && rest[0] === "users") return { page: "Super Admin › Users › User Analytics", route: "/admin/users" };
      if (rest.length === 2 && rest[0] === "users" && rest[1] === "management")
        return { page: "Super Admin › Users › User Management", route: "/admin/users/management" };
      // Users › Orders, and one order (/admin/users/orders/ORD-103140) named by its number.
      if (rest.length === 2 && rest[0] === "users" && rest[1] === "orders") return { page: "Super Admin › Users › Orders", route: "/admin/users/orders" };
      if (rest.length === 3 && rest[0] === "users" && rest[1] === "orders")
        return { page: `Super Admin › Users › Orders › ${rest[2]}`, route: "/admin/users/orders/[orderId]" };
      // Users › Projects & Products, a project and one of its products.
      if (rest[0] === "users" && rest[1] === "projects") {
        if (rest.length === 2) return { page: "Super Admin › Users › Projects & Products", route: "/admin/users/projects" };
        if (rest.length === 3) return { page: "Super Admin › Users › Projects & Products › Project", route: "/admin/users/projects/[projectId]" };
        if (rest.length === 5 && rest[3] === "products")
          return { page: "Super Admin › Users › Projects & Products › Product", route: "/admin/users/projects/[projectId]/products/[productId]" };
      }
      // Users › Plan & Pricing (and its Feature management) and Users › AI Credits.
      if (rest[0] === "users" && rest[1] === "plans") {
        if (rest.length === 2) return { page: "Super Admin › Users › Plan & Pricing", route: "/admin/users/plans" };
        if (rest.length === 3 && rest[2] === "features") return { page: "Super Admin › Users › Plan & Pricing › Feature management", route: "/admin/users/plans/features" };
      }
      if (rest.length === 2 && rest[0] === "users" && rest[1] === "credits") return { page: "Super Admin › Users › AI Credits", route: "/admin/users/credits" };
      // Users › Reports (a report's details open over it).
      if (rest.length === 2 && rest[0] === "users" && rest[1] === "reports") return { page: "Super Admin › Users › Reports", route: "/admin/users/reports" };
      // Service Provider › Analytics has its own page at /admin/service-provider.
      if (rest.length === 1 && rest[0] === "service-provider") return { page: "Super Admin › Service Provider › Analytics", route: "/admin/service-provider" };
      // Service Provider › Documents (what was sent opens over it).
      if (rest.length === 2 && rest[0] === "service-provider" && rest[1] === "documents") return { page: "Super Admin › Service Provider › Documents", route: "/admin/service-provider/documents" };
      // Service Provider › Service Providers (a provider's details open over it).
      if (rest.length === 2 && rest[0] === "service-provider" && rest[1] === "providers") return { page: "Super Admin › Service Provider › Service Providers", route: "/admin/service-provider/providers" };
      // Service Provider › Dispute List, and one case on its own page.
      if (rest.length === 2 && rest[0] === "service-provider" && rest[1] === "disputes") return { page: "Super Admin › Service Provider › Dispute List", route: "/admin/service-provider/disputes" };
      if (rest.length === 3 && rest[0] === "service-provider" && rest[1] === "disputes") return { page: "Super Admin › Service Provider › Dispute details", route: "/admin/service-provider/disputes/[caseId]" };
      // Investor › Analytics has its own page at /admin/investor.
      if (rest.length === 1 && rest[0] === "investor") return { page: "Super Admin › Investor › Analytics", route: "/admin/investor" };
      // Finance › Analytics has its own page at /admin/finance.
      if (rest.length === 1 && rest[0] === "finance") return { page: "Super Admin › Finance › Analytics", route: "/admin/finance" };
      // Finance › Journal (an entry's details and the entry forms open over it).
      if (rest.length === 2 && rest[0] === "finance" && rest[1] === "journal") return { page: "Super Admin › Finance › Journal", route: "/admin/finance/journal" };
      // Finance's statements and lists (a ledger, a transaction list or a form opens over them).
      if (rest.length === 2 && rest[0] === "finance") {
        const name = FINANCE_PAGES[rest[1]];
        if (name) return { page: `Super Admin › Finance › ${name}`, route: `/admin/finance/${rest[1]}` };
      }
      // Finance › Payroll: the payslips, Incr & Promotion, Employee Salaries and its Salary Groups Settings.
      if (rest[0] === "finance" && rest[1] === "payroll") {
        const sub = PAYROLL_PAGES[rest.slice(2).join("/")];
        if (sub) return { page: `Super Admin › Finance › Payroll${sub.name ? ` › ${sub.name}` : ""}`, route: sub.route };
      }
      // Finance › Income Sources: the Report, its four pages, and a buyer's or a freelancer's history.
      if (rest[0] === "finance" && rest[1] === "income-sources") {
        if (rest.length === 2) return { page: "Super Admin › Finance › Income Sources › Report", route: "/admin/finance/income-sources" };
        const name = INCOME_PAGES[rest[2]];
        if (name && rest.length === 3) return { page: `Super Admin › Finance › Income Sources › ${name}`, route: `/admin/finance/income-sources/${rest[2]}` };
        if (name && rest.length === 5 && rest[3] === "history")
          return { page: `Super Admin › Finance › Income Sources › ${name} › History`, route: `/admin/finance/income-sources/${rest[2]}/history/[id]` };
      }
      // Investor › Contact and Investor › Documents (details open over them).
      if (rest.length === 2 && rest[0] === "investor" && rest[1] === "contact") return { page: "Super Admin › Investor › Contact", route: "/admin/investor/contact" };
      if (rest.length === 2 && rest[0] === "investor" && rest[1] === "documents") return { page: "Super Admin › Investor › Documents", route: "/admin/investor/documents" };
      // Investor › News & Update: the list, a new update, one update, and editing it.
      if (rest[0] === "investor" && rest[1] === "news") {
        if (rest.length === 2) return { page: "Super Admin › Investor › News & Update", route: "/admin/investor/news" };
        if (rest.length === 3 && rest[2] === "new") return { page: "Super Admin › Investor › News & Update › New update", route: "/admin/investor/news/new" };
        if (rest.length === 3) return { page: "Super Admin › Investor › News & Update › Update", route: "/admin/investor/news/[postId]" };
        if (rest.length === 4 && rest[3] === "edit") return { page: "Super Admin › Investor › News & Update › Edit update", route: "/admin/investor/news/[postId]/edit" };
      }
      // NFT Marketplace › Marketplace and Purchase History (a listing's or a sale's details open over them).
      if (rest.length === 2 && rest[0] === "nft-marketplace" && rest[1] === "marketplace") return { page: "Super Admin › NFT Marketplace › Marketplace", route: "/admin/nft-marketplace/marketplace" };
      if (rest.length === 2 && rest[0] === "nft-marketplace" && rest[1] === "purchase-history")
        return { page: "Super Admin › NFT Marketplace › Purchase History", route: "/admin/nft-marketplace/purchase-history" };
      // Blockchain Network › Blockchain Network (and one network's details) and Collections.
      if (rest[0] === "blockchain-network" && rest[1] === "network") {
        if (rest.length === 2) return { page: "Super Admin › Blockchain Network › Blockchain Network", route: "/admin/blockchain-network/network" };
        if (rest.length === 3) return { page: "Super Admin › Blockchain Network › Blockchain Network details", route: "/admin/blockchain-network/network/[networkId]" };
      }
      if (rest.length === 2 && rest[0] === "blockchain-network" && rest[1] === "collections") return { page: "Super Admin › Blockchain Network › Collections", route: "/admin/blockchain-network/collections" };
      // Products › Campaign (and one campaign's details) and Utility Project.
      if (rest[0] === "products" && rest[1] === "campaign") {
        if (rest.length === 2) return { page: "Super Admin › Products › Campaign", route: "/admin/products/campaign" };
        if (rest.length === 3) return { page: "Super Admin › Products › Presell campaign details", route: "/admin/products/campaign/[campaignId]" };
      }
      if (rest.length === 2 && rest[0] === "products" && rest[1] === "utility-project") return { page: "Super Admin › Products › Utility Project", route: "/admin/products/utility-project" };
      // Tokens: Analytics ("$IDZ Token" in the Figma), $IDZ Token (and a coin's details), ICO (a campaign's
      // details and its Withdraw Phase Payment Token page), Private Sale, Airdrop, ICO Refer, Stake (and a
      // contract's details), Team & Advisors.
      if (rest[0] === "tokens") {
        if (rest.length === 1) return { page: "Super Admin › Tokens › Analytics", route: "/admin/tokens" };
        if (rest[1] === "idz-token") {
          if (rest.length === 2) return { page: "Super Admin › Tokens › $IDZ Token", route: "/admin/tokens/idz-token" };
          if (rest.length === 3) return { page: "Super Admin › Tokens › $IDZ Token › Token Details", route: "/admin/tokens/idz-token/[coinId]" };
        }
        if (rest[1] === "ico") {
          if (rest.length === 2) return { page: "Super Admin › Tokens › ICO", route: "/admin/tokens/ico" };
          if (rest.length === 3) return { page: "Super Admin › Tokens › ICO › Campaign Details", route: "/admin/tokens/ico/[campaignId]" };
          if (rest.length === 4 && rest[3] === "withdraw") return { page: "Super Admin › Tokens › ICO › Withdraw Phase Payment Token", route: "/admin/tokens/ico/[campaignId]/withdraw" };
        }
        if (rest.length === 2 && rest[1] === "private-sale") return { page: "Super Admin › Tokens › Private Sale", route: "/admin/tokens/private-sale" };
        if (rest.length === 2 && rest[1] === "airdrop") return { page: "Super Admin › Tokens › Airdrop", route: "/admin/tokens/airdrop" };
        if (rest.length === 2 && rest[1] === "ico-refer") return { page: "Super Admin › Tokens › ICO Refer", route: "/admin/tokens/ico-refer" };
        if (rest[1] === "stake") {
          if (rest.length === 2) return { page: "Super Admin › Tokens › Stake", route: "/admin/tokens/stake" };
          if (rest.length === 3) return { page: "Super Admin › Tokens › Stake › Stake Details", route: "/admin/tokens/stake/[contractId]" };
        }
        if (rest.length === 2 && rest[1] === "team-advisors") return { page: "Super Admin › Tokens › Team & Advisors", route: "/admin/tokens/team-advisors" };
      }
      // Members Manage: Analytics, Members (a member's profile, activity, calendar, verification), Teams (a
      // team's details), Tasks (a task's details open over it), Projects (a project's details), Live Activity
      // (a member's details), Time & Activity, Apps & URL (a member's apps), Leave Request, Agreement Management, Settings.
      if (rest[0] === "members") {
        const M = "Super Admin › Members Manage";
        if (rest.length === 1) return { page: `${M} › Analytics`, route: "/admin/members" };
        if (rest[1] === "members") {
          if (rest.length === 2) return { page: `${M} › Members`, route: "/admin/members/members" };
          if (rest.length === 3) return { page: `${M} › Members › Profile Details`, route: "/admin/members/members/[memberId]" };
          if (rest.length === 4 && rest[3] === "activity") return { page: `${M} › Members › Activity Details`, route: "/admin/members/members/[memberId]/activity" };
          if (rest.length === 4 && rest[3] === "calendar") return { page: `${M} › Members › Activity Calendar View`, route: "/admin/members/members/[memberId]/calendar" };
          if (rest.length === 4 && rest[3] === "verification") return { page: `${M} › Members › Review Verification`, route: "/admin/members/members/[memberId]/verification" };
        }
        if (rest[1] === "teams") {
          if (rest.length === 2) return { page: `${M} › Teams`, route: "/admin/members/teams" };
          if (rest.length === 3) return { page: `${M} › Teams › Team Details`, route: "/admin/members/teams/[teamId]" };
        }
        if (rest.length === 2 && rest[1] === "tasks") return { page: `${M} › Tasks`, route: "/admin/members/tasks" };
        if (rest[1] === "projects") {
          if (rest.length === 2) return { page: `${M} › Projects`, route: "/admin/members/projects" };
          if (rest.length === 3) return { page: `${M} › Projects › Project Details`, route: "/admin/members/projects/[projectId]" };
        }
        if (rest[1] === "live") {
          if (rest.length === 2) return { page: `${M} › Live Activity`, route: "/admin/members/live" };
          if (rest.length === 3) return { page: `${M} › Live Activity › Details`, route: "/admin/members/live/[memberId]" };
        }
        if (rest.length === 2 && rest[1] === "time") return { page: `${M} › Time & Activity`, route: "/admin/members/time" };
        if (rest[1] === "apps") {
          if (rest.length === 2) return { page: `${M} › Apps & URL › Members List`, route: "/admin/members/apps" };
          if (rest.length === 3) return { page: `${M} › Apps & URL`, route: "/admin/members/apps/[memberId]" };
        }
        if (rest.length === 2 && rest[1] === "leave") return { page: `${M} › Leave Request`, route: "/admin/members/leave" };
        if (rest[1] === "agreements") {
          if (rest.length === 2) return { page: `${M} › Agreement Management`, route: "/admin/members/agreements" };
          if (rest.length === 3) return { page: `${M} › Agreement Management › Requirement details`, route: "/admin/members/agreements/[requirementId]" };
        }
        if (rest[1] === "settings") {
          if (rest.length === 2) return { page: `${M} › Setting`, route: "/admin/members/settings" };
          if (rest.length === 3 && rest[2] === "activity") return { page: `${M} › Setting › Activity Setting`, route: "/admin/members/settings/activity" };
          if (rest.length === 3 && rest[2] === "tracking") return { page: `${M} › Setting › Tracking Individual Member`, route: "/admin/members/settings/tracking" };
          if (rest.length === 4 && rest[2] === "tracking") return { page: `${M} › Setting › Tracking Individual Member › Settings`, route: "/admin/members/settings/tracking/[memberId]" };
        }
      }
      // Service Provider › Capabilities (a capability's details open over it).
      if (rest.length === 2 && rest[0] === "service-provider" && rest[1] === "capabilities") return { page: "Super Admin › Service Provider › Capabilities", route: "/admin/service-provider/capabilities" };
      const last = rest[rest.length - 1];
      // The last group: Notification, Email, Career, Avatars, Success Story, FAQ, Legal, Blog, Feedback.
      {
        const A = "Super Admin";
        const one: Record<string, string> = { notification: "Notification", email: "Email", career: "Career", avatars: "Avatars", faq: "FAQ", feedback: "Feedback", profile: "Profile", settings: "Settings" };
        if (rest.length === 1 && one[rest[0]]) return { page: `${A} › ${one[rest[0]]}`, route: `/admin/${rest[0]}` };
        if (rest[0] === "success-story") {
          if (rest.length === 1) return { page: `${A} › Success Story`, route: "/admin/success-story" };
          if (rest[1] === "new") return { page: `${A} › Success Story › New Story`, route: "/admin/success-story/new" };
          if (rest.length === 2) return { page: `${A} › Success Story › Story details`, route: "/admin/success-story/[storyId]" };
          if (rest[2] === "edit") return { page: `${A} › Success Story › Edit story`, route: "/admin/success-story/[storyId]/edit" };
        }
        if (rest[0] === "tutorial") {
          if (rest.length === 1) return { page: `${A} › Tutorial`, route: "/admin/tutorial" };
          if (rest[1] === "new") return { page: `${A} › Tutorial › Add New Tutorial`, route: "/admin/tutorial/new" };
          if (rest.length === 2) return { page: `${A} › Tutorial › View`, route: "/admin/tutorial/[tutorialId]" };
          if (rest[2] === "edit") return { page: `${A} › Tutorial › Edit Tutorial`, route: "/admin/tutorial/[tutorialId]/edit" };
        }
        if (rest[0] === "authority-content") {
          if (rest.length === 1) return { page: `${A} › Authority Content`, route: "/admin/authority-content" };
          if (rest.length === 2) return { page: `${A} › Authority Content › View`, route: "/admin/authority-content/[contentId]" };
        }
        if (rest[0] === "legal") {
          if (rest.length === 1) return { page: `${A} › Legal`, route: "/admin/legal" };
          if (rest.length === 2) return { page: `${A} › Legal › Agreement`, route: "/admin/legal/[agreementId]" };
        }
        if (rest[0] === "blog") {
          if (rest.length === 1) return { page: `${A} › Blog`, route: "/admin/blog" };
          if (rest[1] === "new") return { page: `${A} › Blog › Create New Blog`, route: "/admin/blog/new" };
          if (rest.length === 2) return { page: `${A} › Blog › Blog preview`, route: "/admin/blog/[blogId]" };
          if (rest[2] === "edit") return { page: `${A} › Blog › Edit blog`, route: "/admin/blog/[blogId]/edit" };
        }
      }
      const name = last ? last.charAt(0).toUpperCase() + last.slice(1).replace(/-/g, " ") : "Dashboard";
      return { page: `Super Admin › ${name}`, route: rest.length ? "/admin/[...section]" : "/admin" };
    }
    case "history":
      return { page: q.get("tab") === "builds" ? "History · Builds" : "History", route: "/history" };
    case "chat":
      return { page: "AI chat", route: "/chat/[chatId]" };
    case "ai":
      // The AI workspace (owner 2026-12-03): every new idea is drawn, built and changed here.
      return { page: "IDEEZA AI", route: "/ai/[chatId]" };
    case "build":
      return c === "brief"
        ? { page: "Mint", route: "/build/[jobId]/brief" }
        : { page: "Build", route: "/build/[jobId]" };
    case "projects": {
      if (!b) return { page: "My projects", route: "/projects" };
      const project = { key: b };
      if (c === "products" && d) {
        return { page: "Product page", route: "/projects/[id]/products/[productId]", project, productId: d };
      }
      if (c === "earn") {
        if (!d) return { page: "Earn", route: "/projects/[id]/earn", project };
        if (d === "mint") return { page: "Mint", route: "/projects/[id]/earn/mint", project };
        const section = EARN_SECTION[d];
        return { page: section ? `Earn › ${section}` : "Earn", route: "/projects/[id]/earn/[section]", project };
      }
      if (c === "business-plan") return { page: "Earn › Business plan", route: "/projects/[id]/business-plan", project };
      if (c === "network") return { page: "Connection map", route: "/projects/[id]/network", project };
      const tab = PROJECT_TAB[q.get("tab") ?? ""];
      return { page: tab ? `Project page › ${tab}` : "Project page", route: "/projects/[id]", project };
    }
    case "project": {
      if (!b) break;
      const project = { key: b };
      if (c === "products" && d && e) {
        const step = STEP_PAGE[e];
        if (step) return { page: step, route: "/project/[projectSlug]/products/[productId]/[step]", project, productId: d };
      }
      if (c && !d) {
        const step = STEP_PAGE[c];
        if (step) return { page: step, route: "/project/[projectSlug]/[step]", project };
      }
      break;
    }
    case "pcb":
    case "code":
    case "3d":
    case "wiring":
    case "preview":
    case "brief":
      if (!b) return { page: STEP_PAGE[a], route: `/${a}`, project: { active: true } };
      break;
    case "marketplace": {
      if (!b) {
        const tab = q.get("tab");
        return {
          page: tab === "sold" ? "Explore marketplace › Sold" : tab === "purchased" ? "Explore marketplace › Bought" : "Explore marketplace",
          route: "/marketplace",
        };
      }
      const project = { key: b };
      if (c === "products" && d) {
        return { page: "Marketplace listing › Product", route: "/marketplace/[id]/products/[productId]", project, productId: d };
      }
      return { page: "Marketplace listing", route: "/marketplace/[id]", project };
    }
    case "innovations":
      if (!b) return { page: "Innovations", route: "/innovations" };
      return c === "products"
        ? { page: "Innovations post › Product", route: "/innovations/[slug]/products/[productId]" }
        : { page: "Innovations post", route: "/innovations/[slug]" };
    case "messages":
      return { page: "Messages", route: b ? (b === "new" ? "/messages/new" : "/messages/[conversationId]") : "/messages" };
    case "blog":
      if (!b) return { page: "Blog", route: "/blog" };
      if (b === "new") return { page: "Blog › Create new blog", route: "/blog/new" };
      if (c === "edit") return { page: "Blog › Edit blog", route: "/blog/[slug]/edit" };
      if (c === "preview") return { page: "Blog › Blog preview", route: "/blog/[slug]/preview" };
      if (c === "read") return { page: "Blog › Reader view", route: "/blog/[slug]/read" };
      return { page: "Blog › Blog details", route: "/blog/[slug]" };
    case "settings": {
      const at = settingsPageAt(`/${parts.join("/")}`);
      const label = at ? (at.id === "home" ? "Settings" : `Settings › ${at.label}`) : "Settings";
      const base = at?.href ?? "/settings";
      // One level under a settings page is a step of it (Checkout, an
      // invoice, Tax residence); an id below that is never read.
      const sub = at && at.id !== "home" ? parts[base.split("/").length - 1] : undefined;
      if (!sub) return { page: label, route: base };
      return sub === "invoice"
        ? { page: `${label} › Invoice`, route: `${base}/invoice/[orderId]` }
        : { page: `${label} › ${humanize(sub)}`, route: `${base}/${sub}` };
    }
    case "landing":
      if (!b) return { page: "Landing page", route: "/landing" };
      break;
    case "pricing":
      if (!b) return { page: "Pricing", route: "/pricing" };
      break;
    case "hackathons":
      // /hackathons is the main hackathon's page; /hackathons/all lists every hackathon.
      if (b === "all") return { page: "Hackathons", route: "/hackathons/all" };
      return b ? { page: "Hackathon", route: "/hackathons/[slug]" } : { page: "Hackathon", route: "/hackathons" };
    case "events":
      return b ? { page: "Event", route: "/events/[slug]" } : { page: "Events", route: "/events" };
    case "freelance": {
      // Freelance hiring: Job Posts · Orders · Payments and what sits under them.
      if (!b) return { page: "Freelance › Job Posts", route: "/freelance" };
      if (b === "orders") {
        if (!c) return { page: "Freelance › Orders", route: "/freelance/orders" };
        return d === "details"
          ? { page: "Freelance › Order details", route: "/freelance/orders/[id]/details" }
          : { page: "Freelance › Order", route: "/freelance/orders/[id]" };
      }
      if (b === "payments") return { page: "Freelance › Payments", route: "/freelance/payments" };
      if (b === "jobs" && c === "new") return { page: "Freelance › Post a Job", route: "/freelance/jobs/new" };
      if (b === "jobs" && c) {
        if (d === "edit") return { page: "Freelance › Edit Job", route: "/freelance/jobs/[id]/edit" };
        if (d === "freelancers") return { page: "Freelance › Browse Freelancers", route: "/freelance/jobs/[id]/freelancers" };
        if (d === "proposals" && e) return { page: "Freelance › Proposal", route: "/freelance/jobs/[id]/proposals/[pid]" };
        if (d === "hire" && e) return { page: "Freelance › Payment method", route: "/freelance/jobs/[id]/hire/[pid]" };
        if (d === "offer") return { page: "Freelance › Payment method", route: "/freelance/jobs/[id]/offer" };
        return { page: "Freelance › Job details", route: "/freelance/jobs/[id]" };
      }
      break;
    }
    case "manufacturing": {
      // Send to Manufacture (plan PtdgLH9oLasNaaMdcNmaQP): the Manufacturing page and what sits under it.
      if (!b) return { page: "Manufacturing", route: "/manufacturing" };
      if (b === "drafts" && c) {
        if (d === "pcb" && e) return { page: "Manufacturing › PCB Details", route: "/manufacturing/drafts/[id]/pcb/[partId]" };
        if (d === "3d" && e) return { page: "Manufacturing › 3D Details", route: "/manufacturing/drafts/[id]/3d/[partId]" };
        if (d === "manufacturers") return { page: "Manufacturing › Select Manufacturer", route: "/manufacturing/drafts/[id]/manufacturers" };
        if (d === "compare") return { page: "Manufacturing › Compare manufacturers", route: "/manufacturing/drafts/[id]/compare" };
        if (d === "request") return { page: "Manufacturing › Request Quote", route: "/manufacturing/drafts/[id]/request" };
        return { page: "Manufacturing › Manufacturing Details", route: "/manufacturing/drafts/[id]" };
      }
      if (b === "quotes" && c) return { page: "Manufacturing › Quotes", route: "/manufacturing/quotes/[draftId]" };
      if (b === "checkout" && c) return { page: "Manufacturing › Secure Checkout", route: "/manufacturing/checkout/[quoteId]" };
      if (b === "orders" && c)
        return d === "dispute"
          ? { page: "Manufacturing › Dispute Center", route: "/manufacturing/orders/[id]/dispute" }
          : { page: "Manufacturing › Order", route: "/manufacturing/orders/[id]" };
      break;
    }
    case "notifications":
      return { page: "Notifications", route: "/notifications" };
    case "balance":
      return b === "buy" ? { page: "Balance › Buy IDZ", route: "/balance/buy" } : { page: "Balance", route: "/balance" };
    case "sign-in":
      return { page: "Sign in", route: "/sign-in" };
    case "sign-up":
      if (b === "check-email") return { page: "Sign up › Check your email", route: "/sign-up/check-email" };
      if (b === "welcome") return { page: "Sign up › Welcome", route: "/sign-up/welcome" };
      return { page: "Sign up", route: "/sign-up" };
    case "tutorials":
      if (!b) return { page: "Tutorials", route: "/tutorials" };
      return c
        ? { page: `Tutorials › ${humanize(b)} › ${humanize(c)}`, route: "/tutorials/[category]/[topic]" }
        : { page: `Tutorials › ${humanize(b)}`, route: "/tutorials/[category]" };
    case "creators":
      // Never the person's name: a profile is "yours" or "a creator's".
      return b === "me"
        ? { page: "Your profile", route: "/creators/me" }
        : { page: "Creator profile", route: "/creators/[handle]" };
    case "parts":
      if (!b) return { page: "Parts & agile module", route: "/parts" };
      return b === "new"
        ? { page: "Parts › New package", route: "/parts/new" }
        : { page: "Parts › Part details", route: "/parts/[id]" };
    default:
      break;
  }
  return { page: "Page not found", route: "(unknown)" };
}

/** "tax-residence" → "Tax residence": a slug said in words. */
function humanize(slug: string): string {
  const words = slug.replace(/[-_]+/g, " ").trim();
  return words ? words.charAt(0).toUpperCase() + words.slice(1) : slug;
}

function safeDecode(s: string): string {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
}

type ProjectLike = {
  id: string;
  slug: string;
  name: string;
  productName: string;
  products?: readonly { id: string; name: string }[];
};

/** The project and product the page is about, by name. A project that isn't
 *  in this browser (a marketplace listing of someone else's) gets no name
 *  rather than its id. */
export function namesFor(
  ref: PageRef,
  projects: readonly ProjectLike[],
  activeProjectId: string | null,
): { project?: string; product?: string } {
  if (!ref.project) return {};
  const p =
    "active" in ref.project
      ? projects.find((x) => x.id === activeProjectId)
      : (projects.find((x) => x.id === (ref.project as { key: string }).key) ??
        projects.find((x) => x.slug === (ref.project as { key: string }).key));
  if (!p) return {};
  const out: { project?: string; product?: string } = { project: p.name || undefined };
  if (ref.productId) {
    const row = p.products?.find((x) => x.id === ref.productId);
    const name = row?.name || (ref.productId === "p1" ? p.productName : "");
    if (name) out.product = name;
  }
  return out;
}

/** "Chrome 141" and "macOS" from a user-agent string. Major version only and
 *  no OS version, which user-agent strings freeze anyway. Only this result is
 *  kept, never the raw string. */
export function deviceOf(ua: string, touchPoints = 0): { browser: string; os: string } {
  const v = (re: RegExp) => re.exec(ua)?.[1];
  let browser = "Other browser";
  const edge = v(/Edg(?:A|iOS)?\/(\d+)/);
  const opera = v(/OPR\/(\d+)/);
  const firefox = v(/(?:Firefox|FxiOS)\/(\d+)/);
  const chrome = v(/(?:Chrome|CriOS)\/(\d+)/);
  const safari = /Safari\//.test(ua) ? v(/Version\/(\d+)/) : undefined;
  if (edge) browser = `Edge ${edge}`;
  else if (opera) browser = `Opera ${opera}`;
  else if (firefox) browser = `Firefox ${firefox}`;
  else if (chrome) browser = `Chrome ${chrome}`;
  else if (safari) browser = `Safari ${safari}`;

  let os = "Other";
  if (/iPhone|iPod/.test(ua)) os = "iOS";
  else if (/iPad/.test(ua) || (/Macintosh/.test(ua) && touchPoints > 1)) os = "iPadOS";
  else if (/Android/.test(ua)) os = "Android";
  else if (/CrOS/.test(ua)) os = "ChromeOS";
  else if (/Windows/.test(ua)) os = "Windows";
  else if (/Mac OS X|Macintosh/.test(ua)) os = "macOS";
  else if (/Linux/.test(ua)) os = "Linux";
  return { browser, os };
}

/** "PCB Design · Smart Lamp › Main board": the place, as the dialog shows it. */
export function placeLine(ctx: { page: string; project?: string; product?: string }): string {
  const where = [ctx.project, ctx.product].filter(Boolean).join(" › ");
  return where ? `${ctx.page} · ${where}` : ctx.page;
}
