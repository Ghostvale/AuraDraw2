import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  applyCardOrder,
  buildFingerJumpSteps,
  buildWheelSlices,
  calculateLottoBetCount,
  clampAdvisoryDelayMs,
  clampRequestTimeoutMs,
  combinations,
  countTicketPageBets,
  DEFAULT_REQUEST_TIMEOUT_MS,
  describeHttpStatusError,
  extractProxyError,
  formatCoinResult,
  formatCompletionTime,
  formatDiceResult,
  formatLocalTime,
  formatTicketPageText,
  formatWeightPercent,
  generateSignedIntegerSequences,
  generateSignedIntegers,
  generateSignedLottoSpecs,
  generateSignedQixingBatch,
  getRequestTimeoutMs,
  getTicketEntryBetCount,
  groupTicketPages,
  isLottoCompound,
  isRequestAbortedError,
  isSystemEntropyMeta,
  LOTTO_APPEND_PRICE_YUAN,
  LOTTO_BASE_PRICE_YUAN,
  LOTTO_MAX_BACK,
  LOTTO_MAX_FRONT,
  LOTTO_MIN_BACK,
  LOTTO_MIN_FRONT,
  LOTTO_PACKAGE_PRESETS,
  lottoBalls,
  MAX_REQUEST_TIMEOUT_MS,
  MIN_REQUEST_TIMEOUT_MS,
  parseSignedRpcResponse,
  pickWeightedOption,
  qixingBalls,
  RequestAbortedError,
  sampleSystemIntegerSequences,
  sampleSystemIntegers,
  setEntropyFallbackEnabled,
  setLocalDevPreferFallback,
  setRequestTimeoutMs,
  summarizeTicketSources,
  validateCustomLotto,
  validateCustomQixing,
  validateIntegers,
  validateSequences,
  validateWheelOptions,
  wheelRepeatFactor,
  wheelTargetAngleForSlice,
  type TicketEntry,
  type WheelOption,
} from '../randomSigned';

