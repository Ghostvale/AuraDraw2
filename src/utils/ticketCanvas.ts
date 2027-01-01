import {
  countTicketPageBets,
  formatTicketNumber,
  getTicketEntryBetCount,
  isLottoCompound,
  lotteryKindLabel,
  lotteryKindTitle,
  summarizeTicketSources,
  type LotteryKind,
  type TicketEntry,
  type TicketPage,
} from './randomSigned';

export type TicketStyle = 'thermal' | 'large';

function fillRoundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
  ctx.fill();
}

function wrapTokens(
  ctx: CanvasRenderingContext2D,
  tokens: string[],
  maxWidth: number
): string[][] {
  if (tokens.length === 0) return [[]];
  const lines: string[][] = [];
  let current: string[] = [];
  for (const tok of tokens) {
    const candidate = current.length === 0 ? tok : `${current.join(' ')} ${tok}`;
    if (current.length > 0 && ctx.measureText(candidate).width > maxWidth) {
      lines.push(current);
      current = [tok];
    } else {
      current.push(tok);
    }
  }
  if (current.length > 0) lines.push(current);
  return lines;
}

interface ColoredToken {
  text: string;
  color: string;
}

function wrapColoredTokens(
  ctx: CanvasRenderingContext2D,
  tokens: ColoredToken[],
  maxWidth: number
): ColoredToken[][] {
  if (tokens.length === 0) return [[]];
  const lines: ColoredToken[][] = [];
  let current: ColoredToken[] = [];
  const spaceW = ctx.measureText(' ').width;
  let currentW = 0;

  for (const tok of tokens) {
    const tokW = ctx.measureText(tok.text).width;
    const needed = current.length === 0 ? tokW : currentW + spaceW + tokW;
    if (current.length > 0 && needed > maxWidth) {
      lines.push(current);
      current = [tok];
      currentW = tokW;
    } else {
      current.push(tok);
      currentW = needed;
    }
  }
  if (current.length > 0) lines.push(current);
  return lines;
}

function buildEntryTags(entry: TicketEntry, kind: LotteryKind): string[] {
  const tags: string[] = [];
  if (entry.packageTag) tags.push(entry.packageTag);
  if (kind === 'lotto' && isLottoCompound(entry.front.length, entry.back.length)) {
    tags.push(`复式 ${entry.front.length}+${entry.back.length}·${getTicketEntryBetCount(entry)}注`);
  }
  if (entry.append) tags.push('追加');
  return tags;
}

function wrapPlainText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  if (!text) return [''];
  if (ctx.measureText(text).width <= maxWidth) return [text];
  const lines: string[] = [];
  let current = '';
  for (const ch of text) {
    const candidate = current + ch;
    if (current.length > 0 && ctx.measureText(candidate).width > maxWidth) {
      lines.push(current);
      current = ch;
    } else {
      current = candidate;
    }
  }
  if (current) lines.push(current);
  return lines;
}

interface LargeRowLayout {
  stacked: boolean;
  hasMeta: boolean;
  tagLines: string[][];
  fontPx: number;
  lineH: number;
  frontLines: string[][];
  backLines: string[][];
  rowH: number;
}

function wrapTagLines(
  ctx: CanvasRenderingContext2D | null,
  tags: string[],
  maxWidth: number
): string[][] {
  if (tags.length === 0) return [];
  if (!ctx) return [tags];
  ctx.font = 'bold 11px -apple-system, "PingFang SC", sans-serif';
  const lines: string[][] = [];
  let current: string[] = [];
  let currentW = 0;
  const gap = 6;
  for (const label of tags) {
    const pillW = Math.min(maxWidth, ctx.measureText(label).width + 12);
    const needed = current.length === 0 ? pillW : currentW + gap + pillW;
    if (current.length > 0 && needed > maxWidth) {
      lines.push(current);
      current = [label];
      currentW = pillW;
    } else {
      current.push(label);
      currentW = needed;
    }
  }
  if (current.length > 0) lines.push(current);
  return lines;
}

/**
 * 大字打票版 Canvas 2D 绘制器：纯白高对比底色、超大号等宽数字、前后区强区分；
 * 两阶段测量高度，复式多号码自动换行且不重叠截断，专供彩票站照屏/发图打票。
 */
