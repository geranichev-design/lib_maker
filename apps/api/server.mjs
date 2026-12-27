import { oauth } from "./figma-auth.mjs";
import { figma } from "./figma.mjs";
import { team } from "./team.mjs";
import { iconStore } from "./icons.mjs";
import { fontStore } from "./fonts.mjs";
import { createServer } from "node:http";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import {
  initial,
  valid,
  keys,
  completeBasics,
} from "../../packages/sdk/model.ts";
const db = new DatabaseSync(process.env.DB || "prism.sqlite");
db.exec(
  "CREATE TABLE IF NOT EXISTS studio (id INTEGER PRIMARY KEY, data TEXT NOT NULL)",
);
const access = team(db);
const fonts = fontStore(db);
const icons = iconStore(db);
const release = (version, lib, note) => ({
  version,
  lib,
  note,
  date: new Date().toISOString(),
});
db.prepare("INSERT OR IGNORE INTO studio VALUES(1,?)").run(
  JSON.stringify({
    rev: 0,
    draft: initial,
    active: { Atlas: "1.0.0", Orbit: "1.0.0" },
    releases: [release("1.0.0", initial, "Початкова бібліотека")],
  }),
);
db.exec(
  "CREATE TABLE IF NOT EXISTS libraries(id INTEGER PRIMARY KEY,name TEXT UNIQUE NOT NULL); INSERT OR IGNORE INTO libraries VALUES(1,'Nova UI')",
);
const read = (id) =>
  JSON.parse(
    db.prepare("SELECT data FROM studio WHERE id=?").get(id)?.data || "null",
  );
