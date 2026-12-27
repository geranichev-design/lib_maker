import { authStatus, bearer } from "./figma-auth.mjs";
export async function figma(req, url, send, request = fetch) {
  const configured = process.env.FIGMA_TOKEN?.trim();
  let access,
    variables = false;
  let link = url.searchParams.get("url"),
    token = configured;
  if (req.method === "GET" && link === null)
    return send(200, { configured: Boolean(configured), ...authStatus(req) });
  if (req.method === "POST") {
    if (
      req.headers["content-type"] !== "application/json" ||
      req.headers.origin !== "http://" + req.headers.host
    )
      return send(403, "Запит дозволено лише з локального редактора Prism.");
    try {
      let body = "";
      req.setEncoding("utf8");
      for await (const chunk of req) {
        body += chunk;
        if (body.length > 16384)
          return send(413, "Посилання або токен завеликі.");
      }
      const data = JSON.parse(body);
      link = data.url;
      token = data.token?.trim();
      variables = data.variables === true;
      if (!token)
        try {
          access = await bearer(req);
        } catch {
          return send(401, "Повторіть вхід у Figma.");
        }
      token = token || access || configured;
    } catch {
      return send(400, "Перевірте формат запиту.");
    }
  } else if (req.method !== "GET") return send(405, "Метод не підтримується.");
  let endpoint, fileKey;
  try {
    const source = new URL(link);
    const key = source.pathname.match(
      /^\/(?:design|file|proto)\/([A-Za-z0-9]+)(?:\/|$)/,
    )?.[1];
    if (
      !key ||
      !["https://figma.com", "https://www.figma.com"].includes(source.origin) ||
      source.username ||
      source.password
    )
      throw Error();
    fileKey = key;
    endpoint = new URL("https://api.figma.com/v1/files/" + key);
    const node = source.searchParams.get("node-id");
    if (node) {
      if (!/^\d+[-:]\d+$/.test(node))
        return send(
          400,
          "Некоректний node-id. Скопіюйте посилання на компонент або відкрийте весь файл.",
        );
      endpoint.searchParams.set("ids", node.replace("-", ":"));
    }
  } catch {
    return send(
      400,
      "Вставте повне посилання на файл Figma, наприклад https://www.figma.com/design/…",
    );
  }
  if (!token)
    return send(
      401,
      "Введіть персональний токен Figma з правом file_content:read.",
    );
  if (!/^[!-~]{1,1024}$/.test(token))
    return send(400, "Перевірте токен Figma. Вставте лише його значення.");
  try {
    const headers = access
      ? { Authorization: "Bearer " + access }
      : { "X-Figma-Token": token };
    const response = await request(endpoint, {
      headers,
      redirect: "error",
      signal: AbortSignal.timeout(30000),
    });
    if (!response.ok) {
      const errors = {
        400: "Figma не розпізнала файл або виділення. Скопіюйте посилання ще раз.",
        401: "Токен недійсний або прострочений. Створіть новий токен Figma.",
        403: "Figma відмовила в доступі. Перевірте термін дії токена, право file_content:read і доступ вашого акаунта до файлу.",
        404: "Файл не знайдено або він недоступний цьому акаунту. Перевірте посилання та доступ у Figma.",
        429: "Вичерпано ліміт запитів Figma. Спробуйте пізніше або імпортуйте JSON.",
      };
      return send(
        errors[response.status] ? response.status : 502,
        errors[response.status] ?? "Помилка сервісу Figma. Спробуйте пізніше.",
      );
    }
    const { document, styles, version, lastModified } = await response.json();
    if (!document) return send(502, "У відповіді Figma немає документа.");
    const result = {
      document,
      styles,
      version,
      lastModified,
      fileKey,
      nodeId: endpoint.searchParams.get("ids"),
    };
    if (variables) {
      try {
        const vars = await request(
          "https://api.figma.com/v1/files/" + fileKey + "/variables/local",
          { headers, redirect: "error", signal: AbortSignal.timeout(20000) },
        );
        if (!vars.ok) throw Error();
        result.meta = (await vars.json()).meta;
      } catch {
        result.warning =
          "Змінні недоступні. Перевірте право file_variables:read та доступ Enterprise або скористайтеся плагіном.";
      }
    }
    return send(200, result);
  } catch (e) {
    if (e.name === "TimeoutError")
      return send(
        504,
        "Figma довго відповідає. Спробуйте посилання на окремий компонент.",
      );
    return send(
      502,
      "Не вдалося отримати файл із Figma. Перевірте з’єднання або виберіть менший фрагмент.",
    );
  }
}
