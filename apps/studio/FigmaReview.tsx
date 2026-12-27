import { useState } from "react";
import {
  base,
  keys,
  names,
  title,
  type Library,
  type Name,
} from "../../packages/sdk/model";
import { resolve } from "../../packages/sdk/design";
import { diff, merge, type Item, type readSource } from "./figmaSync";
import { captions } from "./Tokens";
import "./figmaSync.css";

type Review = ReturnType<typeof readSource>;
export function FigmaReview({
  lib,
  review,
  apply,
}: {
  lib: Library;
  review: Review;
  apply: (l: Library, n: Name) => void;
}) {
  const [rows, set] = useState(review.items),
    [selected, pick] = useState(
      () =>
        new Set(
          review.items
            .filter((r) =>
              ["Новий", "Оновлено", "Конфлікт"].includes(diff(lib, r).status),
            )
            .map((r) => r.key),
        ),
    );
  const [choices, choose] = useState<Record<string, string>>({}),
    [filter, show] = useState(""),
    [query, search] = useState(""),
    [error, warn] = useState("");
  const list = rows.map((row) => ({ row, ...diff(lib, row) }));
  const visible = list.filter(
    ({ row, status }) =>
      (!filter || filter === row.category || filter === status) &&
      row.label.toLowerCase().includes(query.toLowerCase()),
  );
  const pending = list.filter(
    ({ row, fields }) =>
      selected.has(row.key) &&
      fields.some(
        (f) => f.conflict && !choices[JSON.stringify([row.key, f.field])],
      ),
  ).length;
  function toggle(items: Item[], checked: boolean) {
    const next = new Set(selected);
    for (const row of items)
      if (checked) next.add(row.key);
      else next.delete(row.key);
    pick(next);
    warn("");
  }
  function target(row: Item, id: string) {
    set(rows.map((r) => (r.group === row.group ? { ...r, target: id } : r)));
    choose(
      Object.fromEntries(
        Object.entries(choices).filter(
          ([k]) =>
            !rows.some(
              (r) => r.group === row.group && r.key === JSON.parse(k)[0],
            ),
        ),
      ),
    );
    warn("");
  }
  function commit() {
    try {
      const { next, focus } = merge(
        lib,
        rows.filter((r) => selected.has(r.key)),
        review.version,
        choices,
      );
      apply(next, focus ?? keys(next)[0] ?? "Button");
    } catch (e) {
      warn(e instanceof Error ? e.message : String(e));
    }
  }
  return (
    <div className="fgReview">
      <div className="fgFilters">
        <input
          type="search"
          placeholder="Пошук у Figma"
          value={query}
          onChange={(e) => search(e.target.value)}
        />
        <select
          aria-label="Фільтр змін"
          value={filter}
          onChange={(e) => show(e.target.value)}
        >
          <option value="">Усі · {rows.length}</option>
          {[...new Set(list.flatMap((i) => [i.row.category, i.status]))].map(
            (k) => (
              <option key={k}>{k}</option>
            ),
          )}
        </select>
        <button
          onClick={() =>
            toggle(
              visible.map((i) => i.row),
              true,
            )
          }
        >
          Вибрати видимі
        </button>
        <button onClick={() => toggle(rows, false)}>Зняти вибір</button>
      </div>
      <small>
        Версія Figma · {review.version} · Вибрано {selected.size} із{" "}
        {rows.length}
      </small>
      {!!review.warnings.length && (
        <details>
          <summary>Пропущено · {review.warnings.length}</summary>
          {review.warnings.map((s) => (
            <p key={s}>{s}</p>
          ))}
        </details>
      )}
      {!!review.missing.length && (
        <details>
          <summary>Відсутні у вибірці · {review.missing.length}</summary>Prism
          залишить ці елементи без змін. {review.missing.join(", ")}
        </details>
      )}
      {!visible.length && <p>Немає відповідних елементів</p>}
      {visible.map(({ row: r, status, fields, before }) => {
        const id = r.target as Name;
        return (
          <article key={r.key} data-status={status}>
            <label>
              <input
                type="checkbox"
                checked={selected.has(r.key)}
                onChange={(e) => toggle([r], e.target.checked)}
              />
              <b>{r.label}</b>
              <small>
                {r.category} · {status}
              </small>
            </label>
            <details open={status === "Конфлікт" || rows.length === 1}>
              <summary>
                {r.component
                  ? lib[id]
                    ? title(lib, id)
                    : "Новий · " + base(id)
                  : r.text
                    ? r.label
                    : r.target}{" "}
                · Змінено полів · {fields.filter((f) => f.remoteChanged).length}
              </summary>
              {before && (
                <small>Попередня синхронізація · {before.version}</small>
              )}
              {r.component && (
                <div className="fgTarget">
                  <select
                    aria-label={"Компонент Prism · " + r.label}
                    value={lib[id] ? id : "new:" + base(id)}
                    onChange={(e) =>
                      target(
                        r,
                        e.target.value.startsWith("new:")
                          ? e.target.value.slice(4) + "_" + crypto.randomUUID()
                          : e.target.value,
                      )
                    }
                  >
                    <optgroup label="Оновити">
                      {keys(lib).map((n) => (
                        <option key={n} value={n}>
                          {title(lib, n)}
                        </option>
                      ))}
                    </optgroup>
                    <optgroup label="Створити з шаблону">
                      {names.map((n) => (
                        <option key={n} value={"new:" + n}>
                          Новий · {n}
                        </option>
                      ))}
                    </optgroup>
                  </select>
                  {lib[id] && (
                    <a
                      download="prism-style.json"
                      href={
                        "data:application/json;charset=utf-8," +
                        encodeURIComponent(
                          JSON.stringify({
                            name: title(lib, id),
                            ...resolve(lib, id),
                            color:
                              resolve(lib, id).background ??
                              resolve(lib, id).color,
                          }),
                        )
                      }
                    >
                      Експорт стилю у Figma
                    </a>
                  )}
                </div>
              )}
              {fields.map((f) => {
                const key = JSON.stringify([r.key, f.field]);
                return (
                  <div className="fgField" key={key}>
                    <span>{captions[f.field] ?? f.field}</span>
                    <code>
                      {f.here ?? "—"} → {f.incoming}
                    </code>
                    {f.conflict ? (
                      <select
                        aria-label={"Конфлікт · " + r.label + " · " + f.field}
                        value={choices[key] ?? ""}
                        onChange={(e) =>
                          choose({ ...choices, [key]: e.target.value })
                        }
                      >
                        <option value="">Виберіть джерело</option>
                        <option value="local">Залишити Prism</option>
                        <option value="remote">Взяти Figma</option>
                      </select>
                    ) : (
                      <small>
                        {f.remoteChanged
                          ? "Figma"
                          : f.localChanged
                            ? "Залишиться Prism"
                            : "Без змін"}
                      </small>
                    )}
                  </div>
                );
              })}
            </details>
          </article>
        );
      })}
      <footer>
        {error && <div className="dsError">{error}</div>}
        {pending > 0 && <small>Невирішені конфлікти · {pending}</small>}
        <button
          className="primary"
          disabled={!selected.size || !!pending}
          onClick={commit}
        >
          Застосувати до чернетки
        </button>
      </footer>
    </div>
  );
}
