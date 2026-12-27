import { useLayoutEffect, useRef, useState } from "react";
import { Download, Copy, ArrowUpRight, ScanLine, Layers } from "lucide-react";
import { UI } from "../../packages/sdk";
import {
  affected,
  base,
  defaultGaps,
  childrenOf,
  title,
  type Name,
  type Library,
} from "../../packages/sdk/model";
import { design } from "../../packages/sdk/design";
import { groups, sections, type Group, type Request } from "./Inspector";
import { exportText } from "./Developer";
import type { Tools } from "./System";
import "./anatomy.css";

const properties = [
  "box-sizing",
  "display",
  "padding",
  "gap",
  "border-top",
  "border-right",
  "border-bottom",
  "border-left",
  "flex-direction",
  "align-items",
  "justify-content",
  "text-decoration",
  "text-align",
  "white-space",
  "border-radius",
  "background-color",
  "background-image",
  "color",
  "font-family",
  "font-size",
  "font-weight",
  "line-height",
  "letter-spacing",
  "box-shadow",
  "opacity",
  "outline",
  "filter",
  "accent-color",
];
const round = (n: number) => Math.round(n * 10) / 10;
export function measure(root: HTMLElement, scale: number) {
  const origin = root.getBoundingClientRect();
  return Array.from(
    root.querySelectorAll<HTMLElement>(
      "[data-prism], [data-part] > span:not([data-prism])",
    ),
  )
    .filter(
      (el) =>
        el.getClientRects().length &&
        (el.dataset.prism || !el.querySelector("[data-prism]")),
    )
    .map((el) => {
      const rect = el.getBoundingClientRect(),
        style = getComputedStyle(el);
      const id = el.dataset.prism as Name | undefined;
      const gap =
        id &&
        (defaultGaps[base(id)] !== undefined ||
          el.classList.contains("assembly"))
          ? (base(id) === "Tooltip" && el.parentElement
              ? getComputedStyle(el.parentElement)
              : style
            ).gap
          : undefined;
      const arrow = el.matches("select.Select")
        ? el.parentElement?.querySelector(".selectArrow")
        : null;
      const glyph = (
        arrow ?? el.querySelector(":scope > svg, :scope > img")
      )?.getBoundingClientRect();
      const gapSize = parseFloat(gap ?? "");
      const gapMark =
        glyph &&
        (arrow || el.tagName === "BUTTON") &&
        el.textContent?.trim() &&
        Number.isFinite(gapSize)
          ? {
              x:
                round((glyph.left - rect.left) / scale) >
                (rect.width - glyph.width) / scale / 2
                  ? round((glyph.left - rect.left) / scale - gapSize)
                  : round((glyph.right - rect.left) / scale),
              top: round((glyph.top - rect.top) / scale),
              height: round(glyph.height / scale),
              width: gapSize,
            }
          : undefined;
      const part = el.closest<HTMLElement>("[data-part]");
      const owner = part?.parentElement?.dataset.prism as Name | undefined;
      const direct =
        part &&
        el.parentElement?.closest("[data-prism]") === part.parentElement;
      let depth = 0;
      for (
        let parent = el.parentElement;
        parent && parent !== root;
        parent = parent.parentElement
      )
        if (parent.dataset.prism) depth++;
      return {
        depth,
        id,
        gap,
        gapMark,
        part: direct ? part.dataset.part : undefined,
        owner: direct ? owner : undefined,
        state: el.dataset.state,
        variant: el.dataset.variant,
        x: round((rect.x - origin.x) / scale),
        y: round((rect.y - origin.y) / scale),
        width: round(rect.width / scale),
        height: round(rect.height / scale),
        padding: ["top", "right", "bottom", "left"].map((side) => {
          if (side === "right" && arrow && glyph)
            return round(
              (rect.right - glyph.right) / scale -
                parseFloat(style.borderRightWidth),
            );
          return parseFloat(style.getPropertyValue("padding-" + side)) || 0;
        }),
        css: Object.fromEntries(
          properties
            .map((k) => [k, style.getPropertyValue(k)])
            .filter(([, v]) => v && v !== "normal" && v !== "none"),
        ),
      };
    });
}
type Layer = ReturnType<typeof measure>[number];
const describe = (lib: Library, l: Layer) =>
  l.id ? title(lib, l.id) : "Текст";
