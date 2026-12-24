import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const ORACLES_DIR = path.join(ROOT_DIR, 'public', 'data', 'oracles');
const PARTS_DIR = path.join(ORACLES_DIR, '_parts');

const EXPECTED_COUNTS = {
  auradraw: 60,
  huangdaxian: 100,
  guandi: 100,
  guanyin: 100,
  yuelao: 100,
  mazu: 60,
  zhuge: 384,
};

const VALID_TIERS = new Set([
  'shangshang',
  'shangji',
  'zhongji',
  'zhongping',
  'zhongxia',
  'xiaxia',
]);

const VALID_SIGNAL_TONES = new Set(['positive', 'neutral', 'caution']);
const VALID_ASPECT_LEVELS = new Set(['旺', '顺', '平', '缓', '慎']);
const VALID_ELEMENTS = new Set(['木', '火', '土', '金', '水']);

const AURADRAW_TIER_COUNTS = {
  shangshang: 6,
  shangji: 12,
  zhongji: 15,
  zhongping: 15,
  zhongxia: 9,
  xiaxia: 3,
};

const PLACEHOLDER_RE = /TODO|TBD|待补充|占位|敬请期待|placeholder|待完善|示例/i;

function isNonEmptyString(val) {
  return typeof val === 'string' && val.trim().length > 0;
}

function collectPlaceholderHits(value, fieldPath, hits) {
  if (typeof value === 'string') {
    const match = PLACEHOLDER_RE.exec(value);
    if (match) {
      hits.push(`${fieldPath} 含占位词「${match[0]}」`);
    }
    return;
  }
  if (Array.isArray(value)) {
    value.forEach((item, idx) => collectPlaceholderHits(item, `${fieldPath}[${idx}]`, hits));
    return;
  }
  if (value && typeof value === 'object') {
    for (const [k, v] of Object.entries(value)) {
      collectPlaceholderHits(v, `${fieldPath}.${k}`, hits);
    }
  }
}

function extractAuradrawElement(lot) {
  if (lot && typeof lot.element === 'string' && VALID_ELEMENTS.has(lot.element)) {
    return lot.element;
  }
  if (Array.isArray(lot?.signals)) {
    const elSignal = lot.signals.find(
      (s) => s && typeof s.category === 'string' && /五行|属性/.test(s.category)
    );
    if (elSignal) {
      const m = /([木火土金水])/.exec(String(elSignal.label ?? '')) || /([木火土金水])/.exec(String(elSignal.detail ?? ''));
      if (m) return m[1];
    }
  }
  if (typeof lot?.subtitle === 'string') {
    const m =
      /五行[^木火土金水]{0,3}([木火土金水])/.exec(lot.subtitle) ||
      /属([木火土金水])/.exec(lot.subtitle) ||
      /([木火土金水])行/.exec(lot.subtitle);
    if (m) return m[1];
  }
  if (Array.isArray(lot?.originalText)) {
    const block = lot.originalText.find(
      (b) => b && typeof b.label === 'string' && b.label.includes('五行')
    );
    if (block) {
      const m = /([木火土金水])/.exec(String(block.content ?? ''));
      if (m) return m[1];
    }
  }
  return null;
}

