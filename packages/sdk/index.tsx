import { token, resolve, textStyles, type TextStyle } from "./design";
import {
  useId,
  useEffect,
  useRef,
  useState,
  type ReactNode,
  type CSSProperties,
} from "react";
import { base, defaultGaps, type Base, type Library, type Name } from "./model";
import {
  Star,
  User,
  Info,
  LoaderCircle,
  Plus,
  X,
  ChevronDown,
} from "lucide-react";
import "./ui.css";
export function StyledText({
  preset,
  children,
}: {
  preset?: TextStyle;
  children: ReactNode;
}) {
  useFont(preset?.family);
  return (
    <span
      style={
        preset
          ? {
              fontFamily: preset.family,
              fontSize: preset.font,
              fontWeight: preset.weight,
              letterSpacing: preset.tracking,
              lineHeight: preset.leading / 100,
            }
          : undefined
      }
    >
      {children}
    </span>
  );
}
const faces = new Map<string, FontFace>();
export function useFont(family?: string) {
  useEffect(() => {
    if (!family?.startsWith("prism-") || faces.has(family)) return;
    const face = new FontFace(family, 'url("/fonts/' + family.slice(6) + '")', {
      display: "swap",
    });
    faces.set(family, face);
    document.fonts.add(face);
    face.load().catch(() => {
      document.fonts.delete(face);
      faces.delete(family);
    });
  }, [family]);
}
export const variants = ["Primary", "Secondary", "Outline", "Ghost", "Danger"];
export const states = [
  "Default",
  "Hover",
  "Active",
  "Focus",
  "Disabled",
  "Loading",
];
const basic = ["Default", "Hover", "Focus", "Disabled"];
export const stateMap: Record<Base, string[]> = {
  Button: states,
  IconButton: states,
  RadioButton: [...basic, "Checked", "Checked Disabled", "Error"],
  Badge: ["Default", "Success", "Warning", "Error", "Disabled"],
  Avatar: ["Default", "Online", "Busy", "Offline", "Fallback"],
  Label: ["Default", "Required", "Optional", "Disabled", "Error"],
  Divider: ["Default", "Dashed", "Dotted", "With Label", "Vertical"],
  Spinner: ["Default", "Small", "Large", "Success", "Error"],
  Tooltip: ["Default", "Open", "Focus", "Bottom", "Disabled"],
  Icon: ["Default", "Hover", "Active", "Disabled", "Success", "Error"],
  Textarea: [...basic, "Filled", "Read Only", "Error", "Success"],
  Slider: [...basic, "Minimum", "Maximum"],
  Progress: ["Default", "Empty", "Success", "Error", "Loading"],
  Link: [...basic, "Active", "Visited"],
  Typography: ["Default", "Heading", "Caption", "Muted", "Error"],
  Input: [...basic, "Filled", "Read Only", "Error", "Warning", "Success"],
  Select: [...basic, "Open", "Selected", "Error", "Loading"],
  Checkbox: [...basic, "Checked", "Indeterminate", "Error", "Checked Disabled"],
  Switch: [...basic, "On", "On Disabled"],
  Dropdown: [...basic, "Open", "Selected", "Loading", "Empty"],
  Card: ["Default", "Hover", "Selected", "Disabled", "Loading", "Error"],
  Form: ["Default", "Filled", "Disabled", "Error", "Loading", "Success"],
  Modal: ["Default", "Open", "Loading", "Error", "Success"],
  Table: ["Default", "Expanded", "Loading", "Empty", "Error"],
};
export function UI({
  lib: l,
  name: id,
  variant = "Primary",
  state: chosen,
  children,
  click,
  size = "M",
  iconPosition,
  icon = false,
  htmlFor,
  radioGroup,
  href,

  viewport,
  values = {},
  onEvent,
  canvas,
}: {
  lib: Library;
  name: Name;
  variant?: string;
  state?: string;
  children?: ReactNode;
  click?: () => void;
  size?: "XS" | "S" | "M" | "L" | "XL";
  iconPosition?: "left" | "right" | "none" | "only";
  icon?: boolean;
  htmlFor?: string;
  radioGroup?: string;
  href?: string;
  viewport?: number;
  values?: Record<string, ReactNode>;
  onEvent?: (name: string, value?: string | boolean) => void;
  canvas?: {
    select: (key: string) => void;
    drop: (from: string, to: string) => void;
    selected?: string;
  };
}) {
  const uid = useId();
  const [pointer, point] = useState("Default");
  const state = !chosen || chosen === "Default" ? pointer : chosen;
  const [screen, width] = useState(() =>
    typeof window === "undefined" ? 1440 : window.innerWidth,
  );
  useEffect(() => {
    if (!l.$design) return;
    const resize = () => width(window.innerWidth);
    window.addEventListener("resize", resize);
    return () => window.removeEventListener("resize", resize);
  }, [!!l.$design]);
  const n = base(id),
    s = resolve(l, id, state, variant, viewport ?? screen),
    dialog = useRef<HTMLDialogElement>(null);
  const [open, toggle] = useState(state === "Open" || state === "Expanded"),
    [done, set] = useState(state === "Selected");
  const [visibility, togglePart] = useState<Record<string, boolean>>({});
  useFont(s.family);
  if (!l[id]) return null;
  const delta = { XS: -4, S: -2, M: 0, L: 2, XL: 4 }[size] || 0;
  const gap = s.gap ?? defaultGaps[n];
  const padding = [
    s.top ?? s.py,
    s.right ?? s.px,
    s.bottom ?? s.py,
    s.left ?? s.px,
  ].map((v) => Math.max(0, v + delta));
  iconPosition ??= s.iconPosition ?? "left";
  const dimension = (mode: typeof s.widthMode, value?: number) =>
    mode === "fill" ? "100%" : mode === "hug" ? "fit-content" : value;
  const sizing: CSSProperties = {
    width: dimension(s.widthMode, s.width),
    height: dimension(s.heightMode, s.height),
    minWidth: s.minWidth,
    maxWidth: s.maxWidth,
    minHeight: s.minHeight,
    maxHeight: s.maxHeight,
    boxSizing: "border-box",
  };
  const style = {
    ...(n === "Select" ? {} : sizing),
    gap: n === "Tooltip" ? undefined : gap,
    transitionDuration:
      s.duration === undefined ? undefined : s.duration + "ms",
    zIndex: s.z,
    position: s.z !== undefined ? "relative" : undefined,
    fontFamily: s.family,
    "--c": variant === "Danger" ? "#da364d" : s.color,
    borderRadius: [s.tl, s.tr, s.br, s.bl]
      .map((v) => (v ?? s.radius) + "px")
      .join(" "),
    borderTopWidth: s.bt ?? s.border,
    borderBottomWidth: s.bb ?? s.border,
    borderLeftWidth: s.brdL ?? s.border,
    borderRightWidth: s.brdR ?? s.border,
    backgroundImage: s.gradient
      ? "linear-gradient(135deg," +
        (s.background || s.color) +
        "," +
        s.gradient +
        ")"
      : undefined,
    padding: padding.map((v) => v + "px").join(" "),
    fontWeight: s.weight,
    letterSpacing: s.tracking,
    lineHeight: s.leading === undefined ? undefined : s.leading / 100,

    borderColor: s.stroke,
    backgroundColor: s.background,
    color: s.ink,
    opacity:
      s.opacity === undefined
        ? undefined
        : (s.opacity / 100) *
          (state.endsWith("Disabled") || state === "Loading" ? 0.42 : 1),
    boxShadow:
      [s.shadow, s.secondaryShadow]
        .filter(Boolean)
        .map((v) => "0 " + Number(v) / 3 + "px " + v + "px #15133535")
        .join(",") || undefined,
    fontSize: Math.max(10, s.font + delta),
    accentColor: s.color,
  } as CSSProperties;
  const props = {
    "data-prism": id,
    "data-state": state,
    "data-variant": variant,
    onPointerEnter: () => point("Hover"),
    onPointerLeave: () => point("Default"),
    onPointerDown: () => point("Active"),
    onPointerUp: () => point("Hover"),
    onFocus: () => point("Focus"),
    onBlur: () => point("Default"),
    style,
    className: "ui " + n + " " + variant + " " + state,
    disabled: state.endsWith("Disabled") || state === "Loading",
  };
  const button = (label: string, action = click) => (
    <UI
      lib={l}
      name="Button"
      state={props.disabled ? "Disabled" : undefined}
      click={action}
    >
      {label}
    </UI>
  );
  const message = (
    {
      Loading: "Завантаження…",
      Error: "Не вдалося завантажити дані",
      Empty: "Немає записів",
      Success: "Учасника додано",
    } as Record<string, string>
  )[state];
  const notice = (
    <div className={"notice " + state}>
      {state === "Loading" && <LoaderCircle className="spin" />}
      {message}
    </div>
  );
  const hint = (
    {
      Error: "Вкажіть ім’я",
      Warning: "Перевірте ім’я",
      Success: "Ім’я підтверджено",
    } as Record<string, string>
  )[state];
  if (s.layout) {
    const { direction, align, gap, parts, columns, collapse, clip } = s.layout;
    const narrow =
      collapse &&
      (viewport ?? screen) <=
        Number(l.$design?.tokens.mobile ? token(l.$design, "mobile") : 640);
    const grid = !!(s.columns ?? columns) && !narrow;
    return (
      <div
        onPointerEnter={props.onPointerEnter}
        onPointerLeave={props.onPointerLeave}
        onFocus={props.onFocus}
        onBlur={props.onBlur}
        data-prism={id}
        data-state={state}
        data-variant={variant}
        className={"ui assembly " + state}
        inert={props.disabled}
        style={{
          ...style,
          position: "relative",
          overflow: clip ? "hidden" : undefined,
          display: grid ? "grid" : "flex",
          gridTemplateColumns: grid
            ? "repeat(" + (s.columns ?? columns) + ",minmax(0,1fr))"
            : undefined,
          flexDirection: narrow ? "column" : direction,
          alignItems: align,
          justifyContent: s.layout.justify,
          gap: s.gap ?? gap,
          flexWrap: direction === "row" ? "wrap" : "nowrap",
        }}
      >
        {parts.map((p) => {
          const show =
            visibility[p.key] ??
            (p.condition && Object.hasOwn(values, p.condition)
              ? Boolean(values[p.condition])
              : !p.hidden);
          if (!show && !canvas) return null;
          const content =
            p.prop && Object.hasOwn(values, p.prop) ? values[p.prop] : p.text;
          function fire(value?: string | boolean) {
            if (p.event) onEvent?.(p.event, value);
            if (p.target && p.action) {
              const key = p.target;
              togglePart((old) => ({
                ...old,
                [key]:
                  p.action === "toggle"
                    ? !(old[key] ?? !parts.find((q) => q.key === key)?.hidden)
                    : p.action === "show",
              }));
            }
          }
          const trigger = p.trigger || "click";
          return (
            <div
              key={p.key}
              data-part={p.key}
              className={p.fill ? "part fill" : "part"}
              draggable={!!canvas}
              onDragStart={
                canvas
                  ? (e) => e.dataTransfer.setData("text/prism", p.key)
                  : undefined
              }
              onDragOver={canvas ? (e) => e.preventDefault() : undefined}
              onDrop={
                canvas
                  ? (e) => {
                      e.preventDefault();
                      canvas.drop(e.dataTransfer.getData("text/prism"), p.key);
                    }
                  : undefined
              }
              onClick={() =>
                canvas ? canvas.select(p.key) : trigger === "click" && fire()
              }
              onMouseEnter={() => !canvas && trigger === "hover" && fire()}
              onFocus={() => !canvas && trigger === "focus" && fire()}
              onBlur={() => !canvas && trigger === "blur" && fire()}
              onKeyDown={(e) => {
                if (!canvas && trigger === "keyboard") fire(e.key);
              }}
              onChange={(e) => {
                const t = e.target as HTMLInputElement;
                if (!canvas && trigger === "change")
                  fire(t.type === "checkbox" ? t.checked : t.value);
              }}
              style={{
                opacity: show ? 1 : 0.42,
                cursor: canvas ? "grab" : undefined,
                outline:
                  canvas?.selected === p.key ? "2px solid #7657ef" : undefined,
                outlineOffset: 3,
                position: p.absolute ? "absolute" : undefined,
                left: p.absolute ? p.x || 0 : undefined,
                top: p.absolute ? p.y || 0 : undefined,
                width: p.width || undefined,
                height: p.height || undefined,
                minWidth: p.min || undefined,
                maxWidth: p.max || undefined,
                ...(p.fill
                  ? direction === "row"
                    ? { flex: "1 1 120px" }
                    : { alignSelf: "stretch" }
                  : {}),
              }}
            >
              {p.ref === "Text" ? (
                <StyledText
                  preset={p.textStyle ? textStyles(l)[p.textStyle] : undefined}
                >
                  {content}
                </StyledText>
              ) : (
                <UI
                  key={p.ref + p.state}
                  lib={l}
                  name={p.ref}
                  state={p.state}
                  variant={p.variant}
                  size={p.size}
                  iconPosition={p.iconPosition}
                  icon={
                    p.iconPosition !== undefined && p.iconPosition !== "none"
                  }
                  viewport={viewport}
                  values={values}
                  onEvent={onEvent}
                >
                  {content}
                </UI>
              )}
            </div>
          );
        })}
      </div>
    );
  }
  const text = typeof children === "string" ? children : "";
  const glyphSize = s.iconSize ?? s.font;
  const glyph = s.iconId ? (
    <img
      alt=""
      width={glyphSize}
      height={glyphSize}
      style={{ objectFit: "contain" }}
      src={"/icons/" + s.iconId}
    />
  ) : (
    <Star style={{ width: glyphSize, height: glyphSize, color: s.iconColor }} />
  );
  switch (n) {
    case "IconButton":
      return (
        <button
          type="button"
          {...props}
          className={props.className + " Button"}
          aria-label={text || "Обране"}
          onClick={click}
        >
          {state === "Loading" ? <LoaderCircle className="spin" /> : glyph}
        </button>
      );
    case "Icon":
      return (
        <span {...props} role="img" aria-label={text || "Іконка"}>
          {glyph}
        </span>
      );
    case "RadioButton":
      return (
        <label {...props}>
          <input
            type="radio"
            name={radioGroup || uid}
            value={text || id}
            defaultChecked={state.startsWith("Checked")}
            disabled={props.disabled}
            aria-invalid={state === "Error"}
          />
          {children || "Варіант"}
        </label>
      );
    case "Badge":
      return (
        <span {...props}>
          {children ||
            (
              {
                Success: "Схвалено",
                Warning: "Очікує",
                Error: "Помилка",
              } as Record<string, string>
            )[state] ||
            "Новинка"}
        </span>
      );
    case "Avatar":
      return (
        <span
          {...props}
          role="img"
          aria-label={(text || "Софія Коваль") + " · " + state}
          style={{
            ...style,
            width: sizing.width ?? s.font * 2.6,
            height: sizing.height ?? s.font * 2.6,
          }}
        >
          {state === "Fallback" ? (
            <User />
          ) : s.iconId ? (
            <img alt="" src={"/icons/" + s.iconId} />
          ) : text ? (
            text.slice(0, 2)
          ) : (
            "СК"
          )}
        </span>
      );
    case "Label":
      return (
        <label {...props} htmlFor={htmlFor}>
          {children || "Електронна пошта"}
          {state === "Required" && <b> *</b>}
          {state === "Optional" && " (необов’язково)"}
        </label>
      );
    case "Divider":
      return (
        <div
          {...props}
          role="separator"
          aria-orientation={state === "Vertical" ? "vertical" : "horizontal"}
          style={
            { ...style, "--lineWidth": (s.border ?? 1) + "px" } as CSSProperties
          }
        >
          {state === "With Label" || children ? (
            <span>{children || "або"}</span>
          ) : null}
        </div>
      );
    case "Spinner":
      return (
        <span {...props} role="status" aria-label={text || "Завантаження"}>
          <LoaderCircle
            style={{
              width:
                s.font *
                (state === "Large" ? 2 : state === "Small" ? 0.75 : 1.3),
              height: "auto",
            }}
            className="spin"
          />
          {children}
        </span>
      );
    case "Tooltip":
      return (
        <span className="tipWrap" style={{ gap }}>
          <button
            type="button"
            {...props}
            aria-label="Підказка"
            aria-describedby={uid}
            onClick={() => toggle(!open)}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                toggle(false);
                point("Default");
              }
            }}
          >
            <Info />
          </button>
          {(open || ["Hover", "Focus", "Bottom"].includes(state)) && (
            <span id={uid} role="tooltip" style={style}>
              {children || "Додаткова інформація"}
            </span>
          )}
        </span>
      );
    case "Textarea":
      return (
        <>
          <textarea
            {...props}
            aria-label={text || "Опис"}
            rows={3}
            readOnly={state === "Read Only"}
            aria-invalid={state === "Error"}
            placeholder={text || "Введіть опис"}
            defaultValue={
              ["Filled", "Read Only", "Success"].includes(state)
                ? "Короткий опис проєкту"
                : ""
            }
          />
          {hint && (
            <small className={"hint " + state}>
              {state === "Error" ? "Вкажіть опис" : "Опис збережено"}
            </small>
          )}
        </>
      );
    case "Slider":
      return (
        <input
          {...props}
          type="range"
          aria-label={text || "Значення"}
          min={0}
          max={100}
          defaultValue={
            state === "Minimum" ? 0 : state === "Maximum" ? 100 : 55
          }
        />
      );
    case "Progress":
      return (
        <progress
          {...props}
          aria-label={text || "Прогрес"}
          max={100}
          value={
            state === "Loading"
              ? undefined
              : state === "Success"
                ? 100
                : state === "Empty"
                  ? 0
                  : 58
          }
        />
      );
    case "Link":
      return (
        <a
          {...props}
          aria-disabled={props.disabled}
          href={props.disabled ? undefined : href || "#"}
          onClick={(e) => {
            if (!href || props.disabled) e.preventDefault();
            if (!props.disabled) click?.();
          }}
        >
          {children || "Дізнатися більше"}
        </a>
      );
    case "Typography":
      return (
        <span
          {...props}
          style={{
            ...style,
            fontSize:
              state === "Heading"
                ? s.font * 1.6
                : state === "Caption"
                  ? s.font * 0.84
                  : s.font,
          }}
        >
          {children || "Текст компонента"}
        </span>
      );
    case "Button":
      return (
        <button
          type="button"
          {...props}
          onClick={click}
          aria-label={
            iconPosition === "only"
              ? (typeof children === "string" && children) || "Кнопка"
              : undefined
          }
          style={{
            ...style,
            flexDirection: iconPosition === "right" ? "row-reverse" : undefined,
          }}
        >
          {state === "Loading" ? (
            <LoaderCircle
              size={s.iconSize ?? 15}
              color={s.iconColor}
              className="spin"
            />
          ) : iconPosition === "none" ? null : s.iconId ? (
            <img
              alt=""
              width={s.iconSize ?? s.font + 2}
              height={s.iconSize ?? s.font + 2}
              style={{ objectFit: "contain" }}
              src={"/icons/" + s.iconId}
            />
          ) : icon || s.iconPosition || iconPosition === "only" ? (
            <Plus size={s.iconSize ?? 15} color={s.iconColor} />
          ) : null}
          {iconPosition !== "only" && (children || "Кнопка")}
        </button>
      );
    case "Input":
      return (
        <>
          <input
            {...props}
            aria-label={(typeof children === "string" && children) || "Ім’я"}
            aria-invalid={state === "Error"}
            placeholder={
              (typeof children === "string" && children) || "Введіть ім’я"
            }
            defaultValue={
              ["Filled", "Read Only", "Success"].includes(state)
                ? "Софія"
                : state === "Warning"
                  ? "С"
                  : ""
            }
            readOnly={state === "Read Only"}
          />
          {hint && <small className={"hint " + state}>{hint}</small>}
        </>
      );
    case "Select": {
      const arrow = state !== "Open";
      const arrowSize = s.iconSize ?? 16;
      // Reserve the glyph and gap inside the native control so its whole surface stays clickable.
      const [top, right, bottom, left] = padding;
      const arrowStyle: CSSProperties = {
        width: arrowSize,
        height: arrowSize,
        right: right + (s.brdR ?? s.border ?? 1),
        zIndex: s.z,
        color: s.iconColor ?? s.ink ?? "#262631",
        opacity: style.opacity ?? (props.disabled ? 0.42 : 1),
        objectFit: "contain",
      };
      const fieldStyle = arrow
        ? {
            ...style,
            appearance: "none" as const,
            padding: [top, right + arrowSize + (gap ?? 0), bottom, left]
              .map((v) => v + "px")
              .join(" "),
          }
        : style;
      return (
        <div className="rolePicker">
          <div className="selectField" style={sizing}>
            <select
              {...props}
              style={{
                ...fieldStyle,
                height: sizing.height ? "100%" : undefined,
                minHeight: s.minHeight,
                maxHeight: s.maxHeight,
                minWidth: 0,
              }}
              aria-label="Роль"
              aria-invalid={state === "Error"}
              size={state === "Open" ? 3 : 1}
              defaultValue={
                state === "Selected" ? "Глядач" : chosen ? "" : "Редактор"
              }
            >
              {chosen && (
                <option value="" disabled>
                  {state === "Loading"
                    ? "Завантаження…"
                    : children || "Оберіть роль"}
                </option>
              )}
              <option>Редактор</option>
              <option>Глядач</option>
            </select>
            {arrow &&
              (s.iconId ? (
                <img
                  alt=""
                  className="selectArrow"
                  style={arrowStyle}
                  src={"/icons/" + s.iconId}
                />
              ) : (
                <ChevronDown
                  aria-hidden="true"
                  className="selectArrow"
                  style={arrowStyle}
                />
              ))}
          </div>
          {state === "Error" && (
            <small className="hint Error">Оберіть роль</small>
          )}
        </div>
      );
    }
    case "Checkbox":
    case "Switch":
      return (
        <label {...props}>
          <input
            type="checkbox"
            defaultChecked={
              !chosen || state.startsWith("Checked") || state.startsWith("On")
            }
            disabled={props.disabled}
            ref={(el) => {
              if (el && state === "Indeterminate") el.indeterminate = true;
            }}
            role={n === "Switch" ? "switch" : "checkbox"}
          />
          {children || "Сповіщення"}
        </label>
      );
    case "Dropdown":
      return (
        <span className={chosen ? "drop simulated" : "drop"}>
          <button {...props} aria-expanded={open} onClick={() => toggle(!open)}>
            {message ?? (done ? "Архів" : children || "Активні")}
            {s.iconId ? (
              <img
                alt=""
                src={"/icons/" + s.iconId}
                width={s.iconSize ?? 15}
                height={s.iconSize ?? 15}
              />
            ) : (
              <ChevronDown size={s.iconSize ?? 15} color={s.iconColor} />
            )}
          </button>
          {open && (
            <button
              className="menu"
              style={{ fontFamily: s.family }}
              onClick={() => {
                set(!done);
                toggle(false);
              }}
            >
              {done ? "Активні" : "Архів"}
            </button>
          )}
        </span>
      );
    case "Card":
    case "Table":
    case "Form":
      if (message && !(state === "Error" && n === "Form"))
        return <section {...props}>{notice}</section>;
      break;
  }
  switch (n) {
    case "Card":
      return (
        <section {...props}>
          <strong>Налаштування</strong>
          <UI
            name="Switch"
            lib={l}
            state={props.disabled ? "Disabled" : undefined}
          />
          {button(done ? "Збережено ✓" : "Зберегти", () => set(!done))}
        </section>
      );
    case "Form":
      return (
        <section {...props}>
          <UI name="Input" lib={l} state={chosen} />
          <UI
            name="Select"
            lib={l}
            state={state === "Filled" ? "Selected" : chosen}
          />
          <UI
            name="Checkbox"
            lib={l}
            state={state === "Filled" ? "Checked" : chosen}
          />
          {button(done ? "Готово ✓" : "Додати", () => {
            set(true);
            click?.();
          })}
        </section>
      );
    case "Modal":
      if ((state === "Open" && open) || (message && !done))
        return (
          <section {...props} className={"ui inlineModal " + state}>
            <header>
              Новий учасник
              <button
                aria-label="Закрити"
                onClick={() => {
                  toggle(false);
                  set(true);
                }}
              >
                <X />
              </button>
            </header>
            <UI
              lib={l}
              name="Form"
              state={state === "Open" ? "Default" : state}
              click={() => toggle(false)}
            />
          </section>
        );
      return (
        <>
          <button {...props} onClick={() => dialog.current?.showModal()}>
            {children || "Запросити учасника"}
          </button>
          <dialog ref={dialog} style={style}>
            <header>
              Новий учасник
              <button
                aria-label="Закрити"
                onClick={() => dialog.current?.close()}
              >
                <X size={16} />
              </button>
            </header>
            <UI lib={l} name="Form" click={() => dialog.current?.close()} />
          </dialog>
        </>
      );
    case "Table":
      return (
        <section {...props}>
          <header>
            Команда <UI lib={l} name="Dropdown" />
          </header>
          {["Софія Левченко", "Андрій Коваль", "Марія Бондар"].map((x) => (
            <header key={x}>
              {x}
              {button("Переглянути", () => toggle(!open))}
            </header>
          ))}
          {open && <small>Учасники команди · доступ до редагування</small>}
        </section>
      );
  }
}
