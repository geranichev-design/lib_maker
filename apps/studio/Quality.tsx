import { useEffect, useState, useRef } from "react";
import {
  keys,
  title,
  base,
  valid,
  type Library,
  type Name,
} from "../../packages/sdk/model";
import { UI } from "../../packages/sdk";
export function review(lib: Library, active: Library) {
  const notes: string[] = [];
  try {
    if (!valid(lib)) notes.push("Перевірте залежності та властивості");
  } catch (e) {
    notes.push(String(e));
  }
  for (const n of keys(active)) {
    if (!lib[n]) notes.push("Видалено · " + title(active, n));
    const props = lib[n]?.layout?.parts || [];
    for (const p of active[n].layout?.parts || [])
      for (const k of ["prop", "condition", "event"] as const) {
        if (lib[n] && p[k] && !props.some((q) => q[k] === p[k]))
          notes.push(title(lib, n) + " · видалено " + p[k]);
      }
  }
  for (const n of keys(lib)) {
    const parts = lib[n].layout?.parts;
    if (parts && !parts.length) notes.push(title(lib, n) + " · порожній макет");
    for (const p of parts || [])
      if (p.action && !parts!.some((q) => q.key === p.target))
        notes.push(title(lib, n) + " · дія без цілі");
  }
  return notes;
}
function rgb(s: string) {
  return s.match(/[\d.]+/g)?.map(Number) ?? [];
}
function lum(c: number[]) {
  return c.slice(0, 3).reduce((a, n, i) => {
    const x = n / 255;
    return (
      a +
      [0.2126, 0.7152, 0.0722][i] *
        (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)
    );
  }, 0);
}
export function lowContrast(css: CSSStyleDeclaration) {
  const bg = rgb(css.backgroundColor),
    fg = rgb(css.color);
  if (bg.length !== 3 || fg.length !== 3 || css.backgroundImage !== "none")
    return;
  const a = lum(bg),
    b = lum(fg),
    ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  if (
    ratio <
    (parseFloat(css.fontSize) >= 24 ||
    (parseFloat(css.fontSize) >= 18.67 && Number(css.fontWeight) >= 700)
      ? 3
      : 4.5)
  )
    return ratio;
}
export function Quality({
  lib: draft,
  active: published,
  versions = [],
}: {
  lib: Library;
  active: Library;
  versions?: { version: string; lib: Library }[];
}) {
  const [all, checkAll] = useState(false);
  const [left, a] = useState(""),
    [right, b] = useState("");
  const active = versions.find((r) => r.version === left)?.lib ?? published,
    lib = versions.find((r) => r.version === right)?.lib ?? draft;
  const options = versions.map((r) => (
    <option key={r.version} value={r.version}>
      v{r.version}
    </option>
  ));
  const host = useRef<HTMLDivElement>(null),
    [report, set] = useState<string[]>([]),
    [size, width] = useState(320);
  function audit() {
    const notes = new Set(review(lib, active));
    for (const box of host.current!.querySelectorAll<HTMLElement>(
      "[data-audit]",
    )) {
      const id = box.dataset.audit + " · " + box.dataset.width + " px";
      if (box.scrollWidth > box.clientWidth + 1)
        notes.add(id + " · переповнення");
      for (const el of box.querySelectorAll<HTMLElement>(
        "button,input,select,[role=button]",
      )) {
        if (!el.getClientRects().length || el.matches(":disabled")) continue;
        const css = getComputedStyle(el);
        if (el.tabIndex < 0) notes.add(id + " · поза порядком Tab");
        if (
          !el.innerText &&
          !el.getAttribute("aria-label") &&
          !el.closest("label") &&
          !el.getAttribute("placeholder")
        )
          notes.add(id + " · немає підпису");
        if (
          Math.min(el.offsetWidth, el.offsetHeight) < 24 &&
          !el.closest("label")
        )
          notes.add(id + " · ціль менша за 24 px");
        if (el.scrollWidth > el.clientWidth + 2 && el.tagName !== "SELECT")
          notes.add(id + " · текст виходить за межі");
        const ratio = lowContrast(css);
        if (ratio !== undefined)
          notes.add(id + " · контраст " + ratio.toFixed(2) + ":1");
      }
    }
    set([...notes]);
  }
  useEffect(() => {
    const f = requestAnimationFrame(audit);
    return () => cancelAnimationFrame(f);
  }, [lib, active, size, all]);
  return (
    <>
      {!!versions.length && (
        <div className="dsRow">
          <select
            aria-label="Попередня версія"
            value={left}
            onChange={(e) => a(e.target.value)}
          >
            <option value="">Активна</option>
            {options}
          </select>{" "}
          →{" "}
          <select
            aria-label="Наступна версія"
            value={right}
            onChange={(e) => b(e.target.value)}
          >
            <option value="">Чернетка</option>
            {options}
          </select>
        </div>
      )}
      <p>
        Попередні перевірки стандартних станів. Контраст оцінюється для
        непрозорих кольорів елементів керування. Повна перевірка доступності
        потребує окремого тестування.
      </p>
      <div className="dsRow">
        {[320, 768, 1280].map((n) => (
          <button
            key={n}
            aria-pressed={!all && size === n}
            onClick={() => {
              width(n);
              checkAll(false);
            }}
          >
            {n}px
          </button>
        ))}
        <button aria-pressed={all} onClick={() => checkAll(true)}>
          Усі ширини
        </button>
        <button className="primary" onClick={audit}>
          Перевірити {all ? "" : size + "px"}
        </button>
      </div>
      <p>Зауважень · {report.length}</p>
      {report.map((r) => (
        <div className="dsItem" key={r}>
          {r}
        </div>
      ))}
      <div ref={host} style={{ overflow: "auto" }}>
        <h3>
          {left || "Активна версія"} / {right || "Чернетка"}
        </h3>
        {(all ? [320, 768, 1280] : [size]).flatMap((size) =>
          keys(lib).map((n) => (
            <div key={size + n}>
              <h4>
                {title(lib, n)} · {size} px
              </h4>
              <div style={{ display: "flex", width: "max-content", gap: 12 }}>
                <div className="dsSample" style={{ width: size }}>
                  {active[n] ? (
                    <UI lib={active} name={n} viewport={size} />
                  ) : (
                    "Новий"
                  )}
                </div>
                <div
                  data-audit={title(lib, n)}
                  data-width={size}
                  className="dsSample"
                  style={{ width: size }}
                >
                  <UI lib={lib} name={n} viewport={size} />
                </div>
              </div>
            </div>
          )),
        )}
      </div>
    </>
  );
}
