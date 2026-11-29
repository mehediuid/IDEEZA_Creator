// The sample freelancers (D1, Prototype only): nobody signs in as a freelancer yet, so these people
// send proposals, answer offers and deliver on their own (sim.ts). Each keeps one set of facts
// everywhere — rate, role, location (F8, F24). Their Messages id is `fl:<id>`. Nick Rough is the
// Freelancer Panel's own Nick (D1, plan SvLA8d9dXxoBGBi3gGNPuS): the same person on both sides.
// Pure, relative imports.

import type { Freelancer } from "./types";

const since = (y: number, m: number) => new Date(y, m - 1, 1).getTime();

export const FREELANCERS: readonly Freelancer[] = [
  {
    id: "kael",
    name: "Kael Morrison",
    initials: "KM",
    tone: "var(--color-violet-600)",
    role: "PCB Engineer",
    location: "Austin, US",
    rate: 5500,
    earned: 3_800_000,
    rating: 4.9,
    reviews: 42,
    totalHours: 1840,
    jobSuccess: 100,
    memberSince: since(2021, 3),
    skills: ["PCB Design", "KiCad", "High-Speed Layout", "DFM Review"],
    online: true,
    email: "kael.morrison@example.com",
  },
  {
    id: "sarah",
    name: "Sarah Lindqvist",
    initials: "SL",
    tone: "var(--color-blue-600)",
    role: "Hardware Designer",
    location: "Stockholm, SE",
    rate: 4800,
    earned: 2_150_000,
    rating: 4.8,
    reviews: 31,
    totalHours: 1210,
    jobSuccess: 97,
    memberSince: since(2022, 1),
    skills: ["Schematic Capture", "Altium Designer", "Power Electronics"],
    online: false,
    email: "sarah.lindqvist@example.com",
  },
  {
    id: "nick",
    name: "Nick Rough",
    initials: "NR",
    tone: "var(--color-violet-600)",
    role: "Hardware & Firmware Engineer",
    location: "Dhaka, BD",
    rate: 4500,
    earned: 6_450_000,
    rating: 4.9,
    reviews: 132,
    totalHours: 980,
    jobSuccess: 98,
    memberSince: since(2024, 12),
    skills: ["PCB Design", "ESP32", "STM32", "Firmware", "KiCad", "Altium", "Embedded C", "BLE"],
    online: true,
    email: "nick.rough@example.com",
  },
  {
    id: "kurt",
    name: "Kurt Bates",
    initials: "KB",
    tone: "var(--color-orange-600)",
    role: "PCB Engineer",
    location: "Denver, US",
    rate: 6000,
    earned: 4_420_000,
    rating: 5.0,
    reviews: 58,
    totalHours: 2260,
    jobSuccess: 100,
    memberSince: since(2020, 9),
    skills: ["PCB Design", "RF Design", "Altium Designer"],
    online: true,
    email: "kurt.bates@example.com",
  },
  {
    id: "samir",
    name: "Samir Patel",
    initials: "SP",
    tone: "var(--color-red-600)",
    role: "Firmware Developer",
    location: "Pune, IN",
    rate: 5500,
    earned: 2_960_000,
    rating: 4.9,
    reviews: 47,
    totalHours: 2010,
    jobSuccess: 98,
    memberSince: since(2021, 7),
    skills: ["Firmware", "STM32", "RTOS", "Embedded C"],
    online: true,
    email: "samir.patel@example.com",
  },
  {
    id: "klaus",
    name: "Klaus Brenner",
    initials: "KB",
    tone: "var(--color-violet-700)",
    role: "Mechanical Engineer",
    location: "Munich, DE",
    rate: 6500,
    earned: 3_310_000,
    rating: 4.8,
    reviews: 39,
    totalHours: 1530,
    jobSuccess: 96,
    memberSince: since(2021, 2),
    skills: ["3D Modeling", "Fusion 360", "Enclosure Design", "Injection Molding"],
    online: false,
    email: "klaus.brenner@example.com",
  },
  {
    id: "david",
    name: "David Elson",
    initials: "DE",
    tone: "var(--color-blue-700)",
    role: "PCB Layout Designer",
    location: "Toronto, CA",
    rate: 3200,
    earned: 960_000,
    rating: 4.6,
    reviews: 18,
    totalHours: 740,
    jobSuccess: 92,
    memberSince: since(2023, 4),
    skills: ["PCB Design", "KiCad", "BOM Sourcing"],
    online: true,
    email: "david.elson@example.com",
  },
  {
    id: "aiko",
    name: "Aiko Mori",
    initials: "AM",
    tone: "var(--color-green-700)",
    role: "Product Designer",
    location: "Osaka, JP",
    rate: 4200,
    earned: 1_390_000,
    rating: 4.9,
    reviews: 22,
    totalHours: 860,
    jobSuccess: 100,
    memberSince: since(2022, 10),
    skills: ["Figma", "UI Design", "UX Research"],
    online: false,
    email: "aiko.mori@example.com",
  },
  {
    id: "tanvir",
    name: "Tanvir Ahmed",
    initials: "TA",
    tone: "var(--color-orange-700)",
    role: "Electronics Engineer",
    location: "Dhaka, BD",
    rate: 3500,
    earned: 1_120_000,
    rating: 4.8,
    reviews: 29,
    totalHours: 1090,
    jobSuccess: 97,
    memberSince: since(2022, 3),
    skills: ["Schematic Capture", "PCB Design", "Arduino"],
    online: true,
    email: "tanvir.ahmed@example.com",
  },
  {
    id: "cameron",
    name: "Cameron Hale",
    initials: "CH",
    tone: "var(--color-red-700)",
    role: "3D Designer",
    location: "Melbourne, AU",
    rate: 4000,
    earned: 880_000,
    rating: 4.7,
    reviews: 15,
    totalHours: 610,
    jobSuccess: 94,
    memberSince: since(2023, 1),
    skills: ["3D Modeling", "SolidWorks", "Standard FDM", "Flexible FDM"],
    online: true,
    email: "cameron.hale@example.com",
  },
];

