import type { CompetitorProfile, SupplierProfile } from '../types/domain';
import { nonNegative, round2 } from './math';

export interface SupplierComparisonRow {
  supplier: SupplierProfile;
  effectiveUnitPrice: number;
  landedUnitCost: number;
  moqCapital: number;
  compositeRankScore: number;
}

export function compareSuppliers(
  suppliers: SupplierProfile[],
  orderQty = 100,
): SupplierComparisonRow[] {
  const qty = Math.max(1, nonNegative(orderQty));

  const rows = suppliers.map((s) => {
    let unitPrice = nonNegative(s.unitQuote);
    if (s.tierPrices && s.tierPrices.length > 0) {
      const sorted = [...s.tierPrices].sort((a, b) => b.minQty - a.minQty);
      const matched = sorted.find((t) => qty >= t.minQty);
      if (matched) {
        unitPrice = nonNegative(matched.unitPrice);
      }
    }
    const landedUnitCost = unitPrice + nonNegative(s.shippingPerUnit);
    const moqCapital = Math.max(qty, nonNegative(s.moq)) * landedUnitCost + nonNegative(s.sampleFee);
    return {
      supplier: s,
      effectiveUnitPrice: round2(unitPrice),
      landedUnitCost: round2(landedUnitCost),
      moqCapital: round2(moqCapital),
    };
  });

  if (rows.length === 0) return [];

  const minLanded = Math.min(...rows.map((r) => r.landedUnitCost));
  const maxLanded = Math.max(...rows.map((r) => r.landedUnitCost));
  const minLead = Math.min(...rows.map((r) => nonNegative(r.supplier.leadTimeDays)));
  const maxLead = Math.max(...rows.map((r) => nonNegative(r.supplier.leadTimeDays)));

  return rows
    .map((r) => {
      const costScore =
        maxLanded > minLanded
          ? 100 - ((r.landedUnitCost - minLanded) / (maxLanded - minLanded)) * 60
          : 90;
      const leadScore =
        maxLead > minLead
          ? 100 - ((nonNegative(r.supplier.leadTimeDays) - minLead) / (maxLead - minLead)) * 50
          : 85;
      const qualityScore = Math.min(100, Math.max(0, r.supplier.qualityScore));
      const safetyScore = 100 - Math.min(100, Math.max(0, r.supplier.riskScore));
      const compositeRankScore = round2(
        costScore * 0.35 + qualityScore * 0.3 + safetyScore * 0.2 + leadScore * 0.15,
      );
      return {
        ...r,
        compositeRankScore,
      };
    })
    .sort((a, b) => b.compositeRankScore - a.compositeRankScore);
}

export interface CompetitorSynthesis {
  count: number;
  minPrice: number | null;
  maxPrice: number | null;
  avgPrice: number | null;
  medianPrice: number | null;
  avgRating: number | null;
  priceBuckets: Array<{ range: string; count: number }>;
  sellingPointsSummary: string[];
  commonStrengths: string[];
  commonWeaknesses: string[];
  differentiationAdvice: string[];
}

export function analyzeCompetitors(competitors: CompetitorProfile[]): CompetitorSynthesis {
  if (competitors.length === 0) {
    return {
      count: 0,
      minPrice: null,
      maxPrice: null,
      avgPrice: null,
      medianPrice: null,
      avgRating: null,
      priceBuckets: [],
      sellingPointsSummary: [],
      commonStrengths: [],
      commonWeaknesses: [],
      differentiationAdvice: ['暂无竞品记录，请先手动录入 3～5 个真实观察到的竞品样本。'],
    };
  }

  const effectivePrices = competitors
    .map((c) => (c.promoPrice > 0 ? c.promoPrice : c.regularPrice))
    .filter((p) => p > 0)
    .sort((a, b) => a - b);

  const minPrice = effectivePrices.length > 0 ? round2(effectivePrices[0]) : null;
  const maxPrice =
    effectivePrices.length > 0 ? round2(effectivePrices[effectivePrices.length - 1]) : null;
  const avgPrice =
    effectivePrices.length > 0
      ? round2(effectivePrices.reduce((s, p) => s + p, 0) / effectivePrices.length)
      : null;
  const medianPrice =
    effectivePrices.length > 0
      ? round2(
          effectivePrices.length % 2 === 1
            ? effectivePrices[Math.floor(effectivePrices.length / 2)]
            : (effectivePrices[effectivePrices.length / 2 - 1] +
                effectivePrices[effectivePrices.length / 2]) /
                2,
        )
      : null;

  const rated = competitors.filter((c) => c.rating > 0);
  const avgRating =
    rated.length > 0
      ? round2(rated.reduce((s, c) => s + c.rating, 0) / rated.length)
      : null;

  // 价格分布 4 区间
  const priceBuckets: Array<{ range: string; count: number }> = [];
  if (minPrice !== null && maxPrice !== null) {
    if (maxPrice === minPrice) {
      priceBuckets.push({ range: `¥${minPrice}`, count: effectivePrices.length });
    } else {
      const step = (maxPrice - minPrice) / 4;
      for (let i = 0; i < 4; i++) {
        const low = minPrice + step * i;
        const high = i === 3 ? maxPrice + 0.01 : minPrice + step * (i + 1);
        const count = effectivePrices.filter((p) => p >= low && p < high).length;
        priceBuckets.push({
          range: `¥${round2(low)}-${round2(i === 3 ? maxPrice : high)}`,
          count,
        });
      }
    }
  }

  const splitPoints = (list: string[]) =>
    list
      .flatMap((text) =>
        text
          .split(/[，,、；;\n]+/)
          .map((t) => t.trim())
          .filter(Boolean),
      )
      .filter((v, idx, arr) => arr.indexOf(v) === idx)
      .slice(0, 8);

  const sellingPointsSummary = splitPoints(competitors.map((c) => c.sellingPoints));
  const commonStrengths = splitPoints(competitors.map((c) => c.strengths));
  const commonWeaknesses = splitPoints(competitors.map((c) => c.weaknesses));
  const differentiationAdvice = splitPoints(
    competitors.map((c) => c.differentiationOpportunity),
  );

  if (differentiationAdvice.length === 0 && commonWeaknesses.length > 0) {
    differentiationAdvice.push(
      `围绕竞品高频痛点（${commonWeaknesses.slice(0, 2).join('、')}）做针对性改进，并在主图前 3 屏直接对比呈现。`,
    );
  }
  if (avgPrice !== null && maxPrice !== null && minPrice !== null && maxPrice > minPrice * 1.4) {
    differentiationAdvice.push(
      `市场价差较大（¥${minPrice} ~ ¥${maxPrice}），建议避开最低价血海，以升级材质/赠品套装切入 ¥${round2(avgPrice * 1.05)} 以上的中高端区间。`,
    );
  }

  return {
    count: competitors.length,
    minPrice,
    maxPrice,
    avgPrice,
    medianPrice,
    avgRating,
    priceBuckets,
    sellingPointsSummary,
    commonStrengths,
    commonWeaknesses,
    differentiationAdvice,
  };
}
