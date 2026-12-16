use anyhow::{Result, anyhow};
use serde::{Deserialize, Serialize};
use std::time::Duration;
#[cfg(not(target_arch = "wasm32"))]
use std::time::{SystemTime, UNIX_EPOCH};

/// 同源代理端点。
///
/// 前端不接触 API Key：请求发往本路径，由 Cloudflare Pages Function
/// （见 `functions/api/random.js`）注入 `apiKey` 后转发到
/// `https://api.random.org/json-rpc/4/invoke`，响应（含 `signature`）原样透传。
///
/// 本地开发时由 Trunk 把 `/api/*` 代理到本地后端（见 `Trunk.toml` 与 `dev/proxy.mjs`）。
const API_ENDPOINT: &str = "/api/random";

/// 请求地址。wasm 端 reqwest 的 `Url::parse` 不接受相对路径（会报 builder error），
/// 因此从 `location.origin` 拼出绝对 URL；原生端（仅单测）用相对路径即可。
fn api_endpoint() -> String {
    #[cfg(target_arch = "wasm32")]
    {
        let origin = web_sys::window()
            .and_then(|w| w.location().origin().ok())
            .unwrap_or_default();
        format!("{origin}{API_ENDPOINT}")
    }
    #[cfg(not(target_arch = "wasm32"))]
    {
        API_ENDPOINT.to_string()
    }
}

/// 单次请求超时：大于代理侧最多 3 次 × 9s 的常规重试窗口，避免上游重试中前端提前断开。
/// wasm 端由 reqwest 内部的 AbortController 实现超时（RequestBuilder::timeout）。
const REQUEST_TIMEOUT: Duration = Duration::from_secs(25);

/// 浏览器到边缘节点瞬时网络失败 / 5xx / 429 时的前端退避重试次数与间隔。
#[cfg(target_arch = "wasm32")]
const FRONTEND_RETRY_DELAY_MS: u32 = 600;

/// 生成随机的 JSON-RPC 请求 ID。
///
/// ⚠️ 不能直接用 `std::time::SystemTime::now()`：wasm32-unknown-unknown 上它会
/// panic（`time not implemented on this platform`），wasm 端改用 JS `Date.now()`。
fn gen_request_id() -> u64 {
    gen_millis() % 1000000
}

#[cfg(target_arch = "wasm32")]
fn gen_millis() -> u64 {
    js_sys::Date::now() as u64
}

#[cfg(not(target_arch = "wasm32"))]
fn gen_millis() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_millis() as u64
}

// ==========================================
// JSON-RPC 通用协议结构体定义
// ==========================================

#[derive(Debug, Serialize)]
struct JsonRpcRequest<P> {
    jsonrpc: &'static str,
    method: &'static str,
    params: P,
    id: u64,
}

#[derive(Debug, Deserialize)]
struct JsonRpcResponse<R> {
    result: Option<R>,
    error: Option<JsonRpcError>,
    #[serde(rename = "id")]
    _id: u64,
}

#[derive(Debug, Deserialize)]
struct JsonRpcError {
    code: i32,
    message: String,
    #[serde(default)]
    #[serde(rename = "data")]
    _data: Option<serde_json::Value>,
}

/// Signed API 的 `result` 对象。
///
/// 与 Basic API 不同，Signed API 的 `result` 额外包含 `signature`——
/// 对 `random` 对象使用 RANDOM.ORG 私钥签名的 base64 数字签名，
/// 可用于验证响应确实来源于 RANDOM.ORG（不可抵赖性）。
#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct SignedRandomResult<D> {
    random: SignedRandomData<D>,
    signature: String,
    cost: f64,
    bits_used: u64,
    bits_left: u64,
    requests_left: u64,
    advisory_delay: u64,
}

/// Signed API 的 `random` 对象（整体被签名，客户端应保存它及其 `signature`）。
#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct SignedRandomData<D> {
    /// 产生该随机值的 API 方法名，如 `generateSignedIntegers`。
    #[allow(dead_code)]
    method: String,
    /// API Key 的 base64 编码 SHA-512 哈希，可公开关联响应而不泄露 API Key。
    hashed_api_key: String,
    data: D,
    /// 服务端完成该请求的 UTC 时间戳 (ISO 8601 格式)。
    completion_time: String,
    /// 该响应关联的序列号，同一 `apiKey` 内唯一。
    serial_number: u64,
}

/// 从响应文本中提取代理层错误（形如 `{"error": "..."}`）。
/// RANDOM.ORG 的 JSON-RPC 错误响应虽然也用 `error` 字段，但它是对象，
/// 不会匹配到这里。
fn extract_proxy_error(text: &str) -> Option<String> {
    let value: serde_json::Value = serde_json::from_str(text).ok()?;
    value.get("error")?.as_str().map(|s| s.to_string())
}

/// 判断 HTTP 状态码是否属于可重试的瞬时故障（429 限流或 5xx 服务端异常）。
#[cfg_attr(not(target_arch = "wasm32"), allow(dead_code))]
fn is_retryable_status(status: reqwest::StatusCode) -> bool {
    status.as_u16() == 429 || status.is_server_error()
}

/// 判断网络错误文本是否属于可重试的瞬时连接故障（不含超时，超时直接提示用户）。
fn is_retryable_network_msg(msg: &str) -> bool {
    let lower = msg.to_ascii_lowercase();
    lower.contains("failed to fetch")
        || lower.contains("fetch failed")
        || lower.contains("load failed")
        || lower.contains("connection reset")
        || lower.contains("error trying to connect")
}

/// 把 reqwest 网络错误转成可读的中文提示（区分超时 / 连接失败 / 其他）。
/// wasm 端部分 `is_*` 方法不可用，统一用错误文本兜底匹配。
fn describe_network_error(e: &reqwest::Error) -> anyhow::Error {
    let msg = e.to_string();
    let lower = msg.to_ascii_lowercase();
    if e.is_timeout()
        || lower.contains("timeout")
        || lower.contains("timed out")
        || lower.contains("aborted")
    {
        anyhow!("网络请求超时（25 秒未响应）。请检查网络连接后重试。")
    } else if is_retryable_network_msg(&msg) || msg.contains("Connection refused") {
        anyhow!("网络请求失败：无法连接随机数服务，可能是网络波动。请稍后重试。")
    } else {
        anyhow!("网络请求失败：{msg}。请检查网络连接后重试。")
    }
}

/// 截取响应体用于错误提示：压缩换行、只留前 80 字符，
/// 避免超长 / 多行原文撑爆提示框（如网关返回整页 HTML）。
fn preview_text(text: &str) -> String {
    let flat: String = text
        .chars()
        .map(|c| if c == '\r' || c == '\n' { ' ' } else { c })
        .collect();
    let flat = flat.trim();
    let count = flat.chars().count();
    if count == 0 {
        return "响应体为空。".to_string();
    }
    let mut preview: String = flat.chars().take(80).collect();
    if count > 80 {
        preview.push('…');
    }
    format!("原始响应：{preview}")
}

