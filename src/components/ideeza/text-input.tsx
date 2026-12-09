"use client";

// IDEEZA Design System — Text Input (+ Textarea)
//
// The field the DS was missing: every text field in the app was hand-rolled at
// its call site, so no two agreed on height, radius or focus treatment. It
// follows Figma Text Input (227:2517) on the shared field ramp, sm 32 ·
// radius/lg · px 10 │ md 36 · radius/lg · px 10 │ lg 40 · radius/xl · px 12 │
// xl 44 · radius/xl · px 12, value type 14/20 up to lg and 16/24 at xl — the
// same heights A06 Select, A07 Search and A12 Number Input use for the same
// names. 2xl 48 · radius/2xl · px 16 · 16/24 is A01's 2XL step (the button the
// phone's Log In and Sign up forms end on), so a form's fields can match it. The border is 1.5 px; focus is the focus border plus the 3 px halo,
// and an error keeps its border and takes the danger halo.
//
// `suffix` carries a unit adornment inside the field (mm · mil · USD), which
// is what a dimension or amount field needs — the unit belongs to the value.
// Text is Figma's Suffix Text addon: a bg/subtle segment at least 60 wide,
// the unit centred in it in text/secondary. Anything else (an icon) sits where
// Figma's right icon does, inside the field's padding.
//
// `leading` is Figma's Left Icon (hasLeftIcon): a 16 px icon in icon/default
// inside the field's padding, 8 before the value.

import * as React from "react";
import { cn } from "@/lib/utils";

/** Where every field reads at the type scale's 14, its 44 and 48 px fields too: the phone app sets "md" at its root
 *  (owner 2026-12-09, "all fields" at 14 like the text around them; iPhone's zoom into a field under 16 is stopped there
 *  by the viewport, components/mobile/ios-no-zoom.ts). Left at "step", each size keeps its own text (the web). */
export const FieldTextContext = React.createContext<"step" | "md">("step");

const SIZES = {
  sm: { h: 32, radius: "var(--radius-lg)", px: "var(--spacing-5)", text: "text-[length:var(--font-size-md)]", lh: "leading-md" },
  md: { h: 36, radius: "var(--radius-lg)", px: "var(--spacing-5)", text: "text-[length:var(--font-size-md)]", lh: "leading-md" },
  lg: { h: 40, radius: "var(--radius-xl)", px: "var(--spacing-6)", text: "text-[length:var(--font-size-md)]", lh: "leading-md" },
  xl: { h: 44, radius: "var(--radius-xl)", px: "var(--spacing-6)", text: "text-[length:var(--font-size-lg)]", lh: "leading-lg" },
  "2xl": { h: 48, radius: "var(--radius-2xl)", px: "var(--spacing-8)", text: "text-[length:var(--font-size-lg)]", lh: "leading-lg" },
} as const;

type Size = keyof typeof SIZES;

// The border width is a style (as the height and radius are): `border-1-5`
// is dropped by tailwind-merge beside a border colour.
const shell = (invalid?: boolean, disabled?: boolean) =>
  cn(
    "flex items-stretch overflow-hidden border-solid bg-[var(--color-input-bg)] transition-[border-color,box-shadow] duration-fast",
    disabled
      ? "cursor-not-allowed border-[var(--color-input-border-disabled)] bg-[var(--color-input-bg-disabled)]"
      : invalid
        ? "border-[var(--color-input-border-error)] focus-within:shadow-focus-danger"
        : "border-[var(--color-input-border)] hover:border-[var(--color-input-border-hover)] focus-within:border-[var(--color-input-border-focus)] focus-within:shadow-focus-brand",
  );

const field = (s: { text: string; lh: string }) =>
  cn(
    "min-w-0 flex-1 bg-transparent text-[color:var(--color-input-text)] outline-none font-[family-name:var(--font-family-body)]",
    "placeholder:text-[color:var(--color-input-placeholder)] disabled:cursor-not-allowed disabled:text-[color:var(--color-text-disabled)]",
    s.text,
    s.lh,
  );

export interface TextInputProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "size" | "onChange"> {
  value?: string;
  onValueChange?: (value: string) => void;
  size?: Size;
  invalid?: boolean;
  /** Unit or action adornment rendered inside the field, on the right. */
  suffix?: React.ReactNode;
  /** A control inside the field, on the right, that the keyboard and screen
   *  readers reach (a show-password toggle) — `suffix` is decoration only. */
  action?: React.ReactNode;
  /** Figma's Left Icon: a 16 px icon before the value (decoration only). */
  leading?: React.ReactNode;
  /** Text Input Type=Prefix Text: fixed text before the value, on the subtle
   *  ground the unit suffix uses ("ideeza.com/creators/", "x.com/"). */
  prefixText?: string;
  containerClassName?: string;
}

