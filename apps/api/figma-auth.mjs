import { randomBytes, createHash } from "node:crypto";
const sessions = new Map();
setInterval(() => {
  for (const [id, s] of sessions) if (s.until < Date.now()) sessions.delete(id);
}, 60000).unref();
const nonce = () => randomBytes(32).toString("base64url");
const cookie = (req) =>
  req.headers.cookie?.match(/(?:^|; *)prismFigma=([\w-]+)/)?.[1];
const owner = (req) =>
  req.headers.cookie?.match(/(?:^|; *)prismSession=([a-f0-9]+)/)?.[1] ??
  "local";
const ttl = 12 * 3600000;
function lookup(req) {
  const session = sessions.get(cookie(req));
  return session?.until > Date.now() ? session : undefined;
}
function active(req) {
  const s = lookup(req);
  return s?.owner === owner(req) ? s : undefined;
}
const enabled = () =>
  Boolean(process.env.FIGMA_CLIENT_ID && process.env.FIGMA_CLIENT_SECRET);
const callback = (req) => "http://" + req.headers.host + "/figma/callback";
export function authStatus(req) {
  return {
    oauth: enabled(),
    connected: !!active(req)?.access_token,
    callback: callback(req),
  };
}
async function exchange(session, fields) {
  const credentials = Buffer.from(
    process.env.FIGMA_CLIENT_ID + ":" + process.env.FIGMA_CLIENT_SECRET,
  ).toString("base64");
  const response = await fetch(
    "https://api.figma.com/v1/oauth/" + (fields.code ? "token" : "refresh"),
    {
      method: "POST",
      headers: {
        Authorization: "Basic " + credentials,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams(fields),
      redirect: "error",
      signal: AbortSignal.timeout(15000),
    },
  );
  if (!response.ok) throw Error();
  const data = await response.json();
  if (!data.access_token) throw Error();
  session.access_token = data.access_token;
  session.refresh_token = data.refresh_token ?? session.refresh_token;
  session.expires = Date.now() + 1000 * Number(data.expires_in || 3600);
  session.until = Date.now() + ttl;
}
export async function bearer(req) {
  const session = active(req);
  if (!session?.access_token) return;
  if (session.expires < Date.now() + 30000) {
    try {
      if (!session.refresh_token) throw Error();
      await exchange(session, { refresh_token: session.refresh_token });
    } catch {
      sessions.delete(cookie(req));
      throw Error("Повторіть вхід у Figma.");
    }
  }
  return session.access_token;
}
export async function oauth(req, res, url, send) {
  if (url.pathname === "/figma/callback") {
    const s = lookup(req);
    let success = false;
    if (
      req.method === "GET" &&
      s?.state &&
      s.state === url.searchParams.get("state") &&
      s.redirect === callback(req)
    ) {
      delete s.state;
      const code = url.searchParams.get("code");
      try {
        if (!code) throw Error();
        await exchange(s, {
          code,
          code_verifier: s.verifier,
          redirect_uri: s.redirect,
          grant_type: "authorization_code",
        });
        delete s.verifier;
        success = true;
      } catch {
        sessions.delete(cookie(req));
      }
    }
    res.writeHead(success ? 200 : 400, {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      "Referrer-Policy": "no-referrer",
      "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'",
    });
    res.end(
      "<title>Prism</title><h2>" +
        (success ? "Figma підключено" : "Вхід не завершено") +
        "</h2>Закрийте цю вкладку й поверніться у Prism.",
    );
    return;
  }
  if (
    req.method !== "POST" ||
    req.headers.origin !== "http://" + req.headers.host ||
    req.headers["content-type"] !== "application/json"
  )
    return send(403, "Відкрийте Prism.");
  if (url.pathname === "/figma/disconnect") {
    sessions.delete(cookie(req));
    res.setHeader(
      "Set-Cookie",
      "prismFigma=; Path=/figma; HttpOnly; SameSite=Lax; Max-Age=0",
    );
    return send(200, { connected: false });
  }
  if (!enabled())
    return send(503, "Налаштуйте FIGMA_CLIENT_ID та FIGMA_CLIENT_SECRET.");
  for (const [id, s] of sessions) if (s.until < Date.now()) sessions.delete(id);
  sessions.delete(cookie(req));
  const id = nonce(),
    state = nonce(),
    verifier = nonce(),
    redirect = callback(req);
  sessions.set(id, {
    state,
    verifier,
    redirect,
    owner: owner(req),
    until: Date.now() + 600000,
  });
  res.setHeader(
    "Set-Cookie",
    "prismFigma=" + id + "; Path=/figma; HttpOnly; SameSite=Lax; Max-Age=43200",
  );
  const params = new URLSearchParams({
    client_id: process.env.FIGMA_CLIENT_ID,
    redirect_uri: redirect,
    state,
    response_type: "code",
    scope:
      "file_content:read" +
      (url.searchParams.has("variables") ? " file_variables:read" : ""),
    code_challenge_method: "S256",
    code_challenge: createHash("sha256").update(verifier).digest("base64url"),
  });
  return send(200, { url: "https://www.figma.com/oauth?" + params });
}
