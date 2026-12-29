import type {
  AdCalcResult,
  CompetitorProfile,
  ProductResearch,
  ProfitCalcResult,
  ScoreEvaluationResult,
  SupplierProfile,
} from '../types/domain';
import { formatMoney, formatPercent } from '../engine/math';
import { PLATFORM_NAMES } from '../data/platforms';
import { analyzeCompetitors, compareSuppliers } from '../engine/marketCompare';

export interface CommercialReportPayload {
  product: ProductResearch;
  profit: ProfitCalcResult;
  ads: AdCalcResult;
  score: ScoreEvaluationResult;
  suppliers: SupplierProfile[];
  competitors: CompetitorProfile[];
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines = 4,
): string[] {
  const clean = (text || '暂无填写').replace(/\s+/g, ' ').trim();
  const lines: string[] = [];
  let current = '';
  for (const ch of clean) {
    const test = current + ch;
    if (ctx.measureText(test).width > maxWidth && current.length > 0) {
      lines.push(current);
      current = ch;
      if (lines.length >= maxLines - 1) break;
    } else {
      current = test;
    }
  }
  if (current) {
    lines.push(lines.length === maxLines - 1 && clean.length > lines.join('').length + current.length ? current + '…' : current);
  }
  return lines;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function renderCommercialReportCanvas(payload: CommercialReportPayload): HTMLCanvasElement {
  const { product, profit, ads, score, suppliers, competitors } = payload;
  const supRanked = compareSuppliers(suppliers, product.moq || 100);
  const compSynth = analyzeCompetitors(competitors);

  const width = 900;
  const height = 2120;
  const dpr = 2;

  const canvas = document.createElement('canvas');
  canvas.width = width * dpr;
  canvas.height = height * dpr;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  ctx.scale(dpr, dpr);

  // Canvas background
  ctx.fillStyle = '#F2F3F5';
  ctx.fillRect(0, 0, width, height);

  // Header band
  ctx.fillStyle = '#0F4C81';
  ctx.fillRect(0, 0, width, 168);

  ctx.fillStyle = 'rgba(255,255,255,0.78)';
  ctx.font = '500 15px -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.fillText('E-commerce Product Research & Profit Lab · 商业选品研究报告', 44, 48);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 28px -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif';
  const titleLines = wrapText(ctx, product.name, 780, 2);
  titleLines.forEach((line, idx) => {
    ctx.fillText(line, 44, 92 + idx * 34);
  });

  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = '400 14px -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.fillText(
    `品类：${product.category || '未分类'}   |   目标平台：${PLATFORM_NAMES[product.targetPlatform]}   |   市场：${product.targetMarket || '未填写'}   |   生成日期：${new Date().toISOString().slice(0, 10)}`,
    44,
    148,
  );

  let y = 192;
  const cardX = 36;
  const cardW = width - 72;

  const drawSectionCard = (title: string, cardHeight: number, drawBody: (bodyY: number) => void) => {
    drawRoundedRect(ctx, cardX, y, cardW, cardHeight, 16);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.strokeStyle = 'rgba(15,23,42,0.09)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = '#0F4C81';
    ctx.fillRect(cardX + 24, y + 22, 4, 18);

    ctx.fillStyle = '#111827';
    ctx.font = '600 18px -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.fillText(title, cardX + 38, y + 37);

    drawBody(y + 64);
    y += cardHeight + 18;
  };

  // 1. 核心利润与决策摘要
  drawSectionCard('一、核心利润测算与选品综合评分', 228, (by) => {
    const metrics = [
      { label: '计划售价', val: formatMoney(profit.unitSalesRevenue), color: '#111827' },
      {
        label: '单件预计净利',
        val: formatMoney(profit.unitNetProfit),
        color: profit.unitNetProfit >= 0 ? '#0E7C55' : '#C81E1E',
      },
      {
        label: '预估毛利率',
        val: formatPercent(profit.grossMarginRate),
        color: '#0F4C81',
      },
      {
        label: '预估净利率',
        val: formatPercent(profit.netMarginRate),
        color: profit.netMarginRate >= 15 ? '#0E7C55' : profit.netMarginRate >= 0 ? '#C2570A' : '#C81E1E',
      },
      {
        label: '盈亏平衡售价',
        val: profit.breakEvenPrice !== null ? formatMoney(profit.breakEvenPrice) : '不可达',
        color: '#111827',
      },
      {
        label: '选品综合评分',
        val: score.totalScore !== null ? `${score.totalScore} 分 (${score.tierLabel})` : '待补充',
        color: '#0F4C81',
      },
    ];
    const colW = (cardW - 48) / 3;
    metrics.forEach((m, i) => {
      const col = i % 3;
      const row = Math.floor(i / 3);
      const mx = cardX + 24 + col * colW;
      const my = by + row * 74;
      drawRoundedRect(ctx, mx, my, colW - 12, 62, 10);
      ctx.fillStyle = '#F7F8FA';
      ctx.fill();
      ctx.fillStyle = '#6B7280';
      ctx.font = '400 13px -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif';
      ctx.fillText(m.label, mx + 14, my + 22);
      ctx.fillStyle = m.color;
      ctx.font = '700 18px -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif';
      ctx.fillText(m.val, mx + 14, my + 48);
    });
  });

  // 2. 单件成本结构条
  drawSectionCard('二、单件成本结构拆解（售价流向瀑布）', 220, (by) => {
    const rev = Math.max(1, profit.unitSalesRevenue);
    const segments = [
      { label: '商品成本', val: profit.unitProductCost, color: '#0F4C81' },
      { label: '平台与履约', val: profit.unitPlatformVariableFee, color: '#3B82F6' },
      { label: '营销广告', val: profit.unitMarketingVariableFee, color: '#D97706' },
      { label: '售后摊销', val: profit.unitAfterSalesLoss, color: '#EA580C' },
      { label: '固定与税费', val: profit.unitAllocatedFixedCost + profit.unitTaxCost, color: '#64748B' },
      {
        label: profit.unitNetProfit >= 0 ? '单件净利' : '单件亏损',
        val: Math.max(0, profit.unitNetProfit),
        color: profit.unitNetProfit >= 0 ? '#0E7C55' : '#C81E1E',
      },
    ];

    const barX = cardX + 24;
    const barW = cardW - 48;
    const barH = 26;
    drawRoundedRect(ctx, barX, by, barW, barH, 6);
    ctx.fillStyle = '#E5E7EB';
    ctx.fill();

    let offsetX = barX;
    segments.forEach((seg) => {
      const segW = Math.max(0, Math.min(barW - (offsetX - barX), (seg.val / rev) * barW));
      if (segW > 1) {
        ctx.fillStyle = seg.color;
        ctx.fillRect(offsetX, by, segW, barH);
        offsetX += segW;
      }
    });

    segments.forEach((seg, idx) => {
      const col = idx % 3;
      const row = Math.floor(idx / 3);
      const lx = barX + col * (barW / 3);
      const ly = by + 56 + row * 46;
      ctx.fillStyle = seg.color;
      ctx.fillRect(lx, ly - 10, 10, 10);
      ctx.fillStyle = '#374151';
      ctx.font = '500 13px -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif';
      ctx.fillText(seg.label, lx + 16, ly);
      ctx.fillStyle = '#111827';
      ctx.font = '600 15px -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif';
      ctx.fillText(
        `${formatMoney(seg.val)} (${formatPercent((seg.val / rev) * 100)})`,
        lx + 16,
        ly + 20,
      );
    });
  });

  // 3. 市场定位与目标客户
  drawSectionCard('三、市场分析与目标客群', 210, (by) => {
    const rows = [
      `目标客户：${product.targetCustomer || '待补充'}`,
      `使用场景：${product.useScenario || '待补充'}`,
      `差异化空间：${product.differentiationSpace || '待补充'}`,
      `资料来源：${product.source || '手工调研'}（采集日期：${product.collectedAt || product.updatedAt}）`,
    ];
    let ly = by + 6;
    rows.forEach((r) => {
      ctx.fillStyle = '#374151';
      ctx.font = '400 14px -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif';
      const lines = wrapText(ctx, r, cardW - 48, 2);
      lines.forEach((l) => {
        ctx.fillText(l, cardX + 24, ly);
        ly += 22;
      });
      ly += 6;
    });
  });

  // 4. 广告投产基线
  drawSectionCard('四、广告投放边界测算', 175, (by) => {
    const items = [
      `盈亏平衡 ROAS：${ads.breakEvenRoas !== null ? `${ads.breakEvenRoas}x` : '无法回本'}`,
      `最大可承受 CPA：${formatMoney(ads.maxAffordableCpa)}`,
      `最大可承受 CPC：${formatMoney(ads.maxAffordableCpc)}`,
      `预计月总营收 (${product.estimatedMonthlyUnits}件)：${formatMoney(profit.totalRevenue)}`,
      `预计月净利润：${formatMoney(profit.totalNetProfit)}`,
      `预计投资回报率 (ROI)：${formatPercent(profit.roi)}`,
    ];
    items.forEach((text, i) => {
      const col = i % 2;
      const row = Math.floor(i / 2);
      ctx.fillStyle = '#1F2937';
      ctx.font = '500 14px -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif';
      ctx.fillText(text, cardX + 24 + col * ((cardW - 48) / 2), by + 10 + row * 32);
    });
  });

  // 5. 供应商与竞品汇总
  drawSectionCard('五、供应商与竞品横向摘要', 235, (by) => {
    ctx.fillStyle = '#111827';
    ctx.font = '600 14px -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.fillText(`已关联供应商（${supRanked.length} 家）`, cardX + 24, by + 6);
    ctx.fillStyle = '#4B5563';
    ctx.font = '400 13px -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif';
    if (supRanked.length === 0) {
      ctx.fillText('暂无关联供应商报价，请在供应商管理中补充至少 2 家对比。', cardX + 24, by + 30);
    } else {
      supRanked.slice(0, 2).forEach((s, idx) => {
        ctx.fillText(
          `${idx + 1}. ${s.supplier.name} · 综合到货 ${formatMoney(s.landedUnitCost)} · MOQ ${s.supplier.moq} · 交期 ${s.supplier.leadTimeDays}天 · 质量 ${s.supplier.qualityScore}分`,
          cardX + 24,
          by + 30 + idx * 22,
        );
      });
    }

    const cy = by + 90;
    ctx.fillStyle = '#111827';
    ctx.font = '600 14px -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.fillText(`竞品价格与差异化摘要（${compSynth.count} 个样本）`, cardX + 24, cy);
    ctx.fillStyle = '#4B5563';
    ctx.font = '400 13px -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif';
    if (compSynth.count === 0) {
      ctx.fillText('暂无竞品记录，请手动采集 3-5 个竞品样本。', cardX + 24, cy + 24);
    } else {
      ctx.fillText(
        `价格区间：${formatMoney(compSynth.minPrice)} ~ ${formatMoney(compSynth.maxPrice)}   |   均价：${formatMoney(compSynth.avgPrice)}   |   平均评分：${compSynth.avgRating ?? '—'}`,
        cardX + 24,
        cy + 24,
      );
      const diffText = `差异化切入建议：${compSynth.differentiationAdvice.join('；') || '待补充'}`;
      wrapText(ctx, diffText, cardW - 48, 2).forEach((line, idx) => {
        ctx.fillText(line, cardX + 24, cy + 48 + idx * 20);
      });
    }
  });

  // 6. 评分理由与核心风险
  drawSectionCard('六、评分依据与风险提示', 240, (by) => {
    let ly = by + 6;
    ctx.fillStyle = '#111827';
    ctx.font = '600 14px -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.fillText(`选品模型结论：${score.tierLabel}（维度完整度 ${formatPercent(score.completenessRate, 0)}）`, cardX + 24, ly);
    ly += 26;

    ctx.fillStyle = '#374151';
    ctx.font = '400 13px -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif';
    const bullets = [
      ...score.reasons.slice(0, 2),
      `核心风险：${product.mainRisks || '待补充风险评估'}`,
    ];
    bullets.forEach((b) => {
      wrapText(ctx, `• ${b}`, cardW - 48, 2).forEach((line) => {
        ctx.fillText(line, cardX + 24, ly);
        ly += 20;
      });
      ly += 6;
    });
  });

  // 7. 测试方案与下一步行动
  drawSectionCard('七、小规模测试方案与下一步行动', 180, (by) => {
    ctx.fillStyle = '#0F4C81';
    ctx.font = '600 14px -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.fillText('当前下一步行动：', cardX + 24, by + 8);
    ctx.fillStyle = '#111827';
    ctx.font = '400 14px -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif';
    wrapText(ctx, product.nextAction || '完成首批样品验收、核实平台最新费率后，启动 30-50 件小规模试卖验证转化率。', cardW - 48, 2).forEach((l, i) => {
      ctx.fillText(l, cardX + 24, by + 32 + i * 22);
    });
    ctx.fillStyle = '#6B7280';
    ctx.font = '400 13px -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif';
    wrapText(ctx, `备注：${product.notes || '无额外备注'}`, cardW - 48, 2).forEach((l, i) => {
      ctx.fillText(l, cardX + 24, by + 84 + i * 20);
    });
  });

  // Footer disclaimer
  ctx.fillStyle = '#6B7280';
  ctx.font = '400 12px -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.fillText(
    '声明：本报告基于用户本地录入参数测算生成，仅供商业决策辅助，不构成官方费率承诺或盈利保证。所有数据仅保存在本地设备。',
    40,
    Math.min(height - 32, y + 18),
  );

  return canvas;
}