function renderLargeTicketCanvas(
  page: TicketPage,
  pageIndex: number,
  totalPages: number
): HTMLCanvasElement {
  const scale = 3; // 3x Retina (width = 460 * 3 = 1380px)
  const logicalW = 460;
  const headerH = 92;
  const footerH = 52;
  const totalBets = countTicketPageBets(page.entries);

  // Measure pass on scratch canvas
  const measureCanvas = document.createElement('canvas');
  const mctx = measureCanvas.getContext('2d');
  const maxTagRowW = logicalW - 64 - 22;
  const tagLineH = 22;
  const rowLayouts: LargeRowLayout[] = page.entries.map((entry) => {
    const tags = buildEntryTags(entry, page.kind);
    const tagLines = wrapTagLines(mctx, tags, maxTagRowW);
    const hasMeta = tagLines.length > 0;
    const metaH = tagLines.length * tagLineH;
    const isCompound = page.kind === 'lotto' && isLottoCompound(entry.front.length, entry.back.length);
    const frontTokens = entry.front.map((n) => formatTicketNumber(n, page.kind));
    const backTokens = entry.back.map((n) => formatTicketNumber(n, page.kind));

    if (!mctx) {
      return {
        stacked: isCompound,
        hasMeta,
        tagLines,
        fontPx: 26,
        lineH: 32,
        frontLines: [frontTokens],
        backLines: [backTokens],
        rowH: hasMeta ? 60 + metaH : 68,
      };
    }

    mctx.font = 'bold 26px ui-monospace, SFMono-Regular, Menlo, monospace';
    const frontText = frontTokens.join(' ');
    const backText = backTokens.join(' ');
    const backPillW = mctx.measureText(backText).width + 28;
    const singleLineLimit = logicalW - 22 - 64 - 16 - backPillW;
    const fitsSingleLine = !isCompound && mctx.measureText(frontText).width <= singleLineLimit;

    if (fitsSingleLine) {
      return {
        stacked: false,
        hasMeta,
        tagLines,
        fontPx: 26,
        lineH: 32,
        frontLines: [frontTokens],
        backLines: [backTokens],
        rowH: hasMeta ? 62 + metaH : 68,
      };
    }

    const fontPx = 21;
    const lineH = 28;
    mctx.font = `bold ${fontPx}px ui-monospace, SFMono-Regular, Menlo, monospace`;
    const frontMaxW = logicalW - 64 - 24;
    const backMaxW = logicalW - 64 - 24 - 24;
    const frontLines = wrapTokens(mctx, frontTokens, frontMaxW);
    const backLines = wrapTokens(mctx, backTokens, backMaxW);
    const rowH =
      12 +
      metaH +
      frontLines.length * lineH +
      8 +
      (backLines.length * lineH + 10) +
      14;

    return {
      stacked: true,
      hasMeta,
      tagLines,
      fontPx,
      lineH,
      frontLines,
      backLines,
      rowH,
    };
  });

  const bodyH = rowLayouts.reduce((sum, r) => sum + r.rowH, 0);
  const logicalH = headerH + bodyH + footerH;

  const canvas = document.createElement('canvas');
  canvas.width = logicalW * scale;
  canvas.height = logicalH * scale;

  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;
  ctx.scale(scale, scale);

  const accent = page.kind === 'lotto' ? '#d9381e' : '#1d4ed8';

  // Pure white high-contrast canvas
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, logicalW, logicalH);

  // Top vivid accent strip
  ctx.fillStyle = accent;
  ctx.fillRect(0, 0, logicalW, 8);

  // Header title
  ctx.fillStyle = '#09090b';
  ctx.font = 'bold 22px -apple-system, "PingFang SC", "Noto Sans SC", sans-serif';
  ctx.fillText(`${lotteryKindLabel(page.kind)} · 大字打票单`, 20, 46);

  // Page & count pill
  const countPart =
    totalBets !== page.entries.length
      ? `共 ${totalBets} 注·${page.entries.length}条`
      : `共 ${totalBets} 注`;
  const tagText =
    totalPages > 1 ? `第 ${pageIndex + 1}/${totalPages} 张 · ${countPart}` : countPart;
  ctx.font = 'bold 13px -apple-system, "PingFang SC", sans-serif';
  const tagW = ctx.measureText(tagText).width + 20;
  ctx.fillStyle = `${accent}1a`;
  fillRoundRect(ctx, logicalW - 20 - tagW, 25, tagW, 28, 8);
  ctx.fillStyle = accent;
  ctx.fillText(tagText, logicalW - 20 - tagW + 10, 44);

  // Column legend
  ctx.fillStyle = '#71717a';
  ctx.font = '12px -apple-system, "PingFang SC", sans-serif';
  ctx.fillText(
    page.kind === 'lotto' ? '前区（黑字）  +  后区（彩底）' : '前区 6 位（黑字）  +  后区特别号（彩底）',
    20,
    74
  );

  // Divider
  ctx.strokeStyle = '#e4e4e7';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(20, headerH - 6);
  ctx.lineTo(logicalW - 20, headerH - 6);
  ctx.stroke();

  // Entries rows
  let rowTop = headerH;
  page.entries.forEach((_entry, idx) => {
    const layout = rowLayouts[idx];

    // Alternating subtle row zebra tint to prevent misreading lines
    if (idx % 2 === 1) {
      ctx.fillStyle = '#f4f4f5';
      fillRoundRect(ctx, 14, rowTop + 4, logicalW - 28, layout.rowH - 8, 12);
    }

    const idxLabel = String(idx + 1).padStart(2, '0');

    // Optional metadata pills (packageTag / compound / append) — wrapped across lines so none are dropped
    let contentTop = rowTop;
    const metaHeight = layout.tagLines.length * tagLineH;
    if (layout.hasMeta) {
      ctx.font = 'bold 11px -apple-system, "PingFang SC", sans-serif';
      let tagY = rowTop + 10;
      for (const line of layout.tagLines) {
        let tagX = 64;
        for (const label of line) {
          const w = Math.min(maxTagRowW, ctx.measureText(label).width + 12);
          const isAppend = label === '追加';
          ctx.fillStyle = isAppend ? '#fef3c7' : `${accent}16`;
          fillRoundRect(ctx, tagX, tagY, w, 18, 5);
          ctx.fillStyle = isAppend ? '#92400e' : accent;
          ctx.textAlign = 'left';
          ctx.fillText(label, tagX + 6, tagY + 13, w - 12);
          tagX += w + 6;
        }
        tagY += tagLineH;
      }
      contentTop += metaHeight - 2;
    }

    if (!layout.stacked) {
      const centerY = layout.hasMeta
        ? contentTop + (layout.rowH - (metaHeight - 2)) / 2
        : rowTop + layout.rowH / 2;

      ctx.fillStyle = '#e4e4e7';
      fillRoundRect(ctx, 22, centerY - 14, 30, 28, 7);
      ctx.fillStyle = '#3f3f46';
      ctx.font = 'bold 14px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(idxLabel, 37, centerY + 5);

      ctx.textAlign = 'left';
      const frontText = layout.frontLines[0].join(' ');
      ctx.fillStyle = '#09090b';
      ctx.font = 'bold 26px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillText(frontText, 64, centerY + 9);

      const backText = layout.backLines[0].join(' ');
      ctx.font = 'bold 26px ui-monospace, SFMono-Regular, Menlo, monospace';
      const backW = ctx.measureText(backText).width;
      const pillPadX = 14;
      const pillW = backW + pillPadX * 2;
      const pillX = logicalW - 22 - pillW;
      ctx.fillStyle = accent;
      fillRoundRect(ctx, pillX, centerY - 21, pillW, 42, 10);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(backText, pillX + pillPadX, centerY + 9);
    } else {
      // Stacked compound layout: index top-left, wrapped front rows, back pill below
      ctx.fillStyle = '#e4e4e7';
      fillRoundRect(ctx, 22, contentTop + 12, 30, 28, 7);
      ctx.fillStyle = '#3f3f46';
      ctx.font = 'bold 14px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(idxLabel, 37, contentTop + 31);

      ctx.textAlign = 'left';
      ctx.fillStyle = '#09090b';
      ctx.font = `bold ${layout.fontPx}px ui-monospace, SFMono-Regular, Menlo, monospace`;
      let y = contentTop + 12 + layout.fontPx;
      for (const line of layout.frontLines) {
        ctx.fillText(line.join(' '), 64, y);
        y += layout.lineH;
      }

      const backPillTop = contentTop + 12 + layout.frontLines.length * layout.lineH + 6;
      const backPillH = layout.backLines.length * layout.lineH + 10;
      const widestBack = Math.max(
        ...layout.backLines.map((line) => ctx.measureText(line.join(' ')).width)
      );
      const pillPadX = 12;
      const pillW = Math.min(logicalW - 64 - 22, widestBack + pillPadX * 2);
      ctx.fillStyle = accent;
      fillRoundRect(ctx, 64, backPillTop, pillW, backPillH, 9);
      ctx.fillStyle = '#ffffff';
      let by = backPillTop + 5 + layout.fontPx;
      for (const line of layout.backLines) {
        ctx.fillText(line.join(' '), 64 + pillPadX, by);
        by += layout.lineH;
      }
    }

    rowTop += layout.rowH;
  });

  // Footer
  const footerY = rowTop;
  ctx.strokeStyle = '#e4e4e7';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(20, footerY + 6);
  ctx.lineTo(logicalW - 20, footerY + 6);
  ctx.stroke();

  const summary = summarizeTicketSources(page.entries);
  ctx.fillStyle = '#71717a';
  ctx.font = '11px -apple-system, "PingFang SC", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(
    `AuraDraw 大字打票单 · ${summary.summaryText} · 请现场核对`,
    20,
    footerY + 32,
    logicalW - 40
  );

  return canvas;
}

