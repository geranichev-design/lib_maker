import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { chromium } from "playwright";
const url = "http://127.0.0.1:4386";
test(
  "Studio workspace, design rules, themes, library inheritance, permissions",
  { timeout: 45000 },
  async (t) => {
    const srv = spawn(
      process.execPath,
      ["--experimental-strip-types", "apps/api/server.mjs"],
      {
        env: { ...process.env, PORT: "4386", DB: ":memory:" },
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
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    const system = page.locator(".systemPanel");
    await page.goto(url + "/#catalog");
    const catalog = page.locator(".catalogWindow");
    await catalog.waitFor();
    assert.equal(await catalog.locator("article").count(), 20);
    assert.equal(await catalog.locator(".catalogSample:empty").count(), 0);
    assert.equal(
      await catalog.evaluate((d) => d.scrollWidth <= d.clientWidth),
      true,
    );
    await catalog.getByPlaceholder("Назва або тип").fill("радіокнопка");
    const plate = await catalog.locator("article").getAttribute("data-plate");
    assert.equal(plate, "08");
    await click("Відкрити RadioButton", catalog);
    assert.ok(
      (await page.locator(".serial").innerText()).includes("№ " + plate),
    );
    await page.locator(".preview input[type=radio]").check();
    for (const n of [
      "IconButton",
      "Badge",
      "Avatar",
      "Label",
      "Divider",
      "Spinner",
      "Tooltip",
      "Icon",
      "Textarea",
      "Slider",
      "Progress",
      "Link",
      "Typography",
      "Button",
    ]) {
      await click("Каталог · 24");
      await click("Відкрити " + n, catalog);
      await page
        .locator(".preview ." + n)
        .first()
        .waitFor();
    }
    for (const width of [390, 1280, 865]) {
      await page.setViewportSize({ width, height: 800 });
      assert.ok(
        await page
          .locator(".gallery")
          .evaluate((el) => el.scrollWidth <= el.clientWidth),
      );
      const [first, second] = await page
        .locator(".matrix .row")
        .first()
        .locator(".tile")
        .evaluateAll((tiles) =>
          tiles.slice(0, 2).map((el) => el.getBoundingClientRect()),
        );
      assert.ok(first.right <= second.left);
    }
    const nav = page.locator(".primaryNav");
    await click("Primary · Hover");
    await page.setViewportSize({ width: 390, height: 790 });
    for (const section of [
      "Токени",
      "Типографіка",
      "Шрифти",
      "Іконки",
      "Система",
      "Компоненти",
    ]) {
      await click(section, nav);
      assert.equal(
        await button(section, nav).getAttribute("aria-current"),
        "page",
      );
      assert.ok(await nav.evaluate((n) => n.scrollWidth <= n.clientWidth));
      assert.equal(await page.locator("dialog:modal").count(), 0);
    }
    assert.equal(
      await button("Primary · Hover").getAttribute("aria-pressed"),
      "true",
    );
    await page.setViewportSize({ width: 865, height: 800 });
    await page.goto(url + "/?component=Typography");
    const panel = system.locator(".typeStyles");
    await click("Типографіка");
    await click("Створити стиль", panel);
    await panel.getByLabel("Назва стилю").fill("Заголовок H1");
    await panel.getByLabel("Розмір, px").fill("48");
    await panel.getByLabel("Гарнітура").selectOption("Georgia");
    await click("Зберегти стиль", panel);
    await panel.locator("article").waitFor();
    await click("Застосувати", panel);
    const saved = () =>
      page
        .locator(".saved")
        .filter({ hasText: "Збережено" })
        .waitFor({ state: "attached" });
    await saved();
    await page.reload();
    await click("Типографіка");
    await panel.getByText("Заголовок H1", { exact: true }).waitFor();
    assert.equal(
      await page
        .locator(".preview .Typography")
        .first()
        .evaluate((el) => el.style.fontSize),
      "48px",
    );
    await click("Дублювати Заголовок H1", panel);
    await panel.getByLabel("Назва стилю").fill("Заголовок H1");
    assert.ok(await button("Зберегти стиль", panel).isDisabled());
    await panel.getByLabel("Назва стилю").fill("Підпис");
    await click("Зберегти стиль", panel);
    await click("Застосувати", panel);
    await click("Від’єднати", panel);
    await click("Видалити Підпис", panel);
    await click("Застосувати", panel);
    await saved();
    await page.goto(url);
    await click("Налаштувати · Текст");
    const stylePicker = page
      .locator(".propertyPop")
      .getByLabel("Стиль тексту", { exact: true });
    await stylePicker.selectOption({ label: "Заголовок H1" });
    await click("Керувати стилями");
    await click("Редагувати Заголовок H1", system);
    await system.getByLabel("Розмір, px").fill("24");
    await click("Зберегти стиль", system);
    assert.ok(await button("Видалити Заголовок H1", system).isDisabled());
    await click("Компоненти");
    assert.equal(
      await page
        .locator(".preview .Button")
        .first()
        .evaluate((el) => el.style.fontSize),
      "24px",
    );
    await click("Налаштувати · Текст");
    await stylePicker.selectOption("");
    await click("Налаштувати · Правила");
    const inspector = page.locator(".propertyPop");
    await click("Додати правило", inspector);
    await inspector
      .getByLabel("Джерело значення")
      .selectOption("$brand.primary");
    await click("Налаштувати · Кольори");
    await inspector.getByTitle("Редагувати правило · Акцент").click();
    assert.equal(
      await inspector.getByLabel("Джерело значення").inputValue(),
      "$brand.primary",
    );
    await click("Система");
    await click("Теми", system);
    await system.getByLabel("Тема", { exact: true }).selectOption("Dark");
    assert.equal(
      await system
        .locator(".dsSample .Button")
        .evaluate((el) => getComputedStyle(el).backgroundColor),
      "rgb(156, 137, 255)",
    );
    await click("Якість", system);
    await system.locator('[data-audit="Button"]').waitFor();
    await click("Playground", system);
    await system.getByLabel("Стан перегляду").selectOption("Disabled");
    assert.ok(await system.locator(".dsSample .Button").isDisabled());
    await click("Розробникам", system);
    await system.getByText(/npm install/).waitFor();
    await click("Компоненти");
    await click("Опублікувати");
    await page.getByText("Одразу на прод").click();
    await click("Підтвердити публікацію");
    await click("Система");
    await click("Бібліотеки", system);
    await system
      .getByPlaceholder("Нова бібліотека або проєкт")
      .fill("Mobile UI");
    await system.locator("select").selectOption("1.0.1");
    await click("Створити бібліотеку", system);
    await page.waitForURL(/library=2/);
    await page.locator(".preview .Button").waitFor();
    const http = async (path, payload, cookie = "") =>
      fetch(url + path, {
        method: "POST",
        headers: {
          Origin: url,
          "Content-Type": "application/json",
          Cookie: cookie,
        },
        body: JSON.stringify(payload),
      });
    const read = async (id) => (await fetch(url + "/api?library=" + id)).json();
    let s = await read(2);
    assert.equal(s.parent, 1);
    assert.equal(s.draft.$design.theme, "Dark");
    s.draft.Input.radius = 28;
    assert.ok(
      (
        await http("/api?library=2", {
          rev: s.rev,
          action: "save",
          project: "Atlas",
          lib: s.draft,
        })
      ).ok,
    );
    let original = await read(1);
    original.draft.Button.radius = 32;
    assert.ok(
      (
        await http("/api", {
          rev: original.rev,
          action: "live",
          project: "Atlas",
          lib: original.draft,
          bump: "minor",
        })
      ).ok,
    );
    s = await read(2);
    assert.ok(
      (
        await http("/api?library=2", {
          rev: s.rev,
          action: "sync",
          project: "Atlas",
        })
      ).ok,
    );
    s = await read(2);
    assert.equal(s.draft.Button.radius, 32);
    assert.equal(s.draft.Input.radius, 28);
    const password = crypto.randomUUID();
    const owner = await http("/team", {
      action: "create",
      name: "Test owner",
      password,
    });
    const cookie = owner.headers.get("set-cookie").split(";")[0];
    assert.equal((await fetch(url + "/api")).status, 401);
    assert.ok(
      (
        await http(
          "/team",
          { action: "create", name: "Read Only", password, role: "Viewer" },
          cookie,
        )
      ).ok,
    );
    const viewer = await http("/team", {
      action: "login",
      name: "Read Only",
      password,
    });
    const deny = await http(
      "/api",
      {
        action: "save",
        lib: original.draft,
        rev: original.rev + 1,
        project: "Atlas",
      },
      viewer.headers.get("set-cookie").split(";")[0],
    );
    assert.match(await deny.json(), /Недостатньо прав/);
    assert.deepEqual(errors, []);
  },
);
