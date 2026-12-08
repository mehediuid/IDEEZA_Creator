// IDEEZA Design System — A22 Progress Bar (Figma 731:704). The fill slides in
// from the left, not resized (AGENTS.md UI/UX rules: animate transform, not
// width) and not scaled, so its end keeps radius/sm at every value as in Figma.
//
// `size="sm"` (code only, owner 2026-12-08 on a build card in the AI conversation: "so thick in such a small
// place"): a line border/width/2 tall whose track is the Divider's colour, so in a small card it can stand where the
// card's rule would be — the rule itself fills up — and never reads as a second, heavy bar.
import { cn } from "@/lib/utils";

export function ProgressBar({
  value,
  label,
  size = "md",
  className,
}: {
  value: number;
  label: string;
  size?: "md" | "sm";
  className?: string;
}) {
  const v = Math.min(100, Math.max(0, value));
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(v)}
      className={cn(
        "w-full shrink-0 overflow-hidden",
        size === "sm" ? "h-[var(--border-width-2)] bg-border-subtle" : "h-[8px] rounded-sm bg-bg-subtle",
        className,
      )}
    >
      <div
        className={cn(
          "h-full w-full bg-bg-brand transition-transform duration-normal ease-decelerate motion-reduce:transition-none",
          size === "md" && "rounded-sm",
        )}
        style={{ transform: `translateX(${v - 100}%)` }}
      />
    </div>
  );
}
