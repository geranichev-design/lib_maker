import { FigmaReview } from "./FigmaReview";
import { readSource, type Source } from "./figmaSync";
import { fixture } from "../../packages/sdk/figma";
import { useState, useRef, useEffect } from "react";
import type { Library, Name } from "../../packages/sdk/model";
export function Import({
  lib,
  apply,
}: {
  lib: Library;
  apply: (next: Library, n: Name) => void;
}) {
  const [revision, bump] = useState(0);
  const [review, setReview] = useState<ReturnType<typeof readSource>>(),
    [msg, info] = useState("");
  const [auth, status] = useState({
      oauth: false,
      connected: false,
      callback: "",
    }),
    [variables, wantVariables] = useState(false);
  const [waiting, wait] = useState(false);
  async function connect(disconnect = false) {
    const tab = disconnect ? null : window.open("about:blank", "_blank");
    if (!disconnect && !tab) {
      info("Дозвольте відкриття вкладки Figma.");
      return;
    }
    try {
      const res = await fetch(
        disconnect
          ? "/figma/disconnect"
          : "/figma/connect" + (variables ? "?variables=1" : ""),
        { method: "POST", headers: { "Content-Type": "application/json" } },
      );
      const data = await res.json();
      if (!res.ok) throw Error(data);
      if (secret.current) secret.current.value = "";
      if (tab) {
        tab.opener = null;
        tab.location.href = data.url;
        wait(true);
      } else status({ ...auth, connected: false });
      clear();
    } catch {
      tab?.close();
      info("Не вдалося підключити Figma. Перевірте налаштування сервера.");
    }
  }
  useEffect(() => {
    const refresh = () =>
      fetch("/figma")
        .then((r) => r.json())
        .then((data) => {
          status(data);
          configure(data.configured);
          if (data.connected) wait(false);
        })
        .catch(() => {});
    refresh();
    window.addEventListener("focus", refresh);
    const timer = waiting ? setInterval(refresh, 2000) : undefined;
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", refresh);
    };
  }, [waiting]);
  const [url, setUrl] = useState(""),
    [loading, spin] = useState(false),
    [configured, configure] = useState(false),
    [local, switchMode] = useState(false);
  const secret = useRef<HTMLInputElement>(null);
  const controller = useRef<AbortController | null>(null);
  useEffect(() => () => controller.current?.abort(), []);
  function clear() {
    setReview(undefined);
    info("");
  }
  function load(data: Source) {
    const review = readSource(data, lib);
    bump((v) => v + 1);
    setReview(review);
    info(
      "Знайдено компонентів і ресурсів · " +
        review.items.length +
        (data.warning ? " · " + data.warning : ""),
    );
  }
  async function loadRemote() {
    clear();
    spin(true);
    const request = new AbortController();
    controller.current = request;
    try {
      const response = await fetch("/figma", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        redirect: "error",
        signal: request.signal,
        body: JSON.stringify({
          url: url.trim(),
          variables,
          token: secret.current?.value.trim(),
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        info(typeof data === "string" ? data : "Помилка імпорту");
        return;
      }
      load(data);
    } catch {
      if (!request.signal.aborted)
        info(
          "Не вдалося прочитати відповідь. Перевірте локальний сервер Prism.",
        );
    } finally {
      spin(false);
    }
  }

  return (
    <div className="import">
      {review && <button onClick={clear}>← Змінити джерело</button>}
      <div hidden={!!review}>
        <div className="sourceTabs">
          {["Посилання", "JSON і плагін"].map((label, i) => (
            <button
              key={label}
              disabled={loading}
              aria-pressed={local === !!i}
              onClick={() => {
                if (local !== !!i) {
                  switchMode(!!i);
                  clear();
                }
              }}
            >
              {label}
            </button>
          ))}
        </div>
        {!local ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!loading) void loadRemote();
            }}
          >
            {auth.oauth ? (
              <button
                type="button"
                disabled={loading}
                onClick={() => connect(auth.connected)}
              >
                {auth.connected ? "Від’єднати Figma" : "Увійти через Figma"}
              </button>
            ) : (
              <details>
                <summary>Налаштувати вхід через Figma</summary>Зареєструйте
                застосунок Figma з адресою повернення{" "}
                <code>{auth.callback}</code>. Перед запуском Prism задайте
                FIGMA_CLIENT_ID і FIGMA_CLIENT_SECRET на сервері.
              </details>
            )}
            {waiting && (
              <small>
                Завершіть вхід у вкладці Figma.{" "}
                <button
                  type="button"
                  onClick={() => {
                    wait(false);
                    void connect(true);
                  }}
                >
                  Скасувати очікування
                </button>
              </small>
            )}
            <label className="fgVariables">
              <input
                type="checkbox"
                checked={variables}
                onChange={(e) => {
                  wantVariables(e.target.checked);
                  clear();
                }}
              />
              Завантажити змінні · Enterprise
            </label>
            {variables && (
              <small>
                Потрібен дозвіл file_variables:read. Якщо ви увійшли без нього,
                повторіть вхід із цією опцією.
              </small>
            )}
            <label>
              Посилання на файл або компонент
              <input
                aria-label="Посилання Figma"
                type="url"
                required
                disabled={loading}
                placeholder="https://www.figma.com/design/…"
                value={url}
                onChange={(e) => {
                  setUrl(e.target.value);
                  clear();
                }}
              />
            </label>
            {url.includes("node-id=") && (
              <button
                className="fullFile"
                type="button"
                disabled={loading}
                onClick={() => {
                  try {
                    const file = new URL(url);
                    file.searchParams.delete("node-id");
                    setUrl(file.href);
                    clear();
                  } catch {
                    info("Перевірте посилання Figma.");
                  }
                }}
              >
                Вибрати весь файл
              </button>
            )}
            {!auth.connected && (
              <>
                {" "}
                <label>
                  Персональний токен Figma
                  <input
                    ref={secret}
                    type="password"
                    autoComplete="off"
                    disabled={loading}
                    required={!configured && !auth.connected}
                    placeholder={
                      auth.connected
                        ? "Використовується вхід через Figma"
                        : configured
                          ? "Використовується токен сервера"
                          : "Вставте токен доступу"
                    }
                    onChange={clear}
                  />
                </label>
                <small>
                  Prism не зберігає введений токен. Закриття вікна очищує поле.
                </small>
                <details>
                  <summary>Як отримати токен?</summary>
                  <p>
                    У меню акаунта Figma відкрийте Settings → Security →
                    Personal access tokens. Створіть токен із правом{" "}
                    <code>file_content:read</code> і скопіюйте його в поле вище.
                  </p>
                  <a
                    href="https://developers.figma.com/docs/rest-api/personal-access-tokens/"
                    target="_blank"
                    rel="noreferrer"
                  >
                    Інструкція Figma ↗
                  </a>
                </details>
              </>
            )}
            <button
              type="submit"
              className="primary"
              disabled={loading || !url.trim()}
            >
              {loading ? "Отримуємо компоненти…" : "Отримати"}
            </button>
          </form>
        ) : (
          <>
            <a href="/figma.zip" download>
              Завантажити плагін Figma
            </a>
            <p>
              Імпортуйте manifest.json у Figma як локальний плагін. Виділіть
              компоненти, експортуйте JSON і виберіть файл нижче. Токен не
              потрібен.
            </p>
            <input
              type="file"
              accept=".json"
              disabled={loading}
              onChange={async (e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                clear();
                spin(true);
                e.target.value = "";
                try {
                  load(JSON.parse(await f.text()));
                } catch {
                  info("Перевірте формат JSON Figma.");
                } finally {
                  spin(false);
                }
              }}
            />
            <button onClick={() => load(fixture)} disabled={loading}>
              Спробувати приклад
            </button>
          </>
        )}
      </div>
      {msg && (
        <p role="status" className={review?.items.length ? "" : "dsError"}>
          {msg}
        </p>
      )}
      {review && (
        <FigmaReview key={revision} lib={lib} review={review} apply={apply} />
      )}
    </div>
  );
}