/// 将非 2xx 网关 / WAF 响应转换为可读中文诊断（特别识别 Cloudflare 自定义域名 403 质询/拦截）。
fn describe_http_status_error(status: reqwest::StatusCode, text: &str) -> String {
    if status.as_u16() == 403 {
        let lower = text.to_ascii_lowercase();
        if lower.contains("just a moment")
            || lower.contains("cf-chl")
            || lower.contains("cloudflare")
            || lower.contains("1010")
            || lower.contains("attention required")
            || lower.contains("<!doctype html")
            || lower.contains("<html")
        {
            return "请求 /api/random 被 Cloudflare 安全策略拦截（HTTP 403）。\
                    若绑定了自定义域名，请在 Cloudflare 控制台（安全性 → 机器人 / WAF）\
                    关闭 Bot Fight Mode，或为路径 /api/random 添加 WAF 跳过规则。"
                .to_string();
        }
    }
    format!(
        "随机数服务返回异常状态 HTTP {}。{} 请稍后重试。",
        status,
        preview_text(text)
    )
}

/// 向代理端点发送 JSON-RPC 请求并解析 Signed 响应。
///
/// 带 25s 超时（reqwest `RequestBuilder::timeout`，wasm 端内部用 AbortController
/// 取消 fetch）；wasm 端遇到瞬时网络错误或 429/5xx 时自动重试 1 次。
async fn post_invoke<D>(
    method: &'static str,
    params: impl Serialize,
) -> Result<SignedRandomResult<D>>
where
    D: serde::de::DeserializeOwned,
{
    let request = JsonRpcRequest {
        jsonrpc: "2.0",
        method,
        params,
        id: gen_request_id(),
    };

    let client = reqwest::Client::new();
    let url = api_endpoint();

    #[cfg(target_arch = "wasm32")]
    let max_attempts: usize = 2;
    #[cfg(not(target_arch = "wasm32"))]
    let max_attempts: usize = 1;

    let mut last_status = reqwest::StatusCode::INTERNAL_SERVER_ERROR;
    let mut last_text = String::new();

    #[cfg_attr(
        not(target_arch = "wasm32"),
        allow(clippy::never_loop, unused_variables)
    )]
    for attempt in 0..max_attempts {
        let send_res = client
            .post(&url)
            .json(&request)
            .timeout(REQUEST_TIMEOUT)
            .send()
            .await;

        let res = match send_res {
            Ok(r) => r,
            Err(e) => {
                #[cfg(target_arch = "wasm32")]
                if attempt + 1 < max_attempts && is_retryable_network_msg(&e.to_string()) {
                    crate::util::sleep_ms(FRONTEND_RETRY_DELAY_MS).await;
                    continue;
                }
                return Err(describe_network_error(&e));
            }
        };

        let status = res.status();
        let text = res
            .text()
            .await
            .map_err(|e| anyhow!("读取随机数服务响应失败：{e}。请稍后重试。"))?;

        #[cfg(target_arch = "wasm32")]
        if attempt + 1 < max_attempts && is_retryable_status(status) {
            last_status = status;
            last_text = text;
            crate::util::sleep_ms(FRONTEND_RETRY_DELAY_MS).await;
            continue;
        }

        last_status = status;
        last_text = text;
        break;
    }

    let status = last_status;
    let text = last_text;

    // 代理层错误（形如 {"error": "..."}，如未配置 API Key、上游超时等）
    if let Some(msg) = extract_proxy_error(&text) {
        return Err(anyhow!("随机数服务暂不可用：{}。请稍后重试。", msg));
    }

    // 非 2xx：多为部署 / 网关层问题，响应体一般不是可解析的 JSON-RPC
    if !status.is_success() {
        return Err(anyhow!("{}", describe_http_status_error(status, &text)));
    }

    let rpc_res: JsonRpcResponse<SignedRandomResult<D>> =
        serde_json::from_str(&text).map_err(|_| {
            anyhow!(
                "随机数服务响应无法解析（不是预期的 JSON 格式，可能是服务故障或网络代理拦截）。\
                 {} 请稍后重试。",
                preview_text(&text)
            )
        })?;

    if let Some(error) = rpc_res.error {
        return Err(anyhow!(
            "RANDOM.ORG API 错误 [{}]：{}",
            error.code,
            error.message
        ));
    }

    rpc_res
        .result
        .ok_or_else(|| anyhow!("接口响应异常（HTTP {}），未包含结果或错误信息。", status))
}

// ==========================================
// 1. generateSignedIntegers 接口
// ==========================================

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct SignedIntegersParams {
    n: usize,
    min: i64,
    max: i64,
    #[serde(skip_serializing_if = "Option::is_none")]
    replacement: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    base: Option<u8>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pregenerated_randomization: Option<serde_json::Value>,
}

/// Signed API 随机整数接口的返回数据结构。
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SignedIntegersResponse {
    /// 生成的随机整数数组。10 进制下为整数；其他进制为带前导零的字符串。
    pub data: Vec<serde_json::Value>,
    /// 服务端完成该请求的 UTC 时间戳 (ISO 8601 格式)。
    pub completion_time: String,
    /// 响应序列号，同一 `apiKey` 内唯一。
    pub serial_number: u64,
    /// API Key 的 base64 编码 SHA-512 哈希。
    pub hashed_api_key: String,
    /// 对 `random` 对象的 base64 数字签名。
    pub signature: String,
    /// 该请求的费用（USD）。
    pub cost: f64,
    /// 满足此请求所消耗的真随机比特数。
    pub bits_used: u64,
    /// 客户端剩余的估算可用随机比特数。
    pub bits_left: u64,
    /// 客户端剩余的估算可用 API 请求次数。
    pub requests_left: u64,
    /// 建议客户端在发送下一个请求之前延迟的毫秒数。
    pub advisory_delay: u64,
}

/// 校验 `generateSignedIntegers` 的参数。
fn validate_integers(n: usize, min: i64, max: i64) -> Result<()> {
    if !(1..=10000).contains(&n) {
        return Err(anyhow!(
            "参数 `n` 越界，必须在 [1, 10000] 之间。当前值: {}",
            n
        ));
    }
    if !(-1_000_000_000..=1_000_000_000).contains(&min) {
        return Err(anyhow!(
            "参数 `min` 越界，必须在 [-1,000,000,000, 1,000,000,000] 之间。当前值: {}",
            min
        ));
    }
    if !(-1_000_000_000..=1_000_000_000).contains(&max) {
        return Err(anyhow!(
            "参数 `max` 越界，必须在 [-1,000,000,000, 1,000,000,000] 之间。当前值: {}",
            max
        ));
    }
    if min > max {
        return Err(anyhow!(
            "参数下界 `min` ({}) 不能大于参数上界 `max` ({})。",
            min,
            max
        ));
    }
    Ok(())
}

/// 生成指定范围内的随机整数。
///
/// * `n` - 数量，`[1, 10000]`。
/// * `min` / `max` - 闭区间上下界，`[-1e9, 1e9]`。
/// * `replacement` - `true` 放回抽样（允许重复）；`false` 不重复。
pub async fn generate_signed_integers(
    n: usize,
    min: i64,
    max: i64,
    replacement: bool,
) -> Result<SignedIntegersResponse> {
    validate_integers(n, min, max)?;

    let params = SignedIntegersParams {
        n,
        min,
        max,
        replacement: Some(replacement),
        base: Some(10),
        pregenerated_randomization: None,
    };

    let result = post_invoke("generateSignedIntegers", params).await?;
    Ok(SignedIntegersResponse {
        data: result.random.data,
        completion_time: result.random.completion_time,
        serial_number: result.random.serial_number,
        hashed_api_key: result.random.hashed_api_key,
        signature: result.signature,
        cost: result.cost,
        bits_used: result.bits_used,
        bits_left: result.bits_left,
        requests_left: result.requests_left,
        advisory_delay: result.advisory_delay,
    })
}

