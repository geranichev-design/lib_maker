import { names, type Name, type Style } from "./model.ts";
type Node = {
  name?: string;
  type?: string;
  children?: Node[];
  cornerRadius?: number;
  paddingRight?: number;
  paddingBottom?: number;
  itemSpacing?: number;
  layoutMode?: string;
  paddingLeft?: number;
  paddingTop?: number;
  style?: { fontSize?: number };
  fills?: {
    type: string;
    visible?: boolean;
    color?: { r: number; g: number; b: number };
  }[];
};
export const fixture = {
  document: {
    children: [
      {
        type: "COMPONENT",
        name: "Button / Primary",
        cornerRadius: 16,
        paddingLeft: 22,
        paddingTop: 12,
        fills: [{ type: "SOLID", color: { r: 0.04, g: 0.5, b: 0.42 } }],
      },
    ],
  },
};
export function parse(file: { document: Node }) {
  const result: { label: string; name: Name; style: Partial<Style> }[] = [];
  function walk(node: Node, parent = "") {
    const label = node.name || "";
    if (node.type === "COMPONENT") {
      const style: Partial<Style> = {};
      for (const [k, v] of [
        ["radius", node.cornerRadius],
        ["px", node.paddingLeft],
        ["py", node.paddingTop],
      ] as const)
        if (typeof v === "number" && v >= 0 && v <= 48)
          style[k] = Math.round(v);
      const sides = [
        node.paddingTop,
        node.paddingRight,
        node.paddingBottom,
        node.paddingLeft,
      ];
      if (
        sides.every(
          (v) =>
            typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= 64,
        )
      ) {
        [style.top, style.right, style.bottom, style.left] = sides.map((v) =>
          Math.round(v!),
        );
      }
      if (
        node.layoutMode !== "NONE" &&
        typeof node.itemSpacing === "number" &&
        node.itemSpacing >= 0 &&
        node.itemSpacing <= 96
      )
        style.gap = Math.round(node.itemSpacing);
      const rgb = node.fills?.find(
        (f) => f.type === "SOLID" && f.visible !== false,
      )?.color;
      if (rgb)
        style.color =
          "#" +
          [rgb.r, rgb.g, rgb.b]
            .map((x) =>
              Math.round(x * 255)
                .toString(16)
                .padStart(2, "0"),
            )
            .join("")
            .toUpperCase();
      if (Object.keys(style).length)
        result.push({
          label: [parent, label].filter(Boolean).join(" / "),
          name:
            names.find((n) =>
              (parent || label).toLowerCase().startsWith(n.toLowerCase()),
            ) || "Button",
          style,
        });
    }
    node.children?.forEach((n) =>
      walk(n, node.type === "COMPONENT_SET" ? label : parent),
    );
  }
  walk(file.document);
  return result;
}
