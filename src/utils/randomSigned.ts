// RANDOM.ORG Signed API (Release 4) 同源代理客户端、系统熵降级引擎与全站随机纯逻辑
// 严禁使用 Math.random() 决定任何随机结果；crypto.getRandomValues() 仅限本文件受控的系统熵降级路径。

const API_ENDPOINT = '/api/random';
export const DEFAULT_REQUEST_TIMEOUT_MS = 5_000;
export const MIN_REQUEST_TIMEOUT_MS = 1_000;
export const MAX_REQUEST_TIMEOUT_MS = 60_000;
const MIN_RETRY_REMAINING_MS = 200;
const FRONTEND_RETRY_DELAY_MS = 600;

export interface RandomRequestOptions {
  signal?: AbortSignal;
  timeoutMs?: number;
}

export class RequestAbortedError extends Error {
  constructor(message = '已手动中止随机数请求。') {
    super(message);
    this.name = 'RequestAbortedError';
  }
}

export function isRequestAbortedError(err: unknown): boolean {
  return (
    err instanceof RequestAbortedError ||
    (err instanceof Error && err.name === 'RequestAbortedError')
  );
}

export function clampRequestTimeoutMs(ms: number): number {
  if (!Number.isFinite(ms)) return DEFAULT_REQUEST_TIMEOUT_MS;
  return Math.min(
    MAX_REQUEST_TIMEOUT_MS,
    Math.max(MIN_REQUEST_TIMEOUT_MS, Math.round(ms))
  );
}

let requestTimeoutMs = DEFAULT_REQUEST_TIMEOUT_MS;

export function getRequestTimeoutMs(): number {
  return requestTimeoutMs;
}

export function setRequestTimeoutMs(ms: number): void {
  requestTimeoutMs = clampRequestTimeoutMs(ms);
}

function formatTimeoutSeconds(ms: number): string {
  const sec = ms / 1000;
  return Number.isInteger(sec) ? String(sec) : sec.toFixed(1).replace(/\.0$/, '');
}

export type RandomSource = 'atmospheric' | 'system-entropy';

export interface SignedMeta {
  /** 随机源类型；缺省视为历史大气随机数记录 */
  source?: RandomSource;
  /** 触发系统熵降级的原因说明 */
  fallbackReason?: string;
  method: string;
  completionTime: string;
  localTime: string;
  serialNumber: number;
  hashedApiKey: string;
  signature: string;
  cost: number;
  bitsUsed: number;
  bitsLeft: number;
  requestsLeft: number;
  advisoryDelay: number;
  rawRandom: Record<string, unknown>;
}

const viteEnv = (import.meta as { env?: { DEV?: boolean; MODE?: string; VITE_USE_LIVE_RANDOM?: string } }).env;
const DEFAULT_LOCAL_DEV_FALLBACK = Boolean(
  viteEnv?.DEV && viteEnv?.MODE !== 'test' && viteEnv?.VITE_USE_LIVE_RANDOM !== '1'
);

let entropyFallbackAllowed = DEFAULT_LOCAL_DEV_FALLBACK;
let localDevPreferFallback = DEFAULT_LOCAL_DEV_FALLBACK;
let fallbackSerialCounter = 1;

export function isLocalDevFallbackDefault(): boolean {
  return DEFAULT_LOCAL_DEV_FALLBACK;
}

export function isEntropyFallbackEnabled(): boolean {
  return entropyFallbackAllowed;
}

export function setEntropyFallbackEnabled(enabled: boolean): void {
  entropyFallbackAllowed = Boolean(enabled);
}

/** 仅供单测覆盖本地开发直连降级行为 */
export function setLocalDevPreferFallback(prefer: boolean): void {
  localDevPreferFallback = Boolean(prefer);
}

export function isSystemEntropyMeta(meta?: SignedMeta | null): boolean {
  return meta?.source === 'system-entropy';
}

export interface SignedIntegersResponse extends SignedMeta {
  data: number[];
}

export interface SignedSequencesResponse extends SignedMeta {
  data: number[][];
}

interface JsonRpcError {
  code: number;
  message: string;
  data?: unknown;
}

interface SignedRandomPayload<D> {
  method: string;
  hashedApiKey: string;
  data: D;
  completionTime: string;
  serialNumber: number;
  [key: string]: unknown;
}

interface SignedRpcResult<D> {
  random: SignedRandomPayload<D>;
  signature: string;
  cost: number;
  bitsUsed: number;
  bitsLeft: number;
  requestsLeft: number;
  advisoryDelay: number;
}

interface JsonRpcEnvelope<R> {
  jsonrpc?: string;
  result?: R;
  error?: JsonRpcError | string;
  id?: number;
}

