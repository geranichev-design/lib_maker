import { useState } from "react";
import {
  available,
  makePart,
  emptyLayout,
  type Name,
  type Part,
  type Library,
} from "../../packages/sdk/model";
import { UI } from "../../packages/sdk";
import type { Tools } from "./System";
function part(ref: Part["ref"], text: string, extra: Partial<Part> = {}): Part {
  return { ...makePart(ref), text, ...extra };
}
const patterns = [
  {
    name: "Пошук",
    row: true,
    items: () => [
      part("Input", "Пошук…", {
        fill: true,
        event: "query",
        trigger: "change",
      }),
      part("Button", "Знайти", { event: "search" }),
    ],
  },
  {
    name: "Підписка",
    items: () => [
      part("Text", "Підписка на оновлення", { prop: "headline" }),
      part("Input", "Електронна пошта", {
        fill: true,
        trigger: "change",
        event: "email",
      }),
      part("Checkbox", "Згоден на отримання листів"),
      part("Button", "Підписатися", { event: "subscribe", fill: true }),
    ],
  },
  {
    name: "Налаштування",
    items: () => [
      part("Text", "Сповіщення", { prop: "title" }),
      part("Switch", "Отримувати сповіщення", {
        trigger: "change",
        event: "notifications",
      }),
      part("Select", "Частота"),
      part("Button", "Зберегти", { event: "save" }),
    ],
  },
  {
    name: "Підтвердження",
    items: () => {
      const text = part("Text", "Дія потребує підтвердження", {
        prop: "message",
        hidden: true,
      });
      return [
        part("Button", "Показати деталі", {
          target: text.key,
          action: "toggle",
          variant: "Outline",
        }),
        text,
        part("Button", "Підтвердити", { event: "confirm" }),
      ];
    },
  },
  {
    name: "Панель керування",
    items: () => [
      part("Text", "Огляд команди", { prop: "title" }),
      part("Card", ""),
      part("Table", ""),
      part("Modal", "Додати учасника"),
    ],
  },
];
export function Patterns({
  tools,
  done,
}: {
  tools: Tools;
  done: (n: Name) => void;
}) {
  const [index, pick] = useState(0),
    [label, write] = useState("");
  const { lib, edit } = tools;
  const id: Name = "Card_template";
  const pattern = patterns[index];
  const parts = pattern.items();
  const missing = parts.some((p) => p.ref !== "Text" && !lib[p.ref]);
  const name = label.trim() || pattern.name;
  const component = {
    label: name,
    color: lib.Button?.color ?? "#6546E8",
    px: 20,
    py: 20,
    font: 14,
    radius: 14,
    layout: {
      ...emptyLayout(),
      direction: pattern.row ? ("row" as const) : ("column" as const),
      collapse: true,
      parts,
    },
  };
  return (
    <>
      <div className="dsRow">
        {patterns.map((p, i) => (
          <button
            className={i === index ? "primary" : ""}
            key={p.name}
            onClick={() => pick(i)}
          >
            {p.name}
          </button>
        ))}
      </div>
      {missing ? (
        <p>Шаблон посилається на видалений компонент.</p>
      ) : (
        <div className="dsSample">
          <UI name={id} lib={{ ...lib, [id]: component }} />
        </div>
      )}
      <div className="dsRow">
        <input
          value={label}
          maxLength={60}
          placeholder={pattern.name}
          onChange={(e) => write(e.target.value)}
        />
        <button
          className="primary"
          disabled={missing || !available(lib, name)}
          onClick={() => {
            const key: Name = `Card_${crypto.randomUUID()}`;
            edit({ ...lib, [key]: component });
            done(key);
          }}
        >
          Додати до складених
        </button>
      </div>
      {!available(lib, name) && <p>Виберіть унікальну назву.</p>}
    </>
  );
}
