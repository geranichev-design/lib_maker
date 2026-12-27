import { useLayoutEffect, useState } from "react";
import { Layers } from "lucide-react";
import { measure } from "./Anatomy";
import { title, type Library, type Name } from "../../packages/sdk/model";
import type { Request } from "./Inspector";

export function CanvasLayers({
  lib,
  root,
  request,
  inspect,
  zoom,
  controls,
}: {
  lib: Library;
  root: Name;
  request: Request;
  inspect: (r: Request) => void;
  zoom: number;
  controls: React.ReactNode;
}) {
  const { anchor, layerIndex = 0 } = request;
  const [layers, set] = useState<ReturnType<typeof measure>>([]);
  useLayoutEffect(() => {
    const sample =
      anchor.parentElement?.querySelector<HTMLElement>(".canvasSample");
    if (!sample) return;
    const update = () => set(measure(sample, zoom / 100));
    const observer = new ResizeObserver(update);
    observer.observe(sample);
    sample
      .querySelectorAll("[data-prism],[data-part]")
      .forEach((n) => observer.observe(n));
    update();
    return () => observer.disconnect();
  }, [anchor, lib, zoom, request.state, request.variant]);
  const layer = layers[layerIndex];
  useLayoutEffect(() => {
    if (!layer) return;
    const sample =
      anchor.parentElement?.querySelector<HTMLElement>(".canvasSample");
    if (!sample) return;
    const mark = document.createElement("div");
    mark.className = "layerMark";
    Object.assign(mark.style, {
      left: layer.x + "px",
      top: layer.y + "px",
      width: layer.width + "px",
      height: layer.height + "px",
    });
    sample.append(mark);
    return () => mark.remove();
  }, [anchor, layer]);
  return (
    <section className="canvasLayers">
      {layerIndex === 0 ? (
        controls
      ) : (
        <small>
          {title(lib, root)} / {layer?.variant} · {layer?.state ?? "Текст"}
        </small>
      )}
      {layers.length > 1 ? (
        <details open>
          <summary>
            <Layers />
            Шари · {layers.length}
          </summary>
          <div>
            {layers.map((l, i) => (
              <button
                key={i}
                style={{ paddingLeft: 8 + 12 * l.depth }}
                aria-pressed={layerIndex === i}
                onClick={() =>
                  inspect({
                    anchor,
                    layerIndex: i,
                    id: l.id ?? l.owner ?? root,
                    owner: l.owner,
                    part: l.part,
                    state: l.state,
                    variant: l.variant,
                  })
                }
              >
                <span>{l.id ? title(lib, l.id) : "Текст"}</span>
                <small>
                  {l.width} × {l.height}
                </small>
              </button>
            ))}
          </div>
        </details>
      ) : (
        layer && (
          <small>
            {layer.width} × {layer.height} px
          </small>
        )
      )}
    </section>
  );
}
