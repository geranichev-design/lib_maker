import { TokenViews, modes, type Mode } from "./TokenViews";
import { useState, useRef, useEffect } from "react";
import {
  Search,
  Plus,
  X,
  ChevronDown,
  Check,
  Link2,
  Copy,
  Pencil,
  Trash2,
  RotateCcw,
  Palette,
  Type,
  CaseSensitive,
  MoveHorizontal,
  Radius,
  Square,
  Layers,
  Contrast,
  Grid2X2,
  Monitor,
  Timer,
  Layers3,
  Bold,
  MoveVertical,
  BetweenHorizontalStart,
  LayoutList,
} from "lucide-react";
import {
  groups,
  levels,
  tokenLevel,
  canReference,
  type Level,
  kinds,
  token,
  bounds,
  checkDesign,
  valueOK,
  type Kind,
  type Design,
} from "../../packages/sdk/design";
import {
  affected,
  keys,
  title,
  builtins,
  type Name,
  type Library,
} from "../../packages/sdk/model";
import { labels } from "./Details";
import "./tokens.css";
export const captions: Record<string, string> = {
  ...labels,
  duration: "Перехід, мс",
  z: "Шар",
  tl: "Радіус ↖",
  tr: "Радіус ↗",
  bl: "Радіус ↙",
  br: "Радіус ↘",
  bt: "Рамка зверху",
  bb: "Рамка знизу",
  brdL: "Рамка зліва",
  brdR: "Рамка справа",
  gradient: "Градієнт до",
  secondaryShadow: "Друга тінь",
  columns: "Колонки",
  gap: "Проміжок",
};
function Bind({
  d,
  lib,
  id,
  save,
}: {
  d: Design;
  lib: Library;
  id: string;
  save: (next: Design) => void;
}) {
  const eligible = Object.keys(kinds).filter(
    (k) => kinds[k] === d.tokens[id].kind,
  );
  const bound = (key: string) =>
    keys(lib).filter((n) => d.rules[n]?.base?.[key] === "$" + id);
  const [prop, choose] = useState(eligible[0]),
    [selected, select] = useState<Name[]>(() => bound(eligible[0]));
  const linked = bound(prop);
  const removed = linked.filter((n) => !selected.includes(n));
  const added = selected.filter((n) => !linked.includes(n));
  const replaced = added.filter((n) => d.rules[n]?.base?.[prop] !== undefined);
  if (!eligible.length) return null;
  return (
    <div className="bindings">
      <div className="dsRow">
        <select
          aria-label="Властивість компонента"
          value={prop}
          onChange={(e) => {
            choose(e.target.value);
            select(bound(e.target.value));
          }}
        >
          {eligible.map((k) => (
            <option key={k} value={k}>
              {captions[k]}
            </option>
          ))}
        </select>
        <button onClick={() => select(keys(lib))}>Вибрати всі</button>
        <button onClick={() => select([])}>Зняти вибір</button>
      </div>
      <div className="bindTargets">
        {keys(lib).map((n) => (
          <label key={n}>
            <input
              type="checkbox"
              checked={selected.includes(n)}
              onChange={(e) =>
                select(
                  e.target.checked
                    ? [...selected, n]
                    : selected.filter((k) => k !== n),
                )
              }
            />
            {title(lib, n)}
          </label>
        ))}
      </div>
      {!!replaced.length && (
        <p>
          Буде замінено базове значення у компонентах ·{" "}
          {replaced.map((n) => title(lib, n)).join(", ")}
        </p>
      )}
      <button
        className="primary"
        disabled={!added.length && !removed.length}
        onClick={() => {
          const next = structuredClone(d);
          for (const n of removed) delete next.rules[n]!.base[prop];
          for (const n of added) {
            const rules = (next.rules[n] ??= {});
            rules.base = { ...rules.base, [prop]: "$" + id };
          }
          save(next);
        }}
      >
        Застосувати · {selected.length}
      </button>
    </div>
  );
}
const icons = {
  color: Palette,
  font: Type,
  family: CaseSensitive,
  spacing: MoveHorizontal,
  radius: Radius,
  border: Square,
  shadow: Layers,
  opacity: Contrast,
  grid: Grid2X2,
  breakpoint: Monitor,
  duration: Timer,
  z: Layers3,
  weight: Bold,
  leading: MoveVertical,
  tracking: BetweenHorizontalStart,
};
const categories = Object.keys(groups) as Kind[];
const unit = (kind: Kind) =>
  ["opacity", "leading"].includes(kind)
    ? "%"
    : kind === "duration"
      ? "ms"
      : ["weight", "z", "grid", "family", "color"].includes(kind)
        ? ""
        : "px";
