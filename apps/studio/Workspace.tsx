import type { Profile } from "./Team";
import { useState } from "react";
import {
  keys,
  affected,
  childrenOf,
  title,
  type State,
  type Library,
  type Name,
} from "../../packages/sdk/model";
import { design } from "../../packages/sdk/design";
export const workspace = Number(
  new URLSearchParams(location.search).get("library") || 1,
);
export const api = "/api?library=" + workspace;
export const demo = (p: string) =>
  "/demo.html?library=" + workspace + "&project=" + encodeURIComponent(p);
export type WorkspaceInfo = State & {
  activity?: {
    rev: number;
    author: string;
    date: number;
    action: string;
    project: string;
    version: string;
  }[];
  user: Profile;
  libraryName: string;
  libraries: { id: number; name: string }[];
  parent?: number;
  baseVersion?: string;
};
export function Workspace({
  data,
  lib,
  send,
  dirty,
}: {
  data: WorkspaceInfo;
  lib: Library;
  send: (action: string, version?: string) => void;
  dirty: boolean;
}) {
  const [name, write] = useState(""),
    [source, set] = useState("");
  return (
    <>
      <div className="dsItem">
        <b>{data.libraryName}</b>
        <span>
          {keys(lib).length} компонентів ·{" "}
          {Object.keys(design(lib).tokens).length} токенів ·{" "}
          {data.releases.length} версій
        </span>
      </div>
      <h3>Бібліотеки</h3>
      {data.libraries.map((l) => (
        <button
          key={l.id}
          disabled={dirty || l.id === workspace}
          onClick={() => location.assign("?library=" + l.id)}
        >
          {l.name}
        </button>
      ))}
      {data.parent && (
        <div className="dsItem">
          Основа · {data.libraries.find((l) => l.id === data.parent)?.name} v
          {data.baseVersion}
          <button disabled={dirty} onClick={() => send("sync")}>
            Оновити незмінені компоненти з останньої версії
          </button>
        </div>
      )}
      <div className="dsRow">
        <input
          maxLength={60}
          value={name}
          onChange={(e) => write(e.target.value)}
          placeholder="Нова бібліотека або проєкт"
        />
        <select value={source} onChange={(e) => set(e.target.value)}>
          <option value="">Стандартний набір</option>
          {data.releases.map((r) => (
            <option value={r.version} key={r.version}>
              На основі v{r.version}
            </option>
          ))}
        </select>
        <button
          className="primary"
          disabled={dirty || !name.trim()}
          onClick={() =>
            send("createLibrary", JSON.stringify([name.trim(), source]))
          }
        >
          Створити бібліотеку
        </button>
        <button
          disabled={dirty || !name.trim()}
          onClick={() => send("project", name.trim())}
        >
          Додати проєкт
        </button>
      </div>
      <h3>Проєкти</h3>
      {Object.entries(data.active).map(([p, v]) => (
        <div key={p} className="dsItem">
          <b>{p}</b>v{v}
          <a href={demo(p)} target="_blank">
            Live
          </a>
          <a href={demo(p) + "&version=" + v} target="_blank">
            Зафіксована версія
          </a>
        </div>
      ))}
      <p>
        Чернетки, версії та активації зберігаються окремо. Іконки й шрифти
        спільні для робочого простору.
      </p>
    </>
  );
}
export function Dependencies({ lib, id }: { lib: Library; id: Name }) {
  function tree(n: Name): React.ReactNode {
    return (
      <li key={n}>
        {title(lib, n)}
        {childrenOf(lib, n).length > 0 && (
          <ul>{[...new Set(childrenOf(lib, n))].map(tree)}</ul>
        )}
      </li>
    );
  }
  return (
    <>
      <h3>Структура</h3>
      <ul>{tree(id)}</ul>
      <h3>Використовують</h3>
      {affected([id], lib)
        .slice(1)
        .map((n) => (
          <div className="dsItem" key={n}>
            {title(lib, n)}
          </div>
        ))}
    </>
  );
}
