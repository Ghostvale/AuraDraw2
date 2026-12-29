import { existsSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const DIVINATION_DIR = path.join(ROOT_DIR, 'public', 'images', 'divination');
const DIVINATION_DATA_DIR = path.join(ROOT_DIR, 'public', 'data', 'divination');
const LENORMAND_META_PATH = path.join(ROOT_DIR, 'src', 'data', 'lenormandDeckMeta.ts');

const PLACEHOLDER_RE = /TODO|TBD|待补充|占位|敬请期待|placeholder|待完善|示例/i;

const EXPECTED_TAROT_SUIT_RANGES = [
  { suit: 'major', arcana: 'major', start: 0, count: 22, element: null },
  { suit: 'wands', arcana: 'minor', start: 22, count: 14, element: '火' },
  { suit: 'cups', arcana: 'minor', start: 36, count: 14, element: '水' },
  { suit: 'swords', arcana: 'minor', start: 50, count: 14, element: '风' },
  { suit: 'pentacles', arcana: 'minor', start: 64, count: 14, element: '土' },
];

const EXPECTED_LENORMAND_PLAYING_CARDS = [
  [1, 'hearts', '9', '9♥'],
  [2, 'diamonds', '6', '6♦'],
  [3, 'spades', '10', '10♠'],
  [4, 'hearts', 'K', 'K♥'],
  [5, 'hearts', '7', '7♥'],
  [6, 'clubs', 'K', 'K♣'],
  [7, 'clubs', 'Q', 'Q♣'],
  [8, 'diamonds', '9', '9♦'],
  [9, 'spades', 'Q', 'Q♠'],
  [10, 'diamonds', 'J', 'J♦'],
  [11, 'clubs', 'J', 'J♣'],
  [12, 'diamonds', '7', '7♦'],
  [13, 'spades', 'J', 'J♠'],
  [14, 'clubs', '9', '9♣'],
  [15, 'clubs', '10', '10♣'],
  [16, 'hearts', '6', '6♥'],
  [17, 'hearts', 'Q', 'Q♥'],
  [18, 'hearts', '10', '10♥'],
  [19, 'spades', '6', '6♠'],
  [20, 'spades', '8', '8♠'],
  [21, 'clubs', '8', '8♣'],
  [22, 'diamonds', 'Q', 'Q♦'],
  [23, 'clubs', '7', '7♣'],
  [24, 'hearts', 'J', 'J♥'],
  [25, 'clubs', 'A', 'A♣'],
  [26, 'diamonds', '10', '10♦'],
  [27, 'spades', '7', '7♠'],
  [28, 'hearts', 'A', 'A♥'],
  [29, 'spades', 'A', 'A♠'],
  [30, 'spades', 'K', 'K♠'],
  [31, 'diamonds', 'A', 'A♦'],
  [32, 'hearts', '8', '8♥'],
  [33, 'diamonds', '8', '8♦'],
  [34, 'diamonds', 'K', 'K♦'],
  [35, 'spades', '9', '9♠'],
  [36, 'clubs', '6', '6♣'],
];

const EXPECTED_SUITS = ['hearts', 'diamonds', 'spades', 'clubs'];
const EXPECTED_RANKS = ['A', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
const VALID_ELEMENTS = new Set(['风', '火', '水', '土']);
const VALID_POLARITY_LABELS = {
  positive: '吉象',
  neutral: '中性',
  negative: '警示',
};

function isNonEmptyString(val) {
  return typeof val === 'string' && val.trim().length > 0;
}

function collectPlaceholders(value, fieldPath, errors) {
  if (typeof value === 'string') {
    const match = PLACEHOLDER_RE.exec(value);
    if (match) {
      errors.push(`${fieldPath} 含占位词「${match[0]}」`);
    }
    return;
  }
  if (Array.isArray(value)) {
    value.forEach((item, idx) => collectPlaceholders(item, `${fieldPath}[${idx}]`, errors));
    return;
  }
  if (value && typeof value === 'object') {
    for (const [k, v] of Object.entries(value)) {
      collectPlaceholders(v, `${fieldPath}.${k}`, errors);
    }
  }
}

function assertUnique(values, label, errors) {
  const seen = new Map();
  let dupCount = 0;
  for (const [id, text] of values) {
    const key = String(text).trim();
    if (seen.has(key)) {
      dupCount += 1;
      errors.push(`${label} 重复: #${id} 与 #${seen.get(key)} 相同`);
    } else {
      seen.set(key, id);
    }
  }
  return dupCount === 0;
}

function validateTarot(data) {
  const errors = [];
  if (!data || typeof data !== 'object') {
    return ['[tarot] JSON 根对象无效'];
  }
  if (data.deckId !== 'tarot') errors.push(`[tarot] deckId=${String(data.deckId)}，期望 tarot`);
  if (!isNonEmptyString(data.version)) errors.push('[tarot] 缺少 version');
  if (data.totalCards !== 78) errors.push(`[tarot] totalCards=${String(data.totalCards)}，期望 78`);
  if (!Array.isArray(data.cards) || data.cards.length !== 78) {
    errors.push(`[tarot] cards 长度=${Array.isArray(data.cards) ? data.cards.length : '非数组'}，期望 78`);
    return errors;
  }

  const uprightSummaries = [];
  const reversedSummaries = [];
  const uprightMeanings = [];
  const reversedMeanings = [];
  const symbolisms = [];
  const reflections = [];

  for (let i = 0; i < data.cards.length; i++) {
    const c = data.cards[i];
    const p = `[tarot #${i}]`;
    if (!c || typeof c !== 'object') {
      errors.push(`${p} 不是有效对象`);
      continue;
    }
    if (c.id !== i) errors.push(`${p} id=${String(c.id)}，期望 ${i}`);

    const range = EXPECTED_TAROT_SUIT_RANGES.find(
      (r) => i >= r.start && i < r.start + r.count
    );
    if (range) {
      if (c.arcana !== range.arcana) errors.push(`${p} arcana=${String(c.arcana)}，期望 ${range.arcana}`);
      if (c.suit !== range.suit) errors.push(`${p} suit=${String(c.suit)}，期望 ${range.suit}`);
      if (range.element && c.element !== range.element) {
        errors.push(`${p} element=${String(c.element)}，期望 ${range.element}`);
      }
    }
    if (!VALID_ELEMENTS.has(c.element)) errors.push(`${p} element 无效: ${String(c.element)}`);
    for (const f of ['roman', 'nameZh', 'nameEn', 'astrology', 'symbolism', 'reflectionQuestion']) {
      if (!isNonEmptyString(c[f])) errors.push(`${p} ${f} 不能为空`);
    }

    for (const side of ['upright', 'reversed']) {
      const reading = c[side];
      if (!reading || typeof reading !== 'object') {
        errors.push(`${p} 缺少 ${side} 解读对象`);
        continue;
      }
      if (!Array.isArray(reading.keywords) || reading.keywords.length !== 3 || reading.keywords.some((k) => !isNonEmptyString(k))) {
        errors.push(`${p} ${side}.keywords 必须是 3 个非空字符串`);
      }
      for (const f of ['summary', 'meaning', 'love', 'career', 'wealth', 'advice']) {
        if (!isNonEmptyString(reading[f])) errors.push(`${p} ${side}.${f} 不能为空`);
      }
    }

    uprightSummaries.push([i, c.upright?.summary ?? '']);
    reversedSummaries.push([i, c.reversed?.summary ?? '']);
    uprightMeanings.push([i, c.upright?.meaning ?? '']);
    reversedMeanings.push([i, c.reversed?.meaning ?? '']);
    symbolisms.push([i, c.symbolism ?? '']);
    reflections.push([i, c.reflectionQuestion ?? '']);

    collectPlaceholders(c, p, errors);
  }

  assertUnique(uprightSummaries, '[tarot] upright.summary', errors);
  assertUnique(reversedSummaries, '[tarot] reversed.summary', errors);
  assertUnique(uprightMeanings, '[tarot] upright.meaning', errors);
  assertUnique(reversedMeanings, '[tarot] reversed.meaning', errors);
  assertUnique(symbolisms, '[tarot] symbolism', errors);
  assertUnique(reflections, '[tarot] reflectionQuestion', errors);

  return errors;
}

function validateLenormand(data) {
  const errors = [];
  if (!data || typeof data !== 'object') {
    return ['[lenormand] JSON 根对象无效'];
  }
  if (data.deckId !== 'lenormand') errors.push(`[lenormand] deckId=${String(data.deckId)}，期望 lenormand`);
  if (!isNonEmptyString(data.version)) errors.push('[lenormand] 缺少 version');
  if (data.totalCards !== 36) errors.push(`[lenormand] totalCards=${String(data.totalCards)}，期望 36`);
  if (!Array.isArray(data.cards) || data.cards.length !== 36) {
    errors.push(`[lenormand] cards 长度=${Array.isArray(data.cards) ? data.cards.length : '非数组'}，期望 36`);
    return errors;
  }

  const seenPlayingKeys = new Set();
  const mottoes = [];
  const summaries = [];
  const meanings = [];

  for (let i = 0; i < data.cards.length; i++) {
    const c = data.cards[i];
    const expectedId = i + 1;
    const p = `[lenormand #${expectedId}]`;
    if (!c || typeof c !== 'object') {
      errors.push(`${p} 不是有效对象`);
      continue;
    }
    if (c.id !== expectedId) errors.push(`${p} id=${String(c.id)}，期望 ${expectedId}`);

    for (const f of ['nameZh', 'nameEn', 'motto', 'summary', 'meaning', 'nounPhrase', 'modifierPhrase', 'combinationTip', 'advice']) {
      if (!isNonEmptyString(c[f])) errors.push(`${p} ${f} 不能为空`);
    }

    if (!Array.isArray(c.keywords) || c.keywords.length !== 3 || c.keywords.some((k) => !isNonEmptyString(k))) {
      errors.push(`${p} keywords 必须是 3 个非空字符串`);
    }

    if (!c.polarity || !VALID_POLARITY_LABELS[c.polarity]) {
      errors.push(`${p} polarity 无效: ${String(c.polarity)}`);
    } else if (c.polarityLabel !== VALID_POLARITY_LABELS[c.polarity]) {
      errors.push(`${p} polarityLabel=${String(c.polarityLabel)}，期望 ${VALID_POLARITY_LABELS[c.polarity]}`);
    }

    const expectedCard = EXPECTED_LENORMAND_PLAYING_CARDS[i];
    if (!c.playingCard || typeof c.playingCard !== 'object') {
      errors.push(`${p} 缺少 playingCard 对象`);
    } else {
      const { suit, rank, label, suitHint } = c.playingCard;
      if (suit !== expectedCard[1] || rank !== expectedCard[2] || label !== expectedCard[3]) {
        errors.push(
          `${p} 扑克角标不匹配: 实际 ${String(label)}(${String(suit)} ${String(rank)})，期望 ${expectedCard[3]}(${expectedCard[1]} ${expectedCard[2]})`
        );
      }
      if (!isNonEmptyString(suitHint)) errors.push(`${p} playingCard.suitHint 不能为空`);
      const comboKey = `${suit}:${rank}`;
      if (seenPlayingKeys.has(comboKey)) {
        errors.push(`${p} 扑克牌角标重复: ${comboKey}`);
      } else {
        seenPlayingKeys.add(comboKey);
      }
    }

    if (!c.domains || typeof c.domains !== 'object') {
      errors.push(`${p} 缺少 domains 对象`);
    } else {
      for (const d of ['love', 'career', 'wealth', 'timing']) {
        if (!isNonEmptyString(c.domains[d])) errors.push(`${p} domains.${d} 不能为空`);
      }
    }

    mottoes.push([expectedId, c.motto ?? '']);
    summaries.push([expectedId, c.summary ?? '']);
    meanings.push([expectedId, c.meaning ?? '']);

    collectPlaceholders(c, p, errors);
  }

  // 严格检查 36 张德式扑克牌双射
  const requiredKeys = new Set();
  for (const s of EXPECTED_SUITS) {
    for (const r of EXPECTED_RANKS) {
      requiredKeys.add(`${s}:${r}`);
    }
  }
  if (seenPlayingKeys.size !== 36) {
    errors.push(`[lenormand] 唯一扑克牌角标数=${seenPlayingKeys.size}，期望 36`);
  }
  for (const key of requiredKeys) {
    if (!seenPlayingKeys.has(key)) {
      errors.push(`[lenormand] 缺少扑克牌角标: ${key}`);
    }
  }

  assertUnique(mottoes, '[lenormand] motto', errors);
  assertUnique(summaries, '[lenormand] summary', errors);
  assertUnique(meanings, '[lenormand] meaning', errors);

  return errors;
}

function parseLenormandDeckMeta(source) {
  const startMarker = 'export const LENORMAND_CARDS_META';
  const startIdx = source.indexOf(startMarker);
  if (startIdx < 0) {
    throw new Error('未找到 LENORMAND_CARDS_META 定义');
  }
  const endIdx = source.indexOf('] as const;', startIdx);
  if (endIdx < 0) {
    throw new Error('未找到 LENORMAND_CARDS_META 结束标记');
  }
  const block = source.slice(startIdx, endIdx);
  const entryRe =
    /\{\s*id:\s*(\d+),\s*nameZh:\s*'([^']+)',\s*nameEn:\s*'([^']+)',\s*playingCard:\s*\{\s*suit:\s*'([^']+)',\s*rank:\s*'([^']+)',\s*label:\s*'([^']+)'\s*\},\s*polarity:\s*'([^']+)',\s*motto:\s*'([^']+)'\s*\}/g;

  const map = new Map();
  let match;
  while ((match = entryRe.exec(block)) !== null) {
    const id = Number(match[1]);
    if (map.has(id)) {
      throw new Error(`lenormandDeckMeta.ts 中存在重复 id=${id}`);
    }
    map.set(id, {
      id,
      nameZh: match[2],
      nameEn: match[3],
      playingCard: { suit: match[4], rank: match[5], label: match[6] },
      polarity: match[7],
      motto: match[8],
    });
  }
  return map;
}

function validateLenormandMetaAlignment(lenormandData, metaSource) {
  const errors = [];
  if (!lenormandData || !Array.isArray(lenormandData.cards)) {
    return ['[lenormand-meta] lenormand.json 无有效 cards 数组，无法交叉校验'];
  }

  let metaMap;
  try {
    metaMap = parseLenormandDeckMeta(metaSource);
  } catch (err) {
    return [`[lenormand-meta] 解析 lenormandDeckMeta.ts 失败: ${err instanceof Error ? err.message : String(err)}`];
  }

  if (metaMap.size !== 36) {
    errors.push(`[lenormand-meta] 解析到 ${metaMap.size} 张元数据，期望 36 张`);
  }

  for (const card of lenormandData.cards) {
    const meta = metaMap.get(card.id);
    const p = `[lenormand-meta #${card.id}]`;
    if (!meta) {
      errors.push(`${p} lenormandDeckMeta.ts 缺少对应条目`);
      continue;
    }
    if (meta.polarity !== card.polarity) {
      errors.push(`${p} polarity 不一致: meta=${meta.polarity} json=${String(card.polarity)}`);
    }
    if (meta.motto !== card.motto) {
      errors.push(`${p} motto 不一致: meta=${meta.motto} json=${String(card.motto)}`);
    }
    if (
      !card.playingCard ||
      meta.playingCard.suit !== card.playingCard.suit ||
      meta.playingCard.rank !== card.playingCard.rank ||
      meta.playingCard.label !== card.playingCard.label
    ) {
      errors.push(
        `${p} 扑克角标不一致: meta=${meta.playingCard.label}(${meta.playingCard.suit} ${meta.playingCard.rank}) json=${String(card.playingCard?.label)}(${String(card.playingCard?.suit)} ${String(card.playingCard?.rank)})`
      );
    }
    if (meta.nameZh !== card.nameZh || meta.nameEn !== card.nameEn) {
      errors.push(
        `${p} 牌名不一致: meta=${meta.nameZh}/${meta.nameEn} json=${String(card.nameZh)}/${String(card.nameEn)}`
      );
    }
  }

  return errors;
}

function readJson(filePath) {
  return JSON.parse(readFileSync(filePath, 'utf8'));
}

function validateCardImages() {
  if (!existsSync(DIVINATION_DIR)) {
    console.log('ℹ 未检测到 public/images/divination 目录，跳过卡面 WebP 资产校验（合并资产分支后自动启用）。');
    return [];
  }
  const errors = [];
  const checkWebp = (filePath, label) => {
    if (!existsSync(filePath)) {
      errors.push(`[images] 缺少 ${label}: ${path.relative(ROOT_DIR, filePath)}`);
      return;
    }
    const size = statSync(filePath).size;
    if (size <= 12) {
      errors.push(`[images] 文件过小/空文件 ${label}: ${size} bytes`);
      return;
    }
    const buf = readFileSync(filePath);
    if (buf.subarray(0, 4).toString('ascii') !== 'RIFF' || buf.subarray(8, 12).toString('ascii') !== 'WEBP') {
      errors.push(`[images] 非有效 WebP 文件 ${label}: ${path.relative(ROOT_DIR, filePath)}`);
    }
  };

  for (let i = 0; i <= 77; i++) {
    const name = `card-${String(i).padStart(2, '0')}.webp`;
    checkWebp(path.join(DIVINATION_DIR, 'tarot', name), `tarot/${name}`);
  }
  checkWebp(path.join(DIVINATION_DIR, 'tarot', 'back.webp'), 'tarot/back.webp');

  for (let i = 1; i <= 36; i++) {
    const name = `card-${String(i).padStart(2, '0')}.webp`;
    checkWebp(path.join(DIVINATION_DIR, 'lenormand', name), `lenormand/${name}`);
  }
  checkWebp(path.join(DIVINATION_DIR, 'lenormand', 'back.webp'), 'lenormand/back.webp');

  return errors;
}

function main() {
  const tarotPath = path.join(DIVINATION_DATA_DIR, 'tarot.json');
  const lenormandPath = path.join(DIVINATION_DATA_DIR, 'lenormand.json');

  const allErrors = [];
  try {
    allErrors.push(...validateTarot(readJson(tarotPath)));
  } catch (err) {
    allErrors.push(`[tarot] 读取/解析失败: ${err instanceof Error ? err.message : String(err)}`);
  }

  let lenormandData = null;
  try {
    lenormandData = readJson(lenormandPath);
    allErrors.push(...validateLenormand(lenormandData));
  } catch (err) {
    allErrors.push(`[lenormand] 读取/解析失败: ${err instanceof Error ? err.message : String(err)}`);
  }

  if (lenormandData) {
    try {
      const metaSource = readFileSync(LENORMAND_META_PATH, 'utf8');
      allErrors.push(...validateLenormandMetaAlignment(lenormandData, metaSource));
    } catch (err) {
      allErrors.push(`[lenormand-meta] 读取失败: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  allErrors.push(...validateCardImages());

  if (allErrors.length > 0) {
    console.error(`校验失败（共 ${allErrors.length} 项问题）：`);
    for (const msg of allErrors) {
      console.error(`  - ${msg}`);
    }
    process.exit(1);
  }

  console.log('✓ 塔罗牌（78 张）与雷诺曼卡（36 张）数据校验全部通过。');
}

main();
