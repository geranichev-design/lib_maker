import type { Library, Name, Style } from "./model.ts";
export const groups = {
  color: "Кольори",
  font: "Типографіка",
  family: "Гарнітури",
  spacing: "Відступи",
  radius: "Радіуси",
  border: "Рамки",
  shadow: "Тіні",
  opacity: "Прозорість",
  grid: "Сітка",
  breakpoint: "Точки переходу",
  duration: "Рух",
  z: "Шари",
  weight: "Насиченість",
  leading: "Висота рядка",
  tracking: "Міжлітерний інтервал",
};
export type Kind = keyof typeof groups;
export const levels = ["Primitive", "Semantic", "Component"] as const;
export type Level = (typeof levels)[number];
export type Token = { kind: Kind; value: string | number; level?: Level };
export function sourceId(v: Token["value"]) {
  return typeof v === "string" && v.startsWith("$") ? v.slice(1) : undefined;
}
// Legacy libraries have no explicit tiers. Keep their alias chains intact.
export function tokenLevel(d: Design, id: string): Level {
  const entry = d.tokens[id];
  if (entry.level) return entry.level;
  const ref = sourceId(entry.value);
  if (!ref) return "Primitive";
  const parent = d.tokens[ref];
  return parent &&
    (parent.level ? parent.level !== "Primitive" : !!sourceId(parent.value))
    ? "Component"
    : "Semantic";
}
export function canReference(level: Level, source: Level) {
  return levels.indexOf(source) + 1 === levels.indexOf(level);
}
export type Rules = Record<string, Record<string, string | number>>;
export type TextStyle = {
  name: string;
  family?: string;
  font: number;
  weight: number;
  leading: number;
  tracking: number;
};
export const textStyles = (lib: Library): Record<string, TextStyle> =>
  lib.$design?.textStyles ?? {};
export const styleRefs = (s: Style) =>
  [s.textStyle, ...(s.layout?.parts.map((p) => p.textStyle) ?? [])].filter(
    (key): key is string => key !== undefined,
  );
export type Placements = Partial<
  Record<Name, { x: number; y: number; group?: string; section?: string }>
