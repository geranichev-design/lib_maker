import { parse } from "../../packages/sdk/figma";
import {
  initial,
  keys,
  names,
  title,
  valid,
  base,
  type Library,
  type Name,
  type Base,
} from "../../packages/sdk/model";
import {
  design,
  kinds,
  valueOK,
  type Kind,
  type SyncPoint,
  type TextStyle,
} from "../../packages/sdk/design";

type Values = SyncPoint["remote"];
type Paint = {
  type: string;
  visible?: boolean;
  color?: { r: number; g: number; b: number };
};
type Text = {
  fontSize?: number;
  fontFamily?: string;
  fontWeight?: number;
  letterSpacing?: number;
  lineHeightPx?: number;
};
type Node = Omit<Parameters<typeof parse>[0]["document"], "children"> & {
  id?: string;
  styles?: Record<string, string>;
  style?: Text;
  strokes?: Paint[];
  strokeWeight?: number;
  children?: Node[];
};
type Variable = {
  id: string;
  name: string;
  resolvedType: string;
  variableCollectionId: string;
  valuesByMode: Record<string, unknown>;
};
type Meta = {
  variables?: Record<string, Variable>;
  variableCollections?: Record<
    string,
    { defaultModeId: string; modes: { modeId: string; name: string }[] }
  >;
};
export type Source = {
  fileKey?: string;
  version?: string;
  lastModified?: string;
  nodeId?: string;
  document?: Node;
  styles?: Record<string, { name: string; styleType: string }>;
  meta?: Meta;
  localStyles?: { id: string; name: string; style?: Text; fills?: Paint[] }[];
  warning?: string;
};
export type Item = {
  key: string;
  group: string;
  label: string;
  category: string;
  target: string;
  values: Values;
  scope?: string;
  kind?: Kind;
  text?: boolean;
  component?: Base;
  variant?: string;
  state?: string;
};
const clean = (s: string) =>
  s
    .replace(/[^\p{L}\d_-]+/gu, ".")
    .replace(/^\.+|\.+$/g, "")
    .slice(0, 64);
