// Several networks per project (dev team's gap list, item 23, 2026-12-13): a key written before holds one network
// and reads as a list of one; every one-network surface reads the first; deleting one keeps the others.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const N = await import("../../.tmp-test/lib/network/store.js");
const SRC = join(dirname(fileURLToPath(import.meta.url)), "../../src");
const code = (src) => src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
const read = (path) => code(readFileSync(join(SRC, path), "utf8"));

const net = (name, extra = {}) => ({
  version: 1, projectId: "p", name, cloudName: "", cloudPassword: "", cloudType: "mqtt", protocol: "WF", frequency: "2.4",
  topology: "star", repeater: "none", masterId: null, intent: "ctrl", method: "manual", mapSource: "manual",
  productIds: [], nodes: [], links: [], products: {}, createdAt: 1, updatedAt: 1, ...extra,
});

test("NET-1: an old single network reads as the first of a list, id main, nothing lost", () => {
  const list = N.networksIn(net("Home"), "p");
  assert.equal(list.length, 1);
  assert.equal(list[0].id, N.FIRST_NETWORK_ID);
  assert.equal(list[0].name, "Home");
  // Written back as it was while it is the only one.
  assert.equal(N.storedNetworksOf(list).version, 1);
  assert.equal("id" in N.storedNetworksOf(list), false);
});

test("NET-2: a second network is added beside the first; saving by id replaces only that one", () => {
  let list = N.networksIn(net("Home"), "p");
  list = N.withNetworkSaved(list, net("Garden", { id: "net_b" }), 5);
  assert.deepEqual(list.map((n) => [n.id, n.name]), [["main", "Home"], ["net_b", "Garden"]]);
  const stored = N.storedNetworksOf(list);
  assert.equal(stored.version, 2);
  assert.deepEqual(N.networksIn(stored, "p").map((n) => n.name), ["Home", "Garden"]);
  list = N.withNetworkSaved(list, { ...list[1], name: "Yard" }, 6);
  assert.deepEqual(list.map((n) => n.name), ["Home", "Yard"]);
  // A one-network surface saving without an id edits the first.
  list = N.withNetworkSaved(list, net("House"), 7);
  assert.deepEqual(list.map((n) => [n.id, n.name]), [["main", "House"], ["net_b", "Yard"]]);
  assert.deepEqual(N.networksIn("nonsense", "p"), []);
});

test("NET-3: the tab lists every network with Add network, Delete asks with its name; the map opens by id", () => {
  const sec = read("components/network/network-section.tsx");
  assert.match(sec, /Add network/);
  assert.match(sec, /networks\.map\(\(n, i\) =>/);
  assert.match(sec, /title=\{`Delete \$\{deleting\?\.name \|\| "Unnamed Network"\}\?`\}/);
  assert.match(sec, /deleteNetwork\(project\.id, deleting\.id\)/);
  assert.match(sec, /\?net=\$\{encodeURIComponent\(networkId\)\}/);
  assert.match(read("components/network/connection-map-page.tsx"), /networks\.find\(\(n\) => n\.id === net\)/);
  assert.match(read("app/(create)/projects/[id]/network/page.tsx"), /net=\{typeof net === "string" \? net : null\}/);
  // The phone deletes only the network it shows.
  assert.match(read("components/mobile/project/network.tsx"), /deleteNetwork\(projectId, network\.id\)/);
  // A locked project (presell, sold in full) gets the read-only tab: no Add network.
  assert.match(read("components/projects/details/network-tab.tsx"), /if \(!can\(viewer, "network\.manage", canCtx\)\)/);
});
