// Success Story (Figma Super Admin V2 › "Success Story |", 566:181051): the stories IDEEZA writes about
// creators' projects and products. The list "Manage Stories" (search by title, Title · Category · Date ·
// Status, ⋮ by status), the editor (Category, Select Project/Product, the title and the body, Preview,
// Publish with a thumbnail, topics and "Give access to IDEEZA to future use"), the story as readers see
// it, Pause / Approve, Featured Story (one at a time, the Featured Alert) and Delete.
//
// Decisions (each departs from the Figma on purpose; owner rule "build what is in Figma"):
// 1. Samples (Prototype only) are stories about the Innovations samples of Users › Projects & Products
//    (projects.ts): their names, creators, pictures and products, written from what each really is. One
//    is Featured, most Published, four Paused. A story whose project (or product) is restricted or removed
//    on Projects & Products reads Paused until that is lifted, and Approve is held with why; the picker
//    lists only projects that stand Active there.
// 2. The list's Title is the story's own title (the Figma showed the project's name there and a different
//    title on the story: one title per story). Date = the day it was published, "24-Apr-2024" form.
//    Featured sits first, then newest first, 14 rows a page (the Figma's).
// 3. Status words are the Figma's three: Published · Paused · Featured. A Featured story is published and
//    shown first; only one at a time. Approve = a Paused story is Published again. Featured Story on a
//    Paused row is held with why (approve it first); on the Featured row it is held too. Pausing or
//    deleting the Featured story leaves no story featured. The Featured Alert asks only when another
//    story is featured (its reminder would be untrue otherwise).
// 4. Category and Project/Product stay optional, as drawn. With no category the picker lists projects
//    and products together (picking one sets the category); with one, only that kind. Picking a project
//    or product makes its picture the thumbnail until another is chosen.
// 5. Publish needs a title and a story written (the Figma marks nothing required, but an empty story
//    can't be read); the button is held with the reason until then. A new story is Published at once; an
//    edit keeps its status and day and adds "Updated".
// 6. The reader puts the category and what the story is about at the top (the Figma repeated the topics
//    there and in the side rail: topics stay in the rail); the person shown is the creator the story is
//    about (the Figma's "Nick Rough"), IDEEZA when it is about no project.
// 7. Users › User Analytics' "Success stories" = storiesPublishedIn(from, to): the stories of this
//    list that are Published or Featured now, by the day they were published.
// 8. What the admin does is kept in this browser (ideeza:admin:stories): stories written or edited here,
//    status changes, the featured story and deletions. Pictures go to the blog's file store under the
//    story's id.
//
// Relative imports only (node:test loads this).

import { addDays, dayKey, type DayKey } from "../blog/date-range";
import { isEmptyDoc, normalizeDoc, docKey } from "../blog/doc";
import { TITLE_MAX, TOPICS_MAX, type BlogCover, type BlogDoc, type BlogNode } from "../blog/types";
import { unit } from "./dashboard-data";
import { panelDayWords as dayWords } from "./words";
import type { AdminProject } from "./projects";

export { dayWords, TITLE_MAX, TOPICS_MAX };

export const STORIES_KEY = "ideeza:admin:stories";
/** The Figma's rows a page. */
export const STORIES_PAGE = 14;

// ── Words ────────────────────────────────────────────────────────────────────

export type StoryCategory = "project" | "product";
export const CATEGORIES: readonly StoryCategory[] = ["project", "product"];
export const CATEGORY_WORD: Record<StoryCategory, string> = { project: "Project", product: "Product" };

export type StoryStatus = "published" | "paused" | "featured";
export const STATUS_WORD: Record<StoryStatus, string> = { published: "Published", paused: "Paused", featured: "Featured" };

/** The "?" beside the box in the publish dialog (the Figma draws no text for it). */
export const ACCESS_WORD = "Give access to IDEEZA to future use";
export const ACCESS_HELP = "IDEEZA may reuse this story, its pictures and its words in its own posts, emails and ads later on.";

// ── A story ──────────────────────────────────────────────────────────────────

/** What the story is about: a project, or one product of it. */
export type StorySubject = { projectId: string; productId: string | null };

export type StoryRecord = {
  id: string;
  title: string;
  category: StoryCategory | null;
  subject: StorySubject | null;
  /** A thumbnail chosen in the publish dialog (the blog's file store). */
  cover: BlogCover | null;
  /** A picture from the site (a sample's project picture, or the picked project's) when no cover. */
  picture: string | null;
  topics: string[];
  access: boolean;
  doc: BlogDoc;
  publishedAt: number;
  updatedAt: number | null;
};

