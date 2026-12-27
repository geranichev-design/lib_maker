import { createHash } from "node:crypto";
export function iconStore(db) {
  db.exec(`PRAGMA foreign_keys=ON;
 CREATE TABLE IF NOT EXISTS icon_files(id INTEGER PRIMARY KEY,digest TEXT UNIQUE NOT NULL,mime TEXT NOT NULL,bytes BLOB NOT NULL);
 CREATE TABLE IF NOT EXISTS icons(id INTEGER PRIMARY KEY REFERENCES icon_files(id),name TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS tags(id INTEGER PRIMARY KEY AUTOINCREMENT,name TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS icon_tags(icon INTEGER REFERENCES icons(id) ON DELETE CASCADE,tag INTEGER REFERENCES tags(id) ON DELETE CASCADE,PRIMARY KEY(icon,tag));`);
  const all = (query, ...args) => db.prepare(query).all(...args);
  const get = (query, ...args) => db.prepare(query).get(...args);
  const run = (query, ...args) => db.prepare(query).run(...args);
  function list() {
    const icons = all("SELECT id,name FROM icons ORDER BY id DESC").map(
      (i) => ({ ...i, tags: [] }),
    );
    const byID = new Map(icons.map((i) => [i.id, i]));
    for (const { icon, tag } of all("SELECT icon,tag FROM icon_tags"))
      byID.get(icon).tags.push(tag);
    return { icons, tags: all("SELECT id,name FROM tags ORDER BY id") };
  }
  function modify(b) {
    const { action, tag, id } = b;
    const name = typeof b.name === "string" ? b.name.trim().normalize() : "";
    const ids = [...new Set(b.ids || [])];
    const tags = all("SELECT id,name FROM tags");
    if (
      ["createTag", "renameTag", "rename", "add"].includes(action) &&
      (!name || name.length > 100)
    )
      throw Error("Вкажіть назву до 100 символів");
    if (
      ["createTag", "renameTag"].includes(action) &&
      tags.some(
        (t) =>
          t.name.toLowerCase() === name.toLowerCase() &&
          t.id !== (action === "renameTag" ? tag : null),
      )
    )
      throw Error("Така група вже існує");
    if (
      ["renameTag", "deleteTag", "attach", "detach"].includes(action) ||
      (action === "add" && tag)
    ) {
      if (!tags.some((t) => t.id === tag)) throw Error("Група не знайдена");
    }
    if (
      ["attach", "detach", "delete"].includes(action) &&
      (!ids.length ||
        ids.some(
          (i) =>
            !Number.isSafeInteger(i) ||
            !get("SELECT id FROM icons WHERE id=?", i),
        ))
    )
      throw Error("Оновіть список і виберіть іконки");
    switch (action) {
      case "createTag":
        return {
          tag: run("INSERT INTO tags(name) VALUES(?)", name).lastInsertRowid,
        };
      case "renameTag":
        run("UPDATE tags SET name=? WHERE id=?", name, tag);
        break;
      case "deleteTag":
        run("DELETE FROM tags WHERE id=?", tag);
        break;
      case "rename":
        if (!run("UPDATE icons SET name=? WHERE id=?", name, id).changes)
          throw Error("Іконку не знайдено");
        break;
      case "delete":
        for (const key of ids) run("DELETE FROM icons WHERE id=?", key);
        break;
      case "attach":
        for (const key of ids)
          run("INSERT OR IGNORE INTO icon_tags VALUES(?,?)", key, tag);
        break;
      case "detach":
        for (const key of ids)
          run("DELETE FROM icon_tags WHERE icon=? AND tag=?", key, tag);
        break;
      case "add": {
        const bytes = Buffer.from(b.data, "base64");
        if (!bytes.length || bytes.length > 2097152)
          throw Error("Розмір іконки має бути до 2 МБ");
        const sig = bytes.toString("hex", 0, 8);
        const mime =
          sig === "89504e470d0a1a0a"
            ? "image/png"
            : bytes.toString("ascii", 0, 4) === "RIFF" &&
                bytes.toString("ascii", 8, 12) === "WEBP"
              ? "image/webp"
              : /<svg[\s>]/i.test(bytes.toString("utf8", 0, 4096))
                ? "image/svg+xml"
                : null;
        if (!mime) throw Error("Потрібен SVG, PNG або WebP");
        const digest = createHash("sha256").update(bytes).digest("hex");
        run(
          "INSERT OR IGNORE INTO icon_files(digest,mime,bytes) VALUES(?,?,?)",
          digest,
          mime,
          bytes,
        );
        const key = get("SELECT id FROM icon_files WHERE digest=?", digest).id;
        const duplicate = !run(
          "INSERT OR IGNORE INTO icons VALUES(?,?)",
          key,
          name,
        ).changes;
        if (tag) run("INSERT OR IGNORE INTO icon_tags VALUES(?,?)", key, tag);
        return { id: key, duplicate };
      }
      default:
        throw Error("Невідома дія");
    }
  }
  return {
    has: (id) => !!get("SELECT id FROM icon_files WHERE id=?", id),
    async api(req, res, url, send) {
      if (url.pathname !== "/icons") {
        const file = get(
          "SELECT mime,bytes FROM icon_files WHERE id=?",
          Number(url.pathname.slice(7)),
        );
        if (!file) return send(404, "Іконку не знайдено");
        res.writeHead(200, {
          "Content-Type": file.mime,
          "Content-Security-Policy":
            "default-src 'none'; style-src 'unsafe-inline'; sandbox",
          "X-Content-Type-Options": "nosniff",
          "Cache-Control": "private, no-cache",
        });
        return res.end(file.bytes);
      }
      if (req.method === "GET") return send(200, list());
      if (
        req.method !== "POST" ||
        req.headers.origin !== "http://" + req.headers.host ||
        req.headers["content-type"] !== "application/json"
      )
        return send(403, "Доступ заборонено");
      try {
        req.setEncoding("utf8");
        let raw = "";
        for await (const c of req) {
          raw += c;
          if (raw.length > 3000000) throw Error("Завеликий запит");
        }
        const b = JSON.parse(raw);
        db.exec("BEGIN IMMEDIATE");
        let result;
        try {
          result = modify(b);
          db.exec("COMMIT");
        } catch (e) {
          db.exec("ROLLBACK");
          throw e;
        }
        send(200, { ...list(), ...result });
      } catch (e) {
        send(400, e.message);
      }
    },
  };
}