const seeds: Record<Kind, string | number> = {
  color: "#6546E8",
  font: 16,
  family: "Arial",
  spacing: 8,
  radius: 8,
  border: 1,
  shadow: 8,
  opacity: 100,
  grid: 4,
  breakpoint: 768,
  duration: 200,
  z: 1,
  weight: 400,
  leading: 140,
  tracking: 0,
};
type Save = (d: Design) => void;
type Entry = { kind: Kind; value: string | number };
type Draft = {
  level: Level;
  action: "new" | "rename" | "copy";
  from?: string;
  name: string;
  kind: Kind;
  value: string | number;
};

function renameToken(d: Design, from: string, to: string, copy: boolean) {
  const next = structuredClone(d);
  next.tokens[to] = { ...d.tokens[from] };
  for (const theme of Object.values(next.themes)) {
    if (Object.hasOwn(theme, from)) {
      theme[to] = theme[from];
      if (!copy) delete theme[from];
    }
  }
  if (!copy) {
    delete next.tokens[from];
    for (const rules of Object.values(next.rules)) {
      if (rules?.["b:" + from]) {
        rules["b:" + to] = rules["b:" + from];
        delete rules["b:" + from];
      }
    }
    const rename = (value: string | number) =>
      value === "$" + from ? "$" + to : value;
    for (const t of Object.values(next.tokens)) t.value = rename(t.value);
    for (const row of [
      ...Object.values(next.themes),
      ...Object.values(next.rules).flatMap((r) => Object.values(r!)),
    ]) {
      for (const key in row) row[key] = rename(row[key]);
    }
  }
  return next;
}

