import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { chromium } from "playwright";
import { affected } from "../packages/sdk/model.ts";
const url = "http://127.0.0.1:4359";
test("Indirect dependencies", () =>
  assert.deepEqual(affected(["Button"]), [
    "Button",
    "Card",
    "Form",
    "Table",
    "Modal",
  ]));
test(
  "Publish, rollback, release and activate",
  { timeout: 45000 },
  async (t) => {
    const srv = spawn(
      process.execPath,
      ["--experimental-strip-types", "apps/api/server.mjs"],
      {
        env: { ...process.env, PORT: "4359", DB: ":memory:" },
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
    const studio = await browser.newPage(),
      demo = await browser.newPage();
    studio.setDefaultTimeout(4000);
    demo.setDefaultTimeout(6000);
    await studio.goto(url);
    await demo.goto(url + "/demo.html");
    const click = (page, text) =>
      page.getByRole("button", { name: text, exact: true }).first().click();
    const check = async (radius) =>
      demo.waitForFunction((r) => {
        const buttons = [...document.querySelectorAll("button.Button")];
        return (
          buttons.length >= 6 &&
          buttons.every((b) => getComputedStyle(b).borderRadius === r + "px")
        );
      }, radius);
    await studio.setViewportSize({ width: 865, height: 800 });

    assert.equal(await studio.locator(".matrix .tile").count(), 30);
    for (const [name, total, selected] of [
      ["Input", 9, "Error"],
      ["Select", 8, "Open"],
      ["Checkbox", 8, "Indeterminate"],
      ["Switch", 6, "On"],
      ["Dropdown", 8, "Open"],
      ["Card", 6, "Selected"],
      ["Form", 6, "Error"],
      ["Modal", 5, "Open"],
      ["Table", 5, "Empty"],
    ]) {
      await click(studio, name);
      assert.equal(
        await studio.locator(".examples .tile").count(),
        total,
        name,
      );

      await click(studio, "Вибрати стан " + selected);
      assert.equal(
        await studio.locator(".currentSample").textContent(),
        selected,
      );
      assert.equal(await studio.locator(".propertyPop").count(), 0);
      const preview = studio.locator(".preview");
      await preview.getByText("Вибраний стан · " + selected).waitFor();
      if (name === "Input")
        assert.equal(
          await preview.locator("input").getAttribute("aria-invalid"),
          "true",
        );
      if (name === "Switch")
        assert.ok(await preview.locator("input").isChecked());
      if (name === "Dropdown") await preview.locator(".menu").waitFor();
      if (name === "Modal") await preview.locator(".Form").waitFor();
      if (name === "Checkbox")
        assert.ok(
          await preview.locator("input").evaluate((x) => x.indeterminate),
        );
      await studio.keyboard.press("Escape");
      await click(studio, "Вибрати стан Default");
      assert.equal(
        await studio
          .getByRole("button", { name: "Вибрати стан Default" })
          .getAttribute("aria-pressed"),
        "true",
      );
    }
    await click(studio, "Button");
    await studio.setViewportSize({ width: 1280, height: 850 });
    await click(demo, "Запросити учасника");
    await check(8);
    await click(studio, "Налаштувати · Контур");
    await studio.getByLabel("Значення · Радіус", { exact: true }).fill("16");
    await click(studio, "Налаштувати · Кольори");
    await studio.getByTitle("#098563").click();
    await click(studio, "Налаштувати · Відступи");
    await studio
      .getByLabel("Значення · Вертикальний", { exact: true })
      .fill("14");
    await studio.waitForTimeout(600);
    await studio.reload();
    await click(studio, "Налаштувати · Контур");
    assert.equal(
      await studio.getByLabel("Значення · Радіус").inputValue(),
      "16",
    );
    await check(8);
    await click(studio, "Опублікувати");
    await studio.getByText("Одразу на прод").click();
    await click(studio, "Підтвердити публікацію");
    await check(16);
    assert.equal(
      await demo
        .locator("dialog .Button")
        .evaluate((b) => getComputedStyle(b).backgroundColor),
      "rgb(9, 133, 99)",
    );
    assert.equal(
      await demo
        .locator("dialog .Button")
        .evaluate((b) => getComputedStyle(b).paddingTop),
      "14px",
    );
    assert.equal(
      (await (await fetch(url + "/api?project=Orbit")).json()).version,
      "1.0.0",
    );
    await studio.getByTitle("Історія версій").click();
    await click(studio, "Відкотити");
    await check(8);
    await click(studio, "Опублікувати");
    await studio.getByText("Лише випустити версію").click();
    await click(studio, "Підтвердити публікацію");
    await studio.getByTitle("Історія версій").click();
    await studio.getByText(/v1.0.2/).waitFor();
    await check(8);
    await click(studio, "Активувати");
    await check(16);
    async function rename(label) {
      await studio.getByTitle("Перейменувати").click();
      await studio.getByLabel("Назва компонента").fill(label);
      await click(studio, "Зберегти назву");
    }
    await rename("Основна кнопка");
    await studio.getByTitle("Дублювати").click();
    await studio.getByTitle("Основна кнопка · копія").waitFor();
    await click(studio, "Порівняння");
    await studio.getByText("Ще не опубліковано").waitFor();
    await click(studio, "Огляд");
    await rename("Кнопка оплати");
    await click(studio, "Налаштувати · Контур");
    await studio.getByLabel("Значення · Радіус").fill("23");
    await click(studio, "Налаштувати · Відступи");
    await studio.getByLabel("Окремі сторони").check();
    await studio.getByLabel("Значення · Зліва").fill("31");
    await click(studio, "Налаштувати · Текст");
    await studio.getByLabel("Значення · Насиченість").fill("700");
    await studio.getByText("Збережено", { exact: true }).waitFor();
    await studio.reload();
    await click(studio, "Кнопка оплати");
    assert.deepEqual(
      await studio.locator(".preview .Button").evaluate((el) => {
        const c = getComputedStyle(el);
        return [c.borderRadius, c.paddingLeft, c.fontWeight];
      }),
      ["23px", "31px", "700"],
    );
    await click(studio, "Опублікувати");
    await studio.getByText("Одразу на прод").click();
    await click(studio, "Підтвердити публікацію");
    await demo.getByText(/1.0.3/).waitFor();
    await check(16);
    const { lib } = await (await fetch(url + "/api?project=Atlas")).json();
    assert.equal(lib.Button.label, "Основна кнопка");
    assert.equal(
      Object.values(lib).find((x) => x.label === "Кнопка оплати").radius,
      23,
    );
    await click(studio, "Form");
    await studio.getByTitle("Дублювати").click();
    await studio.getByTitle("Form · копія").waitFor();
    await studio.getByTitle("Скасувати").click();
    await studio.getByTitle("Повторити").click();
    await studio.getByTitle("Form · копія").waitFor();
    await click(studio, "Основна кнопка");
    const family = studio.getByLabel("Гарнітура", { exact: true });
    await click(studio, "Налаштувати · Текст");
    await family.selectOption("Georgia");
    assert.equal(
      await studio
        .locator(".preview .Button")
        .evaluate((b) => getComputedStyle(b).fontFamily),
      "Georgia",
    );
    assert.equal(
      await studio.locator(".propertyPop input[type=file]").count(),
      0,
    );
    await click(studio, "Шрифти");
    const file = studio.getByLabel("Файл шрифту");
    await file.setInputFiles({
      name: "broken.ttf",
      mimeType: "font/ttf",
      buffer: Buffer.from("broken"),
    });
    await studio.getByText("Браузер не зміг прочитати цей шрифт").waitFor();
    const sample =
      process.env.TEST_FONT || "/System/Library/Fonts/Supplemental/Arial.ttf";
    for (let i = 0; i < 2; i++) {
      const uploaded = studio.waitForResponse((r) =>
        r.url().includes("/fonts?name="),
      );
      await file.setInputFiles(sample);
      assert.ok((await uploaded).ok());
      await studio.locator(".fontLibrary article").first().waitFor();
      await studio.getByRole("button", { name: "Завантажити шрифт" }).waitFor();
    }
    assert.equal(await studio.locator(".fontLibrary article").count(), 1);
    await studio.getByLabel("Приклад тексту").fill("Привіт, Україно!");
    await studio.getByText("Привіт, Україно!").waitFor();
    await click(studio, "Закрити шрифти");
    await click(studio, "Налаштувати · Текст");
    assert.equal(await family.inputValue(), "Georgia");
    await family.selectOption("prism-1");
    await studio.getByText("Збережено", { exact: true }).waitFor();
    await studio.reload();
    await click(studio, "Налаштувати · Текст");
    assert.equal(await family.inputValue(), "prism-1");
    assert.equal(await family.locator("option[value^=prism-]").count(), 1);
    await click(studio, "Опублікувати");
    await studio.getByText("Одразу на прод").click();
    await click(studio, "Підтвердити публікацію");
    await demo.waitForFunction(
      () =>
        getComputedStyle(document.querySelector("dialog .Button"))
          .fontFamily === "prism-1" &&
        Array.from(document.fonts).some(
          (f) => f.family === "prism-1" && f.status === "loaded",
        ),
    );
    await click(studio, "Input");
    await click(studio, "Налаштувати · Текст");
    await family.selectOption("prism-1");
    assert.equal(
      await studio
        .locator(".preview .Input")
        .evaluate((b) => getComputedStyle(b).fontFamily),
      "prism-1",
    );

    async function make(label) {
      await click(studio, "Створити складений");
      await studio.getByLabel("Назва компонента").fill(label);
      await click(studio, "Створити");
    }
    const palette = studio.locator(".palette");
    await make("Підписка");
    await click(palette, "Основна кнопка");
    await studio.getByLabel("Текст елемента").fill("Підписатися");
    await studio.getByLabel("Варіант кнопки").selectOption("Outline");
    await click(palette, "Input");
    await studio.getByLabel("Підказка").fill("Ваша пошта");
    await studio.locator(".layer.chosen").getByTitle("Вище").click();
    await studio.getByLabel("Значення · Проміжок між елементами").fill("21");
    await studio.getByText("Збережено", { exact: true }).waitFor();
    await studio.reload();
    await click(studio, "Підписка");
    await studio
      .locator('.live .part:first-child input[placeholder="Ваша пошта"]')
      .waitFor();
    await studio
      .locator(".live .Button.Outline")
      .getByText("Підписатися")
      .or(studio.locator(".live .Button.Outline"))
      .first()
      .waitFor();
    assert.equal(
      await studio
        .locator(".live .assembly")
        .evaluate((e) => getComputedStyle(e).gap),
      "21px",
    );
    await make("Контейнер");
    await click(palette, "Підписка");
    await click(studio.locator(".left"), "Підписка");
    assert.equal(await palette.getByText("Контейнер").count(), 0);
    await studio.getByTitle("Видалити компонент").click();
    await studio
      .locator("dialog")
      .getByText(/Використовують/)
      .waitFor();
    await click(studio.locator("dialog"), "Скасувати");
    await click(studio.locator(".left"), "Контейнер");
    await studio.getByTitle("Видалити компонент").click();
    await click(studio, "Видалити назавжди");
    await studio.locator("dialog:modal").waitFor({ state: "hidden" });
    await click(studio, "Опублікувати");
    await studio.getByText("Одразу на прод").click();
    await click(studio, "Підтвердити публікацію");
    await demo
      .locator("article .Button")
      .getByText("Підписатися")
      .or(demo.locator("article .Button.Outline"))
      .first()
      .waitFor();
    await click(studio.locator(".left"), "Підписка");
    await studio.getByTitle("Видалити компонент").click();
    await click(studio, "Видалити назавжди");
    await studio.locator("dialog:modal").waitFor({ state: "hidden" });

    assert.equal(
      await studio.locator(".left").getByText("Підписка").count(),
      0,
    );
    await click(studio.locator(".left"), "Table");
    await studio.getByTitle("Видалити компонент").click();
    await click(studio, "Видалити назавжди");
    await studio.locator("dialog:modal").waitFor({ state: "hidden" });
    await studio.getByText("Збережено", { exact: true }).waitFor();
    assert.equal(
      (await (await fetch(url + "/api")).json()).draft.Table,
      undefined,
    );
  },
);
import { parse, fixture } from "../packages/sdk/figma.ts";
test("Figma mapping", () =>
  assert.deepEqual(parse(fixture)[0].style, {
    color: "#0A806B",
    px: 22,
    py: 12,
    radius: 16,
  }));
import {
  initial,
  emptyLayout,
  makePart,
  valid,
} from "../packages/sdk/model.ts";
test("Reject circular layouts and missing dependencies", () => {
  const lib = structuredClone(initial);
  lib.Card.layout = { ...emptyLayout(), parts: [makePart("Modal")] };
  assert.ok(valid(lib));
  lib.Form.layout = { ...emptyLayout(), parts: [makePart("Card")] };
  assert.equal(valid(lib), false);
  delete lib.Form;
  assert.equal(valid(lib), false);
  delete lib.Modal;
  assert.equal(valid(lib), false);
  delete lib.Card;
  assert.ok(valid(lib));
});
test("Figma preserves asymmetric auto layout", () => {
  const [{ style }] = parse({
    document: {
      type: "COMPONENT",
      name: "Select",
      paddingLeft: 16,
      paddingRight: 9,
      paddingTop: 8,
      paddingBottom: 6,
      itemSpacing: 13,
    },
  });
  assert.deepEqual(style, {
    px: 16,
    py: 8,
    left: 16,
    right: 9,
    top: 8,
    bottom: 6,
    gap: 13,
  });
});