export const TextInput = React.forwardRef<HTMLInputElement, TextInputProps>(function TextInput(
  { value, onValueChange, size = "md", invalid, suffix, action, leading, prefixText, disabled, className, containerClassName, ...props },
  ref,
) {
  const text = React.useContext(FieldTextContext);
  const s = text === "md" ? { ...SIZES[size], text: SIZES.md.text, lh: SIZES.md.lh } : SIZES[size];
  const unit = typeof suffix === "string" || typeof suffix === "number";
  const trailing = suffix || action;
  return (
    <div
      className={cn(shell(invalid, disabled), containerClassName)}
      style={{ height: s.h, borderRadius: s.radius, borderWidth: "var(--border-width-1-5)" }}
    >
      {leading ? (
        <span
          aria-hidden
          className="inline-flex shrink-0 items-center text-[color:var(--color-icon-default)] [&_svg]:size-[16px]"
          style={{ paddingLeft: s.px }}
        >
          {leading}
        </span>
      ) : null}
      {prefixText ? (
        <span
          aria-hidden
          className={cn(
            "inline-flex shrink-0 items-center whitespace-nowrap bg-[var(--color-bg-subtle)] font-[family-name:var(--font-family-body)]",
            disabled ? "text-[color:var(--color-input-placeholder)]" : "text-[color:var(--color-text-secondary)]",
            s.text,
            s.lh,
          )}
          style={{ paddingLeft: s.px, paddingRight: s.px }}
        >
          {prefixText}
        </span>
      ) : null}
      <input
        ref={ref}
        value={value}
        disabled={disabled}
        onChange={(e) => onValueChange?.(e.target.value)}
        className={cn(field(s), className)}
        // Figma keeps 8 between the value and whatever trails it.
        style={{ paddingLeft: leading ? "var(--spacing-4)" : s.px, paddingRight: trailing ? "var(--spacing-4)" : s.px }}
        {...props}
      />
      {action ? <span className="inline-flex shrink-0 items-center pr-[var(--spacing-2)]">{action}</span> : null}
      {suffix ? (
        unit ? (
          <span
            aria-hidden
            className={cn(
              "inline-flex min-w-[64px] shrink-0 items-center justify-center bg-[var(--color-bg-subtle)] pr-[var(--spacing-5)] font-[family-name:var(--font-family-body)]",
              disabled ? "text-[color:var(--color-input-placeholder)]" : "text-[color:var(--color-text-secondary)]",
              s.text,
              s.lh,
            )}
          >
            {suffix}
          </span>
        ) : (
          <span aria-hidden className="inline-flex shrink-0 items-center text-[color:var(--color-text-tertiary)]" style={{ paddingRight: s.px }}>
            {suffix}
          </span>
        )
      ) : null}
    </div>
  );
});

export interface TextareaProps extends Omit<React.TextareaHTMLAttributes<HTMLTextAreaElement>, "onChange"> {
  value?: string;
  onValueChange?: (value: string) => void;
  invalid?: boolean;
  containerClassName?: string;
  /** Controls drawn inside the field, under the text — a prompt box's quality menu and Send (owner
   *  2026-12-05: "quality and Send are best inside the text box"). The field stays one box and lights
   *  while anything in it has focus. */
  footer?: React.ReactNode;
  /** What rides with the words, drawn inside the field above them — a prompt box's attached part tag
   *  (owner 2026-12-06: a part picked in the 3D model goes with the message as a tag). */
  header?: React.ReactNode;
}

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(function Textarea(
  { value, onValueChange, invalid, disabled, rows = 4, className, containerClassName, footer, header, ...props },
  ref,
) {
  const s = SIZES.md;
  // Figma Textarea (223:492) Rows=MD: radius/xl, 1.5 px border, padding 12 top,
  // 14 across, 8 below. Height stays the caller's `rows`.
  return (
    <div
      className={cn(shell(invalid, disabled), (footer != null || header != null) && "flex-col", containerClassName)}
      style={{ borderRadius: "var(--radius-xl)", borderWidth: "var(--border-width-1-5)" }}
    >
      {header != null && <div className="flex flex-wrap items-center gap-[var(--spacing-2)] px-[var(--spacing-5)] pt-[var(--spacing-5)]">{header}</div>}
      <textarea
        ref={ref}
        value={value}
        rows={rows}
        disabled={disabled}
        onChange={(e) => onValueChange?.(e.target.value)}
        className={cn(field(s), "resize-y pb-[var(--spacing-4)]", header != null ? "pt-[var(--spacing-4)]" : "pt-[var(--spacing-6)]", className)}
        style={{ paddingInline: "var(--spacing-7)" }}
        {...props}
      />
      {footer != null && <div className="flex items-center gap-[var(--spacing-2)] px-[var(--spacing-4)] pb-[var(--spacing-4)]">{footer}</div>}
    </div>
  );
});
