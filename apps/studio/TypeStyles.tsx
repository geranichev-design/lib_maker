import { useState } from "react";
import { Copy, Pencil, Plus, Trash2, Check } from "lucide-react";
import { StyledText } from "../../packages/sdk";
import {
  design,
  resolve,
  styleRefs,
  textStyles,
  type TextStyle,
} from "../../packages/sdk/design";
import {
  keys,
  title,
  type Library,
  type Name,
  type FontAsset,
} from "../../packages/sdk/model";
import { FontPicker, fontName } from "./FontPicker";
import "./typeStyles.css";

export function TypeStyles({
  lib,
  id,
  edit,
  fonts,
}: {
  lib: Library;
  id: Name;
  edit: (lib: Library) => void;
  fonts: FontAsset[];
}) {
  const styles = textStyles(lib),
    current = lib[id]?.textStyle;
  const [draft, set] = useState<{ key?: string; value: TextStyle }>();
  const value = draft?.value;
  const [sample, preview] = useState("Мистецтво типографіки");
  const usedBy = (key: string) =>
    keys(lib).filter((n) => styleRefs(lib[n]).includes(key));
  function apply(key?: string) {
    const next = { ...lib[id] };
    if (key) next.textStyle = key;
    else delete next.textStyle;
    return { ...lib, [id]: next };
  }
  function start() {
    const {
      font,
      family,
      weight = 400,
      leading = 140,
      tracking = 0,
    } = lib[id] ? resolve(lib, id) : { font: 16, family: undefined };
    set({ value: { name: "", font, family, weight, leading, tracking } });
  }
  function patch(update: Partial<TextStyle>) {
    if (value) set({ ...draft, value: { ...value, ...update } });
  }
  const duplicate =
    value &&
    Object.entries(styles).some(
      ([k, t]) =>
        k !== draft?.key &&
        t.name.toLowerCase() === value.name.trim().toLowerCase(),
    );
  function save() {
    if (!value || duplicate || !value.name.trim()) return;
    const key = draft?.key ?? crypto.randomUUID();
    edit({
      ...lib,
      $design: {
        ...design(lib),
        textStyles: { ...styles, [key]: { ...value, name: value.name.trim() } },
      },
    });
    set(undefined);
  }
  function remove(key: string) {
    if (usedBy(key).length) return;
    const next = { ...styles };
    delete next[key];
    edit({ ...lib, $design: { ...design(lib), textStyles: next } });
  }
  return (
    <section className="paper typeStyles">
      <div className="typeLine">
        <strong>Стилі тексту · {Object.keys(styles).length}</strong>
        <small>
          {lib[id] ? "Компонент · " + title(lib, id) : "Немає компонентів"}
        </small>
        {!value && (
          <button className="primary" onClick={start}>
            <Plus />
            Створити стиль
          </button>
        )}
      </div>
      {value ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
        >
          <div className="typeGrid">
            <label>
              Назва стилю
              <input
                autoFocus
                required
                maxLength={60}
                placeholder="Наприклад, Заголовок H1"
                value={value.name}
                onChange={(e) => patch({ name: e.target.value })}
              />
            </label>
            <FontPicker
              fonts={fonts}
              family={value.family}
              choose={(family) => patch({ family })}
            />
            {(
              [
                ["font", "Розмір, px", 10, 160, 1],
                ["weight", "Насиченість", 100, 900, 1],
                ["leading", "Висота рядка, %", 100, 220, 1],
                ["tracking", "Міжлітерний інтервал, px", -2, 8, 0.1],
              ] as const
            ).map(([k, label, min, max, step]) => (
              <label key={k}>
                {label}
                <input
                  type="number"
                  required
                  min={min}
                  max={max}
                  step={step}
                  value={Number.isNaN(value[k]) ? "" : value[k]}
                  onChange={(e) => patch({ [k]: e.target.valueAsNumber })}
                />
              </label>
            ))}
          </div>
          <input
            aria-label="Текст для перегляду"
            value={sample}
            onChange={(e) => preview(e.target.value)}
            maxLength={150}
          />
          <div className="typePreview">
            <StyledText preset={value}>{sample || "Аа Бб Вв"}</StyledText>
          </div>
          {duplicate && <small role="alert">Стиль із такою назвою вже є</small>}
          <small>
            {draft?.key
              ? "Оновляться всі пов’язані компоненти · " +
                usedBy(draft.key).length
              : "Після збереження стиль можна застосувати до компонента"}
          </small>
          <div className="typeLine">
            <button type="button" onClick={() => set(undefined)}>
              Скасувати
            </button>
            <button
              className="primary"
              disabled={duplicate || !value.name.trim()}
              type="submit"
            >
              Зберегти стиль
            </button>
          </div>
        </form>
      ) : (
        <>
          {!Object.keys(styles).length && (
            <p>
              Збережіть гарнітуру, розмір та інтервали для повторного
              використання в компонентах.
            </p>
          )}
          {Object.entries(styles).map(([key, t]) => {
            const users = usedBy(key);
            return (
              <article key={key}>
                <div className="typeLine">
                  <strong>{t.name}</strong>
                  <button
                    disabled={!lib[id]}
                    aria-pressed={current === key}
                    onClick={() =>
                      edit(apply(current === key ? undefined : key))
                    }
                  >
                    {current === key ? (
                      <>
                        <Check />
                        Від’єднати
                      </>
                    ) : (
                      "Застосувати"
                    )}
                  </button>
                  <button
                    aria-label={"Редагувати " + t.name}
                    onClick={() => set({ key, value: t })}
                  >
                    <Pencil />
                  </button>
                  <button
                    aria-label={"Дублювати " + t.name}
                    onClick={() =>
                      set({
                        value: { ...t, name: t.name.slice(0, 52) + " · копія" },
                      })
                    }
                  >
                    <Copy />
                  </button>
                  <button
                    aria-label={"Видалити " + t.name}
                    title={
                      users.length
                        ? "Використовують " +
                          users.map((n) => title(lib, n)).join(", ")
                        : "Видалити"
                    }
                    disabled={!!users.length}
                    onClick={() => remove(key)}
                  >
                    <Trash2 />
                  </button>
                </div>
                <div className="typePreview">
                  <StyledText preset={t}>{sample || t.name}</StyledText>
                </div>
                <small>
                  {fontName(fonts, t.family)} · {t.font} px / {t.leading}% ·{" "}
                  {t.weight} · {t.tracking} px
                </small>
                {!!users.length && (
                  <small>
                    Використовують ·{" "}
                    {users.map((n) => title(lib, n)).join(", ")}
                  </small>
                )}
              </article>
            );
          })}
        </>
      )}
    </section>
  );
}