export type Story = StoryRecord & {
  status: StoryStatus;
  day: DayKey;
  sample: boolean;
  /** Why it is paused though nobody paused it: its project isn't open on Projects & Products. */
  closed: string | null;
};

/** The admin's changes over the samples. `featured`: undefined = the sample's, null = none. */
export type StoriesStore = {
  v: 1;
  saved: StoryRecord[];
  paused: Record<string, boolean>;
  featured?: string | null;
  deleted: string[];
};
export const EMPTY_STORIES: StoriesStore = { v: 1, saved: [], paused: {}, deleted: [] };

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);

function coverOf(v: unknown): BlogCover | null {
  if (!isObj(v) || typeof v.fileKey !== "string" || !isNum(v.x) || !isNum(v.y) || !isNum(v.zoom)) return null;
  return { fileKey: v.fileKey, x: v.x, y: v.y, zoom: v.zoom, alt: typeof v.alt === "string" ? v.alt : "" };
}

function recordFrom(v: unknown): StoryRecord | null {
  if (!isObj(v) || typeof v.id !== "string" || typeof v.title !== "string" || !isNum(v.publishedAt)) return null;
  const s = v.subject;
  const subject: StorySubject | null =
    isObj(s) && typeof s.projectId === "string" ? { projectId: s.projectId, productId: typeof s.productId === "string" ? s.productId : null } : null;
  return {
    id: v.id,
    title: v.title.slice(0, TITLE_MAX),
    category: CATEGORIES.includes(v.category as StoryCategory) ? (v.category as StoryCategory) : null,
    subject,
    cover: coverOf(v.cover),
    picture: typeof v.picture === "string" && v.picture.startsWith("/") ? v.picture : null,
    topics: Array.isArray(v.topics) ? v.topics.filter((t): t is string => typeof t === "string").slice(0, TOPICS_MAX) : [],
    access: v.access !== false,
    doc: normalizeDoc(v.doc),
    publishedAt: v.publishedAt,
    updatedAt: isNum(v.updatedAt) ? v.updatedAt : null,
  };
}

/** What this browser holds, or nothing when it holds something else. */
export function storiesStoreOf(raw: unknown): StoriesStore {
  if (!isObj(raw) || raw.v !== 1) return EMPTY_STORIES;
  const paused: Record<string, boolean> = {};
  if (isObj(raw.paused)) for (const [k, b] of Object.entries(raw.paused)) if (typeof b === "boolean") paused[k] = b;
  const out: StoriesStore = {
    v: 1,
    saved: Array.isArray(raw.saved) ? raw.saved.map(recordFrom).filter((x): x is StoryRecord => x !== null) : [],
    paused,
    deleted: Array.isArray(raw.deleted) ? raw.deleted.filter((d): d is string => typeof d === "string") : [],
  };
  if (raw.featured === null || typeof raw.featured === "string") out.featured = raw.featured;
  return out;
}

// ── The samples ──────────────────────────────────────────────────────────────

const p = (text: string): BlogNode => ({ type: "paragraph", content: [{ type: "text", text }] });
const h = (text: string): BlogNode => ({ type: "heading", attrs: { level: 2 }, content: [{ type: "text", text }] });
const docOf = (...content: BlogNode[]): BlogDoc => ({ type: "doc", content });

/** Stories are published from here on (the Innovations samples were shared in mid-June 2025). */
const FIRST: DayKey = "2025-07-01";
const LAST: DayKey = "2026-12-20";
const SPAN = Math.round((Date.parse(`${LAST}T00:00:00Z`) - Date.parse(`${FIRST}T00:00:00Z`)) / 86_400_000);

/** A day for a sample from its id (the same on every load), or the one it names. */
const dayFor = (id: string, on?: DayKey): DayKey => on ?? addDays(FIRST, Math.floor(unit(`story:${id}`) * SPAN));
/** Local time on a day, so a story reads the same day everywhere. */
const atOf = (day: DayKey, hour: number) => new Date(`${day}T${String(hour).padStart(2, "0")}:00:00`).getTime();

type Sample = {
  id: string;
  title: string;
  category: StoryCategory;
  subject: StorySubject;
  picture: string;
  topics: string[];
  doc: BlogDoc;
  on?: DayKey;
  paused?: boolean;
};

