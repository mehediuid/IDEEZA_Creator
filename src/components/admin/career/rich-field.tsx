"use client";

// A job post's written field (Job Description, Extra Benefits, Required Documents): the creator blog's own
// body editor, loaded the way Investor › News & Update loads it (news-editor.tsx), inside a bordered box
// like the Figma's text area. Its "+" opens the blog's tools (pictures, video, alignment, lists, code: the
// Figma's "Text Editor" bar); a phone gets the blog's format bar instead. The editor writes its own
// placeholder ("Start your story here…") and takes no other, so the Figma's placeholder words are the
// field's hint (the panel's Field). Pictures are kept in this browser under the post's id (Prototype only).

import * as React from "react";
import { Banner, Button, Skeleton } from "@/components/ideeza";
import type { BodyApi, BodyEditorProps } from "@/components/blog/editor/body-editor";
import { useMedia } from "@/components/blog/send/use-media";
import { usePostToast } from "@/components/innovations/toast";
import type { BlogDoc } from "@/lib/blog/types";
import { Field } from "@/components/projects/details/contributors/parts";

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
        title="The writing area didn't load."
        action={
          <Button
            type="button"
            hierarchy="secondary"
            size="md"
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

export function RichField({
  id,
  label,
  optional = false,
  hint,
  value,
  onChange,
  onBlur,
  articleId,
  error,
}: {
  id: string;
  label: string;
  optional?: boolean;
  /** The Figma's placeholder, said under the label. */
  hint: string;
  value: BlogDoc;
  onChange: (doc: BlogDoc) => void;
  onBlur?: () => void;
  /** Where its pictures are stored (the post's id and the field). */
  articleId: string;
  error?: string;
}) {
  const toast = usePostToast();
  const touch = useMedia(TOUCH);
  const apiRef = React.useRef<BodyApi | null>(null);
  const [Body, setBody] = React.useState(() => React.lazy(loadBody));
  // The editor reads its first doc once; the form's value is its own from then on.
  const [initial] = React.useState(value);
  const labelId = `${id}-label`;
  const hintId = `${id}-hint`;
  const errorId = `${id}-err`;
  return (
    <Field label={optional ? `${label} (Optional)` : label} labelId={labelId} error={error} errorId={errorId} hint={hint} hintId={hintId}>
      <div
        role="group"
        aria-labelledby={labelId}
        // A click on the box's empty space continues the writing.
        onMouseDown={(e) => {
          if (e.target !== e.currentTarget) return;
          e.preventDefault();
          apiRef.current?.focus("end");
        }}
        // Joined without cn: tailwind-merge reads the DS width "border-1-5" as a colour and drops it. The
        // start padding keeps the blog's "+" (drawn in a gutter before the text) inside the box, as the
        // Figma's "+" is; a touch screen gets the format bar instead, so it keeps the plain inset.
        className={`relative min-h-[200px] rounded-xl border-1-5 border-solid bg-bg-surface py-6 pr-6 ${touch ? "pl-6" : "pl-32"} ${
          error ? "border-border-error" : "border-border focus-within:border-border-focus"
        }`}
      >
        <BodyBoundary onRetry={() => setBody(() => React.lazy(loadBody))}>
          <React.Suspense fallback={<Waiting />}>
            <Body
              initialDoc={initial}
              editable
              touch={touch}
              apiRef={apiRef}
              ensureArticle={() => articleId}
              onChange={onChange}
              onBlur={() => onBlur?.()}
              onExitUp={() => {}}
              onContentError={() => toast("Part of this text can't be shown here.")}
              describedBy={error ? errorId : hintId}
              invalid={!!error}
              onAdding={() => {}}
              onPlaced={() => {}}
              onAnnounce={() => {}}
              onPasteLoss={(line) => toast(line)}
              onEscape={() => {}}
            />
          </React.Suspense>
        </BodyBoundary>
      </div>
    </Field>
  );
}

function Waiting() {
  return (
    <div aria-hidden className="flex flex-col gap-4">
      <Skeleton shape="text" size="md" className="w-full" />
      <Skeleton shape="text" size="md" className="w-3/4" />
    </div>
  );
}