describe('RANDOM.ORG Signed API validation & parsing', () => {
  it('validates integer bounds properly', () => {
    expect(() => validateIntegers(0, 1, 10)).toThrow();
    expect(() => validateIntegers(10001, 1, 10)).toThrow();
    expect(() => validateIntegers(1, -1_000_000_001, 10)).toThrow();
    expect(() => validateIntegers(1, 1, 1_000_000_001)).toThrow();
    expect(() => validateIntegers(1, 20, 10)).toThrow();
    expect(() => validateIntegers(1.5, 1, 10)).toThrow();
    expect(() => validateIntegers(1, -1_000_000_000, 1_000_000_000)).not.toThrow();
  });

  it('validates sequence count bounds', () => {
    expect(() => validateSequences(0)).toThrow();
    expect(() => validateSequences(1001)).toThrow();
    expect(() => validateSequences(2)).not.toThrow();
  });

  it('deserializes official Signed API JSON-RPC response and preserves signature', () => {
    const sample = JSON.stringify({
      jsonrpc: '2.0',
      result: {
        random: {
          method: 'generateSignedIntegers',
          hashedApiKey: 'ncGk4bCmDT7GSc64==',
          n: 3,
          min: 1,
          max: 6,
          replacement: true,
          base: 10,
          data: [6, 2, 5],
          completionTime: '2026-12-17 14:30:00Z',
          serialNumber: 8821,
        },
        signature: 'base64SignaturePayload==',
        cost: 0,
        bitsUsed: 8,
        bitsLeft: 249992,
        requestsLeft: 999,
        advisoryDelay: 1120,
      },
      id: 42,
    });

    const parsed = parseSignedRpcResponse<number[]>(sample, 200);
    expect(parsed.random.data).toEqual([6, 2, 5]);
    expect(parsed.random.serialNumber).toBe(8821);
    expect(parsed.signature).toBe('base64SignaturePayload==');
    expect(clampAdvisoryDelayMs(parsed.advisoryDelay)).toBe(1120);
    expect(clampAdvisoryDelayMs(4200)).toBe(1500);
  });

  it('distinguishes proxy JSON error, JSON-RPC error, and Cloudflare 403 WAF HTML', () => {
    expect(extractProxyError('{"error":"server not configured"}')).toBe('server not configured');
    expect(() => parseSignedRpcResponse('{"error":"server not configured"}', 500)).toThrow(
      /server not configured/
    );

    const rpcErr = JSON.stringify({
      jsonrpc: '2.0',
      error: { code: 402, message: 'API key has run out of bits' },
      id: 1,
    });
    expect(() => parseSignedRpcResponse(rpcErr, 200)).toThrow(/402/);

    const cf403 = '<!DOCTYPE html><html><title>Just a moment...</title></html>';
    expect(describeHttpStatusError(403, cf403)).toContain('Bot Fight Mode');
  });

  it('formats Cloudflare Problem Details 502/503 JSON concisely without raw docs URL', () => {
    const cf502 = JSON.stringify({
      type: 'https://developers.cloudflare.com/support/troubleshooting/http-status-codes/502-bad-gateway/',
      title: 'Bad Gateway',
      status: 502,
      detail: 'Origin returned an invalid response',
    });
    const msg502 = describeHttpStatusError(502, cf502);
    expect(msg502).toContain('Cloudflare 边缘网关');
    expect(msg502).toContain('HTTP 502');
    expect(msg502).toContain('Bad Gateway');
    expect(msg502).toContain('请稍后重试');
    expect(msg502).not.toContain('developers.cloudflare.com');
    expect(() => parseSignedRpcResponse(cf502, 502)).toThrow(/Cloudflare 边缘网关.*HTTP 502/);

    const cf503 = JSON.stringify({
      type: 'https://developers.cloudflare.com/support/troubleshooting/http-status-codes/503-service-unavailable/',
      title: 'Service Unavailable',
      status: 503,
    });
    const msg503 = describeHttpStatusError(503, cf503);
    expect(msg503).toContain('HTTP 503');
    expect(msg503).toContain('Service Unavailable');
    expect(msg503).not.toContain('developers.cloudflare.com');

    const other502 = 'Bad Gateway raw plain text';
    expect(describeHttpStatusError(502, other502)).toContain('原始响应：Bad Gateway raw plain text');
  });

  it('formats UTC completionTime and local Date into YYYY-MM-DD HH:MM:SS', () => {
    const formatted = formatCompletionTime('2026-08-09 12:05:09Z');
    expect(formatted).toMatch(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/);
    const localFormatted = formatLocalTime(new Date(2026, 11, 20, 9, 5, 7));
    expect(localFormatted).toBe('2026-12-20 09:05:07');
  });
});

describe('Lottery formatting, custom validation, and multi-ticket grouping', () => {
  it('sorts Super Lotto zones ascending while preserving Qixing positional order', () => {
    const lotto = lottoBalls([
      [29, 4, 35, 12, 18],
      [11, 2],
    ]);
    expect(lotto.front).toEqual([4, 12, 18, 29, 35]);
    expect(lotto.back).toEqual([2, 11]);

    const qixing = qixingBalls([[9, 0, 9, 2, 7, 1], [14]]);
    expect(qixing.front).toEqual([9, 0, 9, 2, 7, 1]);
    expect(qixing.back).toEqual([14]);
  });

  it('validates custom Lotto and Qixing entries strictly', () => {
    expect(validateCustomLotto([33, 5, 19, 1, 27], [12, 3])).toEqual({
      front: [1, 5, 19, 27, 33],
      back: [3, 12],
    });
    expect(() => validateCustomLotto([1, 1, 2, 3, 4], [1, 2])).toThrow();
    expect(() => validateCustomLotto([1, 2, 3, 4, 36], [1, 2])).toThrow();

    expect(validateCustomQixing([8, 0, 8, 6, 1, 9], [14])).toEqual({
      front: [8, 0, 8, 6, 1, 9],
      back: [14],
    });
    expect(() => validateCustomQixing([8, 0, 8, 6, 1, 10], [5])).toThrow();
    expect(() => validateCustomQixing([8, 0, 8, 6, 1, 2], [15])).toThrow();
  });

  it('groups mixed lottery entries into separate Lotto and Qixing tickets in order', () => {
    const entries: TicketEntry[] = [
      { id: 'q1', kind: 'qixing', front: [1, 2, 3, 4, 5, 6], back: [7], manual: false, serialNumber: 101 },
      { id: 'l1', kind: 'lotto', front: [2, 8, 15, 24, 31], back: [4, 9], manual: false, serialNumber: 102 },
      { id: 'l2', kind: 'lotto', front: [3, 11, 19, 27, 35], back: [1, 12], manual: true },
    ];
    const pages = groupTicketPages(entries);
    expect(pages).toHaveLength(2);
    expect(pages[0].kind).toBe('lotto');
    expect(pages[0].entries).toHaveLength(2);
    expect(pages[1].kind).toBe('qixing');
    expect(pages[1].entries).toHaveLength(1);

    const text = formatTicketPageText(pages[0]);
    expect(text).toContain('超级大乐透（共 2 注）');
    expect(text).toContain('02 08 15 24 31 + 04 09');
    expect(text).toContain('手动自选');
  });
});