const SAMPLE_LIST: readonly Sample[] = [
  {
    id: "story-1001",
    title: "A room sensor that measures CO2 instead of guessing it",
    category: "project",
    subject: { projectId: "p7", productId: null },
    picture: "/innovations/air-quality-room-sensor.png",
    topics: ["Air quality", "Home Assistant"],
    on: "2026-11-28",
    doc: docOf(
      h("Why Tomas built it"),
      p(
        "Most cheap air monitors estimate CO2 from other gases. Tomas Berg wanted to know the real number in the room where he works, so his sensor uses a true NDIR CO2 sensor and a fan-driven particle sensor for dust.",
      ),
      h("What it does"),
      p(
        "It measures CO2, PM2.5, VOCs, temperature and humidity. The LED ring on the front goes green, amber or red, so you can tell from across the room when it is time to open a window.",
      ),
      h("Where it goes next"),
      p(
        "The readings go over Wi-Fi to Home Assistant through MQTT, and the whole sensor draws under 1 W from USB-C. Buyers of its Physical NFT can make their own from the same files.",
      ),
    ),
  },
  {
    id: "story-1002",
    title: "One hub that waters four pots",
    category: "product",
    subject: { projectId: "p12", productId: "hub" },
    picture: "/innovations/smart-plant-watering-hub.png",
    topics: ["Plants", "Wi-Fi"],
    doc: docOf(
      h("The problem"),
      p("Aiko Tanaka kept losing plants when she travelled. Timers watered them on a schedule, not when the soil was dry."),
      h("The Watering Hub"),
      p(
        "The hub is an ESP32-C3 with four pump channels and a small OLED. Each pot has a capacitive soil probe, and when a pot drops below the level you set, the hub opens that pot's pump and logs the watering.",
      ),
      p("Thresholds and the history are on the hub's screen and on a small dashboard it serves on your own network, so nothing depends on a cloud account."),
    ),
  },
  {
    id: "story-1003",
    title: "A six-legged robot that walks on grass",
    category: "project",
    subject: { projectId: "p1", productId: null },
    picture: "/innovations/hexapod-walking-robot.png",
    topics: ["Robotics", "ESP32"],
    doc: docOf(
      h("Eighteen servos, one gait"),
      p(
        "Naim Rahman's hexapod walks with a tripod gait on carpet, tile and grass. An ESP32-S3 drives two PCA9685 servo boards and reads a BMI270, so the body stays level on a slope.",
      ),
      h("A remote with no router"),
      p(
        "The handheld remote is its own product in the project: an ESP32-C3 with two thumbsticks that talks to the robot over ESP-NOW. There is no Wi-Fi network in between, so it works in a park as well as indoors.",
      ),
      p("On a 2S 2200 mAh pack the hexapod walks for about 40 minutes."),
    ),
  },
  {
    id: "story-1004",
    title: "Three weeks on one charge",
    category: "project",
    subject: { projectId: "p3", productId: null },
    picture: "/innovations/e-ink-smartwatch.png",
    topics: ["Wearables", "E-ink"],
    doc: docOf(
      h("A watch that stays out of the way"),
      p(
        "Diego Alvarez wanted a watch he could forget to charge. His E-ink smartwatch is built around a 1.54 in e-ink display and an nRF52840, and it lasts about three weeks with notifications on.",
      ),
      h("What it does"),
      p(
        "It counts steps with a BMA423, shows notifications from your phone over Bluetooth LE and buzzes for alarms. It charges through magnetic pogo pins, so there is no port to fill with dust.",
      ),
    ),
  },
  {
    id: "story-1005",
    title: "See what your charger and phone agreed on",
    category: "product",
    subject: { projectId: "p19", productId: "meter" },
    picture: "/innovations/usb-c-power-meter.png",
    topics: ["USB-C", "Test gear"],
    paused: true,
    doc: docOf(
      h("More than volts and amps"),
      p(
        "Diego Alvarez's Power Meter sits inline on a USB-C cable and reads up to 48 V and 5 A with 0.1 % accuracy. An STM32G0 also decodes the USB PD messages on the CC lines, so you see exactly what the charger and the device agreed.",
      ),
      p("A 1.14 in screen shows live values and graphs, and logs go to a phone over Bluetooth LE."),
    ),
  },
  {
    id: "story-1006",
    title: "A weather station that runs all winter on sunlight",
    category: "project",
    subject: { projectId: "p22", productId: null },
    picture: "/innovations/lora-weather-station.png",
    topics: ["Weather", "LoRa"],
    doc: docOf(
      h("Built for a field, not a desk"),
      p(
        "Priya Nair's LoRa weather station has an anemometer, a wind vane, a tipping rain gauge and a BME280. An STM32WL with built-in LoRa sends a reading every five minutes and reaches about 2 km over open fields.",
      ),
      h("Power"),
      p("A 2 W panel and one 18650 cell keep it going through winter."),
      h("Inside the house"),
      p("The second product in the project, the Indoor Display, receives the same packets and shows the last day of readings on a 4.2 in e-ink screen."),
    ),
  },
  {
    id: "story-1007",
    title: "Tape wobble from a pedal with no tape",
    category: "product",
    subject: { projectId: "p10", productId: "pedal" },
    picture: "/innovations/lo-fi-guitar-pedal.png",
    topics: ["Music", "Analog"],
    doc: docOf(
      h("The sound"),
      p(
        "Sora Min's Lo-fi Pedal adds tape-style wow, flutter and a short dark echo. An MN3207 bucket-brigade chip makes the delay, and an LFO bends its clock for the wobble.",
      ),
      h("The box"),
      p("Four knobs set depth, rate, tone and mix. It runs from a standard 9 V pedal supply, has true bypass and fits a 125B enclosure."),
    ),
  },
  {
    id: "story-1008",
    title: "Four colours of noise in 4 HP",
    category: "product",
    subject: { projectId: "p15", productId: "module" },
    picture: "/innovations/eurorack-noise-module.png",
    topics: ["Eurorack", "Music"],
    paused: true,
    doc: docOf(
      h("All analog"),
      p(
        "Tomas Berg's Noise Module gives white, pink, red and a stepped crackle. The white noise comes from a reverse-biased transistor junction, passive filters shape it into pink and red, and a CD4015 shift register clocked by the noise makes the crackle.",
      ),
      p("It is 4 HP wide and draws 18 mA from the +12 V rail."),
    ),
  },
  {
    id: "story-1009",
    title: "A jump starter without a battery",
    category: "project",
    subject: { projectId: "p34", productId: null },
    picture: "/innovations/supercapacitor-jump-pack.jpg",
    topics: ["Automotive", "Supercapacitors"],
    doc: docOf(
      h("Why supercapacitors"),
      p("Lithium jump packs die in a cold car. Sora Min's Jump Pack stores energy in six 3000 F supercapacitors instead, and works from −30 to 60 °C."),
      h("How it charges"),
      p(
        "It tops itself up from a weak car battery through the clamps, or from a USB-C PD charger in about two minutes, then delivers over 800 A for the few seconds a starter needs.",
      ),
      p("A balancing board keeps every cell under 2.7 V, and reverse polarity on the clamps is blocked."),
    ),
  },
  {
    id: "story-1010",
    title: "Sleep stages from a ring",
    category: "product",
    subject: { projectId: "p28", productId: "ring" },
    picture: "/innovations/sleep-stage-ring.jpg",
    topics: ["Wearables", "Sleep"],
    doc: docOf(
      h("What it measures"),
      p(
        "Aiko Tanaka's Sleep Ring has an optical pulse sensor, skin temperature and an accelerometer. An nRF52832 logs a night of data and estimates sleep stages from heart-rate variability and movement.",
      ),
      p(
        "In the morning it syncs to your phone over Bluetooth LE. A 22 mAh cell lasts about three nights, and the Charging Cradle charges it through two gold contacts.",
      ),
    ),
  },
  {
    id: "story-1011",
    title: "Live captions in the corner of your glasses",
    category: "project",
    subject: { projectId: "p18", productId: null },
    picture: "/innovations/ar-caption-glasses.png",
    topics: ["Accessibility", "Wearables"],
    doc: docOf(
      h("For conversations you can't follow"),
      p(
        "Sora Min's Caption Clip puts live captions in the corner of your glasses. Two MEMS microphones pick up speech, the phone turns it into text, and the text comes back over Bluetooth to a 0.39 in micro OLED behind a small prism.",
      ),
      p("The clip weighs 28 g and runs about four hours per charge. Text size and position are set from the phone."),
    ),
  },
  {
    id: "story-1012",
    title: "A cuff that points the way by touch",
    category: "project",
    subject: { projectId: "p33", productId: null },
    picture: "/innovations/haptic-navigation-cuff.jpg",
    topics: ["Accessibility", "Haptics"],
    paused: true,
    doc: docOf(
      h("Eyes on the street"),
      p(
        "Naim Rahman's Haptic Cuff has eight vibration motors around the forearm. The phone sends the next heading over Bluetooth, and the cuff uses its own compass to buzz the motor facing that way, even as you turn your arm.",
      ),
      p("The pulse rate tells you how far the next turn is. A 400 mAh cell lasts a full day of walking."),
    ),
  },
  {
    id: "story-1013",
    title: "A synth that fits in a pocket",
    category: "product",
    subject: { projectId: "p5", productId: "synth" },
    picture: "/innovations/pocket-synth-sequencer.png",
    topics: ["Music", "RP2040"],
    doc: docOf(
      h("Four voices, sixteen steps"),
      p(
        "Liam Foster's Pocket Synth has a 16-step sequencer, four voices and a built-in speaker. An RP2040 runs the sound engine and sends audio to a PCM5102A DAC for the headphone and line out.",
      ),
      p("Patterns save to flash, MIDI over USB-C keeps it in time with a DAW, and two AAA cells last about ten hours of playing."),
    ),
  },
  {
    id: "story-1014",
    title: "Every second of sunlight, tracked",
    category: "project",
    subject: { projectId: "p9", productId: null },
    picture: "/innovations/solar-mppt-controller.png",
    topics: ["Solar", "Power"],
    doc: docOf(
      h("The controller"),
      p(
        "Naim Rahman's Solar MPPT controller charges 12 V and 24 V batteries at up to 20 A. A synchronous buck stage switched by an STM32G0 tracks the panel's maximum power point every second.",
      ),
      p(
        "It has lead-acid and LiFePO4 profiles with temperature compensation, and shows live voltage, current and daily yield on its OLED and in a phone app over Bluetooth LE.",
      ),
    ),
  },
  {
    id: "story-1015",
    title: "Drones that know where they are indoors",
    category: "product",
    subject: { projectId: "p21", productId: "drone" },
    picture: "/innovations/swarm-beacon-drone.png",
    topics: ["Drone", "Robotics"],
    doc: docOf(
      h("Positions to 10 cm"),
      p(
        "Liam Foster's Beacon Drone is a 90 mm indoor drone built for swarm experiments. Ultra-wideband ranging to four ground beacons gives each drone its position to about 10 cm, and the drones share positions over the same radio.",
      ),
      p("An STM32F405 runs the flight controller and the swarm rules. Each drone flies about seven minutes on a 1S 450 mAh pack."),
    ),
  },
  {
    id: "story-1016",
    title: "A bench supply with a small heatsink",
    category: "project",
    subject: { projectId: "p14", productId: null },
    picture: "/innovations/bench-power-supply-0-30v.png",
    topics: ["Test gear", "Power"],
    paused: true,
    doc: docOf(
      h("Linear, without the heat"),
      p(
        "Priya Nair's Bench Supply gives 0–30 V at 0–3 A in constant voltage and constant current modes. A switching pre-regulator keeps the linear pass stage only a couple of volts above the output, so the heatsink stays small.",
      ),
      p("An STM32G0 sets the limits through a 16-bit DAC and reads them back with an INA228. Output ripple is under 2 mV."),
    ),
  },
  {
    id: "story-1017",
    title: "Knowing which desks are free, without a camera",
    category: "project",
    subject: { projectId: "p27", productId: null },
    picture: "/innovations/desk-occupancy-tracker.jpg",
    topics: ["Offices", "Radar"],
    doc: docOf(
      h("Radar, not pictures"),
      p(
        "Diego Alvarez's Desk Sensor clips under a desk. A 60 GHz radar picks up movement as small as breathing, so a person reading quietly still counts as present, and no images are ever taken.",
      ),
      p("Sensors report over a Bluetooth mesh to a gateway that feeds a floor map, and two AA cells last about 18 months."),
    ),
  },
  {
    id: "story-1018",
    title: "A pot that tells you when to refill it",
    category: "project",
    subject: { projectId: "proj_demo_plant", productId: null },
    picture: "/images/browse-project/smart-plant.png",
    topics: ["Plants", "AI workspace"],
    on: "2026-12-15",
    doc: docOf(
      h("From one prompt"),
      p(
        "Maya Karim described a self-watering pot in a sentence. The AI workspace drew the concept and built the schematic, the board, the 3D Module and the firmware for PlantPal.",
      ),
      h("What it does"),
      p(
        "PlantPal reads soil moisture and light, waters the plant from its own tank and tells your phone when to refill it. Maya listed it on the Marketplace two weeks after the first prompt.",
      ),
    ),
  },
  {
    id: "story-1019",
    title: "65 W from a charger that stays cool",
    category: "product",
    subject: { projectId: "p4", productId: "charger" },
    picture: "/innovations/65w-gan-charger-board.png",
    topics: ["USB-C", "Power"],
    doc: docOf(
      h("GaN on a flyback"),
      p(
        "Aiko Tanaka's GaN Charger is a 65 W USB-C PD charger built on an active-clamp flyback with a Navitas GaN power stage. It stays under 55 °C at full load in a closed case.",
      ),
      p("It negotiates 5, 9, 15 and 20 V with any PD device, and its two ports share the power: 45 W plus 20 W when both are in use."),
    ),
  },
  {
    id: "story-1020",
    title: "A greenhouse that looks after itself offline",
    category: "product",
    subject: { projectId: "p32", productId: "node" },
    picture: "/innovations/greenhouse-climate-node.jpg",
    topics: ["Greenhouse", "Plants"],
    doc: docOf(
      h("Rules that run on the node"),
      p(
        "Mei Chen's Climate Node measures temperature, humidity, light and CO2 and drives a vent opener and a fan by your rules. The rules run on the node itself, so the greenhouse stays safe even without a network.",
      ),
      p("It reports over Wi-Fi to a small dashboard, and the Vent Opener has end-stop switches so it never strains the frame."),
    ),
  },
];