/// v1 便捷入口：一次调用生成一个随机整数（一张卡片）。
pub async fn generate_signed_integer(min: i64, max: i64) -> Result<SignedIntegersResponse> {
    generate_signed_integers(1, min, max, true).await
}

// ==========================================
// 2. generateSignedIntegerSequences 接口
// ==========================================

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct SignedIntegerSequencesParams {
    n: usize,
    length: serde_json::Value,
    min: serde_json::Value,
    max: serde_json::Value,
    #[serde(skip_serializing_if = "Option::is_none")]
    replacement: Option<serde_json::Value>,
    #[serde(skip_serializing_if = "Option::is_none")]
    base: Option<serde_json::Value>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pregenerated_randomization: Option<serde_json::Value>,
}

/// Signed API 随机整数序列接口的返回数据结构。
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SignedIntegerSequencesResponse {
    /// 生成的随机序列二维数组。
    pub data: Vec<Vec<serde_json::Value>>,
    /// 服务端完成该请求的 UTC 时间戳 (ISO 8601 格式)。
    pub completion_time: String,
    /// 响应序列号，同一 `apiKey` 内唯一。
    pub serial_number: u64,
    /// API Key 的 base64 编码 SHA-512 哈希。
    pub hashed_api_key: String,
    /// 对 `random` 对象的 base64 数字签名。
    pub signature: String,
    /// 该请求的费用（USD）。
    pub cost: f64,
    /// 满足此请求所消耗的真随机比特数。
    pub bits_used: u64,
    /// 客户端剩余的估算可用随机比特数。
    pub bits_left: u64,
    /// 客户端剩余的估算可用 API 请求次数。
    pub requests_left: u64,
    /// 建议客户端在发送下一个请求之前延迟的毫秒数。
    pub advisory_delay: u64,
}

/// 校验 `generateSignedIntegerSequences` 的参数。
fn validate_sequences(n: usize) -> Result<()> {
    if !(1..=1000).contains(&n) {
        return Err(anyhow!(
            "参数 `n` 越界，序列数量必须在 [1, 1000] 之间。当前值: {}",
            n
        ));
    }
    Ok(())
}

/// 生成随机整数序列。
///
/// `length` / `min` / `max` / `replacement` 支持单个标量（均匀序列）
/// 或与 `n` 等长的数组（多变序列，逐序列生效）。
pub async fn generate_signed_integer_sequences(
    n: usize,
    length: serde_json::Value,
    min: serde_json::Value,
    max: serde_json::Value,
    replacement: Option<serde_json::Value>,
) -> Result<SignedIntegerSequencesResponse> {
    validate_sequences(n)?;

    let params = SignedIntegerSequencesParams {
        n,
        length,
        min,
        max,
        replacement,
        base: None,
        pregenerated_randomization: None,
    };

    let result = post_invoke("generateSignedIntegerSequences", params).await?;
    Ok(SignedIntegerSequencesResponse {
        data: result.random.data,
        completion_time: result.random.completion_time,
        serial_number: result.random.serial_number,
        hashed_api_key: result.random.hashed_api_key,
        signature: result.signature,
        cost: result.cost,
        bits_used: result.bits_used,
        bits_left: result.bits_left,
        requests_left: result.requests_left,
        advisory_delay: result.advisory_delay,
    })
}

/// 体彩超级大乐透 · 单注。
///
/// 一次调用生成一注：`n=2` 两条序列——`length=[5,2]` 分别对应前区 5 个
/// （1–35，不重复）与后区 2 个（1–12，不重复），一张卡片对应一个 `signature`。
///
/// ⚠️ `length`/`min`/`max`/`replacement` 数组长度必须等于 `n`（每条序列一组参数）：
/// 实测 `n=1` 时传 `[5,2]` 会被拒绝（API Error 203: length 数组过长）。
pub async fn generate_signed_lotto() -> Result<SignedIntegerSequencesResponse> {
    generate_signed_integer_sequences(
        2,
        serde_json::json!([5, 2]),
        serde_json::json!([1, 1]),
        serde_json::json!([35, 12]),
        Some(serde_json::json!([false, false])),
    )
    .await
}

/// 体彩七星彩 · 单注。
///
/// 规则：前区 6 位（每位 0–9，可重复、按位排列，位置敏感）+ 后区 1 个（0–14）。
/// 与 `generate_signed_lotto` 同构：`n=2`、`length=[6,1]`；前区允许重复故 `replacement=true`。
pub async fn generate_signed_qixing() -> Result<SignedIntegerSequencesResponse> {
    generate_signed_integer_sequences(
        2,
        serde_json::json!([6, 1]),
        serde_json::json!([0, 0]),
        serde_json::json!([9, 14]),
        Some(serde_json::json!([true, true])),
    )
    .await
}

/// 把「序列」接口响应拆分为 (前区, 后区) 号码数组。
///
/// `n=2` 的响应 `data` 为两条序列：`data[0]` = 前区，`data[1]` = 后区。
/// `sort` 为 `true` 时（大乐透）前后区各升序排序；七星彩按位排列、顺序敏感，传 `false`。
fn seq_balls(resp: &SignedIntegerSequencesResponse, sort: bool) -> (Vec<i64>, Vec<i64>) {
    let to_i64 = |nums: &[serde_json::Value]| {
        let mut v: Vec<i64> = nums.iter().map(|v| v.as_i64().unwrap_or(0)).collect();
        if sort {
            v.sort_unstable();
        }
        v
    };
    let front = resp.data.first().cloned().unwrap_or_default();
    let back = resp.data.get(1).cloned().unwrap_or_default();
    (to_i64(&front), to_i64(&back))
}

/// 把大乐透响应拆分为 (前区, 后区) 号码数组，供卡片号码球渲染；前后区各升序排序。
pub fn lotto_balls(resp: &SignedIntegerSequencesResponse) -> (Vec<i64>, Vec<i64>) {
    seq_balls(resp, true)
}

/// 把七星彩响应拆分为 (前区, 后区) 号码数组；按位排列，顺序敏感，不排序。
pub fn qixing_balls(resp: &SignedIntegerSequencesResponse) -> (Vec<i64>, Vec<i64>) {
    seq_balls(resp, false)
}

/// 把 RANDOM.ORG 返回的 UTC 时间（如 `"2026-08-09 12:00:00Z"`）规范化为标准 ISO-8601 字符串。
#[cfg(any(target_arch = "wasm32", test))]
fn normalize_utc_iso(raw: &str) -> Option<String> {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return None;
    }
    Some(trimmed.replacen(' ', "T", 1))
}

/// 格式化 RANDOM.ORG `completionTime`：
/// - 浏览器端（wasm32）：将 UTC 时间（末尾带 `Z`）转换为用户本地时间 `YYYY-MM-DD HH:MM:SS`；
/// - 非 wasm32 或解析失败：去除末尾 `Z` 兜底展示。
pub fn format_completion_time(raw: &str) -> String {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return String::new();
    }

    #[cfg(target_arch = "wasm32")]
    if let Some(iso) = normalize_utc_iso(trimmed) {
        let date = js_sys::Date::new(&wasm_bindgen::JsValue::from_str(&iso));
        if !date.get_time().is_nan() {
            return format!(
                "{:04}-{:02}-{:02} {:02}:{:02}:{:02}",
                date.get_full_year(),
                date.get_month() + 1,
                date.get_date(),
                date.get_hours(),
                date.get_minutes(),
                date.get_seconds()
            );
        }
    }

    trimmed.trim_end_matches(['Z', 'z']).to_string()
}

