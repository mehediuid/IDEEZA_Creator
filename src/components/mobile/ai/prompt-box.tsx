"use client";

// The Prompt Box (Figma "AI Generate Input", 01–04 and Voice prompt 01–07):
// the box the idea is typed or spoken into, with the mic, Enhance and send on
// its foot. One box for the AI tab's start and its chat, as the web has one
// composer (prompt-bar.tsx): Enter sends and Shift+Enter breaks the line, the
// box grows with its text, Enhance rewrites the draft through /api/refine (a
// brief for a new idea, one instruction for a change), and the mic dictates
// through the web's voice hook in the language set in Settings.
//
// Voice: the mic turns the box into its listening state (02): a brand dot
// and "Listening…", the words as they arrive (03), the waveform of the real
// microphone level, ✕ to throw the words away and ✓ to put them in the box
// (04). A browser that blocks the microphone shows "Microphone is off" over
// the box (07); a session that stops on its own shows the same banner in the
// web's words; one with no recogniser keeps the mic off with its reason.
// Every control is a 44 px tap target (the send and ✓ draw 32 inside it),
// 8 px apart.
//
// The inspiration image (CL-027), where the box `takesImage` (the AI tab's
// start and a project's Add a product › Build with AI, as the web's one AI
// box): the image button beside the mic opens the picker (JPG, PNG or WebP;
// a pasted picture counts too), the picture is cropped and shrunk in the page
// (lib/create/inspiration-client.ts) and shows as a chip above the text — a
// 32 × 24 thumbnail, its own file name and ✕. One per idea: another replaces
// it. Send stores it first and hands it over with the text, so the chat opens
// already holding it; if it can't be kept the idea stays here with the reason.

import * as React from "react";
import {
  AiMagicIcon,
  ArrowUp02Icon,
  Cancel01Icon,
  ImageAdd01Icon,
  MagicWand01Icon,
  Mic01Icon,
  Refresh01Icon,
  Tick02Icon,
} from "@hugeicons/core-free-icons";
import { Icon } from "@/components/dashboard/icon";
import { Banner } from "@/components/ideeza/banner";
import type { PromptImage } from "@/components/dashboard/prompt-card";
import { INSPIRATION_TYPES, pickProblem } from "@/lib/create/inspiration";
import { shrinkInspiration, uploadInspiration } from "@/lib/create/inspiration-client";
import { useVoiceInput, voiceErrorMessage } from "@/lib/voice/use-voice-input";
import { cn } from "@/lib/utils";
import { usePrePrompt } from "../kit/permission-sheet";
import { useOnline } from "../kit/states";
import { OFFLINE_REASON } from "./parts";
import { T } from "../type";

const BARS = 44;
/** The box grows to about five lines, then scrolls inside. */
const MAX_HEIGHT = 140;

