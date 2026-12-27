import { useState, useEffect, type ReactNode } from "react";

import {
  design,
  checkDesign,
  token,
  kinds,
  bounds,
  resolve,
  type Kind,
  type Design,
  type Rules,
} from "../../packages/sdk/design";
import {
  base,
  defaultGaps,
  title,
  type Library,
  type Name,
  type Style,
} from "../../packages/sdk/model";

import { UI } from "../../packages/sdk";
import "./system.css";
import { Tokens, captions } from "./Tokens";
export type Tools = {
  lib: Library;
  id: Name;
  edit: (l: Library) => void;
  state: string;
  variant: string;
};
function Value({
  d,
  kind,
  value,
  onChange,
}: {
  d: Design;
  kind: Kind;
  value: string | number;
  onChange: (v: string | number) => void;
}) {
  const [input, writeInput] = useState(String(value));
  useEffect(() => writeInput(String(value)), [value]);
  const alias = String(value).startsWith("$");
  const [min, max] = bounds[kind];
  return (
    <div className="dsRow">
      <select
        aria-label="Джерело значення"
        value={alias ? value : ""}
        onChange={(e) =>
          onChange(
            e.target.value ||
              (kind === "color"
                ? "#6546e8"
                : kind === "family"
                  ? "Arial"
                  : min),
          )
        }
      >
        <option value="">Значення</option>
        {Object.entries(d.tokens)
          .filter(([, t]) => t.kind === kind)
          .map(([key]) => (
            <option key={key} value={"$" + key}>
              {key}
            </option>
          ))}
      </select>
      {!alias && (
        <input
          aria-label="Значення"
          type={
            kind === "color" ? "color" : kind === "family" ? "text" : "number"
          }
          min={min}
          max={max}
          value={input}
          onBlur={() => writeInput(String(value))}
          onChange={(e) => {
            const text = e.target.value;
            writeInput(text);
            if (min === undefined) {
              if (text.trim()) onChange(text);
            } else if (text !== "" && +text >= min && +text <= max)
              onChange(+text);
          }}
        />
      )}
    </div>
  );
}
export function RulesPanel({
  initialScope = "base",
  tools,
  d,
  save,
}: {
  initialScope?: string;
  tools: Tools;
  d: Design;
  save: (next: Design) => void;
}) {
  const { lib, id, state, variant } = tools;
  const [newName, write] = useState(""),
    [prefix, choose] = useState("s:");
  const [scope, setScope] = useState(initialScope),
    [prop, setProp] = useState("color");
  const rules: Rules = d.rules[id] ?? {},
    row = rules[scope] ?? {};
  function set(next: typeof row) {
    save({ ...d, rules: { ...d.rules, [id]: { ...rules, [scope]: next } } });
  }
  const current = resolve(lib, id, state, variant, window.innerWidth);
  const customScopes = Object.keys(rules).filter(
    (k) =>
      (k.startsWith("s:") || k.startsWith("v:")) &&
      k !== "s:" + state &&
      k !== "v:" + variant,
  );
  const val =
    prop === "gap"
      ? Math.min(bounds.spacing[1], current.gap ?? defaultGaps[base(id)] ?? 0)
      : current[prop as keyof Style];
  return (
    <>
      <h3>
        {title(lib, id)} · {variant} · {state}
      </h3>
      <div className="dsRow">
        <label>
          Застосувати до{" "}
          <select
            aria-label="Область правила"
            value={scope}
            onChange={(e) => setScope(e.target.value)}
          >
            <option value="base">Всіх станів</option>
            <option value="mobile">
              Мобільної версії · до {d.tokens.mobile ? token(d, "mobile") : 640}{" "}
              px
            </option>
            {Object.entries(d.tokens)
              .filter(([k, t]) => t.kind === "breakpoint" && k !== "mobile")
              .map(([k]) => (
                <option key={k} value={"b:" + k}>
                  {k} · до {token(d, k)} px
                </option>
              ))}
            {customScopes.map((k) => (
              <option key={k} value={k}>
                {k.startsWith("s:") ? "Стану" : "Варіанта"} {k.slice(2)}
              </option>
            ))}
            <option value={"s:" + state}>Стану {state}</option>
            <option value={"v:" + variant}>Варіанта {variant}</option>
            <option value={"x:" + variant + "/" + state}>
              {variant} / {state}
            </option>
          </select>
        </label>
        <select
          aria-label="Властивість"
          value={prop}
          onChange={(e) => setProp(e.target.value)}
        >
          {Object.keys(kinds).map((k) => (
            <option key={k} value={k}>
              {captions[k]}
            </option>
          ))}
        </select>
        <button
          className="primary"
          disabled={Object.hasOwn(row, prop)}
          onClick={() =>
            set({
              ...row,
              [prop]:
                typeof val === "string" || typeof val === "number"
                  ? val
                  : kinds[prop] === "color"
                    ? "#6546e8"
                    : kinds[prop] === "family"
                      ? "Arial"
                      : bounds[kinds[prop]][0],
            })
          }
        >
          Додати правило
        </button>
      </div>
      {Object.entries(row).map(([k, v]) => (
        <div className="dsItem" key={k}>
          <b>{captions[k]}</b>
          <Value
            d={d}
            kind={kinds[k]}
            value={v}
            onChange={(x) => set({ ...row, [k]: x })}
          />
          <button
            onClick={() => {
              const next = { ...row };
              delete next[k];
              set(next);
            }}
          >
            Скинути
          </button>
        </div>
      ))}
      <div className="dsRow">
        <select value={prefix} onChange={(e) => choose(e.target.value)}>
          <option value="s:">Стан</option>
          <option value="v:">Варіант</option>
        </select>
        <input
          placeholder="Нова назва"
          value={newName}
          onChange={(e) => write(e.target.value)}
        />
        <button
          disabled={
            !/^[\p{L}0-9_-]{1,30}$/u.test(newName) || !!rules[prefix + newName]
          }
          onClick={() => {
            save({
              ...d,
              rules: { ...d.rules, [id]: { ...rules, [prefix + newName]: {} } },
            });
            setScope(prefix + newName);
            write("");
          }}
        >
          Додати в інспектор
        </button>
      </div>
      <p>
        Правила мають пріоритет над локальними значеннями. Порядок застосування
        — загальні, мобільні, варіант, стан, комбінація.
      </p>
      <div className="dsRow">
        {Object.keys(rules)
          .filter((s) => Object.keys(rules[s]).length && s !== scope)
          .map((s) => (
            <button key={s} onClick={() => set({ ...rules[s] })}>
              Копіювати з {s}
            </button>
          ))}
      </div>
    </>
  );
}
export function SystemPanel({
  tools,
  start,
  extra = {},
}: {
  tools: Tools;
  start: string;
  extra?: Record<string, ReactNode>;
}) {
  const standalone = start === "Токени" || start === "Типографіка";
  const [page, pick] = useState(start),
    [error, warn] = useState("");
  const { lib, id, edit, state, variant } = tools,
    d = design(lib);
  function save(next: Design) {
    try {
      checkDesign(next);
      edit({ ...lib, $design: next });
      warn("");
    } catch (e) {
      warn(String(e));
    }
  }

  const sections: Record<string, ReactNode> = {
    Токени: <Tokens lib={lib} key="tokens" d={d} save={save} />,

    Теми: <Tokens lib={lib} key="themes" d={d} save={save} theme />,
    ...extra,
  };
  return (
    <section
      className="systemPanel"
      aria-label={standalone ? start : "Дизайн-система"}
    >
      <div className="dsBody" data-standalone={standalone}>
        {!standalone && (
          <nav aria-label="Налаштування системи">
            {[
              "Огляд",
              "Бібліотеки",

              "Теми",
              "Шаблони",
              "Залежності",
              "Playground",
              "Розробникам",
              "Інтеграції",
              "Якість",
              "Команда",
            ]
              .filter((n) => n in sections)
              .map((n) => (
                <button
                  aria-pressed={n === page}
                  key={n}
                  onClick={() => {
                    pick(n);
                    warn("");
                  }}
                >
                  {n}
                </button>
              ))}
          </nav>
        )}
        <main
          key={page}
          className={["Токени", "Теми"].includes(page) ? "tokenPage" : ""}
        >
          {!["Токени", "Теми"].includes(page) && <h2>{page}</h2>}
          {error && <p className="dsError">{error}</p>}
          {sections[page]}
          {page === "Теми" && (
            <div
              className="dsSample"
              style={{ background: d.theme === "Dark" ? "#181821" : "#f6f6fb" }}
            >
              <UI
                key={id + state}
                name={id}
                lib={lib}
                variant={variant}
                state={state}
              />
            </div>
          )}
        </main>
      </div>
    </section>
  );
}