/** The sample stories as records. */
export const SAMPLE_STORIES: readonly StoryRecord[] = SAMPLE_LIST.map((s) => ({
  id: s.id,
  title: s.title,
  category: s.category,
  subject: s.subject,
  cover: null,
  picture: s.picture,
  topics: s.topics,
  access: true,
  doc: s.doc,
  publishedAt: atOf(dayFor(s.id, s.on), 10),
  updatedAt: null,
}));

export const SAMPLE_PAUSED: Readonly<Record<string, boolean>> = Object.fromEntries(SAMPLE_LIST.filter((s) => s.paused).map((s) => [s.id, true]));
export const SAMPLE_FEATURED = "story-1001";

// ── The page's stories ───────────────────────────────────────────────────────

/** The featured story's id now, or null. */
export function featuredIdOf(store: StoriesStore): string | null {
  return store.featured === undefined ? SAMPLE_FEATURED : store.featured;
}

const isPaused = (store: StoriesStore, id: string) =>
  Object.prototype.hasOwnProperty.call(store.paused, id) ? store.paused[id] : (SAMPLE_PAUSED[id] ?? false);

/** Why a story's project or product can't be shown now, or null (it is open, or the story names none). */
function closedOf(s: StorySubject | null, projects: readonly AdminProject[] | null): string | null {
  const p = s && projects ? projects.find((x) => x.id === s.projectId) : undefined;
  if (!s || !p) return null;
  if (p.status !== "active") return `Its project is ${p.status} on Projects & Products.`;
  const r = s.productId ? p.productRestrictions[s.productId] : undefined;
  return r ? `Its product is ${r.status} on Projects & Products.` : null;
}

