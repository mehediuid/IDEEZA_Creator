// A built product's parts on the board as the packages they really come in (owner 2026-12-07: "Yes, add footprints"
// — the board drew every IC as the same SOIC-8, so the USB-C socket looked like a chip).
//
// The build names its parts ("USB-C connector", "3V3 LDO", "ESP32", "WS2812 LED ring") but no packages, so the
// package is read off the part's name the way an engineer would pick it: a USB-C socket is a 6-pin power receptacle
// on the board's edge, an LDO is a SOT-223, an ESP32 is the WROOM module with its antenna at the board's edge, a
// WS2812 is the 5050 LED, and a part that lives loose in the case (a motor, an LED ring, an ultrasonic sensor) meets
// the board at a JST-PH or pin-header connector. A name no rule knows keeps the honest stand-in, a standard SOIC-8,
// and the import notice says so.
//
// Geometry is the datasheet's nominal land in millimetres, drawn at the board's scale (1 mm = 10 px), every pad
// numbered as the datasheet numbers it and named for the pins it takes (`fn`), so Convert lands VBUS on the VBUS
// pads and SDA on the module's SDA pin, not on whichever pad faces that way.
//
// Pure and deterministic, relative imports only (node:test).

import type { ConceptPartCategory } from "../create/concept";
import { MEMORY } from "../create/build-artifacts";

/** 1 mm on the board, in canvas px (the rule DRC, the exporters and the 3D view use). */
const MM = 10;
/** Millimetres to px, to 0.01 px (never -0, so a land reads back from its JSON as it was). */
const m = (v: number) => Math.round(v * MM * 100) / 100 + 0;

export type LandPad = {
  /** The pad's number, as the datasheet numbers it. */
  n: number;
  /** Centre and size, px around the footprint's centre. */
  x: number;
  y: number;
  w: number;
  h: number;
  shape: "rect" | "round" | "oval";
  /** Px — a through-hole pad's drill; none on a surface pad. */
  drill?: number;
  /** The pin names this pad takes, its own name first ("VBUS", "GND", "SDA"; "VCC" for any supply in, "IO" for any
   *  signal). A pad with none takes a pin only once every named one has its pad. */
  fn?: string[];
};

export type LandSilk =
  | { k: "rect"; x: number; y: number; w: number; h: number; dash?: boolean }
  | { k: "line"; x1: number; y1: number; x2: number; y2: number }
  | { k: "dot"; x: number; y: number; r: number }
  | { k: "circle"; x: number; y: number; r: number };

/** How the 3D view draws the body. */
export type LandLook = "usb" | "module" | "led" | "ic" | "chip" | "header" | "jst" | "crystal" | "buzzer" | "button" | "coin";

export type Land = {
  /** What a person reads: "USB-C receptacle, 6-pin". */
  name: string;
  /** The footprint's library name: "USB_C_Receptacle_6P". */
  fp: string;
  pads: LandPad[];
  /** The body seen from above, px, around the footprint's centre. */
  body: { x: number; y: number; w: number; h: number };
  /** The body's height over the board, mm. */
  height: number;
  look: LandLook;
  silk: LandSilk[];
  /** Copper stays out of these boxes on both layers — a module's antenna. Px, centre and size. */
  keepout?: Array<{ x: number; y: number; w: number; h: number }>;
  /** The part sits on this board edge, its front `overhang` px past it (a socket a plug goes into, an antenna). */
  edge?: { side: "left" | "top"; overhang: number };
  /** Pads that answer to one name are joined (a USB-C socket's two VBUS and two GND pads). */
  tie?: boolean;
  /** Pins go to pads in order, the symbol's first pin to pad 1 — a wire-to-board connector. */
  seq?: boolean;
  /** Which way a track leaves each pad: "x" sideways, away from the body (a row of pins), "y" up or down (a coin cell's
   *  centre pad, between its side contacts); otherwise straight out from the part's centre. */
  fan?: "x" | "y";
};

// ───────────────────────────── generators ─────────────────────────────

const rect = (n: number, x: number, y: number, w: number, h: number, fn?: string[]): LandPad => ({
  n, x: m(x), y: m(y), w: m(w), h: m(h), shape: "rect", ...(fn ? { fn } : {}),
});
const tht = (n: number, x: number, y: number, d: number, drill: number, shape: "round" | "rect" | "oval" = "round", h = d, fn?: string[]): LandPad => ({
  n, x: m(x), y: m(y), w: m(d), h: m(h), shape, drill: m(drill), ...(fn ? { fn } : {}),
});
const bodyBox = (w: number, h: number, x = 0, y = 0) => ({ x: m(x), y: m(y), w: m(w), h: m(h) });
const outline = (w: number, h: number, x = 0, y = 0, dash = false): LandSilk => ({ k: "rect", x: m(x), y: m(y), w: m(w), h: m(h), ...(dash ? { dash } : {}) });
const dot = (x: number, y: number, r = 0.3): LandSilk => ({ k: "dot", x: m(x), y: m(y), r: m(r) });

type Fn = Record<number, string[]>;

