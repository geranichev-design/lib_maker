import { chromium } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
const out = process.env.PRISM_REPORT || "reports";
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage({
    viewport: { width: 1700, height: 1000 },
  });
  page.setDefaultTimeout(5000);
  await page.goto(
    "http://127.0.0.1:" +
      (process.env.PORT || 4321) +
      "/?library=" +
      Number(process.env.LIBRARY || 1),
  );
  if (await page.locator(".login").count())
    throw Error("Для звіту потрібен сервер у локальному режимі");
  await page.getByRole("button", { name: "Дизайн-система" }).click();
  await page.getByRole("button", { name: "Якість", exact: true }).click();
  const list = page.locator("[data-audit]");
  await list.first().waitFor({ state: "attached" });
  await page.addStyleTag({
    content:
      ".shell dialog.systemPanel{width:1600px}.dsSample{border-radius:0!important;flex-shrink:0}.dsBody main>div:has([data-audit]) {overflow:visible!important}.dsBody div:has(>[data-audit]){flex-direction:column}",
  });
  await page.addStyleTag({
    content:
      ".dsSample{display:none!important}.dsSample[data-capture]{display:block!important;position:fixed!important;inset:0 auto auto 0!important;z-index:9999;margin:0!important;overflow:visible!important}.dsSample *{pointer-events:none!important}",
  });
  await page.mouse.move(1650, 950);
  const result = [];
  for (const width of [320, 768, 1280]) {
    await page.evaluate(() =>
      document.querySelector("[data-capture]")?.removeAttribute("data-capture"),
    );
    await page.getByRole("button", { name: width + "px", exact: true }).click();
    await page.evaluate(() => document.fonts.ready);
    for (const [i, node] of (await list.all()).entries()) {
      const name = await node.getAttribute("data-audit");
      const pair = node.locator("..").locator(".dsSample").first();
      const config = { animations: "disabled", caret: "hide" };
      const file = width + "-" + i;
      async function place(node) {
        await node.evaluate((el) => {
          document
            .querySelector("[data-capture]")
            ?.removeAttribute("data-capture");
          el.setAttribute("data-capture", "");
        });
        await page.evaluate(() => document.fonts.ready);
      }
      await place(pair);
      const a = await pair.screenshot({
        ...config,
        path: join(out, file + "-active.png"),
      });
      await place(node);
      const b = await node.screenshot({
        ...config,
        path: join(out, file + "-draft.png"),
      });
      const pixels = await page.evaluate(
        async ([a, b]) => {
          const [x, y] = await Promise.all(
            [a, b].map(async (data) => {
              const img = new Image();
              img.src = "data:image/png;base64," + data;
              await img.decode();
              return img;
            }),
          );
          const c = document.createElement("canvas");
          c.width = Math.max(x.width, y.width);
          c.height = Math.max(x.height, y.height);
          const ctx = c.getContext("2d");
          function bytes(img) {
            ctx.clearRect(0, 0, c.width, c.height);
            ctx.drawImage(img, 0, 0);
            return ctx.getImageData(0, 0, c.width, c.height).data;
          }
          const l = bytes(x),
            r = bytes(y);
          let diff = 0;
          for (let i = 0; i < l.length; i += 4)
            if (
              Math.max(
                ...[0, 1, 2, 3].map((k) => Math.abs(l[i + k] - r[i + k])),
              ) > 3
            )
              diff++;
          return diff;
        },
        [a.toString("base64"), b.toString("base64")],
      );
      result.push({ width, name, file, pixels, changed: pixels > 0 });
    }
  }
  writeFileSync(join(out, "report.json"), JSON.stringify(result, null, 2));
  const escape = (n) => n.replaceAll("&", "&amp;").replaceAll("<", "&lt;");
  writeFileSync(
    join(out, "index.html"),
    "<meta charset=utf-8><style>body{font:15px system-ui;margin:30px}img{max-width:48%;vertical-align:top;margin-right:1%}</style><h1>Prism · активна версія / чернетка</h1>" +
      result
        .map(
          (r) =>
            "<h3>" +
            escape(r.name) +
            " · " +
            r.width +
            " px · " +
            (r.changed ? "Зміни" : "Збіг") +
            '</h3><img src="' +
            r.file +
            '-active.png"><img src="' +
            r.file +
            '-draft.png">',
        )
        .join(""),
  );
  console.log(
    result.length +
      " pairs, " +
      result.filter((r) => r.changed).length +
      " changed",
  );
} finally {
  await browser.close();
}
