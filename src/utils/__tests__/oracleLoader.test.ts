// @ts-expect-error -- Vitest runs in node; project tsconfig omits @types/node
import { readFileSync } from 'node:fs';
// @ts-expect-error -- Vitest runs in node; project tsconfig omits @types/node
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ORACLE_SYSTEMS } from '../../data/oracleSystems';
import {
  clearOracleLoaderCache,
  getCachedOracleDataset,
  getCachedOracleLot,
  loadOracleDataset,
  loadOracleLot,
  ORACLE_DATA_VERSION,
  ORACLE_LOAD_TIMEOUT_MS,
  preloadOracleSystem,
} from '../oracleLoader';
import type { OracleLot, OracleSystemDataset, OracleSystemId } from '../oracleTypes';

// @ts-expect-error -- Vitest runs in node; project tsconfig omits @types/node
const ORACLES_DIR = path.resolve(process.cwd(), 'public', 'data', 'oracles');

function makeDataset(systemId: OracleSystemId, totalLots: number): OracleSystemDataset {
  const lots: OracleLot[] = Array.from({ length: totalLots }, (_, i) => ({
    systemId,
    id: i + 1,
    codeLabel: `第 ${String(i + 1).padStart(2, '0')} 签`,
    tier: 'zhongji',
    tierLabel: '中吉',
    title: `签题${i + 1}`,
    poem: ['句一', '句二', '句三', '句四'],
    keywords: ['一', '二', '三'],
    originalText: [{ label: '签文', content: '原文' }],
    allusion: {
      title: '典故',
      story: '一段足够长的测试典故故事内容用于验证加载器校验逻辑正常通过。',
      meaning: '映射到现代生活的简要说明，足够二十个字符的长度。',
    },
    signals: [
      { category: '核心信号', label: '稳步', tone: 'positive', detail: '详' },
      { category: '时机窗口', label: '当下', tone: 'neutral', detail: '详' },
      { category: '行动指令', label: '推进', tone: 'caution', detail: '详' },
    ],
    interpretation: {
      summary: `总断 ${i + 1}`,
      plainMeaning: '白话',
      advice: '建议',
      aspects: [
        { key: 'career', label: '事业', level: '顺', text: '顺' },
        { key: 'wealth', label: '财运', level: '平', text: '平' },
        { key: 'love', label: '感情', level: '顺', text: '顺' },
        { key: 'study', label: '学业', level: '旺', text: '旺' },
        { key: 'health', label: '健康', level: '顺', text: '顺' },
      ],
      dos: ['宜一', '宜二'],
      donts: ['忌一', '忌二'],
    },
    faqs: [
      { q: '问一', a: '答一' },
      { q: '问二', a: '答二' },
    ],
    closingNote: '寄语',
  }));

  return {
    systemId,
    version: '1',
    totalLots,
    lots,
  };
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('oracleLoader', () => {
  beforeEach(() => {
    clearOracleLoaderCache();
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.useRealTimers();
    clearOracleLoaderCache();
  });

  it('fetches with version query, caches dataset, and serves getCachedOracleLot', async () => {
    const dataset = makeDataset('auradraw', 60);
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(dataset));
    vi.stubGlobal('fetch', fetchMock);

    expect(getCachedOracleDataset('auradraw')).toBeNull();
    expect(getCachedOracleLot('auradraw', 7)).toBeNull();

    const loaded = await loadOracleDataset('auradraw');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith(
      `/data/oracles/auradraw.json?v=${encodeURIComponent(ORACLE_DATA_VERSION)}`,
      expect.objectContaining({ headers: { Accept: 'application/json' } })
    );
    expect(loaded.lots).toHaveLength(60);

    // Second call & loadOracleLot hit memory cache without extra fetch
    const lot7 = await loadOracleLot('auradraw', 7);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(lot7.id).toBe(7);
    expect(getCachedOracleLot('auradraw', 7)?.id).toBe(7);
    expect(getCachedOracleLot('auradraw', 0)).toBeNull();
    expect(getCachedOracleLot('auradraw', 61)).toBeNull();
    expect(getCachedOracleLot('auradraw', 1.5)).toBeNull();
  });

  it('deduplicates concurrent requests for the same system', async () => {
    const dataset = makeDataset('mazu', 60);
    let resolveFetch!: (res: Response) => void;
    const fetchMock = vi.fn().mockReturnValue(
      new Promise<Response>((resolve) => {
        resolveFetch = resolve;
      })
    );
    vi.stubGlobal('fetch', fetchMock);

    const p1 = loadOracleDataset('mazu');
    const p2 = loadOracleDataset('mazu');
    const p3 = loadOracleLot('mazu', 12);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    resolveFetch(jsonResponse(dataset));

    const [d1, d2, lot12] = await Promise.all([p1, p2, p3]);
    expect(d1).toBe(d2);
    expect(lot12.id).toBe(12);
  });

  it('rejects invalid lot numbers before calling fetch', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    await expect(loadOracleLot('auradraw', 0)).rejects.toThrow(/无效签号/);
    await expect(loadOracleLot('auradraw', 61)).rejects.toThrow(/无效签号/);
    await expect(loadOracleLot('auradraw', 2.5)).rejects.toThrow(/无效签号/);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('reports clear errors on 404, bad schema, and network failure without caching', async () => {
    const dataset = makeDataset('auradraw', 60);
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response('not found', { status: 404 }))
      .mockResolvedValueOnce(jsonResponse({ systemId: 'auradraw', version: '1', totalLots: 1, lots: [] }))
      .mockRejectedValueOnce(new TypeError('Failed to fetch'))
      .mockResolvedValueOnce(jsonResponse(dataset));
    vi.stubGlobal('fetch', fetchMock);

    await expect(loadOracleDataset('auradraw')).rejects.toThrow(/404/);
    expect(getCachedOracleDataset('auradraw')).toBeNull();

    await expect(loadOracleDataset('auradraw')).rejects.toThrow(/格式异常/);
    expect(getCachedOracleDataset('auradraw')).toBeNull();

    await expect(loadOracleDataset('auradraw')).rejects.toThrow(/网络连接异常/);
    expect(getCachedOracleDataset('auradraw')).toBeNull();

    // Retry succeeds cleanly once server recovers
    const ok = await loadOracleDataset('auradraw');
    expect(ok.totalLots).toBe(60);
    expect(fetchMock).toHaveBeenCalledTimes(4);
  });

  it('times out after 15s and allows subsequent retry', async () => {
    vi.useFakeTimers();
    const dataset = makeDataset('guandi', 100);
    let attempt = 0;

    const fetchMock = vi.fn().mockImplementation((_url: string, init?: RequestInit) => {
      attempt += 1;
      if (attempt === 1) {
        return new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => {
            reject(new DOMException('Aborted', 'AbortError'));
          });
        });
      }
      return Promise.resolve(jsonResponse(dataset));
    });
    vi.stubGlobal('fetch', fetchMock);

    const pending = loadOracleDataset('guandi');
    const assertion = expect(pending).rejects.toThrow(/超时/);
    await vi.advanceTimersByTimeAsync(ORACLE_LOAD_TIMEOUT_MS);
    await assertion;
    expect(getCachedOracleDataset('guandi')).toBeNull();

    const recovered = await loadOracleDataset('guandi');
    expect(recovered.systemId).toBe('guandi');
    expect(recovered.lots).toHaveLength(100);
  });

  it('reports timeout or network interruption during body read instead of JSON parse error', async () => {
    vi.useFakeTimers();
    const fetchMock = vi.fn().mockImplementation((_url: string, init?: RequestInit) => {
      const response = new Response(
        new ReadableStream({
          start(controller) {
            init?.signal?.addEventListener('abort', () => {
              controller.error(new DOMException('Aborted', 'AbortError'));
            });
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
      return Promise.resolve(response);
    });
    vi.stubGlobal('fetch', fetchMock);

    const pending = loadOracleDataset('zhuge');
    const assertion = expect(pending).rejects.toThrow(/超时/);
    await vi.advanceTimersByTimeAsync(ORACLE_LOAD_TIMEOUT_MS);
    await assertion;
    expect(fetchMock).toHaveBeenCalledTimes(1);

    vi.useRealTimers();
    const dropMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      headers: new Headers({ 'Content-Type': 'application/json' }),
      text: () => Promise.reject(new TypeError('network error')),
    } as unknown as Response);
    vi.stubGlobal('fetch', dropMock);

    await expect(loadOracleDataset('huangdaxian')).rejects.toThrow(/网络连接中断/);
    expect(dropMock).toHaveBeenCalledTimes(1);
  });

  it('retries once with cache reload on HTML fallback, empty body, or corrupt JSON', async () => {
    const dataset = makeDataset('yuelao', 100);
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response('<!doctype html><html></html>', {
          status: 200,
          headers: { 'Content-Type': 'text/html; charset=utf-8' },
        })
      )
      .mockResolvedValueOnce(jsonResponse(dataset));
    vi.stubGlobal('fetch', fetchMock);

    const loaded = await loadOracleDataset('yuelao');
    expect(loaded.systemId).toBe('yuelao');
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[1][0]).toContain('&_r=');
    expect(fetchMock.mock.calls[1][1]).toMatchObject({ cache: 'reload' });

    // Persistent HTML fallback reports HTML error clearly instead of JSON parse error
    const htmlOnlyMock = vi.fn().mockImplementation(() =>
      Promise.resolve(
        new Response('<!doctype html><html></html>', {
          status: 200,
          headers: { 'Content-Type': 'text/html' },
        })
      )
    );
    vi.stubGlobal('fetch', htmlOnlyMock);
    await expect(loadOracleDataset('guandi')).rejects.toThrow(/HTML 页面/);
    expect(htmlOnlyMock).toHaveBeenCalledTimes(2);

    // Truncated JSON heals on retry
    const mazuData = makeDataset('mazu', 60);
    const truncatedMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response('{"systemId":"mazu"', {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      )
      .mockResolvedValueOnce(jsonResponse(mazuData));
    vi.stubGlobal('fetch', truncatedMock);
    const mazuLoaded = await loadOracleDataset('mazu');
    expect(mazuLoaded.totalLots).toBe(60);
    expect(truncatedMock).toHaveBeenCalledTimes(2);
  });

  it('strips leading UTF-8 BOM and loads all 7 real oracle JSON files cleanly', async () => {
    const fetchMock = vi.fn().mockImplementation((url: string) => {
      const match = /\/data\/oracles\/([a-z0-9-]+)\.json/.exec(url);
      if (!match) {
        return Promise.resolve(new Response('not found', { status: 404 }));
      }
      const raw = readFileSync(path.join(ORACLES_DIR, `${match[1]}.json`), 'utf8');
      const body = match[1] === 'mazu' ? `\uFEFF${raw}` : raw;
      return Promise.resolve(
        new Response(body, {
          status: 200,
          headers: { 'Content-Type': 'application/json; charset=utf-8' },
        })
      );
    });
    vi.stubGlobal('fetch', fetchMock);

    for (const sys of ORACLE_SYSTEMS) {
      const dataset = await loadOracleDataset(sys.id);
      expect(dataset.systemId).toBe(sys.id);
      expect(dataset.totalLots).toBe(sys.totalLots);
      expect(dataset.lots).toHaveLength(sys.totalLots);

      const first = await loadOracleLot(sys.id, 1);
      const last = await loadOracleLot(sys.id, sys.totalLots);
      expect(first.id).toBe(1);
      expect(last.id).toBe(sys.totalLots);
    }

    expect(fetchMock).toHaveBeenCalledTimes(ORACLE_SYSTEMS.length);
  });

  it('preloadOracleSystem swallows failures silently', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response('error', { status: 500 }));
    vi.stubGlobal('fetch', fetchMock);

    expect(() => preloadOracleSystem('yuelao')).not.toThrow();
    await Promise.resolve();
    await Promise.resolve();
    expect(getCachedOracleDataset('yuelao')).toBeNull();
  });
});