/** Two columns of pads, pin 1 at the top left, counted down the left and up the right (SOIC, SSOP, SOT, DFN, LGA). */
function dual(o: {
  name: string; fp: string; count: number; pitch: number; span: number; padL: number; padW: number;
  body: [number, number]; height: number; fn?: Fn; look?: LandLook; epad?: [number, number];
}): Land {
  const left = Math.ceil(o.count / 2), right = o.count - left;
  const pads: LandPad[] = [];
  for (let i = 0; i < left; i++) pads.push(rect(i + 1, -o.span / 2, (i - (left - 1) / 2) * o.pitch, o.padL, o.padW, o.fn?.[i + 1]));
  for (let i = 0; i < right; i++) {
    // An odd count (SOT-23-5) puts its right pins at the column's ends, as the package is.
    const at = right === left ? left - 1 - i : right === 2 && left === 3 ? [2, 0][i] : left - 1 - i;
    pads.push(rect(left + i + 1, o.span / 2, (at - (left - 1) / 2) * o.pitch, o.padL, o.padW, o.fn?.[left + i + 1]));
  }
  if (o.epad) pads.push(rect(o.count + 1, 0, 0, o.epad[0], o.epad[1]));
  const [bw, bh] = o.body;
  return {
    name: o.name, fp: o.fp, pads, body: bodyBox(bw, bh), height: o.height, look: o.look ?? "ic",
    silk: [outline(bw, bh), dot(-bw / 2 - 0.55, -((left - 1) / 2) * o.pitch, 0.25)],
  };
}

/** Four rows of pads, pin 1 at the left side's top, counted anticlockwise (TQFP, QFN). */
function quad(o: {
  name: string; fp: string; count: number; pitch: number; span: number; padL: number; padW: number;
  body: number; height: number; fn?: Fn; epad?: number;
}): Land {
  const k = o.count / 4;
  const pads: LandPad[] = [];
  const at = (i: number) => (i - (k - 1) / 2) * o.pitch;
  let n = 1;
  for (let i = 0; i < k; i++, n++) pads.push(rect(n, -o.span, at(i), o.padL, o.padW, o.fn?.[n]));
  for (let i = 0; i < k; i++, n++) pads.push(rect(n, at(i), o.span, o.padW, o.padL, o.fn?.[n]));
  for (let i = 0; i < k; i++, n++) pads.push(rect(n, o.span, -at(i), o.padL, o.padW, o.fn?.[n]));
  for (let i = 0; i < k; i++, n++) pads.push(rect(n, -at(i), -o.span, o.padW, o.padL, o.fn?.[n]));
  if (o.epad) pads.push(rect(o.count + 1, 0, 0, o.epad, o.epad));
  return {
    name: o.name, fp: o.fp, pads, body: bodyBox(o.body, o.body), height: o.height, look: "ic",
    silk: [outline(o.body, o.body), dot(-o.span - o.padL / 2 - 0.4, at(0) - 0.5, 0.25)],
  };
}

/** A radio module on castellated pads along its left side, its bottom and its right side, its antenna at the top
 *  (ESP32-WROOM, ESP-12F). The antenna end keeps copper out and sits on the board's top edge. */
function castellated(o: {
  name: string; fp: string; w: number; h: number; antenna: number; left: number; bottom: number; right: number;
  pitch: number; padL: number; padW: number; endGap: number; height: number; fn?: Fn;
}): Land {
  const pads: LandPad[] = [];
  const low = o.h / 2 - o.endGap; // the lowest side pad's centre
  let n = 1;
  for (let i = 0; i < o.left; i++, n++) pads.push(rect(n, -o.w / 2, low - (o.left - 1 - i) * o.pitch, o.padL, o.padW, o.fn?.[n]));
  for (let i = 0; i < o.bottom; i++, n++) pads.push(rect(n, (i - (o.bottom - 1) / 2) * o.pitch, o.h / 2, o.padW, o.padL, o.fn?.[n]));
  for (let i = 0; i < o.right; i++, n++) pads.push(rect(n, o.w / 2, low - i * o.pitch, o.padL, o.padW, o.fn?.[n]));
  const top = -o.h / 2;
  return {
    name: o.name, fp: o.fp, pads, body: bodyBox(o.w, o.h), height: o.height, look: "module",
    silk: [
      outline(o.w, o.h),
      // The antenna end, marked off as the module's own drawing marks it.
      outline(o.w, o.antenna, 0, top + o.antenna / 2, true),
      dot(-o.w / 2 - 1.1, low - (o.left - 1) * o.pitch, 0.3),
    ],
    keepout: [{ x: 0, y: m(top + o.antenna / 2), w: m(o.w), h: m(o.antenna) }],
    edge: { side: "top", overhang: 0 },
  };
}

/** One row of through-hole pins, pin 1 square at the top: a JST-PH or a 2.54 mm header a wire or a module plugs into. */
function row(o: { name: string; fp: string; n: number; pitch: number; pad: [number, number]; drill: number; body: [number, number]; bodyX?: number; height: number; look: LandLook }): Land {
  const pads: LandPad[] = [];
  for (let i = 0; i < o.n; i++) {
    const y = (i - (o.n - 1) / 2) * o.pitch;
    pads.push(tht(i + 1, 0, y, o.pad[0], o.drill, i === 0 ? "rect" : o.pad[0] === o.pad[1] ? "round" : "oval", o.pad[1]));
  }
  const [bw, bh] = o.body;
  return {
    name: o.name, fp: o.fp, pads, body: bodyBox(bw, bh, o.bodyX ?? 0), height: o.height, look: o.look, seq: true, fan: "x",
    silk: [outline(bw, bh, o.bodyX ?? 0)],
  };
}

const jstPh = (n: number): Land =>
  row({ name: `JST-PH ${n}-pin connector`, fp: `JST_PH_B${n}B-PH-K_1x${String(n).padStart(2, "0")}_P2.00mm_Vertical`, n, pitch: 2, pad: [1.75, 1.2], drill: 0.75, body: [4.5, 2 * (n - 1) + 3.9], bodyX: 0.55, height: 6, look: "jst" });
const header = (n: number): Land =>
  row({ name: `Pin header 1×${n}, 2.54 mm`, fp: `PinHeader_1x${String(n).padStart(2, "0")}_P2.54mm_Vertical`, n, pitch: 2.54, pad: [1.7, 1.7], drill: 1.0, body: [2.54, 2.54 * n], height: 8.5, look: "header" });

