import { getOracleSystemMeta } from '../data/oracleSystems';
import type { OracleLot, OracleSystemDataset, OracleSystemId } from './oracleTypes';

export const ORACLE_DATA_VERSION = '2.6.0';

export const ORACLE_LOAD_TIMEOUT_MS = 15000;

const datasetCache = new Map<OracleSystemId, OracleSystemDataset>();
const inFlightCache = new Map<OracleSystemId, Promise<OracleSystemDataset>>();

function isAbortError(err: unknown): boolean {
  return (
    (err instanceof DOMException && err.name === 'AbortError') ||
    (err instanceof Error && err.name === 'AbortError')
  );
}

type FetchParseResult =
  | { ok: true; data: unknown }
  | { ok: false; retryable: boolean; error: Error };

async function fetchAndParseDataset(
  baseUrl: string,
  systemName: string,
  bypassCache: boolean
): Promise<FetchParseResult> {
  const requestUrl = bypassCache ? `${baseUrl}&_r=${Date.now()}` : baseUrl;
  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, ORACLE_LOAD_TIMEOUT_MS);

  try {
    let response: Response;
    try {
      const init: RequestInit = bypassCache
        ? {
            signal: controller.signal,
            headers: { Accept: 'application/json' },
            cache: 'reload',
          }
        : {
            signal: controller.signal,
            headers: { Accept: 'application/json' },
          };
      response = await fetch(requestUrl, init);
    } catch (err) {
      if (timedOut || isAbortError(err)) {
        return {
          ok: false,
          retryable: false,
          error: new Error(
            `加载「${systemName}」超时（超过 ${ORACLE_LOAD_TIMEOUT_MS / 1000} 秒），请检查网络后重试。`
          ),
        };
      }
      return {
        ok: false,
        retryable: false,
        error: new Error(`网络连接异常，暂时无法加载「${systemName}」签文，请确认联网后重试。`),
      };
    }

    if (!response.ok) {
      if (response.status === 404) {
        return {
          ok: false,
          retryable: false,
          error: new Error(`未找到「${systemName}」签文文件（404），请刷新页面或稍后再试。`),
        };
      }
      return {
        ok: false,
        retryable: false,
        error: new Error(`加载「${systemName}」签文失败（HTTP ${response.status}），请稍后重试。`),
      };
    }

    let rawText: string;
    try {
      rawText = await response.text();
    } catch (err) {
      if (timedOut || isAbortError(err)) {
        return {
          ok: false,
          retryable: false,
          error: new Error(
            `加载「${systemName}」超时（超过 ${ORACLE_LOAD_TIMEOUT_MS / 1000} 秒），请检查网络后重试。`
          ),
        };
      }
      return {
        ok: false,
        retryable: false,
        error: new Error(`网络连接中断，读取「${systemName}」签文失败，请稍后重试。`),
      };
    }

    const cleaned = rawText.charCodeAt(0) === 0xfeff ? rawText.slice(1) : rawText;
    const trimmed = cleaned.trim();
    const contentType = response.headers.get('content-type')?.toLowerCase() ?? '';
    const looksLikeHtml =
      contentType.includes('text/html') ||
      trimmed.startsWith('<!') ||
      trimmed.toLowerCase().startsWith('<html');

    if (looksLikeHtml) {
      return {
        ok: false,
        retryable: true,
        error: new Error(
          `「${systemName}」签文资源返回了 HTML 页面而非 JSON，可能是缓存过期或资源未就绪，请刷新重试。`
        ),
      };
    }

    if (trimmed.length === 0) {
      return {
        ok: false,
        retryable: true,
        error: new Error(`「${systemName}」签文数据为空，请检查网络后重试。`),
      };
    }

    try {
      return { ok: true, data: JSON.parse(trimmed) };
    } catch (err) {
      const reason = err instanceof Error ? err.message : '语法错误';
      return {
        ok: false,
        retryable: true,
        error: new Error(
          `「${systemName}」签文数据格式异常：JSON 解析失败（${trimmed.length} 字符，${reason}），请刷新重试。`
        ),
      };
    }
  } finally {
    clearTimeout(timer);
  }
}

