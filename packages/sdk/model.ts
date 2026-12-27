import { design, checkDesign, type Design } from "./design.ts";
export const addedBasics = [
  "IconButton",
  "RadioButton",
  "Badge",
  "Avatar",
  "Label",
  "Divider",
  "Spinner",
  "Tooltip",
  "Icon",
  "Textarea",
  "Slider",
  "Progress",
  "Link",
  "Typography",
] as const;
export const names = [
  "Button",
  "Input",
  "Select",
  "Checkbox",
  "Switch",
  "Dropdown",
  ...addedBasics,
  "Card",
  "Form",
  "Modal",
  "Table",
] as const;
export type Base = (typeof names)[number];
export type Name = Base | `${Base}_${string}`;
export const base = (id: Name) => id.split("_")[0] as Base;
export const defaultGaps: Partial<Record<Base, number>> = {
  Button: 7,
  Select: 7,
  Dropdown: 7,
  Checkbox: 7,
  Switch: 7,
  RadioButton: 7,
  Label: 7,
  Divider: 7,
  Card: 14,
  Form: 14,
  Table: 14,
  Modal: 12,
  Tooltip: 6,
};
export const iconKinds = [
  "Button",
  "IconButton",
  "Icon",
  "Avatar",
  "Dropdown",
  "Select",
];
export const limits = {
  iconSize: [8, 96, 16],
  duration: [0, 4000, 0],
  width: [1, 4096, 160],
  height: [1, 4096, 40],
  minWidth: [0, 4096, 0],
  maxWidth: [1, 4096, 480],
  minHeight: [0, 4096, 0],
  maxHeight: [1, 4096, 240],
  gap: [0, 96, 7],
  radius: [0, 48, 8],
  px: [0, 48, 16],
  py: [0, 48, 10],
  font: [10, 36, 14],
  weight: [100, 900, 500],
  tracking: [-2, 8, 0],
  leading: [100, 220, 125],
  border: [0, 10, 1],
  shadow: [0, 30, 0],
  opacity: [10, 100, 100],
  top: [0, 64, 10],
  bottom: [0, 64, 10],
  left: [0, 64, 16],
  right: [0, 64, 16],
} as const;
export type Numeric = keyof typeof limits;
export const builtins = [
  "Arial",
  "Georgia",
  "Helvetica Neue",
  "Times New Roman",
  "Verdana",
  "Trebuchet MS",
  "Tahoma",
  "Courier New",
  "monospace",
  "serif",
  "sans-serif",
];
export type FontAsset = { id: number; name: string };
export type Part = {
  textStyle?: string;
  size?: "XS" | "S" | "M" | "L" | "XL";
  iconPosition?: "none" | "left" | "right" | "only";
  prop?: string;
  condition?: string;
  event?: string;
  trigger?: string;
  action?: string;
  target?: string;
  width?: number;
  height?: number;
  min?: number;
  max?: number;
  absolute?: boolean;
  x?: number;
  y?: number;
  hidden?: boolean;
  key: string;
  ref: Name | "Text";
  text: string;
  variant: string;
  state: string;
  fill: boolean;
};
export type Layout = {
  columns?: number;
  clip?: boolean;
  collapse?: boolean;
  direction: "row" | "column";
  justify?:
    | "start"
    | "center"
    | "end"
    | "space-between"
    | "space-around"
    | "space-evenly";
  align: "start" | "center" | "end" | "stretch";
  gap: number;
  parts: Part[];
};
export const makePart = (ref: Part["ref"]): Part => ({
  key: crypto.randomUUID(),
  ref,
  text: ref === "Text" ? "Заголовок" : "",
  variant: "Primary",
  state: "Default",
  fill: false,
});
export const emptyLayout = (): Layout => ({
  direction: "column",
  align: "stretch",
  gap: 12,
  parts: [],
});
export const compound = (id: Name) =>
  ["Card", "Form", "Modal", "Table"].includes(base(id));
export type Style = {
  textStyle?: string;
  iconId?: number;
  iconColor?: string;
  iconPosition?: Part["iconPosition"];
  widthMode?: "hug" | "fill";
  heightMode?: "hug" | "fill";
  layout?: Layout;
  family?: string;
  color: string;
  radius: number;
  px: number;
  py: number;
  font: number;
  label?: string;
  background?: string;
  ink?: string;
  stroke?: string;
} & Partial<Record<Numeric, number>>;
export type Library = Record<Name, Style> & { $design?: Design };
export const initial = Object.fromEntries(
  names.map((n) => [
    n,
    {
      color: "#6546E8",
      radius: n === "Avatar" ? 48 : 8,
      px: 16,
      py: 10,
      font: 14,
      ...(["IconButton", "Icon", "Spinner"].includes(n)
        ? { px: 10, font: 18 }
        : {}),
      ...([
        "Label",
        "Link",
        "Divider",
        "Typography",
        "Progress",
        "Slider",
      ].includes(n)
        ? { px: 0, py: 0 }
        : {}),
      ...(n === "Badge" ? { radius: 20, px: 10, py: 4, font: 12 } : {}),
      ...(n === "Avatar" ? { px: 0, py: 0, font: 16 } : {}),
    },
  ]),
) as unknown as Library;
export const keys = (l: Library) =>
  Object.keys(l).filter((k) => k !== "$design") as Name[];