// ───────────────────────────── the packages ─────────────────────────────

const VCC = ["VCC", "VDD", "3V3", "5V", "VIN", "VBUS", "VBAT"];

/** A USB-C socket for power: VBUS, GND and the two CC pins, its shell's four tabs, the opening over the left edge. */
function usbC(): Land {
  const x = 3.9; // the pad row, behind the shell
  const ys: Array<[number, number, number, string[] | undefined]> = [
    [1, -3.2, 0.8, ["GND"]], [2, -2.0, 0.8, ["VBUS", ...VCC]], [3, -0.6, 0.6, ["CC1"]],
    [4, 0.6, 0.6, ["CC2"]], [5, 2.0, 0.8, ["VBUS", ...VCC]], [6, 3.2, 0.8, ["GND"]],
  ];
  const pads: LandPad[] = ys.map(([n, y, w, fn]) => rect(n, x, y, 1.2, w, fn));
  // The shell's tabs: slotted through-holes, tied to nothing here.
  for (const [n, tx, ty, h] of [[7, -2.1, -4.32, 2.0], [8, -2.1, 4.32, 2.0], [9, 1.9, -4.32, 1.6], [10, 1.9, 4.32, 1.6]] as const) {
    pads.push(tht(n, tx, ty, 1.0, 0.6, "oval", h));
  }
  return {
    name: "USB-C receptacle, 6-pin", fp: "USB_C_Receptacle_GCT_USB4125_6P", pads,
    body: bodyBox(7.35, 8.94), height: 3.2, look: "usb",
    silk: [outline(7.35, 8.94)],
    edge: { side: "left", overhang: m(1.2) }, tie: true,
  };
}

function microUsb(): Land {
  const fn: Fn = { 1: ["VBUS", ...VCC], 2: ["D-"], 3: ["D+"], 4: ["ID"], 5: ["GND"] };
  const pads: LandPad[] = [1, 2, 3, 4, 5].map((n) => rect(n, 2.7, (n - 3) * 0.65, 1.35, 0.4, fn[n]));
  pads.push(tht(6, -0.1, -3.5, 1.4, 0.8, "oval", 1.9), tht(7, -0.1, 3.5, 1.4, 0.8, "oval", 1.9));
  return {
    name: "Micro-USB B receptacle", fp: "USB_Micro-B_Molex_105017-0001", pads, body: bodyBox(5, 7.5), height: 2.8, look: "usb",
    silk: [outline(5, 7.5)], edge: { side: "left", overhang: m(0.8) },
  };
}

/** The AMS1117-style LDO: GND, VOUT, VIN under it, the VOUT tab above. */
const sot223 = (): Land => {
  const pads = [
    rect(1, -2.3, 3.15, 1.0, 2.0, ["GND", "ADJ"]),
    rect(2, 0, 3.15, 1.0, 2.0, ["VOUT", "3V3", "VCC_OUT"]),
    rect(3, 2.3, 3.15, 1.0, 2.0, ["VIN", "VBUS", "VBAT", "5V", "VCC"]),
    // The tab is pin 2 again, and is joined to it.
    rect(4, 0, -3.15, 3.25, 2.0, ["VOUT", "3V3", "VCC_OUT"]),
  ];
  return { name: "SOT-223", fp: "SOT-223-3_TabPin2", pads, body: bodyBox(6.5, 3.5), height: 1.8, look: "ic", silk: [outline(6.5, 3.5), dot(-3.8, 3.15, 0.25)], tie: true };
};

const sot23_5 = (fn?: Fn): Land =>
  dual({ name: "SOT-23-5", fp: "SOT-23-5", count: 5, pitch: 0.95, span: 2.6, padL: 1.1, padW: 0.6, body: [1.6, 2.9], height: 1.1, fn });

/** The 5050 addressable LED: VDD, DOUT on the left, GND, DIN on the right. */
const ws2812 = (): Land => {
  const pads = [
    rect(1, -2.45, -1.65, 1.5, 0.9, ["VDD", "VCC", ...VCC]),
    rect(2, -2.45, 1.65, 1.5, 0.9, ["DOUT"]),
    rect(3, 2.45, 1.65, 1.5, 0.9, ["GND", "VSS"]),
    rect(4, 2.45, -1.65, 1.5, 0.9, ["DIN", "DATA", "IO"]),
  ];
  return { name: "WS2812B, 5050", fp: "LED_WS2812B_PLCC4_5.0x5.0mm_P3.2mm", pads, body: bodyBox(5, 5), height: 1.6, look: "led", silk: [outline(5, 5), dot(-3.6, -1.65, 0.3)] };
};

const led0805 = (): Land => ({
  name: "LED 0805", fp: "LED_0805_2012Metric",
  pads: [rect(1, -0.95, 0, 1.0, 1.3, ["K", "GND"]), rect(2, 0.95, 0, 1.0, 1.3, ["A", "VCC"])],
  body: bodyBox(2.0, 1.25), height: 0.8, look: "led", silk: [outline(2.0, 1.25)],
});

const crystal3225 = (): Land => ({
  name: "Crystal, 3.2 × 2.5 mm", fp: "Crystal_SMD_3225-4Pin_3.2x2.5mm",
  pads: [rect(1, -1.1, 0.8, 1.4, 1.15), rect(2, 1.1, 0.8, 1.4, 1.15, ["GND"]), rect(3, 1.1, -0.8, 1.4, 1.15), rect(4, -1.1, -0.8, 1.4, 1.15, ["GND"])],
  body: bodyBox(3.2, 2.5), height: 0.8, look: "crystal", silk: [outline(3.2, 2.5)],
});

