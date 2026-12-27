import { CanvasLayers } from "./CanvasLayers";
import { ComponentCanvas } from "./ComponentCanvas";
import { Catalog, matchName, plateNumber } from "./Catalog";
import { Patterns } from "./Patterns";
import { Team } from "./Team";
import { Quality, review } from "./Quality";
import { Developer, Playground, exportText } from "./Developer";
import {
  Workspace,
  Dependencies,
  api,
  demo,
  type WorkspaceInfo,
} from "./Workspace";
import { SystemPanel, RulesPanel } from "./System";
import { TypeStyles } from "./TypeStyles";
import {
  design,
  impacted,
  scopesFor,
  token,
  textStyles,
  checkDesign,
} from "../../packages/sdk/design";
import { Icons } from "./Icons";
import { Builder } from "./Builder";
import { FontLibrary, FontPicker, fontName } from "./FontPicker";
import { GapControl } from "./GapControl";
import { iconKinds } from "../../packages/sdk/model";
import { Details, Field, labels } from "./Details";
import { Import } from "./Import";
import { createRoot } from "react-dom/client";
import { useState, useEffect, useRef } from "react";
import {
  CircleDot,
  Tag,
  User,
  Tags,
  SeparatorHorizontal,
  LoaderCircle,
  MessageSquare,
  Image,
  AlignLeft,
  Sliders,
  Gauge,
  Link2,
  LetterText,
  Grid2X2,
  Type,
  Shapes,
  Eye,
  EyeOff,
  Trash2,
  Copy,
  Pencil,
  Layers,
  Figma,
  Search,
  MousePointer2,
  TextCursorInput,
  ChevronsUpDown,
  SquareCheck,
  ToggleRight,
  ListFilter,
  PanelsTopLeft,
  LayoutList,
  AppWindow,
  Table2,
  History,
  Undo2,
  Redo2,
  ExternalLink,
  Plus,
  Minus,
  ArrowUpRight,
  X,
  SlidersHorizontal,
  GitFork,
  Check,
  Cloud,
  Box,
  Code2,
  Columns2,
} from "lucide-react";
import { UI, variants as standardVariants, stateMap } from "../../packages/sdk";
import {
  initial as templates,
  type Base,
  visibleKeys,
  setHidden,
  removeComponents,
  remainingHistory,
  completeBasics,
  compound,
  emptyLayout,
  names,
  base,
  keys,
  title as display,
  available,
  duplicate,
  affected,
  type Library,
  type State,
  type Name,
  type Style,
} from "../../packages/sdk/model";
import "./style.css";
import "./paper.css";
import {
  Inspector,
  sections,
  groups,
  type Request as Inspection,
} from "./Inspector";
import { Anatomy } from "./Anatomy";
import { ScanLine, PanelLeft, Maximize2, Minimize2 } from "lucide-react";
import { Drawing, Mark } from "./Drawing";
import { resolve } from "../../packages/sdk/design";
import { Navigation, type Destination } from "./Navigation";
const icons = [
  MousePointer2,
  TextCursorInput,
  ChevronsUpDown,
  SquareCheck,
  ToggleRight,
  ListFilter,
  Shapes,
  CircleDot,
  Tag,
  User,
  Tags,
  SeparatorHorizontal,
  LoaderCircle,
  MessageSquare,
  Image,
  AlignLeft,
  Sliders,
  Gauge,
  Link2,
  LetterText,
  PanelsTopLeft,
  LayoutList,
  AppWindow,
  Table2,
];
function countForm(n: number, one: string, few: string, many: string) {
  const category = new Intl.PluralRules("uk").select(n);
  return category === "one" ? one : category === "few" ? few : many;
}
function Studio({ initial }: { initial: WorkspaceInfo }) {
  const [catalog, setCatalog] = useState(location.hash === "#catalog");
  useEffect(() => {
    const sync = () => {
      setCatalog(location.hash === "#catalog");
      if (location.hash === "#canvas") {
        navigate("Полотно");
      }
    };
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, []);
  const [width, setWidth] = useState(window.innerWidth);
  useEffect(() => {
    const resize = () => setWidth(window.innerWidth);
    window.addEventListener("resize", resize);
    return () => window.removeEventListener("resize", resize);
  }, []);
  const [page, setPage] = useState<Destination>(
    location.hash === "#canvas" ? "Полотно" : "Компоненти",
  );
  const system =
    page === "Токени" || page === "Типографіка" || page === "Система";
  function navigate(to: Destination) {
    setRuleTarget(undefined);
    setIconTarget(undefined);
    setPopup(undefined);
    setPage(to);
  }
  function backToEditor() {
    navigate("Компоненти");
  }
  const [data, refresh] = useState(initial),
    [lib, set] = useState(initial.draft),
    [selected, pick] = useState<Name>(() =>
      new URLSearchParams(location.search).get("component") === "Typography"
        ? "Typography"
        : (visibleKeys(initial.draft)[0] ?? keys(initial.draft)[0] ?? "Button"),
    ),
    [newLabel, rename] = useState(""),
    [query, search] = useState(""),
    [tab, view] = useState(location.hash === "#anatomy" ? "Anatomy" : "Огляд"),
    [foldLeft, hideLeft] = useState(false),
    [popup, setPopup] = useState<Inspection>(),
    [iconTarget, setIconTarget] = useState<Name>(),
    [ruleTarget, setRuleTarget] = useState<Inspection>(),
    [focusMode, focusCanvas] = useState(false),
    [zoom, scale] = useState(100),
    [project, target] = useState("Atlas"),
    [modal, show] = useState(""),
    [mode, choose] = useState("release"),
    [bump, level] = useState("patch"),
    [note, write] = useState(""),
    [error, warn] = useState(""),
    [busy, lock] = useState(false),
    [chosenVariant, select] = useState("Primary"),
    [selection, remember] = useState<Record<string, string>>({}),
    icon = true;
  const past = useRef<Library[]>([]),
    future = useRef<Library[]>([]),
    rev = useRef(data.rev),
    queue = useRef(Promise.resolve()),
    dialog = useRef<HTMLDialogElement>(null);
  const [cascade, confirmCascade] = useState(false);
  const canEdit = data.user.rights.includes("edit");
  const visible = visibleKeys(lib),
    hidden = design(lib).hidden ?? [];
  const active = data.releases.find((r) => r.version === data.active[project])!,
    name = lib[selected] ? selected : (visible[0] ?? hidden[0] ?? "Button"),
    isHidden = hidden.includes(name),
    listed = isHidden ? hidden : visible,
    kind = base(name),
    scopes = Object.keys(design(lib).rules[name] ?? {}),
    variants = [
      ...new Set([
        ...(["Button", "IconButton"].includes(kind)
          ? standardVariants
          : ["Primary"]),
        ...scopes.filter((k) => k.startsWith("v:")).map((k) => k.slice(2)),
      ]),
    ],
    variant = variants.includes(chosenVariant) ? chosenVariant : "Primary",
    states = [
      ...new Set([
        ...(lib[name]?.layout
          ? ["Default", "Hover", "Focus", "Disabled"]
          : stateMap[kind]),
        ...scopes.filter((k) => k.startsWith("s:")).map((k) => k.slice(2)),
      ]),
    ],
    state = states.includes(selection[name]) ? selection[name] : "Default",
    label = display(lib, name),
    s = lib[name],
    dirty = JSON.stringify(lib) !== JSON.stringify(data.draft);
  const changed = [...new Set([...keys(lib), ...keys(active.lib)])].filter(
    (n) => impacted(lib, active.lib, n),
  );
  const parents = affected([name], lib).slice(1);
  const tools = { lib, id: name, state, variant, edit };
  const onCanvas = page === "Полотно";
  const building = compound(name) && tab === "Конструктор";
  const basic = modal === "Новий базовий компонент";
  const creating = basic || modal === "Новий складений компонент";
  const [template, setTemplate] = useState<Base>("Button");
  const [clipboard, copyStyle] = useState<{ source: string; style: Style }>();
  function selectNext(next: Library) {
    pick(visibleKeys(next)[0] ?? keys(next)[0] ?? "Button");
    search("");
    if (!onCanvas) {
      view("Огляд");
      focusCanvas(false);
    }
  }
  function toggleHidden() {
    const next = setHidden(lib, name, !isHidden);
    edit(next);
    if (!isHidden) selectNext(next);
    else search("");
  }
  function send(action: string, version?: string, deletion?: Library) {
    if (action !== "save" || deletion) lock(true);
    queue.current = queue.current.then(async () => {
      try {
        const res = await fetch(api, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            rev: rev.current,
            project,
            lib: deletion ?? lib,
            action,
            version,
            note:
              note ||
              changed
                .map((n) => display(lib[n] ? lib : active.lib, n))
                .join(", ") ||
              (lib.$design ? "Дизайн-система" : "Оновлення стилів"),
            bump,
          }),
        });
        const result = await res.json();
        if (!res.ok) throw Error(result);
        if (result.created) {
          location.assign("?library=" + result.created);
          return;
        }
        if (deletion) {
          past.current = remainingHistory(past.current, lib, result.draft);
          future.current = [];
          set(result.draft);
          selectNext(result.draft);
          show("");
        }
        if (action === "sync") edit(result.draft);
        rev.current = result.rev;
        refresh(result);
        warn("");
        if (action !== "save") {
          backToEditor();
          show("");
          write("");
        }
      } catch (e) {
        warn(String(e));
      } finally {
        if (action !== "save" || deletion) lock(false);
      }
    });
  }
  useEffect(() => {
    if (dirty && !busy) {
      const t = setTimeout(() => send("save"), 300);
      return () => clearTimeout(t);
    }
  }, [lib, dirty, project, busy]);
  useEffect(() => {
    if (modal) dialog.current?.showModal();
    else dialog.current?.close();
  }, [modal]);
  function edit(next: Library) {
    if (!data.user.rights.includes("edit")) {
      warn("Вашій ролі недоступне редагування");
      return;
    }
    past.current.push(lib);
    future.current = [];
    set(next);
  }
  function change(key: keyof Style, val: string | number) {
    edit({ ...lib, [name]: { ...s, [key]: val } });
  }
  function copy() {
    if (!s || !canEdit) return;
    const { copy, library } = duplicate(lib, name);
    edit(library);
    pick(copy);
    search("");
    if (!onCanvas) view("Огляд");
  }
  function move(back = true) {
    const a = back ? past : future,
      b = back ? future : past;
    const next = a.current.pop();
    if (next) {
      b.current.push(lib);
      set(next);
    }
  }
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (catalog || modal || e.defaultPrevented) return;
      if (page !== "Компоненти" && !onCanvas) {
        if (e.key === "Escape") backToEditor();
        return;
      }
      if (e.key === "Escape") focusCanvas(false);
      if (
        (e.metaKey || e.ctrlKey) &&
        e.key.toLowerCase() === "d" &&
        !(e.target instanceof HTMLInputElement)
      ) {
        e.preventDefault();
        copy();
      }
      if (
        (e.metaKey || e.ctrlKey) &&
        e.key === "z" &&
        !(e.target instanceof HTMLInputElement)
      ) {
        e.preventDefault();
        move(!e.shiftKey);
      }
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });
  function status(value: string) {
    remember({ ...selection, [name]: value });
  }
  const canvas = useRef<HTMLDivElement>(null);
  function locate(id: Name) {
    canvas.current
      ?.querySelector<HTMLElement>('[data-sample="' + id + '"]')
      ?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }
  useEffect(() => {
    if (onCanvas && isHidden && visible.length) {
      pick(visible[0]);
      search("");
    } else if (onCanvas) locate(name);
    else canvas.current?.scrollTo(0, 0);
  }, [name, tab, onCanvas]);

  const [uploaded, storeFonts] = useState(initial.fonts);
  const fonts = uploaded.length > data.fonts.length ? uploaded : data.fonts;

  function inspect(next: Inspection) {
    setPopup((old) => (old?.anchor === next.anchor ? undefined : next));
  }
  useEffect(() => setPopup(undefined), [tab, modal, page, catalog]);
  useEffect(() => {
    if (location.hash === "#catalog") return;
    if (onCanvas && location.hash !== "#canvas")
      history.replaceState(null, "", "#canvas");
    else if (!onCanvas && location.hash === "#canvas")
      history.replaceState(null, "", location.pathname + location.search);
  }, [onCanvas, catalog]);
  useEffect(() => {
    if (!onCanvas) setPopup(undefined);
  }, [name]);
  const canvasState =
    kind === "Modal" && !s?.layout && !selection[name] ? "Open" : state;
  function changePreview(nextState: string, nextVariant: string) {
    status(nextState);
    select(nextVariant);
    if (onCanvas && popup)
      setPopup({
        anchor: popup.anchor,
        id: name,
        state: nextState,
        variant: nextVariant,
      });
  }
  const controls = (
    <div className="sampleControls">
      {variants.length > 1 && (
        <select
          aria-label="Варіант"
          value={variant}
          onChange={(e) =>
            changePreview(onCanvas ? canvasState : state, e.target.value)
          }
        >
          {variants.map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
      )}
      <select
        aria-label="Стан"
        value={onCanvas ? canvasState : state}
        onChange={(e) => changePreview(e.target.value, variant)}
      >
        {states.map((v) => (
          <option key={v}>{v}</option>
        ))}
      </select>
    </div>
  );

  const iconName = iconTarget ?? name;
  const toolTarget = ruleTarget
    ? {
        ...tools,
        id: ruleTarget.id,
        state: ruleTarget.state ?? state,
        variant: ruleTarget.variant ?? variant,
      }
    : tools;
  function renderSettings(request: Inspection) {
    const { id: name, group } = request,
      s = lib[name],
      kind = base(name);
    const update = (next: Style) => edit({ ...lib, [name]: next });
    const layoutId =
      request.parentLayout && request.owner ? request.owner : name;
    const d = design(lib);
    const scopes = scopesFor(
      d,
      request.state ?? state,
      request.variant ?? variant,
      width,
    ).reverse();
    function ruleField(k: keyof Style) {
      const rules = d.rules[name];
      if (!rules) return null;
      const scope = scopes.find((scope) => rules[scope]?.[k] !== undefined);
      if (!scope) return null;
      const raw = rules[scope][k];
      const bound = typeof raw === "string" && raw.startsWith("$");
      const value = bound ? token(d, raw.slice(1)) : raw;
      return (
        <button
          className="ruleLink"
          key={k}
          title={"Редагувати правило · " + labels[k]}
          onClick={() => setPopup({ ...request, group: "Правила", scope })}
        >
          <span>
            {labels[k]}
            <small>{bound ? raw : "Правило"}</small>
          </span>
          <b>{value} ↗</b>
        </button>
      );
    }
    const stateName = request.state ?? state,
      variantName = request.variant ?? variant;
    const scopeForPreview =
      variantName !== "Primary" && stateName !== "Default"
        ? "x:" + variantName + "/" + stateName
        : stateName !== "Default"
          ? "s:" + stateName
          : variantName !== "Primary"
            ? "v:" + variantName
            : "base";
    function systemFor(page: Destination) {
      setRuleTarget(request);
      setPage(page);
    }
    return (
      <Inspector
        key={name}
        context={
          onCanvas && request.anchor.dataset.sample ? (
            <CanvasLayers
              root={tools.id}
              lib={lib}
              inspect={setPopup}
              zoom={zoom}
              request={request}
              controls={controls}
            />
          ) : undefined
        }
        request={request}
        lib={lib}
        root={tools.id}
        close={() => setPopup(undefined)}
        select={(group, parentLayout) =>
          setPopup({ ...request, group, parentLayout })
        }
        edit={edit}
      >
        {onCanvas &&
          scopeForPreview !== "base" &&
          group &&
          ["Кольори", "Текст", "Контур", "Відступи", "Іконка"].includes(
            group,
          ) && (
            <div className="sharedNote">
              Загальні властивості
              <button
                className="partLayout"
                onClick={() =>
                  setPopup({
                    ...request,
                    group: "Правила",
                    scope: scopeForPreview,
                  })
                }
              >
                Лише {scopeForPreview.slice(2)} ↗
              </button>
            </div>
          )}
        {group === "Правила" && (
          <section className="inlineRules">
            <RulesPanel
              initialScope={
                request.scope ?? (onCanvas ? scopeForPreview : undefined)
              }
              tools={{
                lib,
                id: name,
                edit,
                state: request.state ?? state,
                variant: request.variant ?? variant,
              }}
              d={design(lib)}
              save={(next) => {
                try {
                  checkDesign(next);
                  edit({ ...lib, $design: next });
                  warn("");
                } catch (error) {
                  warn(String(error));
                }
              }}
            />
          </section>
        )}
        {group === "Макет" && (
          <Builder
            key={layoutId}
            gapControl={
              <button
                onClick={() =>
                  setPopup({
                    anchor: request.anchor,
                    id: layoutId,
                    group: "Відступи",
                    state: request.parentLayout ? state : request.state,
                    variant: request.parentLayout ? variant : request.variant,
                  })
                }
              >
                Налаштувати відступи ↗
              </button>
            }
            compact
            initialPart={request.part}
            id={layoutId}
            lib={lib}
            update={(layout) => {
              const next = { ...lib[layoutId], layout };
              delete next.gap;
              edit({ ...lib, [layoutId]: next });
            }}
          />
        )}
        {group === "Компонент" && (
          <section className="componentActions">
            <button
              onClick={() => {
                const {
                  label,
                  layout,
                  iconId,
                  iconPosition,
                  iconColor,
                  iconSize,
                  textStyle,
                  ...style
                } = s;
                const preset = textStyle
                  ? textStyles(lib)[textStyle]
                  : undefined;
                if (preset) {
                  const { family, font, weight, tracking, leading } = preset;
                  Object.assign(style, {
                    family,
                    font,
                    weight,
                    tracking,
                    leading,
                  });
                }
                copyStyle({ source: display(lib, name), style });
              }}
            >
              <Copy />
              Копіювати стиль
            </button>
            {clipboard && (
              <button
                disabled={!canEdit}
                onClick={() => {
                  const {
                    label,
                    layout,
                    iconId,
                    iconPosition,
                    iconColor,
                    iconSize,
                  } = s;
                  update({
                    ...clipboard.style,
                    label,
                    layout,
                    iconId,
                    iconPosition,
                    iconColor,
                    iconSize,
                    ...(layout ? { gap: undefined } : {}),
                  });
                }}
              >
                Вставити стиль · {clipboard.source}
              </button>
            )}
            {!compound(name) && (
              <button
                disabled={!canEdit}
                onClick={() => update({ ...templates[kind], label: s.label })}
              >
                Скинути до шаблону · {kind}
              </button>
            )}
            <button
              title="Відновити опублікований стиль"
              disabled={!active.lib[name]}
              onClick={() => {
                const published = active.lib[name];
                const next = {
                  ...lib,
                  [name]: { ...published, label: s.label, layout: s.layout },
                };
                const key = published.textStyle;
                if (key && !textStyles(lib)[key]) {
                  const original = textStyles(active.lib)[key];
                  const styles = textStyles(lib);
                  const names = new Set(
                    Object.values(styles).map((t) => t.name.toLowerCase()),
                  );
                  let restored = original.name,
                    i = 1;
                  while (names.has(restored.toLowerCase()))
                    restored = original.name.slice(0, 48) + " · " + i++;
                  next.$design = {
                    ...design(lib),
                    textStyles: {
                      ...styles,
                      [key]: { ...original, name: restored },
                    },
                  };
                }
                edit(next);
              }}
            >
              <History />
              Відновити опублікований стиль
            </button>
            <h3>
              <GitFork />
              Залежні компоненти
            </h3>
            <div className="chips">
              {affected([name], lib)
                .slice(1)
                .map((n) => (
                  <button
                    key={n}
                    onClick={() => {
                      pick(n);
                      setPopup(undefined);
                    }}
                  >
                    {display(lib, n)}
                  </button>
                ))}
              {affected([name], lib).length === 1 && "Немає"}
            </div>
          </section>
        )}
        {group === "Іконка" && (
          <section>
            {" "}
            {iconKinds.includes(kind) && (
              <>
                {kind === "Button" && (
                  <label>
                    Позиція іконки
                    <select
                      value={s.iconPosition ?? "left"}
                      onChange={(e) =>
                        update({
                          ...s,
                          iconPosition: e.target.value as Style["iconPosition"],
                        })
                      }
                    >
                      <option value="left">Зліва</option>
                      <option value="right">Справа</option>
                      <option value="only">Лише іконка</option>
                      <option value="none">Без іконки</option>
                    </select>
                  </label>
                )}
                {kind !== "Avatar" && s.iconPosition !== "none" && (
                  <>
                    <Field
                      k="iconSize"
                      style={s}
                      update={update}
                      fallback={
                        kind === "Select"
                          ? 16
                          : kind === "Icon" || kind === "IconButton"
                            ? s.font
                            : kind === "Button" && s.iconId
                              ? s.font + 2
                              : 15
                      }
                    />
                    {!s.iconId &&
                      (ruleField("iconColor") ?? (
                        <label>
                          Колір іконки
                          <input
                            type="color"
                            value={s.iconColor ?? s.ink ?? "#262631"}
                            onChange={(e) =>
                              update({ ...s, iconColor: e.target.value })
                            }
                          />
                          {s.iconColor && (
                            <button
                              onClick={() =>
                                update({ ...s, iconColor: undefined })
                              }
                            >
                              Авто
                            </button>
                          )}
                        </label>
                      ))}
                  </>
                )}
                {s.iconId ? (
                  <button
                    onClick={() =>
                      edit({ ...lib, [name]: { ...s, iconId: undefined } })
                    }
                  >
                    Скинути іконку
                  </button>
                ) : null}
                <button
                  className="pickIcon"
                  onClick={() => {
                    setIconTarget(name);
                    setPage("Іконки");
                  }}
                >
                  {s.iconId ? (
                    <img
                      src={"/icons/" + s.iconId}
                      width="18"
                      height="18"
                      alt=""
                    />
                  ) : (
                    <Shapes />
                  )}
                  {s.iconId ? "Змінити іконку" : "Вибрати з бібліотеки"}
                </button>
              </>
            )}
          </section>
        )}
        {group === "Кольори" &&
          (ruleField("color") ?? (
            <section>
              {" "}
              <label>
                Акцент{" "}
                <span className="paint">
                  <input
                    type="color"
                    value={s.color}
                    onChange={(e) =>
                      update({ ...s, color: e.target.value.toUpperCase() })
                    }
                  />
                  {s.color}
                </span>
              </label>
              <div className="colors">
                {[
                  "#6546E8",
                  "#2463EB",
                  "#0891B2",
                  "#098563",
                  "#DA364D",
                  "#E77715",
                  "#262631",
                ].map((c) => (
                  <button
                    key={c}
                    title={c}
                    style={{ background: c }}
                    onClick={() => update({ ...s, color: c })}
                  >
                    {s.color === c && <Check color="white" />}
                  </button>
                ))}
              </div>
            </section>
          ))}
        <Details
          ruleField={ruleField}
          gapControl={
            <GapControl
              lib={lib}
              id={name}
              edit={edit}
              state={request.state ?? state}
              variant={request.variant ?? variant}
            />
          }
          group={group ?? ""}
          key={name}
          style={s}
          update={(next) => edit({ ...lib, [name]: next })}
        >
          <label>
            Стиль тексту
            <select
              aria-label="Стиль тексту"
              value={s.textStyle ?? ""}
              onChange={(e) => {
                const next = { ...s };
                if (e.target.value) next.textStyle = e.target.value;
                else delete next.textStyle;
                edit({ ...lib, [name]: next });
              }}
            >
              <option value="">Локальний</option>
              {Object.entries(textStyles(lib)).map(([key, t]) => (
                <option key={key} value={key}>
                  {t.name}
                </option>
              ))}
            </select>
          </label>
          <button
            className="manageType"
            onClick={() => systemFor("Типографіка")}
          >
            Керувати стилями
          </button>
          {ruleField("family") ??
            (!s.textStyle && (
              <FontPicker
                fonts={fonts}
                family={s.family}
                choose={(family) => update({ ...s, family })}
              />
            ))}
        </Details>
      </Inspector>
    );
  }
  function sample(l: Library) {
    if (!l[name]) return <p>Ще не опубліковано</p>;
    return (
      <UI
        name={name}
        lib={l}
        key={name + state}
        state={state}
        variant={variant}
        icon={icon}
      />
    );
  }
  return (
    <div
      className="shell"
      data-section={page}
      data-left={foldLeft}
      data-focus={focusMode && (onCanvas || page === "Компоненти")}
    >
      <header className="top">
        <div className="brand" aria-label="Prism">
          <Mark />
          Prism
        </div>
        <Navigation current={page} navigate={navigate} />
        <span
          className="saved"
          role="status"
          title={error || (dirty ? "Збереження…" : "Збережено")}
        >
          <Cloud />
          {error ? "Помилка" : dirty ? "Збереження…" : "Збережено"}
        </span>
        <button title="Історія версій" onClick={() => show("Історія версій")}>
          <History />
        </button>
        <a href={demo(project)} aria-label="Демо" target="_blank">
          Демо <ExternalLink />
        </a>
        <button
          className="primary"
          disabled={!data.user.rights.includes("release")}
          onClick={() => {
            choose("release");
            show("Публікація");
          }}
        >
          Опублікувати <ArrowUpRight />
        </button>
      </header>
      {system && (
        <SystemPanel
          key={page}
          start={page === "Система" ? "Огляд" : page}
          tools={toolTarget}
          extra={{
            Типографіка: <TypeStyles {...toolTarget} fonts={fonts} />,
            Огляд: (
              <>
                <div className="dsRow">
                  {[
                    ["Компонентів", keys(lib).length],
                    ["Токенів", Object.keys(design(lib).tokens).length],
                    ["Змінено", changed.length],
                    ["Проєктів", Object.keys(data.active).length],
                  ].map(([k, v]) => (
                    <div className="dsItem" key={k}>
                      <b>{k}</b>
                      <strong>{v}</strong>
                    </div>
                  ))}
                </div>
                <h3>Чернетка · {data.libraryName}</h3>
                {[
                  ...new Set([
                    ...Object.keys(textStyles(lib)),
                    ...Object.keys(textStyles(active.lib)),
                  ]),
                ].map((key) => {
                  const before = textStyles(active.lib)[key],
                    after = textStyles(lib)[key];
                  return (
                    JSON.stringify(before) !== JSON.stringify(after) && (
                      <p key={key}>
                        Стиль тексту · {after?.name ?? before.name} ·{" "}
                        {before ? (after ? "змінено" : "видалено") : "додано"}
                      </p>
                    )
                  );
                })}
                {changed.map((n) => (
                  <button
                    key={n}
                    disabled={!lib[n]}
                    onClick={() => {
                      pick(n);
                      backToEditor();
                      view("Порівняння");
                    }}
                  >
                    {display(lib[n] ? lib : active.lib, n)}
                  </button>
                ))}
                <h3>Останні випуски</h3>
                {data.releases.slice(0, 6).map((r) => (
                  <div className="dsItem" key={r.version}>
                    <b>v{r.version}</b>
                    {r.note}
                    <small>{new Date(r.date).toLocaleString("uk-UA")}</small>
                  </div>
                ))}
              </>
            ),
            Інтеграції: (
              <>
                <h3>Figma</h3>
                <button
                  className="primary"
                  onClick={() => {
                    backToEditor();
                    show("Імпорт із Figma");
                  }}
                >
                  Імпортувати або експортувати стиль
                </button>
                <a download href="/figma.zip">
                  Плагін для Figma
                </a>
                <h3>GitHub Actions</h3>
                <p>
                  У вихідному коді є .github/workflows/prism.yml. Після
                  додавання до репозиторію сценарій збирає SDK і плагін та
                  запускає тести для pull request. Репозиторій не підключено.
                </p>
                <h3>API активної версії</h3>
                <pre>{api + "&project=" + encodeURIComponent(project)}</pre>
              </>
            ),
            Шаблони: (
              <Patterns
                tools={tools}
                done={(n) => {
                  pick(n);
                  search("");
                  view("Конструктор");
                  backToEditor();
                }}
              />
            ),
            Команда: (
              <Team
                activity={data.activity}
                user={data.user}
                dirty={dirty || busy}
              />
            ),
            Якість: (
              <Quality lib={lib} active={active.lib} versions={data.releases} />
            ),
            Розробникам: s ? (
              <Developer tools={tools} project={project} active={active.lib} />
            ) : (
              <p>Немає компонентів</p>
            ),
            Playground: s ? (
              <Playground tools={tools} />
            ) : (
              <p>Немає компонентів</p>
            ),
            Бібліотеки: (
              <Workspace
                data={data}
                lib={lib}
                send={send}
                dirty={dirty || busy}
              />
            ),
            Залежності: s ? (
              <Dependencies lib={lib} id={name} />
            ) : (
              <p>Немає компонентів</p>
            ),
          }}
        />
      )}
      {page === "Шрифти" && (
        <FontLibrary fonts={fonts} store={storeFonts} close={backToEditor} />
      )}
      {page === "Іконки" && (
        <Icons
          actionText={
            base(iconName) === "Button" ? "Для кнопки" : "Застосувати іконку"
          }
          close={backToEditor}
          apply={
            lib[iconName] && iconKinds.includes(base(iconName))
              ? (id) => {
                  edit({
                    ...lib,
                    [iconName]: {
                      ...lib[iconName],
                      iconId: id,
                      ...(lib[iconName].iconPosition === "none"
                        ? { iconPosition: "left" as const }
                        : {}),
                    },
                  });

                  backToEditor();
                }
              : undefined
          }
        />
      )}
      {catalog && (
        <Catalog
          lib={lib}
          close={() => {
            setCatalog(false);
            if (location.hash === "#catalog")
              history.replaceState(
                null,
                "",
                location.pathname + location.search,
              );
          }}
          choose={(n) => {
            search("");
            pick(n);
            backToEditor();
            view("Огляд");
          }}
        />
      )}
      <aside className="left">
        <button className="allComponents" onClick={() => setCatalog(true)}>
          <Grid2X2 />
          Каталог · {visible.length}
        </button>
        {!!hidden.length && (
          <button
            className="hiddenToggle"
            aria-pressed={isHidden}
            disabled={!visible.length}
            onClick={() => {
              pick(isHidden ? visible[0] : hidden[0]);
              search("");
              backToEditor();
              view("Огляд");
            }}
          >
            {isHidden && visible.length ? (
              <>
                <Eye />
                Видимі · {visible.length}
              </>
            ) : (
              <>
                <EyeOff />
                Приховані · {hidden.length}
              </>
            )}
          </button>
        )}
        <div className="library">
          <Box />
          <strong>{data.libraryName}</strong>
          <small>v{active.version}</small>
        </div>
        <label className="search">
          <Search />
          <input
            placeholder="Пошук компонентів"
            value={query}
            onChange={(e) => search(e.target.value)}
          />
        </label>
        {["Базові", "Складені"].map((title, i) => (
          <div key={title}>
            <h4>
              <span>
                {title} ·{" "}
                {listed.filter((n) => Number(compound(n)) === i).length}
              </span>
              {i === 0 && !isHidden && (
                <button
                  aria-label="Створити базовий"
                  title="Створити базовий"
                  disabled={!canEdit}
                  onClick={() => {
                    rename("");
                    setTemplate(compound(name) ? "Button" : kind);
                    show("Новий базовий компонент");
                  }}
                >
                  <Plus />
                </button>
              )}
            </h4>
            {i === 1 && !isHidden && (
              <button
                className="createLayout"
                onClick={() => {
                  rename("");
                  show("Новий складений компонент");
                }}
              >
                <Plus />
                Створити складений
              </button>
            )}
            {listed.map((n) => {
              const j = names.indexOf(base(n));
              const Icon = icons[j];
              return (
                (compound(n) ? 1 : 0) === i &&
                matchName(lib, n, query) && (
                  <button
                    key={n}
                    className={n === name ? "selected" : ""}
                    onClick={() => {
                      pick(n);
                      if (onCanvas) {
                        locate(n);
                        if (!compound(n) && tab === "Конструктор")
                          view("Огляд");
                      } else if (tab !== "Anatomy")
                        view(lib[n].layout ? "Конструктор" : "Огляд");
                    }}
                  >
                    <Icon />
                    <span className="componentName">{display(lib, n)}</span>
                    {changed.includes(n) && (
                      <em aria-hidden="true" title="Зміни в чернетці" />
                    )}
                  </button>
                )
              );
            })}
          </div>
        ))}
        <footer>
          <button onClick={() => show("Імпорт із Figma")}>
            <Figma />
            Імпорт із Figma
          </button>
          <br />
          Демопроєкт
          <select
            aria-label="Демопроєкт"
            value={project}
            onChange={(e) => target(e.target.value)}
          >
            {Object.keys(data.active).map((p) => (
              <option key={p}>{p}</option>
            ))}
          </select>
        </footer>
      </aside>
      {!s ? (
        <main className="workspace emptyLibrary">
          <h2>Бібліотека порожня</h2>
          <p>Створіть складений компонент або відкрийте історію версій.</p>
          <button
            className="primary"
            disabled={!canEdit}
            onClick={() => {
              rename("");
              show("Новий складений компонент");
            }}
          >
            Створити компонент
          </button>
        </main>
      ) : (
        <main className="workspace">
          <div className="toolstrip">
            {!focusMode && (
              <button
                className="fold"
                title={foldLeft ? "Показати компоненти" : "Згорнути компоненти"}
                aria-pressed={foldLeft}
                onClick={() => hideLeft(!foldLeft)}
              >
                <PanelLeft />
              </button>
            )}
            {onCanvas ? (
              <div className="canvasContext">
                <Grid2X2 /> <span>Усі компоненти · {visible.length}</span>
                {visible.length > 0 && (
                  <button onClick={backToEditor} title="Відкрити компонент">
                    {label} ↗
                  </button>
                )}
              </div>
            ) : (
              <div className="tabs">
                {[
                  "Огляд",
                  "Anatomy",
                  "Порівняння",
                  "Код",
                  ...(compound(name) ? ["Конструктор"] : []),
                ].map((t, i) => {
                  const Icon = [
                    Layers,
                    ScanLine,
                    Columns2,
                    Code2,
                    PanelsTopLeft,
                  ][i];
                  return (
                    <button
                      className={tab === t ? "on" : ""}
                      key={t}
                      aria-pressed={tab === t}
                      onClick={() => view(t)}
                    >
                      <Icon />
                      {t}
                    </button>
                  );
                })}
              </div>
            )}
            <div className="bar">
              {!onCanvas && tab !== "Огляд" && tab !== "Anatomy" && (
                <b className="componentName" title={label}>
                  {label}
                </b>
              )}
              <button
                title="Перейменувати"
                onClick={() => {
                  rename(label);
                  show("Перейменувати");
                }}
              >
                <Pencil />
              </button>
              <button aria-label="Дублювати" title="Дублювати" onClick={copy}>
                <Copy />
              </button>
              <button
                disabled={!canEdit}
                title={isHidden ? "Показати компонент" : "Приховати компонент"}
                aria-label={
                  isHidden ? "Показати компонент" : "Приховати компонент"
                }
                onClick={toggleHidden}
              >
                {isHidden ? <Eye /> : <EyeOff />}
              </button>
              <button
                disabled={!canEdit}
                title="Видалити компонент"
                aria-label="Видалити компонент"
                className="removeLayout"
                onClick={() => {
                  confirmCascade(false);
                  show("Видалити компонент");
                }}
              >
                <Trash2 />
              </button>
              <span className="separator" />
              <button
                title="Скасувати"
                disabled={!past.current.length}
                onClick={() => move()}
              >
                <Undo2 />
              </button>
              <button
                title="Повторити"
                disabled={!future.current.length}
                onClick={() => move(false)}
              >
                <Redo2 />
              </button>
              <button
                aria-label={
                  focusMode ? "Вийти з режиму полотна" : "На все полотно"
                }
                title={focusMode ? "Вийти · Esc" : "На все полотно"}
                onClick={() => focusCanvas(!focusMode)}
              >
                {focusMode ? <Minimize2 /> : <Maximize2 />}
              </button>
            </div>
          </div>
          <div className="canvas" ref={canvas}>
            <div
              className="board"
              key={onCanvas ? "canvas" : name + tab}
              style={{ zoom: zoom / 100 }}
            >
              {onCanvas ? (
                <ComponentCanvas
                  lib={lib}
                  selected={name}
                  opened={popup?.anchor.dataset.sample as Name | undefined}
                  previewState={canvasState}
                  previewVariant={variant}
                  edit={edit}
                  canEdit={canEdit}
                  zoom={zoom}
                  scale={scale}
                  icon={icon}
                  selectLayer={setPopup}
                  onInspect={(id, anchor, state) => {
                    pick(id);
                    if (!compound(id) && tab === "Конструктор") view("Огляд");
                    if (id !== name) {
                      select("Primary");
                      remember({ ...selection, [id]: state });
                    }
                    inspect({
                      anchor,
                      id,
                      state,
                      variant: id === name ? variant : "Primary",
                    });
                  }}
                />
              ) : tab === "Anatomy" ? (
                <Anatomy
                  {...tools}
                  inspect={inspect}
                  controls={controls}
                  mode={popup?.group}
                  zoom={zoom}
                  icon={icon}
                  version={active.version}
                  open={(n) => {
                    pick(n);

                    focusCanvas(false);
                  }}
                />
              ) : building ? (
                <Builder
                  gapControl={<GapControl {...tools} />}
                  key={name}
                  lib={lib}
                  id={name}
                  update={(layout) => {
                    const next = { ...s, layout };
                    delete next.gap;
                    edit({ ...lib, [name]: next });
                  }}
                />
              ) : tab === "Огляд" || tab === "Конструктор" ? (
                <>
                  <div className="sheet">
                    <div className="sheetHead">
                      <div className="legend">
                        <div className="serial">
                          <i />
                          {compound(name) ? "Складені" : "Базові"}{" "}
                          <span>/</span> № {plateNumber(lib, name)}
                        </div>
                        <h1 title={label}>{label}</h1>
                        <div className="counts">
                          {kind === "Button" && (
                            <>
                              <b>{String(variants.length).padStart(2, "0")}</b>{" "}
                              {countForm(
                                variants.length,
                                "варіант",
                                "варіанти",
                                "варіантів",
                              )}{" "}
                              <span />
                            </>
                          )}
                          <b>{String(states.length).padStart(2, "0")}</b>{" "}
                          {countForm(states.length, "стан", "стани", "станів")}
                        </div>
                      </div>
                      <Drawing
                        Icon={icons[names.indexOf(kind)]}
                        radius={resolve(lib, name, state, variant).radius}
                      />
                    </div>
                    <div className="quickTools">
                      <span className="currentSample">
                        {variants.length > 1 ? variant + " · " : ""}
                        {state}
                      </span>
                      <div className="quickGroups">
                        {sections(name).map((group) => {
                          const Icon = groups[group];
                          return (
                            <button
                              key={group}
                              aria-label={"Налаштувати · " + group}
                              aria-pressed={popup?.group === group}
                              onClick={(e) =>
                                inspect({
                                  anchor: e.currentTarget,
                                  group,
                                  id: name,
                                })
                              }
                            >
                              <Icon />
                              {group}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                    <div className="paper gallery">
                      {kind === "Button" ? (
                        <div
                          className={
                            states.length > 6 ? "matrix grouped" : "matrix"
                          }
                          style={{
                            gridTemplateColumns:
                              "auto repeat(" +
                              states.length +
                              ", minmax(max-content,1fr))",
                          }}
                        >
                          <span />
                          {states.map((st) => (
                            <small key={st}>{st}</small>
                          ))}
                          {variants.map((v) => (
                            <div key={v} className="row">
                              <small>{v}</small>
                              {states.map((st) => (
                                <div className="tile" key={st} data-state={st}>
                                  <div inert>
                                    <UI
                                      lib={lib}
                                      name={name}
                                      variant={v}
                                      state={st}
                                    >
                                      Button
                                    </UI>
                                  </div>
                                  <button
                                    aria-label={v + " · " + st}
                                    aria-pressed={v === variant && state === st}
                                    onClick={() => {
                                      select(v);
                                      status(st);
                                    }}
                                  />
                                </div>
                              ))}
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className={"examples " + kind}>
                          {states.map((st) => (
                            <div className="tile" key={st}>
                              <small>{st}</small>
                              <div inert>
                                <UI
                                  lib={lib}
                                  name={name}
                                  state={st}
                                  variant={variant}
                                />
                              </div>
                              <button
                                aria-label={"Вибрати стан " + st}
                                aria-pressed={state === st}
                                onClick={() => {
                                  status(st);
                                }}
                              />
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="paper preview">
                    <span>Вибраний стан · {state}</span>
                    <div>{sample(lib)}</div>
                  </div>
                </>
              ) : tab === "Код" ? (
                <pre>
                  {'<UI name="' +
                    name +
                    '" lib={library} />\n\n' +
                    JSON.stringify(s, null, 2)}
                </pre>
              ) : (
                <div className="paper compare">
                  <section>
                    <h4>
                      {project} · v{active.version}
                    </h4>
                    {sample(active.lib)}
                  </section>
                  <section>
                    <h4>Чернетка</h4>
                    {sample(lib)}
                  </section>
                </div>
              )}
            </div>
          </div>
          <div className="zoom">
            <button
              aria-label="Зменшити"
              onClick={() => scale(Math.max(40, zoom - 10))}
            >
              <Minus />
            </button>
            <button onClick={() => scale(100)}>{zoom}%</button>
            <button
              aria-label="Збільшити"
              onClick={() => scale(Math.min(160, zoom + 10))}
            >
              <Plus />
            </button>
          </div>
        </main>
      )}
      {popup && lib[popup.id] && renderSettings(popup)}
      {error && (
        <div role="alert">
          {error}
          {dirty && (
            <button
              onClick={() =>
                exportText("prism-draft.json", JSON.stringify(lib, null, 2))
              }
            >
              Завантажити чернетку
            </button>
          )}
        </div>
      )}
      <dialog
        ref={dialog}
        onCancel={(e) => {
          if (busy) e.preventDefault();
          else show("");
        }}
      >
        <header>
          {modal}
          <button disabled={busy} aria-label="Закрити" onClick={() => show("")}>
            <X />
          </button>
        </header>
        <p>
          {["Видалити компонент", "Імпорт із Figma"].includes(modal) ? (
            data.libraryName + " · Чернетка"
          ) : (
            <>
              Локальне демо · {project} · активна v{active.version}
            </>
          )}
        </p>
        {modal === "Видалити компонент" ? (
          <>
            <h3>{label}</h3>
            <p>
              Компонент і його правила буде видалено з бібліотеки без можливості
              скасування. Опубліковані версії залишаться без змін.
            </p>
            {!!parents.length && (
              <div className="deleteImpact">
                <strong>Використовують · {parents.length}</strong>
                <ul>
                  {parents.map((n) => (
                    <li key={n}>{display(lib, n)}</li>
                  ))}
                </ul>
                <label>
                  <input
                    type="checkbox"
                    checked={cascade}
                    onChange={(e) => confirmCascade(e.target.checked)}
                  />{" "}
                  Також видалити всі перелічені компоненти
                </label>
                <p>
                  Щоб зберегти ці компоненти, приховайте «{label}» або спочатку
                  приберіть залежності.
                </p>
              </div>
            )}
            {error && <p role="alert">{error}</p>}
            <div className="deleteActions">
              <button disabled={busy} onClick={() => show("")}>
                Скасувати
              </button>
              <button
                className="deleteForever"
                disabled={busy || !canEdit || (!!parents.length && !cascade)}
                onClick={() =>
                  send("save", undefined, removeComponents(lib, name, cascade))
                }
              >
                Видалити назавжди
                {parents.length ? " · " + (parents.length + 1) : ""}
              </button>
            </div>
          </>
        ) : creating || modal === "Перейменувати" ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (available(lib, newLabel, creating ? undefined : name)) {
                if (basic) {
                  const id: Name = `${template}_${crypto.randomUUID()}`;
                  edit({
                    ...lib,
                    [id]: { ...templates[template], label: newLabel.trim() },
                  });
                  pick(id);
                  backToEditor();
                  view("Anatomy");
                } else if (creating) {
                  const id: Name = `Card_${crypto.randomUUID()}`;
                  edit({
                    ...lib,
                    [id]: {
                      color: "#6546E8",
                      radius: 12,
                      px: 20,
                      py: 20,
                      font: 14,
                      label: newLabel.trim(),
                      layout: emptyLayout(),
                    },
                  });
                  pick(id);
                  backToEditor();
                  view("Конструктор");
                } else change("label", newLabel.trim());
                search("");
                show("");
              }
            }}
          >
            {basic && (
              <label>
                Базовий тип
                <select
                  className="note"
                  value={template}
                  onChange={(e) => setTemplate(e.target.value as Base)}
                >
                  {names
                    .filter((n) => !compound(n))
                    .map((n) => (
                      <option key={n}>{n}</option>
                    ))}
                </select>
              </label>
            )}
            <label>
              Назва компонента
              <input
                className="note"
                autoFocus
                ref={(el) => {
                  if (el && modal === "Перейменувати" && !dialog.current?.open)
                    el.select();
                }}
                maxLength={60}
                value={newLabel}
                onChange={(e) => rename(e.target.value)}
              />
            </label>
            <p>
              {!newLabel.trim()
                ? "Введіть назву"
                : !available(lib, newLabel, creating ? undefined : name)
                  ? "Ця назва вже зайнята"
                  : basic
                    ? "Відкриється редактор Anatomy зі стандартним стилем."
                    : creating
                      ? "Після створення додайте елементи в конструкторі."
                      : "Назва зміниться в бібліотеці. Ключ у коді залишиться тим самим."}
            </p>
            <button
              className="primary"
              disabled={!available(lib, newLabel, creating ? undefined : name)}
            >
              {creating ? "Створити" : "Зберегти назву"}
            </button>
          </form>
        ) : modal === "Імпорт із Figma" ? (
          <Import
            lib={lib}
            apply={(next, n) => {
              edit(next);
              pick(n);
              view("Огляд");
              show("");
            }}
          />
        ) : modal === "Публікація" ? (
          <>
            <p>Зміни проти активної версії</p>
            {review(lib, active.lib).map((issue, i) => (
              <p className="dsError" key={i}>
                {issue}
              </p>
            ))}
            {JSON.stringify(lib.$design) !==
              JSON.stringify(active.lib.$design) && (
              <p>
                Змінено дизайн-систему · {design(lib).theme} ·{" "}
                {design(lib).density}
              </p>
            )}
            {[
              ...new Set([
                ...Object.keys(textStyles(lib)),
                ...Object.keys(textStyles(active.lib)),
              ]),
            ].map((key) => {
              const before = textStyles(active.lib)[key],
                after = textStyles(lib)[key];
              return (
                JSON.stringify(before) !== JSON.stringify(after) && (
                  <p key={key}>
                    Стиль тексту · {after?.name ?? before.name} ·{" "}
                    {before ? (after ? "змінено" : "видалено") : "додано"}
                  </p>
                )
              );
            })}
            {changed.map((n) => (
              <div key={n}>
                <b>{display(lib[n] ? lib : active.lib, n)}</b>
                {!lib[n]
                  ? " · Вилучено"
                  : !active.lib[n]
                    ? " · Новий компонент"
                    : null}
                {JSON.stringify(lib[n]?.layout) !==
                  JSON.stringify(active.lib[n]?.layout) && (
                  <p>
                    Структура · {active.lib[n]?.layout?.parts.length ?? 0} →{" "}
                    {lib[n]?.layout?.parts.length ?? 0} елем.{" "}
                    {lib[n]?.layout?.parts
                      .map((p) =>
                        p.ref === "Text" ? p.text : display(lib, p.ref),
                      )
                      .join(" · ")}
                  </p>
                )}
                {(
                  Object.keys(labels).filter((k) => k !== "layout") as Exclude<
                    keyof Style,
                    "layout"
                  >[]
                )
                  .filter((k) => lib[n]?.[k] !== active.lib[n]?.[k])
                  .map((k) => (
                    <p key={k}>
                      {labels[k]}　
                      {k === "textStyle"
                        ? (textStyles(active.lib)[
                            active.lib[n]?.textStyle ?? ""
                          ]?.name ?? "Локальний")
                        : k === "family"
                          ? fontName(fonts, active.lib[n]?.family)
                          : (active.lib[n]?.[k] ??
                            (k === "label" ? n : "Авто"))}{" "}
                      →{" "}
                      {k === "textStyle"
                        ? (textStyles(lib)[lib[n]?.textStyle ?? ""]?.name ??
                          "Локальний")
                        : k === "family"
                          ? fontName(fonts, lib[n]?.family)
                          : (lib[n]?.[k] ?? "Авто")}
                    </p>
                  ))}
              </div>
            ))}
            <p>
              Вплив ·{" "}
              {affected(changed, lib)
                .map((n) => display(lib[n] ? lib : active.lib, n))
                .join(", ") || "Без змін"}
            </p>
            <p>
              Рекомендована зміна версії ·{" "}
              {review(lib, active.lib).some((m) =>
                m.toLowerCase().includes("видалено"),
              )
                ? "Major"
                : changed.some((n) => !active.lib[n])
                  ? "Minor"
                  : "Patch"}
            </p>
            <select value={bump} onChange={(e) => level(e.target.value)}>
              <option value="patch">Patch</option>
              <option value="minor">Minor</option>
              <option value="major">Major</option>
            </select>
            <details>
              <summary>Перевірка якості перед випуском</summary>
              <Quality lib={lib} active={active.lib} />
            </details>
            <input
              className="note"
              placeholder="Опис змін"
              value={note}
              onChange={(e) => write(e.target.value)}
            />
            {["release", "live"].map((m, i) => (
              <label className="option" key={m}>
                <input
                  type="radio"
                  checked={mode === m}
                  onChange={() => choose(m)}
                />
                {i ? "Одразу на прод" : "Лише випустити версію"}
              </label>
            ))}
            <button
              className="primary"
              disabled={busy}
              onClick={() => send(mode)}
            >
              Підтвердити публікацію
            </button>
          </>
        ) : (
          data.releases.map((r) => (
            <div className="release" key={r.version}>
              <b>
                v{r.version} · {r.note}
              </b>
              <p>
                {new Date(r.date).toLocaleString("uk-UA")} ·{" "}
                {r.author || "Локальний дизайнер"}
              </p>
              <button
                onClick={() => {
                  edit(completeBasics(r.lib));
                  show("");
                }}
              >
                У чернетку
              </button>
              {active === r ? (
                <strong>Активна</strong>
              ) : (
                <button
                  className="primary"
                  disabled={busy}
                  onClick={() => send("activate", r.version)}
                >
                  {data.releases.indexOf(r) > data.releases.indexOf(active)
                    ? "Відкотити"
                    : "Активувати"}
                </button>
              )}
            </div>
          ))
        )}
        {error && <p>{error}</p>}
      </dialog>
    </div>
  );
}
const root = createRoot(document.getElementById("root")!);
fetch(api)
  .then((r) => r.json())
  .then((s) =>
    root.render(
      s.draft ? (
        <Studio initial={s} />
      ) : s === "Потрібен вхід" ? (
        <main className="dsBody login">
          <Team />
        </main>
      ) : (
        <a href="/">Відкрити основну бібліотеку</a>
      ),
    ),
  )
  .catch(() => root.render("API недоступний"));
