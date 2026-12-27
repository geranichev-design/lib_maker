import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { chromium } from "playwright";
import { readFile } from "node:fs/promises";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { UI } from "../dist/sdk/index.js";
const url = "http://127.0.0.1:4387";
test("Anatomy measures the selected component and exports a renderable draft", async (t) => {
  const srv = spawn(
    process.execPath,
    ["--experimental-strip-types", "apps/api/server.mjs"],
    {
      env: { ...process.env, PORT: "4387", DB: ":memory:" },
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
    viewport: { width: 1440, height: 800 },
  });
  page.setDefaultTimeout(4000);
  await page.goto(url);
  const button = (name, scope = page) =>
    scope.getByRole("button", { name, exact: true });
  const click = async (name, scope) => button(name, scope).click();

  await click("Anatomy");
  assert.equal(
    await page.locator("aside.right,.propertyPop,.aInspector,.handoff").count(),
    0,
  );
  await page.setViewportSize({ width: 390, height: 790 });
  await click("Редагувати · Текст");
  const panel = page.locator(".propertyPop");
  await panel.getByLabel("Гарнітура").waitFor();
  assert.ok(
    await panel.evaluate(
      (el) =>
        el.getBoundingClientRect().top >
        document.querySelector(".hit").getBoundingClientRect().bottom,
    ),
  );
  await page.locator(".aTitle h1").click();
  assert.equal(await panel.count(), 0);
  await page.setViewportSize({ width: 1440, height: 800 });
  const a = page.locator(".anatomy");
  await a.locator(".aWidth").waitFor();
  const px = () => a.locator(".aWidth").textContent();
  const before = await px();
  await click("Збільшити");
  assert.ok(Math.abs(parseFloat(await px()) - parseFloat(before)) < 1);
  await click("110%");
  await click("Редагувати · Контур");
  const popup = page.locator(".propertyPop");
  assert.equal(await popup.count(), 1);
  assert.equal(await popup.getByLabel("Гарнітура").count(), 0);
  const radius = popup.getByLabel("Значення · Радіус");
  await radius.fill("19");
  await radius.press("Enter");
  assert.equal(
    await a.locator(".aSample .Button").evaluate((el) => el.style.borderRadius),
    "19px",
  );
  await page.keyboard.press("Escape");
  assert.equal(await popup.count(), 0);
  await page.getByTitle("Згорнути компоненти").click();
  assert.equal(await page.locator(".left").isVisible(), false);
  await page.getByTitle("Показати компоненти").click();
  await click("На все полотно");
  assert.equal(await page.locator(".right").isVisible(), false);
  await page.keyboard.press("Escape");
  await click("Form", page.locator(".left"));
  await click("Шар 2 · Input", a);
  await click("Відступи", popup);
  const horizontal = popup.getByLabel("Значення · Горизонтальний");
  await horizontal.fill("22");
  await horizontal.press("Enter");
  assert.equal(
    await a
      .locator(".Input")
      .evaluate((el) => getComputedStyle(el).paddingLeft),
    "22px",
  );
  await page.keyboard.press("Escape");
  await click("Передати", a);
  const download = page.waitForEvent("download");
  await click("Специфікація JSON");
  const file = await download;
  assert.equal(file.suggestedFilename(), "prism.json");
  const spec = JSON.parse(await readFile(await file.path(), "utf8"));
  assert.equal(spec.layers[spec.selectedLayer].id, "Input");
  assert.equal(spec.layers[spec.selectedLayer].padding[3], 22);
  assert.equal(spec.library.Button.radius, 19);
  const html = renderToStaticMarkup(
    createElement(UI, { lib: spec.library, ...spec.props }),
  );
  assert.match(html, /data-prism="Input"/);
  assert.match(html, /22px/);
  assert.match(html, /19px/);
  await page.evaluate(() =>
    Object.defineProperty(navigator, "clipboard", {
      value: {
        writeText: async (value) => (window.copyResult = value),
        readText: () => window.copyResult,
      },
    }),
  );
  await click("React", a);
  await a.getByText("React скопійовано").waitFor();
  assert.equal(
    await page.evaluate(() => navigator.clipboard.readText()),
    spec.react,
  );
  await click("CSS шару", a);
  await a.getByText("CSS скопійовано").waitFor();
  assert.match(
    await page.evaluate(() => navigator.clipboard.readText()),
    /padding: .*22px/,
  );
  await page.setViewportSize({ width: 390, height: 790 });
  // Registration marks extend outside the paper. Check the scrollable canvas.
  assert.ok(
    await page
      .locator(".canvas")
      .evaluate((el) => el.scrollWidth <= el.clientWidth),
  );
  await page.setViewportSize({ width: 1360, height: 850 });
  const list = page.locator(".left .componentName");
  for (const name of await list.allTextContents()) {
    await click(name, page.locator(".left"));
    assert.equal(await a.locator("h1").textContent(), name);
    assert.ok((await a.locator(".hit").count()) > 0, name);
    assert.ok(parseFloat(await px()) > 0, name);
  }

  const inset = (field) =>
    field.evaluate((el) => {
      const icon = el.matches("select")
        ? el.nextElementSibling
        : el.querySelector("svg,img");
      return (
        el.getBoundingClientRect().right -
        icon.getBoundingClientRect().right -
        parseFloat(getComputedStyle(el).borderRightWidth)
      );
    });
  const right = popup.getByLabel("Значення · Справа");
  await click("Select", page.locator(".left"));
  await click("Огляд");
  await click("Налаштувати · Відступи");
  await popup.getByLabel("Окремі сторони").check();
  const field = page.locator(".gallery select.Select.Default");
  for (const n of [0, 32, 12]) {
    await right.fill(String(n));
    assert.equal(await inset(field), n);
  }
  await popup.getByLabel("Значення · Проміжок між елементами").fill("14");
  assert.equal(await inset(field), 12);
  assert.equal(
    await field.evaluate((el) => getComputedStyle(el).paddingRight),
    "42px",
  );
  await page.keyboard.press("Escape");
  const native = page.locator(".preview select.Select");
  await native.selectOption("Глядач");
  assert.equal(await native.inputValue(), "Глядач");
  await click("Anatomy");
  assert.equal(await inset(a.locator("select.Select")), 12);
  await click("Редагувати · Іконка", a);
  await popup.getByLabel("Значення · Розмір іконки").fill("24");
  assert.equal((await a.locator(".selectArrow").boundingBox()).width, 24);
  assert.equal(await inset(a.locator("select.Select")), 12);
  await page.keyboard.press("Escape");
  await click("Редагувати · Відступи", a);
  await popup.locator("summary").filter({ hasText: "Ширина й висота" }).click();
  await popup.getByLabel("Режим ширини").selectOption("fixed");
  await popup.getByLabel("Значення · Ширина", { exact: true }).fill("205");
  assert.equal((await a.locator("select.Select").boundingBox()).width, 205);
  await page.keyboard.press("Escape");
  await click("Редагувати · Відступи", a);
  assert.equal(await right.inputValue(), "12");
  await page.keyboard.press("Escape");

  await click("Dropdown", page.locator(".left"));
  const statePicker = a.getByLabel("Стан", { exact: true });
  await statePicker.selectOption("Hover");
  const gapInput = popup.getByLabel("Значення · Проміжок між елементами");
  const gap = () =>
    a.locator(".Dropdown").evaluate((el) => getComputedStyle(el).gap);
  const initialWidth = parseFloat(await px());
  await click("Проміжок між елементами", a);
  assert.equal(await gapInput.inputValue(), "7");
  await gapInput.fill("0");
  assert.equal(await gap(), "0px");
  await gapInput.fill("23");
  assert.equal(await gap(), "23px");
  assert.ok(Math.abs(parseFloat(await px()) - initialWidth - 16) < 0.15);
  await page.keyboard.press("Escape");
  await click("Редагувати · Відступи", a);
  await popup.getByLabel("Окремі сторони").check();
  await right.fill("26");
  assert.equal(await inset(a.locator(".Dropdown")), 26);
  await page.keyboard.press("Escape");
  await click("Редагувати · Правила", a);
  await popup.getByLabel("Область правила").selectOption("s:Hover");
  await popup.getByLabel("Властивість").selectOption("gap");
  await click("Додати правило", popup);
  await popup.getByLabel("Джерело значення").selectOption("$space.sm");
  assert.equal(await gap(), "8px");
  await page.keyboard.press("Escape");
  await click("Редагувати · Відступи", a);
  await click("Скинути правило", popup);
  assert.equal(await gap(), "23px");
  await page.keyboard.press("Escape");
  await page.locator(".saved").filter({ hasText: "Збережено" }).waitFor();
  await page.reload();
  await click("Anatomy");
  await click("Dropdown", page.locator(".left"));
  assert.equal(await gap(), "23px");
  assert.equal(await inset(a.locator(".Dropdown")), 26);
  await click("Select", page.locator(".left"));
  assert.equal(await inset(a.locator("select.Select")), 12);
  assert.equal((await a.locator(".selectArrow").boundingBox()).width, 24);
  assert.equal((await a.locator("select.Select").boundingBox()).width, 205);
  await click("Dropdown", page.locator(".left"));
  await click("Передати", a);
  const handoff = page.waitForEvent("download");
  await click("Специфікація JSON");
  const snapshot = JSON.parse(
    await readFile(await (await handoff).path(), "utf8"),
  );
  assert.equal(snapshot.layers[0].css.gap, "23px");
  assert.match(
    renderToStaticMarkup(
      createElement(UI, { lib: snapshot.library, ...snapshot.props }),
    ),
    /gap:23px/,
  );
  await click("Створити складений");
  await page.getByLabel("Назва компонента").fill("Тариф");
  await click("Створити");
  await click("Текст", page.locator(".palette"));
  await page.getByLabel("Текст елемента").fill("План");
  await click("Button", page.locator(".palette"));
  await click("Anatomy");
  await click("Редагувати · Відступи", a);
  await gapInput.fill("65");
  await page.keyboard.press("Escape");
  await click("Редагувати · Макет", a);
  await click("Налаштувати відступи ↗", popup);
  const layoutGap = gapInput;
  assert.equal(await layoutGap.inputValue(), "65");
  await layoutGap.fill("17");
  assert.equal(
    await a.locator(".assembly").evaluate((el) => getComputedStyle(el).gap),
    "17px",
  );
  await page.keyboard.press("Escape");
  await click("Шар 2 · Текст", a);
  await popup.getByLabel("Текст у Тариф").fill("Стандарт");
  await page.keyboard.press("Escape");
  await click("Шар 3 · Button", a);
  await popup.getByLabel("Текст у Тариф").fill("Обрати");
  assert.equal(await a.locator(".part .Button").textContent(), "Обрати");
  await click("Конструктор", page.locator(".toolstrip"));
  await page.locator(".live").getByText("Стандарт").waitFor();
  await page.locator(".live").getByText("Обрати").waitFor();
});