const tactile = (): Land => ({
  name: "Tactile switch, 6 × 6 mm", fp: "SW_SPST_TL3342",
  pads: [rect(1, -3.1, -1.85, 1.8, 1.1, ["IO", "SW"]), rect(2, 3.1, -1.85, 1.8, 1.1, ["IO", "SW"]), rect(3, -3.1, 1.85, 1.8, 1.1, ["GND"]), rect(4, 3.1, 1.85, 1.8, 1.1, ["GND"])],
  body: bodyBox(6, 6), height: 3.5, look: "button", silk: [outline(6, 6), { k: "circle", x: 0, y: 0, r: m(1.75) }],
});

const buzzer = (): Land => ({
  name: "Buzzer, 12 mm", fp: "Buzzer_12x9.5RM7.6",
  pads: [tht(1, -3.8, 0, 2.0, 1.0, "rect", 2.0, ["VCC", "IO", ...VCC]), tht(2, 3.8, 0, 2.0, 1.0, "round", 2.0, ["GND"])],
  body: bodyBox(12, 12), height: 9.5, look: "buzzer", silk: [{ k: "circle", x: 0, y: 0, r: m(6) }],
});

const relay = (): Land => ({
  name: "Relay, SRD-05VDC", fp: "Relay_SPDT_SANYOU_SRD_Series_Form_C",
  pads: [tht(1, -6.0, 0, 2.2, 1.3, "rect", 2.2, ["IO", "IN"]), tht(2, -4.0, -6.0, 2.2, 1.3, "round", 2.2, ["VCC", ...VCC]), tht(3, -4.0, 6.0, 2.2, 1.3, "round", 2.2, ["GND"]), tht(4, 8.2, -6.0, 2.2, 1.3), tht(5, 8.2, 6.0, 2.2, 1.3)],
  body: bodyBox(19, 15.5, 1.2, 0), height: 15.5, look: "header", silk: [outline(19, 15.5, 1.2, 0)],
});

// The modules. Pin names are the datasheet's; `fn` adds the build's net names they take.
const WROOM32_FN: Fn = {
  1: ["GND"], 2: ["3V3", "VCC", "VDD", ...VCC], 15: ["GND2"], 38: ["GND3"],
  33: ["SDA", "IO21"], 36: ["SCL", "IO22"], 30: ["DIN", "IO18", "IO"], 31: ["IO19", "IO", "DOUT"], 29: ["IO5", "IO"],
  26: ["IO4", "IO"], 27: ["IO16", "IO", "RX"], 28: ["IO17", "IO", "TX"], 37: ["IO23", "IO"], 24: ["IO2", "IO"],
  10: ["IO25", "IO", "PWM"], 11: ["IO26", "IO"], 12: ["IO27", "IO"], 13: ["IO14", "IO"], 8: ["IO32", "IO"], 9: ["IO33", "IO"],
};
const wroom32 = (name = "ESP32-WROOM-32 module", fp = "RF_Module_ESP32-WROOM-32"): Land =>
  castellated({ name, fp, w: 18, h: 25.5, antenna: 6.0, left: 14, bottom: 10, right: 14, pitch: 1.27, padL: 2.0, padW: 0.9, endGap: 1.5, height: 3.1, fn: WROOM32_FN });

const c3wroom = (): Land =>
  castellated({
    name: "ESP32-C3-WROOM-02 module", fp: "RF_Module_ESP32-C3-WROOM-02", w: 18, h: 20, antenna: 6.5, left: 9, bottom: 0, right: 9,
    pitch: 1.5, padL: 1.5, padW: 0.9, endGap: 1.0, height: 3.2,
    fn: { 1: ["3V3", "VCC", "VDD", ...VCC], 9: ["GND"], 10: ["GND2"], 4: ["SDA", "IO4", "IO"], 5: ["SCL", "IO5", "IO"], 6: ["DIN", "IO6", "IO"], 7: ["IO7", "IO"], 13: ["IO10", "IO"], 14: ["IO18", "IO"], 15: ["IO19", "IO"], 16: ["IO", "RX"], 17: ["IO", "TX"] },
  });

const esp12 = (): Land =>
  castellated({
    name: "ESP-12F module", fp: "RF_Module_ESP-12E", w: 16, h: 24, antenna: 7.5, left: 8, bottom: 0, right: 8,
    pitch: 2.0, padL: 2.5, padW: 1.2, endGap: 1.5, height: 3.0,
    fn: { 8: ["VCC", "3V3", ...VCC], 9: ["GND"], 13: ["SDA", "IO4", "IO"], 14: ["SCL", "IO5", "IO"], 6: ["DIN", "IO12", "IO"], 7: ["IO13", "IO"], 5: ["IO14", "IO"], 16: ["IO", "TX"], 15: ["IO", "RX"] },
  });

const pico = (): Land => {
  const pads: LandPad[] = [];
  // GP0 · GP1 · GND · GP2 … down the left, pin 21 at the right's bottom; GP4/GP5 are I2C0's SDA/SCL.
  const left: Fn = { 1: ["DIN", "GP0", "IO"], 2: ["GP1", "IO"], 3: ["GND"], 6: ["SDA", "GP4", "IO"], 7: ["SCL", "GP5", "IO"] };
  const right: Fn = { 36: ["3V3", "VCC", ...VCC], 38: ["GND2"], 39: ["VSYS", "VIN"], 40: ["VBUS"] };
  for (let i = 0; i < 20; i++) pads.push(rect(i + 1, -8.89, (i - 9.5) * 2.54, 3.2, 1.6, left[i + 1] ?? (i % 5 === 2 ? undefined : ["IO"])));
  for (let i = 0; i < 20; i++) pads.push(rect(21 + i, 8.89, (9.5 - i) * 2.54, 3.2, 1.6, right[21 + i]));
  return { name: "Raspberry Pi Pico module", fp: "RPi_Pico_SMD", pads, body: bodyBox(21, 51), height: 3.9, look: "module", silk: [outline(21, 51), dot(-11.2, -24.1, 0.35)] };
};

