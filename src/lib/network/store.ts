// A project's networks, kept in this browser beside the project itself
// (`ideeza:network:<projectId>`). One hook reads them, so the review card, the
// project page and the Connection Map page always agree — and a save on one
// of them reaches the others without a reload.
//
// A project may have several networks (dev team's gap list, item 23). The key
// then holds `{ version: 2, networks: [...] }`; a key written before holds one
// network and reads as the list of that one, id "main" — nothing is moved or
// lost, and it is written as a list only once a second network is added.
// Everything that reads "the" network (the phone, the AI create flow, the
// buyer preview, tutorials…) keeps reading the first one.

import * as React from "react";
import { PROTOCOL_KEYS } from "./catalog";
import type { Network } from "./types";

const KEY = (projectId: string) => `ideeza:network:${projectId}`;
const EVENT = "ideeza:network-change";

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object";
const str = (v: unknown, d = "") => (typeof v === "string" ? v : d);
const num = (v: unknown, d = 0) => (typeof v === "number" && Number.isFinite(v) ? v : d);

/** Shape-checks a stored network. A record that is not one comes back null
 *  — the surfaces then offer to create a network instead of drawing a
 *  broken one. */
export function sanitizeNetwork(raw: unknown, projectId: string): Network | null {
  if (!isObj(raw) || raw.version !== 1) return null;
  if (!Array.isArray(raw.nodes) || !Array.isArray(raw.links) || !Array.isArray(raw.productIds)) return null;
  const nodes = raw.nodes
    .filter(isObj)
    .filter((n) => typeof n.id === "string" && ["product", "broker", "app"].includes(n.kind as string))
    .map((n) => ({
      id: n.id as string,
      kind: n.kind as Network["nodes"][number]["kind"],
      x: num(n.x),
      y: num(n.y),
      ...(typeof n.h === "number" ? { h: n.h } : null),
    }));
  const ids = new Set(nodes.map((n) => n.id));
  const links = raw.links
    .filter(isObj)
    .filter(
      (l) =>
        typeof l.id === "string" &&
        ids.has(l.from as string) &&
        ids.has(l.to as string) &&
        PROTOCOL_KEYS.includes(l.protocol as never),
    ) as unknown as Network["links"];
  return {
    ...(raw as unknown as Network),
    projectId,
    name: str(raw.name),
    cloudName: str(raw.cloudName),
    cloudPassword: str(raw.cloudPassword),
    productIds: raw.productIds.filter((x): x is string => typeof x === "string"),
    nodes,
    links,
    products: isObj(raw.products) ? (raw.products as Network["products"]) : {},
    masterId: typeof raw.masterId === "string" && ids.has(raw.masterId) ? raw.masterId : null,
    createdAt: num(raw.createdAt, Date.now()),
    updatedAt: num(raw.updatedAt, Date.now()),
  };
}

function readRaw(projectId: string): string | null {
  try {
    return window.localStorage.getItem(KEY(projectId));
  } catch {
    return null;
  }
}

/** A network stored before there could be several. */
export const FIRST_NETWORK_ID = "main";

/** Every network a stored value holds, in order, each with its id. */
export function networksIn(raw: unknown, projectId: string): Network[] {
  if (isObj(raw) && raw.version === 2 && Array.isArray(raw.networks)) {
    const seen = new Set<string>();
    const out: Network[] = [];
    raw.networks.forEach((n, i) => {
      const net = sanitizeNetwork(n, projectId);
      if (!net) return;
      let id = isObj(n) && typeof n.id === "string" && n.id ? n.id : i === 0 ? FIRST_NETWORK_ID : `net_${i}`;
      while (seen.has(id)) id = `${id}_${i}`;
      seen.add(id);
      out.push({ ...net, id });
    });
    return out;
  }
  const one = sanitizeNetwork(raw, projectId);
  return one ? [{ ...one, id: one.id ?? FIRST_NETWORK_ID }] : [];
}

function parse(raw: string | null, projectId: string): Network[] {
  if (!raw) return [];
  try {
    return networksIn(JSON.parse(raw), projectId);
  } catch {
    return [];
  }
}

export function readNetworks(projectId: string): Network[] {
  return parse(readRaw(projectId), projectId);
}

/** The project's first network: what every one-network surface reads. */
export function readNetwork(projectId: string): Network | null {
  return readNetworks(projectId)[0] ?? null;
}

/** One network of the project by its id (`?net=`), else the first. */
export function readNetworkById(projectId: string, id: string | null | undefined): Network | null {
  const all = readNetworks(projectId);
  return (id ? all.find((n) => n.id === id) : null) ?? all[0] ?? null;
}

/** A new network's id, unique in the project. */
export function newNetworkId(): string {
  return `net_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

/** The value a list of networks is stored as: one network on its own (as before) while it is the only
 *  one with the first id, else the list. */
export function storedNetworksOf(list: Network[]): unknown {
  if (list.length === 1 && (list[0].id ?? FIRST_NETWORK_ID) === FIRST_NETWORK_ID) {
    const { id: _id, ...one } = list[0];
    void _id;
    return one;
  }
  return { version: 2, networks: list };
}

function write(projectId: string, list: Network[]): void {
  try {
    if (list.length) window.localStorage.setItem(KEY(projectId), JSON.stringify(storedNetworksOf(list)));
    else window.localStorage.removeItem(KEY(projectId));
  } catch {}
  window.dispatchEvent(new Event(EVENT));
}

/** The list after a save: the network with the same id replaced; without an id the first one (a
 *  one-network surface editing "the" network); an id not in the list added at the end. */
export function withNetworkSaved(list: Network[], network: Network, now: number): Network[] {
  const next = { ...network, updatedAt: now };
  if (!network.id) return list.length ? [{ ...next, id: list[0].id }, ...list.slice(1)] : [{ ...next, id: FIRST_NETWORK_ID }];
  const at = list.findIndex((n) => n.id === network.id);
  return at < 0 ? [...list, next] : list.map((n, i) => (i === at ? next : n));
}

export function saveNetwork(network: Network): void {
  write(network.projectId, withNetworkSaved(readNetworks(network.projectId), network, Date.now()));
}

/** Deletes one network by its id; without an id every network of the project (the project is going). */
export function deleteNetwork(projectId: string, networkId?: string): void {
  write(projectId, networkId ? readNetworks(projectId).filter((n) => n.id !== networkId) : []);
}

function subscribe(onChange: () => void) {
  window.addEventListener(EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

const SERVER = "\u0000server";

function useRaw(projectId: string | null | undefined) {
  return React.useSyncExternalStore(
    subscribe,
    () => (projectId ? readRaw(projectId) : null),
    () => SERVER,
  );
}

/** Every network of the project, live. */
export function useProjectNetworks(projectId: string | null | undefined): { hydrated: boolean; networks: Network[] } {
  const raw = useRaw(projectId);
  return React.useMemo(
    () => (raw === SERVER ? { hydrated: false, networks: [] } : { hydrated: true, networks: projectId ? parse(raw, projectId) : [] }),
    [raw, projectId],
  );
}

/** The project's first network, live. `hydrated` is false until the browser's
 *  copy has been read, so a surface never flashes "No network yet" at a
 *  project that has one. */
export function useProjectNetwork(projectId: string | null | undefined): {
  hydrated: boolean;
  network: Network | null;
} {
  const { hydrated, networks } = useProjectNetworks(projectId);
  return React.useMemo(() => ({ hydrated, network: networks[0] ?? null }), [hydrated, networks]);
}
