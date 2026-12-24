// RANDOM.ORG Signed API (Release 4) 同源代理客户端与全站真随机纯逻辑
// 严禁在此文件或任何业务组件中使用 Math.random / crypto.getRandomValues 决定随机结果。

const API_ENDPOINT = '/api/random';
const REQUEST_TIMEOUT_MS = 25_000;
const FRONTEND_RETRY_DELAY_MS = 600;

export interface SignedMeta {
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

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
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

async function postInvoke<D>(method: string, params: Record<string, unknown>): Promise<SignedRpcResult<D>> {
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
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    try {
      const res = await fetch(API_ENDPOINT, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          accept: 'application/json',
        },
        body: payload,
        signal: controller.signal,
      });
      clearTimeout(timer);

      const text = await res.text();
      if (attempt + 1 < maxAttempts && isRetryableStatus(res.status)) {
        lastStatus = res.status;
        lastText = text;
        await sleep(FRONTEND_RETRY_DELAY_MS);
        continue;
      }

      lastStatus = res.status;
      lastText = text;
      break;
    } catch (err) {
      clearTimeout(timer);
      const name = err instanceof Error ? err.name : '';
      const msg = err instanceof Error ? err.message : String(err);
      const isAbort = name === 'AbortError' || msg.toLowerCase().includes('aborted') || msg.toLowerCase().includes('timeout');

      if (isAbort) {
        throw new Error('网络请求超时（25 秒未响应）。请检查网络连接后重试。');
      }
      if (attempt + 1 < maxAttempts && isRetryableNetworkMessage(msg)) {
        await sleep(FRONTEND_RETRY_DELAY_MS);
        continue;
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
  replacement = true
): Promise<SignedIntegersResponse> {
  validateIntegers(n, min, max);
  replacementCheck(n, min, max, replacement);

  const result = await postInvoke<number[]>('generateSignedIntegers', {
    n,
    min,
    max,
    replacement,
    base: 10,
  });

  return {
    ...toSignedMeta(result),
    data: result.random.data.map((v) => Number(v)),
  };
}

export async function generateSignedInteger(min: number, max: number): Promise<SignedIntegersResponse> {
  return generateSignedIntegers(1, min, max, true);
}

// ==========================================
// 2. 整数序列与体彩玩法（大乐透 / 七星彩）
// ==========================================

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
  replacement?: boolean | boolean[]
): Promise<SignedSequencesResponse> {
  validateSequences(n);
  const params: Record<string, unknown> = { n, length, min, max };
  if (replacement !== undefined) {
    params.replacement = replacement;
  }
  const result = await postInvoke<number[][]>('generateSignedIntegerSequences', params);
  return {
    ...toSignedMeta(result),
    data: result.random.data.map((row) => row.map((v) => Number(v))),
  };
}

/** 超级大乐透单注：n=2，前区 5 个 1–35 不重复 + 后区 2 个 1–12 不重复 */
export async function generateSignedLotto(): Promise<SignedSequencesResponse> {
  return generateSignedIntegerSequences(2, [5, 2], [1, 1], [35, 12], [false, false]);
}

/** 七星彩单注：n=2，前区 6 位 0–9 可重复保序 + 后区 1 个 0–14 */
export async function generateSignedQixing(): Promise<SignedSequencesResponse> {
  return generateSignedIntegerSequences(2, [6, 1], [0, 0], [9, 14], [true, true]);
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
  seqNumber?: number;
  serialNumber?: number;
  completionTime?: string;
  signature?: string;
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

export function validateCustomLotto(front: readonly number[], back: readonly number[]): { front: number[]; back: number[] } {
  if (front.length !== 5) {
    throw new Error('超级大乐透前区需选择 5 个号码。');
  }
  if (back.length !== 2) {
    throw new Error('超级大乐透后区需选择 2 个号码。');
  }
  const f = [...front].sort((a, b) => a - b);
  const b = [...back].sort((a, b) => a - b);
  if (f.some((n) => !Number.isInteger(n) || n < 1 || n > 35) || new Set(f).size !== 5) {
    throw new Error('前区号码须为 1–35 之间的整数且不可重复。');
  }
  if (b.some((n) => !Number.isInteger(n) || n < 1 || n > 12) || new Set(b).size !== 2) {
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

export function formatTicketPageText(page: TicketPage): string {
  const fmt = (nums: number[]) => nums.map((n) => formatTicketNumber(n, page.kind)).join(' ');
  const lines = [`${lotteryKindTitle(page.kind)}（共 ${page.entries.length} 注）`];
  page.entries.forEach((e, idx) => {
    const tag = e.manual ? '手动自选' : `真随机#${e.serialNumber ?? e.seqNumber ?? idx + 1}`;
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
