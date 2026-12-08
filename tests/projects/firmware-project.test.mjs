// FIRMWARE (owner 2026-12-08: "keep the firmware as it really should be — the files as they are arranged, what
// firmware was made, how many files, as the real editor shows them, view only; not just one file"): the build's
// firmware is a PlatformIO project in its folders (lib/code/firmware-project.ts), the explorer sorts it as a code
// editor does (lib/code/file-tree.ts), and the AI workspace's Firmware tab, the code editor and the Downloads show it.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { ALL, b1, clocked, lamp } from "./fixtures/build-load.mjs";

const L = "../../.tmp-test/lib/";
const { firmwareBoardOf, firmwareProjectOf, projectFactsOf } = await import(L + "code/firmware-project.js");
const { baseNameOf, fileTreeOf, foldersOf, visibleRowsOf } = await import(L + "code/file-tree.js");
const { firmwarePlanOf } = await import(L + "create/build-artifacts.js");
const { productsOf } = await import(L + "create/history.js");

const srcOf = (p) => ({ title: p.title, parts: p.parts, spec: p.spec });
const primaryOf = (job) => productsOf(job)[0];
const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");
const fileOf = (files, name) => files.find((f) => f.name === name)?.content;

test("FIRMWARE-1: the RC Car's firmware is a project: main, a module per part, config, PlatformIO, README", () => {
  const files = firmwareProjectOf(srcOf(primaryOf(b1)));
  assert.deepEqual(
    files.map((f) => f.name),
    [
      "src/main.cpp",
      "src/tt_gear_motor.cpp",
      "src/hc_sr04_ultrasonic_sensor.cpp",
      "include/config.h",
      "include/tt_gear_motor.h",
      "include/hc_sr04_ultrasonic_sensor.h",
      "platformio.ini",
      "README.md",
      ".gitignore",
    ],
  );
  assert.deepEqual(projectFactsOf(files), { board: "ESP32 Dev Module", framework: "Arduino", files: 9 });

  const main = fileOf(files, "src/main.cpp");
  for (const m of ["tt_gear_motor", "hc_sr04_ultrasonic_sensor"]) {
    assert.ok(main.includes(`#include "${m}.h"`), `main includes ${m}`);
    assert.ok(main.includes(`${m}::begin();`) && main.includes(`${m}::update();`), `main runs ${m}`);
    const header = fileOf(files, `include/${m}.h`);
    assert.ok(header.startsWith("#pragma once") && header.includes(`namespace ${m}`), `${m}.h`);
    assert.ok(fileOf(files, `src/${m}.cpp`).includes(`#include "${m}.h"`), `${m}.cpp`);
  }
  const ini = fileOf(files, "platformio.ini");
  assert.match(ini, /^\[env:esp32dev\]$/m);
  assert.match(ini, /^platform = espressif32$/m);
  assert.match(ini, /^framework = arduino$/m);
  assert.match(ini, /^monitor_speed = 115200$/m);
  assert.ok(fileOf(files, "include/config.h").includes("#define SERIAL_BAUD 115200"), "the same speed in both places");
});