function validateDataset(systemId, data) {
  const errors = [];
  const expectedCount = EXPECTED_COUNTS[systemId];

  if (!data || typeof data !== 'object') {
    return { errors: [`[${systemId}] JSON 根对象无效`], stats: null };
  }
  if (data.systemId !== systemId) {
    errors.push(`[${systemId}] 顶层 systemId 不匹配: ${String(data.systemId)}`);
  }
  if (!isNonEmptyString(data.version)) {
    errors.push(`[${systemId}] 顶层 version 不能为空`);
  }
  if (data.totalLots !== expectedCount) {
    errors.push(`[${systemId}] totalLots=${String(data.totalLots)}，期望 ${expectedCount}`);
  }
  if (!Array.isArray(data.lots)) {
    errors.push(`[${systemId}] lots 必须是数组`);
    return { errors, stats: null };
  }
  if (data.lots.length !== expectedCount) {
    errors.push(`[${systemId}] lots 实际数量 ${data.lots.length}，期望 ${expectedCount}`);
  }

  const poemSet = new Set();
  const summarySet = new Set();
  const storySet = new Set();
  const faq0Set = new Set();
  const placeholderHits = [];
  const tierCounts = Object.fromEntries([...VALID_TIERS].map((t) => [t, 0]));
  const elementCounts = Object.fromEntries([...VALID_ELEMENTS].map((e) => [e, 0]));
  let adjacentTierDupes = 0;

  for (let i = 0; i < data.lots.length; i++) {
    const lot = data.lots[i];
    const expectedId = i + 1;
    const prefix = `[${systemId} #${expectedId}]`;

    if (!lot || typeof lot !== 'object') {
      errors.push(`${prefix} 条目不是对象`);
      continue;
    }

    if (lot.systemId !== systemId) {
      errors.push(`${prefix} lot.systemId=${String(lot.systemId)}，期望 ${systemId}`);
    }
    if (lot.id !== expectedId) {
      errors.push(`${prefix} 签号不连续，实际 id=${String(lot.id)}`);
    }

    for (const field of ['codeLabel', 'tierLabel', 'title', 'closingNote']) {
      if (!isNonEmptyString(lot[field])) {
        errors.push(`${prefix} 缺少必填字符串 ${field}`);
      }
    }
    if (lot.subtitle !== undefined && typeof lot.subtitle !== 'string') {
      errors.push(`${prefix} subtitle 若提供则必须为字符串`);
    }

    if (!VALID_TIERS.has(lot.tier)) {
      errors.push(`${prefix} 非法 tier: ${String(lot.tier)}`);
    } else {
      tierCounts[lot.tier] += 1;
      if (i > 0 && data.lots[i - 1]?.tier === lot.tier) {
        adjacentTierDupes += 1;
      }
    }

    // poem
    if (!Array.isArray(lot.poem) || lot.poem.length < 1 || !lot.poem.every(isNonEmptyString)) {
      errors.push(`${prefix} poem 必须为长度 >= 1 的非空字符串数组`);
    } else {
      const poemKey = lot.poem.map((line) => line.trim()).join('/');
      if (poemSet.has(poemKey)) {
        errors.push(`${prefix} 签诗重复: ${poemKey}`);
      }
      poemSet.add(poemKey);
    }

    // keywords
    if (!Array.isArray(lot.keywords) || lot.keywords.length !== 3 || !lot.keywords.every(isNonEmptyString)) {
      errors.push(`${prefix} keywords 必须为 3 个非空字符串`);
    }

    // originalText
    if (!Array.isArray(lot.originalText) || lot.originalText.length < 1) {
      errors.push(`${prefix} originalText 必须至少包含 1 项`);
    } else {
      lot.originalText.forEach((block, bi) => {
        if (!block || !isNonEmptyString(block.label) || !isNonEmptyString(block.content)) {
          errors.push(`${prefix} originalText[${bi}] 缺少 label 或 content`);
        }
      });
    }

    // allusion
    if (!lot.allusion || typeof lot.allusion !== 'object') {
      errors.push(`${prefix} 缺少 allusion 对象`);
    } else {
      if (!isNonEmptyString(lot.allusion.title)) {
        errors.push(`${prefix} allusion.title 不能为空`);
      }
      const story = typeof lot.allusion.story === 'string' ? lot.allusion.story.trim() : '';
      const meaning = typeof lot.allusion.meaning === 'string' ? lot.allusion.meaning.trim() : '';
      if (story.length < 25) {
        errors.push(`${prefix} allusion.story 过短（${story.length} < 25 字）`);
      }
      if (meaning.length < 20) {
        errors.push(`${prefix} allusion.meaning 过短（${meaning.length} < 20 字）`);
      }
      if (story) storySet.add(story);
    }

    // signals
    if (!Array.isArray(lot.signals) || lot.signals.length < 3) {
      errors.push(`${prefix} signals 必须至少包含 3 项`);
    } else {
      lot.signals.forEach((sig, si) => {
        if (
          !sig ||
          !isNonEmptyString(sig.category) ||
          !isNonEmptyString(sig.label) ||
          !isNonEmptyString(sig.detail)
        ) {
          errors.push(`${prefix} signals[${si}] 缺少 category/label/detail`);
        }
        if (!VALID_SIGNAL_TONES.has(sig?.tone)) {
          errors.push(`${prefix} signals[${si}] 非法 tone: ${String(sig?.tone)}`);
        }
      });
    }

    // interpretation
    const interp = lot.interpretation;
    if (!interp || typeof interp !== 'object') {
      errors.push(`${prefix} 缺少 interpretation 对象`);
    } else {
      for (const f of ['summary', 'plainMeaning', 'advice']) {
        if (!isNonEmptyString(interp[f])) {
          errors.push(`${prefix} interpretation.${f} 不能为空`);
        }
      }
      if (isNonEmptyString(interp.summary)) {
        const sumKey = interp.summary.trim();
        if (summarySet.has(sumKey)) {
          errors.push(`${prefix} interpretation.summary 重复: ${sumKey}`);
        }
        summarySet.add(sumKey);
      }

      if (!Array.isArray(interp.aspects) || interp.aspects.length < 5) {
        errors.push(`${prefix} interpretation.aspects 必须至少包含 5 项`);
      } else {
        interp.aspects.forEach((asp, ai) => {
          if (!asp || !isNonEmptyString(asp.key) || !isNonEmptyString(asp.label) || !isNonEmptyString(asp.text)) {
            errors.push(`${prefix} aspects[${ai}] 缺少 key/label/text`);
          }
          if (!VALID_ASPECT_LEVELS.has(asp?.level)) {
            errors.push(`${prefix} aspects[${ai}] 非法 level: ${String(asp?.level)}`);
          }
        });
      }

      if (!Array.isArray(interp.dos) || interp.dos.length !== 2 || !interp.dos.every(isNonEmptyString)) {
        errors.push(`${prefix} interpretation.dos 必须为 2 个非空字符串`);
      }
      if (!Array.isArray(interp.donts) || interp.donts.length !== 2 || !interp.donts.every(isNonEmptyString)) {
        errors.push(`${prefix} interpretation.donts 必须为 2 个非空字符串`);
      }
    }

    // faqs
    if (!Array.isArray(lot.faqs) || lot.faqs.length < 2) {
      errors.push(`${prefix} faqs 必须至少包含 2 项`);
    } else {
      lot.faqs.forEach((faq, fi) => {
        if (!faq || !isNonEmptyString(faq.q) || !isNonEmptyString(faq.a)) {
          errors.push(`${prefix} faqs[${fi}] 缺少 q 或 a`);
        }
      });
      if (isNonEmptyString(lot.faqs[0]?.q)) {
        faq0Set.add(lot.faqs[0].q.trim());
      }
    }

    // placeholder check
    collectPlaceholderHits(lot, prefix, placeholderHits);

    // auradraw element accounting
    if (systemId === 'auradraw') {
      const el = extractAuradrawElement(lot);
      if (!el) {
        errors.push(`${prefix} 未识别到五行属性（木/火/土/金/水）`);
      } else {
        elementCounts[el] += 1;
      }
    }
  }

  if (placeholderHits.length > 0) {
    errors.push(
      `[${systemId}] 检测到 ${placeholderHits.length} 处占位符：${placeholderHits.slice(0, 8).join('；')}`
    );
  }

  const count = data.lots.length;
  const poemRate = count > 0 ? poemSet.size / count : 0;
  const summaryRate = count > 0 ? summarySet.size / count : 0;
  const storyRate = count > 0 ? storySet.size / count : 0;
  const faq0Rate = count > 0 ? faq0Set.size / count : 0;

  if (count > 0 && poemRate < 1) {
    errors.push(`[${systemId}] 签诗唯一率 ${(poemRate * 100).toFixed(1)}% < 100%`);
  }
  if (count > 0 && summaryRate < 1) {
    errors.push(`[${systemId}] summary 唯一率 ${(summaryRate * 100).toFixed(1)}% < 100%`);
  }
  if (count > 0 && storyRate < 0.95) {
    errors.push(`[${systemId}] allusion.story 唯一率 ${(storyRate * 100).toFixed(1)}% < 95%`);
  }
  if (count > 0 && faq0Rate < 0.8) {
    errors.push(`[${systemId}] faqs[0].q 唯一率 ${(faq0Rate * 100).toFixed(1)}% < 80%`);
  }

  if (systemId === 'auradraw') {
    for (const [tier, expected] of Object.entries(AURADRAW_TIER_COUNTS)) {
      if (tierCounts[tier] !== expected) {
        errors.push(`[auradraw] 签等 ${tier} 数量为 ${tierCounts[tier]}，期望 ${expected}`);
      }
    }
    for (const [el, cnt] of Object.entries(elementCounts)) {
      if (cnt !== 12) {
        errors.push(`[auradraw] 五行 ${el} 数量为 ${cnt}，期望 12`);
      }
    }
    if (adjacentTierDupes > 0) {
      errors.push(`[auradraw] 检测到 ${adjacentTierDupes} 处相邻签等重复`);
    }
  }

  return {
    errors,
    stats: {
      systemId,
      count,
      poemPct: (poemRate * 100).toFixed(1),
      summaryPct: (summaryRate * 100).toFixed(1),
      storyPct: (storyRate * 100).toFixed(1),
      faq0Pct: (faq0Rate * 100).toFixed(1),
    },
  };
}