>;
export type SyncPoint = {
  target: string;
  scope?: string;
  version: string;
  label: string;
  remote: Record<string, string | number>;
  local: Record<string, string | number>;
};
export type Design = {
  figma?: Record<string, SyncPoint>;
  canvas?: Placements;
  hidden?: Name[];
  removed?: Name[];
  textStyles?: Record<string, TextStyle>;
  tokens: Record<string, Token>;
  rules: Partial<Record<Name, Rules>>;
  themes: Record<string, Record<string, string | number>>;
  theme: string;
  density: string;
};
export const defaults: Design = {
  tokens: {
    "purple.500": { kind: "color", value: "#6546E8" },
    "brand.primary": { kind: "color", value: "$purple.500" },
    surface: { kind: "color", value: "#ffffff" },
    text: { kind: "color", value: "#262631" },
    body: { kind: "font", value: 14 },
    heading: { kind: "font", value: 24 },
    "body.family": { kind: "family", value: "Arial" },
    "space.md": { kind: "spacing", value: 16 },
    "space.sm": { kind: "spacing", value: 8 },
    "radius.md": { kind: "radius", value: 8 },
    line: { kind: "border", value: 1 },
    floating: { kind: "shadow", value: 12 },
    muted: { kind: "opacity", value: 48 },
    columns: { kind: "grid", value: 3 },
    mobile: { kind: "breakpoint", value: 640 },
    fast: { kind: "duration", value: 160 },
    overlay: { kind: "z", value: 10 },
  },
  rules: {},
  themes: {
    Light: {},
    Dark: { "brand.primary": "#9c89ff", surface: "#242332", text: "#ffffff" },
    "High Contrast": {
      "brand.primary": "#0000bb",
      surface: "#ffffff",
      text: "#000000",
    },
  },
  theme: "Light",
  density: "Default",
};
export const design = (lib: Library) => lib.$design ?? defaults;
export const kinds: Record<string, Kind> = {
  color: "color",
  background: "color",
  ink: "color",
  iconColor: "color",
  stroke: "color",
  family: "family",
  font: "font",
  radius: "radius",
  px: "spacing",
  py: "spacing",
  left: "spacing",
  right: "spacing",
  top: "spacing",
  bottom: "spacing",
  shadow: "shadow",
  opacity: "opacity",
  border: "border",
  duration: "duration",
  z: "z",
  tl: "radius",
  tr: "radius",
  bl: "radius",
  br: "radius",
  bt: "border",
  bb: "border",
  brdL: "border",
  brdR: "border",
  gradient: "color",
  secondaryShadow: "shadow",
  columns: "grid",
  gap: "spacing",
  weight: "weight",
  leading: "leading",
  tracking: "tracking",
};
export const bounds: Record<Kind, number[]> = {
  color: [],
  family: [],
  font: [10, 36],
  radius: [0, 48],
  spacing: [0, 48],
  shadow: [0, 30],
  border: [0, 10],
  opacity: [10, 100],
  duration: [0, 4000],
  z: [0, 9999],
  weight: [100, 900],
  leading: [100, 220],
  tracking: [-2, 8],
  grid: [1, 12],
  breakpoint: [280, 2000],
};
export function token(d: Design, key: string, theme = d.theme) {
  const seen = new Set<string>();
  while (Object.hasOwn(d.tokens, key) && !seen.has(key)) {
    seen.add(key);
    const v = d.themes[theme]?.[key] ?? d.tokens[key].value;
    if (typeof v !== "string" || !v.startsWith("$")) return v;
    key = v.slice(1);
  }
  throw Error("Цикл або відсутній токен · " + key);
}
export function valueOK(d: Design, k: Kind, v: unknown) {
  if (typeof v === "string" && v.startsWith("$"))
    return d.tokens[v.slice(1)]?.kind === k;
  if (k === "color") return typeof v === "string" && /^#[a-f0-9]{6}$/i.test(v);
  if (k === "family")
    return typeof v === "string" && /^[\p{L}\d -]{1,80}$/u.test(v);
  return (
    typeof v === "number" &&
    Number.isInteger(v) &&
    v >= bounds[k][0] &&
    v <= bounds[k][1]
  );
}
export function checkDesign(d: Design) {
  const names = new Set<string>();
  if (
    d.textStyles !== undefined &&
    (!d.textStyles ||
      typeof d.textStyles !== "object" ||
      Array.isArray(d.textStyles))
  )
    throw Error("Некоректні стилі тексту");
  for (const [key, t] of Object.entries(d.textStyles ?? {})) {
    if (
      !/^[a-f0-9-]{36}$/.test(key) ||
      typeof t.name !== "string" ||
      !t.name.trim() ||
      t.name.trim() !== t.name ||
      t.name.length > 60 ||
      names.has(t.name.toLowerCase()) ||
      (t.family !== undefined &&
        (typeof t.family !== "string" ||
          !/^[\p{L}0-9 -]{1,80}$/u.test(t.family))) ||
      !Number.isInteger(t.font) ||
      t.font < 10 ||
      t.font > 160 ||
      !Number.isInteger(t.leading) ||
      t.leading < 100 ||
      t.leading > 220 ||
      !Number.isInteger(t.weight) ||
      t.weight < 100 ||
      t.weight > 900 ||
      !Number.isInteger(t.tracking * 10) ||
      typeof t.tracking !== "number" ||
      t.tracking < -2 ||
      t.tracking > 8
    )
      throw Error("Перевірте назву та параметри стилю тексту");
    names.add(t.name.toLowerCase());
  }
  if (
    !Object.hasOwn(d.themes, d.theme) ||
    !["Compact", "Default", "Comfortable", "Touch"].includes(d.density)
  )
    throw Error("Перевірте тему та щільність");
  for (const [id, t] of Object.entries(d.tokens)) {
    if (id === "mobile" && t.kind !== "breakpoint")
      throw Error("mobile — точка переходу");
    if (
      !/^[\p{L}\d._-]{1,64}$/u.test(id) ||
      Object.hasOwn(Object.prototype, id) ||
      !Object.hasOwn(groups, t.kind) ||
      !valueOK(d, t.kind, t.value)
    )
      throw Error("Некоректне значення · " + id);
    if (t.level !== undefined && !levels.includes(t.level))
      throw Error("Невідомий рівень · " + id);
    for (const value of [
      t.value,
      ...Object.values(d.themes).map((row) => row[id]),
    ]) {
      const ref = sourceId(value);
      if (
        ref &&
        t.level &&
        d.tokens[ref] &&
        !canReference(t.level, tokenLevel(d, ref))
      )
        throw Error(
          id +
            " · " +
            (t.level === "Primitive"
              ? "Primitive має власне значення"
              : t.level +
                " потребує джерела " +
                levels[levels.indexOf(t.level) - 1]),
        );
    }
    for (const theme of Object.keys(d.themes)) token(d, id, theme);
  }
  for (const overrides of Object.values(d.themes))
    for (const [key, v] of Object.entries(overrides))
      if (!d.tokens[key] || !valueOK(d, d.tokens[key].kind, v))
        throw Error("Токен використовується темою · " + key);
  for (const rules of Object.values(d.rules))
    for (const [scope, row] of Object.entries(rules!)) {
      if (
        scope.startsWith("b:") &&
        d.tokens[scope.slice(2)]?.kind !== "breakpoint"
      )
        throw Error("Відсутня точка переходу · " + scope.slice(2));
      for (const [key, v] of Object.entries(row)) {
        if (!Object.hasOwn(kinds, key) || !valueOK(d, kinds[key], v))
          throw Error("Перевірте прив’язку · " + key);
      }
    }
  return true;
}
export function scopesFor(
  d: Design,
  state: string,
  variant: string,
  width: number,
) {
  const matches = Object.keys(d.tokens).filter(
    (key) => d.tokens[key].kind === "breakpoint",
  );
  if (!d.tokens.mobile) matches.push("mobile");
  const limit = (key: string) => (d.tokens[key] ? Number(token(d, key)) : 640);
  return [
    "base",
    ...matches
      .filter((key) => width <= limit(key))
      .sort((a, b) => limit(b) - limit(a))
      .map((key) => (key === "mobile" ? key : "b:" + key)),
    "v:" + variant,
    "s:" + state,
    "x:" + variant + "/" + state,
  ];
}
export function resolve(
  l: Library,
  id: Name,
  state = "Default",
  variant = "Primary",
  width = 1440,
) {
  const d = design(l),
    rules = d.rules[id] ?? {},
    s = { ...l[id] } as Style & {
      duration?: number;
      z?: number;
      tl?: number;
      tr?: number;
      bl?: number;
      br?: number;
      bt?: number;
      bb?: number;
      brdL?: number;
      brdR?: number;
      gradient?: string;
      secondaryShadow?: number;
      columns?: number;
    };
  const preset = s.textStyle && textStyles(l)[s.textStyle];
  if (preset) {
    const { family, font, weight, leading, tracking } = preset;
    Object.assign(s, { family, font, weight, leading, tracking });
  }
  if (s.layout) s.gap = s.layout.gap;
  for (const scope of scopesFor(d, state, variant, width)) {
    for (const [k, v] of Object.entries(rules[scope] ?? {}))
      Object.assign(s, {
        [k]:
          typeof v === "string" && v.startsWith("$") ? token(d, v.slice(1)) : v,
      });
  }
  const extra =
    ({ Compact: -3, Comfortable: 3, Touch: 7 } as Record<string, number>)[
      d.density
    ] ?? 0;
  s.py = Math.max(0, s.py + extra);
  return s;
}
export function impacted(a: Library, b: Library, id: Name) {
  if (!a[id] || !b[id] || JSON.stringify(a[id]) !== JSON.stringify(b[id]))
    return true;
  if (
    styleRefs(a[id]).some(
      (key) =>
        JSON.stringify(textStyles(a)[key]) !==
        JSON.stringify(textStyles(b)[key]),
    )
  )
    return true;
  const rules = design(a).rules[id] ?? {};
  if (JSON.stringify(rules) !== JSON.stringify(design(b).rules[id]))
    return true;
  for (const scope of Object.keys(rules)) {
    if (!scope.startsWith("b:") && scope !== "mobile") continue;
    const k = scope === "mobile" ? scope : scope.slice(2);
    if (
      design(a).tokens[k] &&
      design(b).tokens[k] &&
      token(design(a), k) !== token(design(b), k)
    )
      return true;
  }
  for (const data of Object.values(rules))
    for (const value of Object.values(data)) {
      if (
        typeof value === "string" &&
        value.startsWith("$") &&
        token(design(a), value.slice(1)) !== token(design(b), value.slice(1))
      )
        return true;
    }
  return (
    design(a).density !== design(b).density ||
    (JSON.stringify(a.$design?.tokens.mobile) !==
      JSON.stringify(b.$design?.tokens.mobile) &&
      Boolean(rules.mobile || a[id].layout?.collapse))
  );
}