const dims = (l: Layer) => l.width + " × " + l.height + " px";

function Planes({
  layer,
  mode,
  activate,
}: {
  layer: Layer;
  mode: string;
  activate: (key: Group, anchor: HTMLElement) => void;
}) {
  const { css, padding } = layer;
  const radius = css["border-radius"];
  const visual: [Group, string][] = [
    ["Текст", css["font-size"] + " / " + (css["line-height"] || "auto")],
    ["Відступи", padding.join(" · ") + " px"],
    ["Контур", "R " + (radius || "0px")],
    ["Кольори", css["background-color"]],
  ];
  return (
    <div className="planes">
      {visual
        .filter(([key]) => sections(layer.id!).includes(key))
        .map(([key, value]) => (
          <button
            key={key}
            aria-label={"Редагувати · " + key}
            aria-pressed={mode === key}
            onClick={(e) => activate(key, e.currentTarget)}
          >
            <span
              className="plane"
              style={{
                borderRadius: radius,
                ...(key === "Кольори"
                  ? {
                      backgroundColor: css["background-color"],
                      backgroundImage: css["background-image"],
                    }
                  : {}),
                ...(key === "Контур"
                  ? {
                      borderTop: css["border-top"],
                      borderBottom: css["border-bottom"],
                      borderLeft: css["border-left"],
                      borderRight: css["border-right"],
                    }
                  : {}),
              }}
            >
              {key === "Текст" && (
                <b
                  style={{
                    fontFamily: css["font-family"],
                    fontWeight: css["font-weight"],
                  }}
                >
                  Aa
                </b>
              )}
              {key === "Відступи" && (
                <i
                  style={{
                    borderWidth: padding
                      .map((v) => Math.min(13, v / 2) + "px")
                      .join(" "),
                  }}
                />
              )}
            </span>
            <span>{key}</span>
            <code>
              {value}
              {key === "Відступи" && layer.gap && (
                <span className="gapValue">Проміжок · {layer.gap}</span>
              )}
            </code>
          </button>
        ))}
      <div className="layerTools">
        {sections(layer.id!)
          .filter(
            (k) =>
              k === "Іконка" ||
              k === "Макет" ||
              k === "Правила" ||
              k === "Компонент",
          )
          .map((k) => {
            const Icon = groups[k];
            return (
              <button
                key={k}
                aria-label={"Редагувати · " + k}
                aria-pressed={mode === k}
                onClick={(e) => activate(k, e.currentTarget)}
              >
                <Icon />
                {k}
              </button>
            );
          })}
      </div>
    </div>
  );
}