/// 把前后区号码格式化为卡片内容：`前区 x x …   后区 x x …`（不补零）。
/// 返回 (主内容, 副信息)。
fn format_balls(
    front: &[i64],
    back: &[i64],
    resp: &SignedIntegerSequencesResponse,
) -> (String, String) {
    let fmt = |nums: &[i64]| {
        nums.iter()
            .map(|n| format!("{n}"))
            .collect::<Vec<_>>()
            .join(" ")
    };

    let headline = format!("前区 {}   后区 {}", fmt(front), fmt(back));
    let meta = format!(
        "完成 {} · 序列号 {}",
        format_completion_time(&resp.completion_time),
        resp.serial_number
    );
    (headline, meta)
}

/// 把大乐透响应格式化为卡片内容（前后区已排序）。返回 (主内容, 副信息)。
pub fn format_lotto(resp: &SignedIntegerSequencesResponse) -> (String, String) {
    let (front, back) = lotto_balls(resp);
    format_balls(&front, &back, resp)
}

/// 把七星彩响应格式化为卡片内容（按位排列，不排序）。返回 (主内容, 副信息)。
pub fn format_qixing(resp: &SignedIntegerSequencesResponse) -> (String, String) {
    let (front, back) = qixing_balls(resp);
    format_balls(&front, &back, resp)
}

// ==========================================
// 3. 趣味游戏纯逻辑辅助（骰子 / 硬币 / 转盘）
// ==========================================

/// 从 `generateSignedIntegers` 响应中提取整数数组。
pub fn extract_i64s(resp: &SignedIntegersResponse) -> Vec<i64> {
    resp.data.iter().filter_map(|v| v.as_i64()).collect()
}

/// 格式化骰子结果文本：单颗直接显示点数，多颗展示逐颗点数与总计。
pub fn format_dice_result(rolls: &[i64]) -> String {
    match rolls {
        [] => "?".to_string(),
        [only] => format!("{only} 点"),
        many => {
            let sum: i64 = many.iter().sum();
            let list = many
                .iter()
                .map(|n| n.to_string())
                .collect::<Vec<_>>()
                .join(" · ");
            format!("{list}（总计 {sum}）")
        }
    }
}

/// 格式化硬币结果文本：`1` 为正面，`0` 为反面。
pub fn format_coin_result(flips: &[i64]) -> String {
    match flips {
        [] => "?".to_string(),
        [only] => {
            if *only == 1 {
                "正面".to_string()
            } else {
                "反面".to_string()
            }
        }
        many => {
            let heads = many.iter().filter(|&&v| v == 1).count();
            let tails = many.len() - heads;
            let list = many
                .iter()
                .map(|&v| if v == 1 { "正" } else { "反" })
                .collect::<Vec<_>>()
                .join(" · ");
            format!("{list}（正 {heads} / 反 {tails}）")
        }
    }
}

/// 转盘单个选项（名称 + 权重 1..=10）。
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct WheelOption {
    pub label: String,
    pub weight: u32,
}

/// 转盘面板上的单个渲染扇区（按权重分配角度，并包含最小分区数展开后的起止角）。
#[derive(Clone, Debug, PartialEq)]
pub struct WheelSlice {
    pub option_index: usize,
    pub label: String,
    pub start_deg: f64,
    pub end_deg: f64,
}

/// 校验并清洗转盘加权选项（过滤空名称、限制 2–12 项、权重约束在 1..=10）。
pub fn validate_wheel_options(options: &[WheelOption]) -> Result<Vec<WheelOption>> {
    let items: Vec<WheelOption> = options
        .iter()
        .filter_map(|o| {
            let label = o.label.trim();
            if label.is_empty() {
                None
            } else {
                Some(WheelOption {
                    label: label.to_owned(),
                    weight: o.weight.clamp(1, 10),
                })
            }
        })
        .collect();
    if items.len() < 2 {
        return Err(anyhow!("转盘至少需要 2 个非空选项。"));
    }
    if items.len() > 12 {
        return Err(anyhow!(
            "转盘最多支持 12 个选项，当前有 {} 项。",
            items.len()
        ));
    }
    Ok(items)
}

/// 转盘最小分区展开倍率（保证至少展示 5 个分区：2 项×3=6，3 项×2=6，4 项×2=8，≥5 项×1）。
pub fn wheel_repeat_factor(option_count: usize) -> usize {
    if option_count == 0 {
        0
    } else if option_count >= 5 {
        1
    } else {
        5usize.div_ceil(option_count)
    }
}

/// 按权重比例与最小分区数（≥5，重复交替排布）生成转盘各扇区角度。
pub fn build_wheel_slices(options: &[WheelOption]) -> Vec<WheelSlice> {
    let repeat = wheel_repeat_factor(options.len());
    if repeat == 0 {
        return Vec::new();
    }
    let cycle_weight: u64 = options.iter().map(|o| o.weight.clamp(1, 10) as u64).sum();
    if cycle_weight == 0 {
        return Vec::new();
    }
    let total_weight = (cycle_weight * repeat as u64) as f64;
    let mut slices = Vec::with_capacity(options.len() * repeat);
    let mut cursor = 0.0_f64;

    for _ in 0..repeat {
        for (option_index, opt) in options.iter().enumerate() {
            let w = opt.weight.clamp(1, 10) as f64;
            let span = 360.0 * w / total_weight;
            slices.push(WheelSlice {
                option_index,
                label: opt.label.clone(),
                start_deg: cursor,
                end_deg: cursor + span,
            });
            cursor += span;
        }
    }
    slices
}

/// 根据 RANDOM.ORG 返回的加权随机票号 `ticket ∈ [0, total_weight)` 确定性映射到中奖选项索引。
pub fn pick_weighted_option(options: &[WheelOption], ticket: u64) -> usize {
    if options.is_empty() {
        return 0;
    }
    let mut acc = 0u64;
    for (idx, opt) in options.iter().enumerate() {
        acc += opt.weight.clamp(1, 10) as u64;
        if ticket < acc {
            return idx;
        }
    }
    options.len() - 1
}

/// 格式化单项权重占比（整数百分比去 `.0`，其余保留 1 位小数，如 `50%` / `33.3%`）。
pub fn format_weight_percent(weight: u32, total_weight: u64) -> String {
    if total_weight == 0 || weight == 0 {
        return "0%".to_string();
    }
    let pct = (weight as f64) * 100.0 / (total_weight as f64);
    if (pct - pct.round()).abs() < 0.05 {
        format!("{}%", pct.round() as i64)
    } else {
        format!("{pct:.1}%")
    }
}

/// 计算转盘目标累计角度（度），确保指定扇区 `slice` 中心精准停在顶部 12 点指针处。
pub fn wheel_target_angle_for_slice(prev_angle: f64, slice: &WheelSlice) -> f64 {
    let center_deg = (slice.start_deg + slice.end_deg) * 0.5;
    let target_mod = (360.0 - center_deg).rem_euclid(360.0);
    let current_mod = prev_angle.rem_euclid(360.0);
    let delta = (target_mod - current_mod).rem_euclid(360.0);
    prev_angle + 5.0 * 360.0 + delta
}

