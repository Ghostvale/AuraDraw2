// 本地开发代理 —— 与线上 Cloudflare Pages Function 行为一致。
//
// 用法：
//   RANDOM_ORG_API_KEY=你的key node dev/proxy.mjs
// 然后另开终端：trunk serve（Trunk 会把 /api/* 转发到本服务，见 Trunk.toml）。
//
// 健康检查：curl http://127.0.0.1:8787/healthz
// 上游请求带 9s 超时与最多 2 次短退避重试；失败会回 502/504 错误 JSON。
import http from "node:http";

const API_KEY = process.env.RANDOM_ORG_API_KEY;
const UPSTREAM = "https://api.random.org/json-rpc/4/invoke";
const ALLOWED_METHODS = new Set([
  "generateSignedIntegers",
  "generateSignedIntegerSequences",
]);
const UPSTREAM_TIMEOUT_MS = 9_000;
const RETRY_DELAYS_MS = [350, 850];

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function isJsonRpcPayload(text) {
  try {
    const parsed = JSON.parse(text);
    return Boolean(
      parsed &&
        typeof parsed === "object" &&
        ("result" in parsed || "error" in parsed),
    );
  } catch {
    return false;
  }
}

const server = http.createServer(async (req, res) => {
  if (req.method === "GET" && req.url === "/healthz") {
    res.writeHead(200, { "content-type": "application/json" });
    res.end(JSON.stringify({ ok: true, apiKey: API_KEY ? "set" : "missing" }));
    return;
  }
  if (req.method !== "POST") {
    res.writeHead(405, { "content-type": "application/json" });
    res.end(JSON.stringify({ error: "method not allowed" }));
    return;
  }

  let raw = "";
  for await (const chunk of req) raw += chunk;

  let body;
  try {
    body = JSON.parse(raw);
  } catch {
    res.writeHead(400, { "content-type": "application/json" });
    res.end(JSON.stringify({ error: "invalid json" }));
    return;
  }
  if (
    !body ||
    typeof body !== "object" ||
    typeof body.params !== "object" ||
    body.params === null
  ) {
    res.writeHead(400, { "content-type": "application/json" });
    res.end(JSON.stringify({ error: "missing params" }));
    return;
  }
  if (!ALLOWED_METHODS.has(body.method)) {
    res.writeHead(400, { "content-type": "application/json" });
    res.end(JSON.stringify({ error: "unsupported method" }));
    return;
  }
  if (!API_KEY) {
    res.writeHead(500, { "content-type": "application/json" });
    res.end(JSON.stringify({ error: "server not configured" }));
    return;
  }

  body.params.apiKey = API_KEY;
  const payload = JSON.stringify(body);

  for (let attempt = 0; attempt <= RETRY_DELAYS_MS.length; attempt++) {
    try {
      const upstream = await fetch(UPSTREAM, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          accept: "application/json",
          "user-agent": "AuraDraw/1.0",
        },
        body: payload,
        signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
      });

      const text = await upstream.text();
      if (
        (upstream.status === 429 || upstream.status >= 500) &&
        attempt < RETRY_DELAYS_MS.length
      ) {
        await sleep(RETRY_DELAYS_MS[attempt]);
        continue;
      }
      if (upstream.status >= 500) {
        res.writeHead(502, { "content-type": "application/json" });
        res.end(JSON.stringify({ error: `RANDOM.ORG 上游返回 HTTP ${upstream.status}` }));
        return;
      }
      if (!upstream.ok && !isJsonRpcPayload(text)) {
        const msg =
          upstream.status === 403
            ? "上游 RANDOM.ORG 拒绝了当前节点请求 (HTTP 403)"
            : `RANDOM.ORG 上游返回异常响应 (HTTP ${upstream.status})`;
        res.writeHead(502, { "content-type": "application/json" });
        res.end(JSON.stringify({ error: msg }));
        return;
      }
      res.writeHead(upstream.status, {
        "content-type": "application/json",
        "cache-control": "no-store",
      });
      res.end(text);
      return;
    } catch (err) {
      console.error(`[proxy] upstream error (attempt ${attempt + 1}):`, err?.message ?? err);
      if (attempt < RETRY_DELAYS_MS.length) {
        await sleep(RETRY_DELAYS_MS[attempt]);
        continue;
      }
      const isTimeout = err?.name === "TimeoutError" || err?.name === "AbortError";
      res.writeHead(isTimeout ? 504 : 502, { "content-type": "application/json" });
      res.end(
        JSON.stringify({
          error: isTimeout
            ? "上游 RANDOM.ORG 响应超时"
            : `上游 RANDOM.ORG 连接失败 (${err?.message ?? String(err)})`,
        }),
      );
      return;
    }
  }
});

server.listen(8787, () => {
  console.log("dev proxy listening on http://127.0.0.1:8787");
  console.log("apiKey:", API_KEY ? "set" : "MISSING (RANDOM_ORG_API_KEY env)");
});
