import {
  formatTicketNumber,
  lotteryKindLabel,
  lotteryKindTitle,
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

/**
 * 大字打票版 Canvas 2D 绘制器：纯白高对比底色、超大号等宽数字、前后区强区分，专供彩票站照屏/发图打票。
 */
function renderLargeTicketCanvas(
  page: TicketPage,
  pageIndex: number,
  totalPages: number
): HTMLCanvasElement {
  const scale = 3; // 3x Retina (width = 460 * 3 = 1380px)
  const logicalW = 460;
  const headerH = 92;
  const rowH = 68;
  const footerH = 52;
  const logicalH = headerH + page.entries.length * rowH + footerH;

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
  const tagText =
    totalPages > 1
      ? `第 ${pageIndex + 1}/${totalPages} 张 · 共 ${page.entries.length} 注`
      : `共 ${page.entries.length} 注`;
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
  page.entries.forEach((entry, idx) => {
    const rowTop = headerH + idx * rowH;

    // Alternating subtle row zebra tint to prevent misreading lines
    if (idx % 2 === 1) {
      ctx.fillStyle = '#f4f4f5';
      fillRoundRect(ctx, 14, rowTop + 4, logicalW - 28, rowH - 8, 12);
    }

    const centerY = rowTop + rowH / 2;

    // Row index pill
    const idxLabel = String(idx + 1).padStart(2, '0');
    ctx.fillStyle = '#e4e4e7';
    fillRoundRect(ctx, 22, centerY - 14, 30, 28, 7);
    ctx.fillStyle = '#3f3f46';
    ctx.font = 'bold 14px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(idxLabel, 37, centerY + 5);

    // Front numbers (huge bold monospace)
    ctx.textAlign = 'left';
    const frontText = entry.front.map((n) => formatTicketNumber(n, page.kind)).join(' ');
    ctx.fillStyle = '#09090b';
    ctx.font = 'bold 26px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText(frontText, 64, centerY + 9);

    // Back numbers inside high-contrast vivid pill on the right
    const backText = entry.back.map((n) => formatTicketNumber(n, page.kind)).join(' ');
    ctx.font = 'bold 26px ui-monospace, SFMono-Regular, Menlo, monospace';
    const backW = ctx.measureText(backText).width;
    const pillPadX = 14;
    const pillW = backW + pillPadX * 2;
    const pillX = logicalW - 22 - pillW;
    ctx.fillStyle = accent;
    fillRoundRect(ctx, pillX, centerY - 21, pillW, 42, 10);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(backText, pillX + pillPadX, centerY + 9);
  });

  // Footer
  const footerY = headerH + page.entries.length * rowH;
  ctx.strokeStyle = '#e4e4e7';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(20, footerY + 6);
  ctx.lineTo(logicalW - 20, footerY + 6);
  ctx.stroke();

  const randomCount = page.entries.filter((e) => !e.manual).length;
  const manualCount = page.entries.length - randomCount;
  ctx.fillStyle = '#71717a';
  ctx.font = '11px -apple-system, "PingFang SC", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(
    `AuraDraw 大字打票单 · 真随机 ${randomCount} 注 / 自选 ${manualCount} 注 · 请现场核对`,
    20,
    footerY + 32
  );

  return canvas;
}

/**
 * 原生 Canvas 2D 高清拟真热敏彩票绘制器（零外部截图依赖，完美兼容 Tailwind v4 与 iOS Safari 相册保存）。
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
  const headerH = 128;
  const rowH = 52;
  const footerH = 136;
  const logicalH = headerH + page.entries.length * rowH + footerH;

  const canvas = document.createElement('canvas');
  canvas.width = logicalW * scale;
  canvas.height = logicalH * scale;

  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;
  ctx.scale(scale, scale);

  // Outer drop background (subtle studio backdrop so serrated teeth are visible in saved PNG)
  ctx.fillStyle = '#22252a';
  ctx.fillRect(0, 0, logicalW, logicalH);

  const marginX = 18;
  const marginY = 18;
  const paperW = logicalW - marginX * 2;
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
  const accentColor = page.kind === 'lotto' ? '#d9381e' : '#1d4ed8';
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
  const terminalNo = `TERM-AD20-${page.kind.toUpperCase()}-${String(page.entries.length).padStart(2, '0')}`;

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
  const circled = ['①', '②', '③', '④', '⑤', '⑥', '⑦', '⑧', '⑨', '⑩'];

  page.entries.forEach((entry, idx) => {
    const prefix = circled[idx] ?? `${String(idx + 1).padStart(2, '0')}.`;
    const frontText = entry.front.map((n) => formatTicketNumber(n, page.kind)).join(' ');
    const backText = entry.back.map((n) => formatTicketNumber(n, page.kind)).join(' ');

    ctx.fillStyle = '#18181b';
    ctx.font = 'bold 15px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText(`${prefix} ${frontText}`, marginX + 16, cursorY);

    const frontW = ctx.measureText(`${prefix} ${frontText} `).width;
    ctx.fillStyle = accentColor;
    ctx.fillText(`+ ${backText}`, marginX + 16 + frontW + 4, cursorY);

    // Source tag + signature snippet
    ctx.font = '10.5px ui-monospace, SFMono-Regular, Menlo, monospace';
    if (entry.manual) {
      ctx.fillStyle = '#71717a';
      ctx.fillText('来源: 手动自选号码', marginX + 34, cursorY + 17);
    } else {
      ctx.fillStyle = '#047857';
      const sigPreview = entry.signature ? `SIG:${entry.signature.slice(0, 14)}…` : 'RANDOM.ORG';
      ctx.fillText(
        `真随机签名 SN#${entry.serialNumber ?? entry.seqNumber ?? idx + 1} · ${sigPreview}`,
        marginX + 34,
        cursorY + 17
      );
    }

    cursorY += rowH;
  });

  drawDashed(cursorY - 12);

  // Summary row
  const randomCount = page.entries.filter((e) => !e.manual).length;
  const manualCount = page.entries.length - randomCount;
  ctx.fillStyle = '#27272a';
  ctx.font = 'bold 12px -apple-system, "PingFang SC", sans-serif';
  ctx.fillText(
    `合计 ${page.entries.length} 注（真随机 ${randomCount} 注 / 自选 ${manualCount} 注）`,
    marginX + 16,
    cursorY + 10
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

  // Footer verification note & Vermilion Stamp
  ctx.fillStyle = '#71717a';
  ctx.font = '10px -apple-system, "PingFang SC", sans-serif';
  ctx.fillText(
    `AuraDraw 2.0 拟真纪念票面 · ${lotteryKindLabel(page.kind)} · ${randomCount > 0 ? 'RANDOM.ORG 大气熵源' : '手动自选号码'}`,
    marginX + 16,
    barY + barH + 18
  );

  // Red verification seal stamp
  ctx.save();
  ctx.translate(marginX + paperW - 56, cursorY + 6);
  ctx.rotate(-0.12);
  ctx.strokeStyle = 'rgba(200, 62, 43, 0.82)';
  ctx.lineWidth = 1.6;
  ctx.strokeRect(-32, -12, 64, 24);
  ctx.fillStyle = 'rgba(200, 62, 43, 0.86)';
  ctx.font = 'bold 10px -apple-system, "PingFang SC", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(randomCount > 0 ? '真随机验签' : '自选纪念票', 0, 4);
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