/// 按 RANDOM.ORG 返回的无放回随机下标序列重排抽卡选项（越界/缺失时安全兜底）。
pub fn apply_card_order(options: &[String], indices: &[i64]) -> Vec<String> {
    let n = options.len();
    let mut used = vec![false; n];
    let mut result = Vec::with_capacity(n);
    for &raw in indices {
        if raw >= 0 && (raw as usize) < n {
            let idx = raw as usize;
            if !used[idx] {
                used[idx] = true;
                result.push(options[idx].clone());
            }
        }
    }
    for (idx, opt) in options.iter().enumerate() {
        if !used[idx] {
            result.push(opt.clone());
        }
    }
    result
}

/// 生成手指游戏减速跳跃序列 `(finger_idx, delay_ms)`：
/// 从 `current_idx` 的下一位开始依次循环跳跃至少 8 步，最终精准落在 `winner_idx`。
pub fn build_finger_jump_steps(
    count: usize,
    current_idx: usize,
    winner_idx: usize,
) -> Vec<(usize, u32)> {
    if count == 0 {
        return Vec::new();
    }
    let cur = current_idx % count;
    let win = winner_idx % count;
    if count == 1 {
        return vec![(0, 180)];
    }
    let mut total_steps = (win + count - cur) % count;
    if total_steps == 0 {
        total_steps = count;
    }
    while total_steps < 8 {
        total_steps += count;
    }
    let denom = (total_steps.saturating_sub(1)).max(1) as f64;
    (1..=total_steps)
        .map(|step| {
            let idx = (cur + step) % count;
            let t = (step - 1) as f64 / denom;
            let delay = 95 + (225.0 * t * t).round() as u32;
            (idx, delay)
        })
        .collect()
}

/// 解析转盘选项（每行一项，忽略空行，限制 2–12 项）。
pub fn parse_wheel_options(raw: &str) -> Result<Vec<String>> {
    let items: Vec<String> = raw
        .lines()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(ToOwned::to_owned)
        .collect();
    if items.len() < 2 {
        return Err(anyhow!("转盘至少需要 2 个非空选项（每行一项）。"));
    }
    if items.len() > 12 {
        return Err(anyhow!(
            "转盘最多支持 12 个选项，当前有 {} 项。",
            items.len()
        ));
    }
    Ok(items)
}

/// 计算转盘目标累计角度（度），确保第 `winner_index` 扇区中心精准停在顶部 12 点指针处。
/// 纯确定性映射，不引入任何伪随机偏移，多转 5 圈提供平滑减速观感。
pub fn wheel_target_angle(prev_angle: f64, winner_index: usize, count: usize) -> f64 {
    if count == 0 {
        return prev_angle;
    }
    let idx = winner_index % count;
    let slice_deg = 360.0 / count as f64;
    let center_deg = (idx as f64 + 0.5) * slice_deg;
    let target_mod = (360.0 - center_deg).rem_euclid(360.0);
    let current_mod = prev_angle.rem_euclid(360.0);
    let delta = (target_mod - current_mod).rem_euclid(360.0);
    prev_angle + 5.0 * 360.0 + delta
}

// ==========================================
// 4. 彩票生成页（分页分组 + 自选号码校验）
// ==========================================

/// 彩票彩种枚举（用于单页彩票按彩种分页归类）。
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum LotteryKind {
    Lotto,
    Qixing,
}

impl LotteryKind {
    pub const ALL: [LotteryKind; 2] = [LotteryKind::Lotto, LotteryKind::Qixing];

    pub fn label(self) -> &'static str {
        match self {
            LotteryKind::Lotto => "超级大乐透",
            LotteryKind::Qixing => "七星彩",
        }
    }

    pub fn title(self) -> &'static str {
        match self {
            LotteryKind::Lotto => "体彩 · 超级大乐透",
            LotteryKind::Qixing => "体彩 · 七星彩",
        }
    }

    pub fn from_badge(badge: &str) -> Option<Self> {
        match badge {
            "超级大乐透" => Some(LotteryKind::Lotto),
            "七星彩" => Some(LotteryKind::Qixing),
            _ => None,
        }
    }
}

/// 彩票票面中的单注记录（支持来自真随机结果或用户自选）。
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct TicketEntry {
    pub id: usize,
    pub kind: LotteryKind,
    pub front: Vec<i64>,
    pub back: Vec<i64>,
    pub manual: bool,
    pub source_index: Option<usize>,
}

/// 单页彩票（同一彩种归为一页）。
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct TicketPage {
    pub kind: LotteryKind,
    pub entries: Vec<TicketEntry>,
}

/// 按彩种将注单分组为多页（超级大乐透优先，其次七星彩；空彩种不生成页）。
pub fn group_ticket_pages(entries: &[TicketEntry]) -> Vec<TicketPage> {
    LotteryKind::ALL
        .into_iter()
        .filter_map(|kind| {
            let group: Vec<TicketEntry> =
                entries.iter().filter(|e| e.kind == kind).cloned().collect();
            if group.is_empty() {
                None
            } else {
                Some(TicketPage {
                    kind,
                    entries: group,
                })
            }
        })
        .collect()
}

/// 校验自选超级大乐透号码（前区 5 个 1–35 不重复、后区 2 个 1–12 不重复），返回升序排列结果。
pub fn validate_custom_lotto(front: &[i64], back: &[i64]) -> Result<(Vec<i64>, Vec<i64>)> {
    if front.len() != 5 {
        return Err(anyhow!("超级大乐透前区需选择 5 个号码。"));
    }
    if back.len() != 2 {
        return Err(anyhow!("超级大乐透后区需选择 2 个号码。"));
    }
    let mut f = front.to_vec();
    let mut b = back.to_vec();
    f.sort_unstable();
    b.sort_unstable();
    if f.iter().any(|&n| !(1..=35).contains(&n)) || f.windows(2).any(|w| w[0] == w[1]) {
        return Err(anyhow!("前区号码须为 1–35 之间且不可重复。"));
    }
    if b.iter().any(|&n| !(1..=12).contains(&n)) || b.windows(2).any(|w| w[0] == w[1]) {
        return Err(anyhow!("后区号码须为 1–12 之间且不可重复。"));
    }
    Ok((f, b))
}

/// 校验自选七星彩号码（前区 6 位 0–9 可重复保序、后区 1 个 0–14）。
pub fn validate_custom_qixing(front: &[i64], back: &[i64]) -> Result<(Vec<i64>, Vec<i64>)> {
    if front.len() != 6 {
        return Err(anyhow!("七星彩前区需填写 6 位号码。"));
    }
    if back.len() != 1 {
        return Err(anyhow!("七星彩后区需选择 1 个号码。"));
    }
    if front.iter().any(|&n| !(0..=9).contains(&n)) {
        return Err(anyhow!("前区每位号码须在 0–9 之间。"));
    }
    if back.iter().any(|&n| !(0..=14).contains(&n)) {
        return Err(anyhow!("后区号码须在 0–14 之间。"));
    }
    Ok((front.to_vec(), back.to_vec()))
}

