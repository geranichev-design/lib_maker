import { useState } from "react";
import {
  ArrowUp,
  ArrowDown,
  GripVertical,
  Trash2,
  Plus,
  Copy,
} from "lucide-react";
import {
  base,
  title,
  visibleKeys,
  affected,
  makePart,
  graphOK,
  type Name,
  type Library,
  type Layout,
  type Part,
  emptyLayout,
  childrenOf,
} from "../../packages/sdk/model";
import { UI, stateMap, variants } from "../../packages/sdk";
export function Builder({
  lib,
  id,
  update,
  gapControl,
  compact = false,
  initialPart = "",
}: {
  gapControl: React.ReactNode;
  compact?: boolean;
  initialPart?: string;
  lib: Library;
  id: Name;
  update: (layout: Layout) => void;
}) {
  const [selected, pick] = useState(initialPart),
    [error, warn] = useState("");
  const layout = lib[id].layout;
  if (!layout)
    return (
      <div className="paper">
        <h3>Створити власну структуру</h3>
        <p>
          Вбудована логіка цього компонента заміниться статичним макетом із його
          вкладених елементів. Зміни можна скасувати. Щоб зберегти оригінал,
          спершу створіть дублікат.
        </p>
        <button
          className="primary"
          onClick={() =>
            update({
              ...emptyLayout(),
              parts: childrenOf(lib, id).map(makePart),
            })
          }
        >
          Перетворити на макет
        </button>
      </div>
    );
  const { parts } = layout;
  const blocked = affected([id], lib);
  const index = Math.max(
    0,
    parts.findIndex((p) => p.key === selected),
  );
  const part = parts[index];
  const label = (ref: Part["ref"]) =>
    ref === "Text" ? "Текст" : title(lib, ref);
  function commit(changes: Partial<Layout>) {
    const next = { ...layout!, ...changes };
    if (!graphOK({ ...lib, [id]: { ...lib[id], layout: next } })) {
      warn("Це вкладення створить цикл або завеликий макет.");
      return;
    }
    warn("");
    update(next);
  }
  function add(p: Part) {
    commit({ parts: [...parts, p] });
    pick(p.key);
  }
  function move(from: number, to: number) {
    if (from < 0 || to < 0 || !parts[from] || !parts[to] || from === to) return;
    const next = [...parts];
    next.splice(to, 0, ...next.splice(from, 1));
    commit({ parts: next });
    pick(parts[from].key);
  }
  function change(patch: Partial<Part>) {
    commit({
      parts: parts.map((p, i) => (i === index ? { ...p, ...patch } : p)),
    });
  }
  const scopes = Object.keys(
    part && part.ref !== "Text" ? (lib.$design?.rules[part.ref] ?? {}) : {},
  );
  const kind = part && part.ref !== "Text" ? base(part.ref) : null;
  return (
    <div className="builder">
      {!compact && (
        <>
          <div className="cap">
            Попередній перегляд<small>{parts.length} елем.</small>
          </div>
          <div className="paper live">
            {parts.length ? (
              <UI
                name={id}
                lib={lib}
                canvas={{
                  selected: part?.key,
                  select: pick,
                  drop: (a, b) =>
                    move(
                      parts.findIndex((p) => p.key === a),
                      parts.findIndex((p) => p.key === b),
                    ),
                }}
              />
            ) : (
              <p>Додайте перший елемент із палітри нижче.</p>
            )}
          </div>
        </>
      )}
      <div className="paper toolbox">
        <h3>Додати елемент</h3>
        <div className="palette">
          {(
            [
              "Text",
              ...visibleKeys(lib).filter((n) => !blocked.includes(n)),
            ] as Part["ref"][]
          ).map((ref) => (
            <button key={ref} onClick={() => add(makePart(ref))}>
              <Plus />
              {label(ref)}
            </button>
          ))}
        </div>
        {error && <p role="status">{error}</p>}
        <div className="flow">
          <label>
            Напрям
            <select
              value={layout.direction}
              onChange={(e) =>
                commit({ direction: e.target.value as Layout["direction"] })
              }
            >
              <option value="column">Вертикально</option>
              <option value="row">Горизонтально</option>
            </select>
          </label>
          <label>
            Вирівнювання
            <select
              value={layout.align}
              onChange={(e) =>
                commit({ align: e.target.value as Layout["align"] })
              }
            >
              <option value="start">Початок</option>
              <option value="center">По центру</option>
              <option value="end">Кінець</option>
              <option value="stretch">Розтягнути</option>
            </select>
          </label>
          <label>
            Розподіл простору
            <select
              value={layout.justify ?? "start"}
              onChange={(e) =>
                commit({ justify: e.target.value as Layout["justify"] })
              }
            >
              <option value="start">На початку</option>
              <option value="center">По центру</option>
              <option value="end">Наприкінці</option>
              <option value="space-between">Між елементами</option>
              <option value="space-around">Навколо</option>
              <option value="space-evenly">Рівномірно</option>
            </select>
          </label>
          {gapControl}
        </div>
        <div className="flow">
          <label>
            Колонки Grid
            <input
              type="number"
              min={0}
              max={12}
              value={layout.columns ?? 0}
              onChange={(e) =>
                commit({
                  columns: Math.min(
                    12,
                    Math.max(0, Math.round(+e.target.value)),
                  ),
                })
              }
            />
          </label>
          <label>
            <input
              type="checkbox"
              checked={!!layout.clip}
              onChange={(e) => commit({ clip: e.target.checked })}
            />
            Обрізати
          </label>
          <label>
            <input
              type="checkbox"
              checked={!!layout.collapse}
              onChange={(e) => commit({ collapse: e.target.checked })}
            />
            Стовпець на мобільному
          </label>
        </div>
        <h3>Структура</h3>
        {parts.map((p, i) => (
          <div
            key={p.key}
            className={"layer " + (i === index ? "chosen" : "")}
            draggable
            onDragStart={(e) => e.dataTransfer.setData("text/prism", p.key)}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              move(
                parts.findIndex(
                  (q) => q.key === e.dataTransfer.getData("text/prism"),
                ),
                i,
              );
            }}
          >
            <GripVertical />
            <button className="layerTitle" onClick={() => pick(p.key)}>
              {label(p.ref)} {p.text && <small>{p.text}</small>}
            </button>
            <button title="Вище" disabled={!i} onClick={() => move(i, i - 1)}>
              <ArrowUp />
            </button>
            <button
              title="Нижче"
              disabled={i === parts.length - 1}
              onClick={() => move(i, i + 1)}
            >
              <ArrowDown />
            </button>
            <button
              title="Копіювати елемент"
              onClick={() => add({ ...p, key: crypto.randomUUID() })}
            >
              <Copy />
            </button>
            <button
              title="Прибрати з макета"
              onClick={() =>
                commit({ parts: parts.filter((q) => q.key !== p.key) })
              }
            >
              <Trash2 />
            </button>
          </div>
        ))}
        {part && (
          <div className="local">
            <h3>{label(part.ref)} · властивості в макеті</h3>
            {(!kind ||
              [
                "Button",
                "Select",
                "Input",
                "Checkbox",
                "Switch",
                "Modal",
                "Dropdown",
                "IconButton",
                "RadioButton",
                "Label",
                "Avatar",
                "Badge",
                "Typography",
                "Divider",
                "Tooltip",
                "Link",
                "Textarea",
                "Spinner",
                "Icon",
                "Slider",
                "Progress",
              ].includes(kind)) && (
              <label>
                {kind === "Input" || kind === "Select" || kind === "Textarea"
                  ? "Підказка"
                  : "Текст елемента"}
                <input
                  maxLength={300}
                  value={part.text}
                  placeholder="За замовчуванням"
                  onChange={(e) => change({ text: e.target.value })}
                />
              </label>
            )}
            {part.ref === "Text" && (
              <label>
                Стиль тексту
                <select
                  value={part.textStyle ?? ""}
                  onChange={(e) =>
                    change({ textStyle: e.target.value || undefined })
                  }
                >
                  <option value="">Успадкувати</option>
                  {Object.entries(lib.$design?.textStyles ?? {}).map(
                    ([id, t]) => (
                      <option key={id} value={id}>
                        {t.name}
                      </option>
                    ),
                  )}
                </select>
              </label>
            )}
            {kind === "Button" && (
              <>
                <label>
                  Розмір
                  <select
                    value={part.size ?? "M"}
                    onChange={(e) =>
                      change({ size: e.target.value as Part["size"] })
                    }
                  >
                    {["XS", "S", "M", "L", "XL"].map((k) => (
                      <option key={k}>{k}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Іконка
                  <select
                    value={part.iconPosition ?? ""}
                    onChange={(e) =>
                      change({
                        iconPosition:
                          (e.target.value as Part["iconPosition"]) || undefined,
                      })
                    }
                  >
                    <option value="">Авто</option>
                    <option value="none">Без іконки</option>
                    <option value="left">Зліва</option>
                    <option value="right">Справа</option>
                    <option value="only">Лише іконка</option>
                  </select>
                </label>
              </>
            )}
            {(kind === "Button" ||
              kind === "IconButton" ||
              scopes.some((k) => k.startsWith("v:"))) && (
              <label>
                Варіант кнопки
                <select
                  value={part.variant}
                  onChange={(e) => change({ variant: e.target.value })}
                >
                  {[
                    ...new Set([
                      ...(["Button", "IconButton"].includes(kind!)
                        ? variants
                        : ["Primary"]),
                      ...scopes
                        .filter((k) => k.startsWith("v:"))
                        .map((k) => k.slice(2)),
                    ]),
                  ].map((v) => (
                    <option key={v}>{v}</option>
                  ))}
                </select>
              </label>
            )}
            {part.ref !== "Text" && kind && (
              <label>
                Стан елемента
                <select
                  value={part.state}
                  onChange={(e) => change({ state: e.target.value })}
                >
                  {[
                    ...new Set([
                      ...(lib[part.ref].layout
                        ? ["Default", "Hover", "Focus", "Disabled"]
                        : stateMap[kind]),
                      ...scopes
                        .filter((k) => k.startsWith("s:"))
                        .map((k) => k.slice(2)),
                    ]),
                  ].map((v) => (
                    <option key={v}>{v}</option>
                  ))}
                </select>
              </label>
            )}
            <label>
              <input
                type="checkbox"
                checked={part.fill}
                onChange={(e) => change({ fill: e.target.checked })}
              />{" "}
              Заповнити ширину
            </label>
            <details className="advanced">
              <summary>Розміри та позиція</summary>
              <div className="flow">
                {(["width", "height", "min", "max", "x", "y"] as const).map(
                  (k, i) => (
                    <label key={k}>
                      {
                        [
                          "Ширина",
                          "Висота",
                          "Мін. ширина",
                          "Макс. ширина",
                          "X",
                          "Y",
                        ][i]
                      }
                      <input
                        type="number"
                        min={0}
                        max={3000}
                        placeholder="Авто"
                        value={part[k] ?? ""}
                        onChange={(e) =>
                          change({
                            [k]:
                              e.target.value === ""
                                ? undefined
                                : Math.min(
                                    3000,
                                    Math.max(0, Math.round(+e.target.value)),
                                  ),
                          })
                        }
                      />
                    </label>
                  ),
                )}
                <label>
                  <input
                    type="checkbox"
                    checked={!!part.absolute}
                    onChange={(e) => change({ absolute: e.target.checked })}
                  />
                  Абсолютна позиція
                </label>
              </div>
            </details>
            <details className="advanced">
              <summary>Публічні властивості та взаємодії</summary>
              <div className="flow">
                {(["prop", "condition", "event"] as const).map((k, i) => (
                  <label key={k}>
                    {["Вміст / слот", "Умова видимості", "Подія SDK"][i]}
                    <input
                      placeholder={["title", "showTitle", "onConfirm"][i]}
                      maxLength={50}
                      value={part[k] ?? ""}
                      onChange={(e) =>
                        change({
                          [k]: e.target.value.replace(/[^a-zA-Z0-9_]/g, ""),
                        })
                      }
                    />
                  </label>
                ))}
                <label>
                  <input
                    type="checkbox"
                    checked={!!part.hidden}
                    onChange={(e) => change({ hidden: e.target.checked })}
                  />
                  Приховано спочатку
                </label>
                <label>
                  Тригер
                  <select
                    value={part.trigger || "click"}
                    onChange={(e) => change({ trigger: e.target.value })}
                  >
                    {[
                      "click",
                      "change",
                      "keyboard",
                      "hover",
                      "focus",
                      "blur",
                    ].map((k) => (
                      <option key={k}>{k}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Дія
                  <select
                    value={part.action || ""}
                    onChange={(e) => change({ action: e.target.value })}
                  >
                    <option value="">Лише подія</option>
                    <option value="show">Показати</option>
                    <option value="hide">Сховати</option>
                    <option value="toggle">Перемкнути</option>
                  </select>
                </label>
                {part.action && (
                  <label>
                    Ціль
                    <select
                      value={part.target || ""}
                      onChange={(e) => change({ target: e.target.value })}
                    >
                      <option value="">Вибрати</option>
                      {parts
                        .filter((p) => p !== part)
                        .map((p) => (
                          <option key={p.key} value={p.key}>
                            {label(p.ref)} {p.text}
                          </option>
                        ))}
                    </select>
                  </label>
                )}
              </div>
            </details>
          </div>
        )}
      </div>
    </div>
  );
}