export function PromptBox({
  value,
  onChange,
  onSubmit,
  placeholder,
  sendKind = "generate",
  canSend,
  sendReason,
  disabled = false,
  busy = false,
  enhanceMode = "brief",
  enhanceOnText = false,
  quiet = false,
  extra,
  inputId,
  takesImage = false,
  className,
  onStop,
  stopLabel = "Stop",
  chips,
}: {
  value: string;
  onChange: (v: string) => void;
  /** Called with the trimmed text (and the stored inspiration image, where the box takes one);
   *  return false to keep the draft (nothing was started). */
  onSubmit: (text: string, image?: PromptImage) => boolean | void;
  placeholder: string;
  /** The start screen generates (the AI sparkle); the chat sends (the arrow). */
  sendKind?: "generate" | "send";
  /** False keeps the send off, with `sendReason` said under the box when pressed. */
  canSend: boolean;
  sendReason?: string;
  /** The whole box is off (the question still open). */
  disabled?: boolean;
  busy?: boolean;
  enhanceMode?: "brief" | "change";
  /** Controls beside the mic (the start screen's Quality). */
  extra?: React.ReactNode;
  inputId?: string;
  /** The inspiration image button, chip and upload (CL-027): the AI tab's start and Add a product. */
  takesImage?: boolean;
  /** The outer wrapper, e.g. `px-0` where the box sits in a sheet's own padding. */
  className?: string;
  /** While IDEEZA AI works, an empty box offers Stop in the send button's place (the web's composer: Send is Stop
   *  while the build works); typed words still go. Left out, the send button is always send. */
  onStop?: () => void;
  /** What Stop stops, for touch and assistive tech ("Stop the build"). */
  stopLabel?: string;
  /** What goes with the words, drawn inside the box above them (a picked part's tag with its ✕). */
  chips?: React.ReactNode;
  /** Enhance shows only once there are words to make better (an IDEEZA AI run's box; judge S11): never greyed. */
  enhanceOnText?: boolean;
  /** A box that sits under a conversation (the run screen): the input's own edge at rest, the focus colour only while
   *  you type in it, and tighter insides (audit H7: a box always lit read as focused and was the loudest outline). The
   *  AI tab's start keeps its lit box: there typing is the screen's whole job. */
  quiet?: boolean;
}) {
  const ta = React.useRef<HTMLTextAreaElement>(null);
  const [refining, setRefining] = React.useState(false);
  const [held, setHeld] = React.useState<string | null>(null);
  const [micOff, setMicOff] = React.useState(false);
  const [enhanceFailed, setEnhanceFailed] = React.useState(false);
  // The inspiration image, shrunk in the page and kept here until send stores it with the idea.
  const fileRef = React.useRef<HTMLInputElement>(null);
  const [inspiration, setInspiration] = React.useState<{ dataUrl: string; name: string } | null>(null);
  const [imageError, setImageError] = React.useState<string | null>(null);
  const [uploading, setUploading] = React.useState(false);
  // Offline, nothing here reaches the model: send and Enhance are held with the reason.
  const online = useOnline();
  const mic = usePrePrompt("microphone", { body: "To describe your device by voice. You can always type it instead." });
  const valueRef = React.useRef(value);
  React.useEffect(() => {
    valueRef.current = value;
  }, [value]);

  const voice = useVoiceInput({
    onFinal: (text) => {
      const said = text.trim();
      if (!said) return;
      const now = valueRef.current.trim();
      onChange(now ? `${now} ${said}` : said);
      requestAnimationFrame(() => {
        const el = ta.current;
        if (!el) return;
        el.focus();
        el.setSelectionRange(el.value.length, el.value.length);
      });
    },
  });
  const listening = voice.status === "listening";
  React.useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- follows the recogniser's own status
    if (voice.status === "denied" || voice.status === "failed") setMicOff(true);
  }, [voice.status]);
  // Only a blocked microphone is a settings problem: a session that just stopped keeps the banner and
  // its Try again, in the web's words instead of "Microphone is off" (CRE-17).
  const voiceFailed = voice.status === "failed";

  // The box grows with its text (04 "Bigger text box").
  React.useLayoutEffect(() => {
    const el = ta.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(MAX_HEIGHT, el.scrollHeight)}px`;
  }, [value, listening]);

  const trimmed = value.trim();
  const ready = !!trimmed && canSend && online && !disabled && !busy && !refining && !uploading;
  const working = busy || uploading;

  const send = async () => {
    if (busy || disabled || uploading) return;
    if (!trimmed) {
      ta.current?.focus();
      return;
    }
    if (!online) {
      setHeld(OFFLINE_REASON);
      return;
    }
    if (!canSend) {
      setHeld(sendReason ?? null);
      return;
    }
    // The picture goes up first, so the chat opens already holding it; if it can't be kept,
    // the idea waits here with the reason rather than opening without it.
    if (takesImage && inspiration) {
      setUploading(true);
      setImageError(null);
      const up = await uploadInspiration(inspiration.dataUrl);
      setUploading(false);
      if ("error" in up) {
        setImageError(up.error);
        return;
      }
      const kept = onSubmit(trimmed, { inspiration: up.url, inspirationName: inspiration.name });
      if (kept !== false) {
        onChange("");
        setInspiration(null);
      }
      return;
    }
    const kept = onSubmit(trimmed);
    if (kept !== false) onChange("");
  };

  const enhance = async () => {
    if (!trimmed || refining || disabled || !online) return;
    setRefining(true);
    setEnhanceFailed(false);
    try {
      const res = await fetch("/api/refine", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: trimmed, mode: enhanceMode }),
      });
      const data = (await res.json()) as { refined?: string };
      if (!res.ok || !data.refined?.trim()) throw new Error("no rewrite");
      onChange(data.refined.trim());
      requestAnimationFrame(() => ta.current?.focus());
    } catch {
      // The draft stays as it was, and the maker is told so.
      setEnhanceFailed(true);
    } finally {
      setRefining(false);
    }
  };

  const takeImage = async (file: File) => {
    const problem = pickProblem(file);
    if (problem) {
      setImageError(problem);
      return;
    }
    try {
      const dataUrl = await shrinkInspiration(file);
      setInspiration({ dataUrl, name: file.name || "Pasted image" });
      setImageError(null);
    } catch {
      setImageError("We couldn't open that picture — try a JPG or PNG.");
    }
  };
  const dropImage = () => {
    setInspiration(null);
    setImageError(null);
    requestAnimationFrame(() => ta.current?.focus());
  };

  // KIT-PM-03: the first time, a pre-prompt says why before the browser asks.
  const startVoice = () => {
    setMicOff(false);
    mic.ask(() => voice.start());
  };

  const recorded = voice.levels.length > BARS ? voice.levels.slice(-BARS) : voice.levels;

  return (
    <div className={cn("flex flex-col gap-4 px-8", className)}>
      {micOff && (
        <Banner
          tone="attention"
          title={voiceFailed ? voiceErrorMessage("failed") ?? "" : "Microphone is off"}
          action={
            <button type="button" onClick={startVoice} className="-my-3 inline-flex min-h-[44px] items-center hover:underline">
              Try again
            </button>
          }
        >
          {voiceFailed ? "You can still type it." : <>Turn it on in your browser&apos;s settings to speak your idea. You can still type it.</>}
        </Banner>
      )}
      <div
        className={cn(
          "flex flex-col rounded-xl border-[length:var(--border-width-1-5)] border-solid bg-bg-surface transition-colors duration-fast",
          quiet ? "gap-4 px-6 pb-3 pt-5" : "gap-8 p-8",
          disabled
            ? "border-border-subtle"
            : quiet
              ? "border-[var(--color-input-border)] focus-within:border-[var(--color-input-border-focus)]"
              : "border-[var(--color-input-border-focus)]",
        )}
      >
        {/* The picture going with the idea, small: a thumbnail, its own file name and ✕ (no title
            or explanation beside it, owner 2026-11-01). */}
        {takesImage && inspiration && !listening && (
          <div className="-mb-4 flex">
            <div className="inline-flex min-w-0 max-w-full items-center gap-4 rounded-lg border-[length:var(--border-width-1)] border-solid border-border py-2 pl-2">
              {/* eslint-disable-next-line @next/next/no-img-element -- a data URL made in this page */}
              <img src={inspiration.dataUrl} alt="Your inspiration image" width={32} height={24} className="h-[24px] w-[32px] shrink-0 rounded-sm object-cover" />
              <span className={cn(T.caption, "min-w-0 truncate")}>{inspiration.name}</span>
              <button
                type="button"
                onClick={dropImage}
                aria-label={`Remove ${inspiration.name}`}
                className="-my-5 inline-flex size-[44px] shrink-0 items-center justify-center rounded-md text-text-tertiary outline-none transition-colors duration-fast hover:text-text-primary active:bg-bg-subtle focus-visible:ring-2 focus-visible:ring-border-focus"
              >
                <Icon icon={Cancel01Icon} size={14} />
              </button>
            </div>
          </div>
        )}
        {chips && !listening && <div className="-mb-4 flex flex-wrap gap-3">{chips}</div>}
        {listening ? (
          <div className="flex min-h-[24px] flex-col gap-3" role="status" aria-live="polite">
            <p className={cn(T.body, "inline-flex items-center gap-3")}>
              <span aria-hidden className="size-[8px] rounded-full bg-bg-brand motion-safe:animate-pulse" />
              Listening…
            </p>
            {voice.interim.trim() && <p className={cn(T.body, "text-text-primary")}>{voice.interim.trim()}</p>}
          </div>
        ) : (
          <textarea
            ref={ta}
            id={inputId}
            rows={1}
            value={value}
            disabled={disabled}
            onChange={(e) => {
              onChange(e.target.value);
              if (held) setHeld(null);
              if (enhanceFailed) setEnhanceFailed(false);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                void send();
              }
            }}
            onPaste={
              takesImage
                ? (e) => {
                    // A pasted picture is an inspiration image; pasted text stays text.
                    const file = Array.from(e.clipboardData.files).find((f) => f.type.startsWith("image/"));
                    if (!file) return;
                    e.preventDefault();
                    void takeImage(file);
                  }
                : undefined
            }
            placeholder={placeholder}
            aria-label={placeholder}
            // Every phone field reads at 14 like the text around it (owner 2026-12-09: "why is the placeholder so big?",
            // then "all fields"); the phone root keeps iPhone from zooming into a field under 16 (ios-no-zoom.ts).
            className={cn(T.body, "min-h-[20px] text-text-primary", "block w-full resize-none bg-transparent outline-none placeholder:text-[color:var(--color-input-placeholder)] disabled:cursor-not-allowed")}
          />
        )}

        {listening ? (
          <div className="flex items-center gap-6">
            {/* 32 px drawn, 44 px to tap (lens 16). */}
            <button
              type="button"
              onClick={voice.cancel}
              aria-label="Cancel — throw away what was said"
              className="group -my-3 -ml-3 inline-flex size-[44px] shrink-0 items-center justify-center rounded-full text-[color:var(--color-icon-default)] outline-none"
            >
              <span className="inline-flex size-[32px] items-center justify-center rounded-full transition-colors duration-fast group-hover:bg-bg-subtle group-active:bg-bg-subtle group-focus-visible:ring-2 group-focus-visible:ring-border-focus">
                <span className="inline-flex rounded-full border-[length:var(--border-width-1-5)] border-solid border-current p-1">
                  <Icon icon={Cancel01Icon} size={12} />
                </span>
              </span>
            </button>
            <span aria-hidden className="flex h-[24px] min-w-0 flex-1 items-center gap-1 overflow-hidden">
              {Array.from({ length: BARS }, (_, i) => {
                const lvl = recorded[i];
                return (
                  <span
                    key={i}
                    className={cn("w-[2px] shrink-0 rounded-full", lvl === undefined ? "bg-bg-brand-subtle" : "bg-bg-brand")}
                    style={{ height: `${lvl === undefined ? 4 : Math.max(3, Math.min(24, 3 + lvl * 60))}px` }}
                  />
                );
              })}
            </span>
            <button
              type="button"
              onClick={voice.stop}
              aria-label="Done — put what was said in the box"
              className="group -my-3 -mr-3 inline-flex size-[44px] shrink-0 items-center justify-center outline-none"
            >
              <span className="inline-flex size-[32px] items-center justify-center rounded-md bg-bg-brand text-[color:var(--color-icon-on-brand)] transition-colors duration-fast group-hover:bg-bg-brand-hover group-active:bg-bg-brand-hover group-focus-visible:ring-2 group-focus-visible:ring-border-focus">
                <Icon icon={Tick02Icon} size={18} />
              </span>
            </button>
          </div>
        ) : (
          // One row on every phone (owner 2026-11-22: in the Add a product sheet Enhance and send fell to a line
          // of their own): the row is a size container, and below 320 px — the image button and Quality take the
          // room — Enhance keeps its wand and drops its word, still named "Enhance" to touch and assistive tech.
          <div className={cn("flex items-center [container-type:inline-size]", takesImage ? "gap-x-2" : "gap-4")}>
            <button
              type="button"
              onClick={startVoice}
              disabled={disabled || !voice.supported}
              aria-label={voice.supported ? "Speak your idea" : "Voice input isn't available in this browser"}
              title={voice.supported ? undefined : "Voice input isn't available in this browser"}
              className="-my-3 -ml-3 inline-flex size-[44px] shrink-0 items-center justify-center rounded-full text-[color:var(--color-icon-default)] outline-none transition-colors duration-fast hover:bg-bg-subtle active:bg-bg-subtle focus-visible:ring-2 focus-visible:ring-border-focus disabled:cursor-not-allowed disabled:text-[color:var(--color-icon-disabled)] disabled:hover:bg-transparent"
            >
              <Icon icon={Mic01Icon} size={20} />
            </button>
            {takesImage && (
              <>
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  disabled={disabled}
                  aria-label={inspiration ? "Change the inspiration image" : "Add an inspiration image"}
                  className="-my-3 inline-flex size-[44px] shrink-0 items-center justify-center rounded-full text-[color:var(--color-icon-default)] outline-none transition-colors duration-fast hover:bg-bg-subtle active:bg-bg-subtle focus-visible:ring-2 focus-visible:ring-border-focus disabled:cursor-not-allowed disabled:text-[color:var(--color-icon-disabled)] disabled:hover:bg-transparent"
                >
                  <Icon icon={ImageAdd01Icon} size={20} />
                </button>
                <input
                  ref={fileRef}
                  type="file"
                  accept={INSPIRATION_TYPES.join(",")}
                  className="sr-only"
                  tabIndex={-1}
                  aria-hidden
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    e.target.value = "";
                    if (file) void takeImage(file);
                  }}
                />
              </>
            )}
            {extra}
            <span className="ml-auto flex shrink-0 items-center gap-4">
              {!(enhanceOnText && !trimmed) && (
              <button
                type="button"
                onClick={enhance}
                disabled={disabled || !trimmed || refining || !online}
                aria-busy={refining || undefined}
                aria-label="Enhance"
                title={!online ? OFFLINE_REASON : "Enhance"}
                className={cn(
                  T.body, "-my-3 inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-md px-2 outline-none transition-colors duration-fast active:bg-bg-subtle focus-visible:ring-2 focus-visible:ring-border-focus disabled:cursor-not-allowed disabled:active:bg-transparent",
                  refining ? "text-text-brand" : "text-text-primary disabled:text-text-disabled",
                )}
              >
                <span className={cn("inline-flex shrink-0", refining && "motion-safe:animate-spin")}>
                  <Icon icon={refining ? Refresh01Icon : MagicWand01Icon} size={16} />
                </span>
                {/* Only a box with the image button or Quality runs short of room; the chat's keeps the word. */}
                <span aria-hidden className={takesImage || extra ? "hidden [@container(min-width:320px)]:inline" : undefined}>
                  Enhance
                </span>
              </button>
              )}
              {onStop && !trimmed ? (
                <button
                  type="button"
                  onClick={onStop}
                  aria-label={stopLabel}
                  title="Stop"
                  className="group -my-3 -mr-3 inline-flex size-[44px] shrink-0 items-center justify-center outline-none"
                >
                  {/* A filled square, the stop sign every player and chat app uses; an outlined one read as a checkbox. */}
                  <span className="inline-flex size-[32px] items-center justify-center rounded-md border-[length:var(--border-width-1)] border-solid border-border bg-bg-surface-raised text-text-primary transition-colors duration-fast group-hover:bg-bg-subtle group-active:bg-bg-subtle group-focus-visible:ring-2 group-focus-visible:ring-border-focus">
                    <span aria-hidden className="size-[12px] rounded-sm bg-current" />
                  </span>
                </button>
              ) : (
              <button
                type="button"
                onClick={() => void send()}
                aria-disabled={!ready || undefined}
                aria-busy={working || undefined}
                aria-label={sendKind === "generate" ? "Generate" : "Send"}
                className={cn("group -my-3 -mr-3 inline-flex size-[44px] shrink-0 items-center justify-center outline-none", !(ready || working) && "cursor-not-allowed")}
              >
                <span
                  className={cn(
                    "inline-flex size-[32px] items-center justify-center rounded-md transition-colors duration-fast group-focus-visible:ring-2 group-focus-visible:ring-border-focus",
                    ready || working
                      ? "bg-bg-brand text-[color:var(--color-icon-on-brand)] group-hover:bg-bg-brand-hover group-active:bg-bg-brand-hover"
                      : "bg-bg-subtle text-[color:var(--color-icon-disabled)]",
                  )}
                >
                  <span className={cn("inline-flex", working && "motion-safe:animate-spin")}>
                    <Icon icon={working ? Refresh01Icon : sendKind === "generate" ? AiMagicIcon : ArrowUp02Icon} size={18} />
                  </span>
                </span>
              </button>
              )}
            </span>
          </div>
        )}
      </div>
      {enhanceFailed && (
        <p role="status" className={T.meta}>
          Couldn&apos;t enhance — your words are unchanged.
        </p>
      )}
      {held && (
        <p role="status" className={cn(T.meta, "text-text-error")}>
          {held}
        </p>
      )}
      {imageError && (
        <p role="status" className={cn(T.meta, "text-text-error")}>
          {imageError}
        </p>
      )}
      {mic.sheet}
    </div>
  );
}