describe('Games pure logic (Dice, Coin, Weighted Wheel, Card Shuffle, Finger Jump)', () => {
  it('formats dice and coin summaries', () => {
    expect(formatDiceResult([6])).toBe('6 点');
    expect(formatDiceResult([2, 5, 6])).toBe('2 · 5 · 6（合计 13 点）');
    expect(formatCoinResult([1])).toBe('正面');
    expect(formatCoinResult([1, 0, 1])).toBe('正 · 反 · 正（正 2 / 反 1）');
  });

  it('expands weighted wheel slices to >= 5 and lands deterministically at 12 o’clock', () => {
    const opts: WheelOption[] = validateWheelOptions([
      { id: 'a', label: '火锅', weight: 3 },
      { id: 'b', label: '烤肉', weight: 1 },
    ]);
    expect(wheelRepeatFactor(2)).toBe(3);
    const slices = buildWheelSlices(opts);
    expect(slices).toHaveLength(6);
    expect(Math.round(slices[slices.length - 1].endDeg)).toBe(360);

    expect(pickWeightedOption(opts, 0)).toBe(0);
    expect(pickWeightedOption(opts, 2)).toBe(0);
    expect(pickWeightedOption(opts, 3)).toBe(1);
    expect(formatWeightPercent(3, 4)).toBe('75%');
    expect(formatWeightPercent(1, 3)).toBe('33.3%');

    const target = wheelTargetAngleForSlice(0, slices[1]);
    const center = (slices[1].startDeg + slices[1].endDeg) / 2;
    expect((target + center) % 360).toBeCloseTo(0, 5);
  });

  it('reorders cards safely using RANDOM.ORG permutation indices', () => {
    expect(applyCardOrder(['A', 'B', 'C', 'D'], [2, 0, 3, 1])).toEqual(['C', 'A', 'D', 'B']);
  });

  it('builds smooth decelerating finger jump steps ending on winnerIdx', () => {
    const steps = buildFingerJumpSteps(3, 0, 2);
    expect(steps.length).toBeGreaterThanOrEqual(8);
    expect(steps[steps.length - 1].fingerIndex).toBe(2);
    expect(steps[steps.length - 1].delayMs).toBeGreaterThan(steps[0].delayMs);
  });
});

