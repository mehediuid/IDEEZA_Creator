"use client";

// The editor at the top of Legal (Figma Super Admin V2 › Legal, frame 1: "Legal › Terms", Cancel ·
// Update over the title and the body with its "+" toolbar). It edits one agreement's page text — its
// title and the words above its points — in the creator blog's own writing parts, as Investor › News &
// Update writes. Update is held (why in the DS Tooltip) until something changed and while the title is
// empty; Cancel puts back what was saved. Pictures stay in this browser under the agreement's id
// (Prototype only). The parent asks before another agreement replaces unsaved changes. The title line is
// the DS Textarea with its edge made transparent, as the Blog editor draws it.

import * as React from "react";
import { Banner, Button, Skeleton, Textarea } from "@/components/ideeza";
import { Breadcrumb } from "@/components/projects/details/breadcrumb";
import { usePostToast } from "@/components/innovations/toast";
import type { BodyApi, BodyEditorProps } from "@/components/blog/editor/body-editor";
import { useMedia } from "@/components/blog/send/use-media";
import { TITLE_MAX, pageFormOf, pageHeldReason, samePageForm, type Agreement, type PageForm } from "@/lib/admin/legal";
import { HeldButton, TAP } from "../stories/story-parts";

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

function BodyLoaded({ Body, ...props }: BodyEditorProps & { Body: React.ComponentType<BodyEditorProps> }) {
  return <Body {...props} />;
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
        title="The writing area didn't load."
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

const TOUCH = "(pointer: coarse), (max-width: 767px)";
/** The Figma draws the title flat in the writing box (no field edge): the DS Textarea with its edge and
 *  fill quiet, its own inset taken back so the title lines up with the writing under it (as the Blog
 *  editor draws it). */
const TITLE_FIELD =
  "-mx-7 border-transparent bg-transparent hover:border-transparent focus-within:border-transparent focus-within:shadow-none";

export type LegalEditorHandle = { focusTitle: () => void };

export function LegalEditor({
  agreement,
  onSave,
  onDirty,
  handleRef,
}: {
  agreement: Agreement;
  onSave: (f: PageForm) => boolean;
  onDirty: (dirty: boolean) => void;
  handleRef?: React.Ref<LegalEditorHandle>;
}) {
  const toast = usePostToast();
  const touch = useMedia(TOUCH);
  const ids = React.useId();
  const start = React.useMemo(() => pageFormOf(agreement), [agreement]);
  const [form, setForm] = React.useState<PageForm>(start);
  const [round, setRound] = React.useState(0);
  const [Body, setBody] = React.useState(() => React.lazy(loadBody));
  const apiRef = React.useRef<BodyApi | null>(null);
  const titleRef = React.useRef<HTMLTextAreaElement>(null);
  const held = pageHeldReason(form, start);
  const dirty = !samePageForm(form, start);
  const [tried, setTried] = React.useState(false);

  React.useImperativeHandle(handleRef, () => ({ focusTitle: () => titleRef.current?.focus() }), []);
  React.useEffect(() => onDirty(dirty), [dirty, onDirty]);

  React.useLayoutEffect(() => {
    const el = titleRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [form.title]);

  const update = () => {
    if (held) {
      setTried(true);
      if (!form.title.trim()) titleRef.current?.focus();
      return;
    }
    if (!onSave(form)) toast("This browser couldn't save that. Free some space and try again.");
  };

  const cancel = () => {
    if (!dirty) return;
    setForm(start);
    setRound((r) => r + 1);
    toast("Changes put back.");
  };

  return (
    <section aria-labelledby={`${ids}-h`} className="relative flex flex-col gap-8">
      <h2 id={`${ids}-h`} className="sr-only">{`Edit the ${agreement.name} page`}</h2>
      <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-4">
        <Breadcrumb trail={[{ label: "Legal" }, { label: agreement.name }]} />
        <div className="flex flex-wrap items-center justify-end gap-4 max-md:w-full">
          <HeldButton type="button" hierarchy="secondary" size="md" held={dirty ? null : "Nothing changed yet."} onClick={cancel}>
            Cancel
          </HeldButton>
          <HeldButton type="button" hierarchy="primary" size="md" held={held} onClick={update}>
            Update
          </HeldButton>
        </div>
      </div>
      <div
        onMouseDown={(e) => {
          if (e.target !== e.currentTarget) return;
          e.preventDefault();
          apiRef.current?.focus("end");
        }}
        className="flex min-h-[320px] flex-col gap-10 md:min-h-[440px] rounded-xl border border-solid border-border bg-bg-surface px-8 py-10 md:px-24 md:py-24"
      >
        <div className="flex flex-col gap-4">
          <Textarea
            ref={titleRef}
            rows={1}
            aria-label="Title"
            aria-multiline="false"
            invalid={tried && !form.title.trim()}
            placeholder="Title"
            maxLength={TITLE_MAX}
            value={form.title}
            aria-invalid={(tried && !form.title.trim()) || undefined}
            onValueChange={(v) => setForm((f) => ({ ...f, title: v.replace(/\s*\n+\s*/g, " ") }))}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                apiRef.current?.focus("start");
              }
            }}
            className="resize-none overflow-hidden pt-0 pb-0 text-3xl font-semibold leading-3xl"
            containerClassName={TITLE_FIELD}
          />
          {tried && !form.title.trim() && (
            <p role="alert" className="m-0 text-sm leading-sm text-text-error">
              Add a title.
            </p>
          )}
        </div>
        <BodyBoundary onRetry={() => setBody(() => React.lazy(loadBody))}>
          <React.Suspense
            fallback={
              <div aria-hidden className="flex flex-col gap-6">
                <Skeleton shape="text" size="lg" className="w-full" />
                <Skeleton shape="text" size="lg" className="w-3/4" />
              </div>
            }
          >
            <BodyLoaded
              key={round}
              Body={Body}
              initialDoc={form.doc}
              editable
              touch={touch}
              apiRef={apiRef}
              ensureArticle={() => `legal-${agreement.id}`}
              onChange={(doc) => setForm((f) => ({ ...f, doc }))}
              onBlur={() => {}}
              onExitUp={() => titleRef.current?.focus()}
              onContentError={() => toast("Part of this page can't be shown here.")}
              describedBy=""
              invalid={false}
              onAdding={() => {}}
              onPlaced={() => {}}
              onAnnounce={() => {}}
              onPasteLoss={(line) => toast(line)}
              onEscape={() => titleRef.current?.focus()}
            />
          </React.Suspense>
        </BodyBoundary>
      </div>
    </section>
  );
}
