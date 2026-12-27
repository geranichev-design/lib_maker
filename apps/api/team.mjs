import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
export const roles = [
  "Owner",
  "Admin",
  "Designer",
  "Publisher",
  "Developer",
  "Viewer",
];
const permissions = {
  Owner: ["manage", "edit", "release", "activate", "create"],
  Admin: ["manage", "edit", "release", "activate", "create"],
  Designer: ["edit"],
  Publisher: ["release", "activate"],
  Developer: ["activate"],
  Viewer: [],
};
export function team(db) {
  db.exec(
    "CREATE TABLE IF NOT EXISTS people(name TEXT PRIMARY KEY, role TEXT NOT NULL, salt TEXT NOT NULL, verifier BLOB NOT NULL);CREATE TABLE IF NOT EXISTS sessions(id TEXT PRIMARY KEY,name TEXT REFERENCES people(name) ON DELETE CASCADE, expires INTEGER)",
  );
  function current(req) {
    if (!db.prepare("SELECT 1 FROM people LIMIT 1").get())
      return { name: "Локальний дизайнер", role: "Owner", local: true };
    const id =
      req.headers.cookie?.match(/(?:^|; )prismSession=([a-f0-9]+)/)?.[1] || "";
    return db
      .prepare(
        "SELECT people.name,role FROM sessions JOIN people USING(name) WHERE id=? AND expires>?",
      )
      .get(id, Date.now());
  }
  function profile(user) {
    const rights = permissions[user.role];
    return {
      ...user,
      rights,
      people: rights.includes("manage")
        ? db.prepare("SELECT name,role FROM people").all()
        : [],
    };
  }
  async function route(req, res, send) {
    if (
      req.method !== "POST" ||
      req.headers.origin !== "http://" + req.headers.host ||
      req.headers["content-type"] !== "application/json"
    )
      return send(403, "Недозволений запит");
    try {
      let text = "";
      req.setEncoding("utf8");
      for await (const c of req) {
        text += c;
        if (text.length > 4000) throw Error("Завеликий запит");
      }
      const { action, name, password, role } = JSON.parse(text);
      const user = current(req);
      if (action === "logout") {
        const id =
          req.headers.cookie?.match(/(?:^|; )prismSession=([a-f0-9]+)/)?.[1] ||
          "";
        db.prepare("DELETE FROM sessions WHERE id=?").run(id);
        res.setHeader(
          "Set-Cookie",
          "prismSession=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0",
        );
        return send(200, true);
      }
      if (typeof name !== "string" || !name.trim() || name.length > 60)
        throw Error("Введіть ім’я");
      if (
        action !== "login" &&
        (!user || !permissions[user.role].includes("manage"))
      )
        return send(403, "Недостатньо прав");
      if (action === "remove" || action === "role") {
        if (
          !roles.slice(1).includes(role) ||
          user.name === name ||
          db.prepare("SELECT role FROM people WHERE name=?").get(name)?.role ===
            "Owner"
        )
          throw Error("Дію не дозволено");
        if (action === "remove")
          db.prepare("DELETE FROM people WHERE name=?").run(name);
        else
          db.prepare("UPDATE people SET role=? WHERE name=?").run(role, name);
        return send(200, true);
      }
      if (
        typeof password !== "string" ||
        password.length < 12 ||
        password.length > 200
      )
        throw Error("Пароль має містити 12–200 символів");
      if (action === "create") {
        if (!user.local && !roles.slice(1).includes(role))
          throw Error("Невідома роль");
        const salt = randomBytes(16).toString("hex");
        const created = db
          .prepare("INSERT OR IGNORE INTO people VALUES(?,?,?,?)")
          .run(
            name,
            user.local ? "Owner" : role,
            salt,
            scryptSync(password, salt, 64),
          );
        if (!created.changes) throw Error("Ім’я вже зайняте");
        if (!user.local) return send(200, true);
      } else if (action !== "login") throw Error("Невідома дія");
      const person = db.prepare("SELECT * FROM people WHERE name=?").get(name);
      const key = scryptSync(password, person?.salt || "prism", 64);
      if (!person || !timingSafeEqual(key, person.verifier))
        return send(401, "Перевірте ім’я та пароль");
      const id = randomBytes(32).toString("hex");
      db.prepare("DELETE FROM sessions WHERE expires<=?").run(Date.now());
      db.prepare("INSERT INTO sessions VALUES(?,?,?)").run(
        id,
        name,
        Date.now() + 43200000,
      );
      res.setHeader(
        "Set-Cookie",
        "prismSession=" +
          id +
          "; HttpOnly; SameSite=Strict; Path=/; Max-Age=43200",
      );
      send(200, true);
    } catch (e) {
      send(400, e.message);
    }
  }
  return { profile, current, route };
}