test("FIRMWARE-2: the pins are the build's plan, from 2 up, still placeholders", () => {
  const src = srcOf(primaryOf(b1));
  const config = fileOf(firmwareProjectOf(src), "include/config.h");
  const pins = [...config.matchAll(/^#define (\w+_PIN) (\d+)$/gm)].map((m) => Number(m[2]));
  assert.deepEqual(pins, firmwarePlanOf(src).units.map((u) => u.pin));
  assert.deepEqual(pins, [2, 3, 4]);
  assert.ok(config.includes("// pin numbers are placeholders: match them to your board"));
});

test("FIRMWARE-3: every product with a microcontroller has a project, one without has none; names are C names", () => {
  let projects = 0;
  for (const [id, job] of Object.entries(ALL)) {
    for (const p of productsOf(job)) {
      const files = firmwareProjectOf(srcOf(p));
      if (!files) continue;
      projects++;
      const names = files.map((f) => f.name);
      assert.equal(new Set(names).size, names.length, `${id}/${p.id}: no file twice`);
      for (const n of ["src/main.cpp", "include/config.h", "platformio.ini", "README.md", ".gitignore"]) assert.ok(names.includes(n), `${id}/${p.id}: ${n}`);
      for (const f of files.filter((f) => /^(src|include)\/(?!main|config)/.test(f.name))) {
        assert.match(baseNameOf(f.name), /^[a-z_][a-z0-9_]*\.(cpp|h)$/, `${id}/${p.id}: ${f.name}`);
      }
      assert.equal(projectFactsOf(files).files, files.length);
    }
  }
  assert.ok(projects >= 7, "the fixtures' boards with an MCU");
  // A part named by its size first is named for what it is, as a developer names a module.
  const car = srcOf(primaryOf(b1));
  const radio = { ...car, parts: [...car.parts, { name: "2.4 GHz radio receiver", role: "", category: "Sensor" }] };
  assert.ok(firmwareProjectOf(radio).some((f) => f.name === "src/radio_receiver.cpp"), "radio_receiver, not p_2_4_ghz_…");
  assert.equal(firmwareProjectOf(srcOf(productsOf(b1).find((p) => p.id === "remote"))), null, "no MCU, no project");
});

test("FIRMWARE-4: the board comes from the microcontroller's name", () => {
  assert.equal(firmwareBoardOf("ESP32-S3-WROOM-1").board, "esp32-s3-devkitc-1");
  assert.equal(firmwareBoardOf("ESP32-C3").board, "esp32-c3-devkitm-1");
  assert.equal(firmwareBoardOf("ESP32").board, "esp32dev");
  assert.equal(firmwareBoardOf("Raspberry Pi Pico (RP2040)").board, "pico");
  assert.equal(firmwareBoardOf("ATmega328P").board, "nanoatmega328");
  assert.equal(firmwareBoardOf("Some MCU").board, "uno", "an unknown chip: the Uno");
  assert.equal(projectFactsOf(firmwareProjectOf(srcOf(primaryOf(clocked)))).board, "Arduino Nano");
  const lampIni = fileOf(firmwareProjectOf(srcOf(primaryOf(lamp))), "platformio.ini");
  assert.match(lampIni, /lib_deps =\s*\n\s+adafruit\/Adafruit NeoPixel/, "a NeoPixel ring brings its library");
});

test("FIRMWARE-5: the explorer's tree: folders first, then files, by name; a shut folder hides its files", () => {
  const paths = ["src/main.cpp", "src/drive/motor.cpp", "include/config.h", "platformio.ini", "README.md", ".gitignore"];
  const tree = fileTreeOf(paths);
  assert.deepEqual(
    tree.map((n) => `${n.kind}:${n.name}`),
    ["folder:include", "folder:src", "file:.gitignore", "file:platformio.ini", "file:README.md"],
  );
  const src = tree.find((n) => n.name === "src");
  assert.deepEqual(src.children.map((n) => `${n.kind}:${n.path}`), ["folder:src/drive", "file:src/main.cpp"]);
  assert.deepEqual(foldersOf("src/drive/motor.cpp"), ["src", "src/drive"]);
  assert.equal(baseNameOf("src/drive/motor.cpp"), "motor.cpp");

  const open = visibleRowsOf(tree, new Set(["include", "src", "src/drive"]));
  assert.deepEqual(
    open.map((r) => `${r.depth}:${r.node.path}`),
    ["0:include", "1:include/config.h", "0:src", "1:src/drive", "2:src/drive/motor.cpp", "1:src/main.cpp", "0:.gitignore", "0:platformio.ini", "0:README.md"],
  );
  const shut = visibleRowsOf(tree, new Set(["include"]));
  assert.deepEqual(shut.map((r) => r.node.path), ["include", "include/config.h", "src", ".gitignore", "platformio.ini", "README.md"]);
});

test("FIRMWARE-6: the Firmware tab reads as a code editor, view only; the editor and Downloads show the same project", () => {
  const view = read("src/components/ai-workspace/firmware-view.tsx");
  assert.ok(view.includes('role="tree"') && view.includes('role="treeitem"'), "the explorer is a tree");
  assert.ok(view.includes("fileTreeOf(") && view.includes("visibleRowsOf("), "folders and files from the tree helper");
  assert.ok(view.includes("projectFactsOf(") && view.includes("· Read only"), "the status line: what it is, how many files");
  assert.ok(view.includes("readOnly: true") && view.includes("domReadOnly: true"), "view only");
  assert.ok(view.includes("codeRelayoutDue(") && view.includes("ensureSeeded("), "an old one-file sketch becomes the project");
  assert.ok(view.includes("<Menu") && view.includes("[@container(max-width:639px)]:hidden"), "narrow: the files as a menu");
  assert.ok(view.includes("<EditManually piece=\"code\" />"), "Edit manually stays");
  assert.ok(!/#[0-9a-fA-F]{6}\b/.test(view.replace(/hexOf[\s\S]*?\n}\n/, "")), "no colour of its own");

  const editor = read("src/components/code/dev-editor.tsx");
  assert.ok(editor.includes("fileTreeOf(") && editor.includes("visibleRowsOf(fileTree, openFolders)"), "the editor shows folders too");
  assert.ok(editor.includes("{baseNameOf(name)}"), "a tab says the file's name");

  const downloads = read("src/components/ai-workspace/downloads.tsx");
  assert.ok(downloads.includes("firmwareProjectOf(product)") && downloads.includes("bundle"), "Downloads: the project as one .zip");
  assert.ok(downloads.includes("PlatformIO project · ${project.length} files"), "…and how many files");
});
