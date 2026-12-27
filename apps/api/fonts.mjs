import { createHash } from "node:crypto";
const types = new Map([
  ["00010000", "ttf"],
  ["4f54544f", "otf"],
  ["774f4646", "woff"],
  ["774f4632", "woff2"],
]);
export function fontStore(db) {
  db.exec(
    "CREATE TABLE IF NOT EXISTS fonts (id INTEGER PRIMARY KEY, name TEXT UNIQUE NOT NULL, digest TEXT UNIQUE NOT NULL, format TEXT NOT NULL, bytes BLOB NOT NULL)",
  );
  const list = () =>
    db.prepare("SELECT id,name FROM fonts ORDER BY name COLLATE NOCASE").all();
  const has = (family) =>
    !!db.prepare("SELECT 1 FROM fonts WHERE id=?").get(Number(family.slice(6)));
  async function api(req, res, url, send) {
    try {
      if (url.pathname === "/fonts") {
        if (req.method === "GET") return send(200, list());
        if (
          req.method !== "POST" ||
          req.headers.origin !== "http://" + req.headers.host ||
          req.headers["content-type"] !== "application/octet-stream"
        )
          return send(403, "Недозволений запит");
        const file = url.searchParams.get("name") || "";
        const name = file
          .replace(/\.[^.]+$/, "")
          .replace(/[\x00-\x1f]/g, "")
          .trim()
          .slice(0, 90);
        const chunks = [];
        let size = 0;
        for await (const chunk of req) {
          size += chunk.length;
          if (size > 10485760) return send(413, "Максимальний розмір 10 МБ");
          chunks.push(chunk);
        }
        const data = Buffer.concat(chunks);
        const format = types.get(data.subarray(0, 4).toString("hex"));
        if (
          !name ||
          !format ||
          !file.toLowerCase().endsWith("." + format) ||
          size < 48
        )
          return send(400, "Перевірте формат шрифту");
        const digest = createHash("sha256").update(data).digest("hex");
        let font = db
          .prepare("SELECT id,name FROM fonts WHERE digest=?")
          .get(digest);
        if (!font) {
          let label = name,
            suffix = 2;
          while (
            db
              .prepare("SELECT 1 FROM fonts WHERE name=? COLLATE NOCASE")
              .get(label)
          )
            label = name + " (" + suffix++ + ")";
          const { lastInsertRowid: id } = db
            .prepare(
              "INSERT INTO fonts(name,digest,format,bytes) VALUES(?,?,?,?)",
            )
            .run(label, digest, format, data);
          font = { id, name: label };
        }
        return send(200, { font, fonts: list() });
      }
      const row = db
        .prepare("SELECT format,bytes FROM fonts WHERE id=?")
        .get(Number(url.pathname.slice(7)));
      if (!row) return send(404, "Шрифт відсутній");
      res.writeHead(200, {
        "Content-Type": "font/" + row.format,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, no-cache",
      });
      res.end(row.bytes);
    } catch {
      return send(400, "Не вдалося завантажити шрифт");
    }
  }
  return { api, has, list };
}
