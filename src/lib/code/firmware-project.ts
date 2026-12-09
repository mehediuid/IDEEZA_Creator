// A built product's firmware as a firmware project is laid out (owner 2026-12-08, on the AI workspace's Firmware: "keep
// the firmware as it should really be — the files as they are arranged, what firmware was made, how many files; not
// just one file, it needs many more"): a PlatformIO project on the Arduino framework, the layout PlatformIO makes —
//
//   platformio.ini        the board, the framework, the serial speed, the libraries the parts need
//   README.md             what it runs on, its files, its pins, how to build and upload it
//   .gitignore            PlatformIO's own
//   include/config.h      every unit's pin (placeholders until matched to the board), the serial speed, the loop's beat
//   include/<part>.h      one module per part it drives: begin() and update()
//   src/main.cpp          setup() starts each module, loop() runs each one
//   src/<part>.cpp        the module: its pins set up, its library object where it has one, what it does as a TODO
//
// Worked out from the same plan as the one-file sketch (build-artifacts.ts firmwarePlanOf): the same parts, units, pin
// names and numbers, the same radio libraries. A product with no microcontroller has no firmware.
//
// Pure, relative imports only (node:test).

import type { ConceptPart } from "../create/concept";
import { firmwarePlanOf, type ArtifactSource, type FirmwareUnit } from "../create/build-artifacts";
import { mcuOf } from "../spec/format";
import { unitName } from "../spec/bodies";
import type { FileEntry } from "./files";

/** The board PlatformIO builds for, read off the microcontroller's name. */
export type FirmwareBoard = { env: string; platform: string; board: string; name: string };

const BOARDS: Array<{ test: RegExp; board: FirmwareBoard }> = [
  { test: /esp32-?s3/, board: { env: "esp32-s3", platform: "espressif32", board: "esp32-s3-devkitc-1", name: "ESP32-S3 DevKitC-1" } },
  { test: /esp32-?c3/, board: { env: "esp32-c3", platform: "espressif32", board: "esp32-c3-devkitm-1", name: "ESP32-C3 DevKitM-1" } },
  { test: /esp32/, board: { env: "esp32dev", platform: "espressif32", board: "esp32dev", name: "ESP32 Dev Module" } },
  { test: /esp-?01\b/, board: { env: "esp01", platform: "espressif8266", board: "esp01_1m", name: "ESP-01" } },
  { test: /esp8266|esp-?12/, board: { env: "nodemcuv2", platform: "espressif8266", board: "nodemcuv2", name: "ESP8266 NodeMCU" } },
  { test: /rp2040|pico/, board: { env: "pico", platform: "raspberrypi", board: "pico", name: "Raspberry Pi Pico" } },
  { test: /nrf52/, board: { env: "nrf52840", platform: "nordicnrf52", board: "adafruit_feather_nrf52840", name: "nRF52840 Feather" } },
  { test: /stm32/, board: { env: "bluepill", platform: "ststm32", board: "bluepill_f103c8", name: "STM32 Blue Pill" } },
  { test: /samd21|zero/, board: { env: "zero", platform: "atmelsam", board: "zeroUSB", name: "Arduino Zero" } },
  { test: /nano|atmega328/, board: { env: "nano", platform: "atmelavr", board: "nanoatmega328", name: "Arduino Nano" } },
];
const UNO: FirmwareBoard = { env: "uno", platform: "atmelavr", board: "uno", name: "Arduino Uno" };

export function firmwareBoardOf(mcu: string): FirmwareBoard {
  const chip = mcu.toLowerCase();
  return BOARDS.find((b) => b.test.test(chip))?.board ?? UNO;
}

/** The libraries PlatformIO fetches for a header; a header the board's core has (Wire, SPI, WiFi, BLE…) needs none. */
const LIB_FOR: Record<string, string> = {
  "Adafruit_NeoPixel.h": "adafruit/Adafruit NeoPixel",
  "U8g2lib.h": "olikraus/U8g2",
  "LoRa.h": "sandeepmistry/LoRa",
  "RF24.h": "nrf24/RF24",
  "ArduinoBLE.h": "arduino-libraries/ArduinoBLE",
  "ESP32Servo.h": "madhephaestus/ESP32Servo",
  "Servo.h": "arduino-libraries/Servo",
};

const headerOf = (include: string) => /<([^>]+)>/.exec(include)?.[1] ?? include;

/** A C++ name for a part's module and its files: lower case words joined by "_", never starting with a digit. */
/** Words a part's name may lead with that say its size, not what it is: "2.4 GHz radio receiver" is the radio receiver. */
const MEASURE = /^(\d+|[a-z]?hz|ghz|mhz|khz|v|mv|ma|mah|ah|w|mw|mm|cm|in|bit)$/;

function moduleNameOf(name: string, taken: Set<string>): string {
  const words = name.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").split("_").filter(Boolean);
  while (words.length > 1 && MEASURE.test(words[0])) words.shift();
  const base = words.join("_") || "part";
  const safe = /^[0-9]/.test(base) ? `p_${base}` : base;
  let out = safe;
  for (let n = 2; taken.has(out); n += 1) out = `${safe}_${n}`;
  taken.add(out);
  return out;
}

