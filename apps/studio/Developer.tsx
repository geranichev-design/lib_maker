import { useState, type ComponentProps } from "react";
import { design, token, resolve } from "../../packages/sdk/design";
import {
  keys,
  base,
  title,
  type Name,
  type Library,
} from "../../packages/sdk/model";
import { UI, stateMap, variants } from "../../packages/sdk";
import type { Tools } from "./System";
import { api } from "./Workspace";
export function exportText(name: string, content: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([content], { type: "text/plain;charset=utf-8" }),
  );
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
export function Developer({
  tools,
  project,
  active,
}: {
  tools: Tools;
  project: string;
  active: Library;
}) {
  const { lib, id, state, variant } = tools;
  const d = design(lib),
    resolved = Object.fromEntries(
      Object.keys(d.tokens).map((k) => [k, token(d, k)]),
    );
  const css =
    ":root {\n" +
    Object.entries(resolved)
      .map(([k, v]) => {
        const type = d.tokens[k].kind;
        const unit =
          type === "duration"
            ? "ms"
            : type === "weight"
              ? ""
              : type === "leading"
                ? "%"
                : type === "opacity"
                  ? "%"
                  : typeof v === "number" && !["z", "grid"].includes(type)
                    ? "px"
                    : "";
        return "  --" + k.replaceAll(".", "-") + ": " + v + unit + ";";
      })
      .join("\n") +
    "\n}";
  const endpoint = api + "&project=" + encodeURIComponent(project);
  const props = lib[id].layout?.parts ?? [];
  return (
    <>
      <div className="dsRow">
        <a className="primary" download href="/prism-local-react-0.1.0.tgz">
          React SDK · npm
        </a>
        <button
          onClick={() => exportText("tokens.json", JSON.stringify(d, null, 2))}
        >
          Токени JSON
        </button>
        <button onClick={() => exportText("tokens.css", css)}>
          CSS Variables
        </button>
        <button
          onClick={() =>
            exportText("library.json", JSON.stringify(active, null, 2))
          }
        >
          Активна бібліотека
        </button>
        <button
          onClick={() => exportText("draft.json", JSON.stringify(lib, null, 2))}
        >
          Чернетка
        </button>
      </div>
      <h3>
        {title(lib, id)} · {base(id)}
      </h3>
      <p>
        Пакет для React 19. Підключіть файли іконок і шрифтів через маршрути
        /icons і /fonts. Для живого режиму також проксіюйте /api.
      </p>
      <pre>
        {'npm install ./prism-local-react-0.1.0.tgz\n\nimport { UI, Prism } from "@prism-local/react"\nimport "@prism-local/react/style.css"\nimport lib from "./library.json"\n\n<UI lib={lib} name="' +
          id +
          '" variant="' +
          variant +
          '" state="' +
          state +
          '" />\n<Prism endpoint={' +
          JSON.stringify(endpoint) +
          '} name="' +
          id +
          '" />'}
      </pre>
      {!active[id] && (
        <p>
          Компонент поки є лише в чернетці. Для живого режиму активуйте версію з
          ним.
        </p>
      )}
      {props.map((p) => (
        <div key={p.key} className="dsItem">
          <b>{p.ref === "Text" ? "Текст" : title(lib, p.ref)}</b>
          {p.prop && <code>values.{p.prop} · ReactNode</code>}
          {p.condition && <code>values.{p.condition} · boolean</code>}
          {p.event && (
            <code>
              {p.trigger || "click"} → onEvent("{p.event}")
            </code>
          )}
        </div>
      ))}
      <pre>{css}</pre>
    </>
  );
}
export function Playground({ tools }: { tools: Tools }) {
  const { lib, id } = tools;
  const [state, set] = useState("Default"),
    [variant, select] = useState("Primary"),
    [values, patch] = useState<Record<string, string | boolean>>({}),
    [log, record] = useState<string[]>([]),
    [width, resize] = useState(640);
  const [size, resizeButton] = useState<ComponentProps<typeof UI>["size"]>("M"),
    [position, setPosition] =
      useState<ComponentProps<typeof UI>["iconPosition"]>("left");
  const scopes = Object.keys(design(lib).rules[id] || {});
  return (
    <>
      <div className="dsRow">
        <select
          aria-label="Стан перегляду"
          value={state}
          onChange={(e) => set(e.target.value)}
        >
          {[
            ...new Set([
              ...stateMap[base(id)],
              ...scopes
                .filter((s) => s.startsWith("s:"))
                .map((s) => s.slice(2)),
            ]),
          ].map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
        <select value={variant} onChange={(e) => select(e.target.value)}>
          {[
            ...new Set([
              ...variants,
              ...scopes
                .filter((s) => s.startsWith("v:"))
                .map((s) => s.slice(2)),
            ]),
          ].map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
        <label>
          Ширина · {width}px{" "}
          <input
            type="range"
            min={280}
            max={1440}
            value={width}
            onChange={(e) => resize(+e.target.value)}
          />
        </label>
      </div>
      {base(id) === "Button" && (
        <div className="dsRow">
          <label>
            Розмір{" "}
            <select
              value={size}
              onChange={(e) => resizeButton(e.target.value as typeof size)}
            >
              {["XS", "S", "M", "L", "XL"].map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          </label>
          <label>
            Іконка{" "}
            <select
              value={position}
              onChange={(e) => setPosition(e.target.value as typeof position)}
            >
              {["none", "left", "right", "only"].map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          </label>
        </div>
      )}
      {lib[id].layout?.parts.map((p) => (
        <div key={p.key} className="dsRow">
          {p.prop && (
            <label>
              {p.prop}{" "}
              <input
                value={String(values[p.prop] ?? p.text)}
                onChange={(e) =>
                  patch({ ...values, [p.prop!]: e.target.value })
                }
              />
            </label>
          )}
          {p.condition && (
            <label>
              <input
                type="checkbox"
                checked={Boolean(values[p.condition] ?? !p.hidden)}
                onChange={(e) =>
                  patch({ ...values, [p.condition!]: e.target.checked })
                }
              />
              {p.condition}
            </label>
          )}
        </div>
      ))}
      <div style={{ overflow: "auto" }}>
        <div className="dsSample" style={{ width }}>
          <UI
            key={state + variant}
            lib={lib}
            name={id}
            viewport={width}
            size={size}
            iconPosition={position}
            icon
            state={state}
            variant={variant}
            values={values}
            onEvent={(n, v) =>
              record([n + " " + (v ?? ""), ...log].slice(0, 12))
            }
          />
        </div>
      </div>
      <p>Журнал подій</p>
      <pre>{log.join("\n") || "—"}</pre>
    </>
  );
}