/// 将单页彩票格式化为可复制的纯文本。
pub fn format_ticket_page_text(page: &TicketPage) -> String {
    let fmt = |nums: &[i64]| {
        nums.iter()
            .map(|n| n.to_string())
            .collect::<Vec<_>>()
            .join(" ")
    };
    let mut lines = Vec::with_capacity(page.entries.len() + 1);
    lines.push(format!(
        "{}（共 {} 注）",
        page.kind.title(),
        page.entries.len()
    ));
    for (idx, e) in page.entries.iter().enumerate() {
        let tag = if e.manual { "自选" } else { "真随机" };
        lines.push(format!(
            "{:02}. 前区 {} | 后区 {} [{}]",
            idx + 1,
            fmt(&e.front),
            fmt(&e.back),
            tag
        ));
    }
    lines.join("\n")
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn test_validate_integers() {
        // 数量越界
        assert!(validate_integers(0, 1, 10).is_err());
        assert!(validate_integers(10001, 1, 10).is_err());
        // min/max 越界
        assert!(validate_integers(1, -1_000_000_001, 10).is_err());
        assert!(validate_integers(1, 1, 1_000_000_001).is_err());
        // min > max
        assert!(validate_integers(1, 10, 1).is_err());
        // 合法
        assert!(validate_integers(1, -1_000_000_000, 1_000_000_000).is_ok());
        assert!(validate_integers(10000, 0, 0).is_ok());
    }

    #[test]
    fn test_validate_sequences() {
        assert!(validate_sequences(0).is_err());
        assert!(validate_sequences(1001).is_err());
        assert!(validate_sequences(1).is_ok());
        assert!(validate_sequences(1000).is_ok());
    }

    /// 使用官方文档示例的响应格式验证 Signed API 响应反序列化是否正确，
    /// 重点覆盖 `signature`、`cost`、`serialNumber`、`hashedApiKey` 字段。
    #[test]
    fn test_signed_response_deserialization() {
        let sample = r#"{
            "jsonrpc": "2.0",
            "result": {
                "random": {
                    "method": "generateSignedIntegers",
                    "hashedApiKey": "ncGk4bCmDT7GSc64MzGzNvRUoDT++pTPjntmtuu075JFqKbz/G4nKerq0JQoldvtQxYOCePxMN5gcYZSOC2DTg==",
                    "n": 3,
                    "min": 1,
                    "max": 6,
                    "replacement": true,
                    "base": 10,
                    "pregeneratedRandomization": null,
                    "data": [1, 3, 1],
                    "license": {
                        "type": "developer",
                        "text": "Random values licensed strictly for development and testing only",
                        "infoUrl": null
                    },
                    "licenseData": null,
                    "userData": null,
                    "ticketData": null,
                    "completionTime": "2021-03-15 13:51:32Z",
                    "serialNumber": 6116
                },
                "signature": "hprai35Zc95uAM47oVpqUTEiVla/GvF+u/8GjZCvcGKRG86fQrnVvuzn1HN5VrJoU13SDE96DmggtTYECzkk9bzfVnhHg47/Zn+7w27GedseB2F4QxNtf7aycvcdBHnSg08IaVo+ohPiqlZcxpx5TVUfmLb6LfYRPirQUHMv5vpT7ba/hDSb7bQ6wGpiV1By48nDC5p/ncZEvfAHQcrNxtrtCbwQoI9BMBxRXqV5DaG6YYPxTpQeg9dWJMhZJuBNWIf4hsCKoOGkyBI/uHPaGgTy5jmSk4cFutK3jQP+9vWkDwYQ9sgok0U9Dgp5jG2zC6JOwaEgosagY7B29r1s6aXxcZCXFtX9yBdAh6Of7Z1PeLeva14lQWdZmqYSYvD56HlYWQfeb0lY2Lgf7Yvr9W/lxUxSg9OUvXi+urR0sprXpGwOcml5dSVRXyG6oyDphwXsvJ8h9ofiCP5rkyxHNphR6s1LF5NQ91OCBDllXiwXAKvJBcBxftFVAJRqpRALuLQB2xTXlrld/XBEBc93Pve3e+B0DancFa1XHgBFLlRSmF+MpSY+8qIT2U4hHSGO38ISSX2RdHYR+talXoQ8Vj6fiibzZCUNMbXp4HcYRjmWUVCii0otGYC/fSg25ZmnpG/SMJXfDbVpzx8sC49qYpaN9GRG5QC5pHfA69nJVqo=",
                "cost": 0.0,
                "bitsUsed": 8,
                "bitsLeft": 249992,
                "requestsLeft": 999,
                "advisoryDelay": 2310
            },
            "id": 6995
        }"#;

        let rpc: JsonRpcResponse<SignedRandomResult<Vec<serde_json::Value>>> =
            serde_json::from_str(sample).unwrap();

        assert!(rpc.error.is_none());

        let result = rpc
            .result
            .expect("successful response should contain result");
        assert_eq!(result.random.method, "generateSignedIntegers");
        assert_eq!(
            result.random.hashed_api_key,
            "ncGk4bCmDT7GSc64MzGzNvRUoDT++pTPjntmtuu075JFqKbz/G4nKerq0JQoldvtQxYOCePxMN5gcYZSOC2DTg=="
        );
        assert_eq!(
            result.random.data,
            vec![
                serde_json::json!(1),
                serde_json::json!(3),
                serde_json::json!(1)
            ]
        );
        assert_eq!(result.random.completion_time, "2021-03-15 13:51:32Z");
        assert_eq!(result.random.serial_number, 6116);
        assert!(result.signature.starts_with("hprai35Zc95uAM47oVpq"));
        assert_eq!(result.cost, 0.0);
        assert_eq!(result.bits_used, 8);
        assert_eq!(result.bits_left, 249992);
        assert_eq!(result.requests_left, 999);
        assert_eq!(result.advisory_delay, 2310);
    }

    /// 验证 Signed API 的错误响应（`error` 分支）也能被正确反序列化。
    #[test]
    fn test_signed_error_response_deserialization() {
        let sample = r#"{
            "jsonrpc": "2.0",
            "error": {
                "code": 422,
                "message": "The ticket you specified has already been used",
                "data": null
            },
            "id": 6995
        }"#;

        let rpc: JsonRpcResponse<SignedRandomResult<Vec<serde_json::Value>>> =
            serde_json::from_str(sample).unwrap();

        assert!(rpc.result.is_none());
        let error = rpc.error.expect("error response should contain error");
        assert_eq!(error.code, 422);
        assert_eq!(
            error.message,
            "The ticket you specified has already been used"
        );
    }

    /// 代理层错误（如未配置 API Key）应被识别并给出可读提示。
    #[test]
    fn test_extract_proxy_error() {
        assert_eq!(
            extract_proxy_error(r#"{"error": "server not configured"}"#),
            Some("server not configured".into())
        );
        // JSON-RPC 错误响应的 error 是对象，不应误判为代理错误
        assert_eq!(
            extract_proxy_error(r#"{"jsonrpc":"2.0","error":{"code":422,"message":"x"},"id":1}"#),
            None
        );
        assert_eq!(extract_proxy_error("not json"), None);
    }

    /// 验证大乐透固定参数拼装正确（序列数、长度、范围、去重属性）。
    #[test]
    fn test_lotto_params() {
        let params = SignedIntegerSequencesParams {
            n: 2,
            length: serde_json::json!([5, 2]),
            min: serde_json::json!([1, 1]),
            max: serde_json::json!([35, 12]),
            replacement: Some(serde_json::json!([false, false])),
            base: None,
            pregenerated_randomization: None,
        };
        let body = serde_json::to_value(&params).unwrap();
        // length/min/max/replacement 数组长度必须等于 n（每条序列一组参数）
        assert_eq!(body["n"], 2);
        assert_eq!(body["length"], serde_json::json!([5, 2]));
        assert_eq!(body["min"], serde_json::json!([1, 1]));
        assert_eq!(body["max"], serde_json::json!([35, 12]));
        assert_eq!(body["replacement"], serde_json::json!([false, false]));
        assert_eq!(body["length"].as_array().unwrap().len(), 2);
    }

    #[test]
    fn test_format_lotto() {
        // n=2 的响应：data 为两条序列（前区 5 个 + 后区 2 个），
        // 输入乱序，验证拆分后前后区各自升序排序。
        let resp = SignedIntegerSequencesResponse {
            data: vec![
                vec![json!(33), json!(5), json!(28), json!(12), json!(21)],
                vec![json!(11), json!(3)],
            ],
            completion_time: "2026-08-09 12:00:00Z".into(),
            serial_number: 42,
            hashed_api_key: "hash".into(),
            signature: "sig".into(),
            cost: 0.0,
            bits_used: 0,
            bits_left: 0,
            requests_left: 0,
            advisory_delay: 0,
        };
        let (front, back) = lotto_balls(&resp);
        assert_eq!(front, vec![5, 12, 21, 28, 33]);
        assert_eq!(back, vec![3, 11]);
        let (headline, meta) = format_lotto(&resp);
        assert_eq!(headline, "前区 5 12 21 28 33   后区 3 11");
        assert!(meta.contains("序列号 42"));
    }

    #[test]
    fn test_format_lotto_edge() {
        // 空数据兜底：不应 panic
        let resp = SignedIntegerSequencesResponse {
            data: vec![],
            completion_time: "".into(),
            serial_number: 0,
            hashed_api_key: "".into(),
            signature: "".into(),
            cost: 0.0,
            bits_used: 0,
            bits_left: 0,
            requests_left: 0,
            advisory_delay: 0,
        };
        let (headline, _) = format_lotto(&resp);
        assert_eq!(headline, "前区    后区 ");
    }

    /// 验证七星彩固定参数拼装正确（前区 6 位 0–9 可重复 + 后区 1 个 0–14）。
    #[test]
    fn test_qixing_params() {
        let params = SignedIntegerSequencesParams {
            n: 2,
            length: serde_json::json!([6, 1]),
            min: serde_json::json!([0, 0]),
            max: serde_json::json!([9, 14]),
            replacement: Some(serde_json::json!([true, true])),
            base: None,
            pregenerated_randomization: None,
        };
        let body = serde_json::to_value(&params).unwrap();
        assert_eq!(body["n"], 2);
        assert_eq!(body["length"], serde_json::json!([6, 1]));
        assert_eq!(body["min"], serde_json::json!([0, 0]));
        assert_eq!(body["max"], serde_json::json!([9, 14]));
        assert_eq!(body["replacement"], serde_json::json!([true, true]));
    }

    /// 七星彩按位排列：顺序敏感、不排序；重复数字原样保留。
    #[test]
    fn test_qixing_balls_keep_order() {
        let resp = SignedIntegerSequencesResponse {
            data: vec![
                vec![json!(3), json!(0), json!(9), json!(3), json!(7), json!(1)],
                vec![json!(11)],
            ],
            completion_time: "2026-08-09 12:00:00Z".into(),
            serial_number: 43,
            hashed_api_key: "hash".into(),
            signature: "sig".into(),
            cost: 0.0,
            bits_used: 0,
            bits_left: 0,
            requests_left: 0,
            advisory_delay: 0,
        };
        let (front, back) = qixing_balls(&resp);
        assert_eq!(front, vec![3, 0, 9, 3, 7, 1]);
        assert_eq!(back, vec![11]);
        let (headline, meta) = format_qixing(&resp);
        assert_eq!(headline, "前区 3 0 9 3 7 1   后区 11");
        assert!(meta.contains("序列号 43"));
    }

    /// 错误提示的响应体预览：空体、短文本、超长文本截断。
    #[test]
    fn test_preview_text() {
        assert_eq!(preview_text(""), "响应体为空。");
        assert!(preview_text("not json").starts_with("原始响应：not json"));
        // 换行压缩 + 截断到 80 字符并补省略号
        let long = format!("line1\n{}", "a".repeat(200));
        let p = preview_text(&long);
        assert!(p.starts_with("原始响应：line1 aaaa"));
        assert!(p.ends_with('…'));
        assert!(p.len() < 130);
    }

    /// 验证瞬时重试判定：仅 429 与 5xx 可重试，2xx/400/403 不重试；网络错误匹配大小写不敏感。
    #[test]
    fn test_retry_predicates() {
        assert!(is_retryable_status(reqwest::StatusCode::TOO_MANY_REQUESTS));
        assert!(is_retryable_status(reqwest::StatusCode::BAD_GATEWAY));
        assert!(is_retryable_status(
            reqwest::StatusCode::SERVICE_UNAVAILABLE
        ));
        assert!(is_retryable_status(reqwest::StatusCode::GATEWAY_TIMEOUT));
        assert!(!is_retryable_status(reqwest::StatusCode::OK));
        assert!(!is_retryable_status(reqwest::StatusCode::BAD_REQUEST));
        assert!(!is_retryable_status(reqwest::StatusCode::FORBIDDEN));

        assert!(is_retryable_network_msg("TypeError: Failed to fetch"));
        assert!(is_retryable_network_msg("fetch failed"));
        assert!(is_retryable_network_msg("Load failed"));
        assert!(!is_retryable_network_msg("operation timed out"));
    }

    /// 验证趣味游戏辅助函数：骰子/硬币格式化、转盘选项解析与确定性落位角度。
    #[test]
    fn test_games_helpers() {
        assert_eq!(format_dice_result(&[6]), "6 点");
        assert_eq!(format_dice_result(&[2, 5, 4]), "2 · 5 · 4（总计 11）");

        assert_eq!(format_coin_result(&[1]), "正面");
        assert_eq!(format_coin_result(&[0]), "反面");
        assert_eq!(
            format_coin_result(&[1, 0, 1]),
            "正 · 反 · 正（正 2 / 反 1）"
        );

        assert!(parse_wheel_options("只有一项").is_err());
        let opts = parse_wheel_options(" 火锅 \n\n 烧烤 \n 日料 ").unwrap();
        assert_eq!(opts, vec!["火锅", "烧烤", "日料"]);

        // 4 扇区时，第 0 扇区中心在 45°，顺时针旋转 315°（mod 360）回到 12 点
        let a0 = wheel_target_angle(0.0, 0, 4);
        assert!((a0.rem_euclid(360.0) - 315.0).abs() < 1e-6);
        assert!(a0 >= 1800.0);
        // 连续旋转到第 2 扇区（中心 225° -> 目标 mod 360 = 135°），角度严格递增
        let a1 = wheel_target_angle(a0, 2, 4);
        assert!(a1 >= a0 + 1800.0);
        assert!((a1.rem_euclid(360.0) - 135.0).abs() < 1e-6);

        // 最小分区数展开倍率：2->3(6), 3->2(6), 4->2(8), 5->1(5)
        assert_eq!(wheel_repeat_factor(2), 3);
        assert_eq!(wheel_repeat_factor(3), 2);
        assert_eq!(wheel_repeat_factor(4), 2);
        assert_eq!(wheel_repeat_factor(5), 1);

        // 概率格式化：3 项默认 33.3%；A=2, B=1, C=1 -> 50%, 25%, 25%
        assert_eq!(format_weight_percent(1, 3), "33.3%");
        assert_eq!(format_weight_percent(2, 4), "50%");
        assert_eq!(format_weight_percent(1, 4), "25%");

        // 加权抽取与重复交替扇区验证
        let weighted = validate_wheel_options(&[
            WheelOption {
                label: "A".into(),
                weight: 2,
            },
            WheelOption {
                label: "B".into(),
                weight: 1,
            },
            WheelOption {
                label: "C".into(),
                weight: 1,
            },
        ])
        .unwrap();
        assert_eq!(pick_weighted_option(&weighted, 0), 0);
        assert_eq!(pick_weighted_option(&weighted, 1), 0);
        assert_eq!(pick_weighted_option(&weighted, 2), 1);
        assert_eq!(pick_weighted_option(&weighted, 3), 2);

        let slices = build_wheel_slices(&weighted);
        // 3 项 × 2 = 6 个扇区，重复交替 [0, 1, 2, 0, 1, 2]
        assert_eq!(slices.len(), 6);
        let order: Vec<usize> = slices.iter().map(|s| s.option_index).collect();
        assert_eq!(order, vec![0, 1, 2, 0, 1, 2]);
        // A 占两份各 90°（合计 180° = 50%），B/C 各占两份各 45°（各 25%）
        assert!(((slices[0].end_deg - slices[0].start_deg) - 90.0).abs() < 1e-6);
        assert!(((slices[1].end_deg - slices[1].start_deg) - 45.0).abs() < 1e-6);
        assert!((slices.last().unwrap().end_deg - 360.0).abs() < 1e-6);

        // 瞄准第 0 扇区（0..90°，中心 45°）应落在 mod 360 = 315°
        let wa = wheel_target_angle_for_slice(0.0, &slices[0]);
        assert!((wa.rem_euclid(360.0) - 315.0).abs() < 1e-6);

        // 抽卡洗牌排列映射
        let cards = vec!["A".to_string(), "B".to_string(), "C".to_string()];
        assert_eq!(apply_card_order(&cards, &[2, 0, 1]), vec!["C", "A", "B"]);
        // 含重复/越界下标时安全补齐剩余项
        assert_eq!(apply_card_order(&cards, &[1, 1, 9]), vec!["B", "A", "C"]);

        // 手指游戏跳跃减速路径：步步相邻推进且末步必停在 winner_idx
        let steps = build_finger_jump_steps(3, 1, 0);
        assert!(steps.len() >= 8);
        assert_eq!(steps.first().unwrap().0, 2);
        assert_eq!(steps.last().unwrap().0, 0);
        for w in steps.windows(2) {
            assert_eq!((w[0].0 + 1) % 3, w[1].0);
            assert!(w[1].1 >= w[0].1);
        }
    }

    /// 验证 completionTime 规范化与去 Z 兜底格式化。
    #[test]
    fn test_format_completion_time() {
        assert_eq!(
            normalize_utc_iso("2026-08-09 12:00:00Z").as_deref(),
            Some("2026-08-09T12:00:00Z")
        );
        assert_eq!(normalize_utc_iso("   "), None);
        assert_eq!(
            format_completion_time("2026-08-09 12:00:00Z"),
            "2026-08-09 12:00:00"
        );
        assert_eq!(format_completion_time(""), "");
    }

    /// 验证 Cloudflare 403 质询页 / Error 1010 能输出明确排查指引。
    #[test]
    fn test_describe_http_status_error() {
        let cf_challenge = "<!DOCTYPE html><title>Just a moment...</title>";
        let msg = describe_http_status_error(reqwest::StatusCode::FORBIDDEN, cf_challenge);
        assert!(msg.contains("Cloudflare 安全策略拦截（HTTP 403）"));
        assert!(msg.contains("Bot Fight Mode"));

        let cf_1010 = "error code: 1010";
        let msg_1010 = describe_http_status_error(reqwest::StatusCode::FORBIDDEN, cf_1010);
        assert!(msg_1010.contains("HTTP 403"));
        assert!(msg_1010.contains("/api/random"));

        let other = describe_http_status_error(reqwest::StatusCode::BAD_GATEWAY, "gateway down");
        assert!(other.contains("502"));
        assert!(other.contains("gateway down"));
    }

    /// 验证彩票票面按彩种分页、自选号码校验与文本格式化。
    #[test]
    fn test_lottery_ticket_helpers() {
        let entries = vec![
            TicketEntry {
                id: 1,
                kind: LotteryKind::Lotto,
                front: vec![3, 11, 19, 27, 34],
                back: vec![2, 9],
                manual: false,
                source_index: Some(1),
            },
            TicketEntry {
                id: 2,
                kind: LotteryKind::Qixing,
                front: vec![0, 5, 5, 8, 2, 9],
                back: vec![14],
                manual: false,
                source_index: Some(2),
            },
            TicketEntry {
                id: 3,
                kind: LotteryKind::Lotto,
                front: vec![1, 6, 15, 22, 35],
                back: vec![4, 12],
                manual: true,
                source_index: None,
            },
        ];

        // 2 个大乐透 + 1 个七星彩 -> 2 页：第 1 页 2 注大乐透，第 2 页 1 注七星彩
        let pages = group_ticket_pages(&entries);
        assert_eq!(pages.len(), 2);
        assert_eq!(pages[0].kind, LotteryKind::Lotto);
        assert_eq!(pages[0].entries.len(), 2);
        assert_eq!(pages[1].kind, LotteryKind::Qixing);
        assert_eq!(pages[1].entries.len(), 1);

        // 大乐透自选校验：排序 + 判重 + 越界
        let (f, b) = validate_custom_lotto(&[35, 3, 19, 1, 12], &[12, 2]).unwrap();
        assert_eq!(f, vec![1, 3, 12, 19, 35]);
        assert_eq!(b, vec![2, 12]);
        assert!(validate_custom_lotto(&[1, 1, 2, 3, 4], &[1, 2]).is_err());
        assert!(validate_custom_lotto(&[1, 2, 3, 4, 36], &[1, 2]).is_err());
        assert!(validate_custom_lotto(&[1, 2, 3, 4, 5], &[1, 13]).is_err());

        // 七星彩自选校验：保序允许重复 + 越界拦截
        let (qf, qb) = validate_custom_qixing(&[9, 0, 0, 5, 3, 1], &[14]).unwrap();
        assert_eq!(qf, vec![9, 0, 0, 5, 3, 1]);
        assert_eq!(qb, vec![14]);
        assert!(validate_custom_qixing(&[0, 1, 2, 3, 4, 10], &[0]).is_err());
        assert!(validate_custom_qixing(&[0, 1, 2, 3, 4, 5], &[15]).is_err());

        // 格式化输出包含彩种与来源标记
        let text = format_ticket_page_text(&pages[0]);
        assert!(text.contains("体彩 · 超级大乐透（共 2 注）"));
        assert!(text.contains("[真随机]"));
        assert!(text.contains("[自选]"));
    }
}