type Kind = "servo" | "pixels" | "display" | "sensor" | "pin";

/** How a part is driven: a servo through its library, an addressable LED through NeoPixel, a display through U8g2, a
 *  sensor on the I²C bus with its interrupt line; anything else from its pin. */
function kindOf(part: ConceptPart): Kind {
  const name = part.name.toLowerCase();
  if (/servo/.test(name)) return "servo";
  if (/neopixel|ws28|sk68|addressable|rgb led|led strip|led ring/.test(name)) return "pixels";
  if (part.category === "Display & I/O" && /oled|display|lcd|screen/.test(name)) return "display";
  if (part.category === "Sensor") return "sensor";
  return "pin";
}

type Module = { name: string; part: ConceptPart; units: FirmwareUnit[]; kind: Kind; includes: string[] };

function modulesOf(units: FirmwareUnit[], addressed: ConceptPart[], esp32: boolean): Module[] {
  const taken = new Set(["main", "config"]);
  return addressed.map((part) => {
    const kind = kindOf(part);
    const includes =
      kind === "servo"
        ? [esp32 ? "#include <ESP32Servo.h>" : "#include <Servo.h>"]
        : kind === "pixels"
          ? ["#include <Adafruit_NeoPixel.h>"]
          : kind === "display"
            ? ["#include <U8g2lib.h>"]
            : [];
    // One module for all of a part's units: "TT gear motor (x2)" is tt_gear_motor, driving both. Its pins are named
    // after it (RADIO_RECEIVER_PIN; TT_GEAR_MOTOR_1_PIN, TT_GEAR_MOTOR_2_PIN), so config.h reads as the modules do.
    const name = moduleNameOf(unitName(part.name), taken);
    const own = units.filter((u) => u.part === part);
    const symbol = name.toUpperCase();
    return { name, part, units: own.map((u, k) => ({ ...u, symbol: own.length > 1 ? `${symbol}_${k + 1}` : symbol })), kind, includes };
  });
}

const pinOf = (u: FirmwareUnit) => `${u.symbol}_PIN`;

function headerFile(m: Module): string {
  return [
    "#pragma once",
    "",
    `// ${m.part.name}${m.part.role ? `: ${m.part.role.charAt(0).toLowerCase()}${m.part.role.slice(1)}` : ""}`,
    `namespace ${m.name} {`,
    "",
    "// Sets its pins up; setup() calls it once.",
    "void begin();",
    "// Does its work; loop() calls it every LOOP_PERIOD_MS.",
    "void update();",
    "",
    `}  // namespace ${m.name}`,
    "",
  ].join("\n");
}

function sourceFile(m: Module): string {
  const lines = [`#include "${m.name}.h"`, "", "#include <Arduino.h>", ...m.includes, "", '#include "config.h"', "", `namespace ${m.name} {`, ""];
  const begin: string[] = [];
  if (m.kind === "servo") {
    lines.push(...m.units.map((u, i) => `static Servo servo${m.units.length > 1 ? i + 1 : ""};  // ${u.label}`), "");
    m.units.forEach((u, i) => begin.push(`  servo${m.units.length > 1 ? i + 1 : ""}.attach(${pinOf(u)});`));
  } else if (m.kind === "pixels") {
    lines.push(
      ...m.units.map((u, i) => `static Adafruit_NeoPixel pixels${m.units.length > 1 ? i + 1 : ""}(1, ${pinOf(u)}, NEO_GRB + NEO_KHZ800);  // ${u.label}`),
      "",
    );
    m.units.forEach((_, i) => {
      const id = `pixels${m.units.length > 1 ? i + 1 : ""}`;
      begin.push(`  ${id}.begin();`, `  ${id}.show();  // all off`);
    });
  } else {
    for (const u of m.units) {
      begin.push(m.kind === "sensor" ? `  pinMode(${pinOf(u)}, INPUT);  // ${u.label} interrupt line` : `  pinMode(${pinOf(u)}, OUTPUT);  // ${u.label}`);
    }
  }
  lines.push("void begin() {", ...begin, "}", "", "void update() {", `  // TODO: ${m.part.role || m.part.name}`, "}", "", `}  // namespace ${m.name}`, "");
  return lines.join("\n");
}

function configFile(units: FirmwareUnit[]): string {
  return [
    "#pragma once",
    "",
    "// pin numbers are placeholders: match them to your board",
    ...units.map((u) => `#define ${u.symbol}_PIN ${u.pin}`),
    "",
    "// The serial monitor's speed (monitor_speed in platformio.ini says the same).",
    "#define SERIAL_BAUD 115200",
    "// How often loop() runs every part, in milliseconds.",
    "#define LOOP_PERIOD_MS 20",
    "",
  ].join("\n");
}

