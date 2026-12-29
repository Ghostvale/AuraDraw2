# functions/ 目录规则（同源代理）

修改本目录下任何 Cloudflare Pages Function 时必须遵守以下约束（详见根目录 `.memory/decisions.md` 的 ADR-001）：

1. **双端协议同步**：改动 `functions/api/random.js` 的请求校验、白名单、重试策略或错误 JSON 结构时，**必须同步核对并更新** `dev/proxy.mjs` 与 `src/utils/randomSigned.ts`。
2. **安全与同源防盗刷**：
   - 严禁记录、回显或透传 `env.RANDOM_ORG_API_KEY`。
   - 保持仅允许 `POST` 与 RPC 方法白名单（`generateSignedIntegers` / `generateSignedIntegerSequences`）。
   - 保留 `Sec-Fetch-Site: cross-site` 拦截与同源 `host` 校验（兼容 `X-Forwarded-Host`）。
3. **上游稳定性与诊断**：
   - 请求 RANDOM.ORG 保持干净请求头 `User-Agent: AuraDraw/1.0` + `Accept: application/json`，避免触发上游 Cloudflare Error 1010。
   - 保持超时保护与 429/5xx 有限退避重试；上游返回非 JSON-RPC 的 4xx/403 HTML 统一包装为 `502` JSON 错误，且响应带 `Cache-Control: no-store`。
