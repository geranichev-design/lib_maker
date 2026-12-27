figma.showUI(__html__, { width: 370, height: 340 });
function snapshot(n) {
  const data = {
    id: n.id,
    name: n.name,
    strokeWeight:
      typeof n.strokeWeight === "number" ? n.strokeWeight : undefined,
    strokes: Array.isArray(n.strokes)
      ? n.strokes.filter((f) => f.type === "SOLID")
      : [],
    type: n.type,
    cornerRadius: n.cornerRadius,
    paddingLeft: n.paddingLeft,
    paddingTop: n.paddingTop,
    paddingRight: n.paddingRight,
    paddingBottom: n.paddingBottom,
    itemSpacing: n.itemSpacing,
    layoutMode: n.layoutMode,
    fills: Array.isArray(n.fills)
      ? n.fills.filter((f) => f.type === "SOLID")
      : [],
  };
  if ("children" in n && n.type !== "INSTANCE")
    data.children = n.children.map(snapshot);
  return data;
}
figma.ui.onmessage = async (msg) => {
  try {
    const selection = figma.currentPage.selection;
    if (!selection.length) throw Error("Спочатку виберіть компоненти у Figma.");
    if (msg.action === "export") {
      const data = {
        document: { name: figma.root?.name, children: selection.map(snapshot) },
        localStyles: [],
      };
      if (msg.resources) {
        const [variables, collections, paints, texts] = await Promise.all([
          figma.variables.getLocalVariablesAsync(),
          figma.variables.getLocalVariableCollectionsAsync(),
          figma.getLocalPaintStylesAsync(),
          figma.getLocalTextStylesAsync(),
        ]);
        data.meta = {
          variables: Object.fromEntries(
            variables.map((v) => [
              v.id,
              {
                id: v.id,
                name: v.name,
                variableCollectionId: v.variableCollectionId,
                resolvedType: v.resolvedType,
                valuesByMode: v.valuesByMode,
              },
            ]),
          ),
          variableCollections: Object.fromEntries(
            collections.map((c) => [
              c.id,
              { defaultModeId: c.defaultModeId, modes: c.modes },
            ]),
          ),
        };
        data.localStyles = paints.map((p) => ({
          id: p.id,
          name: p.name,
          fills: p.paints.filter((f) => f.type === "SOLID"),
        }));
        for (const t of texts)
          data.localStyles.push({
            id: t.id,
            name: t.name,
            style: {
              fontFamily: t.fontName.family,
              fontSize: t.fontSize,
              fontWeight: t.fontWeight,
              lineHeightPx:
                t.lineHeight.unit === "PERCENT"
                  ? (t.lineHeight.value * t.fontSize) / 100
                  : t.lineHeight.value,
              letterSpacing:
                t.letterSpacing.unit === "PERCENT"
                  ? (t.letterSpacing.value * t.fontSize) / 100
                  : t.letterSpacing.value,
            },
          });
      }
      figma.ui.postMessage(data);
      return;
    }
    const n = selection[0],
      s = msg.style;
    if (
      msg.action !== "apply" ||
      selection.length !== 1 ||
      n.type !== "COMPONENT"
    )
      throw Error("Оберіть один головний компонент.");
    if (
      !s ||
      !/^#[\da-f]{6}$/i.test(s.color) ||
      (s.gap !== undefined &&
        (!Number.isInteger(s.gap) || s.gap < 0 || s.gap > 96)) ||
      ![
        s.radius,
        s.px,
        s.py,
        s.left ?? s.px,
        s.right ?? s.px,
        s.top ?? s.py,
        s.bottom ?? s.py,
      ].every((v) => Number.isInteger(v) && v >= 0 && v <= 64)
    )
      throw Error("Некоректний формат стилю");
    n.cornerRadius = s.radius;
    if (n.layoutMode !== "NONE") {
      n.paddingLeft = s.left ?? s.px;
      n.paddingRight = s.right ?? s.px;
      n.paddingTop = s.top ?? s.py;
      n.paddingBottom = s.bottom ?? s.py;
      if (s.gap !== undefined) n.itemSpacing = s.gap;
    }
    n.fills = [
      {
        type: "SOLID",
        color: {
          r: parseInt(s.color.slice(1, 3), 16) / 255,
          g: parseInt(s.color.slice(3, 5), 16) / 255,
          b: parseInt(s.color.slice(5, 7), 16) / 255,
        },
      },
    ];
    figma.commitUndo();
    figma.notify("Стиль Prism застосовано");
  } catch (e) {
    figma.notify(e.message, { error: true });
  }
};