/** Every story: the samples (as edited here) and those written here, less the deleted; the featured one
 *  first, then newest first. */
export function storiesOf(store: StoriesStore, projects: readonly AdminProject[] | null = null): Story[] {
  const saved = new Map(store.saved.map((r) => [r.id, r] as const));
  const sampleIds = new Set(SAMPLE_STORIES.map((s) => s.id));
  const records = [...SAMPLE_STORIES.map((s) => saved.get(s.id) ?? s), ...store.saved.filter((r) => !sampleIds.has(r.id))];
  const gone = new Set(store.deleted);
  const featured = featuredIdOf(store);
  return records
    .filter((r) => !gone.has(r.id))
    .map((r): Story => {
      const closed = closedOf(r.subject, projects);
      const paused = !!closed || isPaused(store, r.id);
      const status: StoryStatus = paused ? "paused" : r.id === featured ? "featured" : "published";
      return { ...r, status, day: dayKey(r.publishedAt), sample: sampleIds.has(r.id) && !saved.has(r.id), closed };
    })
    .sort((a, b) => Number(b.status === "featured") - Number(a.status === "featured") || b.publishedAt - a.publishedAt);
}

export const storyOf = (rows: readonly Story[], id: string) => rows.find((s) => s.id === id) ?? null;

/** Users › User Analytics' "Success stories": the stories Published or Featured now that were published
 *  between two days (both included). */
