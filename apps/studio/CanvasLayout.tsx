import { useState, useRef, useLayoutEffect, type ReactNode } from "react";
import {
  AlignStartVertical,
  AlignStartHorizontal,
  Columns3,
  Rows3,
  Grip,
  Move,
  RotateCcw,
  Grid2X2,
  Check,
  Plus,
} from "lucide-react";
import { workspace } from "./Workspace";
import { design, type Placements } from "../../packages/sdk/design";
import {
  compound,
  visibleKeys,
  type Library,
  type Name,
} from "../../packages/sdk/model";

type Point = { x: number; y: number };
const origin = 16384;
const empty = { x: 0, y: 0 };
const snap = (n: number) => Math.round(n / 8) * 8;
function initialPositions(lib: Library) {
  let row = 0;
  const positions: Placements = {};
  const occupied = Object.values(design(lib).canvas ?? {});
  let old: Placements = {};
  if (!design(lib).canvas)
    try {
      old =
        JSON.parse(localStorage.getItem("prism.canvas." + workspace) ?? "{}") ??
        {};
    } catch {}
  for (const complex of [false, true]) {
    const ids = visibleKeys(lib).filter((n) => compound(n) === complex);
    const height = complex ? 456 : 224;
    ids.forEach((id, i) => {
      const offset = old[id];
      positions[id] = {
        x: (i % 3) * 352 + (Number.isFinite(offset?.x) ? offset!.x : 0),
        y:
          row +
          Math.floor(i / 3) * height +
          (Number.isFinite(offset?.y) ? offset!.y : 0),
      };
      const p = positions[id]!;
      if (!design(lib).canvas?.[id] && occupied.length) {
        while (
          occupied.some(
            (q) => q && Math.abs(q.x - p.x) < 336 && Math.abs(q.y - p.y) < 216,
          )
        )
          p.y += height;
        occupied.push(p);
      }
    });
    row += Math.ceil(ids.length / 3) * height + 48;
  }
  return { ...positions, ...design(lib).canvas };
}
export function useCanvasLayout(
  lib: Library,
  edit: (l: Library) => void,
  canEdit: boolean,
  zoom: number,
  scale: (n: number) => void,
) {
  const [free, setFree] = useState(false);
  const [multi, setMulti] = useState<Name[]>([]);
  const [section, setSection] = useState("");
  const [drag, setDrag] = useState<{ ids: Name[]; delta: Point }>();
  const ref = useRef<HTMLDivElement>(null);
  const positions = initialPositions(lib);
  const ids = visibleKeys(lib);
  const selected = multi.filter((id) => ids.includes(id));
  const [guides, setGuides] = useState(true);
  const [extent, expand] = useState(origin);
  const unit = zoom / 100;
  const offset = Math.max(
    extent,
    ...ids.map(
      (id) =>
        Math.max(Math.abs(positions[id]!.x), Math.abs(positions[id]!.y)) + 1024,
    ),
  );
  const cursor = useRef<Point | undefined>(undefined);
  const last = useRef({ unit, offset });
  useLayoutEffect(() => {
    const viewport = ref.current?.closest<HTMLElement>(".canvas");
    if (!viewport || !free) return;
    const el = viewport;
    el.scrollTo(offset * unit, offset * unit);
    last.current = { unit, offset };
    let pan: Point | undefined,
      space = false;
    function key(e: KeyboardEvent) {
      if (
        e.code === "Space" &&
        !(e.target as Element)?.closest(
          "input,textarea,button,select,[contenteditable]",
        )
      ) {
        space = e.type === "keydown";
        e.preventDefault();
      }
      if (e.key === "Escape") setMulti([]);
      if (e.type === "keyup" && e.code === "Space") space = false;
    }
    function down(e: PointerEvent) {
      if (
        e.button !== 1 &&
        !(
          e.button === 0 &&
          (space ||
            !(e.target as Element).closest(
              "button,select,input,article,.arrange",
            ))
        )
      )
        return;
      e.preventDefault();
      e.stopPropagation();
      el.setPointerCapture(e.pointerId);
      pan = { x: el.scrollLeft + e.clientX, y: el.scrollTop + e.clientY };
      el.style.cursor = "grabbing";
    }
    function move(e: PointerEvent) {
      if (!pan) return;
      el.scrollTo(pan.x - e.clientX, pan.y - e.clientY);
    }
    function up() {
      pan = undefined;
      el.style.cursor = "";
    }
    function grow() {
      if (
        Math.min(
          el.scrollLeft,
          el.scrollTop,
          el.scrollWidth - el.clientWidth - el.scrollLeft,
          el.scrollHeight - el.clientHeight - el.scrollTop,
        ) < 256
      ) {
        if (pan) return;
        expand((n) =>
          Math.min(Math.max(n, last.current.offset) + 8192, 2000000),
        );
      }
    }
    function wheel(e: WheelEvent) {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      const r = el.getBoundingClientRect();
      cursor.current = { x: e.clientX - r.left, y: e.clientY - r.top };
      scaleFromWheel(e.deltaY);
    }
    el.addEventListener("pointerdown", down, true);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
    el.addEventListener("scroll", grow);
    el.addEventListener("wheel", wheel, { passive: false });
    window.addEventListener("keydown", key);
    window.addEventListener("keyup", key);
    return () => {
      up();
      el.removeEventListener("pointerdown", down, true);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", up);
      el.removeEventListener("scroll", grow);
      el.removeEventListener("wheel", wheel);
      window.removeEventListener("keydown", key);
      window.removeEventListener("keyup", key);
      el.scrollTo(0, 0);
    };
  }, [free]);
  function scaleFromWheel(delta: number) {
    const n = Math.min(
      160,
      Math.max(40, Math.round(last.current.unit * 100) - Math.sign(delta) * 10),
    );
    if (n === last.current.unit * 100) cursor.current = undefined;
    scale(n);
  }
  useLayoutEffect(() => {
    const v = ref.current?.closest<HTMLElement>(".canvas");
    if (!free || !v) return;
    const p = cursor.current ?? { x: v.clientWidth / 2, y: v.clientHeight / 2 };
    const prev = last.current;
    const project = (x: number, c: number) =>
      ((x + c) / prev.unit - prev.offset + offset) * unit - c;
    v.scrollTo(project(v.scrollLeft, p.x), project(v.scrollTop, p.y));
    cursor.current = undefined;
    last.current = { unit, offset };
  }, [unit, offset, free]);
  function save(canvas: Placements) {
    if (canEdit) edit({ ...lib, $design: { ...design(lib), canvas } });
  }
  function change(
    list: Name[],
    fn: (id: Name) => Partial<NonNullable<Placements[Name]>>,
  ) {
    const next = { ...positions };
    for (const id of list) next[id] = { ...positions[id]!, ...fn(id) };
    save(next);
  }
  function members(id: Name) {
    const group = positions[id]?.group;
    return group ? ids.filter((n) => positions[n]?.group === group) : [id];
  }
  function toggle(id: Name) {
    const group = members(id);
    setMulti(
      selected.includes(id)
        ? selected.filter((n) => !group.includes(n))
        : [...new Set([...selected, ...group])],
    );
  }
  function translate(list: Name[], delta: Point) {
    change(list, (id) => ({
      x: positions[id]!.x + delta.x,
      y: positions[id]!.y + delta.y,
    }));
  }
  function align(axis: "x" | "y") {
    const value = Math.min(...selected.map((id) => positions[id]![axis]));
    change(selected, () => ({ [axis]: value }));
  }
  const sections = [
    ...new Set(ids.map((n) => positions[n]?.section).filter(Boolean)),
  ];
  function reset() {
    const defaults = initialPositions({
      ...lib,
      $design: { ...design(lib), canvas: {} },
    });
    change(ids, (id) => defaults[id]!);
    ref.current?.closest(".canvas")?.scrollTo(offset * unit, offset * unit);
  }
  function line(axis: "x" | "y") {
    const list = [...selected].sort(
      (a, b) => positions[a]![axis] - positions[b]![axis],
    );
    const start = positions[list[0]]!;
    const other = axis === "x" ? "y" : "x";
    let next = start[axis];
    const rects = new Map(
      Array.from(
        ref.current!.querySelectorAll<HTMLElement>("[data-sample]"),
      ).map((el) => [el.dataset.sample, el.parentElement!]),
    );
    change(list, (id) => {
      const card = rects.get(id)!;
      const at = next;
      next +=
        Math.ceil(
          ((axis === "x" ? card.offsetWidth : card.offsetHeight) + 32) / 8,
        ) * 8;
      return { [axis]: at, [other]: start[other] };
    });
  }
  const controls = (
    <div className="arrange" style={free ? { zoom: 1 / unit } : undefined}>
      <button
        aria-pressed={free}
        onClick={() => {
          setFree(!free);
          setMulti([]);
        }}
      >
        {free ? <Grid2X2 /> : <Move />}
        {free ? "Сітка" : "Вільне розміщення"}
      </button>
      {free && (
        <>
          {!selected.length && (
            <button
              title="Центрувати полотно"
              onClick={() =>
                ref.current
                  ?.closest(".canvas")
                  ?.scrollTo(offset * unit, offset * unit)
              }
            >
              До початку
            </button>
          )}
          {!selected.length && sections.length > 0 && (
            <select
              aria-label="Перейти до секції"
              value=""
              onChange={(e) => {
                const group = ids.filter(
                  (n) => positions[n]?.section === e.target.value,
                );
                if (!group.length) return;
                setMulti(canEdit ? group : []);
                const p = positions[group[0]]!;
                ref.current
                  ?.closest(".canvas")
                  ?.scrollTo((offset + p.x) * unit, (offset + p.y - 40) * unit);
              }}
            >
              <option value="">Секції</option>
              {sections.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          )}
          {canEdit && (
            <>
              {!selected.length && (
                <button
                  aria-pressed={guides}
                  onClick={() => setGuides(!guides)}
                >
                  Прив’язка · 8 px
                </button>
              )}
              {selected.length ? (
                <>
                  <button onClick={() => setMulti([])}>
                    Обрано · {selected.length} ×
                  </button>
                  {selected.length > 1 && (
                    <>
                      <button
                        title="У ряд"
                        aria-label="У ряд"
                        onClick={() => line("x")}
                      >
                        <Columns3 />
                      </button>
                      <button
                        title="У стовпчик"
                        aria-label="У стовпчик"
                        onClick={() => line("y")}
                      >
                        <Rows3 />
                      </button>
                      <button
                        title="Ліворуч"
                        aria-label="Ліворуч"
                        onClick={() => align("x")}
                      >
                        <AlignStartVertical />
                      </button>
                      <button
                        title="По верхньому краю"
                        aria-label="По верхньому краю"
                        onClick={() => align("y")}
                      >
                        <AlignStartHorizontal />
                      </button>
                      <button
                        onClick={() => {
                          const group = crypto.randomUUID();
                          change(selected, () => ({ group }));
                        }}
                      >
                        Згрупувати
                      </button>
                    </>
                  )}
                  {selected.some((id) => positions[id]?.group) && (
                    <button
                      onClick={() =>
                        change(selected, () => ({ group: undefined }))
                      }
                    >
                      Розгрупувати
                    </button>
                  )}
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (section.trim()) {
                        change(selected, () => ({ section: section.trim() }));
                        setSection("");
                      }
                    }}
                  >
                    <input
                      list="canvasSections"
                      aria-label="Назва секції"
                      placeholder="Назва секції"
                      maxLength={48}
                      value={section}
                      onChange={(e) => setSection(e.target.value)}
                    />
                    <datalist id="canvasSections">
                      {sections.map((s) => (
                        <option key={s} value={s} />
                      ))}
                    </datalist>
                    <button disabled={!section.trim()}>У секцію</button>
                  </form>
                  {selected.some((id) => positions[id]?.section) && (
                    <button
                      onClick={() =>
                        change(selected, () => ({ section: undefined }))
                      }
                    >
                      Із секції
                    </button>
                  )}
                </>
              ) : (
                <>
                  <button onClick={reset}>
                    <RotateCcw />
                    Вирівняти
                  </button>
                  <small>Тягніть фон · Ctrl / ⌘ + колесо · Shift + клік</small>
                </>
              )}
            </>
          )}
        </>
      )}
    </div>
  );
  return {
    free,
    ref,
    canEdit,
    positions,
    controls,
    selected,
    toggle,
    members,
    translate,
    offset,
    unit,
    drag,
    setDrag,
    guides,
  };
}
export function CanvasCard({
  layout: l,
  id,
  label,
  selected,
  children,
}: {
  layout: ReturnType<typeof useCanvasLayout>;
  id: Name;
  label: string;
  selected: boolean;
  children: ReactNode;
}) {
  const drag = useRef<Point | null>(null);
  const pos = l.positions[id]!;
  const active = l.drag?.ids.includes(id);
  const delta = active ? l.drag!.delta : empty;
  const marked = l.selected.includes(id);
  const moving = () => (marked ? l.selected : l.members(id));
  return (
    <article
      data-selected={selected}
      data-marked={marked}
      style={
        l.free
          ? {
              left: l.offset + pos.x + delta.x,
              top: l.offset + pos.y + delta.y,
              zIndex: active ? 4 : selected ? 3 : undefined,
            }
          : undefined
      }
      onClickCapture={(e) => {
        if (l.free && l.canEdit && e.shiftKey) {
          e.stopPropagation();
          l.toggle(id);
        }
      }}
    >
      {children}
      {l.free && pos.section && (
        <small className="sectionTag">{pos.section}</small>
      )}
      {l.free && l.canEdit && (
        <>
          <button
            className="dragHandle"
            aria-label={"Перемістити " + label}
            title="Перетягніть або використайте стрілки"
            onPointerDown={(e) => {
              if (e.button !== 0 || e.shiftKey) return;
              e.currentTarget.setPointerCapture(e.pointerId);
              drag.current = { x: e.clientX, y: e.clientY };
            }}
            onPointerMove={(e) => {
              if (!drag.current) return;
              const move = (a: number, b: number) =>
                l.guides
                  ? snap((a - b) / l.unit)
                  : Math.round((a - b) / l.unit);
              l.setDrag({
                ids: moving(),
                delta: {
                  x: move(e.clientX, drag.current.x),
                  y: move(e.clientY, drag.current.y),
                },
              });
            }}
            onPointerUp={() => {
              if (active) l.translate(l.drag!.ids, delta);
              drag.current = null;
              l.setDrag(undefined);
            }}
            onPointerCancel={() => {
              drag.current = null;
              l.setDrag(undefined);
            }}
            onKeyDown={(e) => {
              const arrows: Record<string, number[]> = {
                ArrowLeft: [-1, 0],
                ArrowRight: [1, 0],
                ArrowUp: [0, -1],
                ArrowDown: [0, 1],
              };
              const d = arrows[e.key];
              if (!d) return;
              e.preventDefault();
              const step = l.guides ? 8 : 1;
              l.translate(moving(), { x: d[0] * step, y: d[1] * step });
            }}
          >
            <Grip />
          </button>
          <button
            className="multiPick"
            aria-label={"Обрати " + label}
            aria-pressed={marked}
            onClick={() => l.toggle(id)}
          >
            {marked ? <Check /> : <Plus />}
          </button>
        </>
      )}
    </article>
  );
}