describe('System-entropy fallback engine & consent policy', () => {
  afterEach(() => {
    setEntropyFallbackEnabled(false);
    setLocalDevPreferFallback(false);
    vi.restoreAllMocks();
  });

  it('samples unbiased integers & sequences within bounds (dense shuffle and sparse range)', () => {
    const deck = sampleSystemIntegers(78, 0, 77, false);
    expect(deck).toHaveLength(78);
    expect(new Set(deck).size).toBe(78);
    expect(Math.min(...deck)).toBe(0);
    expect(Math.max(...deck)).toBe(77);

    const sparse = sampleSystemIntegers(5, -1_000_000_000, 1_000_000_000, false);
    expect(sparse).toHaveLength(5);
    expect(new Set(sparse).size).toBe(5);
    expect(sparse.every((v) => v >= -1_000_000_000 && v <= 1_000_000_000)).toBe(true);

    const lottoSeq = sampleSystemIntegerSequences(2, [5, 2], [1, 1], [35, 12], [false, false]);
    expect(lottoSeq).toHaveLength(2);
    expect(lottoSeq[0]).toHaveLength(5);
    expect(new Set(lottoSeq[0]).size).toBe(5);
    expect(lottoSeq[1]).toHaveLength(2);
    expect(new Set(lottoSeq[1]).size).toBe(2);
    expect(() => sampleSystemIntegerSequences(2, [5], [1, 1], [35, 12])).toThrow();
  });

  it('throws with settings hint when atmospheric API fails and fallback consent is disabled', async () => {
    setEntropyFallbackEnabled(false);
    setLocalDevPreferFallback(false);
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(() =>
        Promise.resolve(new Response(JSON.stringify({ error: 'upstream down' }), { status: 502 }))
      )
    );

    await expect(generateSignedIntegers(1, 1, 10)).rejects.toThrow(/系统熵降级/);
  });

  it('prioritizes atmospheric randomness even when fallback consent is enabled in production', async () => {
    setEntropyFallbackEnabled(true);
    setLocalDevPreferFallback(false);
    const rpcOk = JSON.stringify({
      jsonrpc: '2.0',
      result: {
        random: {
          method: 'generateSignedIntegers',
          hashedApiKey: 'hash==',
          data: [42],
          completionTime: '2026-12-29 12:00:00Z',
          serialNumber: 9001,
        },
        signature: 'realSig==',
        cost: 0,
        bitsUsed: 7,
        bitsLeft: 1000,
        requestsLeft: 100,
        advisoryDelay: 0,
      },
      id: 1,
    });
    const fetchMock = vi.fn().mockResolvedValue(new Response(rpcOk, { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);

    const resp = await generateSignedIntegers(1, 1, 100);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(resp.data).toEqual([42]);
    expect(isSystemEntropyMeta(resp)).toBe(false);
    expect(resp.signature).toBe('realSig==');
  });

  it('falls back to system entropy when atmospheric API fails and user consented', async () => {
    setEntropyFallbackEnabled(true);
    setLocalDevPreferFallback(false);
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(() =>
        Promise.resolve(
          new Response(JSON.stringify({ error: 'server not configured' }), { status: 500 })
        )
      )
    );

    const resp = await generateSignedIntegerSequences(2, [5, 2], [1, 1], [35, 12], [false, false]);
    expect(isSystemEntropyMeta(resp)).toBe(true);
    expect(resp.signature).toBe('');
    expect(resp.fallbackReason).toContain('server not configured');
    expect(resp.data[0]).toHaveLength(5);
    expect(resp.data[1]).toHaveLength(2);
  });

  it('uses system entropy directly in local dev default mode without calling fetch', async () => {
    setEntropyFallbackEnabled(true);
    setLocalDevPreferFallback(true);
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    const resp = await generateSignedIntegers(3, 1, 6, true);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(isSystemEntropyMeta(resp)).toBe(true);
    expect(resp.fallbackReason).toContain('本地测试');
    expect(resp.data).toHaveLength(3);
    expect(resp.data.every((n) => n >= 1 && n <= 6)).toBe(true);
  });

  it('summarizes ticket sources cleanly across atmospheric, fallback, and manual entries', () => {
    const entries: TicketEntry[] = [
      { id: 'f1', kind: 'lotto', front: [1, 2, 3, 4, 5], back: [1, 2], manual: false, fallback: true },
      { id: 'm1', kind: 'lotto', front: [6, 7, 8, 9, 10], back: [3, 4], manual: true },
    ];
    const summary = summarizeTicketSources(entries);
    expect(summary.atmosphericCount).toBe(0);
    expect(summary.fallbackCount).toBe(1);
    expect(summary.manualCount).toBe(1);
    expect(summary.stampText).toBe('系统熵降级');
    expect(formatTicketPageText({ kind: 'lotto', entries })).toContain('[系统熵降级]');
  });
});

