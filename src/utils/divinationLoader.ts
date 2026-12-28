import type {
  DivinationDeckId,
  LenormandDataset,
  TarotDataset,
} from './divinationTypes';

export const DIVINATION_DATA_VERSION = '2.8.0';
export const DIVINATION_LOAD_TIMEOUT_MS = 15000;

type DatasetMap = {
  tarot: TarotDataset;
  lenormand: LenormandDataset;
};

const DECK_LABELS: Record<DivinationDeckId, string> = {
  tarot: '塔罗牌',
  lenormand: '雷诺曼卡',
};

const DECK_TOTAL_CARDS: Record<DivinationDeckId, number> = {
  tarot: 78,
  lenormand: 36,
};

const DECK_FIRST_ID: Record<DivinationDeckId, number> = {
  tarot: 0,
  lenormand: 1,
};

const datasetCache = new Map<DivinationDeckId, TarotDataset | LenormandDataset>();
const inFlightCache = new Map<DivinationDeckId, Promise<TarotDataset | LenormandDataset>>();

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
  deckName: string,
  bypassCache: boolean
): Promise<FetchParseResult> {
  const requestUrl = bypassCache ? `${baseUrl}&_r=${Date.now()}` : baseUrl;
  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, DIVINATION_LOAD_TIMEOUT_MS);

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
            `加载「${deckName}」超时（超过 ${DIVINATION_LOAD_TIMEOUT_MS / 1000} 秒），请检查网络后重试。`
          ),
        };
      }
      return {
        ok: false,
        retryable: false,
        error: new Error(`网络连接异常，暂时无法加载「${deckName}」牌义数据，请确认联网后重试。`),
      };
    }

    if (!response.ok) {
      if (response.status === 404) {
        return {
          ok: false,
          retryable: false,
          error: new Error(`未找到「${deckName}」牌义文件（404），请刷新页面或稍后再试。`),
        };
      }
      return {
        ok: false,
        retryable: false,
        error: new Error(`加载「${deckName}」牌义失败（HTTP ${response.status}），请稍后重试。`),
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
            `加载「${deckName}」超时（超过 ${DIVINATION_LOAD_TIMEOUT_MS / 1000} 秒），请检查网络后重试。`
          ),
        };
      }
      return {
        ok: false,
        retryable: false,
        error: new Error(`网络连接中断，读取「${deckName}」牌义失败，请稍后重试。`),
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
          `「${deckName}」牌义资源返回了 HTML 页面而非 JSON，可能是缓存过期或资源未就绪，请刷新重试。`
        ),
      };
    }

    if (trimmed.length === 0) {
      return {
        ok: false,
        retryable: true,
        error: new Error(`「${deckName}」牌义数据为空，请检查网络后重试。`),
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
          `「${deckName}」牌义数据格式异常：JSON 解析失败（${trimmed.length} 字符，${reason}），请刷新重试。`
        ),
      };
    }
  } finally {
    clearTimeout(timer);
  }
}

function validateDeckDataset<K extends DivinationDeckId>(
  raw: unknown,
  deckId: K
): DatasetMap[K] {
  const deckName = DECK_LABELS[deckId];
  const expectedTotal = DECK_TOTAL_CARDS[deckId];
  const firstId = DECK_FIRST_ID[deckId];

  if (!raw || typeof raw !== 'object') {
    throw new Error(`「${deckName}」数据格式异常：返回内容不是有效对象。`);
  }

  const candidate = raw as {
    deckId?: unknown;
    version?: unknown;
    totalCards?: unknown;
    cards?: unknown;
  };

  if (candidate.deckId !== deckId) {
    throw new Error(
      `「${deckName}」数据格式异常：牌组标识不匹配（期望 ${deckId}，实际 ${String(candidate.deckId)}）。`
    );
  }
  if (typeof candidate.version !== 'string' || candidate.version.trim().length === 0) {
    throw new Error(`「${deckName}」数据格式异常：缺少版本号信息。`);
  }
  if (!Array.isArray(candidate.cards)) {
    throw new Error(`「${deckName}」数据格式异常：cards 数组缺失。`);
  }
  if (candidate.totalCards !== expectedTotal || candidate.cards.length !== expectedTotal) {
    throw new Error(
      `「${deckName}」数据格式异常：牌数不符（期望 ${expectedTotal} 张，实际 ${candidate.cards.length} 张）。`
    );
  }

  for (let i = 0; i < candidate.cards.length; i++) {
    const card = candidate.cards[i] as { id?: unknown } | null;
    if (!card || typeof card !== 'object' || card.id !== firstId + i) {
      throw new Error(
        `「${deckName}」数据格式异常：索引 ${i} 的卡牌编号有误（期望 ${firstId + i}）。`
      );
    }
  }

  return candidate as DatasetMap[K];
}

async function loadDataset<K extends DivinationDeckId>(deckId: K): Promise<DatasetMap[K]> {
  const cached = datasetCache.get(deckId);
  if (cached) {
    return cached as DatasetMap[K];
  }

  const existing = inFlightCache.get(deckId);
  if (existing) {
    return existing as Promise<DatasetMap[K]>;
  }

  const deckName = DECK_LABELS[deckId];
  const url = `/data/divination/${deckId}.json?v=${encodeURIComponent(DIVINATION_DATA_VERSION)}`;

  const task = (async (): Promise<DatasetMap[K]> => {
    try {
      let attempt = await fetchAndParseDataset(url, deckName, false);
      if (!attempt.ok && attempt.retryable) {
        attempt = await fetchAndParseDataset(url, deckName, true);
      }
      if (!attempt.ok) {
        throw attempt.error;
      }

      const validated = validateDeckDataset(attempt.data, deckId);
      datasetCache.set(deckId, validated);
      return validated;
    } finally {
      inFlightCache.delete(deckId);
    }
  })();

  inFlightCache.set(deckId, task);
  return task;
}

export async function loadTarotDataset(): Promise<TarotDataset> {
  return loadDataset('tarot');
}

export async function loadLenormandDataset(): Promise<LenormandDataset> {
  return loadDataset('lenormand');
}

export function prefetchDivinationDataset(deckId: DivinationDeckId): void {
  if (datasetCache.has(deckId) || inFlightCache.has(deckId)) {
    return;
  }
  void loadDataset(deckId).catch(() => {
    // 预加载静默失败，正式打开解牌时再重试并展示中文错误
  });
}

export function getCachedTarotDataset(): TarotDataset | null {
  return (datasetCache.get('tarot') as TarotDataset | undefined) ?? null;
}

export function getCachedLenormandDataset(): LenormandDataset | null {
  return (datasetCache.get('lenormand') as LenormandDataset | undefined) ?? null;
}

export function clearDivinationLoaderCache(): void {
  datasetCache.clear();
  inFlightCache.clear();
}
