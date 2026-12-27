import { useEffect, useRef, useState } from "react";
import {
  Upload,
  Plus,
  Tag,
  X,
  Pencil,
  Trash2,
  Search,
  Check,
  Heart,
  Star,
  House,
  ArrowRight,
  User,
  Bell,
  Settings,
  Mail,
  Calendar,
  Lock,
  Eye,
  Download,
  Share2,
  Copy,
  ShoppingCart,
  Bookmark,
  Filter,
  Camera,
  File,
  Folder,
  Globe,
  MapPin,
} from "lucide-react";
import "./icons.css";
const catalog = {
  Heart,
  Star,
  House,
  ArrowRight,
  User,
  Bell,
  Settings,
  Mail,
  Calendar,
  Lock,
  Eye,
  Download,
  Share2,
  Copy,
  ShoppingCart,
  Bookmark,
  Filter,
  Camera,
  File,
  Folder,
  Globe,
  MapPin,
  Check,
  Search,
  Plus,
  X,
  Trash2,
  Pencil,
  Upload,
  Tag,
};
type Entry = { id: number; name: string };
type Data = { icons: (Entry & { tags: number[] })[]; tags: Entry[] };
async function fileData(file: File) {
  if (file.size > 2097152) throw Error("Файл більший за 2 МБ");
  if (!/\.(png|svg|webp)$/i.test(file.name))
    throw Error("Оберіть SVG, PNG або WebP");
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
  } catch {
    throw Error("Не вдалося прочитати зображення");
  } finally {
    URL.revokeObjectURL(url);
  }
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",")[1]);
    reader.onerror = () => reject(Error("Помилка читання"));
    reader.readAsDataURL(file);
  });
}
export function Icons({
  actionText = "Для кнопки",
  close,
  apply,
}: {
  close: () => void;
  actionText?: string;
  apply?: (id: number) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [{ icons, tags }, store] = useState<Data>({ icons: [], tags: [] }),
    [filter, group] = useState(0),
    [query, search] = useState(""),
    [ids, select] = useState<number[]>([]),
    [mode, open] = useState(""),
    [value, write] = useState(""),
    [busy, lock] = useState(false),
    [message, info] = useState("");
  const active = tags.find((t) => t.id === filter),
    selected = icons.filter((i) => ids.includes(i.id)),
    single = selected.length === 1 ? selected[0] : undefined;
  const visible = icons.filter(
    (i) =>
      (!filter || (filter === -1 ? !i.tags.length : i.tags.includes(filter))) &&
      i.name.toLowerCase().includes(query.trim().toLowerCase()),
  );
  async function request(payload?: object) {
    const res = await fetch(
      "/icons",
      payload
        ? {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          }
        : undefined,
    );
    const data = await res.json();
    if (!res.ok) throw Error(data);
    store(data);
    return data;
  }
  useEffect(() => {
    request().catch((e) => info(e.message));
  }, []);
  function reset(id = filter) {
    group(id);
    select([]);
    open("");
    search("");
    info("");
  }
  function panel(action: string, name = "") {
    open(action);
    write(name);
    info("");
  }
  async function mutate(action: string, tag = filter) {
    lock(true);
    info("");
    try {
      const r = await request({
        action,
        tag,
        id: single?.id,
        ids,
        name: value,
      });
      if (action === "deleteTag") reset(0);
      else if (action === "createTag") {
        if (ids.length) {
          await request({ action: "attach", ids, tag: r.tag });
          info("Створено групу й додано вибрані іконки");
          open("");
        } else reset(r.tag);
      } else if (action === "attach" || action === "detach") {
        if (
          (action === "detach" && filter === tag) ||
          (action === "attach" && filter === -1)
        ) {
          select([]);
          open("");
        }
      } else {
        if (action === "delete") select([]);
        if (action === "rename") search("");
        open("");
      }
    } catch (e) {
      info(String(e));
    } finally {
      lock(false);
    }
  }
  async function upload(files: File[]) {
    if (!files.length || busy) return;
    lock(true);
    info("");
    open("");
    search("");
    const added = new Set<number>(),
      errors: string[] = [];
    let duplicates = 0;
    for (const file of files) {
      try {
        const data = await fileData(file);
        const result = await request({
          action: "add",
          name: file.name.replace(/\.[^.]+$/, "").slice(0, 100) || "Іконка",
          data,
          tag: active?.id,
        });
        added.add(result.id);
        if (result.duplicate) duplicates++;
      } catch (e) {
        errors.push(file.name + " — " + String(e));
      }
    }
    if (filter === -1) group(0);
    select([...added]);
    info(
      [
        "Додано " + (files.length - errors.length - duplicates),
        duplicates ? "Уже в бібліотеці " + duplicates : "",
        ...errors,
      ]
        .filter(Boolean)
        .join(" · "),
    );
    lock(false);
  }
  function toggle(id: number) {
    select(ids.includes(id) ? ids.filter((n) => n !== id) : [...ids, id]);
    open("");
    info("");
  }
  const prompts: Record<string, string> = {
    createTag: "Нова група",
    renameTag: "Назва групи",
    rename: "Назва іконки",
  };
  return (
    <section
      className="iconLibrary"
      aria-busy={busy}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          if (busy) e.preventDefault();
          else {
            if (mode) {
              open("");
              e.preventDefault();
            }
          }
        }
      }}
    >
      <header>
        <strong>Бібліотека іконок</strong>
        <div className="spacer" />
        <button disabled={busy} onClick={() => panel("catalog")}>
          <Plus />
          Додати іконку
        </button>
        <button
          className="primary"
          disabled={busy}
          onClick={() => input.current?.click()}
        >
          <Upload />
          Завантажити
        </button>
        <input
          type="file"
          ref={input}
          multiple
          hidden
          aria-label="Файли іконок"
          accept=".png,.svg,.webp"
          onChange={(e) => {
            const files = Array.from(e.target.files || []);
            e.target.value = "";
            void upload(files);
          }}
        />
        <button aria-label="Закрити бібліотеку" disabled={busy} onClick={close}>
          <X />
        </button>
      </header>
      <div className="iconBody">
        <nav>
          <button aria-pressed={!filter} onClick={() => reset(0)}>
            Усі іконки <small>{icons.length}</small>
          </button>
          <button aria-pressed={filter === -1} onClick={() => reset(-1)}>
            Без тегів{" "}
            <small>{icons.filter((i) => !i.tags.length).length}</small>
          </button>
          <h4>Групи</h4>
          {tags.map((t) => (
            <button
              key={t.id}
              aria-pressed={filter === t.id}
              onClick={() => reset(t.id)}
            >
              <Tag />
              {t.name}
              <small>{icons.filter((i) => i.tags.includes(t.id)).length}</small>
            </button>
          ))}
          <button onClick={() => panel("createTag")}>
            <Plus />
            Нова група
          </button>
        </nav>
        <main
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            void upload(Array.from(e.dataTransfer.files));
          }}
        >
          <div className="iconTools">
            <b>
              {active?.name ?? (filter === -1 ? "Без тегів" : "Усі іконки")}
            </b>
            {active && (
              <>
                <button
                  title="Перейменувати групу"
                  onClick={() => panel("renameTag", active.name)}
                >
                  <Pencil />
                </button>
                <button
                  title="Видалити групу"
                  onClick={() => panel("deleteTag")}
                >
                  <Trash2 />
                </button>
              </>
            )}
            <label className="search">
              <Search />
              <input
                value={query}
                placeholder="Пошук іконок"
                onChange={(e) => {
                  search(e.target.value);
                  select([]);
                  open("");
                }}
              />
            </label>
          </div>
          <div className="iconTools actions">
            <button
              disabled={!visible.length || busy}
              onClick={() => {
                select(
                  ids.length === visible.length ? [] : visible.map((i) => i.id),
                );
                open("");
              }}
            >
              {ids.length && ids.length === visible.length
                ? "Зняти вибір"
                : "Вибрати всі"}
            </button>
            {ids.length > 0 && (
              <>
                <small>Вибрано {ids.length}</small>
                <button onClick={() => panel("tags")}>
                  <Tag />
                  Теги
                </button>
                {single && (
                  <button onClick={() => panel("rename", single.name)}>
                    <Pencil />
                    Перейменувати
                  </button>
                )}
                <button
                  className="removeLayout"
                  onClick={() => panel("delete")}
                >
                  <Trash2 />
                  Видалити
                </button>
                {single && apply && (
                  <button className="primary" onClick={() => apply(single.id)}>
                    {actionText}
                  </button>
                )}
              </>
            )}
          </div>
          {mode && (
            <section className="iconPanel">
              <button
                className="cancelPanel"
                aria-label="Скасувати дію"
                onClick={() => open("")}
              >
                <X />
              </button>
              {prompts[mode] ? (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void mutate(mode);
                  }}
                >
                  <label>
                    {prompts[mode]}
                    <input
                      autoFocus
                      className="note"
                      maxLength={100}
                      value={value}
                      onChange={(e) => write(e.target.value)}
                    />
                  </label>
                  <button disabled={busy || !value.trim()} className="primary">
                    Зберегти
                  </button>
                  {mode === "createTag" && !!ids.length && (
                    <p>Вибрані іконки отримають цей тег.</p>
                  )}
                </form>
              ) : mode === "catalog" ? (
                <>
                  <h3>Додати з Lucide</h3>
                  <div className="catalog">
                    {Object.entries(catalog).map(([name, Glyph]) => (
                      <button
                        key={name}
                        title={name}
                        disabled={busy}
                        onClick={(e) => {
                          const svg = e.currentTarget
                            .querySelector("svg")!
                            .cloneNode(true) as SVGElement;
                          svg.setAttribute("width", "24");
                          svg.setAttribute("height", "24");
                          svg.removeAttribute("class");
                          void upload([
                            new window.File(
                              [new XMLSerializer().serializeToString(svg)],
                              name + ".svg",
                              { type: "image/svg+xml" },
                            ),
                          ]);
                        }}
                      >
                        <Glyph />
                      </button>
                    ))}
                  </div>
                </>
              ) : mode === "tags" ? (
                <>
                  <h3>Групи вибраних іконок</h3>
                  {tags.map((t) => {
                    const count = selected.filter((i) =>
                      i.tags.includes(t.id),
                    ).length;
                    return (
                      <label className="tagChoice" key={t.id}>
                        <input
                          type="checkbox"
                          disabled={busy}
                          checked={count === ids.length && count > 0}
                          ref={(el) => {
                            if (el)
                              el.indeterminate =
                                count > 0 && count < ids.length;
                          }}
                          onChange={(e) =>
                            void mutate(
                              e.target.checked ? "attach" : "detach",
                              t.id,
                            )
                          }
                        />
                        {t.name}
                      </label>
                    );
                  })}
                  <button onClick={() => panel("createTag")}>
                    <Plus />
                    Створити тег
                  </button>
                </>
              ) : (
                <>
                  <p>
                    {mode === "deleteTag"
                      ? "Видалити групу «" +
                        active?.name +
                        "»? Іконки залишаться в бібліотеці."
                      : "Видалити вибрані іконки з усіх груп і бібліотеки? Уже підключені компоненти збережуть зображення."}
                  </p>
                  <button
                    disabled={busy}
                    className="primary"
                    onClick={() => void mutate(mode)}
                  >
                    Підтвердити видалення
                  </button>
                </>
              )}
            </section>
          )}
          <p role="status">{busy ? "Збереження…" : message}</p>
          <div className="iconGrid">
            {visible.map((i) => (
              <button
                key={i.id}
                aria-label={i.name}
                aria-pressed={ids.includes(i.id)}
                onClick={() => toggle(i.id)}
                title={tags
                  .filter((t) => i.tags.includes(t.id))
                  .map((t) => t.name)
                  .join(", ")}
              >
                {ids.includes(i.id) && <Check />}
                <img src={"/icons/" + i.id} alt="" />
                <span>{i.name}</span>
                {!!i.tags.length && (
                  <small>
                    {tags
                      .filter((t) => i.tags.includes(t.id))
                      .map((t) => t.name)
                      .join(" · ")}
                  </small>
                )}
              </button>
            ))}
          </div>
          {!visible.length && (
            <div className="iconEmpty">
              <Upload />
              <h3>
                {query ? "Нічого не знайдено" : "Перетягніть сюди іконки"}
              </h3>
              <p>SVG, PNG, WebP · до 2 МБ кожна</p>
            </div>
          )}
        </main>
      </div>
    </section>
  );
}
