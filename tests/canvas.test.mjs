import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { chromium } from "playwright";

const url = "http://127.0.0.1:4392";
test(
  "Shared canvas previews, contextual settings and dependencies",
  { timeout: 45000 },
  async (t) => {
    const srv = spawn(
      process.execPath,
      ["--experimental-strip-types", "apps/api/server.mjs"],
      {
        env: { ...process.env, PORT: "4392", DB: ":memory:" },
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
    const studio = await browser.newPage();
    studio.setDefaultTimeout(4000);

    await studio.goto(url);

    const click = (page, text) =>
      page.getByRole("button", { name: text, exact: true }).first().click();

    const grid = studio.locator(".componentCanvas"),
      pop = studio.locator(".propertyPop");
    const nav = studio.locator(".primaryNav");
    await click(studio, "Anatomy");
    await click(nav, "Полотно");
    assert.equal(await nav.locator("[aria-current]").innerText(), "Полотно");
    assert.equal(await studio.locator(".tabs").count(), 0);
    await click(nav, "Компоненти");
    assert.equal(await studio.locator(".tabs .on").innerText(), "Anatomy");
    await click(nav, "Полотно");
    assert.equal(await grid.locator("article").count(), 24);
    assert.equal(await grid.locator(".canvasSample:empty").count(), 0);
    await click(grid, "Вільне розміщення");
    const handle = grid.getByRole("button", {
      name: "Перемістити Input",
      exact: true,
    });
    const x = (await handle.boundingBox()).x;
    const origin = await handle.boundingBox();
    await studio.mouse.move(origin.x - 16, origin.y + 65);
    await studio.mouse.down();
    await studio.mouse.move(origin.x + 24, origin.y + 95, { steps: 4 });
    await studio.mouse.up();
    assert.equal((await handle.boundingBox()).x, x + 40);
    await click(grid, "До початку");
    await studio.mouse.move(x + 40, origin.y + 65);
    await studio.keyboard.down("Control");
    await studio.mouse.wheel(0, -100);
    await studio.keyboard.up("Control");
    await studio.getByRole("button", { name: "110%", exact: true }).waitFor();
    assert.ok(Math.abs((await handle.boundingBox()).x - (x - 4)) < 2);
    await click(studio, "110%");
    await click(grid, "До початку");
    await studio.mouse.move(x + 50, origin.y + 12);
    await studio.mouse.down();
    await studio.mouse.move(x + 65, origin.y + 12, { steps: 4 });
    await studio.mouse.up();
    assert.equal((await handle.boundingBox()).x, x + 16);
    await click(grid, "Вирівняти");
    await handle.press("ArrowRight");
    assert.equal((await handle.boundingBox()).x, x + 8);
    await studio
      .locator(".saved")
      .filter({ hasText: "Збережено" })
      .waitFor({ state: "attached" });
    await studio.reload();
    await click(grid, "Вільне розміщення");
    assert.equal((await handle.boundingBox()).x, x + 8);
    await click(grid, "Вирівняти");
    assert.equal((await handle.boundingBox()).x, x);
    await click(grid, "Обрати Input");
    await click(grid, "Обрати Button");
    await click(grid, "Згрупувати");
    await grid.getByLabel("Назва секції").fill("Дії");
    await click(grid, "У секцію");
    await handle.press("ArrowDown");
    await studio
      .locator(".saved")
      .filter({ hasText: "Збережено" })
      .waitFor({ state: "attached" });
    const saved = (
      await (await studio.request.get(url + "/api?library=1")).json()
    ).draft.$design.canvas;
    assert.equal(saved.Input.y, 8);
    assert.equal(saved.Button.y, 8);
    assert.equal(saved.Input.section, "Дії");
    assert.ok(saved.Button.group);
    assert.equal(saved.Input.group, saved.Button.group);
    await click(grid, "Сітка");
    await click(grid, "Налаштувати Form");
    await pop
      .locator(".canvasLayers button")
      .filter({ hasText: "Input" })
      .click();
    assert.equal(await pop.locator(".popHead strong").textContent(), "Input");
    const nested = await grid.locator(".Form .Button").first().boundingBox();
    await studio.mouse.click(nested.x + 10, nested.y + 10);
    assert.equal(await pop.locator(".popHead strong").textContent(), "Button");
    await studio.keyboard.press("Escape");
    await click(grid, "Налаштувати Button");
    await pop.getByLabel("Стан", { exact: true }).selectOption("Hover");
    await click(pop, "Правила");
    assert.equal(
      await pop.getByLabel("Область правила").inputValue(),
      "s:Hover",
    );
    await studio.keyboard.press("Escape");
    await click(grid, "Налаштувати Input");
    await click(pop, "Контур");
    await pop.getByLabel("Значення · Радіус").fill("23");
    for (const selector of [".Input", ".Form .Input", ".inlineModal .Input"]) {
      assert.equal(
        await grid
          .locator(selector)
          .first()
          .evaluate((n) => getComputedStyle(n).borderRadius),
        "23px",
      );
    }
    await studio.keyboard.press("Escape");
    await click(studio, "Дублювати");
    await click(grid, "Налаштувати Input · копія");
    await click(pop, "Відступи");
    await studio.keyboard.press("Escape");
    await click(studio, "Приховати компонент");
    assert.equal(await grid.locator("article").count(), 24);
    await studio.setViewportSize({ width: 390, height: 790 });
    await click(grid, "Налаштувати Form");
    await click(pop, "Контур");
    assert.ok(await pop.getByLabel("Значення · Радіус").isVisible());
    await studio.keyboard.press("Escape");
    await studio
      .locator(".saved")
      .filter({ hasText: "Збережено" })
      .waitFor({ state: "attached" });
    await studio.reload();
    await grid.waitFor();
    assert.equal(await grid.locator("article").count(), 24);
    assert.ok(
      await studio
        .locator(".canvas")
        .evaluate((el) => el.scrollWidth <= el.clientWidth),
    );
    await click(nav, "Компоненти");
    assert.equal(await grid.count(), 0);
    await studio.setViewportSize({ width: 1280, height: 860 });
    await click(studio, "Створити базовий");
    await studio.getByLabel("Базовий тип").selectOption("Button");
    await studio.getByLabel("Назва компонента").fill("Кнопка тест");
    await click(studio, "Створити");
    await click(studio, "Редагувати · Контур");
    await pop.getByLabel("Значення · Радіус").fill("19");
    await studio.keyboard.press("Escape");
    await click(studio, "Редагувати · Компонент");
    await click(pop, "Копіювати стиль");
    await studio.keyboard.press("Escape");
    await click(studio.locator(".left"), "Input");
    await click(studio, "Редагувати · Компонент");
    await click(pop, "Вставити стиль · Кнопка тест");
    const radius = () =>
      studio
        .locator(".anatomy .Input")
        .evaluate((el) => getComputedStyle(el).borderRadius);
    assert.equal(await radius(), "19px");
    await click(pop, "Скинути до шаблону · Input");
    assert.equal(await radius(), "8px");
    await studio.locator(".saved").filter({ hasText: "Збережено" }).waitFor();
    const state = await (
      await studio.request.get(url + "/api?library=1")
    ).json();
    assert.equal(state.activity[0].action, "save");
    assert.equal(state.activity[0].rev, state.rev);
  },
);