function Handoff({
  tools,
  layers,
  index,
  icon,
  version,
}: {
  tools: Tools;
  layers: Layer[];
  index: number;
  icon: boolean;
  version: string;
}) {
  const { lib, id, state, variant } = tools;
  const current = layers[index];
  const [message, report] = useState("");
  const [manual, show] = useState("");
  const props = { name: id, state, variant, icon };
  useLayoutEffect(() => {
    report("");
    show("");
  }, [lib, id, state, variant, icon, index]);
  const ids = new Set<Name>([id]);
  for (const key of ids)
    for (const child of childrenOf(lib, key)) ids.add(child);
  const library = {
    ...Object.fromEntries([...ids].map((n) => [n, lib[n]])),
    $design: design(lib),
  };
  const snippet =
    'import { UI } from "@prism-local/react";\nimport "@prism-local/react/style.css";\nimport spec from "./prism.json";\n\nexport function Example() {\n  return <UI lib={spec.library} {...spec.props} />;\n}';
  const css =
    current &&
    [
      "width: " + current.width + "px",
      "height: " + current.height + "px",
      ...Object.entries(current.css).map(([k, v]) => k + ": " + v),
    ].join(";\n") + ";";
  async function copy(value: string, label: string) {
    try {
      await navigator.clipboard.writeText(value);
      report(label + " скопійовано");
      show("");
    } catch {
      show(value);
      report("Виділіть текст і скопіюйте вручну");
    }
  }
  function download() {
    const spec = {
      source: "draft",
      activeVersion: version,
      viewport: window.innerWidth,
      props,
      library,
      layers,
      selectedLayer: index,
      react: snippet,
    };
    exportText("prism.json", JSON.stringify(spec, null, 2));
    report("Підготовлено prism.json");
  }
  return (
    <section className="handoff">
      <h3 tabIndex={-1}>Для розробника</h3>
      <div className="aActions">
        <button className="primary" onClick={download}>
          <Download />
          Специфікація JSON
        </button>
        <button onClick={() => copy(snippet, "React")}>
          <Copy />
          React
        </button>
        <button disabled={!current} onClick={() => copy(css, "CSS")}>
          <Copy />
          CSS шару
        </button>
      </div>
      <output aria-live="polite">{message}</output>
      {manual && (
        <textarea readOnly value={manual} onFocus={(e) => e.target.select()} />
      )}
      <details>
        <summary>Як підключити у React</summary>
        <p>
          Покладіть prism.json поряд з файлом JSX. Він містить компонент із
          чернетки, залежності, налаштування дизайн-системи й виміри. CSS описує
          вибраний шар у поточному стані.
        </p>
        <a download href="/prism-local-react-0.1.0.tgz">
          <Download />
          Завантажити React SDK
        </a>
        <pre>{"npm install ./prism-local-react-0.1.0.tgz\n\n" + snippet}</pre>
        <p>
          Для завантажених шрифтів та іконок забезпечте доступ до маршрутів
          /fonts і /icons. Файли ресурсів у JSON не входять.
        </p>
      </details>
    </section>
  );
}