function mergeZhugeParts() {
  const partFiles = [1, 2, 3, 4].map((n) => path.join(PARTS_DIR, `zhuge-${n}.json`));
  const merged = [];

  for (const partPath of partFiles) {
    const raw = JSON.parse(readFileSync(partPath, 'utf8'));
    const lots = Array.isArray(raw) ? raw : raw?.lots;
    if (!Array.isArray(lots)) {
      throw new Error(`分片格式异常：${path.relative(ROOT_DIR, partPath)} 不含 lots 数组`);
    }
    merged.push(...lots);
  }

  merged.sort((a, b) => Number(a?.id ?? 0) - Number(b?.id ?? 0));

  const dataset = {
    systemId: 'zhuge',
    version: '1',
    totalLots: EXPECTED_COUNTS.zhuge,
    lots: merged,
  };

  mkdirSync(ORACLES_DIR, { recursive: true });
  const targetPath = path.join(ORACLES_DIR, 'zhuge.json');
  writeFileSync(targetPath, `${JSON.stringify(dataset, null, 2)}\n`, 'utf8');
  console.log(`已合并 4 个分片共 ${merged.length} 签 -> ${path.relative(ROOT_DIR, targetPath)}`);
  return dataset;
}

function parseArgs(argv) {
  let mergeZhuge = false;
  let targetSystem = null;

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--merge-zhuge') {
      mergeZhuge = true;
    } else if (arg === '--system') {
      const next = argv[i + 1];
      if (!next || !Object.prototype.hasOwnProperty.call(EXPECTED_COUNTS, next)) {
        console.error(`参数错误：--system 需要合法体系 ID（${Object.keys(EXPECTED_COUNTS).join(' | ')}）`);
        process.exit(1);
      }
      targetSystem = next;
      i += 1;
    } else {
      console.error(`未知参数：${arg}`);
      process.exit(1);
    }
  }

  return { mergeZhuge, targetSystem };
}