function reverseLinks(d: Design) {
  const links = new Map<string, Set<string>>();
  for (const [key, t] of Object.entries(d.tokens)) {
    for (const v of [
      t.value,
      ...Object.values(d.themes).map((row) => row[key]),
    ]) {
      if (typeof v !== "string" || !v.startsWith("$")) continue;
      const target = v.slice(1);
      if (!links.has(target)) links.set(target, new Set());
      links.get(target)!.add(key);
    }
  }
  return links;
}
function usage(
  lib: Library,
  d: Design,
  id: string,
  links: Map<string, Set<string>>,
) {
  const refs = new Set([id]);
  for (const name of refs) for (const k of links.get(name) ?? []) refs.add(k);
  const direct = keys(lib).filter(
    (n) =>
      Object.values(d.rules[n] ?? {}).some((row) =>
        Object.values(row).some(
          (v) =>
            typeof v === "string" && v.startsWith("$") && refs.has(v.slice(1)),
        ),
      ) ||
      [...refs].some((k) =>
        Object.keys(d.rules[n] ?? {}).some((scope) => scope === "b:" + k),
      ) ||
      (refs.has("mobile") &&
        (!!d.rules[n]?.mobile || !!lib[n].layout?.collapse)),
  );
  refs.delete(id);
  return {
    related: [...refs],
    direct,
    all: affected(direct, lib),
    overrides: Object.keys(d.themes).filter((t) =>
      Object.hasOwn(d.themes[t], id),
    ),
  };
}
function Editor({
  kind,
  value,
  onChange,
  label,
  d,
}: {
  kind: Kind;
  value: Entry["value"];
  onChange: (v: Entry["value"]) => void;
  label: string;
  d: Design;
}) {
  const field = useRef<HTMLInputElement>(null);
  const [text, set] = useState(String(value));
  useEffect(() => set(String(value)), [value]);
  const isNumber = kind !== "color" && kind !== "family";
  const [min, max] = bounds[kind];
  const valid = (v: string) =>
    v.trim() !== "" &&
    !v.startsWith("$") &&
    valueOK(d, kind, isNumber ? Number(v) : v);
  return (
    <div className="tkValue">
      {kind === "color" && (
        <input
          type="color"
          aria-label={"Палітра · " + label}
          value={String(value)}
          onChange={(e) => {
            const v = e.target.value.toUpperCase();
            field.current?.setCustomValidity("");
            set(v);
            onChange(v);
          }}
        />
      )}
      <input
        ref={field}
        type={isNumber ? "number" : "text"}
        min={min}
        max={max}
        step={1}
        list={kind === "family" ? "tkFamilies" : undefined}
        aria-label={"Значення · " + label}
        aria-invalid={!valid(text)}
        value={text}
        onKeyDown={(e) => {
          if (e.key === "Enter" && valid(text)) e.currentTarget.blur();
        }}
        onBlur={(e) => {
          if (!e.target.form) set(String(value));
        }}
        onChange={(e) => {
          const v = e.target.value;
          if (e.target.form)
            e.target.setCustomValidity(
              valid(v) ? "" : "Перевірте значення токена",
            );
          set(v);
          if (valid(v)) onChange(isNumber ? Number(v) : v);
        }}
      />
      {unit(kind) && <span>{unit(kind)}</span>}
    </div>
  );
}
function Preview({ kind, value }: { kind: Kind; value: string | number }) {
  const n = Number(value);
  const Icon = icons[kind];
  return (
    <span
      className={"tkPreview " + kind}
      aria-hidden="true"
      style={
        kind === "color"
          ? { backgroundColor: String(value) }
          : kind === "radius"
            ? { borderRadius: Math.min(16, n), border: "1px solid" }
            : kind === "shadow"
              ? {
                  boxShadow: "0 2px " + n + "px #18191342",
                  background: "white",
                }
              : kind === "opacity"
                ? { background: "var(--ink)", opacity: n / 100 }
                : undefined
      }
    >
      {["font", "family", "weight", "tracking", "leading"].includes(kind) ? (
        <span
          style={{
            fontWeight: kind === "weight" ? n : 500,
            fontSize: kind === "font" ? Math.min(n, 19) : 16,
            fontFamily: kind === "family" ? String(value) : undefined,
            letterSpacing: kind === "tracking" ? n : 0,
          }}
        >
          Aa
        </span>
      ) : kind === "spacing" ? (
        <i style={{ width: Math.min(28, n) }} />
      ) : kind === "border" ? (
        <i style={{ height: n, width: 22 }} />
      ) : (
        !["radius", "color", "shadow", "opacity"].includes(kind) && <Icon />
      )}
    </span>
  );
}
export function Tokens({
  lib,
  d,
  save,
  theme = false,
}: {
  lib: Library;
  d: Design;
  save: Save;
  theme?: boolean;
}) {
  const [filter, choose] = useState<Kind | "all">("all"),
    [query, search] = useState(""),
    [opened, expand] = useState(""),
    [draft, write] = useState<Draft>(),
    [themeName, setTheme] = useState(""),
    [notice, warn] = useState(""),
    [deleting, confirm] = useState(""),
    [showTypes, toggle] = useState(false);
  const [lastBatch, remember] = useState<{ before: Design; after: Design }>();
  const [mode, view] = useState<Mode>("Список"),
    [tier, setTier] = useState<Level | "">("");
  const root = useRef<HTMLDivElement>(null);
  const entries = Object.entries(d.tokens);
  const links = reverseLinks(d);
  const needle = query.trim().toLowerCase();
  const matches = entries.filter(
    ([id, t]) =>
      (!tier || tokenLevel(d, id) === tier) &&
      [id, groups[t.kind], t.value, token(d, id)]
        .join(" ")
        .toLowerCase()
        .includes(needle),
  );
  const visible = matches.filter(
    ([, t]) => filter === "all" || filter === t.kind,
  );
  function focusList() {
    const main = root.current?.closest("main");
    if (main) main.scrollTop = 0;
  }
  function close() {
    write(undefined);
    warn("");
    confirm("");
  }
  function changeFilter(k: typeof filter) {
    choose(k);
    expand("");
    toggle(false);
    close();
    focusList();
  }
  function apply(next: Design) {
    try {
      checkDesign(next);
    } catch (e) {
      warn(e instanceof Error ? e.message : String(e));
      return false;
    }
    warn("");
    save(next);
    return true;
  }
  function patch(id: string, v?: string | number) {
    const next = structuredClone(d);
    if (theme) {
      if (v === undefined) delete next.themes[d.theme][id];
      else next.themes[d.theme][id] = v;
    } else if (v === undefined) delete next.tokens[id];
    else next.tokens[id].value = v;
    return apply(next);
  }
  function openToken(id: string) {
    close();
    view("Список");
    choose("all");
    search("");
    setTier("");
    expand(id);
    requestAnimationFrame(() =>
      Array.from(
        root.current?.querySelectorAll<HTMLElement>("[data-token]") ?? [],
      )
        .find((el) => el.dataset.token === id)
        ?.scrollIntoView({ block: "center" }),
    );
  }
  function start(kind: Kind, from?: string, copy = false) {
    close();
    expand("");
    focusList();
    let name = from ?? "";
    if (copy) {
      let suffix = 1;
      do {
        name = from + ".copy" + suffix++;
      } while (name in d.tokens);
    }
    view("Список");
    write({
      level: tier || "Primitive",
      kind,
      name,
      from,
      action: copy ? "copy" : from ? "rename" : "new",
      value: seeds[kind],
    });
  }
  function submit() {
    if (!draft) return;
    const id = draft.name.trim();
    if (!id || id in d.tokens) return;
    const next = draft.from
      ? renameToken(d, draft.from, id, draft.action === "copy")
      : {
          ...d,
          tokens: {
            ...d.tokens,
            [id]: { kind: draft.kind, value: draft.value, level: draft.level },
          },
        };
    if (!apply(next)) return;
    setTier("");
    choose(draft.kind);
    search("");
    close();
    expand(id);
    requestAnimationFrame(() =>
      Array.from(
        root.current?.querySelectorAll<HTMLElement>("[data-token]") ?? [],
      )
        .find((el) => el.dataset.token === id)
        ?.scrollIntoView({ block: "nearest" }),
    );
  }
  return (
    <div className="tokenStudio" ref={root}>
      <datalist id="tkFamilies">
        {builtins.map((f) => (
          <option key={f} value={f} />
        ))}
      </datalist>
      <div className="tkHead">
        <h2>
          {theme ? "Теми" : "Токени"} <small>{entries.length}</small>
        </h2>
        {mode !== "Шкала кольорів" && (
          <label className="tkSearch">
            <Search />
            <input
              type="search"
              aria-label="Пошук токенів"
              placeholder="Назва або значення"
              value={query}
              onChange={(e) => {
                search(e.target.value);
                expand("");
                confirm("");
                warn("");
              }}
            />
          </label>
        )}
        {!theme && (
          <button
            className="primary"
            onClick={() => start(filter === "all" ? "color" : filter)}
          >
            <Plus />
            Додати токен
          </button>
        )}
      </div>
      {!theme && lastBatch?.after === d && (
        <div className="tvTools tvReceipt">
          <span>Зміни застосовано до чернетки</span>
          <button
            onClick={() => {
              apply(lastBatch.before);
              remember(undefined);
              close();
            }}
          >
            <RotateCcw />
            Скасувати зміни
          </button>
        </div>
      )}
      {!theme && (
        <div className="tvModes">
          {modes.map((m) => (
            <button
              key={m}
              aria-pressed={mode === m}
              onClick={() => {
                close();
                view(m);
                focusList();
              }}
            >
              {m}
            </button>
          ))}
          {mode !== "Шкала кольорів" && (
            <select
              aria-label="Фільтр рівня"
              value={tier}
              onChange={(e) => setTier(e.target.value as Level | "")}
            >
              <option value="">Усі рівні</option>
              {levels.map((l) => (
                <option key={l}>{l}</option>
              ))}
            </select>
          )}
        </div>
      )}
      {theme && (
        <div className="dsRow tkTheme">
          <label>
            Тема{" "}
            <select
              aria-label="Тема"
              value={d.theme}
              onChange={(e) => {
                close();
                apply({ ...d, theme: e.target.value });
              }}
            >
              {Object.keys(d.themes).map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
          </label>
          <label>
            Щільність{" "}
            <select
              value={d.density}
              onChange={(e) => apply({ ...d, density: e.target.value })}
            >
              {["Compact", "Default", "Comfortable", "Touch"].map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
          </label>
          <input
            placeholder="Назва теми"
            value={themeName}
            onChange={(e) => setTheme(e.target.value)}
          />
          <button
            disabled={!themeName.trim() || themeName.trim() in d.themes}
            onClick={() => {
              const n = themeName.trim();
              apply({
                ...d,
                theme: n,
                themes: { ...d.themes, [n]: { ...d.themes[d.theme] } },
              });
              setTheme("");
            }}
          >
            Дублювати тему
          </button>
        </div>
      )}
      {draft && (
        <form
          className="tkForm"
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
        >
          <div className="tkLine">
            <strong>
              {draft.action === "new"
                ? "Новий токен"
                : draft.action === "copy"
                  ? "Копія · " + draft.from
                  : "Перейменувати · " + draft.from}
            </strong>
            <button type="button" aria-label="Закрити форму" onClick={close}>
              <X />
            </button>
          </div>
          {draft.action === "new" && (
            <div className="tkOptions">
              {categories.map((k) => (
                <button
                  type="button"
                  key={k}
                  aria-pressed={draft.kind === k}
                  onClick={() => write({ ...draft, kind: k, value: seeds[k] })}
                >
                  {groups[k]}
                </button>
              ))}
            </div>
          )}
          <div className="tkLine">
            <input
              autoFocus
              required
              placeholder="Назва токена"
              aria-label="Назва токена"
              value={draft.name}
              onChange={(e) => write({ ...draft, name: e.target.value })}
            />
            {draft.action === "new" && (
              <>
                <select
                  aria-label="Рівень нового токена"
                  value={draft.level}
                  onChange={(e) =>
                    write({
                      ...draft,
                      level: e.target.value as Level,
                      value: seeds[draft.kind],
                    })
                  }
                >
                  {levels.map((l) => (
                    <option key={l}>{l}</option>
                  ))}
                </select>
                {draft.level !== "Primitive" && (
                  <select
                    aria-label="Джерело нового токена"
                    value={
                      String(draft.value).startsWith("$") ? draft.value : ""
                    }
                    onChange={(e) =>
                      write({
                        ...draft,
                        value: e.target.value || seeds[draft.kind],
                      })
                    }
                  >
                    <option value="">Власне значення</option>
                    {entries
                      .filter(
                        ([k, t]) =>
                          t.kind === draft.kind &&
                          canReference(draft.level, tokenLevel(d, k)),
                      )
                      .map(([k]) => (
                        <option key={k} value={"$" + k}>
                          {k}
                        </option>
                      ))}
                  </select>
                )}
              </>
            )}
            {draft.action === "new" && !String(draft.value).startsWith("$") && (
              <Editor
                key={draft.kind}
                label="Новий токен"
                kind={draft.kind}
                d={d}
                value={draft.value}
                onChange={(value) => write({ ...draft, value })}
              />
            )}
            <button
              type="submit"
              className="primary"
              disabled={!draft.name.trim() || draft.name.trim() in d.tokens}
            >
              <Check />
              {draft.action === "new" ? "Створити" : "Зберегти"}
            </button>
          </div>
          {draft.name.trim() in d.tokens &&
            draft.name.trim() !== draft.from && (
              <small>Ця назва вже зайнята</small>
            )}
        </form>
      )}
      {notice && (
        <p className="dsError" role="status">
          {notice}
        </p>
      )}
      {mode !== "Список" ? (
        <TokenViews
          key={mode}
          mode={mode}
          ids={matches.map(([k]) => k)}
          focus={opened}
          open={openToken}
          d={d}
          lib={lib}
          apply={(next) => {
            if (!apply(next)) return false;
            remember({ before: d, after: next });
            return true;
          }}
          captions={captions}
        />
      ) : (
        <div className="tkBody">
          <button
            className="tkToggle"
            aria-expanded={showTypes}
            onClick={() => toggle(!showTypes)}
          >
            {filter === "all" ? "Усі типи" : groups[filter]} · {visible.length}
            <ChevronDown />
          </button>
          <div className="tkTypes" data-open={showTypes}>
            {(["all", ...categories] as const).map((k) => {
              const Icon = k === "all" ? LayoutList : icons[k];
              const count =
                k === "all"
                  ? matches.length
                  : matches.filter(([, t]) => t.kind === k).length;
              return (
                <button
                  key={k}
                  aria-label={k === "all" ? "Усі типи" : groups[k]}
                  aria-pressed={filter === k}
                  onClick={() => changeFilter(k)}
                >
                  <Icon />
                  {k === "all" ? "Усі типи" : groups[k]}
                  <small>{count}</small>
                </button>
              );
            })}
          </div>
          <div className="tkList">
            {!visible.length && (
              <div className="tkEmpty">
                {needle ? "Збігів немає" : "У цій категорії ще немає токенів"}
                {needle ? (
                  <button
                    onClick={() => {
                      search("");
                      changeFilter("all");
                    }}
                  >
                    Очистити пошук
                  </button>
                ) : (
                  !theme && (
                    <button
                      onClick={() => start(filter === "all" ? "color" : filter)}
                    >
                      <Plus />
                      Створити токен
                    </button>
                  )
                )}
              </div>
            )}
            {categories.map((kind) => {
              const rows = visible.filter(([, t]) => t.kind === kind);
              if (!rows.length) return null;
              return (
                <section key={kind}>
                  <div className="tkTitle">
                    {groups[kind]} · {rows.length}
                    {!theme && (
                      <button
                        aria-label={"Додати · " + groups[kind]}
                        onClick={() => start(kind)}
                      >
                        <Plus />
                      </button>
                    )}
                  </div>
                  {rows.map(([id, t]) => {
                    const override = d.themes[d.theme][id],
                      v = theme ? (override ?? t.value) : t.value;
                    const resolved = token(d, id),
                      alias = typeof v === "string" && v.startsWith("$");
                    const info = usage(lib, d, id, links),
                      open = opened === id;
                    const blocked =
                      id === "mobile" ||
                      !!(
                        info.related.length ||
                        info.direct.length ||
                        info.overrides.length
                      );
                    const other = !open
                      ? []
                      : entries.filter(
                          ([k, t]) =>
                            t.kind === kind &&
                            k !== id &&
                            (!d.tokens[id].level ||
                              canReference(
                                d.tokens[id].level!,
                                tokenLevel(d, k),
                              )) &&
                            (v === "$" + k || !info.related.includes(k)),
                        );
                    return (
                      <article key={id} data-token={id} data-active={open}>
                        <div className="tkRow">
                          <button
                            className="tkName"
                            aria-label={"Деталі · " + id}
                            aria-expanded={open}
                            onClick={() => {
                              close();
                              expand(open ? "" : id);
                            }}
                          >
                            <Preview kind={kind} value={resolved} />
                            <span>
                              {id}
                              <small className="tvTier">
                                {tokenLevel(d, id)}
                              </small>
                              {(alias ||
                                (!theme && override !== undefined)) && (
                                <small>
                                  {alias
                                    ? "↳ " + String(v).slice(1)
                                    : d.theme + " · " + resolved}
                                </small>
                              )}
                            </span>
                          </button>
                          {alias ? (
                            <button
                              className="tkAlias"
                              title={"Джерело · " + id}
                              onClick={() => expand(id)}
                            >
                              <Link2 />
                              {resolved}
                              {unit(kind)}
                            </button>
                          ) : (
                            <Editor
                              label={id}
                              kind={kind}
                              value={v}
                              d={d}
                              onChange={(value) => patch(id, value)}
                            />
                          )}
                          <button
                            className="tkCount"
                            title="Використання та дії"
                            aria-label={"Використання · " + id}
                            aria-expanded={open}
                            onClick={() => {
                              close();
                              expand(open ? "" : id);
                            }}
                          >
                            <Layers />
                            {info.all.length}
                            <ChevronDown />
                          </button>
                        </div>
                        {open && (
                          <div className="tkDetail">
                            <div className="tkLine">
                              {!theme && (
                                <>
                                  <label>
                                    Рівень
                                    <select
                                      aria-label={"Рівень · " + id}
                                      value={t.level ?? ""}
                                      onChange={(e) =>
                                        apply({
                                          ...d,
                                          tokens: {
                                            ...d.tokens,
                                            [id]: {
                                              ...t,
                                              level: (e.target.value ||
                                                undefined) as Level | undefined,
                                            },
                                          },
                                        })
                                      }
                                    >
                                      <option value="">
                                        Авто · {tokenLevel(d, id)}
                                      </option>
                                      {levels.map((l) => (
                                        <option key={l}>{l}</option>
                                      ))}
                                    </select>
                                  </label>
                                  {tokenLevel(d, id) !== "Component" && (
                                    <button
                                      onClick={() => {
                                        close();
                                        focusList();
                                        expand("");
                                        write({
                                          action: "new",
                                          name: "",
                                          kind,
                                          level:
                                            tokenLevel(d, id) === "Primitive"
                                              ? "Semantic"
                                              : "Component",
                                          value: "$" + id,
                                        });
                                      }}
                                    >
                                      <Plus />
                                      Створити{" "}
                                      {tokenLevel(d, id) === "Primitive"
                                        ? "Semantic"
                                        : "Component"}
                                    </button>
                                  )}
                                  <button
                                    onClick={() => {
                                      view("Дерево");
                                      focusList();
                                    }}
                                  >
                                    Показати дерево
                                  </button>
                                </>
                              )}
                              <label>
                                Джерело{" "}
                                <select
                                  aria-label={"Джерело · " + id}
                                  value={alias ? v : ""}
                                  onChange={(e) =>
                                    patch(id, e.target.value || resolved)
                                  }
                                >
                                  <option value="">Власне значення</option>
                                  {other.map(([k]) => (
                                    <option key={k} value={"$" + k}>
                                      {k}
                                    </option>
                                  ))}
                                </select>
                              </label>
                              {theme ? (
                                <button
                                  disabled={override === undefined}
                                  onClick={() => patch(id)}
                                >
                                  <RotateCcw />
                                  Скинути
                                </button>
                              ) : (
                                <>
                                  <button
                                    title="Перейменувати"
                                    aria-label={"Перейменувати · " + id}
                                    disabled={id === "mobile"}
                                    onClick={() => start(kind, id)}
                                  >
                                    <Pencil />
                                  </button>
                                  <button
                                    title="Дублювати"
                                    aria-label={"Дублювати · " + id}
                                    onClick={() => start(kind, id, true)}
                                  >
                                    <Copy />
                                  </button>
                                  <button
                                    title={
                                      blocked
                                        ? "Спочатку зніміть прив’язки та перевизначення в темах"
                                        : "Видалити"
                                    }
                                    aria-label={"Видалити · " + id}
                                    disabled={blocked}
                                    onClick={() => confirm(id)}
                                  >
                                    <Trash2 />
                                  </button>
                                </>
                              )}
                            </div>
                            {deleting === id && !blocked && (
                              <div className="tkLine">
                                Видалити {id}?
                                <button
                                  onClick={() => {
                                    if (patch(id)) {
                                      expand("");
                                      close();
                                    }
                                  }}
                                >
                                  Так, видалити
                                </button>
                                <button onClick={close}>Скасувати</button>
                              </div>
                            )}
                            <p>
                              Компоненти ·{" "}
                              {info.direct
                                .map((n) => title(lib, n))
                                .join(", ") || "немає прямих прив’язок"}
                            </p>
                            {info.all.length > info.direct.length && (
                              <p>
                                Через вкладення ·{" "}
                                {info.all
                                  .slice(info.direct.length)
                                  .map((n) => title(lib, n))
                                  .join(", ")}
                              </p>
                            )}
                            {!!info.related.length && (
                              <p>Залежні токени · {info.related.join(", ")}</p>
                            )}
                            {!!info.overrides.length && (
                              <p>
                                Значення в темах · {info.overrides.join(", ")}
                              </p>
                            )}
                            {id === "mobile" && (
                              <p>
                                Системна точка переходу для мобільної версії
                              </p>
                            )}
                            {!theme && Object.values(kinds).includes(kind) && (
                              <details>
                                <summary>Прив’язати до компонентів</summary>
                                <Bind d={d} lib={lib} id={id} save={apply} />
                              </details>
                            )}
                          </div>
                        )}
                      </article>
                    );
                  })}
                </section>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