/** A DIP module on two 2.54 mm rows (Arduino Nano, Pro Micro). */
function dipModule(name: string, fp: string, perSide: number, span: number, w: number, h: number, fn: Fn): Land {
  const pads: LandPad[] = [];
  for (let i = 0; i < perSide; i++) pads.push(tht(i + 1, -span / 2, (i - (perSide - 1) / 2) * 2.54, 1.7, 1.0, i === 0 ? "rect" : "round", 1.7, fn[i + 1]));
  for (let i = 0; i < perSide; i++) pads.push(tht(perSide + i + 1, span / 2, ((perSide - 1) / 2 - i) * 2.54, 1.7, 1.0, "round", 1.7, fn[perSide + i + 1]));
  return { name, fp, pads, body: bodyBox(w, h), height: 6, look: "module", silk: [outline(w, h)] };
}

const atmegaTqfp = (): Land =>
  quad({
    name: "TQFP-32", fp: "TQFP-32_7x7mm_P0.8mm", count: 32, pitch: 0.8, span: 4.3, padL: 1.5, padW: 0.55, body: 7, height: 1.2,
    fn: { 3: ["GND"], 4: ["VCC", ...VCC], 5: ["GND2"], 6: ["VCC2"], 7: ["XTAL1"], 8: ["XTAL2"], 27: ["SDA", "PC4", "IO"], 28: ["SCL", "PC5", "IO"], 12: ["DIN", "PD6", "IO"], 13: ["PD7", "IO"], 14: ["PB0", "IO"], 15: ["PB1", "IO"], 30: ["RX", "PD0"], 31: ["TX", "PD1"] },
  });

const tb6612 = (): Land =>
  dual({
    name: "SSOP-24", fp: "SSOP-24_5.3x8.2mm_P0.65mm", count: 24, pitch: 0.65, span: 7.2, padL: 1.6, padW: 0.4, body: [5.3, 8.2], height: 1.6,
    fn: { 18: ["GND"], 20: ["VCC", "3V3"], 24: ["VM", "VBUS", "VIN", "VBAT", "5V"], 23: ["PWM", "DIN", "PWMA", "IO"], 15: ["PWMB", "IO"], 21: ["AIN1", "IO"], 22: ["AIN2", "IO"], 19: ["STBY", "IO"], 1: ["AO1", "OUT"], 5: ["AO2", "OUT"] },
  });

// Sensors, at their own packages.
const bme280 = (): Land =>
  dual({ name: "LGA-8, 2.5 × 2.5 mm", fp: "Bosch_LGA-8_2.5x2.5mm_P0.65mm", count: 8, pitch: 0.65, span: 2.05, padL: 0.5, padW: 0.35, body: [2.5, 2.5], height: 0.93, fn: { 1: ["GND"], 3: ["SDA", "SDI"], 4: ["SCL", "SCK"], 8: ["VCC", "VDD", ...VCC], 6: ["VDDIO"], 7: ["GND2"] } });
const sht31 = (): Land =>
  dual({ name: "DFN-8, 2.5 × 2.5 mm", fp: "Sensirion_DFN-8-1EP_2.5x2.5mm_P0.5mm", count: 8, pitch: 0.5, span: 2.3, padL: 0.7, padW: 0.25, body: [2.5, 2.5], height: 0.9, fn: { 1: ["SDA"], 4: ["SCL"], 5: ["VCC", "VDD", ...VCC], 8: ["GND", "VSS"] } });
const sgp30 = (): Land =>
  dual({ name: "DFN-6, 2.44 × 2.44 mm", fp: "Sensirion_DFN-6-1EP_2.44x2.44mm_P0.8mm", count: 6, pitch: 0.8, span: 2.2, padL: 0.7, padW: 0.4, body: [2.44, 2.44], height: 0.85, fn: { 1: ["VCC", "VDD", ...VCC], 2: ["GND", "VSS"], 3: ["SDA"], 6: ["SCL"], 5: ["VDDH"] } });
const veml7700 = (): Land =>
  dual({ name: "VEML7700, 6.8 × 2.35 mm", fp: "Vishay_VEML7700_6.8x2.35mm", count: 4, pitch: 1.6, span: 5.6, padL: 1.2, padW: 0.8, body: [6.8, 2.35], height: 1.0, fn: { 1: ["SCL"], 2: ["VCC", "VDD", ...VCC], 3: ["GND"], 4: ["SDA"] } });
// BH1750FVI: WSOF6I, 3.0 × 1.6 mm, three leads on each short side at 0.5 mm.
const bh1750 = (): Land =>
  dual({ name: "WSOF-6, 3 × 1.6 mm", fp: "WSOF6I_3x1.6mm_P0.5mm", count: 6, pitch: 0.5, span: 2.7, padL: 0.7, padW: 0.3, body: [1.6, 3.0], height: 0.7, fn: { 1: ["VCC", "VDD", ...VCC], 2: ["ADDR"], 3: ["GND"], 4: ["SDA"], 5: ["DVI"], 6: ["SCL"] } });
const mpu6050 = (): Land =>
  quad({ name: "QFN-24, 4 × 4 mm", fp: "QFN-24-1EP_4x4mm_P0.5mm", count: 24, pitch: 0.5, span: 2.0, padL: 0.8, padW: 0.25, body: 4, height: 0.9, fn: { 13: ["VCC", "VDD", ...VCC], 18: ["GND"], 23: ["SCL"], 24: ["SDA"], 8: ["VLOGIC"], 12: ["INT", "IO"] } });
