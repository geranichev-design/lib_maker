import { base, defaultGaps, emptyLayout } from "../../packages/sdk/model";
import { design, resolve, scopesFor, bounds } from "../../packages/sdk/design";
import type { Tools } from "./System";
import { Field } from "./Details";
import { useState, useEffect } from "react";

export function GapControl({ lib, id, edit, state, variant }: Tools) {
  const [width, setWidth] = useState(window.innerWidth);
  useEffect(() => {
    const resize = () => setWidth(window.innerWidth);
    window.addEventListener("resize", resize);
    return () => window.removeEventListener("resize", resize);
  }, []);
  const style = lib[id],
    d = design(lib),
    rules = d.rules[id] ?? {};
  const fallback = style.layout ? emptyLayout().gap : defaultGaps[base(id)];
  const active = scopesFor(d, state, variant, width)
    .reverse()
    .find((scope) => rules[scope]?.gap !== undefined);
  const value = active ? rules[active].gap : undefined;
  const effective = resolve(lib, id, state, variant, width).gap;
  if (fallback === undefined) return null;
  function change(gap?: number | string) {
    if (active) {
      const row = { ...rules[active] };
      if (gap === undefined) delete row.gap;
      else row.gap = gap;
      edit({
        ...lib,
        $design: {
          ...d,
          rules: { ...d.rules, [id]: { ...rules, [active]: row } },
        },
      });
      return;
    }
    const next = { ...style };
    if (style.layout)
      next.layout = {
        ...style.layout,
        gap: typeof gap === "number" ? gap : emptyLayout().gap,
      };
    else if (typeof gap === "number") next.gap = gap;
    else delete next.gap;
    edit({ ...lib, [id]: next });
  }
  return (
    <div className="gapControl">
      {["Select", "Dropdown"].includes(base(id)) && (
        <small>
          Проміжок задає мінімальну відстань між текстом та іконкою. Відступ
          іконки від краю змінюйте в «Окремі сторони» → «Справа».
        </small>
      )}
      {active && (
        <small>
          Правило ·{" "}
          {active === "base"
            ? "усі стани"
            : active === "mobile"
              ? "мобільна версія"
              : active.slice(2)}
        </small>
      )}
      {typeof value === "string" ? (
        <>
          <label>
            Проміжок між елементами
            <select
              value={value}
              onChange={(e) => change(e.target.value || effective)}
            >
              <option value="">Власне значення</option>
              {Object.entries(d.tokens)
                .filter(([, t]) => t.kind === "spacing")
                .map(([key]) => (
                  <option key={key} value={"$" + key}>
                    {key}
                  </option>
                ))}
            </select>
          </label>
          <small>{effective} px · Значення з токена</small>
          <button onClick={() => change()}>Скинути правило</button>
        </>
      ) : (
        <Field
          k="gap"
          style={{ ...style, gap: effective }}
          fallback={fallback}
          maximum={active ? bounds.spacing[1] : undefined}
          update={(next) => change(next.gap)}
        />
      )}
    </div>
  );
}