interface ThermalRowLayout {
  prefix: string;
  numOffsetX: number;
  numberLines: ColoredToken[][];
  metaLines: string[];
  metaColor: string;
  rowH: number;
}

/**
 * 原生 Canvas 2D 高清拟真热敏彩票绘制器（零外部截图依赖，完美兼容 Tailwind v4 与 iOS Safari 相册保存）。
 * 两阶段测量高度，复式多号码与套票元数据自动换行不截断。
 */
export function renderTicketCanvas(
  page: TicketPage,
  pageIndex: number,
  totalPages: number,
  style: TicketStyle = 'thermal'
): HTMLCanvasElement {
  if (style === 'large') {
    return renderLargeTicketCanvas(page, pageIndex, totalPages);
  }
  const scale = 3; // 3x Retina (width = 380 * 3 = 1140px)
  const logicalW = 380;
  const marginX = 18;
  const marginY = 18;
  const paperW = logicalW - marginX * 2;
  const headerH = 128;
  const footerH = 136;
  const accentColor = page.kind === 'lotto' ? '#d9381e' : '#1d4ed8';
  const circled = ['①', '②', '③', '④', '⑤', '⑥', '⑦', '⑧', '⑨', '⑩'];
  const totalBets = countTicketPageBets(page.entries);

  // Measure pass
  const measureCanvas = document.createElement('canvas');
  const mctx = measureCanvas.getContext('2d');
  const numLineH = 20;
  const metaLineH = 15;
  const rowLayouts: ThermalRowLayout[] = page.entries.map((entry, idx) => {
    const prefix = circled[idx] ?? `${String(idx + 1).padStart(2, '0')}.`;
    const coloredTokens: ColoredToken[] = [
      ...entry.front.map((n) => ({ text: formatTicketNumber(n, page.kind), color: '#18181b' })),
      { text: '+', color: accentColor },
      ...entry.back.map((n) => ({ text: formatTicketNumber(n, page.kind), color: accentColor })),
    ];

    const tags = buildEntryTags(entry, page.kind);
    let sourceLabel = '';
    let metaColor = '#047857';
    if (entry.manual) {
      metaColor = '#71717a';
      sourceLabel = '来源: 手动自选号码';
    } else if (entry.fallback) {
      metaColor = '#b45309';
      sourceLabel = '来源: 系统熵降级（无数字签名）';
    } else {
      const sigPreview = entry.signature ? `SIG:${entry.signature.slice(0, 14)}…` : '大气随机数';
      sourceLabel = `大气随机 SN#${entry.serialNumber ?? entry.seqNumber ?? idx + 1} · ${sigPreview}`;
    }
    const metaText = [...tags.map((t) => `[${t}]`), sourceLabel].join(' ');

    if (mctx) {
      mctx.font = 'bold 15px ui-monospace, SFMono-Regular, Menlo, monospace';
    }
    const numOffsetX = mctx
      ? Math.max(36, 16 + Math.ceil(mctx.measureText(prefix).width) + 6)
      : 36;
    const maxNumW = paperW - 16 - numOffsetX;
    const maxMetaW = paperW - 16 - numOffsetX;

    if (!mctx) {
      return {
        prefix,
        numOffsetX,
        numberLines: [coloredTokens],
        metaLines: [metaText],
        metaColor,
        rowH: 52,
      };
    }

    mctx.font = 'bold 15px ui-monospace, SFMono-Regular, Menlo, monospace';
    const numberLines = wrapColoredTokens(mctx, coloredTokens, maxNumW);
    mctx.font = '10.5px ui-monospace, SFMono-Regular, Menlo, monospace';
    const metaLines = wrapPlainText(mctx, metaText, maxMetaW);

    const isSimple = numberLines.length === 1 && metaLines.length === 1;
    const rowH = isSimple
      ? 52
      : 10 + numberLines.length * numLineH + 4 + metaLines.length * metaLineH + 10;

    return {
      prefix,
      numOffsetX,
      numberLines,
      metaLines,
      metaColor,
      rowH,
    };
  });

  const bodyH = rowLayouts.reduce((sum, r) => sum + r.rowH, 0);
  const logicalH = headerH + bodyH + footerH;

  const canvas = document.createElement('canvas');
  canvas.width = logicalW * scale;
  canvas.height = logicalH * scale;

  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;
  ctx.scale(scale, scale);

  // Outer drop background (subtle studio backdrop so serrated teeth are visible in saved PNG)
  ctx.fillStyle = '#22252a';
  ctx.fillRect(0, 0, logicalW, logicalH);

  const paperH = logicalH - marginY * 2;

  // Draw thermal paper body with serrated top & bottom edges
  ctx.save();
  ctx.beginPath();
  const toothW = 10;
  const toothH = 5;
  ctx.moveTo(marginX, marginY + toothH);
  for (let x = marginX; x < marginX + paperW; x += toothW) {
    ctx.lineTo(x + toothW / 2, marginY);
    ctx.lineTo(Math.min(x + toothW, marginX + paperW), marginY + toothH);
  }
  ctx.lineTo(marginX + paperW, marginY + paperH - toothH);
  for (let x = marginX + paperW; x > marginX; x -= toothW) {
    ctx.lineTo(x - toothW / 2, marginY + paperH);
    ctx.lineTo(Math.max(x - toothW, marginX), marginY + paperH - toothH);
  }
  ctx.closePath();

  ctx.shadowColor = 'rgba(0,0,0,0.35)';
  ctx.shadowBlur = 14;
  ctx.shadowOffsetY = 5;
  ctx.fillStyle = '#fffdf7';
  ctx.fill();
  ctx.restore();

  // Subtle red/blue lottery header accent bar
  ctx.fillStyle = accentColor;
  ctx.fillRect(marginX + 16, marginY + 18, paperW - 32, 4);

  // Title & Ticket Page Indicator
  ctx.fillStyle = '#18181b';
  ctx.font = 'bold 17px -apple-system, "PingFang SC", "Noto Sans SC", sans-serif';
  ctx.fillText(lotteryKindTitle(page.kind), marginX + 16, marginY + 44);

  ctx.fillStyle = accentColor;
  ctx.font = 'bold 11px ui-monospace, SFMono-Regular, Menlo, monospace';
  const pageTag = totalPages > 1 ? `第 ${pageIndex + 1}/${totalPages} 张` : '单张票面';
  const tagWidth = ctx.measureText(pageTag).width;
  ctx.fillText(pageTag, marginX + paperW - 16 - tagWidth, marginY + 43);

  // Sub-header serial & print timestamp
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  const printTime = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
  const terminalNo = `TERM-AD20-${page.kind.toUpperCase()}-${String(totalBets).padStart(2, '0')}`;

  ctx.fillStyle = '#52525b';
  ctx.font = '11px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText(`终端编号: ${terminalNo}`, marginX + 16, marginY + 65);
  ctx.fillText(`出票时间: ${printTime}`, marginX + 16, marginY + 81);

  // Dashed divider helper
  const drawDashed = (y: number) => {
    ctx.save();
    ctx.setLineDash([4, 3]);
    ctx.strokeStyle = '#d4cfc4';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(marginX + 16, y);
    ctx.lineTo(marginX + paperW - 16, y);
    ctx.stroke();
    ctx.restore();
  };

  drawDashed(marginY + 95);

  // Entries list
  let cursorY = marginY + 118;
  rowLayouts.forEach((layout) => {
    ctx.font = 'bold 15px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillStyle = '#18181b';
    ctx.fillText(layout.prefix, marginX + 16, cursorY);

    const spaceW = ctx.measureText(' ').width;
    let lineY = cursorY;
    layout.numberLines.forEach((line) => {
      let x = marginX + layout.numOffsetX;
      line.forEach((tok) => {
        ctx.fillStyle = tok.color;
        ctx.fillText(tok.text, x, lineY);
        x += ctx.measureText(tok.text).width + spaceW;
      });
      lineY += numLineH;
    });

    ctx.font = '10.5px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillStyle = layout.metaColor;
    let metaY = cursorY + (layout.numberLines.length - 1) * numLineH + 17;
    layout.metaLines.forEach((mLine) => {
      ctx.fillText(mLine, marginX + layout.numOffsetX, metaY);
      metaY += metaLineH;
    });

    cursorY += layout.rowH;
  });

  drawDashed(cursorY - 12);

  // Summary row
  const summary = summarizeTicketSources(page.entries);
  ctx.fillStyle = '#27272a';
  ctx.font = 'bold 12px -apple-system, "PingFang SC", sans-serif';
  const countSummary =
    totalBets !== page.entries.length
      ? `合计 ${totalBets} 注（${page.entries.length} 条）`
      : `合计 ${totalBets} 注`;
  ctx.fillText(
    `${countSummary} · ${summary.summaryText}`,
    marginX + 16,
    cursorY + 10,
    paperW - 108
  );

  // Decorative deterministic barcode strip
  const barY = cursorY + 24;
  const barH = 26;
  let barX = marginX + 16;
  const seedStr = `${page.kind}-${page.entries.map((e) => e.front.join('') + e.back.join('')).join('-')}-AURADRAW2`;
  let hash = 2166136261;
  for (let i = 0; i < seedStr.length; i++) {
    hash ^= seedStr.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  ctx.fillStyle = '#18181b';
  while (barX < marginX + paperW - 20) {
    hash ^= hash << 13;
    hash ^= hash >>> 17;
    hash ^= hash << 5;
    const w = (Math.abs(hash) % 3) + 1;
    const gap = ((Math.abs(hash) >> 3) % 2) + 1.5;
    if (barX + w <= marginX + paperW - 16) {
      ctx.fillRect(barX, barY, w, barH);
    }
    barX += w + gap;
  }

  // Footer note & Vermilion Stamp
  ctx.fillStyle = '#71717a';
  ctx.font = '10px -apple-system, "PingFang SC", sans-serif';
  ctx.fillText(
    `AuraDraw 2.0 拟真纪念票面 · ${lotteryKindLabel(page.kind)} · ${summary.stampText}`,
    marginX + 16,
    barY + barH + 18
  );

  // Red seal stamp
  ctx.save();
  ctx.translate(marginX + paperW - 56, cursorY + 6);
  ctx.rotate(-0.12);
  ctx.strokeStyle = 'rgba(200, 62, 43, 0.82)';
  ctx.lineWidth = 1.6;
  ctx.strokeRect(-32, -12, 64, 24);
  ctx.fillStyle = 'rgba(200, 62, 43, 0.86)';
  ctx.font = 'bold 10px -apple-system, "PingFang SC", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(summary.stampText, 0, 4);
  ctx.restore();

  return canvas;
}

export function downloadTicketPng(
  page: TicketPage,
  pageIndex: number,
  totalPages: number,
  style: TicketStyle = 'thermal'
): string {
  const canvas = renderTicketCanvas(page, pageIndex, totalPages, style);
  const dataUrl = canvas.toDataURL('image/png');
  const link = document.createElement('a');
  link.href = dataUrl;
  const suffix = style === 'large' ? '-大字版' : '';
  link.download = `AuraDraw-${lotteryKindLabel(page.kind)}${suffix}-${Date.now()}.png`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  return dataUrl;
}