describe('Request timeout & external AbortSignal control', () => {
  afterEach(() => {
    setEntropyFallbackEnabled(false);
    setLocalDevPreferFallback(false);
    setRequestTimeoutMs(DEFAULT_REQUEST_TIMEOUT_MS);
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('clamps and persists module requestTimeoutMs bounds (1s–60s, default 5s)', () => {
    expect(DEFAULT_REQUEST_TIMEOUT_MS).toBe(5_000);
    expect(MIN_REQUEST_TIMEOUT_MS).toBe(1_000);
    expect(MAX_REQUEST_TIMEOUT_MS).toBe(60_000);
    expect(clampRequestTimeoutMs(250)).toBe(1_000);
    expect(clampRequestTimeoutMs(120_000)).toBe(60_000);
    expect(clampRequestTimeoutMs(Number.NaN)).toBe(5_000);
    expect(clampRequestTimeoutMs(12_345.6)).toBe(12_346);

    setRequestTimeoutMs(15_000);
    expect(getRequestTimeoutMs()).toBe(15_000);
    setRequestTimeoutMs(500);
    expect(getRequestTimeoutMs()).toBe(1_000);
  });

  it('throws RequestAbortedError immediately on pre-aborted signal even in localDevPreferFallback mode', async () => {
    setEntropyFallbackEnabled(true);
    setLocalDevPreferFallback(true);
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    const controller = new AbortController();
    controller.abort();

    await expect(
      generateSignedIntegers(1, 1, 10, true, { signal: controller.signal })
    ).rejects.toSatisfy((err: unknown) => {
      expect(isRequestAbortedError(err)).toBe(true);
      expect(err).toBeInstanceOf(RequestAbortedError);
      expect((err as Error).message).toBe('已手动中止随机数请求。');
      return true;
    });
    expect(fetchMock).not.toHaveBeenCalled();

    await expect(
      generateSignedIntegerSequences(2, [5, 2], [1, 1], [35, 12], [false, false], {
        signal: controller.signal,
      })
    ).rejects.toSatisfy(isRequestAbortedError);
  });

  it('throws RequestAbortedError on mid-flight manual abort without triggering system-entropy fallback', async () => {
    setEntropyFallbackEnabled(true);
    setLocalDevPreferFallback(false);
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(
        (_url: string, init?: RequestInit) =>
          new Promise<Response>((_resolve, reject) => {
            init?.signal?.addEventListener('abort', () => {
              const err = new Error('aborted');
              err.name = 'AbortError';
              reject(err);
            });
          })
      )
    );

    const controller = new AbortController();
    const promise = generateSignedIntegers(1, 1, 10, true, {
      signal: controller.signal,
      timeoutMs: 10_000,
    });
    controller.abort();

    await expect(promise).rejects.toSatisfy(isRequestAbortedError);
  });

  it('aborts retry sleep cleanly when external signal fires without issuing a second attempt', async () => {
    vi.useFakeTimers();
    setEntropyFallbackEnabled(true);
    setLocalDevPreferFallback(false);
    const fetchMock = vi
      .fn()
      .mockResolvedValue(new Response(JSON.stringify({ error: 'temporary' }), { status: 502 }));
    vi.stubGlobal('fetch', fetchMock);

    const controller = new AbortController();
    const promise = generateSignedIntegers(1, 1, 10, true, {
      signal: controller.signal,
      timeoutMs: 5_000,
    });

    await vi.advanceTimersByTimeAsync(100);
    controller.abort();

    await expect(promise).rejects.toSatisfy(isRequestAbortedError);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('times out without retrying past deadline and throws clear message when fallback is off', async () => {
    vi.useFakeTimers();
    setEntropyFallbackEnabled(false);
    setLocalDevPreferFallback(false);
    const fetchMock = vi.fn().mockImplementation(() => new Promise<Response>(() => {}));
    vi.stubGlobal('fetch', fetchMock);

    const promise = generateSignedIntegers(1, 1, 10, true, { timeoutMs: 2_000 });
    const expectation = expect(promise).rejects.toThrow('网络请求超时（2 秒未响应）');
    await vi.advanceTimersByTimeAsync(2_050);
    await expectation;
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('falls back immediately to system entropy on timeout when fallback consent is enabled', async () => {
    vi.useFakeTimers();
    setEntropyFallbackEnabled(true);
    setLocalDevPreferFallback(false);
    const fetchMock = vi.fn().mockImplementation(() => new Promise<Response>(() => {}));
    vi.stubGlobal('fetch', fetchMock);

    const promise = generateSignedIntegerSequences(
      2,
      [5, 2],
      [1, 1],
      [35, 12],
      [false, false],
      { timeoutMs: 1_000 }
    );
    await vi.advanceTimersByTimeAsync(1_050);
    const resp = await promise;

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(isSystemEntropyMeta(resp)).toBe(true);
    expect(resp.fallbackReason).toContain('网络请求超时（1 秒未响应）');
    expect(resp.data[0]).toHaveLength(5);
    expect(resp.data[1]).toHaveLength(2);
  });

  it('does not start a retry when remaining time after 502 is <= 200ms', async () => {
    vi.useFakeTimers();
    setEntropyFallbackEnabled(false);
    setLocalDevPreferFallback(false);
    const fetchMock = vi.fn().mockImplementation(
      () =>
        new Promise<Response>((resolve) => {
          setTimeout(() => {
            resolve(new Response(JSON.stringify({ error: 'bad gateway' }), { status: 502 }));
          }, 850);
        })
    );
    vi.stubGlobal('fetch', fetchMock);

    const promise = generateSignedIntegers(1, 1, 10, true, { timeoutMs: 1_000 });
    const expectation = expect(promise).rejects.toThrow(/bad gateway/);
    await vi.advanceTimersByTimeAsync(900);
    await expectation;
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

describe('DLT compound, package presets, and batch generation', () => {
  afterEach(() => {
    setEntropyFallbackEnabled(false);
    setLocalDevPreferFallback(false);
    vi.restoreAllMocks();
  });

  it('exposes DLT bounds/pricing constants and verifies combinations math', () => {
    expect(LOTTO_MIN_FRONT).toBe(5);
    expect(LOTTO_MAX_FRONT).toBe(18);
    expect(LOTTO_MIN_BACK).toBe(2);
    expect(LOTTO_MAX_BACK).toBe(12);
    expect(LOTTO_BASE_PRICE_YUAN).toBe(2);
    expect(LOTTO_APPEND_PRICE_YUAN).toBe(3);

    expect(combinations(5, 5)).toBe(1);
    expect(combinations(6, 5)).toBe(6);
    expect(combinations(7, 5)).toBe(21);
    expect(combinations(5, 2)).toBe(10);
    expect(combinations(3, 5)).toBe(0);
    expect(calculateLottoBetCount(5, 2)).toBe(1);
    expect(calculateLottoBetCount(6, 3)).toBe(18);
    expect(isLottoCompound(5, 2)).toBe(false);
    expect(isLottoCompound(6, 2)).toBe(true);
    expect(isLottoCompound(5, 3)).toBe(true);
  });

  it('verifies every LOTTO_PACKAGE_PRESETS totalBets and priceYuan matches exact combinatorics', () => {
    expect(LOTTO_PACKAGE_PRESETS.map((p) => p.id)).toEqual([
      '18',
      '28',
      '36',
      '58',
      '66',
      '88',
    ]);
    for (const preset of LOTTO_PACKAGE_PRESETS) {
      const totalBets = preset.items.reduce(
        (sum, item) => sum + calculateLottoBetCount(item.frontCount, item.backCount) * item.count,
        0
      );
      expect(totalBets).toBe(preset.totalBets);
      expect(totalBets * LOTTO_BASE_PRICE_YUAN).toBe(preset.priceYuan);
    }
  });

  it('extends validateCustomLotto with allowCompound while keeping 2-arg backwards compatibility', () => {
    expect(() => validateCustomLotto([1, 2, 3, 4, 5, 6], [1, 2])).toThrow();
    expect(validateCustomLotto([30, 6, 1, 22, 15, 9], [11, 2, 7], true)).toEqual({
      front: [1, 6, 9, 15, 22, 30],
      back: [2, 7, 11],
    });
    expect(() =>
      validateCustomLotto(Array.from({ length: 19 }, (_, i) => i + 1), [1, 2], true)
    ).toThrow();
    expect(() =>
      validateCustomLotto([1, 2, 3, 4, 5], [1, 2, 2], true)
    ).toThrow();
  });

  it('packs generateSignedLottoSpecs into a single generateSignedIntegerSequences call and sorts each zone', async () => {
    setEntropyFallbackEnabled(false);
    setLocalDevPreferFallback(false);
    const rpcOk = JSON.stringify({
      jsonrpc: '2.0',
      result: {
        random: {
          method: 'generateSignedIntegerSequences',
          hashedApiKey: 'hash==',
          data: [
            [31, 4, 18, 9, 25],
            [11, 2],
            [35, 1, 20, 12, 7, 18],
            [12, 3, 8],
          ],
          completionTime: '2027-01-01 12:00:00Z',
          serialNumber: 7777,
        },
        signature: 'batchSig==',
        cost: 0,
        bitsUsed: 32,
        bitsLeft: 10000,
        requestsLeft: 500,
        advisoryDelay: 0,
      },
      id: 1,
    });
    const fetchMock = vi.fn().mockResolvedValue(new Response(rpcOk, { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);

    const { resp, draws } = await generateSignedLottoSpecs([
      { frontCount: 5, backCount: 2, label: '单式' },
      { frontCount: 6, backCount: 3, label: '复式' },
    ]);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const body = JSON.parse(String((fetchMock.mock.calls[0]?.[1] as RequestInit)?.body));
    expect(body.method).toBe('generateSignedIntegerSequences');
    expect(body.params).toEqual({
      n: 4,
      length: [5, 2, 6, 3],
      min: [1, 1, 1, 1],
      max: [35, 12, 35, 12],
      replacement: [false, false, false, false],
    });
    expect(resp.serialNumber).toBe(7777);
    expect(draws).toEqual([
      { front: [4, 9, 18, 25, 31], back: [2, 11], betCount: 1, label: '单式' },
      { front: [1, 7, 12, 18, 20, 35], back: [3, 8, 12], betCount: 18, label: '复式' },
    ]);

    await expect(generateSignedLottoSpecs([])).rejects.toThrow();
    await expect(
      generateSignedLottoSpecs(Array.from({ length: 31 }, () => ({ frontCount: 5, backCount: 2 })))
    ).rejects.toThrow();
  });

  it('packs generateSignedQixingBatch into a single call preserving digit order', async () => {
    setEntropyFallbackEnabled(true);
    setLocalDevPreferFallback(true);

    const { resp, draws } = await generateSignedQixingBatch(5);
    expect(isSystemEntropyMeta(resp)).toBe(true);
    expect(draws).toHaveLength(5);
    for (const d of draws) {
      expect(d.front).toHaveLength(6);
      expect(d.front.every((n) => n >= 0 && n <= 9)).toBe(true);
      expect(d.back).toHaveLength(1);
      expect(d.back[0]).toBeGreaterThanOrEqual(0);
      expect(d.back[0]).toBeLessThanOrEqual(14);
    }

    await expect(generateSignedQixingBatch(0)).rejects.toThrow();
    await expect(generateSignedQixingBatch(21)).rejects.toThrow();
  });

  it('counts and formats compound, packageTag, and append ticket entries cleanly', () => {
    const entries: TicketEntry[] = [
      {
        id: 'c1',
        kind: 'lotto',
        front: [1, 5, 10, 15, 20, 25],
        back: [3, 8, 12],
        manual: false,
        serialNumber: 3001,
        packageTag: '66元套票',
        append: true,
      },
      {
        id: 's1',
        kind: 'lotto',
        front: [2, 6, 11, 16, 21],
        back: [1, 9],
        manual: true,
        betCount: 1,
      },
    ];
    expect(getTicketEntryBetCount(entries[0])).toBe(18);
    expect(countTicketPageBets(entries)).toBe(19);

    const summary = summarizeTicketSources(entries);
    expect(summary.atmosphericCount).toBe(18);
    expect(summary.manualCount).toBe(1);
    expect(summary.summaryText).toBe('大气随机 18 注 · 自选 1 注');

    const text = formatTicketPageText({ kind: 'lotto', entries });
    expect(text).toContain('超级大乐透（共 19 注）');
    expect(text).toContain('66元套票 · 复式6+3·18注 · 追加 · 大气随机#3001');
    expect(text).toContain('[手动自选]');
  });
});