const dht = (): Land => ({
  ...row({ name: "DHT22, 4-pin 2.54 mm", fp: "Sensor_DHT22_Vertical", n: 4, pitch: 2.54, pad: [1.7, 1.7], drill: 1.0, body: [7.7, 15.1], bodyX: 2.6, height: 25, look: "header" }),
  seq: false,
  pads: [1, 2, 3, 4].map((n) => tht(n, 0, (n - 2.5) * 2.54, 1.7, 1.0, n === 1 ? "rect" : "round", 1.7, n === 1 ? ["VCC", ...VCC] : n === 2 ? ["DIN", "SDA", "IO", "DATA"] : n === 4 ? ["GND"] : undefined)),
});
const ds18b20 = (): Land => ({
  name: "TO-92", fp: "TO-92_Inline", body: bodyBox(4.8, 3.8), height: 5.2, look: "ic", silk: [outline(4.8, 3.8)],
  pads: [tht(1, -1.27, 0, 1.3, 0.75, "rect", 1.6, ["GND"]), tht(2, 0, 0, 1.3, 0.75, "oval", 1.6, ["DIN", "DQ", "IO", "SDA"]), tht(3, 1.27, 0, 1.3, 0.75, "oval", 1.6, ["VCC", ...VCC])],
});

/** The honest stand-in for a part no rule knows: a standard SOIC-8, its pins taken by where they face. */
// Avago APDS-9960: 8 pins, 3.94 × 2.36 mm.
const apds9960 = (): Land =>
  dual({ name: "APDS-9960, 3.94 × 2.36 mm", fp: "Broadcom_APDS-9960", count: 8, pitch: 0.8, span: 2.3, padL: 0.6, padW: 0.45, body: [2.36, 3.94], height: 1.35, fn: { 1: ["SDA"], 2: ["INT", "IO"], 3: ["LDR"], 4: ["LEDK"], 5: ["LEDA"], 6: ["GND"], 7: ["SCL"], 8: ["VCC", "VDD", ...VCC] } });
// Maxim MAX30102: OESIP-14, 5.6 × 3.3 mm.
const max3010x = (): Land =>
  dual({ name: "OESIP-14, 5.6 × 3.3 mm", fp: "Maxim_OESIP-14", count: 14, pitch: 0.8, span: 2.9, padL: 0.6, padW: 0.4, body: [3.3, 5.6], height: 1.55, fn: { 2: ["SCL"], 3: ["SDA"], 4: ["PGND"], 9: ["VLED"], 11: ["VCC", "VDD", ...VCC], 12: ["GND"], 13: ["INT", "IO"] } });
// Bosch BMA400 / BMI270: LGA-12, 2 × 2 mm.
const bma400 = (): Land =>
  quad({ name: "LGA-12, 2 × 2 mm", fp: "Bosch_LGA-12_2x2mm_P0.5mm", count: 12, pitch: 0.5, span: 0.9, padL: 0.45, padW: 0.25, body: 2, height: 0.95, fn: { 2: ["SDA"], 10: ["SCL"], 6: ["VCC", "VDD", ...VCC], 8: ["GND"], 4: ["INT", "IO"] } });
// Sensirion SHT4x: DFN-4, 1.5 × 1.5 mm.
const sht4x = (): Land =>
  dual({ name: "DFN-4, 1.5 × 1.5 mm", fp: "Sensirion_DFN-4_1.5x1.5mm_P0.8mm", count: 4, pitch: 0.8, span: 1.3, padL: 0.55, padW: 0.4, body: [1.5, 1.5], height: 0.5, fn: { 1: ["SDA"], 2: ["SCL"], 3: ["VCC", "VDD", ...VCC], 4: ["GND", "VSS"] } });
// Nordic nRF52832 (QFN-48, 6 × 6 mm) and nRF52810 / 52811 / 52820 (QFN-32, 5 × 5 mm), each with its ground pad.
const nrf52832 = (): Land =>
  quad({ name: "QFN-48, 6 × 6 mm", fp: "QFN-48-1EP_6x6mm_P0.4mm", count: 48, pitch: 0.4, span: 2.95, padL: 0.75, padW: 0.2, body: 6, height: 0.85, epad: 4.6, fn: { 13: ["VCC", "VDD", ...VCC], 45: ["GND", "VSS"], 34: ["SDA", "IO"], 35: ["SCL", "IO"], 20: ["DIN", "IO"], 21: ["IO"] } });
const nrf52810 = (): Land =>
  quad({ name: "QFN-32, 5 × 5 mm", fp: "QFN-32-1EP_5x5mm_P0.5mm", count: 32, pitch: 0.5, span: 2.45, padL: 0.75, padW: 0.25, body: 5, height: 0.85, epad: 3.5, fn: { 13: ["VCC", "VDD", ...VCC], 31: ["GND", "VSS"], 11: ["SDA", "IO"], 12: ["SCL", "IO"], 10: ["DIN", "IO"], 9: ["IO"] } });
