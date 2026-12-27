import { test } from "node:test";
import assert from "node:assert/strict";
import { initial, valid } from "../packages/sdk/model.ts";
import { defaults, resolve } from "../packages/sdk/design.ts";
test("Tokens and alias cycles, states, density, responsive variants", () => {
  const l = structuredClone(initial);
  l.$design = structuredClone(defaults);
  l.$design.rules.Button = {
    base: { color: "$brand.primary" },
    "s:Hover": { radius: 21 },
    "v:Bright": { font: 18 },
    mobile: { px: 4 },
  };
  assert.ok(valid(l));
  l.$design.tokens["purple.500"].value = "#112233";
  assert.equal(resolve(l, "Button").color, "#112233");
  assert.equal(resolve(l, "Button", "Hover").radius, 21);
  assert.equal(resolve(l, "Button", "Default", "Bright", 320).px, 4);
  assert.equal(resolve(l, "Button", "Default", "Bright").font, 18);
  l.$design.theme = "Dark";
  assert.equal(resolve(l, "Button").color, "#9c89ff");
  l.$design.tokens["purple.500"].value = "$brand.primary";
  assert.throws(() => valid(l));
});
import {
  completeBasics,
  compound,
  keys,
  addedBasics,
} from "../packages/sdk/model.ts";
test("Existing drafts gain all twenty basic types without changing released data", () => {
  const old = structuredClone(initial);
  for (const n of addedBasics) delete old[n];
  old.Input.radius = 19;
  old.Dropdown.label = "Avatar";
  const upgraded = completeBasics(old);
  assert.equal(keys(old).length, 10);
  assert.equal(upgraded.Input.radius, 19);
  assert.equal(upgraded.Dropdown.label, "Avatar");
  assert.equal(upgraded.Avatar.label, "Avatar 2");
  assert.ok(valid(upgraded));
  assert.deepEqual(completeBasics(upgraded), upgraded);
  assert.equal(keys(upgraded).filter((n) => !compound(n)).length, 20);
});

import {
  removeComponents,
  setHidden,
  visibleKeys,
  duplicate,
} from "../packages/sdk/model.ts";
test("Hidden components retain references. Explicit removals survive upgrades", () => {
  const l = setHidden(initial, "Input", true);
  assert.ok(valid(l) && !visibleKeys(l).includes("Input"));
  assert.throws(() => removeComponents(l, "Input"));
  const next = removeComponents(l, "Input", true);
  assert.ok(
    valid(next) && !next.Input && !next.Form && !next.Modal && next.Card,
  );
  const { copy, library } = duplicate(next, "Avatar");
  const clean = completeBasics(removeComponents(library, "Avatar"));
  assert.ok(!clean.Avatar && clean[copy] && valid(clean));
  let empty = clean;
  for (const id of keys(clean))
    if (empty[id]) empty = removeComponents(empty, id, true);
  assert.ok(valid(empty));
  assert.deepEqual(keys(completeBasics(empty)), []);
});

import { remainingHistory } from "../packages/sdk/model.ts";
test("Undo keeps unrelated edits without reviving a deleted component", () => {
  const { copy, library } = duplicate(initial, "Input");
  const changed = { ...library, Button: { ...library.Button, radius: 19 } };
  const after = removeComponents(changed, copy);
  const history = remainingHistory([initial, library], changed, after);
  assert.equal(history.length, 1);
  assert.ok(!history[0][copy] && valid(history[0]));
  assert.equal(history[0].Button.radius, initial.Button.radius);
});

test("Explicit token tiers resolve across themes and reject incorrect references", () => {
  const lib = structuredClone(initial),
    d = (lib.$design = structuredClone(defaults));
  d.tokens["purple.500"].level = "Primitive";
  d.tokens["brand.primary"].level = "Semantic";
  d.tokens["button.fill"] = {
    kind: "color",
    level: "Component",
    value: "$brand.primary",
  };
  d.rules.Button = { base: { background: "$button.fill" } };
  assert.ok(valid(lib));
  assert.equal(resolve(lib, "Button").background, "#6546E8");
  d.theme = "Dark";
  assert.equal(resolve(lib, "Button").background, "#9c89ff");
  d.themes.Dark["button.fill"] = "$purple.500";
  assert.throws(() => valid(lib), /Semantic/);
  delete d.themes.Dark["button.fill"];
  d.tokens["button.fill"].value = "$purple.500";
  assert.throws(() => valid(lib), /Semantic/);
});