function main() {
  const { mergeZhuge, targetSystem } = parseArgs(process.argv.slice(2));
  const systemsToCheck = mergeZhuge
    ? ['zhuge']
    : targetSystem
      ? [targetSystem]
      : Object.keys(EXPECTED_COUNTS);

  const allErrors = [];
  const summaryRows = [];

  if (mergeZhuge) {
    try {
      const mergedData = mergeZhugeParts();
      const { errors, stats } = validateDataset('zhuge', mergedData);
      allErrors.push(...errors);
      if (stats) summaryRows.push(stats);
    } catch (err) {
      allErrors.push(`[zhuge] 合并失败：${err instanceof Error ? err.message : String(err)}`);
    }
  } else {
    for (const systemId of systemsToCheck) {
      const filePath = path.join(ORACLES_DIR, `${systemId}.json`);
      let data;
      try {
        data = JSON.parse(readFileSync(filePath, 'utf8'));
      } catch (err) {
        allErrors.push(
          `[${systemId}] 读取或解析失败 (${path.relative(ROOT_DIR, filePath)}): ${
            err instanceof Error ? err.message : String(err)
          }`
        );
        continue;
      }

      const { errors, stats } = validateDataset(systemId, data);
      allErrors.push(...errors);
      if (stats) summaryRows.push(stats);
    }
  }

  if (summaryRows.length > 0) {
    console.log('\n体系         | 签数 | 签诗唯一 | 总断唯一 | 典故唯一 | FAQ0唯一');
    console.log('-------------+------+----------+----------+----------+---------');
    for (const row of summaryRows) {
      console.log(
        `${row.systemId.padEnd(12)} | ${String(row.count).padStart(4)} | ${row.poemPct.padStart(7)}% | ${row.summaryPct.padStart(7)}% | ${row.storyPct.padStart(7)}% | ${row.faq0Pct.padStart(6)}%`
      );
    }
    console.log('');
  }

  if (allErrors.length > 0) {
    console.error(`质检失败，共发现 ${allErrors.length} 个问题：`);
    allErrors.slice(0, 40).forEach((e) => console.error(`  - ${e}`));
    if (allErrors.length > 40) {
      console.error(`  ... 其余 ${allErrors.length - 40} 个问题已省略`);
    }
    process.exit(1);
  }

  console.log(`质检通过：${systemsToCheck.join(', ')}`);
}

main();