export function storiesPublishedIn(from: DayKey, to: DayKey, store: StoriesStore = EMPTY_STORIES, projects: readonly AdminProject[] | null = null): number {
  return storiesOf(store, projects).filter((s) => s.status !== "paused" && s.day >= from && s.day <= to).length;
}

/** The next story's id, after every one ever made here (deleted ones too, so pictures never mix). */
export function nextStoryIdOf(store: StoriesStore): string {
  const ids = [...SAMPLE_STORIES.map((s) => s.id), ...store.saved.map((r) => r.id), ...store.deleted];
  const top = ids.reduce((n, id) => Math.max(n, Number(id.replace(/\D/g, "")) || 0), 1000);
  return `story-${top + 1}`;
}

/** "Posted 24-Apr-2024 · Updated 2-May-2024", the reader's date line (the Figma's "Date Posted"). */
export function datePostedOf(s: Pick<StoryRecord, "publishedAt" | "updatedAt">): string {
  const parts = [`Date posted: ${dayWords(dayKey(s.publishedAt))}`];
  if (s.updatedAt) parts.push(`Updated ${dayWords(dayKey(s.updatedAt))}`);
  return parts.join(" · ");
}

// ── Search ───────────────────────────────────────────────────────────────────

export function searchStories(rows: readonly Story[], q: string): Story[] {
  const t = q.trim().toLowerCase();
  return t ? rows.filter((s) => s.title.toLowerCase().includes(t)) : [...rows];
}

