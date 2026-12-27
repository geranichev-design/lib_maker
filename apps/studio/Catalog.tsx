import { useRef, useEffect, useState } from "react";
import { Search, X, Grid2X2 } from "lucide-react";
import {
  type Library,
  type Name,
  type Base,
  base,
  compound,
  visibleKeys,
  title,
} from "../../packages/sdk/model";
import { UI, stateMap } from "../../packages/sdk";
const uk: Record<Base, string> = {
  Button: "Кнопка",
  IconButton: "Кнопка з іконкою",
  Input: "Поле вводу",
  Select: "Список вибору",
  Dropdown: "Випадне меню",
  Checkbox: "Прапорець",
  RadioButton: "Радіокнопка",
  Switch: "Перемикач",
  Icon: "Іконка",
  Avatar: "Аватар",
  Badge: "Мітка",
  Label: "Підпис",
  Tooltip: "Підказка",
  Spinner: "Індикатор завантаження",
  Divider: "Розділювач",
  Textarea: "Багаторядкове поле",
  Slider: "Повзунок",
  Progress: "Індикатор прогресу",
  Link: "Посилання",
  Typography: "Текст",
  Card: "Картка",
  Form: "Форма",
  Table: "Таблиця",
  Modal: "Модальне вікно",
};
export const matchName = (lib: Library, id: Name, q: string) =>
  [title(lib, id), base(id), uk[base(id)]]
    .join(" ")
    .toLowerCase()
    .replace(/\s/g, "")
    .includes(q.toLowerCase().replace(/\s/g, ""));
export function plateNumber(lib: Library, id: Name) {
  const group = visibleKeys(lib).filter((n) => compound(n) === compound(id));
  if (!group.includes(id)) return "—";
  return String(group.indexOf(id) + 1).padStart(2, "0");
}
export function Catalog({
  lib,
  close,
  choose,
}: {
  lib: Library;
  close: () => void;
  choose: (n: Name) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [query, search] = useState(""),
    [group, set] = useState(0);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  const all = visibleKeys(lib);
  const items = all.filter(
    (n) => Number(compound(n)) === group && matchName(lib, n, query),
  );
  return (
    <dialog
      ref={ref}
      className="catalogWindow"
      aria-label="Каталог компонентів"
      onCancel={close}
    >
      <header>
        <Grid2X2 />
        Каталог компонентів
        <div className="spacer" />
        <button aria-label="Закрити каталог" onClick={close}>
          <X />
        </button>
      </header>
      <div className="tabs">
        {["Базові", "Складені"].map((label, i) => (
          <button
            className={group === i ? "on" : ""}
            key={label}
            onClick={() => {
              set(i);
              search("");
            }}
          >
            {label} · {all.filter((n) => Number(compound(n)) === i).length}
          </button>
        ))}
        <label className="search">
          <Search />
          <input
            placeholder="Назва або тип"
            value={query}
            onChange={(e) => search(e.target.value)}
          />
        </label>
      </div>
      <div className={"libraryGrid" + (group ? " composites" : "")}>
        {items.map((n) => (
          <article key={n} data-plate={plateNumber(lib, n)}>
            <div inert className="catalogSample">
              <UI name={n} lib={lib} />
            </div>
            <strong>{title(lib, n)}</strong>
            <small>
              {uk[base(n)]} ·{" "}
              {lib[n].layout
                ? 4
                : new Set([
                    ...stateMap[base(n)],
                    ...Object.keys(lib.$design?.rules[n] ?? {})
                      .filter((k) => k.startsWith("s:"))
                      .map((k) => k.slice(2)),
                  ]).size}{" "}
              ст.
            </small>
            <button
              aria-label={"Відкрити " + title(lib, n)}
              onClick={() => {
                choose(n);
                close();
              }}
            />
          </article>
        ))}
        {!items.length && <p>Немає збігів у цій групі.</p>}
      </div>
    </dialog>
  );
}
