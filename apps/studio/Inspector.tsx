import { useLayoutEffect, useRef, type ReactNode } from "react";
import {
  ChevronLeft,
  ChevronRight,
  SlidersHorizontal,
  Type,
  Shapes,
  Square,
  Paintbrush,
  MoveHorizontal,
  LayoutGrid,
  GitBranch,
  X,
} from "lucide-react";
import {
  base,
  iconKinds,
  compound,
  title,
  type Name,
  type Library,
  type Part,
} from "../../packages/sdk/model";
import { textStyles } from "../../packages/sdk/design";
import "./inspector.css";

export const groups = {
  Текст: Type,
  Відступи: MoveHorizontal,
  Контур: Square,
  Кольори: Paintbrush,
  Іконка: Shapes,
  Макет: LayoutGrid,
  Правила: GitBranch,
  Компонент: SlidersHorizontal,
};
export type Group = keyof typeof groups;
export type Request = {
  anchor: HTMLElement;
  layerIndex?: number;
  id: Name;
  group?: Group;
  scope?: string;
  owner?: Name;
  part?: string;
  parentLayout?: boolean;
  state?: string;
  variant?: string;
};
export function sections(id: Name) {
  const kind = base(id);
  return (Object.keys(groups) as Group[]).filter((key) => {
    if (key === "Макет") return compound(id);
    if (key === "Іконка") return iconKinds.includes(kind);
    if (key === "Текст") return !["Slider", "Progress"].includes(kind);
    return true;
  });
}
export function Inspector({
  request,
  lib,
  root,
  close,
  select,
  edit,
  children,
  context,
}: {
  context?: ReactNode;
  request: Request;
  lib: Library;
  root: Name;
  close: () => void;
  select: (group?: Group, parentLayout?: boolean) => void;
  edit: (l: Library) => void;
  children: ReactNode;
}) {
  const { anchor, id, owner, part, group } = request;
  const box = useRef<HTMLDivElement>(null);
  const layout = owner && lib[owner]?.layout;
  const item = layout?.parts.find((p) => p.key === part);
  const onlyText = item?.ref === "Text";
  const heading = group ?? (onlyText ? "Текст" : title(lib, id));
  function update(changes: Partial<Part>) {
    if (!owner || !layout) return;
    edit({
      ...lib,
      [owner]: {
        ...lib[owner],
        layout: {
          ...layout,
          parts: layout.parts.map((p) =>
            p.key === part ? { ...p, ...changes } : p,
          ),
        },
      },
    });
  }
  useLayoutEffect(() => {
    const node = box.current!;
    function position() {
      const sample = anchor.dataset.sample
        ? anchor.parentElement?.querySelector<HTMLElement>(
            ".canvasSample [data-prism]",
          )
        : undefined;
      const a = (sample ?? anchor).getBoundingClientRect(),
        gap = 12,
        w = node.offsetWidth,
        h = node.offsetHeight;
      const width = window.innerWidth,
        height = window.innerHeight;
      if (
        !anchor.isConnected ||
        (width > 600 && (a.bottom < 0 || a.top > height))
      ) {
        close();
        return;
      }
      const clamp = (n: number, max: number) =>
        Math.max(gap, Math.min(max - gap, n));
      let x = a.right + gap,
        y = a.top;
      if (anchor.closest(".quickGroups,.planes,.toolstrip,.exploded")) {
        x = a.left + (a.width - w) / 2;
        y = a.bottom + gap;
        if (y + h > height - gap && a.top > h + gap) y = a.top - h - gap;
      } else if (x + w + gap > width) {
        if (a.left >= w + gap * 2) {
          x = a.left - w - gap;
        } else {
          x = a.left + (a.width - w) / 2;
          y = a.bottom + gap + h <= height ? a.bottom + gap : a.top - h - gap;
        }
      }
      node.style.left = clamp(x, width - w) + "px";
      node.style.top = clamp(y, height - h) + "px";
    }
    function outside(e: Event) {
      if (
        !node.contains(e.target as Node) &&
        !anchor.contains(e.target as Node)
      )
        close();
    }
    function escape(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.stopPropagation();
        e.preventDefault();
        close();
        anchor.focus({ preventScroll: true });
      }
    }
    function scroll(e: Event) {
      if (!node.contains(e.target as Node)) position();
    }
    const ro = new ResizeObserver(position);
    ro.observe(node);
    ro.observe(anchor);
    const preview = anchor.parentElement?.querySelector(
      ".canvasSample [data-prism]",
    );
    if (preview) ro.observe(preview);
    if (window.innerWidth <= 600) {
      const canvas = anchor.closest(".canvas");
      const subject =
        anchor.closest(".anatomy")?.querySelector(".hit[aria-pressed=true]") ??
        anchor.closest(".tile,[data-sample]");
      if (canvas && subject) {
        const area = canvas.getBoundingClientRect(),
          rect = subject.getBoundingClientRect();
        const bottom = Math.min(
          area.bottom,
          window.innerHeight - node.offsetHeight - 16,
        );
        canvas.scrollTop +=
          rect.top + rect.height / 2 - (area.top + bottom) / 2;
      }
    }
    position();
    node.focus({ preventScroll: true });
    document.addEventListener("pointerdown", outside, true);
    document.addEventListener("focusin", outside, true);
    document.addEventListener("keydown", escape, true);
    window.addEventListener("resize", position);
    window.addEventListener("scroll", scroll, true);
    return () => {
      ro.disconnect();
      document.removeEventListener("pointerdown", outside, true);
      document.removeEventListener("focusin", outside, true);
      document.removeEventListener("keydown", escape, true);
      window.removeEventListener("resize", position);
      window.removeEventListener("scroll", scroll, true);
    };
  }, [anchor, group]);
  return (
    <div
      ref={box}
      tabIndex={-1}
      className="propertyPop"
      data-section={group}
      role="dialog"
      aria-label={"Налаштування · " + heading}
    >
      <div className="popHead">
        {group && (
          <button aria-label="Усі розділи" onClick={() => select()}>
            <ChevronLeft />
          </button>
        )}
        <strong>{heading}</strong>
        {group && (
          <small>
            {title(lib, request.parentLayout && owner ? owner : id)}
          </small>
        )}
        <button
          aria-label="Закрити налаштування"
          onClick={() => {
            close();
            anchor.focus({ preventScroll: true });
          }}
        >
          <X />
        </button>
      </div>
      {!group && context}
      {item && owner && !group && (
        <section className="partSettings">
          <label>
            Текст у {title(lib, owner)}
            <input
              type="text"
              maxLength={300}
              value={item.text}
              onChange={(e) => update({ text: e.target.value })}
            />
          </label>
          {onlyText && (
            <label>
              Стиль тексту
              <select
                value={item.textStyle ?? ""}
                onChange={(e) =>
                  update({ textStyle: e.target.value || undefined })
                }
              >
                <option value="">Успадкувати</option>
                {Object.entries(textStyles(lib)).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v.name}
                  </option>
                ))}
              </select>
            </label>
          )}
        </section>
      )}
      {!group && item && owner && (
        <button className="partLayout" onClick={() => select("Макет", true)}>
          Налаштувати елемент у макеті ↗
        </button>
      )}
      {!onlyText && !request.parentLayout && id !== root && (
        <p className="sharedNote">
          Стиль {title(lib, id)} зміниться в усій бібліотеці
        </p>
      )}
      {(!onlyText || group === "Макет") &&
        (group ? (
          children
        ) : (
          <div className="popMenu">
            {sections(id).map((key) => {
              const Icon = groups[key];
              return (
                <button key={key} onClick={() => select(key)}>
                  <Icon />
                  {key}
                  <ChevronRight />
                </button>
              );
            })}
          </div>
        ))}
    </div>
  );
}
