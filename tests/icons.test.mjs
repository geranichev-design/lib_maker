import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { chromium } from "playwright";
const url = "http://127.0.0.1:4360";
test(
  "Icons, shared tags, rename, apply and bulk removal",
  { timeout: 45000 },
  async (t) => {
    const srv = spawn(
      process.execPath,
      ["--experimental-strip-types", "apps/api/server.mjs"],
      {
        env: { ...process.env, PORT: "4360", DB: ":memory:" },
        stdio: ["ignore", "pipe", "inherit"],
      },
    );
    t.after(() => srv.kill());
    await Promise.race([
      once(srv.stdout, "data"),
      once(srv, "exit").then(() => {
        throw Error("Server failed");
      }),
    ]);
    const browser = await chromium.launch({ channel: "chrome" });
    t.after(() => browser.close());
    const page = await browser.newPage({
      viewport: { width: 865, height: 800 },
    });
    page.setDefaultTimeout(4000);
    await page.goto(url);
    const button = (name, scope = page) =>
      scope.getByRole("button", { name, exact: true });
    const click = async (name, scope) => button(name, scope).click();
    const root = page.locator(".iconLibrary");
    const grid = root.locator(".iconGrid");
    const tag = async (name) => {
      await click("Нова група", root);
      await root.getByLabel("Нова група").fill(name);
      await click("Зберегти", root);
      await root.getByText("Створено групу", { exact: false }).waitFor();
    };
    await click("Іконки");
    await click("Додати іконку", root);
    await root.getByTitle("Star").click();
    await button("Star", grid).waitFor();
    await tag("Улюблені");
    await tag("Меню");
    await click("Перейменувати", root);
    await root.getByLabel("Назва іконки").fill("Зірка");
    await click("Зберегти", root);
    await button("Зірка", grid).waitFor();
    await page.reload();
    await click("Іконки");
    for (const label of ["Улюблені", "Меню"]) {
      await root.locator("nav button").filter({ hasText: label }).click();
      await button("Зірка", grid).waitFor();
    }
    await click("Зірка", grid);
    await click("Теги", root);
    await root.getByLabel("Меню").click();
    await button("Зірка", grid).waitFor({ state: "hidden" });
    await root.locator("nav button").filter({ hasText: "Улюблені" }).click();
    await root.getByTitle("Видалити групу").click();
    await click("Підтвердити видалення", root);
    await root.getByText("Усі іконки", { exact: true }).last().waitFor();
    await click("Зірка", grid);
    await click("Для кнопки", root);
    await page.waitForFunction(
      () => document.querySelector(".preview img")?.naturalWidth > 0,
    );
    await click("Іконки");
    const svg = Buffer.from(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/></svg>',
    );
    await root.getByLabel("Файли іконок").setInputFiles(
      ["circle.svg", "again.svg"].map((name) => ({
        name,
        mimeType: "image/svg+xml",
        buffer: svg,
      })),
    );
    await root.getByText(/Уже в бібліотеці 1/).waitFor();
    assert.equal(await grid.locator("button").count(), 2);
    await click("Вибрати всі", root);
    await click("Видалити", root);
    await click("Підтвердити видалення", root);
    await root.locator(".iconEmpty").waitFor();
    assert.equal((await (await fetch(url + "/icons")).json()).icons.length, 0);
    await click("Закрити бібліотеку", root);
    await page
      .getByText("Збережено", { exact: true })
      .waitFor({ state: "attached" });
    await page.reload();
    await page.waitForFunction(
      () => document.querySelector(".preview img")?.naturalWidth > 0,
    );
  },
);
