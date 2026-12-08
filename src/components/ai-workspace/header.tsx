"use client";

// The AI workspace's header: the dev flow's top bar (s2, s3), as the panel's
// head (on the page colour, a hairline under it), with DS buttons and the DS
// menu. One line (owner 2026-12-05: the ring and the status line are "not
// needed here"; the build's facts moved up to give the work the room):
//
//   [tile] Name ▾ / Product ▾  Built in … · waited … for you · Steps and costs     (n need you) [Download] [Save → Publish]
//
//   · the build's facts, quiet: how long it took and waited (#3), then Steps and
//     costs, which lists every step and what it cost (#21);
//   · "n need you" as info, not a button (owner 2026-12-05: every product's on
//     All products, the product's own inside one; needs.ts), then the buttons,
//     ONE primary (#20): Save, then Publish (#10, #13).
//
// Not here (owner 2026-12-05): the quality — each change is drawn at the quality
// picked in the chat box, so one quality for the run says nothing; what was
// spent — each IDEEZA AI turn says what it used, the total is in Steps and
// costs; your credits and Buy credits — the account menu has them, and the chat
// box warns when they run low or out.
//
// Below 768 the buttons go under the name and the facts. All products shows only
// what is about the whole run (s2).

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AiMagicIcon, ArrowDown01Icon, Download04Icon, HandIcon, Moon02Icon, SlidersHorizontalIcon, Sun03Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Badge, Button, IconButton, Menu, buttonVariants, linkVariants } from "@/components/ideeza";
import { SaveStep } from "@/components/create/save-step";
import { PublishDialog } from "@/components/projects/details/publish-dialog";
import { useStatusOf } from "@/components/projects/saved-dialog";
import { useProjectBrief } from "@/lib/brief/project-brief";
import { publishOptionsOf } from "@/lib/manual/earn-route";
import type { ManualProject } from "@/lib/manual/projects";
import { builtInOf, runNameOf } from "@/lib/ai-run/status";
import { useManualProjects } from "@/lib/manual/projects";
import { useAiRuns } from "@/lib/ai-run/store";
import { useCreateHistory } from "@/lib/create/history";
import { cn } from "@/lib/utils";
import { useTheme } from "@/components/theme-provider";
import type { IssueRow } from "@/lib/ai-run/status";
import type { TabKey } from "@/lib/ai-run/store";
import type { Run } from "./use-run";
import { SHOW } from "./view";
import { PieceTabs } from "./piece-tabs";
import { waitsOnYou } from "./sliders-drawer";
import { needsWordsOf } from "./needs";
import { downloadAllFiles, fileRowsOf, readyCount } from "./downloads";
import { HAND_BAR_ID, useHandEdit } from "./hand-edit";