const rgb = (c: unknown) => {
  const { r, g, b } = (c ?? {}) as Record<string, number>;
  return [r, g, b].every((n) => Number.isFinite(n) && n >= 0 && n <= 1)
    ? "#" +
        [r, g, b]
          .map((n) =>
            Math.round(n * 255)
              .toString(16)
              .padStart(2, "0"),
          )
          .join("")
          .toUpperCase()
    : undefined;
};
function typography(t: Text, name: string): Values | undefined {
  const size = Math.round(t.fontSize ?? 0);
  if (size < 10 || size > 160) return;
  const family = t.fontFamily;
  return {
    name: name.trim().slice(0, 48),
    font: size,
    weight: Math.max(100, Math.min(900, Math.round(t.fontWeight || 400))),
    leading: Math.max(
      100,
      Math.min(220, Math.round(((t.lineHeightPx || size * 1.25) / size) * 100)),
    ),
    tracking: Math.max(
      -2,
      Math.min(8, Math.round((t.letterSpacing || 0) * 10) / 10),
    ),
    ...(family && /^[\p{L}0-9 -]{1,80}$/u.test(family) ? { family } : {}),
  };
}
export function readSource(file: Source, lib: Library) {
  const d = design(lib),
    items: Item[] = [],
    seen = new Set<string>(),
    warnings = new Set<string>();
  const source =
    JSON.stringify(file.fileKey || file.document?.name || "json") + "|";
  const version = String(file.version ?? file.lastModified ?? "JSON");
  const key = (type: string, id: string) => source + type + "|" + id;
  function add(item: Item) {
    if (seen.has(item.key)) return;
    seen.add(item.key);
    items.push(item);
  }
  function style(id: string, label: string, t?: Text, fills?: Paint[]) {
    const k = key("style", id);
    const text = t && typography(t, label);
    const color = rgb(
      fills?.find((f) => f.type === "SOLID" && f.visible !== false)?.color,
    );
    if (!text && !color) return;
    const matches = Object.entries(d.textStyles ?? {}).find(
      ([, s]) => s.name === label,
    )?.[0];
    add({
      key: k,
      group: k,
      label,
      category: text ? "Типографіка" : "Стиль",
      text: !!text,
      kind: text ? undefined : "color",
      target:
        d.figma?.[k]?.target ??
        (text ? (matches ?? crypto.randomUUID()) : clean(label)),
      values: text ?? { value: color! },
    });
  }
  for (const s of file.localStyles ?? []) style(s.id, s.name, s.style, s.fills);
  const mapped = new Map<string, string>();
  function walk(n: Node, path: string, set?: Node) {
    const label = n.name || "Component";
    for (const [field, id] of Object.entries(n.styles ?? {})) {
      const def = file.styles?.[id];
      if (def?.styleType === "TEXT") style(id, def.name, n.style);
      if (def?.styleType === "FILL")
        style(
          id,
          def.name,
          undefined,
          field === "stroke" ? n.strokes : n.fills,
        );
    }
    if (n.type === "COMPONENT") {
      const k = key("node", n.id ?? path);
      const group = set ? key("set", set.id ?? set.name ?? path) : k;
      const name =
        (set?.name || label.split(/\s*\/\s*/)[0]).trim().slice(0, 60) ||
        "Component";
      const template =
        names.find((t) => t.toLowerCase() === name.toLowerCase()) ?? "Button";
      const previous =
        d.figma?.[k]?.target ??
        set?.children
          ?.map((child) => child.id && d.figma?.[key("node", child.id)]?.target)
          .find(Boolean);
      const target =
        mapped.get(group) ??
        (previous && Object.hasOwn(lib, previous) ? previous : undefined) ??
        keys(lib).find(
          (id) => title(lib, id).toLowerCase() === name.toLowerCase(),
        ) ??
        template + "_" + crypto.randomUUID();
      mapped.set(group, target);
      const values: Values = {
        ...parse({ document: { ...n, children: [] } })[0]?.style,
      } as Values;
      const stroke = rgb(
        n.strokes?.find((f) => f.type === "SOLID" && f.visible !== false)
          ?.color,
      );
      if (stroke) values.stroke = stroke;
      if (
        stroke &&
        n.strokeWeight !== undefined &&
        n.strokeWeight >= 0 &&
        n.strokeWeight <= 10
      )
        values.border = Math.round(n.strokeWeight);
      const pairs = label.split(",").map((s) => s.trim().split("="));
      const state = set
        ? pairs.find(([key]) => /^(state|стан)$/i.test(key))?.[1]?.trim()
        : undefined;
      const variant = set
        ? pairs
            .filter(([key]) => !/^(state|стан)$/i.test(key))
            .map((a) => (a[1] ?? a[0]).trim())
            .join("-")
            .replace(/[^\p{L}\d_-]/gu, "-")
            .slice(0, 60)
        : undefined;
      const scope = set
        ? variant && state
          ? "x:" + variant + "/" + state
          : variant
            ? "v:" + variant
            : state
              ? "s:" + state
              : "base"
        : undefined;
      if (scope)
        for (const [prop, v] of Object.entries(values))
          if (!valueOK(d, kinds[prop], v)) {
            delete values[prop];
            warnings.add(
              "Деякі значення варіантів виходять за межі правил Prism.",
            );
          }
      add({
        key: k,
        group,
        label: set ? name + " / " + label : label,
        category: set ? "Варіант" : "Компонент",
        component: template,
        target,
        scope,
        variant,
        state,
        values,
      });
    }
    n.children?.forEach((child, i) =>
      walk(
        child as Node,
        path + "." + i,
        n.type === "COMPONENT_SET" ? n : undefined,
      ),
    );
  }
  if (file.document) walk(file.document, "0");
  for (const [id, def] of Object.entries(file.styles ?? {}))
    if (!seen.has(key("style", id)))
      warnings.add("Стиль без доступних параметрів · " + def.name);
  const vars = file.meta?.variables ?? {};
  const ids = new Map(
    Object.entries(vars).map(([id, v]) => [
      id,
      d.figma?.[key("var", id)]?.target ?? clean(v.name),
    ]),
  );
  for (const [id, v] of Object.entries(vars)) {
    const k = key("var", id),
      target = ids.get(id)!;
    const collection = file.meta?.variableCollections?.[v.variableCollectionId];
    const primary = collection?.defaultModeId ?? Object.keys(v.valuesByMode)[0];
    const kind: Kind | undefined =
      v.resolvedType === "COLOR"
        ? "color"
        : v.resolvedType === "FLOAT"
          ? /radius/i.test(target)
            ? "radius"
            : /font.*size/i.test(target)
              ? "font"
              : /duration/i.test(target)
                ? "duration"
                : /breakpoint/i.test(target)
                  ? "breakpoint"
                  : "spacing"
          : undefined;
    const values: Values = {};
    if (kind)
      for (const [mode, raw] of Object.entries(v.valuesByMode)) {
        const alias = raw as { type?: string; id?: string } | null;
        const ref = alias?.type === "VARIABLE_ALIAS" && ids.get(alias.id ?? "");
        const value = ref
          ? "$" + ref
          : kind === "color"
            ? rgb(raw)
            : typeof raw === "number"
              ? Math.round(raw)
              : undefined;
        const theme =
          collection?.modes.find((m) => m.modeId === mode)?.name ?? mode;
        if (value !== undefined && (ref || valueOK(d, kind, value)))
          values[mode === primary ? "value" : "theme:" + theme] = value;
        else
          warnings.add("Непідтримуване значення · " + v.name + " / " + theme);
      }
    if (kind && target && values.value !== undefined)
      add({
        key: k,
        group: k,
        label: v.name,
        category: "Змінна",
        kind,
        target,
        values,
      });
    else warnings.add("Змінну пропущено · " + v.name);
  }
  const missing = file.nodeId
    ? []
    : Object.entries(d.figma ?? {})
        .filter(
          ([id]) =>
            id.startsWith(source) &&
            !seen.has(id) &&
            (!id.startsWith(source + "var|") || file.meta?.variables),
        )
        .map(([, r]) => r.label);
  return { items, version, warnings: [...warnings], missing };
}
export function current(lib: Library, row: Item): Values {
  const d = design(lib),
    id = row.target as Name;
  if (row.text) return { ...d.textStyles?.[id] } as Values;
  if (row.kind) {
    const t = Object.hasOwn(d.tokens, id) ? d.tokens[id] : undefined;
    const result: Values = t ? { value: t.value } : {};
    for (const [theme, values] of Object.entries(d.themes))
      if (Object.hasOwn(values, id)) result["theme:" + theme] = values[id];
    return result;
  }
  if (row.scope) return d.rules[id]?.[row.scope] ?? {};
  const style = lib[id];
  if (!style) return {};
  return {
    ...style,
    ...(style.layout ? { gap: style.layout.gap } : {}),
  } as unknown as Values;
}
export function diff(lib: Library, row: Item) {
  const point = design(lib).figma?.[row.key];
  const before =
    point?.target === row.target && point.scope === row.scope
      ? point
      : undefined;
  const local = current(lib, row);
  const fields = Object.keys(row.values).map((field) => {
    const incoming = row.values[field],
      here = local[field];
    const remoteChanged = !before || before.remote[field] !== incoming;
    const localChanged =
      !!before &&
      (before.local[field] !== here || before.remote[field] !== here);
    const conflict = remoteChanged && localChanged && here !== incoming;
    return { field, incoming, here, conflict, remoteChanged, localChanged };
  });
  const status = fields.some((f) => f.conflict)
    ? "Конфлікт"
    : !before
      ? "Новий"
      : fields.some((f) => f.remoteChanged)
        ? "Оновлено"
        : fields.some((f) => f.localChanged)
          ? "Локальні зміни"
          : "Без змін";
  return { fields, status, before };
}
export function merge(
  lib: Library,
  items: Item[],
  version: string,
  choices: Record<string, string>,
) {
  const next = structuredClone(lib),
    d = (next.$design = structuredClone(design(lib)));
  const points = (d.figma ??= {});
  const used = new Set<string>();
  let focus: Name | undefined;
  for (const row of items) {
    const { fields } = diff(lib, row);
    const target = row.target as Name;
    const slot = JSON.stringify([
      row.kind ? "token" : row.text ? "text" : "component",
      target,
      row.scope,
    ]);
    if (used.has(slot))
      throw Error("Два джерела для однієї цілі · " + row.label);
    used.add(slot);
    const patch: Values = {};
    for (const f of fields) {
      const choice = choices[JSON.stringify([row.key, f.field])];
      if (f.conflict && !choice)
        throw Error("Вирішіть конфлікт · " + row.label);
      if (f.remoteChanged && choice !== "local") patch[f.field] = f.incoming;
    }
    if (row.text) {
      const styles = (d.textStyles ??= {});
      styles[target] = { ...styles[target], ...patch } as TextStyle;
    } else if (row.kind) {
      if (!target || Object.hasOwn(Object.prototype, target))
        throw Error("Перевірте назву токена · " + row.label);
      const old = d.tokens[target];
      if (old && old.kind !== row.kind)
        throw Error("Інший тип токена · " + target);
      if (patch.value !== undefined)
        d.tokens[target] = { ...old, kind: row.kind, value: patch.value };
      for (const [field, v] of Object.entries(patch))
        if (field.startsWith("theme:")) {
          const theme = field.slice(6);
          if (!theme || Object.hasOwn(Object.prototype, theme))
            throw Error("Перевірте назву теми");
          (d.themes[theme] ??= {})[target] = v;
        }
    } else {
      if (!Object.hasOwn(next, target)) {
        const label = row.label.split(" / ")[0].trim().slice(0, 60);
        next[target] = { ...initial[base(target)], label };
      }
      focus ??= target;
      if (row.scope) {
        const rules = (d.rules[target] ??= {});
        if (row.variant) rules["v:" + row.variant] ??= {};
        if (row.state) rules["s:" + row.state] ??= {};
        rules[row.scope] = { ...rules[row.scope], ...patch };
      } else {
        const style = next[target];
        if (style.layout && typeof patch.gap === "number") {
          style.layout.gap = patch.gap;
          delete patch.gap;
        }
        Object.assign(style, patch);
      }
    }
    const local = current(next, row);
    points[row.key] = {
      target,
      scope: row.scope,
      version,
      label: row.label,
      remote: row.values,
      local: Object.fromEntries(
        Object.keys(row.values)
          .filter((k) => local[k] !== undefined)
          .map((k) => [k, local[k]]),
      ),
    };
  }
  if (!valid(next))
    throw Error(
      "Перевірте унікальність назв та значення. Для посилань виберіть також вихідні змінні.",
    );
  return { next, focus };
}
