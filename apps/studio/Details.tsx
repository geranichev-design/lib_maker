import { useState, useEffect } from "react";
import { RotateCcw } from "lucide-react";
import { limits, type Style, type Numeric } from "../../packages/sdk/model";
export const labels: Record<keyof Style, string> = {
  textStyle: "Стиль тексту",
  family: "Гарнітура",
  layout: "Структура",
  iconId: "Іконка",
  iconSize: "Розмір іконки",
  iconColor: "Колір іконки",
  iconPosition: "Позиція іконки",
  widthMode: "Режим ширини",
  heightMode: "Режим висоти",
  width: "Ширина",
  height: "Висота",
  minWidth: "Мін. ширина",
  maxWidth: "Макс. ширина",
  minHeight: "Мін. висота",
  maxHeight: "Макс. висота",
  duration: "Тривалість переходу",
  label: "Назва",
  color: "Акцент",
  radius: "Радіус",
  gap: "Проміжок між елементами",
  px: "Горизонтальний",
  py: "Вертикальний",
  font: "Розмір шрифту",
  background: "Фон",
  ink: "Текст",
  stroke: "Колір рамки",
  border: "Товщина рамки",
  opacity: "Непрозорість",
  weight: "Насиченість",
  leading: "Висота рядка",
  tracking: "Міжлітерний інтервал",
  shadow: "Розмиття тіні",
  top: "Зверху",
  bottom: "Знизу",
  left: "Зліва",
  right: "Справа",
};
type Props = { style: Style; update: (next: Style) => void };
export function Field({
  style: s,
  update,
  k,
  fallback,
  maximum,
}: { k: Numeric; fallback?: number; maximum?: number } & Props) {
  const [min, upper, defaultValue] = limits[k];
  const max = maximum ?? upper;
  const val = s[k] ?? fallback ?? defaultValue;
  const [text, input] = useState(String(val));
  useEffect(() => input(String(val)), [val]);
  const step = k === "tracking" ? 0.1 : 1;
  function change(v: string) {
    input(v);
    if (
      v !== "" &&
      Number(v) >= min &&
      Number(v) <= max &&
      Number.isInteger(Number(v) * (step === 0.1 ? 10 : 1))
    )
      update({ ...s, [k]: Number(v) });
  }
  return (
    <div className="range">
      <div className="fieldTitle">
        {labels[k]}
        {s[k] !== undefined &&
          ![
            "font",
            "radius",
            "px",
            "py",
            "left",
            "right",
            "top",
            "bottom",
          ].includes(k) && (
            <button
              aria-label={"Скинути · " + labels[k]}
              onClick={() => update({ ...s, [k]: undefined })}
            >
              <RotateCcw />
            </button>
          )}
      </div>
      <span className="precise">
        <input
          type="number"
          min={min}
          max={max}
          step={k === "weight" ? 100 : step}
          aria-label={"Значення · " + labels[k]}
          value={text}
          onChange={(e) => change(e.target.value)}
          onBlur={() => input(String(val))}
        />
        {["opacity", "leading"].includes(k)
          ? "%"
          : k === "weight"
            ? ""
            : k === "duration"
              ? "мс"
              : "px"}
      </span>
    </div>
  );
}
export function Details({
  style: s,
  update,
  children,
  group,
  gapControl,
  ruleField,
}: Props & {
  group: string;
  ruleField: (key: keyof Style) => React.ReactNode;
  gapControl?: React.ReactNode;
  children: React.ReactNode;
}) {
  const field = (k: Numeric) =>
    ruleField(k) ?? <Field key={k} k={k} style={s} update={update} />;
  const separate = s.top !== undefined;
  return (
    <>
      {group === "Кольори" && (
        <section>
          {(["background", "ink", "stroke"] as const).map(
            (k) =>
              ruleField(k) ?? (
                <div className="custom" key={k}>
                  <label>
                    {labels[k]}
                    <input
                      type="color"
                      value={
                        s[k] ??
                        (k === "ink"
                          ? "#262631"
                          : k === "stroke"
                            ? "#dedfe8"
                            : "#ffffff")
                      }
                      onChange={(e) => update({ ...s, [k]: e.target.value })}
                    />
                  </label>
                  <button
                    title={"Скинути · " + labels[k]}
                    disabled={!s[k]}
                    onClick={() => update({ ...s, [k]: undefined })}
                  >
                    {s[k] ?? "Авто"}
                    <RotateCcw />
                  </button>
                </div>
              ),
          )}
        </section>
      )}
      {group === "Контур" && (
        <section>
          {field("radius")}
          {field("border")}
          {field("shadow")}
          {field("opacity")}
          {field("duration")}
        </section>
      )}
      {group === "Текст" && (
        <section>
          {children}
          {(["font", "weight", "leading", "tracking"] as const).map((k) =>
            s.textStyle ? ruleField(k) : field(k),
          )}
        </section>
      )}
      {group === "Відступи" && (
        <section>
          <details className="dimensionFields">
            <summary>Ширина й висота</summary>
            {(["width", "height"] as const).map((axis) => {
              const key = axis === "width" ? "widthMode" : "heightMode";
              return (
                <div key={axis}>
                  <label>
                    {labels[axis]}
                    <select
                      aria-label={labels[key]}
                      value={
                        s[key] ?? (s[axis] === undefined ? "auto" : "fixed")
                      }
                      onChange={(e) => {
                        const mode = e.target.value;
                        update({
                          ...s,
                          [key]:
                            mode === "fill" || mode === "hug"
                              ? mode
                              : undefined,
                          [axis]:
                            mode === "fixed" ? limits[axis][2] : undefined,
                        });
                      }}
                    >
                      <option value="auto">Авто</option>
                      <option value="hug">За вмістом</option>
                      <option value="fill">Заповнити</option>
                      <option value="fixed">Фіксована</option>
                    </select>
                  </label>
                  {s[axis] !== undefined && field(axis)}
                </div>
              );
            })}
            {(["minWidth", "maxWidth", "minHeight", "maxHeight"] as const).map(
              (k) =>
                s[k] === undefined ? (
                  <button
                    key={k}
                    onClick={() => update({ ...s, [k]: limits[k][2] })}
                  >
                    + {labels[k]}
                  </button>
                ) : (
                  field(k)
                ),
            )}
          </details>
          {gapControl}
          <label>
            Окремі сторони
            <input
              type="checkbox"
              checked={separate}
              onChange={() =>
                update(
                  separate
                    ? {
                        ...s,
                        px: Math.min(48, s.left ?? s.px),
                        py: Math.min(48, s.top ?? s.py),
                        top: undefined,
                        left: undefined,
                        right: undefined,
                        bottom: undefined,
                      }
                    : {
                        ...s,
                        top: s.py,
                        bottom: s.py,
                        left: s.px,
                        right: s.px,
                      },
                )
              }
            />
          </label>
          {(separate
            ? (["top", "right", "bottom", "left"] as const)
            : (["px", "py"] as const)
          ).map(field)}
        </section>
      )}
    </>
  );
}
