import { lowContrast } from "./Quality";
import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { ArrowUpRight, Box, Check } from "lucide-react";
import {
  token,
  tokenLevel,
  levels,
  sourceId,
  groups,
  type Level,
  type Design,
} from "../../packages/sdk/design";
import { keys, title, type Library, type Name } from "../../packages/sdk/model";
import { UI } from "../../packages/sdk";
import {
  bulkDesign,
  colorScale,
  dependencyIndex,
  scaleDesign,
} from "./tokenTools";
import "./tokenViews.css";

type ViewProps = {
  d: Design;
  lib: Library;
  ids: string[];
  focus: string;
  open: (id: string) => void;
  apply: (d: Design) => boolean;
  captions: Record<string, string>;
};
export const modes = [
  "Список",
  "Дерево",
  "Шкала кольорів",
  "Порівняння тем",
  "Масове редагування",
] as const;
export type Mode = (typeof modes)[number];

function Chip({ d, id, theme }: { d: Design; id: string; theme: string }) {
  const v = token(d, id, theme);
  return (
    <span className="tvChip">
      {d.tokens[id].kind === "color" && (
        <i style={{ backgroundColor: String(v) }} />
      )}
      {v}
    </span>
  );
}
function Tree({ d, lib, ids, focus, open, captions }: ViewProps) {
  const [picked, pick] = useState(focus),
    [theme, setTheme] = useState(d.theme);
  const selected = ids.includes(picked) ? picked : ids[0];
  if (!selected) return <p>Збігів немає</p>;
  const { downstream, bindings, parents } = dependencyIndex(lib, d, theme);
  let root = selected;
  for (
    let ref = sourceId(d.themes[theme]?.[root] ?? d.tokens[root].value);
    ref;
    ref = sourceId(d.themes[theme]?.[root] ?? d.tokens[root].value)
  )
    root = ref;
  const visited = new Set<Name>();
  function component(id: Name, detail: string): ReactNode {
    const seen = visited.has(id);
    visited.add(id);
    return (
      <li key={id + detail}>
        <div className="tvNode tvComponent">
          <Box />
          <b>{title(lib, id)}</b>
          <small>{detail}</small>
        </div>
        {!seen && parents.has(id) && (
          <ul>{parents.get(id)!.map((p) => component(p, "Вкладення"))}</ul>
        )}
      </li>
    );
  }
  function branch(id: string): ReactNode {
    const children = downstream.get(id) ?? [],
      rules = bindings.get(id) ?? [];
    return (
      <li key={id}>
        <button
          className="tvNode"
          aria-pressed={id === selected}
          onClick={() => open(id)}
          title="Відкрити токен"
        >
          <small>{tokenLevel(d, id)}</small>
          <b>{id}</b>
          <Chip d={d} id={id} theme={theme} />
          <ArrowUpRight />
        </button>
        {!!(children.length || rules.length) && (
          <ul>
            {children.map(branch)}
            {rules.map(({ id, prop, scope }) =>
              component(id, (captions[prop] ?? prop) + " · " + scope),
            )}
          </ul>
        )}
      </li>
    );
  }
  return (
    <section className="tvPanel">
      <div className="tvTools">
        <label>
          Токен
          <select value={selected} onChange={(e) => pick(e.target.value)}>
            {ids.map((id) => (
              <option key={id}>{id}</option>
            ))}
          </select>
        </label>
        <label>
          Тема дерева
          <select value={theme} onChange={(e) => setTheme(e.target.value)}>
            {Object.keys(d.themes).map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </label>
      </div>
      <ul className="tvTree">{branch(root)}</ul>
      {!bindings.has(selected) && !downstream.has(selected) && (
        <p>Цей токен поки не має залежних елементів у темі {theme}.</p>
      )}
    </section>
  );
}
function Scale({ d, focus, apply, open }: ViewProps) {
  const [prefix, name] = useState(""),
    [hex, color] = useState(
      d.tokens[focus]?.kind === "color" ? String(token(d, focus)) : "#6546E8",
    );
  const [input, setInput] = useState(hex);
  const rows = colorScale(hex),
    key = prefix.trim();
  const collision = rows.find((r) =>
    Object.hasOwn(d.tokens, key + "." + r.step),
  );
  const valid =
    /^[\p{L}\d._-]{1,60}$/u.test(key) && /^#[\da-f]{6}$/i.test(input);
  return (
    <form
      className="tvPanel"
      onSubmit={(e) => {
        e.preventDefault();
        if (valid && !collision && apply(scaleDesign(d, key, hex)))
          open(key + ".500");
      }}
    >
      <div className="tvTools">
        <label>
          Назва шкали
          <input
            placeholder="Наприклад, ocean"
            value={prefix}
            onChange={(e) => name(e.target.value)}
            maxLength={60}
          />
        </label>
        <label>
          Базовий колір · 500
          <input
            type="color"
            value={hex}
            onChange={(e) => {
              color(e.target.value);
              setInput(e.target.value.toUpperCase());
            }}
          />
        </label>
        <input
          aria-label="HEX шкали"
          value={input}
          maxLength={7}
          onChange={(e) => {
            setInput(e.target.value);
            if (/^#[\da-f]{6}$/i.test(e.target.value)) color(e.target.value);
          }}
        />
      </div>
      <div className="tvScale">
        {rows.map((r) => (
          <div key={r.step}>
            <div style={{ backgroundColor: r.color }} />
            {r.step}
            <small>{r.color}</small>
          </div>
        ))}
      </div>
      <p>
        {collision
          ? "Уже існує " + key + "." + collision.step + ". Виберіть іншу назву."
          : !/^#[\da-f]{6}$/i.test(input)
            ? "Введіть колір у форматі #RRGGBB."
            : key && !valid
              ? "Використовуйте літери, цифри, крапку, дефіс або підкреслення."
              : "11 токенів Primitive від 50 до 950. Відтінок 500 зберігає базовий колір."}
      </p>
      <button className="primary" disabled={!valid || !!collision}>
        Створити шкалу
      </button>
    </form>
  );
}
function ThemeSample({
  lib,
  d,
  theme,
  sample,
}: {
  lib: Library;
  d: Design;
  theme: string;
  sample: Name;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [warning, set] = useState("");
  useLayoutEffect(() => {
    const alerts = new Set<string>();
    for (const el of ref.current!.querySelectorAll<HTMLElement>(
      "[data-prism]",
    )) {
      if (!el.textContent?.trim()) continue;
      const ratio = lowContrast(getComputedStyle(el));
      if (ratio !== undefined)
        alerts.add(
          title(lib, el.dataset.prism as Name) +
            " · " +
            ratio.toFixed(2) +
            ":1",
        );
    }
    set([...alerts].join(", "));
  }, [lib, d, theme, sample]);
  return (
    <>
      <div ref={ref} inert>
        <UI
          key={sample + theme}
          name={sample}
          lib={{ ...lib, $design: { ...d, theme } }}
          icon
        />
      </div>
      {warning && (
        <small className="tvWarning">Низький контраст · {warning}</small>
      )}
    </>
  );
}
function Compare({ d, lib, ids, open }: ViewProps) {
  const names = Object.keys(d.themes);
  const [left, a] = useState(names.includes("Light") ? "Light" : names[0]),
    [right, b] = useState(names.includes("Dark") ? "Dark" : names.at(-1)!);
  const [different, only] = useState(false),
    [sample, pick] = useState(keys(lib)[0]);
  const rows = ids.filter(
    (id) => !different || token(d, id, left) !== token(d, id, right),
  );
  const themes = [left, right];
  return (
    <section className="tvPanel">
      <div className="tvTools">
        <label>
          Компонент
          <select value={sample} onChange={(e) => pick(e.target.value as Name)}>
            {keys(lib).map((id) => (
              <option key={id} value={id}>
                {title(lib, id)}
              </option>
            ))}
          </select>
        </label>
        <label>
          <input
            type="checkbox"
            checked={different}
            onChange={(e) => only(e.target.checked)}
          />
          Лише відмінності
        </label>
      </div>
      <div className="tvCompare">
        {themes.map((theme, i) => (
          <div
            key={i}
            className="tvSample"
            style={{
              backgroundColor:
                d.tokens.surface?.kind === "color"
                  ? String(token(d, "surface", theme))
                  : undefined,
            }}
          >
            <select
              aria-label={i ? "Права тема" : "Ліва тема"}
              value={theme}
              onChange={(e) => (i ? b : a)(e.target.value)}
            >
              {names.map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
            {sample && lib[sample] && (
              <ThemeSample sample={sample} theme={theme} lib={lib} d={d} />
            )}
          </div>
        ))}
        {rows.map((id) => (
          <button className="tvPair" key={id} onClick={() => open(id)}>
            <strong>{id}</strong>
            {themes.map((theme, i) => (
              <Chip key={i} d={d} id={id} theme={theme} />
            ))}
          </button>
        ))}
      </div>
      {!rows.length && <p>Немає значень для порівняння за цим фільтром.</p>}
    </section>
  );
}
function Bulk({ d, ids, apply }: ViewProps) {
  const [selected, select] = useState<string[]>([]),
    [level, setLevel] = useState<Level | "">(""),
    [values, set] = useState<Record<string, string>>({}),
    [error, warn] = useState(""),
    [common, write] = useState("");
  const visible = new Set(ids);
  const list = selected.filter((id) => visible.has(id));
  const checked = new Set(list);
  const same =
    list.length > 0 &&
    list.every((id) => d.tokens[id].kind === d.tokens[list[0]].kind);
  function reset() {
    select([]);
    set({});
    write("");
    warn("");
    setLevel("");
  }
  return (
    <section className="tvPanel">
      <div className="tvTools">
        <button onClick={() => select(ids)}>
          Вибрати видимі · {ids.length}
        </button>
        <button onClick={reset}>Скинути вибір</button>
        <select
          aria-label="Спільний рівень"
          value={level}
          onChange={(e) => setLevel(e.target.value as Level | "")}
        >
          <option value="">Без зміни рівня</option>
          {levels.map((l) => (
            <option key={l}>{l}</option>
          ))}
        </select>
        {same && (
          <>
            <input
              placeholder="Значення або $токен"
              aria-label="Спільне значення"
              value={common}
              onChange={(e) => write(e.target.value)}
            />
            <button
              disabled={!common.trim()}
              onClick={() =>
                set({
                  ...values,
                  ...Object.fromEntries(list.map((id) => [id, common])),
                })
              }
            >
              Заповнити
            </button>
          </>
        )}
        <button
          className="primary"
          disabled={
            !list.length ||
            (!level && !list.some((id) => Object.hasOwn(values, id)))
          }
          onClick={() => {
            try {
              warn("");
              if (apply(bulkDesign(d, list, level, values))) reset();
            } catch (e) {
              warn(String(e));
            }
          }}
        >
          <Check />
          Застосувати · {list.length}
        </button>
      </div>
      <p>
        {error ||
          "Змінюються лише вибрані видимі токени. Для посилання введіть $ і назву токена. Значення тем залишаться без змін."}
      </p>
      {ids.map((id) => (
        <div className="tvBulk" key={id}>
          <label>
            <input
              type="checkbox"
              checked={checked.has(id)}
              onChange={(e) =>
                select(
                  e.target.checked
                    ? [...list, id]
                    : list.filter((n) => n !== id),
                )
              }
            />
            {id}
          </label>
          <small>
            {groups[d.tokens[id].kind]} · {tokenLevel(d, id)}
          </small>
          <input
            aria-label={"Нове значення · " + id}
            value={values[id] ?? String(d.tokens[id].value)}
            onChange={(e) => {
              set({ ...values, [id]: e.target.value });
              if (!checked.has(id)) select([...list, id]);
            }}
          />
        </div>
      ))}
    </section>
  );
}
export function TokenViews({ mode, ...props }: ViewProps & { mode: Mode }) {
  if (mode === "Дерево") return <Tree {...props} />;
  if (mode === "Шкала кольорів") return <Scale {...props} />;
  if (mode === "Порівняння тем") return <Compare {...props} />;
  return <Bulk {...props} />;
}