function mainFile(title: string, radio: string[], modules: Module[], sensors: boolean): string {
  const includes = ["#include <Arduino.h>", ...(sensors ? ["#include <Wire.h>"] : []), ...radio];
  return [
    `// ${title}: starts every part, then runs each one in turn.`,
    ...includes.filter((x, i) => includes.indexOf(x) === i),
    "",
    '#include "config.h"',
    ...modules.map((m) => `#include "${m.name}.h"`),
    "",
    "void setup() {",
    "  Serial.begin(SERIAL_BAUD);",
    // One bus, one Wire.begin() — however many sensors sit on it.
    ...(sensors ? ["  Wire.begin();"] : []),
    ...modules.map((m) => `  ${m.name}::begin();`),
    "}",
    "",
    "void loop() {",
    ...modules.map((m) => `  ${m.name}::update();`),
    "  delay(LOOP_PERIOD_MS);",
    "}",
    "",
  ].join("\n");
}

function iniFile(title: string, board: FirmwareBoard, libs: string[]): string {
  return [
    `; ${title} firmware: PlatformIO project configuration`,
    "; https://docs.platformio.org/page/projectconf.html",
    "",
    `[env:${board.env}]`,
    `platform = ${board.platform}`,
    `board = ${board.board}`,
    "framework = arduino",
    "monitor_speed = 115200",
    ...(libs.length ? ["lib_deps =", ...libs.map((l) => `    ${l}`)] : []),
    "",
  ].join("\n");
}

function readmeFile(title: string, mcu: string, board: FirmwareBoard, files: string[], units: FirmwareUnit[], modules: Module[]): string {
  return [
    `# ${title} firmware`,
    "",
    `Runs on the ${mcu} (${board.name}), on the Arduino framework, built with PlatformIO.`,
    "",
    "## Files",
    "",
    ...files.map((f) => `- \`${f}\``),
    "",
    "## Pins",
    "",
    "The pin numbers are placeholders: match them to your board in `include/config.h`.",
    "",
    "| Part | Pin |",
    "| --- | --- |",
    ...units.map((u) => `| ${u.label} | ${u.pin} |`),
    "",
    "## What each part does",
    "",
    ...modules.map((m) => `- **${m.part.name}** (\`src/${m.name}.cpp\`): ${m.part.role || "to be written"}`),
    "",
    "## Build and upload",
    "",
    "```sh",
    "pio run                 # build",
    "pio run -t upload       # upload to the board",
    "pio device monitor      # watch the serial output",
    "```",
    "",
  ].join("\n");
}

const GITIGNORE = [".pio", ".vscode/.browse.c_cpp.db*", ".vscode/c_cpp_properties.json", ".vscode/launch.json", ".vscode/ipch", ""].join("\n");

/** The product's firmware project, its main file first; null with no microcontroller. */
export function firmwareProjectOf(src: ArtifactSource): FileEntry[] | null {
  const mcu = mcuOf(src.parts);
  if (!mcu) return null;
  const { radio, addressed, units: planned } = firmwarePlanOf(src);
  const board = firmwareBoardOf(mcu);
  const modules = modulesOf(planned, addressed, board.platform === "espressif32");
  // Every pin as its module names it, in the plan's order (from 2 up).
  const units = modules.flatMap((m) => m.units).sort((a, b) => a.pin - b.pin);
  const sensors = addressed.some((p) => p.category === "Sensor");
  const libs = [...new Set([...radio, ...modules.flatMap((m) => m.includes)].map((i) => LIB_FOR[headerOf(i)]).filter(Boolean))];
  const cpp = (name: string, content: string): FileEntry => ({ name, language: "cpp", content });
  const code: FileEntry[] = [
    cpp("src/main.cpp", mainFile(src.title, radio, modules, sensors)),
    ...modules.map((m) => cpp(`src/${m.name}.cpp`, sourceFile(m))),
    cpp("include/config.h", configFile(units)),
    ...modules.map((m) => cpp(`include/${m.name}.h`, headerFile(m))),
  ];
  const names = [...code.map((f) => f.name), "platformio.ini"];
  return [
    ...code,
    { name: "platformio.ini", language: "ini", content: iniFile(src.title, board, libs) },
    { name: "README.md", language: "markdown", content: readmeFile(src.title, mcu, board, names, units, modules) },
    { name: ".gitignore", language: "plaintext", content: GITIGNORE },
  ];
}

/** What a firmware project is, read off its own files (so an edited project says what it now is): the board and the
 *  framework platformio.ini names, and how many files it has. */
export function projectFactsOf(files: FileEntry[]): { board: string | null; framework: string | null; files: number } {
  const ini = files.find((f) => f.name === "platformio.ini")?.content ?? "";
  const value = (key: string) => new RegExp(`^${key}\\s*=\\s*(\\S+)`, "m").exec(ini)?.[1] ?? null;
  const id = value("board");
  const named = id ? (BOARDS.find((b) => b.board.board === id)?.board.name ?? (id === UNO.board ? UNO.name : id)) : null;
  const fw = value("framework");
  return { board: named, framework: fw ? fw.charAt(0).toUpperCase() + fw.slice(1) : null, files: files.length };
}
