import { createRoot } from "react-dom/client";
import { useEffect, useState } from "react";
import { UI } from "../../packages/sdk";
import { keys, title, valid, type Release } from "../../packages/sdk/model";
import "../studio/style.css";
function Demo() {
  const params = new URLSearchParams(location.search);
  const project = params.get("project") || "Atlas";
  params.set("project", project);
  const [r, set] = useState<Release>(),
    [offline, warn] = useState(false),
    [show, toggle] = useState(false);
  useEffect(() => {
    let stopped = false,
      t: number;
    async function sync() {
      try {
        const data = await (
          await fetch("/api?" + params.toString(), {
            signal: AbortSignal.timeout(5000),
          })
        ).json();
        if (!valid(data.lib)) throw Error();
        set(data);
        warn(false);
      } catch {
        warn(true);
      } finally {
        if (!stopped && !params.has("version"))
          t = window.setTimeout(sync, 900);
      }
    }
    sync();
    return () => {
      stopped = true;
      clearTimeout(t);
    };
  }, []);
  return (
    <main className="demo">
      <header>
        <b>◈ {project} / Команда</b>
        <span>
          {offline ? "Немає зв’язку" : "● Локальне демо"} · v{r?.version}
        </span>
      </header>
      {r && (
        <>
          <header>
            <h1>Робочий простір</h1>
            {r.lib.Form && (
              <UI name="Button" lib={r.lib} icon click={() => toggle(!show)}>
                Додати учасника
              </UI>
            )}
          </header>
          {r.lib.Form && show && <UI name="Form" lib={r.lib} />}
          <div className="pair">
            {r.lib.Table && !r.lib.Table.layout && (
              <UI name="Table" lib={r.lib} />
            )}
            {r.lib.Card && !r.lib.Card.layout && <UI name="Card" lib={r.lib} />}
          </div>
          {r.lib.Modal && !r.lib.Modal.layout && (
            <UI name="Modal" lib={r.lib} />
          )}
          {keys(r.lib)
            .filter((n) => r.lib[n].layout)
            .map((n) => (
              <article key={n}>
                <h2>{title(r.lib, n)}</h2>
                <UI name={n} lib={r.lib} />
              </article>
            ))}
        </>
      )}
    </main>
  );
}
createRoot(document.getElementById("root")!).render(<Demo />);
