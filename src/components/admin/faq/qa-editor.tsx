"use client";

// One question being written (Figma 17488:223561 › Add FAQ dialog's question blocks, and a card's
// inline block, frames 11–12 and 16): "n. Question" with "+ Add Q&A" on the newest block (held until
// the block has its question and answer, the reason in the DS tooltip), the question ("Type your
// question here"), then "Answer": its Title (a DS Text Input, optional) and the body in the creator
// blog's own editor ("Start your story here…", "+" for pictures, video, alignment, lists and code),
// loaded as Investor › News & Update loads it. Problems show under their fields once the form was
// tried. The buttons under it (Delete · Save) are the caller's.

import * as React from "react";
import { Add01Icon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Banner, Button, Skeleton, TextInput, type ButtonProps } from "@/components/ideeza";
import { useHoverTip } from "@/components/blog/list/hover-tip";
import type { BodyApi, BodyEditorProps } from "@/components/blog/editor/body-editor";
import { useMedia } from "@/components/blog/send/use-media";
import { ANSWER_TITLE_MAX, QUESTION_MAX, filledQa, type QaDraft, type QaProblems } from "@/lib/admin/faq";
import { cn } from "@/lib/utils";

export const TAP = "max-md:min-h-[var(--touch-min)] [@media(pointer:coarse)]:min-h-[var(--touch-min)]";
export const HELD = "aria-disabled:cursor-not-allowed aria-disabled:opacity-[var(--opacity-disabled)]";
const TOUCH = "(pointer: coarse), (max-width: 767px)";

// ── The blog editor's code, loaded once ─────────────────────────────────────

type BodyModule = { default: React.ComponentType<BodyEditorProps> };
let bodyChunk: Promise<BodyModule> | null = null;
function loadBody(): Promise<BodyModule> {
  if (!bodyChunk) {
    bodyChunk = import("@/components/blog/editor/body-editor").catch((e: unknown) => {
      bodyChunk = null;
      throw e;
    });
  }
  return bodyChunk;
}

class BodyBoundary extends React.Component<{ onRetry: () => void; children: React.ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <Banner
        tone="error"
        title="The answer editor didn't load."
        action={
          <Button
            type="button"
            hierarchy="secondary"
            size="md"
            className={TAP}
            onClick={() => {
              this.setState({ failed: false });
              this.props.onRetry();
            }}
          >
            Try again
          </Button>
        }
      >
        Check your connection, then try again.
      </Banner>
    );
  }
}

function BodySkeleton() {
  return (
    <div aria-hidden className="flex flex-col gap-4">
      <Skeleton shape="text" size="lg" className="w-full" />
      <Skeleton shape="text" size="lg" className="w-3/4" />
    </div>
  );
}

/** What is wrong with a field, said under it (the panel's Field error line). */
export function Problem({ id, text }: { id: string; text: string }) {
  return (
    <span id={id} role="alert" className="text-sm leading-sm text-text-error">
      {text}
    </span>
  );
}

/** A field's label, as the panel's Field draws it. */
export const LABEL = "text-md leading-md text-text-secondary";

/** A DS Button that, while `held` names a reason, looks held and says why in the DS tooltip on hover or
 *  focus. Its press still reaches `onClick`, so a held Save can show the fields' problems. */
export function HeldButton({ held, className, children, ...props }: ButtonProps & { held: string | null }) {
  const { setAnchor, show, hide, node } = useHoverTip(held ?? "", "center", { wrap: true });
  const reasonId = React.useId();
  return (
    <span ref={held ? setAnchor : undefined} className="relative inline-flex" onPointerEnter={held ? show : undefined} onPointerLeave={held ? () => hide() : undefined}>
      <Button
        {...props}
        type="button"
        aria-disabled={held ? true : undefined}
        aria-describedby={held ? reasonId : undefined}
        onFocus={held ? show : undefined}
        onBlur={held ? () => hide(true) : undefined}
        className={cn(TAP, HELD, className)}
      >
        {children}
      </Button>
      {held && (
        <span id={reasonId} className="sr-only">
          {held}
        </span>
      )}
      {held && node}
    </span>
  );
}

