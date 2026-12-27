import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { chromium } from "playwright";

import { fixture } from "../packages/sdk/figma.ts";
const mock =
  "data:text/javascript," +
  encodeURIComponent(`
globalThis.fetch=async (url,init)=>{
 if(String(url)==="https://api.figma.com/v1/oauth/token"){
 if(init.headers.Authorization!=="Basic "+Buffer.from("client:secret").toString("base64")||!init.body.get("code_verifier")||init.body.get("code")!=="test")throw Error();
 return Response.json({access_token:"oauth-token",refresh_token:"fake",expires_in:3600})}
 if(init.headers.Authorization==="Bearer oauth-token"&&String(url).endsWith("/variables/local"))return Response.json({meta:{variables:{}}});
 if(init.headers.Authorization==="Bearer oauth-token")return Response.json({...${JSON.stringify(fixture)},version:"1"});
 if(String(url)!=="https://api.figma.com/v1/files/xyz?ids=12%3A34"||init.redirect!=="error")throw Error("Unexpected destination");
 const token=init.headers["X-Figma-Token"];
 if(token==="test-read")return Response.json(${JSON.stringify(fixture)});
 return new Response(null,{status:Number(token)});
}`);
const url = "http://127.0.0.1:4391";
test(
  "Figma URL, access errors and draft import",
  { timeout: 45000 },
  async (t) => {
    const srv = spawn(
      process.execPath,
      ["--experimental-strip-types", "--import", mock, "apps/api/server.mjs"],
      {
        env: {
          ...process.env,
          FIGMA_CLIENT_ID: "client",
          FIGMA_CLIENT_SECRET: "secret",
          FIGMA_TOKEN: "",
          PORT: "4391",
          DB: ":memory:",
        },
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

    const api = studio.request,
      headers = { Origin: url, "Content-Type": "application/json" };
    const connect = await api.post(url + "/figma/connect?variables=1", {
      headers,
    });
    const params = new URL((await connect.json()).url).searchParams;
    assert.equal(params.get("scope"), "file_content:read file_variables:read");
    assert.equal(params.get("redirect_uri"), url + "/figma/callback");
    assert.ok(params.get("code_challenge"));
    const callback = (state) =>
      api.get(url + "/figma/callback?code=test&state=" + state);
    assert.equal((await callback("bad")).status(), 400);
    assert.equal((await callback(params.get("state"))).status(), 200);
    assert.equal((await callback(params.get("state"))).status(), 400);
    assert.equal(
      (await (await api.get(url + "/figma")).json()).connected,
      true,
    );
    const file = await (
      await api.post(url + "/figma", {
        headers,
        data: { url: "https://www.figma.com/design/xyz/kit", variables: true },
      })
    ).json();
    assert.deepEqual(file.meta, { variables: {} });
    assert.equal(file.version, "1");
    await api.post(url + "/figma/disconnect", { headers });
    assert.equal(
      (await (await api.get(url + "/figma")).json()).connected,
      false,
    );
    const click = (page, text) =>
      page.getByRole("button", { name: text, exact: true }).first().click();

    const modal = studio.locator("dialog:modal");
    const show = () => click(studio, "Імпорт із Figma");
    await show();
    const link = modal.getByLabel("Посилання Figma"),
      token = modal.getByLabel("Персональний токен Figma");
    await link.fill("https://example.com/design/xyz");
    await token.fill("test-read");
    await click(modal, "Отримати");
    await modal.getByText(/Вставте повне/).waitFor();
    await link.fill("https://www.figma.com/design/xyz/kit?node-id=12-34");
    for (const [status, message] of [
      ["403", /відмовила/],
      ["429", /Вичерпано/],
      ["404", /не знайдено/],
      ["401", /прострочений/],
    ]) {
      await token.fill(status);
      await click(modal, "Отримати");
      await modal.getByText(message).waitFor();
    }
    await token.fill("test-read");
    await click(modal, "Отримати");
    await modal.getByText(/Знайдено компонентів/).waitFor();
    await click(modal, "Застосувати до чернетки");
    await studio.locator(".saved").filter({ hasText: "Збережено" }).waitFor();
    const data = await (await fetch(url + "/api")).json();
    assert.equal(data.draft.Button.radius, 16);
    assert.ok(!JSON.stringify(data).includes("test-read"));
    await show();
    assert.equal(await token.inputValue(), "");
    await click(modal, "JSON і плагін");
    await click(modal, "Спробувати приклад");
    await modal.getByText(/Знайдено компонентів/).waitFor();

    await click(modal, "← Змінити джерело");
    const kit = {
      fileKey: "kit",
      version: "1",
      document: {
        children: [
          {
            type: "COMPONENT",
            id: "10:1",
            name: "Input",
            cornerRadius: 12,
            paddingLeft: 15,
          },
          {
            type: "COMPONENT_SET",
            id: "20:1",
            name: "CTA",
            children: [
              {
                type: "COMPONENT",
                id: "20:2",
                name: "Variant=Accent, State=Hover",
                cornerRadius: 14,
              },
            ],
          },
          {
            type: "TEXT",
            styles: { text: "T" },
            style: { fontFamily: "Arial", fontSize: 19, fontWeight: 600 },
          },
          { type: "COMPONENT", id: "11:1", name: "Select", cornerRadius: 31 },
        ],
      },
      styles: { T: { styleType: "TEXT", name: "Heading demo" } },
      meta: {
        variables: {
          a: {
            name: "kit/red",
            resolvedType: "COLOR",
            variableCollectionId: "c",
            valuesByMode: {
              light: { r: 1, g: 0, b: 0 },
              dark: { r: 0, g: 0, b: 1 },
            },
          },
          b: {
            name: "kit/link",
            resolvedType: "COLOR",
            valuesByMode: { light: { type: "VARIABLE_ALIAS", id: "a" } },
          },
        },
        variableCollections: {
          c: {
            defaultModeId: "light",
            modes: [{ modeId: "dark", name: "Dark" }],
          },
        },
      },
    };
    async function loadKit() {
      await modal.locator("input[type=file]").setInputFiles({
        name: "kit.json",
        mimeType: "application/json",
        buffer: Buffer.from(JSON.stringify(kit)),
      });
      await modal
        .getByText("Версія Figma · " + kit.version, { exact: false })
        .waitFor();
    }
    async function save() {
      await click(modal, "Застосувати до чернетки");
      if (await modal.locator("footer .dsError").count())
        throw Error(await modal.locator("footer .dsError").innerText());
      await studio.locator(".saved").filter({ hasText: "Збережено" }).waitFor();
      return (await (await fetch(url + "/api")).json()).draft;
    }
    await loadKit();
    await modal
      .locator("article")
      .filter({ hasText: /^Select/ })
      .getByRole("checkbox")
      .uncheck();
    const draft = await save(),
      d = draft.$design;
    assert.equal(draft.Select.radius, data.draft.Select.radius);
    assert.equal(draft.Input.radius, 12);
    assert.equal(d.tokens["kit.link"].value, "$kit.red");
    assert.equal(d.themes.Dark["kit.red"], "#0000FF");
    assert.ok(
      Object.values(d.textStyles).some(
        (t) => t.name === "Heading demo" && t.font === 19,
      ),
    );
    assert.ok(
      Object.values(d.rules).some((r) => r["x:Accent/Hover"]?.radius === 14),
    );
    assert.ok(!JSON.stringify(draft).includes("oauth-token"));
    await click(studio, "Налаштувати · Контур");
    await studio.getByLabel("Значення · Радіус", { exact: true }).fill("21");
    await studio.keyboard.press("Escape");
    await studio.locator(".saved").filter({ hasText: "Збережено" }).waitFor();
    await show();
    await click(modal, "JSON і плагін");
    kit.version = "2";
    kit.document.children[0].cornerRadius = 18;
    kit.document.children[0].paddingLeft = 24;
    kit.document.children.pop();
    await loadKit();
    assert.ok(
      await modal
        .getByRole("button", { name: "Застосувати до чернетки" })
        .isDisabled(),
    );
    await modal.getByLabel("Конфлікт · Input · radius").selectOption("local");
    const updated = await save();
    assert.equal(updated.Input.radius, 21);
    assert.equal(updated.Input.px, 24);
    assert.equal(updated.Select.radius, data.draft.Select.radius);
  },
);
