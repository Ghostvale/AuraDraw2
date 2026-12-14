// Cloudflare Pages Function —— 同源端点 /api/random
//
// 前端把不带 apiKey 的 JSON-RPC 请求 POST 到这里，本函数做来源与方法校验、
// 注入环境变量 RANDOM_ORG_API_KEY 后转发给 RANDOM.ORG Signed API，
// 对瞬时网络故障 / 超时 / 5xx / 429 自动短退避重试，响应（含 signature）原样透传。
//
// 部署：本文件位于仓库 functions/api/random.js，
// Cloudflare Pages 构建输出 dist/，环境变量在平台侧配置。

const UPSTREAM = "https://api.random.org/json-rpc/4/invoke";
const ALLOWED_METHODS = new Set([
  "generateSignedIntegers",
  "generateSignedIntegerSequences",
]);
const UPSTREAM_TIMEOUT_MS = 9_000;
const RETRY_DELAYS_MS = [350, 850]; // 最多 3 次尝试（首次 + 2 次重试）

export async function onRequestPost(context) {
  const { request, env } = context;

  // 同源校验：阻止第三方站点盗刷 API Key 配额（兼容自定义域名 Flexible SSL 与反向代理 X-Forwarded-Host）
  const secFetchSite = request.headers.get("sec-fetch-site");
  if (secFetchSite === "cross-site") {
    return json({ error: "forbidden origin" }, 403);
  }
  const origin = request.headers.get("origin");
  if (origin && origin !== "null") {
    try {
      const originHost = new URL(origin).host;
      const forwardedHost = request.headers
        .get("x-forwarded-host")
        ?.split(",")[0]
        ?.trim();
      const reqHost = forwardedHost || new URL(request.url).host;
      if (originHost !== reqHost) {
        return json({ error: "forbidden origin" }, 403);
      }
    } catch {
      return json({ error: "invalid origin" }, 400);
    }
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: "invalid json" }, 400);
  }
  if (
    !body ||
    typeof body !== "object" ||
    typeof body.params !== "object" ||
    body.params === null
  ) {
    return json({ error: "missing params" }, 400);
  }
  if (!ALLOWED_METHODS.has(body.method)) {
    return json({ error: "unsupported method" }, 400);
  }
  if (!env.RANDOM_ORG_API_KEY) {
    return json({ error: "server not configured" }, 500);
  }

  body.params.apiKey = env.RANDOM_ORG_API_KEY;
  const payload = JSON.stringify(body);
  const startedAt = Date.now();
  let lastErr = null;
  let lastStatus = 502;
  let lastText = "";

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
      // 仅对 429 与 5xx 做退避重试；2xx 与其他 4xx 直接透传
      if (
        (upstream.status === 429 || upstream.status >= 500) &&
        attempt < RETRY_DELAYS_MS.length
      ) {
        lastStatus = upstream.status;
        lastText = text;
        console.warn("[api/random] retryable upstream status", {
          attempt: attempt + 1,
          status: upstream.status,
          elapsedMs: Date.now() - startedAt,
        });
        await sleep(RETRY_DELAYS_MS[attempt]);
        continue;
      }

      if (upstream.status >= 500) {
        console.error("[api/random] upstream 5xx", {
          attempts: attempt + 1,
          status: upstream.status,
          elapsedMs: Date.now() - startedAt,
        });
        return json(
          { error: `RANDOM.ORG 上游返回 HTTP ${upstream.status}` },
          502,
        );
      }

      if (!upstream.ok && !isJsonRpcPayload(text)) {
        console.error("[api/random] upstream non-json rejection", {
          status: upstream.status,
          cfRay: upstream.headers.get("cf-ray"),
          preview: text.slice(0, 120),
          elapsedMs: Date.now() - startedAt,
        });
        const msg =
          upstream.status === 403
            ? "上游 RANDOM.ORG 拒绝了当前边缘节点请求 (HTTP 403)"
            : `RANDOM.ORG 上游返回异常响应 (HTTP ${upstream.status})`;
        return json({ error: msg }, 502);
      }

      return new Response(text, {
        status: upstream.status,
        headers: {
          "content-type": "application/json",
          "cache-control": "no-store",
        },
      });
    } catch (err) {
      lastErr = err;
      const isTimeout = err?.name === "TimeoutError" || err?.name === "AbortError";
      console.warn("[api/random] upstream fetch error", {
        attempt: attempt + 1,
        isTimeout,
        message: err?.message ?? String(err),
        elapsedMs: Date.now() - startedAt,
      });
      if (attempt < RETRY_DELAYS_MS.length) {
        await sleep(RETRY_DELAYS_MS[attempt]);
        continue;
      }
      const status = isTimeout ? 504 : 502;
      const msg = isTimeout
        ? "上游 RANDOM.ORG 响应超时"
        : `上游 RANDOM.ORG 连接失败 (${err?.message ?? "fetch failed"})`;
      return json({ error: msg }, status);
    }
  }

  console.error("[api/random] upstream exhausted", {
    status: lastStatus,
    preview: lastText.slice(0, 120),
    message: lastErr?.message,
    elapsedMs: Date.now() - startedAt,
  });
  return json({ error: `上游服务异常 (HTTP ${lastStatus})` }, 502);
}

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

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function json(obj, status) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: {
      "content-type": "application/json",
      "cache-control": "no-store",
    },
  });
}