// ── The block ────────────────────────────────────────────────────────────────

export function QaEditor({
  number,
  value,
  onChange,
  problems,
  fileId,
  addQa,
  autoFocus,
  children,
}: {
  /** "n. Question". */
  number: number;
  value: QaDraft;
  onChange: (next: QaDraft) => void;
  /** Shown once the form was tried. */
  problems: QaProblems | null;
  /** Where the answer's pictures are kept (the blog's file store). */
  fileId: string;
  /** "+ Add Q&A" on this block (the newest): adds the next block. */
  addQa?: () => void;
  autoFocus?: boolean;
  /** The block's own buttons (inline); none in the dialog. */
  children?: React.ReactNode;
}) {
  const ids = React.useId();
  const touch = useMedia(TOUCH);
  const apiRef = React.useRef<BodyApi | null>(null);
  const [Body, setBody] = React.useState(() => React.lazy(loadBody));
  const latest = React.useRef(value);
  React.useLayoutEffect(() => {
    latest.current = value;
  });
  const set = (patch: Partial<QaDraft>) => onChange({ ...latest.current, ...patch });
  const ready = filledQa(value);
  const qId = `${ids}-q`;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex min-h-[32px] items-center justify-between gap-4">
        <label htmlFor={qId} className={LABEL}>
          {`${number}. Question`}
        </label>
        {addQa && (
          <HeldButton
            hierarchy="outline-brand"
            size="sm"
            iconLeading={<Icon icon={Add01Icon} size={16} />}
            held={ready ? null : "Write this question and its answer first."}
            onClick={() => ready && addQa()}
          >
            Add Q&amp;A
          </HeldButton>
        )}
      </div>
      <div className="flex flex-col gap-2">
        <TextInput
          id={qId}
          size="lg"
          autoFocus={autoFocus}
          value={value.q}
          maxLength={QUESTION_MAX + 20}
          onValueChange={(q) => set({ q })}
          placeholder="Type your question here"
          invalid={!!problems?.q}
          aria-describedby={problems?.q ? `${qId}-problem` : undefined}
          className={TAP}
        />
        {problems?.q && <Problem id={`${qId}-problem`} text={problems.q} />}
      </div>
      <div role="group" aria-label={`Answer to question ${number}`} className="flex flex-col gap-2">
        <span className={LABEL}>Answer</span>
        <div className="flex flex-col gap-4">
          <TextInput
            size="lg"
            aria-label={`Answer title (optional), question ${number}`}
            placeholder="Title"
            maxLength={ANSWER_TITLE_MAX + 20}
            value={value.title}
            invalid={!!problems?.title}
            aria-describedby={problems?.title ? `${ids}-title-problem` : undefined}
            onValueChange={(title) => set({ title })}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                apiRef.current?.focus("start");
              }
            }}
            className={TAP}
          />
          {problems?.title && <Problem id={`${ids}-title-problem`} text={problems.title} />}
          {/* From 768 px the blog editor's "+" sits in this box's gutter (it hangs 64 px left of the line). */}
          <div className="rounded-xl border border-solid border-border px-8 py-6 md:pl-32">
            <BodyBoundary onRetry={() => setBody(() => React.lazy(loadBody))}>
              <React.Suspense fallback={<BodySkeleton />}>
                <Body
                  initialDoc={value.doc}
                  editable
                  touch={touch}
                  apiRef={apiRef}
                  ensureArticle={() => fileId}
                  onChange={(doc) => set({ doc })}
                  onBlur={() => {}}
                  onExitUp={() => {}}
                  onContentError={() => {}}
                  describedBy={problems?.doc ? `${ids}-doc-problem` : undefined}
                  invalid={!!problems?.doc}
                  onAdding={() => {}}
                  onPlaced={() => {}}
                  onAnnounce={() => {}}
                  onPasteLoss={() => {}}
                  onEscape={() => {}}
                />
              </React.Suspense>
            </BodyBoundary>
          </div>
          {problems?.doc && <Problem id={`${ids}-doc-problem`} text={problems.doc} />}
        </div>
      </div>
      {children}
    </div>
  );
}