/** The freelancer by id; a removed id reads as a former freelancer rather than throwing. */
export function freelancerOf(id: string): Freelancer {
  return (
    FREELANCERS.find((f) => f.id === id) ?? {
      id,
      name: "Former freelancer",
      initials: "F",
      tone: "var(--color-violet-600)",
      role: "Freelancer",
      location: "",
      rate: 0,
      earned: 0,
      rating: 0,
      reviews: 0,
      totalHours: 0,
      jobSuccess: 0,
      memberSince: 0,
      skills: [],
      online: false,
      email: "",
    }
  );
}

/** "Kurt" — the first name the money lines use ("Release $120.00 to Kurt?"). */
export const firstNameOf = (f: Pick<Freelancer, "name">): string => f.name.split(/\s+/)[0] ?? f.name;

/** The freelancer's Messages person id. */
export const FREELANCER_PREFIX = "fl:";
export const freelancerPersonId = (id: string): string => `${FREELANCER_PREFIX}${id}`;
export const freelancerIdOfPerson = (personId: string): string | null =>
  personId.startsWith(FREELANCER_PREFIX) ? personId.slice(FREELANCER_PREFIX.length) : null;

/** Browse Freelancers' search: name, role or a skill. */
export function matchesFreelancer(f: Freelancer, q: string): boolean {
  const t = q.trim().toLowerCase();
  if (!t) return true;
  return f.name.toLowerCase().includes(t) || f.role.toLowerCase().includes(t) || f.skills.some((s) => s.toLowerCase().includes(t));
}

/** "$18k+ earned" — the card's earnings line. */
export function earnedText(cents: number): string {
  const d = Math.floor(cents / 100);
  if (d >= 1000) return `$${Math.floor(d / 1000)}k+ earned`;
  return `$${d} earned`;
}