// A CR2032 coin cell holder (Keystone 3034): the two + tabs at its sides, − under the cell's centre.
const cr2032 = (): Land => ({
  name: "CR2032 holder, 20 mm", fp: "BatteryHolder_Keystone_3034_1x20mm",
  pads: [
    rect(1, -14.6, 0, 3.2, 3.6, ["VBAT", "VCC", ...VCC]),
    rect(2, 14.6, 0, 3.2, 3.6, ["VBAT", "VCC", ...VCC]),
    { n: 3, x: 0, y: 0, w: m(8), h: m(8), shape: "round", fn: ["GND"] },
  ],
  body: bodyBox(22.5, 21), height: 5.6, look: "coin", fan: "y",
  silk: [{ k: "circle", x: 0, y: 0, r: m(10.5) }, { k: "line", x1: m(-14.6), y1: m(-3.2), x2: m(-14.6), y2: m(-4.6) }],
  tie: true,
});
const soic8 = (): Land => dual({ name: "SOIC-8", fp: "SOIC-8_3.9x4.9mm_P1.27mm", count: 8, pitch: 1.27, span: 5.4, padL: 1.55, padW: 0.6, body: [3.9, 4.9], height: 1.75 });
/** A serial flash or EEPROM (W25Q, AT24C): SOIC-8 with ground on pin 4 and the supply on pin 8, as every one has. */
const memory8 = (): Land =>
  dual({
    name: "SOIC-8, 150 mil", fp: "SOIC-8_3.9x4.9mm_P1.27mm", count: 8, pitch: 1.27, span: 5.4, padL: 1.55, padW: 0.6, body: [3.9, 4.9], height: 1.75,
    fn: { 1: ["CS", "A0"], 2: ["MISO", "DO", "A1"], 3: ["WP", "A2"], 4: ["GND"], 5: ["MOSI", "DI", "SDA"], 6: ["SCK", "CLK", "SCL"], 7: ["HOLD", "WP"], 8: ["VCC", ...VCC] },
  });

export const PACKAGES: Record<string, () => Land> = {
  usbC,
  microUsb,
  sot223,
  sot23_5: () => sot23_5({ 1: ["VIN", "VBUS", "VBAT", "5V"], 2: ["GND"], 3: ["EN"], 5: ["VOUT", "3V3", "VCC"] }),
  ws2812,
  led0805,
  crystal3225,
  tactile,
  buzzer,
  relay,
  wroom32,
  wroomS3: () => wroom32("ESP32-S3-WROOM-1 module", "RF_Module_ESP32-S3-WROOM-1"),
  c3wroom,
  esp12,
  memory8,
  pico,
  nano: () => dipModule("Arduino Nano module", "Arduino_Nano", 15, 15.24, 18, 43, { 4: ["GND"], 27: ["VCC", "5V", ...VCC], 29: ["GND2"], 23: ["SDA", "A4", "IO"], 24: ["SCL", "A5", "IO"], 9: ["DIN", "D6", "IO"], 10: ["D7", "IO"] }),
  proMicro: () => dipModule("Pro Micro module", "Arduino_Pro_Micro", 12, 15.24, 18, 33, { 3: ["GND"], 21: ["VCC", ...VCC], 4: ["GND2"], 5: ["SDA", "IO"], 6: ["SCL", "IO"], 7: ["DIN", "IO"] }),
  atmegaTqfp,
  attiny: () => dual({ name: "SOIC-8", fp: "SOIC-8_3.9x4.9mm_P1.27mm", count: 8, pitch: 1.27, span: 5.4, padL: 1.55, padW: 0.6, body: [3.9, 4.9], height: 1.75, fn: { 4: ["GND"], 8: ["VCC", ...VCC], 5: ["SDA", "PB0", "IO"], 7: ["SCL", "PB2", "IO"], 6: ["DIN", "PB1", "IO"] } }),
  tb6612,
  tp4056: () => dual({ name: "SOP-8 with pad", fp: "SOIC-8-1EP_3.9x4.9mm_P1.27mm", count: 8, pitch: 1.27, span: 5.4, padL: 1.55, padW: 0.6, body: [3.9, 4.9], height: 1.75, epad: [2.3, 2.3], fn: { 3: ["GND"], 4: ["VIN", "VBUS", "5V", "VCC"], 5: ["BAT", "VBAT", "VOUT"] } }),
  buck: () => dual({ name: "SOT-23-6", fp: "SOT-23-6", count: 6, pitch: 0.95, span: 2.6, padL: 1.1, padW: 0.6, body: [1.6, 2.9], height: 1.1, fn: { 2: ["GND"], 5: ["VIN", "VBUS", "VBAT", "5V", "VCC"], 6: ["SW", "VOUT", "3V3"], 4: ["EN"] } }),
  bme280,
  sht31,
  sgp30,
  veml7700,
  bh1750,
  apds9960,
  max3010x,
  bma400,
  sht4x,
  nrf52832,
  nrf52810,
  cr2032,
  mpu6050,
  dht,
  ds18b20,
  soic8,
};
for (const n of [2, 3, 4, 5, 6, 7, 8]) {
  PACKAGES[`jst${n}`] = () => jstPh(n);
  PACKAGES[`header${n}`] = () => header(n);
}

/** A land as a document carries it (a footprint's `props.land`), or null when the value isn't one. */
export function landFrom(v: unknown): Land | null {
  if (!v || typeof v !== "object") return null;
  const l = v as Partial<Land>;
  const box = l.body as Partial<Land["body"]> | undefined;
  return Array.isArray(l.pads) && Array.isArray(l.silk) && !!box && typeof box.w === "number" && typeof box.h === "number"
    ? (l as Land)
    : null;
}

/** How far a land reaches from its centre across and down (pads, body, silkscreen, keep-out), px. */
export function landReach(l: Land): { hw: number; hh: number } {
  let hw = 0, hh = 0;
  const box = (x: number, y: number, w: number, h: number) => {
    hw = Math.max(hw, Math.abs(x) + w / 2);
    hh = Math.max(hh, Math.abs(y) + h / 2);
  };
  for (const p of l.pads) box(p.x, p.y, p.w, p.h);
  box(l.body.x, l.body.y, l.body.w, l.body.h);
  for (const k of l.keepout ?? []) box(k.x, k.y, k.w, k.h);
  for (const s of l.silk) {
    if (s.k === "rect") box(s.x, s.y, s.w, s.h);
    else if (s.k === "line") { box(s.x1, s.y1, 0, 0); box(s.x2, s.y2, 0, 0); }
    else box(s.x, s.y, 2 * s.r, 2 * s.r);
  }
  return { hw, hh };
}

