import { measure } from "./Anatomy";
import type { Request } from "./Inspector";
import { CanvasCard, useCanvasLayout } from "./CanvasLayout";
import { SlidersHorizontal } from "lucide-react";
import { UI } from "../../packages/sdk";
import {
  base,
  compound,
  title,
  visibleKeys,
  type Name,
  type Library,
} from "../../packages/sdk/model";
import "./componentCanvas.css";

export function ComponentCanvas({
  lib,
  selected,
  icon,
  opened,
  previewState,
  previewVariant,
  edit,
  canEdit,
  zoom,
  scale,
  onInspect,
  selectLayer,
}: {
  lib: Library;
  selected: Name;
  icon: boolean;
  opened?: Name;
  previewState: string;
  previewVariant: string;
  edit: (l: Library) => void;
  canEdit: boolean;
  zoom: number;
  scale: (n: number) => void;
  selectLayer: (r: Request) => void;
  onInspect: (id: Name, anchor: HTMLButtonElement, state: string) => void;
}) {
  const layout = useCanvasLayout(lib, edit, canEdit, zoom, scale);
  const items = visibleKeys(lib);
  if (!items.length)
    return (
      <p className="paper">
        Усі компоненти приховано. Виберіть компонент у списку «Приховані» й
        натисніть «Показати компонент».
      </p>
    );
  return (
    <div
      ref={layout.ref}
      style={
        layout.free
          ? { width: layout.offset * 2, height: layout.offset * 2 }
          : undefined
      }
      className="componentCanvas"
      data-free={layout.free}
      aria-label="Загальне полотно"
    >
      {layout.controls}
      {layout.free &&
        layout.guides &&
        layout.drag &&
        layout.drag.ids.slice(0, 1).map((id) => {
          const p = layout.positions[id]!,
            d = layout.drag!.delta;
          return (
            <div
              key={id}
              className="snapCross"
              style={{
                left: layout.offset + p.x + d.x,
                top: layout.offset + p.y + d.y,
              }}
            >
              <span>
                {p.x + d.x} · {p.y + d.y}
              </span>
            </div>
          );
        })}
      {["Базові", "Складені"].map((heading, index) => {
        const group = items.filter((id) => Number(compound(id)) === index);
        if (!group.length) return null;
        return (
          <section key={heading}>
            <h2>
              {heading}
              <small>{String(group.length).padStart(2, "0")}</small>
            </h2>
            <div className="sampleGrid" data-compound={!!index}>
              {group.map((id, i) => {
                const label = title(lib, id);
                const state =
                  id === selected
                    ? previewState
                    : base(id) === "Modal" && !lib[id].layout
                      ? "Open"
                      : "Default";
                return (
                  <CanvasCard
                    key={id}
                    id={id}
                    label={label}
                    layout={layout}
                    selected={id === selected}
                  >
                    <div className="sampleTitle">
                      <span>{String(i + 1).padStart(2, "0")}</span>
                      <strong>{label}</strong>
                      <SlidersHorizontal aria-hidden />
                    </div>
                    <div className="canvasSample" inert>
                      <UI
                        key={
                          [
                            "Button",
                            "IconButton",
                            "Badge",
                            "Link",
                            "Icon",
                          ].includes(base(id))
                            ? id
                            : state
                        }
                        lib={lib}
                        name={id}
                        state={state}
                        variant={selected === id ? previewVariant : "Primary"}
                        icon={icon}
                      />
                    </div>
                    <button
                      type="button"
                      data-sample={id}
                      aria-label={"Налаштувати " + label}
                      aria-haspopup="dialog"
                      aria-expanded={opened === id}
                      onClick={(e) => {
                        const anchor = e.currentTarget;
                        if (opened === id && e.detail) {
                          const sample =
                            anchor.parentElement!.querySelector<HTMLElement>(
                              ".canvasSample",
                            )!;
                          const r = sample.getBoundingClientRect(),
                            unit = zoom / 100;
                          const x = (e.clientX - r.left) / unit,
                            y = (e.clientY - r.top) / unit;
                          const layers = measure(sample, unit);
                          for (let i = layers.length - 1; i >= 0; i--) {
                            const l = layers[i];
                            if (
                              x >= l.x &&
                              x <= l.x + l.width &&
                              y >= l.y &&
                              y <= l.y + l.height
                            ) {
                              selectLayer({
                                anchor,
                                layerIndex: i,
                                id: l.id ?? l.owner ?? id,
                                owner: l.owner,
                                part: l.part,
                                state: l.state,
                                variant: l.variant,
                              });
                              return;
                            }
                          }
                        }
                        onInspect(id, anchor, state);
                      }}
                    />
                  </CanvasCard>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}
