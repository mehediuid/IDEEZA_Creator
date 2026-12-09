// An IC drawn as a real schematic symbol (owner 2026-12-07: "arrange the parts so it looks real"): a body sized to
// its pins, a lead out of each side, the pin's name inside, the designator above and the part's name below. The
// build's sheet (from-build.ts) writes it on the `ic` object as `props.sym`; the canvas draws it (glyphs.tsx
// `icSymbolGlyph`), and Convert (schematic-to-pcb.ts) reads the leads' tips as the part's pins, since a symbol this
// size has its pins farther from its centre than Convert's 30 px reach.
//
// Pure, relative imports only (node:test).

/** How far a lead reaches out of the body. */
export const SYM_LEAD = 10;

export type IcSymbolPin = { name: string; side: "left" | "right"; dy: number };
/** `lead` and `font`: a symbol the sheet drew larger than its smallest size says how long its leads are and how big
 *  its pin names; a symbol without them has SYM_LEAD leads and 7 px names. */
export type IcSymbol = { w: number; h: number; pins: IcSymbolPin[]; lead?: number; font?: number };

const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);

/** The symbol an object's props carry, or null when they carry none (any other IC keeps its small glyph). */
export function icSymbolOf(props: Record<string, unknown> | undefined): IcSymbol | null {
  const s = props?.sym as Partial<IcSymbol> | undefined;
  if (!s || !isNum(s.w) || !isNum(s.h) || !Array.isArray(s.pins)) return null;
  const pins = s.pins.filter(
    (p): p is IcSymbolPin => !!p && typeof p.name === "string" && (p.side === "left" || p.side === "right") && isNum(p.dy),
  );
  return { w: s.w, h: s.h, pins, ...(isNum(s.lead) ? { lead: s.lead } : {}), ...(isNum(s.font) ? { font: s.font } : {}) };
}

/** How far the symbol's leads reach out of its body. */
export const leadOf = (sym: IcSymbol) => sym.lead ?? SYM_LEAD;

/** A pin's lead tip, from the symbol's centre (rotation 0). */
export function pinTipOf(sym: IcSymbol, pin: IcSymbolPin): { dx: number; dy: number } {
  return { dx: (pin.side === "left" ? -1 : 1) * (sym.w / 2 + leadOf(sym)), dy: pin.dy };
}

/** About how wide a line of text draws at `size` px (the canvas's sans-serif; enough to keep words apart). */
export function textWidthOf(text: string, size: number): number {
  return text.length * size * 0.6;
}