function update(s, b, id, user) {
  const right = {
    save: "edit",
    activate: "activate",
    release: "release",
    live: "release",
    project: "create",
    createLibrary: "create",
    sync: "create",
  }[b.action];
  if (!user.rights.includes(right)) throw Error("Недостатньо прав");
  if (!user.rights.includes("edit") && right === "release") b.lib = s.draft;
  if (b.rev !== s.rev)
    throw Error("Дані змінились в іншій вкладці. Оновіть сторінку.");
  if (!Object.hasOwn(s.active, b.project)) throw Error("Невідомий проєкт");
  if (b.action === "createLibrary") {
    const [name, version] = JSON.parse(b.version);
    const draft = version
      ? s.releases.find((r) => r.version === version)?.lib
      : initial;
    if (
      !draft ||
      typeof name !== "string" ||
      !name.trim() ||
      name.length > 60 ||
      db.prepare("SELECT id FROM libraries WHERE name=?").get(name)
    )
      throw Error("Перевірте назву бібліотеки");
    const child = {
      rev: 0,
      draft: completeBasics(draft),
      active: { Atlas: "1.0.0" },
      releases: [release("1.0.0", draft, "Початкова версія")],
      ...(version ? { parent: id, baseVersion: version } : {}),
    };
    const next = db
      .prepare("INSERT INTO libraries(name) VALUES(?)")
      .run(name).lastInsertRowid;
    db.prepare("INSERT INTO studio VALUES(?,?)").run(
      next,
      JSON.stringify(child),
    );
    return next;
  } else if (b.action === "project") {
    if (
      !b.version ||
      typeof b.version !== "string" ||
      b.version.length > 60 ||
      b.version in s.active
    )
      throw Error("Перевірте назву проєкту");
    s.active[b.version] = s.releases[0].version;
  } else if (b.action === "sync" && s.parent) {
    const parent = read(s.parent),
      old = parent.releases.find((r) => r.version === s.baseVersion).lib,
      next = parent.releases[0],
      merged = { ...s.draft };
    for (const key of new Set([...Object.keys(old), ...Object.keys(next.lib)]))
      if (JSON.stringify(old[key]) === JSON.stringify(merged[key])) {
        if (next.lib[key]) merged[key] = next.lib[key];
        else delete merged[key];
      }
    if (!valid(merged))
      throw Error("Конфлікт залежностей. Оновлення скасовано.");
    s.draft = completeBasics(merged);
    s.baseVersion = next.version;
  } else if (b.action === "activate") {
    if (!s.releases.some((r) => r.version === b.version))
      throw Error("Версія відсутня");
    s.active[b.project] = b.version;
  } else {
    if (!valid(b.lib)) throw Error("Перевірте властивості компонентів");
    for (const s of [
      ...Object.values(b.lib),
      ...Object.values(b.lib.$design?.textStyles ?? {}),
    ])
      if (s.family?.startsWith("prism-") && !fonts.has(s.family))
        throw Error("Шрифт відсутній у бібліотеці");
    if (Object.values(b.lib).some((s) => s.iconId && !icons.has(s.iconId)))
      throw Error("Іконку не знайдено");
    s.draft = b.lib = completeBasics(b.lib);
    if (["live", "release"].includes(b.action)) {
      let v = s.releases[0].version.split(".").map(Number);
      const i = ["major", "minor", "patch"].indexOf(b.bump);
      if (i < 0) throw Error("Оберіть тип версії");
      v[i]++;
      v.fill(0, i + 1);
      const version = v.join(".");
      s.releases.unshift(
        release(
          version,
          b.lib,
          String(b.note || "Оновлення стилів").slice(0, 200),
        ),
      );
      s.releases[0].author = user.name;
      if (b.action === "live") s.active[b.project] = version;
    } else if (b.action !== "save") throw Error("Невідома дія");
  }
  s.rev++;
  const project = b.action === "project" ? b.version : b.project;
  s.activity = [
    {
      rev: s.rev,
      author: user.name,
      date: Date.now(),
      action: b.action,
      project,
      version: ["live", "release"].includes(b.action)
        ? s.releases[0].version
        : b.action === "sync"
          ? s.baseVersion
          : s.active[project],
    },
    ...(s.activity ?? []),
  ].slice(0, 50);
  db.prepare("UPDATE studio SET data=? WHERE id=?").run(JSON.stringify(s), id);
}
const port = Number(process.env.PORT || 4321);
createServer(async (req, res) => {
  const send = (status, data) => {
    res.writeHead(status, {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    });
    res.end(JSON.stringify(data));
  };
  const url = new URL(req.url, "http://localhost");
  if (!["127.0.0.1:" + port, "localhost:" + port].includes(req.headers.host))
    return send(403, "Host");
  if (url.pathname === "/team") return access.route(req, res, send);
  const member = access.current(req);
  if (!member && /^\/(api|fonts|icons)(\/|$)/.test(url.pathname))
    return send(401, "Потрібен вхід");
  const user = member ? access.profile(member) : null;
  if (
    req.method === "POST" &&
    /^\/(fonts|icons)/.test(url.pathname) &&
    !user?.rights.includes("edit")
  )
    return send(403, "Недостатньо прав");
  if (/^\/fonts(\/\d+)?$/.test(url.pathname))
    return fonts.api(req, res, url, send);
  if (/^\/icons(\/\d+)?$/.test(url.pathname))
    return icons.api(req, res, url, send);
  if (url.pathname === "/figma/callback") return oauth(req, res, url, send);
  if (
    ["/figma", "/figma/connect", "/figma/disconnect"].includes(url.pathname)
  ) {
    if (!user?.rights.includes("edit"))
      return send(403, "Потрібні права дизайнера");
    if (url.pathname !== "/figma") return oauth(req, res, url, send);
    return figma(req, url, send);
  }
  if (url.pathname === "/api") {
    try {
      let body = "";
      if (req.method === "POST") {
        if (
          req.headers["content-type"] !== "application/json" ||
          (req.headers.origin &&
            req.headers.origin !== "http://" + req.headers.host)
        )
          return send(403, "Origin");
        req.setEncoding("utf8");
        for await (const chunk of req) {
          body += chunk;
          if (body.length > 2000000) throw Error("Завеликий запит");
        }
      }
      const id = Number(url.searchParams.get("library") || 1),
        s = read(id);
      if (!s) return send(404, "Бібліотеку не знайдено");
      if (req.method === "POST") {
        db.exec("BEGIN IMMEDIATE");
        try {
          const created = update(s, JSON.parse(body), id, user);
          db.exec("COMMIT");
          if (created) return send(200, { created });
        } catch (e) {
          db.exec("ROLLBACK");
          throw e;
        }
      }
      const project = url.searchParams.get("project");
      if (project)
        return send(
          200,
          s.releases.find(
            (r) =>
              r.version ===
              (url.searchParams.get("version") || s.active[project]),
          ) || null,
        );
      const libraries = db.prepare("SELECT id,name FROM libraries").all();
      return send(200, {
        ...s,
        draft: completeBasics(s.draft),
        user,
        fonts: fonts.list(),
        libraries,
        libraryName: libraries.find((n) => n.id === id).name,
      });
    } catch (e) {
      return send(400, e.message);
    }
  }
  if (["/figma.zip", "/prism-local-react-0.1.0.tgz"].includes(url.pathname)) {
    try {
      const file = readFileSync("dist" + url.pathname);
      res.setHeader("Content-Type", "application/octet-stream");
      return res.end(file);
    } catch {
      return send(404, "Виконайте збірку");
    }
  }
  const path = url.pathname === "/" ? "index.html" : url.pathname.slice(1);
  if (/^(index\.html|demo\.html|assets\/[\w-]+\.(js|css))$/.test(path)) {
    try {
      const file = readFileSync("dist/" + path);
      res.setHeader(
        "Content-Type",
        path.endsWith(".js")
          ? "text/javascript"
          : path.endsWith(".css")
            ? "text/css"
            : "text/html; charset=utf-8",
      );
      return res.end(file);
    } catch {}
  }
  send(404, "Not found");
}).listen(port, "127.0.0.1", () =>
  console.log("Prism http://127.0.0.1:" + port),
);
