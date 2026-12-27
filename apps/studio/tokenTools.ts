import { sourceId, type Design, type Level } from "../../packages/sdk/design";
import {
  keys,
  childrenOf,
  type Library,
  type Name,
} from "../../packages/sdk/model";

export function colorScale(hex: string) {
  const rgb = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950].map(
    (step, i) => {
      const ratio = [
        0.95, 0.88, 0.72, 0.5, 0.25, 0, 0.14, 0.29, 0.44, 0.59, 0.76,
      ][i];
      const color =
        "#" +
        rgb
          .map((v) =>
            Math.round(v + ((i < 5 ? 255 : 0) - v) * ratio)
              .toString(16)
              .padStart(2, "0"),
          )
          .join("")
          .toUpperCase();
      return { step, color };
    },
  );
}
export function scaleDesign(d: Design, prefix: string, hex: string) {
  const tokens = { ...d.tokens };
  for (const { step, color } of colorScale(hex)) {
    const id = prefix + "." + step;
    if (Object.hasOwn(tokens, id)) throw Error("Назва вже зайнята · " + id);
    tokens[id] = { kind: "color", value: color, level: "Primitive" };
  }
  return { ...d, tokens };
}
export function bulkDesign(
  d: Design,
  ids: string[],
  level: Level | "",
  values: Record<string, string>,
) {
  const next = structuredClone(d);
  for (const id of ids) {
    const t = next.tokens[id];
    if (level) t.level = level;
    if (!Object.hasOwn(values, id)) continue;
    const v = values[id].trim();
    if (!v) throw Error("Заповніть значення · " + id);
    t.value =
      v.startsWith("$") || t.kind === "family" || t.kind === "color"
        ? v
        : Number(v);
  }
  return next;
}

export function dependencyIndex(lib: Library, d: Design, theme: string) {
  const downstream = new Map<string, string[]>(),
    bindings = new Map<string, { id: Name; scope: string; prop: string }[]>(),
    parents = new Map<Name, Name[]>();
  const add = <K, V>(m: Map<K, V[]>, k: K, v: V) => {
    if (!m.has(k)) m.set(k, []);
    m.get(k)!.push(v);
  };
  for (const [id, t] of Object.entries(d.tokens)) {
    const ref = sourceId(d.themes[theme]?.[id] ?? t.value);
    if (ref) add(downstream, ref, id);
  }
  for (const id of keys(lib)) {
    for (const child of new Set(childrenOf(lib, id))) add(parents, child, id);
    for (const [scope, row] of Object.entries(d.rules[id] ?? {})) {
      const bp =
        scope === "mobile"
          ? "mobile"
          : scope.startsWith("b:")
            ? scope.slice(2)
            : "";
      if (bp) add(bindings, bp, { id, scope, prop: "breakpoint" });
      for (const [prop, v] of Object.entries(row)) {
        const ref = sourceId(v);
        if (ref) add(bindings, ref, { id, scope, prop });
      }
    }
    if (lib[id].layout?.collapse)
      add(bindings, "mobile", { id, scope: "mobile", prop: "collapse" });
  }
  return { downstream, bindings, parents };
}
