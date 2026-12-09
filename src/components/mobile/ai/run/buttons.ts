/** How buttons are used on the phone run (owner 2026-12-09, 2026-12-10). */
// One brand fill on the run screen, the step forward: Save → Publish → Open project in the top bar. A button that acts
// on one thing on the page (the strip's Answer / Review / Continue / Buy credits, the picture's Try again, a viewer's
// Ask about …) is a small quiet DS Button: secondary, sm (32 tall), its touch area grown to 44 pt by `HIT`. Cancel
// beside it is ghost sm. Sheets keep their one footer primary (M09). Owner: "Try again in the brand colour while Save,
// the important one, looks quiet; we have many button styles but use two".
//
// The one exception is a priced go-ahead — a change's Make the change — which says what it costs inside the button
// (the DS CreditBadge, as the web's card) and is the DS white button so the eye finds it (owner 2026-12-10: "the cost
// used to be inside the button; use our white button"). The DS's inverse is white in both themes and meant for dark
// grounds, so on the light page, where a white button needs its edge, it is the secondary (white with an edge there).
import { useTheme } from "@/components/theme-provider";

export const HIT = "relative after:absolute after:inset-x-0 after:-inset-y-3 after:content-['']";

/** The DS white button for the page's theme: inverse on dark, secondary (white with its edge) on light. */
export function useWhiteButton(): "inverse" | "secondary" {
  return useTheme().resolvedTheme === "dark" ? "inverse" : "secondary";
}