function sleepWithAbort(ms: number, signal?: AbortSignal): Promise<'slept' | 'aborted'> {
  if (signal?.aborted) return Promise.resolve('aborted');
  return new Promise((resolve) => {
    const onAbort = () => {
      clearTimeout(timer);
      resolve('aborted');
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve('slept');
    }, ms);
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

function nextRequestId(): number {
  return Date.now() % 1_000_000;
}

export function extractProxyError(text: string): string | null {
  try {
    const parsed = JSON.parse(text) as { error?: unknown };
    if (parsed && typeof parsed === 'object' && typeof parsed.error === 'string') {
      return parsed.error;
    }
  } catch {
    // ignore non-json
  }
  return null;
}

export function isRetryableStatus(status: number): boolean {
  return status === 429 || (status >= 500 && status <= 599);
}

export function isRetryableNetworkMessage(msg: string): boolean {
  const lower = msg.toLowerCase();
  return (
    lower.includes('failed to fetch') ||
    lower.includes('fetch failed') ||
    lower.includes('load failed') ||
    lower.includes('networkerror') ||
    lower.includes('connection reset') ||
    lower.includes('error trying to connect')
  );
}

function previewText(text: string): string {
  const flat = text.replace(/[\r\n]+/g, ' ').trim();
  if (!flat) return '响应体为空。';
  const sliced = flat.length > 80 ? `${flat.slice(0, 80)}…` : flat;
  return `原始响应：${sliced}`;
}

function extractCloudflareProblemDetails(text: string): { title?: string } | null {
  try {
    const parsed = JSON.parse(text) as { type?: unknown; title?: unknown };
    if (!parsed || typeof parsed !== 'object') return null;
    const type = typeof parsed.type === 'string' ? parsed.type.toLowerCase() : '';
    if (!type.includes('developers.cloudflare.com/support/troubleshooting/http-status-codes')) {
      return null;
    }
    const title = typeof parsed.title === 'string' && parsed.title.trim() ? parsed.title.trim() : undefined;
    return { title };
  } catch {
    return null;
  }
}

export function describeHttpStatusError(status: number, text: string): string {
  if (status === 403) {
    const lower = text.toLowerCase();
    if (
      lower.includes('just a moment') ||
      lower.includes('cf-chl') ||
      lower.includes('cloudflare') ||
      lower.includes('1010') ||
      lower.includes('attention required') ||
      lower.includes('<!doctype html') ||
      lower.includes('<html')
    ) {
      return (
        '请求 /api/random 被 Cloudflare 安全策略拦截（HTTP 403）。' +
        '若绑定了自定义域名，请在 Cloudflare 控制台（安全性 → 机器人 / WAF）' +
        '关闭 Bot Fight Mode，或为路径 /api/random 添加 WAF 跳过规则。'
      );
    }
  }
  if (status >= 500 && status <= 599) {
    const cfProblem = extractCloudflareProblemDetails(text);
    if (cfProblem) {
      const reason = cfProblem.title ? `（${cfProblem.title}）` : '';
      return `Cloudflare 边缘网关返回 HTTP ${status}${reason}，可能是上游或网络瞬时波动，请稍后重试。`;
    }
  }
  return `随机数服务返回异常状态 HTTP ${status}。${previewText(text)} 请稍后重试。`;
}

export function formatLocalTime(date: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

export function formatCompletionTime(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  const iso = trimmed.replace(' ', 'T');
  const d = new Date(iso);
  if (!Number.isNaN(d.getTime())) {
    return formatLocalTime(d);
  }
  return trimmed.replace(/[Zz]$/, '');
}

export function clampAdvisoryDelayMs(ms: number): number {
  if (!Number.isFinite(ms) || ms <= 0) return 0;
  return Math.min(Math.round(ms), 1500);
}

export function parseSignedRpcResponse<D>(text: string, status = 200): SignedRpcResult<D> {
  const proxyErr = extractProxyError(text);
  if (proxyErr) {
    throw new Error(`随机数服务暂不可用：${proxyErr}。请稍后重试。`);
  }
  if (status < 200 || status >= 300) {
    throw new Error(describeHttpStatusError(status, text));
  }
  let rpc: JsonRpcEnvelope<SignedRpcResult<D>>;
  try {
    rpc = JSON.parse(text) as JsonRpcEnvelope<SignedRpcResult<D>>;
  } catch {
    throw new Error(
      `随机数服务响应无法解析（不是预期的 JSON 格式，可能是服务故障或网络代理拦截）。${previewText(text)} 请稍后重试。`
    );
  }
  if (rpc.error && typeof rpc.error === 'object') {
    throw new Error(`RANDOM.ORG API 错误 [${rpc.error.code}]：${rpc.error.message}`);
  }
  if (!rpc.result || !rpc.result.random || typeof rpc.result.signature !== 'string') {
    throw new Error(`接口响应异常（HTTP ${status}），未包含有效签名结果。`);
  }
  return rpc.result;
}

async function postInvoke<D>(
  method: string,
  params: Record<string, unknown>,
  options?: RandomRequestOptions
): Promise<SignedRpcResult<D>> {
  const externalSignal = options?.signal;
  if (externalSignal?.aborted) {
    throw new RequestAbortedError();
  }

  const effectiveTimeoutMs = clampRequestTimeoutMs(options?.timeoutMs ?? requestTimeoutMs);
  const deadline = Date.now() + effectiveTimeoutMs;
  const timeoutError = () =>
    new Error(`网络请求超时（${formatTimeoutSeconds(effectiveTimeoutMs)} 秒未响应）。请检查网络连接后重试。`);

  const payload = JSON.stringify({
    jsonrpc: '2.0',
    method,
    params,
    id: nextRequestId(),
  });

  const maxAttempts = 2;
  let lastStatus = 500;
  let lastText = '';

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    if (externalSignal?.aborted) {
      throw new RequestAbortedError();
    }
    const remaining = deadline - Date.now();
    if (remaining <= 0) {
      throw timeoutError();
    }

    const controller = new AbortController();
    let timedOut = false;
    let externalAborted = false;

    const onExternalAbort = () => {
      externalAborted = true;
      controller.abort();
    };
    if (externalSignal) {
      externalSignal.addEventListener('abort', onExternalAbort, { once: true });
    }
    const timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, remaining);
    const cleanup = () => {
      clearTimeout(timer);
      externalSignal?.removeEventListener('abort', onExternalAbort);
    };

    try {
      const { status, text } = await new Promise<{ status: number; text: string }>(
        (resolve, reject) => {
          const onAbort = () => {
            reject(externalAborted ? new RequestAbortedError() : timeoutError());
          };
          if (controller.signal.aborted) {
            onAbort();
            return;
          }
          controller.signal.addEventListener('abort', onAbort, { once: true });
          fetch(API_ENDPOINT, {
            method: 'POST',
            headers: {
              'content-type': 'application/json',
              accept: 'application/json',
            },
            body: payload,
            signal: controller.signal,
          })
            .then(async (res) => ({ status: res.status, text: await res.text() }))
            .then(resolve, reject)
            .finally(() => controller.signal.removeEventListener('abort', onAbort));
        }
      );
      cleanup();

      if (externalAborted || externalSignal?.aborted) {
        throw new RequestAbortedError();
      }
      if (attempt + 1 < maxAttempts && isRetryableStatus(status)) {
        lastStatus = status;
        lastText = text;
        const retryRemaining = deadline - Date.now();
        if (retryRemaining <= MIN_RETRY_REMAINING_MS) {
          break;
        }
        const delay = Math.min(FRONTEND_RETRY_DELAY_MS, retryRemaining - MIN_RETRY_REMAINING_MS);
        const waited = await sleepWithAbort(delay, externalSignal);
        if (waited === 'aborted') {
          throw new RequestAbortedError();
        }
        if (deadline - Date.now() <= 0) {
          throw timeoutError();
        }
        continue;
      }

      lastStatus = status;
      lastText = text;
      break;
    } catch (err) {
      cleanup();
      if (isRequestAbortedError(err) || externalAborted || externalSignal?.aborted) {
        throw new RequestAbortedError();
      }
      if (timedOut) {
        throw timeoutError();
      }

      const name = err instanceof Error ? err.name : '';
      const msg = err instanceof Error ? err.message : String(err);
      const isAbort =
        name === 'AbortError' ||
        name === 'TimeoutError' ||
        msg.toLowerCase().includes('aborted') ||
        msg.toLowerCase().includes('timeout');

      if (isAbort) {
        throw timeoutError();
      }
      if (attempt + 1 < maxAttempts && isRetryableNetworkMessage(msg)) {
        const retryRemaining = deadline - Date.now();
        if (retryRemaining > MIN_RETRY_REMAINING_MS) {
          const delay = Math.min(FRONTEND_RETRY_DELAY_MS, retryRemaining - MIN_RETRY_REMAINING_MS);
          const waited = await sleepWithAbort(delay, externalSignal);
          if (waited === 'aborted') {
            throw new RequestAbortedError();
          }
          if (deadline - Date.now() <= 0) {
            throw timeoutError();
          }
          continue;
        }
      }
      if (isRetryableNetworkMessage(msg)) {
        throw new Error('网络请求失败：无法连接随机数服务，可能是网络波动或本地代理未启动。请稍后重试。');
      }
      throw new Error(`网络请求失败：${msg}。请检查网络连接后重试。`);
    }
  }

  return parseSignedRpcResponse<D>(lastText, lastStatus);
}

function toSignedMeta<D>(result: SignedRpcResult<D>): SignedMeta {
  return {
    source: 'atmospheric',
    method: result.random.method,
    completionTime: result.random.completionTime,
    localTime: formatCompletionTime(result.random.completionTime),
    serialNumber: result.random.serialNumber,
    hashedApiKey: result.random.hashedApiKey,
    signature: result.signature,
    cost: result.cost,
    bitsUsed: result.bitsUsed,
    bitsLeft: result.bitsLeft,
    requestsLeft: result.requestsLeft,
    advisoryDelay: result.advisoryDelay,
    rawRandom: result.random as Record<string, unknown>,
  };
}

// ==========================================
// 0. 无偏系统熵降级生成器（Web Crypto CSPRNG）
// ==========================================

function randomSystemInt(min: number, max: number): number {
  const span = max - min + 1;
  if (span <= 1) return min;
  const cryptoObj = globalThis.crypto;
  if (!cryptoObj || typeof cryptoObj.getRandomValues !== 'function') {
    throw new Error('当前环境不支持系统熵随机数（Web Crypto 不可用）。');
  }
  const limit = Math.floor(0x1_0000_0000 / span) * span;
  const buf = new Uint32Array(1);
  let value = 0;
  do {
    cryptoObj.getRandomValues(buf);
    value = buf[0];
  } while (value >= limit);
  return min + (value % span);
}

export function sampleSystemIntegers(
  n: number,
  min: number,
  max: number,
  replacement = true
): number[] {
  validateIntegers(n, min, max);
  replacementCheck(n, min, max, replacement);

  if (replacement) {
    const out: number[] = [];
    for (let i = 0; i < n; i++) {
      out.push(randomSystemInt(min, max));
    }
    return out;
  }

  const span = max - min + 1;
  if (span <= n * 4) {
    const pool = new Array<number>(span);
    for (let i = 0; i < span; i++) pool[i] = min + i;
    for (let i = 0; i < n; i++) {
      const pickIdx = randomSystemInt(i, span - 1);
      const tmp = pool[i];
      pool[i] = pool[pickIdx];
      pool[pickIdx] = tmp;
    }
    return pool.slice(0, n);
  }

  const picked = new Set<number>();
  while (picked.size < n) {
    picked.add(randomSystemInt(min, max));
  }
  return Array.from(picked);
}

function resolveSequenceArg<T>(arg: T | T[], index: number, n: number, name: string): T {
  if (Array.isArray(arg)) {
    if (arg.length !== n) {
      throw new Error(`参数 ${name} 数组长度 (${arg.length}) 必须等于序列数量 n (${n})。`);
    }
    return arg[index];
  }
  return arg;
}

export function sampleSystemIntegerSequences(
  n: number,
  length: number | number[],
  min: number | number[],
  max: number | number[],
  replacement?: boolean | boolean[]
): number[][] {
  validateSequences(n);
  const rows: number[][] = [];
  for (let i = 0; i < n; i++) {
    const rowLen = resolveSequenceArg(length, i, n, 'length');
    const rowMin = resolveSequenceArg(min, i, n, 'min');
    const rowMax = resolveSequenceArg(max, i, n, 'max');
    const rowRep =
      replacement === undefined ? true : resolveSequenceArg(replacement, i, n, 'replacement');
    rows.push(sampleSystemIntegers(rowLen, rowMin, rowMax, rowRep));
  }
  return rows;
}

function buildSystemEntropyMeta<D>(method: string, data: D, fallbackReason: string): SignedMeta {
  const now = new Date();
  const completionTime = now.toISOString();
  const serialNumber = fallbackSerialCounter++;
  return {
    source: 'system-entropy',
    fallbackReason,
    method,
    completionTime,
    localTime: formatLocalTime(now),
    serialNumber,
    hashedApiKey: '',
    signature: '',
    cost: 0,
    bitsUsed: 0,
    bitsLeft: 0,
    requestsLeft: 0,
    advisoryDelay: 0,
    rawRandom: {
      source: 'system-entropy',
      method,
      data,
      completionTime,
      fallbackReason,
    },
  };
}

function attachFallbackHint(err: unknown): Error {
  const base = err instanceof Error ? err.message : String(err);
  if (base.includes('系统熵降级')) return err instanceof Error ? err : new Error(base);
  return new Error(`${base} 如需备用方案，可在设置中同意「大气随机数不可用时使用系统熵降级」。`);
}

// ==========================================
// 1. 整数接口校验与调用
// ==========================================

export function validateIntegers(n: number, min: number, max: number): void {
  if (!Number.isInteger(n) || n < 1 || n > 10_000) {
    throw new Error(`参数 n 越界，必须在 [1, 10000] 的整数之间。当前值: ${n}`);
  }
  if (!Number.isInteger(min) || min < -1_000_000_000 || min > 1_000_000_000) {
    throw new Error(`最小值越界，必须在 [-1,000,000,000, 1,000,000,000] 的整数之间。当前值: ${min}`);
  }
  if (!Number.isInteger(max) || max < -1_000_000_000 || max > 1_000_000_000) {
    throw new Error(`最大值越界，必须在 [-1,000,000,000, 1,000,000,000] 的整数之间。当前值: ${max}`);
  }
  if (min > max) {
    throw new Error(`最小值 (${min}) 不能大于最大值 (${max})。`);
  }
  if (!replacementCheck(n, min, max, true)) {
    // placeholder for range sanity
  }
}

function replacementCheck(n: number, min: number, max: number, replacement: boolean): boolean {
  if (!replacement && max - min + 1 < n) {
    throw new Error(`不重复抽样时，区间可选数量 (${max - min + 1}) 不能小于抽取个数 (${n})。`);
  }
  return true;
}

export async function generateSignedIntegers(
  n: number,
  min: number,
  max: number,
  replacement = true,
  options?: RandomRequestOptions
): Promise<SignedIntegersResponse> {
  validateIntegers(n, min, max);
  replacementCheck(n, min, max, replacement);

  if (options?.signal?.aborted) {
    throw new RequestAbortedError();
  }

  if (localDevPreferFallback && entropyFallbackAllowed) {
    const data = sampleSystemIntegers(n, min, max, replacement);
    return {
      ...buildSystemEntropyMeta('generateSignedIntegers', data, '本地测试模式默认使用系统熵降级'),
      data,
    };
  }

  try {
    const result = await postInvoke<number[]>(
      'generateSignedIntegers',
      {
        n,
        min,
        max,
        replacement,
        base: 10,
      },
      options
    );

    return {
      ...toSignedMeta(result),
      data: result.random.data.map((v) => Number(v)),
    };
  } catch (err) {
    if (isRequestAbortedError(err)) {
      throw err;
    }
    if (!entropyFallbackAllowed) {
      throw attachFallbackHint(err);
    }
    const reason = err instanceof Error ? err.message : String(err);
    const data = sampleSystemIntegers(n, min, max, replacement);
    return {
      ...buildSystemEntropyMeta('generateSignedIntegers', data, reason),
      data,
    };
  }
}

export async function generateSignedInteger(
  min: number,
  max: number,
  options?: RandomRequestOptions
): Promise<SignedIntegersResponse> {
  return generateSignedIntegers(1, min, max, true, options);
}

// ==========================================
// 2. 整数序列与体彩玩法（大乐透 / 七星彩）
// ==========================================

export const LOTTO_MIN_FRONT = 5;
export const LOTTO_MAX_FRONT = 18;
export const LOTTO_MIN_BACK = 2;
export const LOTTO_MAX_BACK = 12;
export const LOTTO_BASE_PRICE_YUAN = 2;
export const LOTTO_APPEND_PRICE_YUAN = 3;

export function combinations(n: number, k: number): number {
  if (!Number.isInteger(n) || !Number.isInteger(k) || k < 0 || n < 0 || k > n) {
    return 0;
  }
  if (k === 0 || k === n) return 1;
  const r = Math.min(k, n - k);
  let result = 1;
  for (let i = 1; i <= r; i++) {
    result = (result * (n - r + i)) / i;
  }
  return Math.round(result);
}

export function calculateLottoBetCount(frontCount: number, backCount: number): number {
  return combinations(frontCount, LOTTO_MIN_FRONT) * combinations(backCount, LOTTO_MIN_BACK);
}

export function isLottoCompound(frontCount: number, backCount: number): boolean {
  return frontCount > LOTTO_MIN_FRONT || backCount > LOTTO_MIN_BACK;
}

export interface LottoDrawSpec {
  frontCount: number;
  backCount: number;
  label?: string;
}

export interface LottoPackagePreset {
  id: string;
  name: string;
  priceYuan: number;
  totalBets: number;
  description: string;
  items: Array<{ frontCount: number; backCount: number; count: number }>;
}

export const LOTTO_PACKAGE_PRESETS: readonly LottoPackagePreset[] = [
  {
    id: '18',
    name: '18元体验套票',
    priceYuan: 18,
    totalBets: 9,
    description: '6注单式 + 1组 5+3 复式',
    items: [
      { frontCount: 5, backCount: 2, count: 6 },
      { frontCount: 5, backCount: 3, count: 1 },
    ],
  },
  {
    id: '28',
    name: '28元精选套票',
    priceYuan: 28,
    totalBets: 14,
    description: '8注单式 + 1组 6+2 复式',
    items: [
      { frontCount: 5, backCount: 2, count: 8 },
      { frontCount: 6, backCount: 2, count: 1 },
    ],
  },
  {
    id: '36',
    name: '36元后区套票',
    priceYuan: 36,
    totalBets: 18,
    description: '8注单式 + 1组 5+5 复式',
    items: [
      { frontCount: 5, backCount: 2, count: 8 },
      { frontCount: 5, backCount: 5, count: 1 },
    ],
  },
  {
    id: '58',
    name: '58元进阶套票',
    priceYuan: 58,
    totalBets: 29,
    description: '8注单式 + 1组 7+2 复式',
    items: [
      { frontCount: 5, backCount: 2, count: 8 },
      { frontCount: 7, backCount: 2, count: 1 },
    ],
  },
  {
    id: '66',
    name: '66元均衡套票',
    priceYuan: 66,
    totalBets: 33,
    description: '5注单式 + 1组 5+5 + 1组 6+3 复式',
    items: [
      { frontCount: 5, backCount: 2, count: 5 },
      { frontCount: 5, backCount: 5, count: 1 },
      { frontCount: 6, backCount: 3, count: 1 },
    ],
  },
  {
    id: '88',
    name: '88元豪华套票',
    priceYuan: 88,
    totalBets: 44,
    description: '5注单式 + 1组 7+2 + 1组 6+3 复式',
    items: [
      { frontCount: 5, backCount: 2, count: 5 },
      { frontCount: 7, backCount: 2, count: 1 },
      { frontCount: 6, backCount: 3, count: 1 },
    ],
  },
];

export function validateSequences(n: number): void {
  if (!Number.isInteger(n) || n < 1 || n > 1_000) {
    throw new Error(`序列数量 n 越界，必须在 [1, 1000] 之间。当前值: ${n}`);
  }
}

export async function generateSignedIntegerSequences(
  n: number,
  length: number | number[],
  min: number | number[],
  max: number | number[],
  replacement?: boolean | boolean[],
  options?: RandomRequestOptions
): Promise<SignedSequencesResponse> {
  validateSequences(n);

  if (options?.signal?.aborted) {
    throw new RequestAbortedError();
  }

  if (localDevPreferFallback && entropyFallbackAllowed) {
    const data = sampleSystemIntegerSequences(n, length, min, max, replacement);
    return {
      ...buildSystemEntropyMeta(
        'generateSignedIntegerSequences',
        data,
        '本地测试模式默认使用系统熵降级'
      ),
      data,
    };
  }

  const params: Record<string, unknown> = { n, length, min, max };
  if (replacement !== undefined) {
    params.replacement = replacement;
  }

  try {
    const result = await postInvoke<number[][]>('generateSignedIntegerSequences', params, options);
    return {
      ...toSignedMeta(result),
      data: result.random.data.map((row) => row.map((v) => Number(v))),
    };
  } catch (err) {
    if (isRequestAbortedError(err)) {
      throw err;
    }
    if (!entropyFallbackAllowed) {
      throw attachFallbackHint(err);
    }
    const reason = err instanceof Error ? err.message : String(err);
    const data = sampleSystemIntegerSequences(n, length, min, max, replacement);
    return {
      ...buildSystemEntropyMeta('generateSignedIntegerSequences', data, reason),
      data,
    };
  }
}

/** 超级大乐透单注：n=2，前区 5 个 1–35 不重复 + 后区 2 个 1–12 不重复 */
export async function generateSignedLotto(
  options?: RandomRequestOptions
): Promise<SignedSequencesResponse> {
  return generateSignedIntegerSequences(2, [5, 2], [1, 1], [35, 12], [false, false], options);
}

/** 超级大乐透批量/复式/套票：单次 generateSignedIntegerSequences 调用打包所有规格（n = specs.length * 2） */
export async function generateSignedLottoSpecs(
  specs: readonly LottoDrawSpec[],
  options?: RandomRequestOptions
): Promise<{
  resp: SignedSequencesResponse;
  draws: Array<{ front: number[]; back: number[]; betCount: number; label?: string }>;
}> {
  if (specs.length === 0) {
    throw new Error('大乐透生成方案不能为空。');
  }
  if (specs.length > 30) {
    throw new Error(`单次最多生成 30 组大乐透号码（当前 ${specs.length} 组）。`);
  }

  const lengths: number[] = [];
  const mins: number[] = [];
  const maxs: number[] = [];
  const replacements: boolean[] = [];

  for (const spec of specs) {
    if (
      !Number.isInteger(spec.frontCount) ||
      spec.frontCount < LOTTO_MIN_FRONT ||
      spec.frontCount > LOTTO_MAX_FRONT
    ) {
      throw new Error(
        `大乐透前区号码数量须为 ${LOTTO_MIN_FRONT}–${LOTTO_MAX_FRONT} 之间的整数。`
      );
    }
    if (
      !Number.isInteger(spec.backCount) ||
      spec.backCount < LOTTO_MIN_BACK ||
      spec.backCount > LOTTO_MAX_BACK
    ) {
      throw new Error(
        `大乐透后区号码数量须为 ${LOTTO_MIN_BACK}–${LOTTO_MAX_BACK} 之间的整数。`
      );
    }
    lengths.push(spec.frontCount, spec.backCount);
    mins.push(1, 1);
    maxs.push(35, 12);
    replacements.push(false, false);
  }

  const resp = await generateSignedIntegerSequences(
    specs.length * 2,
    lengths,
    mins,
    maxs,
    replacements,
    options
  );

  const draws = specs.map((spec, idx) => {
    const front = [...(resp.data[idx * 2] ?? [])].sort((a, b) => a - b);
    const back = [...(resp.data[idx * 2 + 1] ?? [])].sort((a, b) => a - b);
    return {
      front,
      back,
      betCount: calculateLottoBetCount(spec.frontCount, spec.backCount),
      ...(spec.label !== undefined ? { label: spec.label } : {}),
    };
  });

  return { resp, draws };
}

/** 七星彩单注：n=2，前区 6 位 0–9 可重复保序 + 后区 1 个 0–14 */
export async function generateSignedQixing(
  options?: RandomRequestOptions
): Promise<SignedSequencesResponse> {
  return generateSignedIntegerSequences(2, [6, 1], [0, 0], [9, 14], [true, true], options);
}

/** 七星彩批量多注：单次 generateSignedIntegerSequences 调用打包 count (1..20) 注（n = count * 2） */
export async function generateSignedQixingBatch(
  count: number,
  options?: RandomRequestOptions
): Promise<{
  resp: SignedSequencesResponse;
  draws: Array<{ front: number[]; back: number[] }>;
}> {
  if (!Number.isInteger(count) || count < 1 || count > 20) {
    throw new Error(`七星彩批量注数须为 1–20 之间的整数（当前 ${count}）。`);
  }

  const lengths: number[] = [];
  const mins: number[] = [];
  const maxs: number[] = [];
  const replacements: boolean[] = [];

  for (let i = 0; i < count; i++) {
    lengths.push(6, 1);
    mins.push(0, 0);
    maxs.push(9, 14);
    replacements.push(true, true);
  }

  const resp = await generateSignedIntegerSequences(
    count * 2,
    lengths,
    mins,
    maxs,
    replacements,
    options
  );

  const draws = Array.from({ length: count }, (_, idx) => ({
    front: [...(resp.data[idx * 2] ?? [])],
    back: [...(resp.data[idx * 2 + 1] ?? [])],
  }));

  return { resp, draws };
}

export function lottoBalls(data: number[][]): { front: number[]; back: number[] } {
  const front = [...(data[0] ?? [])].sort((a, b) => a - b);
  const back = [...(data[1] ?? [])].sort((a, b) => a - b);
  return { front, back };
}

export function qixingBalls(data: number[][]): { front: number[]; back: number[] } {
  const front = [...(data[0] ?? [])];
  const back = [...(data[1] ?? [])];
  return { front, back };
}

// ==========================================
// 3. 拟真彩票分组、自选校验与格式化
// ==========================================

export type LotteryKind = 'lotto' | 'qixing';

export const LOTTERY_KINDS: readonly LotteryKind[] = ['lotto', 'qixing'] as const;

export function lotteryKindLabel(kind: LotteryKind): string {
  return kind === 'lotto' ? '超级大乐透' : '七星彩';
}

export function lotteryKindTitle(kind: LotteryKind): string {
  return kind === 'lotto' ? '中国体育彩票 · 超级大乐透' : '中国体育彩票 · 七星彩';
}

export interface TicketEntry {
  id: string;
  kind: LotteryKind;
  front: number[];
  back: number[];
  manual: boolean;
  /** 是否由系统熵降级生成（无大气随机数字签名） */
  fallback?: boolean;
  /** 该条目包含的注数（复式 > 1，单式缺省为 1） */
  betCount?: number;
  /** 所属套票标签 */
  packageTag?: string;
  /** 是否追加投注（大乐透 3 元/注） */
  append?: boolean;
  seqNumber?: number;
  serialNumber?: number;
  completionTime?: string;
  signature?: string;
}

export function getTicketEntryBetCount(entry: TicketEntry): number {
  if (typeof entry.betCount === 'number' && Number.isFinite(entry.betCount) && entry.betCount >= 1) {
    return Math.round(entry.betCount);
  }
  if (entry.kind === 'lotto') {
    const computed = calculateLottoBetCount(entry.front.length, entry.back.length);
    return computed >= 1 ? computed : 1;
  }
  return 1;
}

export function countTicketPageBets(entries: readonly TicketEntry[]): number {
  return entries.reduce((sum, e) => sum + getTicketEntryBetCount(e), 0);
}

export interface TicketPage {
  kind: LotteryKind;
  entries: TicketEntry[];
}

export function groupTicketPages(entries: readonly TicketEntry[]): TicketPage[] {
  const pages: TicketPage[] = [];
  for (const kind of LOTTERY_KINDS) {
    const matched = entries.filter((e) => e.kind === kind);
    if (matched.length > 0) {
      pages.push({ kind, entries: matched });
    }
  }
  return pages;
}

export function validateCustomLotto(
  front: readonly number[],
  back: readonly number[],
  allowCompound = false
): { front: number[]; back: number[] } {
  if (!allowCompound) {
    if (front.length !== LOTTO_MIN_FRONT) {
      throw new Error('超级大乐透前区需选择 5 个号码。');
    }
    if (back.length !== LOTTO_MIN_BACK) {
      throw new Error('超级大乐透后区需选择 2 个号码。');
    }
  } else {
    if (front.length < LOTTO_MIN_FRONT || front.length > LOTTO_MAX_FRONT) {
      throw new Error(`超级大乐透复式前区需选择 ${LOTTO_MIN_FRONT}–${LOTTO_MAX_FRONT} 个号码。`);
    }
    if (back.length < LOTTO_MIN_BACK || back.length > LOTTO_MAX_BACK) {
      throw new Error(`超级大乐透复式后区需选择 ${LOTTO_MIN_BACK}–${LOTTO_MAX_BACK} 个号码。`);
    }
  }
  const f = [...front].sort((a, b) => a - b);
  const b = [...back].sort((a, b) => a - b);
  if (f.some((n) => !Number.isInteger(n) || n < 1 || n > 35) || new Set(f).size !== f.length) {
    throw new Error('前区号码须为 1–35 之间的整数且不可重复。');
  }
  if (b.some((n) => !Number.isInteger(n) || n < 1 || n > 12) || new Set(b).size !== b.length) {
    throw new Error('后区号码须为 1–12 之间的整数且不可重复。');
  }
  return { front: f, back: b };
}

export function validateCustomQixing(front: readonly number[], back: readonly number[]): { front: number[]; back: number[] } {
  if (front.length !== 6) {
    throw new Error('七星彩前区需选择 6 位号码。');
  }
  if (back.length !== 1) {
    throw new Error('七星彩后区需选择 1 个号码。');
  }
  if (front.some((n) => !Number.isInteger(n) || n < 0 || n > 9)) {
    throw new Error('七星彩前区每位号码须在 0–9 之间。');
  }
  if (back.some((n) => !Number.isInteger(n) || n < 0 || n > 14)) {
    throw new Error('七星彩后区号码须在 0–14 之间。');
  }
  return { front: [...front], back: [...back] };
}

export function formatTicketNumber(n: number, kind: LotteryKind): string {
  return kind === 'lotto' ? String(n).padStart(2, '0') : String(n);
}

export interface TicketSourceSummary {
  atmosphericCount: number;
  fallbackCount: number;
  manualCount: number;
  summaryText: string;
  stampText: string;
  footerTag: string;
}

export function summarizeTicketSources(entries: readonly TicketEntry[]): TicketSourceSummary {
  let atmosphericCount = 0;
  let fallbackCount = 0;
  let manualCount = 0;
  for (const e of entries) {
    const count = getTicketEntryBetCount(e);
    if (e.manual) manualCount += count;
    else if (e.fallback) fallbackCount += count;
    else atmosphericCount += count;
  }
  const parts: string[] = [];
  if (atmosphericCount > 0 || fallbackCount === 0) parts.push(`大气随机 ${atmosphericCount} 注`);
  if (fallbackCount > 0) parts.push(`系统熵降级 ${fallbackCount} 注`);
  parts.push(`自选 ${manualCount} 注`);

  let stampText = '自选纪念票';
  let footerTag = 'MANUAL SELF-PICK TICKET';
  if (atmosphericCount > 0 && fallbackCount === 0) {
    stampText = '大气随机票';
    footerTag = 'ATMOSPHERIC RANDOM';
  } else if (fallbackCount > 0 && atmosphericCount === 0) {
    stampText = '系统熵降级';
    footerTag = 'SYSTEM ENTROPY FALLBACK';
  } else if (atmosphericCount > 0 && fallbackCount > 0) {
    stampText = '混合来源票';
    footerTag = 'ATMOSPHERIC + SYSTEM ENTROPY';
  }

  return {
    atmosphericCount,
    fallbackCount,
    manualCount,
    summaryText: parts.join(' · '),
    stampText,
    footerTag,
  };
}

export function formatTicketPageText(page: TicketPage): string {
  const fmt = (nums: number[]) => nums.map((n) => formatTicketNumber(n, page.kind)).join(' ');
  const totalBets = countTicketPageBets(page.entries);
  const lines = [`${lotteryKindTitle(page.kind)}（共 ${totalBets} 注）`];
  page.entries.forEach((e, idx) => {
    const betCount = getTicketEntryBetCount(e);
    const compoundTag =
      page.kind === 'lotto' && isLottoCompound(e.front.length, e.back.length)
        ? `复式${e.front.length}+${e.back.length}·${betCount}注`
        : '';
    const pkgTag = e.packageTag ?? '';
    const appendTag = e.append ? '追加' : '';
    const sourceTag = e.manual
      ? '手动自选'
      : e.fallback
        ? '系统熵降级'
        : `大气随机#${e.serialNumber ?? e.seqNumber ?? idx + 1}`;
    const tag = [pkgTag, compoundTag, appendTag, sourceTag].filter(Boolean).join(' · ');
    const numIdx = String(idx + 1).padStart(2, '0');
    lines.push(`${numIdx}. ${fmt(e.front)} + ${fmt(e.back)} [${tag}]`);
  });
  return lines.join('\n');
}

// ==========================================
// 4. 趣味游戏纯逻辑（骰子 / 硬币 / 转盘 / 抽卡 / 手指）
// ==========================================

export function formatDiceResult(rolls: readonly number[]): string {
  if (rolls.length === 0) return '?';
  if (rolls.length === 1) return `${rolls[0]} 点`;
  const sum = rolls.reduce((acc, v) => acc + v, 0);
  return `${rolls.join(' · ')}（合计 ${sum} 点）`;
}

export function formatCoinResult(flips: readonly number[]): string {
  if (flips.length === 0) return '?';
  if (flips.length === 1) return flips[0] === 1 ? '正面' : '反面';
  const heads = flips.filter((v) => v === 1).length;
  const tails = flips.length - heads;
  const list = flips.map((v) => (v === 1 ? '正' : '反')).join(' · ');
  return `${list}（正 ${heads} / 反 ${tails}）`;
}

export interface WheelOption {
  id: string;
  label: string;
  weight: number;
}

export interface WheelSlice {
  optionIndex: number;
  label: string;
  startDeg: number;
  endDeg: number;
}

export function validateWheelOptions(options: readonly WheelOption[]): WheelOption[] {
  const cleaned = options
    .map((o) => ({
      id: o.id,
      label: o.label.trim(),
      weight: Math.min(10, Math.max(1, Math.round(o.weight || 1))),
    }))
    .filter((o) => o.label.length > 0);

  if (cleaned.length < 2) {
    throw new Error('转盘至少需要 2 个非空选项。');
  }
  if (cleaned.length > 12) {
    throw new Error(`转盘最多支持 12 个选项，当前有 ${cleaned.length} 项。`);
  }
  return cleaned;
}

export function wheelRepeatFactor(optionCount: number): number {
  if (optionCount <= 0) return 0;
  if (optionCount >= 5) return 1;
  return Math.ceil(5 / optionCount);
}

export function buildWheelSlices(options: readonly WheelOption[]): WheelSlice[] {
  const repeat = wheelRepeatFactor(options.length);
  if (repeat === 0) return [];
  const cycleWeight = options.reduce((acc, o) => acc + Math.min(10, Math.max(1, o.weight)), 0);
  if (cycleWeight <= 0) return [];

  const totalWeight = cycleWeight * repeat;
  const slices: WheelSlice[] = [];
  let cursor = 0;

  for (let r = 0; r < repeat; r++) {
    options.forEach((opt, optionIndex) => {
      const w = Math.min(10, Math.max(1, opt.weight));
      const span = (360 * w) / totalWeight;
      slices.push({
        optionIndex,
        label: opt.label,
        startDeg: cursor,
        endDeg: cursor + span,
      });
      cursor += span;
    });
  }
  return slices;
}

export function pickWeightedOption(options: readonly WheelOption[], ticket: number): number {
  if (options.length === 0) return 0;
  let acc = 0;
  for (let idx = 0; idx < options.length; idx++) {
    acc += Math.min(10, Math.max(1, options[idx].weight));
    if (ticket < acc) return idx;
  }
  return options.length - 1;
}

export function formatWeightPercent(weight: number, totalWeight: number): string {
  if (totalWeight <= 0 || weight <= 0) return '0%';
  const pct = (weight * 100) / totalWeight;
  if (Math.abs(pct - Math.round(pct)) < 0.05) {
    return `${Math.round(pct)}%`;
  }
  return `${pct.toFixed(1)}%`;
}

function posMod(n: number, m: number): number {
  return ((n % m) + m) % m;
}

export function wheelTargetAngleForSlice(prevAngle: number, slice: WheelSlice): number {
  const centerDeg = (slice.startDeg + slice.endDeg) * 0.5;
  const targetMod = posMod(360 - centerDeg, 360);
  const currentMod = posMod(prevAngle, 360);
  const delta = posMod(targetMod - currentMod, 360);
  return prevAngle + 5 * 360 + delta;
}

export function applyCardOrder(options: readonly string[], indices: readonly number[]): string[] {
  const n = options.length;
  const used = new Array<boolean>(n).fill(false);
  const result: string[] = [];

  for (const raw of indices) {
    if (Number.isInteger(raw) && raw >= 0 && raw < n && !used[raw]) {
      used[raw] = true;
      result.push(options[raw]);
    }
  }
  for (let i = 0; i < n; i++) {
    if (!used[i]) {
      result.push(options[i]);
    }
  }
  return result;
}

export interface FingerJumpStep {
  fingerIndex: number;
  delayMs: number;
}

export function buildFingerJumpSteps(
  count: number,
  currentIdx: number,
  winnerIdx: number
): FingerJumpStep[] {
  if (count <= 0) return [];
  const cur = posMod(currentIdx, count);
  const win = posMod(winnerIdx, count);
  if (count === 1) {
    return [{ fingerIndex: 0, delayMs: 180 }];
  }
  let totalSteps = (win + count - cur) % count;
  if (totalSteps === 0) {
    totalSteps = count;
  }
  while (totalSteps < 8) {
    totalSteps += count;
  }
  const denom = Math.max(1, totalSteps - 1);
  const steps: FingerJumpStep[] = [];
  for (let step = 1; step <= totalSteps; step++) {
    const fingerIndex = (cur + step) % count;
    const t = (step - 1) / denom;
    const delayMs = 95 + Math.round(225 * t * t);
    steps.push({ fingerIndex, delayMs });
  }
  return steps;
}