/** The land a package id names, or null for an id this doesn't know (a document from a later catalogue). */
export function landOf(pkg: unknown): Land | null {
  return typeof pkg === "string" && PACKAGES[pkg] ? PACKAGES[pkg]() : null;
}

// ───────────────────────────── which package ─────────────────────────────

/** Parts that live loose in the case or outside it, and meet the board at a connector. */
const WIRED = /motor|servo|stepper|pump|\bfan\b|heater|float|water level|level switch|reed switch|limit switch|speaker|vibration|(?:led|pixel|ws2812\w*|neopixel)\s+(?:strip|ring|matrix|panel)|\bring\b|\bstrip\b|matrix|hc-?sr04|ultrasonic|\bpir\b|holder|battery|\bcell\b|\baa\b|18650|li-?po|lcd|tft|e-?ink|e-?paper|oled|display|keypad|joystick|soil|probe|anemometer|solar|camera|\bgps\b|nrf24|hc-?0[56]|sim\d{3}/;
/** Wired parts that plug in by a 2.54 mm header, as they are sold. */
const ON_HEADER = /hc-?sr04|ultrasonic|\bpir\b|servo|sg90|mg9\d|oled|lcd|tft|e-?ink|e-?paper|display|keypad|joystick|camera|\bgps\b|nrf24|hc-?0[56]|sim\d{3}/;

const clamp = (n: number) => Math.max(2, Math.min(8, n));

/** The package a built part comes in, by its own name first and its category after; null keeps the converter's
 *  stand-in for its symbol (a resistor's 0805). `nets` is how many connections the part takes on the sheet. */
export function packageOf(name: string, category: ConceptPartCategory, ref: string, nets: number): string | null {
  const n = name.toLowerCase();
  const prefix = /^[A-Z]+/.exec(ref)?.[0] ?? "";
  if (prefix === "Y" || /crystal|\bxtal\b|resonator/.test(n)) return "crystal3225";
  if (/usb-?c|type-?c/.test(n)) return "usbC";
  if (/micro-?usb/.test(n)) return "microUsb";
  if (/esp32-?s3/.test(n)) return "wroomS3";
  if (/esp32-?c3/.test(n)) return "c3wroom";
  if (/esp32|wroom/.test(n)) return "wroom32";
  if (/esp8266|esp-?12/.test(n)) return "esp12";
  if (/rp2040|\bpico\b/.test(n)) return "pico";
  if (/arduino nano|\bnano\b/.test(n)) return "nano";
  if (/pro\s*micro|32u4/.test(n)) return "proMicro";
  if (/atmega/.test(n)) return "atmegaTqfp";
  if (/nrf52832|nrf52833|nrf52840/.test(n)) return "nrf52832";
  if (/nrf528\d\d|nrf52/.test(n)) return "nrf52810";
  if (/attiny/.test(n)) return "attiny";
  if (MEMORY.test(n)) return "memory8";
  if (/tb6612|motor driver|h-?bridge|drv88\d\d|l9110|l293/.test(n)) return "tb6612";
  if (/tp4056|ip2326|charger|charging/.test(n)) return "tp4056";
  if (/mp1584|lm2596|mt3608|buck|boost|switching/.test(n)) return "buck";
  if (/ap2112|xc6206|sot-?23/.test(n)) return "sot23_5";
  if (/ams1117|lm1117|\bldo\b|regulator|3v3|3\.3\s*v/.test(n) && category === "Power Management") return "sot223";
  if (/cr\d{4}|coin cell/.test(n)) return "cr2032";
  if (WIRED.test(n)) return `${ON_HEADER.test(n) ? "header" : "jst"}${clamp(nets)}`;
  if (/bme280|bmp280|bme680|bmp388/.test(n)) return "bme280";
  if (/sht4\d/.test(n)) return "sht4x";
  if (/sht3\d|hdc10\d\d/.test(n)) return "sht31";
  if (/apds-?99\d\d|gesture/.test(n)) return "apds9960";
  if (/max3010\d|pulse|heart rate|spo2|oximeter/.test(n)) return "max3010x";
  if (/bma4\d\d|bmi2\d\d|bmi160/.test(n)) return "bma400";
  if (/sgp30|sgp40|ccs811/.test(n)) return "sgp30";
  if (/bh1750|gy-?30/.test(n)) return "bh1750";
  if (/veml\d+|tsl25\d\d|light sensor|ambient light/.test(n)) return "veml7700";
  if (/mpu-?\d{4}|icm-?\d+|\bimu\b|accelerometer|gyro|motion sensor/.test(n)) return "mpu6050";
  if (/dht\d\d|am2302/.test(n)) return "dht";
  if (/ds18b20/.test(n)) return "ds18b20";
  if (/ws2812|sk6812|neopixel|addressable/.test(n)) return "ws2812";
  if (/\bleds?\b/.test(n)) return nets > 2 ? "ws2812" : "led0805";
  if (/button|tactile|push ?switch/.test(n)) return "tactile";
  if (/buzzer|beeper/.test(n)) return "buzzer";
  if (/relay/.test(n)) return "relay";
  if (category === "Connector & mech") return `header${clamp(nets)}`;
  if (category === "Microcontroller") return "atmegaTqfp";
  if (category === "Power Management") return "sot223";
  // Two-terminal parts keep the converter's own chip, and anything else the honest SOIC-8 stand-in.
  return null;
}