export const title = (l: Library, id: Name) => l[id]?.label || id;
export function visibleKeys(l: Library) {
  const hidden = new Set(l.$design?.hidden);
  return keys(l).filter((n) => !hidden.has(n));
}
export function setHidden(l: Library, id: Name, hide: boolean): Library {
  const d = design(l),
    hidden = new Set(d.hidden);
  if (hide) hidden.add(id);
  else hidden.delete(id);
  return { ...l, $design: { ...d, hidden: [...hidden] } };
}
// Explicitly deleted built-ins must stay absent during legacy library upgrades.
export function removeComponents(
  l: Library,
  id: Name,
  includeParents = false,
): Library {
  const targets = affected([id], l);
  if (targets.length > 1 && !includeParents)
    throw Error("Компонент має залежності");
  return withoutComponents(l, targets);
}
function withoutComponents(l: Library, targets: Name[]): Library {
  const d = design(l),
    removed = new Set(d.removed),
    rules = { ...d.rules };
  const next = { ...l };
  for (const n of targets) {
    delete next[n];
    delete rules[n];
    if (base(n) === n) removed.add(n);
  }
  next.$design = {
    ...d,
    rules,
    ...(d.canvas
      ? {
          canvas: Object.fromEntries(
            Object.entries(d.canvas).filter(
              ([n]) => !targets.includes(n as Name),
            ),
          ),
        }
      : {}),
    removed: [...removed],
    hidden: (d.hidden ?? []).filter((n) => !targets.includes(n)),
  };
  return next;
}
// Project the undo stack onto the remaining components. Older layouts may
// reference a deleted component even if the current layout no longer does.
export function remainingHistory(
  history: Library[],
  before: Library,
  after: Library,
) {
  const targets = keys(before).filter((n) => !after[n]);
  const result: Library[] = [];
  let previous = JSON.stringify(after);
  for (let i = history.length - 1; i >= 0; i--) {
    const snapshot = withoutComponents(history[i], targets);
    if (!graphOK(snapshot)) continue;
    const value = JSON.stringify(snapshot);
    if (value !== previous) {
      result.push(snapshot);
      previous = value;
    }
  }
  return result.reverse();
}
export function available(l: Library, label: string, except?: Name) {
  return (
    !!label.trim() &&
    label.length <= 60 &&
    !keys(l).some(
      (n) =>
        n !== except &&
        title(l, n).toLowerCase() === label.trim().toLowerCase(),
    )
  );
}
export function completeBasics(l: Library): Library {
  const next = { ...l };
  for (const n of addedBasics) {
    if (next[n] || l.$design?.removed?.includes(n)) continue;
    let label: string = n,
      i = 2;
    while (!available(next, label)) label = n + " " + i++;
    next[n] = { ...initial[n], ...(label !== n ? { label } : {}) };
  }
  return next;
}
export function duplicate(l: Library, id: Name) {
  const copy: Name = `${base(id)}_${crypto.randomUUID()}`;
  const root = title(l, id).slice(0, 45).trim();
  let label = root + " · копія",
    i = 2;
  while (!available(l, label)) label = root + " · копія " + i++;
  const library: Library = { ...l, [copy]: { ...l[id], label } };
  if (l.$design?.rules[id])
    library.$design = {
      ...l.$design,
      rules: {
        ...l.$design.rules,
        [copy]: structuredClone(l.$design.rules[id]),
      },
    };
  return { copy, library };
}
export const deps: Partial<Record<Base, Base[]>> = {
  Card: ["Button", "Switch"],
  Form: ["Input", "Select", "Checkbox", "Button"],
  Modal: ["Form"],
  Table: ["Dropdown", "Button"],
};
export function childrenOf(l: Library, n: Name): Name[] {
  return (
    l[n]?.layout?.parts.flatMap((p) => (p.ref === "Text" ? [] : [p.ref])) ??
    deps[base(n)] ??
    []
  );
}
export function affected(changed: Name[], l = initial) {
  const found = new Set(changed);
  for (const n of found)
    for (const p of keys(l)) if (childrenOf(l, p).includes(n)) found.add(p);
  return [...found];
}
function layoutOK(layout: Layout) {
  return (
    layout &&
    ["row", "column"].includes(layout.direction) &&
    (layout.justify === undefined ||
      [
        "start",
        "center",
        "end",
        "space-between",
        "space-around",
        "space-evenly",
      ].includes(layout.justify)) &&
    ["start", "center", "end", "stretch"].includes(layout.align) &&
    Number.isInteger(layout.gap) &&
    layout.gap >= 0 &&
    layout.gap <= 96 &&
    Array.isArray(layout.parts) &&
    layout.parts.every(
      (p) =>
        p &&
        typeof p.key === "string" &&
        typeof p.ref === "string" &&
        typeof p.text === "string" &&
        p.text.length <= 300 &&
        typeof p.fill === "boolean" &&
        [p.prop, p.condition, p.event].every(
          (v) =>
            v === undefined ||
            (typeof v === "string" && /^[a-zA-Z0-9_]{0,50}$/.test(v)),
        ) &&
        [p.width, p.height, p.min, p.max, p.x, p.y].every(
          (v) =>
            v === undefined || (Number.isInteger(v) && v >= 0 && v <= 3000),
        ) &&
        [p.state, p.variant].every(
          (v) => typeof v === "string" && /^[\p{L}0-9_ -]{1,30}$/u.test(v),
        ),
    ) &&
    new Set(layout.parts.map((p) => p.key)).size === layout.parts.length
  );
}
export function graphOK(l: Library) {
  const sizes = new Map<Name, number>(),
    stack = new Set<Name>();
  function count(id: Name): number {
    if (!Object.hasOwn(l, id) || stack.has(id) || stack.size > 32)
      return Infinity;
    if (sizes.has(id)) return sizes.get(id)!;
    stack.add(id);
    let size = 1 + (l[id].layout?.parts.length ?? 0);
    for (const ref of childrenOf(l, id)) size += count(ref);
    stack.delete(id);
    sizes.set(id, size);
    return size;
  }
  return keys(l).every((n) => count(n) <= 2000);
}
export function valid(x: Library) {
  if (!x) return false;
  const { hidden = [], removed = [], canvas } = design(x);
  if (
    canvas !== undefined &&
    (!canvas ||
      typeof canvas !== "object" ||
      Array.isArray(canvas) ||
      Object.entries(canvas).some(
        ([id, p]) =>
          !Object.hasOwn(x, id) ||
          id === "$design" ||
          !p ||
          ![p.x, p.y].every(
            (n) => Number.isFinite(n) && Math.abs(n) <= 2000000,
          ) ||
          [p.group, p.section].some(
            (v) => v !== undefined && (typeof v !== "string" || v.length > 48),
          ),
      ))
  )
    return false;
  if (
    !Array.isArray(hidden) ||
    !Array.isArray(removed) ||
    hidden.some(
      (n) => typeof n !== "string" || n.startsWith("$") || !Object.hasOwn(x, n),
    ) ||
    removed.some(
      (n) =>
        typeof n !== "string" ||
        base(n) !== n ||
        !names.includes(base(n)) ||
        Object.hasOwn(x, n),
    ) ||
    !names.slice(0, 6).every((n) => Object.hasOwn(x, n) || removed.includes(n))
  )
    return false;
  const seen = new Set<string>();
  return (
    (!x.$design || checkDesign(x.$design)) &&
    keys(x).every((n) => {
      const s = x[n];
      if (
        !s ||
        !names.includes(base(n)) ||
        (base(n) !== n && !/^[a-zA-Z]+_[a-f0-9-]{36}$/.test(n))
      )
        return false;
      if (
        (n !== base(n) || s.label !== undefined) &&
        (typeof s.label !== "string" ||
          !s.label.trim() ||
          s.label.trim() !== s.label ||
          s.label.length > 60)
      )
        return false;
      const label = title(x, n).toLowerCase();
      if (seen.has(label)) return false;
      seen.add(label);
      return (
        ["color", "px", "py", "font", "radius"].every((k) =>
          Object.hasOwn(s, k),
        ) &&
        Object.entries(s).every(([k, v]) => {
          const known = (id: unknown) =>
            typeof id === "string" &&
            Object.hasOwn(x.$design?.textStyles ?? {}, id);
          if (k === "textStyle") return known(v);
          if (k === "layout")
            return (
              compound(n) &&
              layoutOK(s.layout!) &&
              s.layout!.parts.every(
                (p) =>
                  p.textStyle === undefined ||
                  (p.ref === "Text" && known(p.textStyle)),
              )
            );
          if (k === "widthMode" || k === "heightMode")
            return v === "hug" || v === "fill";
          if (k === "iconPosition")
            return (
              base(n) === "Button" &&
              ["left", "right", "none", "only"].includes(String(v)) &&
              typeof v === "string"
            );
          if (k === "iconId")
            return (
              iconKinds.includes(base(n)) &&
              typeof v === "number" &&
              Number.isSafeInteger(v) &&
              v > 0
            );
          if (k === "family")
            return (
              typeof v === "string" &&
              (builtins.includes(v) || /^prism-[1-9]\d*$/.test(v))
            );
          if (k === "label") return true;
          if (["background", "ink", "stroke", "color", "iconColor"].includes(k))
            return typeof v === "string" && /^#[a-f0-9]{6}$/i.test(v);
          if (!Object.hasOwn(limits, k) || typeof v !== "number") return false;
          const [min, max] = limits[k as Numeric];
          return (
            v >= min &&
            v <= max &&
            Number.isInteger(v * (k === "tracking" ? 10 : 1))
          );
        })
      );
    }) &&
    graphOK(x)
  );
}
export type Release = {
  author?: string;
  version: string;
  lib: Library;
  date: string;
  note: string;
};
export type State = {
  fonts: FontAsset[];
  rev: number;
  draft: Library;
  active: Record<string, string>;
  releases: Release[];
};