export function WorkspaceHeader({
  r,
  productId,
  onProduct,
  onSteps,
  tab,
  onTab,
  onSliders,
  onIssue,
}: {
  r: Run;
  /** "all" or a product id. */
  productId: string;
  onProduct: (id: string) => void;
  onSteps: () => void;
  /** The agent view (D2): the piece in view, picked from the header's tabs. */
  tab?: TabKey;
  onTab?: (tab: TabKey) => void;
  /** The sliders (D1): Steps and costs, Versions and Issues in a drawer. */
  onSliders?: () => void;
  /** A tab's warning pressed: its explanation in the conversation, its piece in the chat box. */
  onIssue?: (row: IssueRow, tab: TabKey) => void;
}) {
  const [saving, setSaving] = React.useState(false);
  const { resolvedTheme, setTheme } = useTheme();
  const handEditing = !!useHandEdit()?.editing;
  const info = r.flow.saveInfo;
  const saved = info?.mode.kind === "saved" ? info.mode.project : null;
  const many = r.products.length > 1;
  const name = saved?.name || (many ? r.chat?.title : r.products[0]?.name) || r.chat?.title || "Your idea";
  const current = productId === "all" ? null : r.products.find((p) => p.id === productId);
  // Built once = it stays saveable: a change that redoes pieces holds Save a moment, never hides it (review
  // 2026-12-06: Save vanished while a change ran).
  const builtOnce = (r.run?.versions ?? []).length > 0;
  const ready = (r.stage === "done" || builtOnce) && !!r.job && r.job.status !== "failed";
  const busy = r.stage !== "done";
  const tile = (current ?? r.products[0])?.imageUrl;
  const router = useRouter();
  const runs = useAiRuns();
  const { chats, builds } = useCreateHistory();
  const { projects } = useManualProjects();
  // The dev flow's "Name ▾": your other AI runs, newest first, then History for the rest.
  const recent = React.useMemo(
    () =>
      chats
        .filter((c) => runs[c.id])
        .sort((a, b) => b.updatedAt - a.updatedAt)
        .slice(0, 6),
    [chats, runs],
  );
  const chatId = r.chat?.id;
  const otherName = (id: string, title: string) => {
    const job = builds.filter((b) => b.chatId === id).sort((a, b) => b.updatedAt - a.updatedAt)[0] ?? null;
    const savedName = job?.projectId ? projects.find((p) => p.id === job.projectId)?.name : undefined;
    return runNameOf({ chatTitle: title, job, savedName });
  };
  // What is about one product (Download, its count) shows once a product is in view; All products shows only the run's own (s2).
  const one = !many || productId !== "all";
  const inView = one ? (current ?? r.products[0]) : null;
  const built = builtInOf(r.job, r.run);
  const job = r.job;
  const booked = inView?.booked;
  const waitsOnPower = (inView?.openQuestions ?? 0) > 0;
  const files = React.useMemo(() => (job && booked ? fileRowsOf(job, booked, waitsOnPower) : []), [job, booked, waitsOnPower]);
  const readyFiles = readyCount(files);
  const [zipping, setZipping] = React.useState<"idle" | "busy" | "partial">("idle");
  const [publishing, setPublishing] = React.useState(false);
  const downloadLabel =
    readyFiles === 0 ? "Download: nothing is ready yet" : `Download ${readyFiles} ${readyFiles === 1 ? "file" : "files"} as a .zip`;
  const download = async () => {
    if (!inView?.booked || zipping === "busy") return;
    setZipping("busy");
    const whole = await downloadAllFiles(files, inView.booked);
    setZipping(whole ? "idle" : "partial");
  };
  // The dev flow's "1 needs you", as plain info, not a button (owner 2026-12-05): on All products every product's
  // questions and issues; inside a product only its own — the card above the composer is where they are acted on.
  const inScope = <T extends { productId: string }>(list: T[]) => (one && many ? list.filter((x) => x.productId === productId) : list);
  const asks = inScope(r.open).length;
  const needs = asks + inScope(r.openIssues).length;
  const needsInfo =
    needs > 0 ? (
      <Badge tone={asks > 0 ? "brand" : "warning"} icon={<Icon icon={HandIcon} size={12} />}>
        {needsWordsOf(needs)}
      </Badge>
    ) : null;
  // ONE primary (#20): Save, then Publish.
  const next = saved ? (
    <PublishButton project={saved} primary busy={busy} onOpen={() => setPublishing(true)} />
  ) : ready && info ? (
    <Button
      size="sm"
      className={BAR_BUTTON}
      aria-haspopup="dialog"
      disabled={busy}
      title={busy ? "Save waits until the change finishes." : undefined}
      onClick={() => setSaving(true)}
    >
      Save
    </Button>
  ) : null;

  return (
    <header
      className={cn(
        // A phone: the name and the buttons on the first line, the build's facts under it (review 2026-12-06: three
        // lines of header left the work little room). From 768 one line: name, facts, buttons. Compact (owner
        // 2026-12-08: "the top bar as small as it can be"): 40 px, every control the DS small size.
        "grid min-h-[40px] shrink-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-6 gap-y-1 border-b border-solid border-border bg-bg-page px-6 py-1 md:gap-x-8 md:px-6",
        // The agent view (D2): the piece tabs sit between the name and the buttons, as the dev screen's one row, as long
        // as the bar is 880 px wide (a 1024 screen with the app's sidebar folded; owner 2026-12-08: at about 1020 it went
        // to two lines). It reads its own width, not the screen's: the app's sidebar open or folded changes it. Narrower,
        // the tabs get a row of their own under them, so they never run into the buttons.
        SHOW.headerFacts || handEditing
          ? "[grid-template-areas:'name_actions'_'facts_facts'] md:[grid-template-areas:'name_actions']"
          : "[grid-template-areas:'name_actions'_'tabs_tabs'] [@container(min-width:880px)]:grid-cols-[auto_minmax(0,1fr)_auto] [@container(min-width:880px)]:[grid-template-areas:'name_tabs_actions']",
      )}
    >
      <div className="flex min-w-0 flex-wrap items-center gap-x-8 gap-y-1 [grid-area:name] md:contents">
        <div className="flex min-w-0 flex-wrap items-center gap-x-8 gap-y-1 md:[grid-area:name]">
          <div className="flex min-w-0 items-center gap-x-4">
            {/* The idea's tile, as the dev flow's: its concept once drawn, else the AI mark. */}
            <span
              aria-hidden
              className="hidden size-[28px] shrink-0 items-center justify-center overflow-hidden rounded-md bg-bg-brand-subtle text-[var(--color-icon-brand)] md:inline-flex"
            >
              {tile ? (
                // eslint-disable-next-line @next/next/no-img-element -- our own image route
                <img src={tile} alt="" className="block h-full w-full object-cover" />
              ) : (
                <Icon icon={AiMagicIcon} size={16} />
              )}
            </span>
            <div className="flex min-w-0 items-center gap-x-2">
              <h1 className="flex min-w-0">
                {/* While a piece is edited by hand nothing up here leads away from it (owner 2026-12-06: that one piece's
                  work is done in the canvas and saved): the run's name and the product only, as words. */}
                {handEditing ? (
                  <span className="truncate text-md font-semibold leading-md text-text-primary">{name}</span>
                ) : (
                <Menu
                  label="Your AI runs"
                  items={[
                    ...recent.map((c) => ({
                      id: c.id,
                      // The same name History gives it (runNameOf): saved project, else its product, else the idea.
                      label: c.id === chatId ? name : otherName(c.id, c.title),
                      selected: c.id === chatId,
                      onSelect: () => {
                        if (c.id !== chatId) router.push(`/ai/${c.id}`);
                      },
                    })),
                    { id: "history", label: "See all in History", onSelect: () => router.push("/history") },
                  ]}
                  trigger={(t) => (
                    <button
                      type="button"
                      {...t}
                      aria-label={`${name}: switch to another AI run`}
                      className="-mx-2 -my-1 inline-flex min-w-0 items-center gap-2 rounded-md px-2 py-1 text-md font-semibold leading-md text-text-primary outline-none transition-colors duration-fast hover:bg-bg-subtle focus-visible:ring-2 focus-visible:ring-border-focus"
                    >
                      <span className="truncate">{name}</span>
                      <Icon icon={ArrowDown01Icon} size={14} className="shrink-0 text-[var(--color-icon-secondary)]" />
                    </button>
                  )}
                />
                )}
              </h1>
              {many && (
                <>
                  <span aria-hidden className="text-sm text-text-tertiary">
                    /
                  </span>
                  {handEditing ? (
                    <span className="min-w-0 max-w-[240px] truncate text-sm font-medium leading-sm text-text-secondary">
                      {current?.name ?? "All products"}
                    </span>
                  ) : (
                  <Menu
                    label="Products"
                    items={[
                      {
                        id: "all",
                        label: "All products",
                        selected: productId === "all",
                        onSelect: () => onProduct("all"),
                      },
                      ...r.products.map((p) => ({
                        id: p.id,
                        label: p.name,
                        selected: p.id === productId,
                        onSelect: () => onProduct(p.id),
                      })),
                    ]}
                    trigger={(t) => (
                      <button
                        type="button"
                        {...t}
                        className={cn(buttonVariants({ hierarchy: "ghost", size: "sm" }), "-my-2 min-w-0 max-w-[240px] shrink-0")}
                      >
                        <span className="truncate">{current?.name ?? "All products"}</span>
                        <Icon icon={ArrowDown01Icon} size={14} />
                      </button>
                    )}
                  />
                  )}
                </>
              )}
            </div>
          </div>
          {/* This build's facts, quiet, on the top line (owner 2026-12-05: the ring and the status line went — "not
            needed here" — and these moved up, so the header is one line): how long it took and waited, then Steps
            and costs, which lists every step and what it cost (#3 #21). */}
          {SHOW.headerFacts && r.job && (
            <p className="hidden min-w-0 flex-wrap items-baseline gap-x-3 gap-y-1 text-sm leading-sm text-text-tertiary tabular-nums md:flex">
              {built && <span>{built}</span>}
              {built && <Dot />}
              <button type="button" aria-haspopup="dialog" onClick={onSteps} className={linkVariants({ size: "sm" })}>
                Steps and costs
              </button>
            </p>
          )}
        </div>
      </div>
      {/* A phone: the facts on a line of their own under the name and the buttons. */}
      {SHOW.headerFacts && r.job && (
        <p className="flex min-w-0 flex-wrap items-baseline gap-x-3 text-sm leading-sm text-text-tertiary tabular-nums [grid-area:facts] md:hidden">
          {built && <span>{built}</span>}
          {built && <Dot />}
          <button type="button" aria-haspopup="dialog" onClick={onSteps} className={linkVariants({ size: "sm" })}>
            Steps and costs
          </button>
        </p>
      )}

      {/* The agent view's piece tabs (D2), for the product in view. Not while a piece is edited by hand: the canvas is
        that piece's editor then, and the other pieces wait until Cancel or Save (owner 2026-12-06). */}
      {!SHOW.tabRows && inView && tab && onTab && !handEditing && (
        // Its own width decides how much each tab says (piece-tabs.tsx).
        <div className="min-w-0 [container-type:inline-size] [grid-area:tabs]">
          <PieceTabs
            product={inView}
            tab={tab}
            onTab={onTab}
            issues={r.openIssues.filter((i) => i.productId === inView.id)}
            onIssue={(row, t) => onIssue?.(row, t)}
            paused={r.paused}
          />
        </div>
      )}

      {/* The first line's end: the buttons. On a phone this goes under the status, so the primary never runs off the screen. */}
      <div className="flex min-w-0 items-center justify-end gap-x-8 [grid-area:actions]">
        <div className="flex items-center gap-2">
          {/* On a phone the Chat tab carries the count. */}
          {SHOW.headerFacts && needsInfo && <span className="hidden md:inline-flex">{needsInfo}</span>}
          {/* While a piece is edited by hand the editor's Cancel · Save (at the end) are the only ones: Download and Save wait. */}
          {one && r.job && !handEditing && (
            <>
              {/* A phone: the icon alone, so the name keeps the line (its label says the rest). */}
              <IconButton
                size="sm"
                hierarchy="secondary"
                className={cn(BAR_ICON, "md:hidden")}
                disabled={readyFiles === 0}
                aria-label={downloadLabel}
                icon={<Icon icon={Download04Icon} />}
                onClick={download}
              />
              {/* The word says it: no icon beside it (owner 2026-12-08: nothing extra up here). */}
              <Button
                type="button"
                hierarchy="secondary"
                size="sm"
                className={cn(BAR_BUTTON, "hidden md:inline-flex")}
                disabled={readyFiles === 0}
                loading={zipping === "busy"}
                aria-label={downloadLabel}
                onClick={download}
              >
                Download
                {/* The dev screen's count of files (s1). */}
                {!SHOW.headerFacts && readyFiles > 0 && <span className="text-xs font-medium tabular-nums text-text-tertiary">{readyFiles}</span>}
              </Button>
            </>
          )}
          {!SHOW.headerFacts && (
            <>
              {/* The theme, as Settings › Appearance sets it. */}
              <IconButton
                size="sm"
                hierarchy="ghost"
                className={BAR_ICON}
                aria-label={resolvedTheme === "dark" ? "Switch to the light theme" : "Switch to the dark theme"}
                title={resolvedTheme === "dark" ? "Light theme" : "Dark theme"}
                icon={<Icon icon={resolvedTheme === "dark" ? Sun03Icon : Moon02Icon} />}
                onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
              />
              {/* The sliders (D1): Steps and costs, Versions and Issues; a dot while something waits on you. Not while a
                piece is edited by hand: none of it is about the piece's editor (owner 2026-12-06). */}
              {r.job && onSliders && !handEditing && (
                <span className="relative inline-flex">
                  <IconButton
                    size="sm"
                    hierarchy="ghost"
                    className={BAR_ICON}
                    aria-haspopup="dialog"
                    aria-label={waitsOnYou(r) ? "Steps and costs, versions and issues: something waits for you" : "Steps and costs, versions and issues"}
                    title="Steps and costs"
                    icon={<Icon icon={SlidersHorizontalIcon} />}
                    onClick={onSliders}
                  />
                  {waitsOnYou(r) && (
                    <span aria-hidden className="pointer-events-none absolute right-1 top-1 size-[6px] rounded-full bg-[var(--color-icon-brand)]" />
                  )}
                </span>
              )}
            </>
          )}
          {/* While a piece is edited by hand: what is edited · Cancel · Save, from the editor (HAND_BAR_ID). */}
          {handEditing ? <div id={HAND_BAR_ID} className="flex min-w-0 items-center gap-4" /> : next}
        </div>
      </div>
      {zipping === "partial" && (
        <p role="alert" className="text-sm text-text-error [grid-column:1/-1]">
          The 3D model couldn&apos;t be added; the other files are in the .zip.
        </p>
      )}

      {r.job && info && (
        <SaveStep
          open={saving}
          job={r.job}
          info={info}
          onClose={() => setSaving(false)}
        />
      )}
      {saved && publishing && <PublishFor project={saved} onClose={() => setPublishing(false)} />}
    </header>
  );
}