function validateDataset(
  raw: unknown,
  expectedSystemId: OracleSystemId,
  expectedTotalLots: number
): OracleSystemDataset {
  if (!raw || typeof raw !== 'object') {
    throw new Error('签文数据格式异常：返回内容不是有效对象，请稍后重试。');
  }

  const candidate = raw as Partial<OracleSystemDataset>;
  if (candidate.systemId !== expectedSystemId) {
    throw new Error(
      `签文数据格式异常：体系不匹配（期望 ${expectedSystemId}，实际 ${String(candidate.systemId)}）。`
    );
  }
  if (typeof candidate.version !== 'string' || candidate.version.trim().length === 0) {
    throw new Error('签文数据格式异常：缺少版本号信息。');
  }
  if (!Array.isArray(candidate.lots)) {
    throw new Error('签文数据格式异常：签文列表缺失。');
  }
  if (candidate.totalLots !== expectedTotalLots || candidate.lots.length !== expectedTotalLots) {
    throw new Error(
      `签文数据格式异常：签数不符（期望 ${expectedTotalLots} 签，实际 ${candidate.lots.length} 签）。`
    );
  }

  for (let i = 0; i < candidate.lots.length; i++) {
    const lot = candidate.lots[i];
    if (!lot || typeof lot !== 'object' || lot.id !== i + 1 || lot.systemId !== expectedSystemId) {
      throw new Error(`签文数据格式异常：第 ${i + 1} 签编号或归属有误。`);
    }
  }

  return candidate as OracleSystemDataset;
}

export async function loadOracleDataset(
  systemId: OracleSystemId
): Promise<OracleSystemDataset> {
  const cached = datasetCache.get(systemId);
  if (cached) return cached;

  const existing = inFlightCache.get(systemId);
  if (existing) return existing;

  const meta = getOracleSystemMeta(systemId);
  const url = `/data/oracles/${systemId}.json?v=${encodeURIComponent(ORACLE_DATA_VERSION)}`;

  const task = (async (): Promise<OracleSystemDataset> => {
    try {
      let attempt = await fetchAndParseDataset(url, meta.name, false);
      if (!attempt.ok && attempt.retryable) {
        // 首次解析/空体/HTML 响应失败时，绕过浏览器与边缘缓存自动重试一次以自愈脏缓存
        attempt = await fetchAndParseDataset(url, meta.name, true);
      }
      if (!attempt.ok) {
        throw attempt.error;
      }

      const validated = validateDataset(attempt.data, systemId, meta.totalLots);
      datasetCache.set(systemId, validated);
      return validated;
    } finally {
      inFlightCache.delete(systemId);
    }
  })();

  inFlightCache.set(systemId, task);
  return task;
}

export async function loadOracleLot(
  systemId: OracleSystemId,
  lotNo: number
): Promise<OracleLot> {
  const meta = getOracleSystemMeta(systemId);
  if (!Number.isInteger(lotNo) || lotNo < 1 || lotNo > meta.totalLots) {
    throw new Error(`无效签号：「${meta.name}」有效范围为 1–${meta.totalLots}。`);
  }

  const dataset = await loadOracleDataset(systemId);
  const lot = dataset.lots[lotNo - 1];
  if (!lot) {
    throw new Error(`未找到「${meta.name}」第 ${lotNo} 签。`);
  }
  return lot;
}

export function getCachedOracleDataset(
  systemId: OracleSystemId
): OracleSystemDataset | null {
  return datasetCache.get(systemId) ?? null;
}

export function getCachedOracleLot(
  systemId: OracleSystemId,
  lotNo: number
): OracleLot | null {
  const dataset = datasetCache.get(systemId);
  if (!dataset || !Number.isInteger(lotNo) || lotNo < 1 || lotNo > dataset.totalLots) {
    return null;
  }
  return dataset.lots[lotNo - 1] ?? null;
}

export function preloadOracleSystem(systemId: OracleSystemId): void {
  if (datasetCache.has(systemId) || inFlightCache.has(systemId)) {
    return;
  }
  void loadOracleDataset(systemId).catch(() => {
    // 预加载静默失败，正式请求时会重新触发并提示中文错误
  });
}

export function clearOracleLoaderCache(): void {
  datasetCache.clear();
  inFlightCache.clear();
}
