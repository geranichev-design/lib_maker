import { test } from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  initial,
  makePart,
  emptyLayout,
  UI,
  defaults,
} from "../dist/sdk/index.js";
import { readFileSync } from "node:fs";
import vm from "node:vm";
test("Compiled React SDK renders named slot, conditional content and themes", () => {
  const lib = structuredClone(initial);
  lib.$design = structuredClone(defaults);
  lib.$design.rules.Button = { base: { ink: "$brand.primary" } };
  lib.Card.layout = {
    ...emptyLayout(),
    parts: [
      { ...makePart("Text"), prop: "headline" },
      { ...makePart("Button"), condition: "canSave", text: "Save" },
    ],
  };
  const render = (canSave) =>
    renderToStaticMarkup(
      createElement(UI, {
        lib,
        name: "Card",
        values: { headline: "Profile", canSave },
      }),
    );
  assert.match(render(false), /Profile/);
  assert.doesNotMatch(render(false), /Save/);
  assert.match(render(true), /Save/);
  assert.match(render(true), /color:#6546E8/);
});
test("Figma plugin exchanges supported properties with a fixture", async () => {
  const node = {
    name: "Button",
    type: "COMPONENT",
    layoutMode: "HORIZONTAL",
    cornerRadius: 8,
    paddingLeft: 12,
    paddingTop: 4,
    fills: [],
  };
  let json;
  const figma = {
    currentPage: { selection: [node] },
    ui: { postMessage: (m) => (json = m) },
    showUI() {},
    commitUndo() {},
    notify() {},
  };
  vm.runInNewContext(readFileSync("figma/code.js", "utf8"), {
    figma,
    __html__: "",
  });
  await figma.ui.onmessage({ action: "export" });
  assert.equal(json.document.children[0].cornerRadius, 8);
  figma.variables = {
    getLocalVariablesAsync: async () => [
      {
        id: "v",
        name: "accent",
        resolvedType: "COLOR",
        valuesByMode: { light: { r: 1, g: 0, b: 0 } },
      },
    ],
    getLocalVariableCollectionsAsync: async () => [],
  };
  figma.getLocalPaintStylesAsync = async () => [
    {
      id: "p",
      name: "Red",
      paints: [{ type: "SOLID", color: { r: 1, g: 0, b: 0 } }],
    },
  ];
  figma.getLocalTextStylesAsync = async () => [
    {
      id: "t",
      name: "Title",
      fontName: { family: "Arial" },
      fontSize: 20,
      lineHeight: { unit: "PERCENT", value: 120 },
      letterSpacing: { unit: "PIXELS", value: 1 },
    },
  ];
  await figma.ui.onmessage({ action: "export", resources: true });
  assert.equal(json.meta.variables.v.name, "accent");
  assert.equal(json.localStyles[0].fills[0].color.r, 1);
  assert.equal(json.localStyles[1].style.lineHeightPx, 24);
  await figma.ui.onmessage({
    action: "apply",
    style: { color: "#445566", px: 21, py: 15, radius: 6 },
  });
  assert.equal(node.cornerRadius, 6);
  assert.equal(node.paddingRight, 21);
  await figma.ui.onmessage({
    action: "apply",
    style: {
      color: "#445566",
      px: 21,
      py: 15,
      radius: 6,
      left: 10,
      right: 11,
      top: 12,
      bottom: 13,
      gap: 9,
    },
  });
  assert.deepEqual(
    [
      node.paddingLeft,
      node.paddingRight,
      node.paddingTop,
      node.paddingBottom,
      node.itemSpacing,
    ],
    [10, 11, 12, 13, 9],
  );
  assert.equal(node.fills[0].color.r, 68 / 255);
});
test("Named text styles propagate to instances and composed text", async () => {
  const { valid, impacted, resolve } = await import("../dist/sdk/index.js");
  const lib = structuredClone(initial),
    key = crypto.randomUUID();
  lib.$design = {
    ...defaults,
    textStyles: {
      [key]: {
        name: "Title",
        family: "Georgia",
        weight: 700,
        font: 46,
        leading: 125,
        tracking: 1,
      },
    },
  };
  lib.Button.textStyle = key;
  lib.Card.layout = {
    ...emptyLayout(),
    parts: [{ ...makePart("Text"), text: "Example", textStyle: key }],
  };
  assert.ok(valid(lib));
  assert.equal(resolve(lib, "Button").font, 46);
  const next = structuredClone(lib);
  next.$design.textStyles[key].font = 55;
  assert.ok(impacted(lib, next, "Card"));
  assert.ok(impacted(lib, next, "Button"));
  assert.match(
    renderToStaticMarkup(createElement(UI, { lib: next, name: "Card" })),
    /font-size:55px/,
  );
  delete next.$design.textStyles[key];
  delete next.Button.textStyle;
  assert.equal(valid(next), false);
});
test("Breakpoint tokens cascade by viewport and preserve state precedence", async () => {
  const { resolve, impacted, valid } = await import("../dist/sdk/index.js");
  const lib = structuredClone(initial);
  const d = (lib.$design = structuredClone(defaults));
  d.tokens.tablet = { kind: "breakpoint", value: 980 };
  d.rules.Button = {
    "b:tablet": { radius: 13 },
    mobile: { radius: 6 },
    "s:Focus": { radius: 4 },
  };
  assert.ok(valid(lib));
  const radius = (width, state = "Default") =>
    resolve(lib, "Button", state, "Primary", width).radius;
  assert.equal(radius(1024), 8);
  assert.equal(radius(980), 13);
  assert.equal(radius(390), 6);
  assert.equal(radius(390, "Focus"), 4);
  const old = structuredClone(lib);
  d.tokens.tablet.value = 1024;
  assert.ok(impacted(lib, old, "Button"));
});