// ── The row menu (Figma frames 4 and 5) ──────────────────────────────────────

export type StoryAction = "view" | "pause" | "approve" | "edit" | "feature" | "delete";

/** The menu's rows by status, in the Figma's order, each with why it can't act now (null = it can). */
export function storyActionsOf(status: StoryStatus, closed: string | null = null): { action: StoryAction; held: string | null }[] {
  return [
    { action: "view", held: null },
    { action: status === "paused" ? "approve" : "pause", held: closed },
    { action: "edit", held: null },
    {
      action: "feature",
      held: status === "featured" ? "This is the featured story." : closed ?? (status === "paused" ? "Approve it first: a paused story can't be featured." : null),
    },
    { action: "delete", held: null },
  ];
}

export const ACTION_WORD: Record<StoryAction, string> = {
  view: "View",
  pause: "Pause",
  approve: "Approve",
  edit: "Edit",
  feature: "Featured Story",
  delete: "Delete",
};

// ── What the actions change ──────────────────────────────────────────────────

export function withPaused(store: StoriesStore, id: string, paused: boolean): StoriesStore {
  const next: StoriesStore = { ...store, paused: { ...store.paused, [id]: paused } };
  if (paused && featuredIdOf(store) === id) next.featured = null;
  return next;
}

export const withFeatured = (store: StoriesStore, id: string): StoriesStore => ({ ...store, featured: id });

export function withoutStory(store: StoriesStore, id: string): StoriesStore {
  const next: StoriesStore = { ...store, deleted: [...store.deleted.filter((d) => d !== id), id] };
  if (featuredIdOf(store) === id) next.featured = null;
  return next;
}

export const withStory = (store: StoriesStore, r: StoryRecord): StoriesStore => ({ ...store, saved: [...store.saved.filter((x) => x.id !== r.id), r] });

/** The toast each action says. */
export function doneWords(action: "pause" | "approve" | "feature" | "delete", wasFeatured: boolean): string {
  if (action === "pause") return wasFeatured ? "Story paused. No story is featured now." : "Story paused. Readers can't see it now.";
  if (action === "approve") return "Story approved. Readers can see it again.";
  if (action === "feature") return "Story featured. It shows first.";
  return wasFeatured ? "Story deleted. No story is featured now." : "Story deleted.";
}

// ── The picker (Select Project/Product) ──────────────────────────────────────

export type SubjectOption = {
  value: string;
  label: string;
  sub?: string;
  section?: string;
  category: StoryCategory;
  subject: StorySubject;
  picture: string | null;
};

export const subjectValue = (s: StorySubject) => (s.productId ? `${s.projectId}/${s.productId}` : s.projectId);

/** The projects that stand Active, and their products, for the picker: by category, or both. */
export function subjectOptionsOf(projects: readonly AdminProject[], category: StoryCategory | null): SubjectOption[] {
  const live = projects.filter((p) => p.status === "active");
  const projectRows: SubjectOption[] = live.map((p) => ({
    value: p.id,
    label: p.title,
    sub: `by ${p.creator.name}`,
    section: category ? undefined : "Projects",
    category: "project",
    subject: { projectId: p.id, productId: null },
    picture: p.image,
  }));
  const productRows: SubjectOption[] = live.flatMap((p) =>
    p.products.map((x) => ({
      value: `${p.id}/${x.id}`,
      label: x.name,
      sub: `${p.title} · by ${p.creator.name}`,
      section: category ? undefined : "Products",
      category: "product" as const,
      subject: { projectId: p.id, productId: x.id },
      picture: x.image ?? p.image,
    })),
  );
  if (category === "project") return projectRows;
  if (category === "product") return productRows;
  return [...projectRows, ...productRows];
}

