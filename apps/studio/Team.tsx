import type { WorkspaceInfo } from "./Workspace";
import { useState } from "react";
type Person = { name: string; role: string };
export type Profile = Person & {
  rights: string[];
  people: Person[];
  local?: boolean;
};
const options = ["Admin", "Designer", "Publisher", "Developer", "Viewer"].map(
  (n) => <option key={n}>{n}</option>,
);
const actionNames: Record<string, string> = {
  save: "Збережено чернетку",
  activate: "Активовано версію",
  release: "Випущено версію",
  live: "Опубліковано",
  sync: "Оновлено з батьківської бібліотеки",
  project: "Додано проєкт",
};
export function Team({
  user,
  dirty,
  activity,
}: {
  user?: Profile;
  dirty?: boolean;
  activity?: WorkspaceInfo["activity"];
}) {
  const [error, warn] = useState(""),
    [pending, lock] = useState(false);
  const blocked = dirty || pending;
  async function submit(action: string, fields: object = {}) {
    lock(true);
    try {
      const res = await fetch("/team", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, ...fields }),
      });
      if (!res.ok) throw Error(await res.json());
      location.reload();
    } catch (e) {
      warn(String(e));
      lock(false);
    }
  }
  return (
    <div className="team">
      <h3>
        {!user
          ? "Prism · Вхід"
          : user.local
            ? "Локальний режим"
            : user.name + " · " + user.role}
      </h3>
      {user?.local && (
        <p>
          Створення власника ввімкне вхід за паролем для всіх бібліотек на цьому
          сервері. Збережіть пароль. Відновлення через пошту не налаштовано.
        </p>
      )}
      {user && !user.local && (
        <button disabled={blocked} onClick={() => submit("logout")}>
          Вийти
        </button>
      )}
      {(!user || user.rights.includes("manage")) && (
        <>
          <form
            className="dsRow"
            onSubmit={(e) => {
              e.preventDefault();
              submit(
                user ? "create" : "login",
                Object.fromEntries(new FormData(e.currentTarget)),
              );
            }}
          >
            <input
              name="name"
              autoComplete="username"
              placeholder="Ім’я"
              required
              maxLength={60}
            />
            <input
              type="password"
              name="password"
              autoComplete={user ? "new-password" : "current-password"}
              minLength={12}
              required
              placeholder="Пароль · від 12 символів"
            />
            {user && !user.local && (
              <select name="role" defaultValue="Viewer">
                {options}
              </select>
            )}
            <button disabled={blocked} className="primary">
              {!user
                ? "Увійти"
                : user.local
                  ? "Створити власника й увімкнути вхід"
                  : "Додати учасника"}
            </button>
          </form>
          {user?.people
            .filter((p) => p.role !== "Owner" && p.name !== user.name)
            .map((p) => (
              <div key={p.name} className="dsItem">
                <b>{p.name}</b>
                <select
                  disabled={blocked}
                  value={p.role}
                  onChange={(e) =>
                    submit("role", { ...p, role: e.target.value })
                  }
                >
                  {options}
                </select>
                <button
                  disabled={blocked}
                  onClick={() => {
                    if (confirm("Відкликати доступ для " + p.name + "?"))
                      submit("remove", p);
                  }}
                >
                  Відкликати доступ
                </button>
              </div>
            ))}
        </>
      )}
      {user && (
        <p>
          Designer редагує чернетки. Publisher випускає та активує збережені
          версії. Developer активує готові версії. Viewer переглядає. Admin
          керує бібліотеками й користувачами.
        </p>
      )}
      {error && <p className="dsError">{error}</p>}
      {!!activity?.length && (
        <details>
          <summary>Останні зміни бібліотеки · {activity.length}</summary>
          {activity.map((a) => (
            <div className="dsItem" key={a.rev}>
              <b>{a.author}</b>
              <span>
                {actionNames[a.action]}
                {a.action !== "save" && " · v" + a.version}
                {["live", "activate", "project"].includes(a.action) &&
                  " · " + a.project}
              </span>
              <small>
                {new Date(a.date).toLocaleString("uk-UA")} · № {a.rev}
              </small>
            </div>
          ))}
        </details>
      )}
    </div>
  );
}
