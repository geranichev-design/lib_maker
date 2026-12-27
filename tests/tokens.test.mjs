import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { chromium } from "playwright";
const url = "http://127.0.0.1:4388";
test(
  "Token editor, aliases, bindings and compact layout",
  { timeout: 45000 },
  async (t) => {
    const srv = spawn(
      process.execPath,
      ["--experimental-strip-types", "apps/api/server.mjs"],
      {
        env: { ...process.env, PORT: "4388", DB: ":memory:" },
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

    await click("Токени");
    const tk = system.locator(".tokenStudio");
    await click("Додати · Відступи", tk);
    const name = tk.getByPlaceholder("Назва токена");
    await name.fill("space.test");
    const value = tk.getByLabel("Значення · Новий токен", { exact: true });
    await value.fill("-10");
    await click("Створити", tk);
    assert.ok(await name.isVisible());
    await value.fill("17");
    await click("Створити", tk);
    const bind = async () => {
      await tk.getByText("Прив’язати до компонентів", { exact: true }).click();
      await tk.getByLabel("Властивість компонента").selectOption("gap");
      return tk.getByRole("checkbox", { name: "Checkbox", exact: true });
    };
    await (await bind()).check();
    await click("Застосувати · 1", tk);
    assert.ok(await button("Видалити · space.test", tk).isDisabled());
    await click("Перейменувати · space.test", tk);
    await name.fill("space.new");
    await click("Зберегти", tk);
    await tk.getByText(/Компоненти · Checkbox/).waitFor();
    assert.equal(
      await tk.getByLabel("Значення · space.new").inputValue(),
      "17",
    );
    const box = await bind();
    assert.ok(await box.isChecked());
    await box.uncheck();
    await click("Застосувати · 0", tk);
    assert.ok(await button("Видалити · space.new", tk).isEnabled());
    await click("Дублювати · space.new", tk);
    await click("Зберегти", tk);
    await click("Видалити · space.new.copy1", tk);
    await click("Так, видалити", tk);
    assert.equal(await tk.locator('[data-token="space.new.copy1"]').count(), 0);
    await click("Усі типи", tk);
    await tk.getByLabel("Пошук токенів").fill("purple.500");
    await click("Деталі · purple.500", tk);
    await click("Перейменувати · purple.500", tk);
    await name.fill("purple.new");
    await click("Зберегти", tk);
    await click("Деталі · brand.primary", tk);
    assert.equal(
      await tk.getByLabel("Джерело · brand.primary").inputValue(),
      "$purple.new",
    );
    await click("Шкала кольорів", tk);
    await tk.getByPlaceholder("Наприклад, ocean").fill("ocean");
    await tk.getByLabel("HEX шкали").fill("#225588");
    await click("Створити шкалу", tk);
    assert.equal(await tk.locator('[data-token^="ocean."]').count(), 11);
    assert.equal(
      await tk.getByLabel("Значення · ocean.500").inputValue(),
      "#225588",
    );
    for (const [id, level, source] of [
      ["action", "Semantic", "ocean.500"],
      ["button.fill", "Component", "action"],
    ]) {
      await click("Додати токен", tk);
      await name.fill(id);
      await tk.getByLabel("Рівень нового токена").selectOption(level);
      await tk.getByLabel("Джерело нового токена").selectOption("$" + source);
      await click("Створити", tk);
    }
    await tk.getByText("Прив’язати до компонентів", { exact: true }).click();
    await tk.getByLabel("Властивість компонента").selectOption("background");
    await tk.getByRole("checkbox", { name: "Button", exact: true }).check();
    await click("Застосувати · 1", tk);
    await click("Показати дерево", tk);
    for (const id of ["ocean.500", "action", "button.fill", "Button"])
      await tk
        .locator(".tvTree")
        .getByText(id, { exact: true })
        .first()
        .waitFor();
    await click("Масове редагування", tk);
    await tk.getByLabel("Нове значення · ocean.500").fill("#113355");
    await tk.getByLabel("Нове значення · ocean.600").fill("oops");
    await click("Застосувати · 2", tk);
    await tk.locator(".dsError").waitFor();
    await tk.getByLabel("Нове значення · ocean.600").fill("#112233");
    await click("Застосувати · 2", tk);
    await click("Порівняння тем", tk);
    assert.equal(await tk.locator(".tvSample").count(), 2);
    assert.equal(
      await tk
        .locator(".tvSample .Button")
        .first()
        .evaluate((el) => getComputedStyle(el).backgroundColor),
      "rgb(17, 51, 85)",
    );
    await click("Скасувати зміни", tk);
    assert.equal(
      await tk
        .locator(".tvSample .Button")
        .first()
        .evaluate((el) => getComputedStyle(el).backgroundColor),
      "rgb(34, 85, 136)",
    );
    await tk.getByLabel("Лише відмінності").check();
    assert.equal(
      await tk.locator(".tvPair").filter({ hasText: "ocean.500" }).count(),
      0,
    );
    await page
      .locator(".saved")
      .filter({ hasText: "Збережено" })
      .waitFor({ state: "attached" });
    await page.reload();
    await click("Токени");
    await tk.getByLabel("Фільтр рівня").selectOption("Component");
    await tk.locator('[data-token="button.fill"]').waitFor();
    await page.setViewportSize({ width: 390, height: 790 });
    assert.ok(
      await system
        .locator(".tokenPage")
        .evaluate((el) => el.scrollWidth <= el.clientWidth),
    );
    assert.deepEqual(errors, []);
  },
);