/** The story's subject as the projects list has it: names for the reader and the details. */
export function subjectOf(projects: readonly AdminProject[], s: StorySubject | null): { project: AdminProject; productName: string | null } | null {
  if (!s) return null;
  const project = projects.find((p) => p.id === s.projectId);
  if (!project) return null;
  const product = s.productId ? project.products.find((x) => x.id === s.productId) : null;
  return { project, productName: product?.name ?? null };
}

// ── Writing ──────────────────────────────────────────────────────────────────

export type StoryForm = {
  title: string;
  category: StoryCategory | null;
  subject: StorySubject | null;
  cover: BlogCover | null;
  picture: string | null;
  topics: string[];
  access: boolean;
  doc: BlogDoc;
};
export const EMPTY_DOC: BlogDoc = { type: "doc", content: [] };
export const EMPTY_STORY_FORM: StoryForm = { title: "", category: null, subject: null, cover: null, picture: null, topics: [], access: true, doc: EMPTY_DOC };

export const storyFormOf = (r: StoryRecord): StoryForm => ({
  title: r.title,
  category: r.category,
  subject: r.subject,
  cover: r.cover,
  picture: r.picture,
  topics: [...r.topics],
  access: r.access,
  doc: r.doc,
});

export function sameStoryForm(a: StoryForm, b: StoryForm): boolean {
  return (
    a.title === b.title &&
    a.category === b.category &&
    JSON.stringify(a.subject) === JSON.stringify(b.subject) &&
    JSON.stringify(a.cover) === JSON.stringify(b.cover) &&
    a.picture === b.picture &&
    a.topics.join("\n") === b.topics.join("\n") &&
    a.access === b.access &&
    docKey(a.doc) === docKey(b.doc)
  );
}

/** Choosing a category keeps a subject of that kind and lets go of one of the other kind. */
export function withCategory(f: StoryForm, category: StoryCategory): StoryForm {
  const keep = f.subject && (category === "product") === !!f.subject.productId;
  return { ...f, category, subject: keep ? f.subject : null, picture: keep || f.cover ? f.picture : null };
}

/** Picking a project or product sets the category, and its picture is the thumbnail until one is chosen. */
export function withSubject(f: StoryForm, o: SubjectOption): StoryForm {
  return { ...f, category: o.category, subject: o.subject, picture: o.picture };
}

export type StoryMissing = "title" | "body";
export function storyMissingOf(f: StoryForm): StoryMissing[] {
  const out: StoryMissing[] = [];
  if (!f.title.trim()) out.push("title");
  if (isEmptyDoc(f.doc)) out.push("body");
  return out;
}
export const STORY_MISSING_WORD: Record<StoryMissing, string> = { title: "Add a title.", body: "Write the story." };

/** The one line under the held buttons. */
export function storyHeldReason(f: StoryForm, editing: boolean): string | null {
  const m = storyMissingOf(f);
  if (!m.length) return null;
  const words = m.map((x) => (x === "title" ? "add a title" : "write the story"));
  return `To ${editing ? "update" : "publish"}, ${words.join(" and ")}.`;
}

/** The story to keep: a new one published now, or an edit that keeps its day. Null while something is missing. */
export function storyRecordOf(f: StoryForm, id: string, now: number, before: StoryRecord | null): StoryRecord | null {
  if (storyMissingOf(f).length) return null;
  return {
    id,
    title: f.title.trim().slice(0, TITLE_MAX),
    category: f.category,
    subject: f.subject,
    cover: f.cover,
    picture: f.cover ? null : f.picture,
    topics: f.topics.slice(0, TOPICS_MAX),
    access: f.access,
    doc: normalizeDoc(f.doc),
    publishedAt: before?.publishedAt ?? now,
    updatedAt: before ? now : null,
  };
}

/** The publish dialog's words (Figma frames 12–13 and 17, fixed). */
export function publishWordsOf(editing: boolean): { question: string; button: string; done: string } {
  return editing
    ? { question: "Do you want to update your story?", button: "Update Now", done: "Story updated." }
    : { question: "Do you want to publish your story?", button: "Publish Now", done: "Story published." };
}