/** The top bar's buttons at the piece tabs' size (owner 2026-12-08: "Save the same style, the same size — no need to
 *  make it big"): 28 px, the tabs' corner, 12 px words (the DS small button's), so the bar is one even line. */
const BAR_BUTTON = "h-[28px] rounded-[var(--radius-md)] px-3";
const BAR_ICON = "size-[28px] rounded-[var(--radius-md)]";

/** The quiet separator between a build's facts. */
function Dot() {
  return (
    <span aria-hidden className="text-text-tertiary">
      ·
    </span>
  );
}

/** Publish (#10, #13): after Save, the project page's own Publish choices; waits while a build or change runs. */
function PublishButton({
  project,
  primary,
  busy,
  onOpen,
}: {
  project: ManualProject;
  primary: boolean;
  busy: boolean;
  onOpen: () => void;
}) {
  const status = useStatusOf(project);
  const brief = useProjectBrief(project.id);
  const options = publishOptionsOf(status, brief?.state.mintedAt != null);
  // Already out (private, given or for sale): the project page is where it lives now.
  if (!options) {
    return (
      <Link href={`/projects/${project.id}`} className={cn(buttonVariants({ size: "sm", hierarchy: primary ? "primary" : "secondary" }), BAR_BUTTON)}>
        Open project
      </Link>
    );
  }
  return (
    <Button
      size="sm"
      className={BAR_BUTTON}
      hierarchy={primary ? "primary" : "secondary"}
      aria-haspopup="dialog"
      disabled={busy}
      title={busy ? "Publish waits until the build finishes." : undefined}
      onClick={onOpen}
    >
      Publish
    </Button>
  );
}

function PublishFor({ project, onClose }: { project: ManualProject; onClose: () => void }) {
  const status = useStatusOf(project);
  const brief = useProjectBrief(project.id);
  const options = publishOptionsOf(status, brief?.state.mintedAt != null);
  if (!options) return null;
  return <PublishDialog projectId={project.id} projectName={project.name} status={status} options={options} onClose={onClose} />;
}
