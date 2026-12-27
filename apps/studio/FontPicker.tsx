import { useRef, useState } from "react";
import { Upload, X, Search, Type } from "lucide-react";
import { builtins, type FontAsset } from "../../packages/sdk/model";
import { useFont } from "../../packages/sdk";
export function fontName(fonts: FontAsset[], value?: string) {
  return fonts.find((f) => "prism-" + f.id === value)?.name ?? value ?? "Авто";
}
export function FontPicker({
  family,
  fonts,
  choose,
}: {
  family?: string;
  fonts: FontAsset[];
  choose: (family?: string) => void;
}) {
  useFont(family);
  return (
    <div className="fontPicker">
      <label>
        Гарнітура
        <select
          aria-label="Гарнітура"
          value={family ?? ""}
          onChange={(e) => {
            choose(e.target.value || undefined);
          }}
        >
          <option value="">Авто</option>
          {fonts.length > 0 && (
            <optgroup label="Бібліотека">
              {fonts.map((f) => (
                <option key={f.id} value={"prism-" + f.id}>
                  {f.name}
                </option>
              ))}
            </optgroup>
          )}
          <optgroup label="Системні">
            {builtins.map((f) => (
              <option style={{ fontFamily: f }} key={f}>
                {f}
              </option>
            ))}
          </optgroup>
        </select>
      </label>
      <div className="fontSpecimen" style={{ fontFamily: family }}>
        Аа Бб Іі Її Єє Ґґ 123
      </div>
    </div>
  );
}

function Specimen({
  family,
  name,
  sample,
}: {
  family: string;
  name: string;
  sample: string;
}) {
  useFont(family);
  return (
    <article>
      <b>{name}</b>
      <div style={{ fontFamily: family }}>
        {sample || "Аа Бб Іі Її Єє Ґґ 123"}
      </div>
    </article>
  );
}
export function FontLibrary({
  fonts,
  store,
  close,
}: {
  fonts: FontAsset[];
  store: (list: FontAsset[]) => void;
  close: () => void;
}) {
  const [system, setSystem] = useState(false),
    [query, search] = useState(""),
    [sample, preview] = useState(""),
    [message, setMessage] = useState("");

  const items = (
    system
      ? builtins.map((name) => ({ name, family: name }))
      : fonts.map((f) => ({ name: f.name, family: "prism-" + f.id }))
  ).filter((f) => f.name.toLowerCase().includes(query.trim().toLowerCase()));
  const ref = useRef<HTMLInputElement>(null);
  const [busy, lock] = useState(false),
    [error, warn] = useState("");

  async function upload(file: File) {
    lock(true);
    setMessage("");
    warn("");
    try {
      if (!/\.(woff2?|otf|ttf)$/i.test(file.name))
        throw Error("Оберіть файл WOFF2, WOFF, OTF або TTF");
      if (file.size > 10485760) throw Error("Максимальний розмір 10 МБ");
      const buffer = await file.arrayBuffer();
      try {
        await new FontFace("PrismValidation", buffer).load();
      } catch {
        throw Error("Браузер не зміг прочитати цей шрифт");
      }
      const res = await fetch("/fonts?name=" + encodeURIComponent(file.name), {
        method: "POST",
        headers: { "Content-Type": "application/octet-stream" },
        body: buffer,
      });
      const data = await res.json();
      if (!res.ok) throw Error(data);
      store(data.fonts);
      search("");
      setSystem(false);
      setMessage(
        (fonts.some((f) => f.id === data.font.id)
          ? "Уже в бібліотеці · "
          : "Додано · ") + data.font.name,
      );
    } catch (e) {
      warn(e instanceof Error ? e.message : "Помилка завантаження");
    } finally {
      lock(false);
    }
  }

  return (
    <section
      className="fontLibrary"
      aria-busy={busy}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          if (busy) e.preventDefault();
        }
      }}
    >
      <header>
        <Type />
        Шрифти
        <div className="spacer" />
        <button
          className="primary"
          disabled={busy}
          onClick={() => ref.current?.click()}
        >
          <Upload />
          {busy ? "Завантаження…" : "Завантажити шрифт"}
        </button>
        <button disabled={busy} aria-label="Закрити шрифти" onClick={close}>
          <X />
        </button>
      </header>
      <input
        hidden
        type="file"
        aria-label="Файл шрифту"
        accept=".ttf,.otf,.woff,.woff2"
        ref={ref}
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) void upload(f);
        }}
      />
      <div className="tabs">
        <button
          className={!system ? "on" : ""}
          onClick={() => {
            setSystem(false);
            search("");
          }}
        >
          Бібліотека · {fonts.length}
        </button>
        <button
          className={system ? "on" : ""}
          onClick={() => {
            setSystem(true);
            search("");
          }}
        >
          Системні
        </button>
      </div>
      <div className="fontSearch">
        <label className="search">
          <Search />
          <input
            placeholder="Пошук шрифтів"
            value={query}
            onChange={(e) => search(e.target.value)}
          />
        </label>
        <input
          className="note"
          aria-label="Приклад тексту"
          placeholder="Введіть текст для перегляду"
          value={sample}
          onChange={(e) => preview(e.target.value)}
        />
      </div>
      <small>
        {system
          ? "Доступність системних гарнітур залежить від пристрою."
          : "TTF, OTF, WOFF, WOFF2 · до 10 МБ за файл"}
      </small>
      <p role="status" className={error ? "fontError" : ""}>
        {error || message}
      </p>
      <div className="fontList">
        {items.map((f) => (
          <Specimen key={f.family} {...f} sample={sample} />
        ))}
        {!items.length && (
          <section>
            <Type />
            <h3>{query ? "Нічого не знайдено" : "Додайте першу гарнітуру"}</h3>
            {!query && (
              <p>
                Завантажений шрифт стане доступним у властивостях усіх
                компонентів.
              </p>
            )}
          </section>
        )}
      </div>
    </section>
  );
}
