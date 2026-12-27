import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { chromium } from "playwright";

const url = "http://127.0.0.1:4389";
test(
  "Hide, restore and permanently delete components",
  { timeout: 45000 },
  async (t) => {
    const srv = spawn(
      process.execPath,
      ["--experimental-strip-types", "apps/api/server.mjs"],
      {
        env: { ...process.env, PORT: "4389", DB: ":memory:" },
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

    const click = (page, text) =>
      page.getByRole("button", { name: text, exact: true }).first().click();

    const left = studio.locator(".left"),
      modal = studio.locator("dialog:modal");
    const saved = () =>
      studio
        .locator(".saved")
        .filter({ hasText: "Збережено" })
        .waitFor({ state: "attached" });
    const failed = [];
    studio.on("pageerror", (e) => failed.push(e.message));
    const remove = async () => {
      await click(studio, "Видалити компонент");
      await click(modal, "Видалити назавжди");
      await modal.waitFor({ state: "hidden" });
    };
    await click(left, "Input");
    await click(studio, "Дублювати");
    await left.getByText("Input · копія").waitFor();
    await click(studio, "Приховати компонент");
    await saved();
    await studio.reload();
    await left.getByText("Приховані · 1").waitFor();
    assert.equal(await left.getByText("Input · копія").count(), 0);
    await click(left, "Приховані · 1");
    await click(studio, "Показати компонент");
    await saved();
    await remove();
    await studio.reload();
    await left.getByText("Input", { exact: true }).waitFor();
    assert.equal(await left.getByText("Input · копія").count(), 0);
    await click(left, "Avatar");
    await remove();
    await studio.reload();
    await click(left, "Button");
    await click(studio, "Видалити компонент");
    const confirm = modal.getByRole("button", { name: /Видалити назавжди/ });
    assert.ok(await confirm.isDisabled());
    await modal.getByRole("checkbox").check();
    await confirm.click();
    await modal.waitFor({ state: "hidden" });
    await studio.reload();
    await click(left, "Input");
    const { draft, releases } = await (await fetch(url + "/api")).json();
    assert.ok(
      !draft.Button &&
        !draft.Card &&
        !draft.Modal &&
        !draft.Avatar &&
        draft.Input &&
        releases[0].lib.Button,
    );
    assert.deepEqual(failed, []);
  },
);