export function Anatomy({
  lib,
  id,
  edit,
  state,
  variant,
  icon,
  zoom,
  open,
  inspect,
  controls,
  mode,
  version,
}: Tools & {
  icon: boolean;
  zoom: number;
  version: string;
  open: (n: Name) => void;
  inspect: (r: Request) => void;
  controls: React.ReactNode;
  mode?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);

  const [layers, setLayers] = useState<Layer[]>([]);
  const [choice, choose] = useState(0);
  const [explode, split] = useState(true);
  const [guides, guide] = useState(true);
  const [handoff, showHandoff] = useState(false);
  const delivery = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (!handoff) return;
    delivery.current?.querySelector("h3")?.focus({ preventScroll: true });
    delivery.current?.scrollIntoView({ block: "nearest" });
  }, [handoff]);
  useLayoutEffect(() => {
    const root = ref.current!;
    let frame = 0,
      alive = true;
    function update() {
      if (!alive) return;
      const next = measure(root, zoom / 100);
      setLayers((old) =>
        JSON.stringify(old) === JSON.stringify(next) ? old : next,
      );
    }
    function queue() {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(update);
    }
    const ro = new ResizeObserver(queue);
    ro.observe(root);
    root
      .querySelectorAll("[data-prism],[data-part]")
      .forEach((el) => ro.observe(el));
    update();
    window.addEventListener("resize", queue);
    document.fonts.addEventListener("loadingdone", queue);
    root.addEventListener("transitionend", queue);
    return () => {
      alive = false;
      ro.disconnect();
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", queue);
      document.fonts.removeEventListener("loadingdone", queue);
      root.removeEventListener("transitionend", queue);
    };
  }, [lib, id, state, variant, icon, zoom]);
  const index = layers[choice] ? choice : 0;
  useLayoutEffect(() => choose(0), [state, variant, id]);
  const current = layers[index];
  function showLayer(i: number, anchor: HTMLElement, group?: Group) {
    const layer = layers[i];
    choose(i);
    inspect({
      anchor,
      group,
      id: layer.id ?? layer.owner ?? id,
      owner: layer.owner,
      part: layer.part,
      state: layer.state,
      variant: layer.variant,
    });
  }
  const dependencies = [...new Set(childrenOf(lib, id))];
  const used = affected([id], lib).slice(1);
  const [t, r, b, l] = current?.padding ?? [0, 0, 0, 0];

  return (
    <div className="sheet anatomy">
      <div className="aTitle">
        <div>
          <div className="serial">
            <i />
            Anatomy / Чернетка
          </div>
          <h1>{title(lib, id)}</h1>
          {controls}
        </div>
        <div className="aActions">
          <button
            className="primary"
            aria-expanded={handoff}
            onClick={() => showHandoff(!handoff)}
          >
            <ArrowUpRight />
            Передати
          </button>
          <button aria-pressed={guides} onClick={() => guide(!guides)}>
            <ScanLine />
            Розміри
          </button>
          <button aria-pressed={explode} onClick={() => split(!explode)}>
            <Layers />
            Шари
          </button>
        </div>
      </div>
      <div
        className={"drawingArea" + (explode && current?.id ? " hasPlanes" : "")}
      >
        <div className="aScroll">
          <div className="drafting">
            <div className="aObject" ref={ref}>
              <div inert className="aSample">
                <UI
                  key={id + state + variant}
                  lib={lib}
                  name={id}
                  state={state}
                  variant={variant}
                  icon={icon}
                />
              </div>
              {layers.map((layer, i) => (
                <button
                  key={i}
                  className="hit"
                  aria-label={"Шар " + (i + 1) + " · " + describe(lib, layer)}
                  aria-pressed={index === i}
                  onClick={(e) => showLayer(i, e.currentTarget)}
                  style={{
                    left: layer.x,
                    top: layer.y,
                    width: layer.width,
                    height: layer.height,
                  }}
                />
              ))}
              {guides && current?.gapMark && (
                <button
                  aria-label="Проміжок між елементами"
                  className="gapTag"
                  onClick={(e) => showLayer(index, e.currentTarget, "Відступи")}
                  style={{
                    top: current.y + current.height + 10,
                    left:
                      current.x + current.gapMark.x + current.gapMark.width / 2,
                  }}
                >
                  ↔ {current.gap}
                </button>
              )}
              {guides && current && (
                <div
                  className="dimensions"
                  style={{
                    left: current.x,
                    top: current.y,
                    width: current.width,
                    height: current.height,
                  }}
                >
                  {current.gapMark && (
                    <div
                      className="gapMark"
                      style={{
                        left: current.gapMark.x,
                        width: current.gapMark.width,
                        top: current.gapMark.top,
                        height: current.gapMark.height,
                      }}
                    />
                  )}
                  <span className="aWidth">{current.width} px</span>
                  <span className="aHeight">{current.height} px</span>
                  <div
                    className="aPadding"
                    style={{
                      borderWidth: [t, r, b, l].map((v) => v + "px").join(" "),
                    }}
                  />
                </div>
              )}
            </div>
          </div>
        </div>
        {explode && current?.id && (
          <Planes
            layer={current}
            mode={mode ?? ""}
            activate={(key, anchor) => showLayer(index, anchor, key)}
          />
        )}
      </div>
      {explode && layers.length > 1 && (
        <div className="exploded">
          {layers.map((layer, i) => (
            <button
              key={i}
              className="layerRow"
              aria-pressed={index === i}
              onClick={(e) => showLayer(i, e.currentTarget)}
            >
              <code>{String(i + 1).padStart(2, "0")}</code>
              {describe(lib, layer)}
              <code>{dims(layer)}</code>
            </button>
          ))}
        </div>
      )}
      {current?.id && current.id !== id && (
        <button className="openLayer" onClick={() => open(current.id!)}>
          Відкрити {describe(lib, current)} <ArrowUpRight />
        </button>
      )}
      <details className="relations">
        <summary>
          Залежності · {new Set([...dependencies, ...used]).size}
        </summary>
        {(
          [
            ["Містить", dependencies],
            ["Використовують", used],
          ] as const
        ).map(([label, items]) => (
          <div key={String(label)}>
            <small>{label}</small>
            {items.map((n) => (
              <button key={n} onClick={() => open(n)}>
                {title(lib, n)}
                <ArrowUpRight />
              </button>
            ))}
            {!items.length && "—"}
          </div>
        ))}
      </details>
      {handoff && (
        <div ref={delivery}>
          <Handoff
            tools={{ lib, id, state, variant, edit }}
            version={version}
            layers={layers}
            index={index}
            icon={icon}
          />
        </div>
      )}
    </div>
  );
}
