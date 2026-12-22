// Who sent a Super Admin › Notification: a sample names whoever held its designation on Finance ›
// Payroll the day it went out (staffOn), the panel's own sends say "Super Admin". Apart from
// notification.ts so the creator's bell, which reads that module, never loads the staff.
// Pure; relative imports only (node:test loads this).

import { dayKey } from "../blog/date-range";
import { PANEL_SENDER, type AdminNotification, type Sender } from "./notification";
import { staffOn, worksOnDay } from "./staff";

const cache = new Map<string, Sender>();

/** The sender with a name: whoever held the designation that day, or the panel's role when nobody did. */
export function senderOf(n: Pick<AdminNotification, "by" | "sentAt">): Sender {
  if (n.by.name) return n.by;
  const day = dayKey(n.sentAt);
  const key = `${day}|${n.by.role}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const who = staffOn(day).members.find((m) => m.designation === n.by.role && worksOnDay(m, day));
  const out = who ? { name: who.name, role: n.by.role } : PANEL_SENDER;
  cache.set(key, out);
  return out;
}
