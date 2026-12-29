import type { AdCalcInput, AdCalcResult } from '../types/domain';
import { clamp, nonNegative, round2, round4, safeDiv } from './math';

export function calculateAds(input: AdCalcInput): AdCalcResult {
  const warnings: string[] = [];

  const budget = nonNegative(input.budget);
  const cpmInput = nonNegative(input.cpm);
  const cpcInput = nonNegative(input.cpc);
  const ctr = clamp(input.ctr, 0, 100);
  const cvr = clamp(input.conversionRate, 0, 100);
  const aov = nonNegative(input.aov);
  const grossProfitPerOrder = input.grossProfitPerOrder; // 可为负
  const refundRate = clamp(input.refundRate, 0, 100);
  const newCustomerRatio = clamp(input.newCustomerRatio, 1, 100);

  let impressions = 0;
  let clicks = 0;
  let estimatedOrders = 0;
  let effectiveCpc = cpcInput;
  let effectiveCpm = cpmInput;

  if (input.mode === 'forward') {
    if (input.useCpcDirectly) {
      if (cpcInput > 0) {
        clicks = budget / cpcInput;
        impressions = ctr > 0 ? clicks / (ctr / 100) : 0;
        effectiveCpm = impressions > 0 ? (budget / impressions) * 1000 : 0;
      } else if (budget > 0) {
        warnings.push('CPC 为 0，无法根据预算推算点击量。');
      }
    } else {
      if (cpmInput > 0) {
        impressions = (budget / cpmInput) * 1000;
        clicks = impressions * (ctr / 100);
        effectiveCpc = clicks > 0 ? budget / clicks : 0;
      } else if (budget > 0) {
        warnings.push('CPM 为 0，无法根据预算推算曝光量。');
      }
    }
    estimatedOrders = clicks * (cvr / 100);
  } else {
    // Reverse mode: user enters target clicks / orders
    clicks = nonNegative(input.clicksInput);
    estimatedOrders =
      nonNegative(input.ordersInput) > 0
        ? nonNegative(input.ordersInput)
        : clicks * (cvr / 100);
    if (clicks <= 0 && estimatedOrders > 0 && cvr > 0) {
      clicks = estimatedOrders / (cvr / 100);
    }
    impressions = ctr > 0 ? clicks / (ctr / 100) : 0;
    effectiveCpc = clicks > 0 ? budget / clicks : cpcInput;
    effectiveCpm = impressions > 0 ? (budget / impressions) * 1000 : cpmInput;
  }

  const netOrderFactor = 1 - refundRate / 100;
  const netOrdersAfterRefund = estimatedOrders * netOrderFactor;

  const grossRevenue =
    input.attributedRevenueOverride !== null &&
    input.attributedRevenueOverride !== undefined &&
    input.attributedRevenueOverride >= 0
      ? input.attributedRevenueOverride
      : estimatedOrders * aov;
  const netAttributedRevenue = grossRevenue * netOrderFactor;

  const cpa = estimatedOrders > 0 ? budget / estimatedOrders : null;
  // CAC 衡量每个「新客户」获取成本；若老客复购占比高，CAC 会高于单笔订单 CPA
  const cac = cpa !== null ? cpa / (newCustomerRatio / 100) : null;

  const roas = budget > 0 ? safeDiv(grossRevenue, budget) : 0;
  const netRoasAfterRefund = budget > 0 ? safeDiv(netAttributedRevenue, budget) : 0;

  // 有效单单毛利贡献（退款订单不产生利润）
  const effectiveGrossProfitPerRawOrder = grossProfitPerOrder * netOrderFactor;
  const adNetProfit = estimatedOrders * effectiveGrossProfitPerRawOrder - budget;

  // 最大可承受 CPA 与 CPC（按有效净单毛利测算）
  const maxAffordableCpa = Math.max(0, effectiveGrossProfitPerRawOrder);
  const maxAffordableCpc = maxAffordableCpa * (cvr / 100);

  // 盈亏平衡 ROAS = 客单价 / (单单毛利 × (1 - 退款率))
  const breakEvenRoas =
    effectiveGrossProfitPerRawOrder > 0 && aov > 0
      ? aov / effectiveGrossProfitPerRawOrder
      : null;

  const breakEvenOrders =
    effectiveGrossProfitPerRawOrder > 0 && budget > 0
      ? Math.ceil(budget / effectiveGrossProfitPerRawOrder)
      : null;

  if (grossProfitPerOrder <= 0) {
    warnings.push('单单广告前毛利 ≤ 0，任何付费投放都会直接扩大亏损。');
  }
  if (refundRate >= 100) {
    warnings.push('退款率为 100%，净有效订单为 0，广告无法回收。');
  }
  if (cpa !== null && maxAffordableCpa > 0 && cpa > maxAffordableCpa) {
    warnings.push(
      `当前 CPA (${round2(cpa)}) 超过最大可承受 CPA (${round2(maxAffordableCpa)})，投放处于亏损状态。`,
    );
  }
  if (effectiveCpc > maxAffordableCpc && maxAffordableCpc > 0) {
    warnings.push(
      `当前实际 CPC (${round2(effectiveCpc)}) 高于盈亏平衡 CPC 上限 (${round2(maxAffordableCpc)})。`,
    );
  }

  return {
    impressions: Math.round(impressions),
    clicks: round2(clicks),
    effectiveCpc: round2(effectiveCpc),
    effectiveCpm: round2(effectiveCpm),
    estimatedOrders: round2(estimatedOrders),
    netOrdersAfterRefund: round2(netOrdersAfterRefund),
    grossRevenue: round2(grossRevenue),
    netAttributedRevenue: round2(netAttributedRevenue),
    cpa: cpa === null ? null : round2(cpa),
    cac: cac === null ? null : round2(cac),
    roas: round2(roas),
    netRoasAfterRefund: round2(netRoasAfterRefund),
    adNetProfit: round2(adNetProfit),
    breakEvenRoas: breakEvenRoas === null ? null : round2(breakEvenRoas),
    maxAffordableCpa: round2(maxAffordableCpa),
    maxAffordableCpc: round4(maxAffordableCpc),
    breakEvenOrders,
    warnings,
  };
}

export function buildAdProfitCurve(
  input: AdCalcInput,
  steps = 8,
): Array<{ budget: number; adNetProfit: number; roas: number; orders: number }> {
  const baseBudget = Math.max(500, nonNegative(input.budget));
  const maxBudget = baseBudget * 2;
  const result: Array<{ budget: number; adNetProfit: number; roas: number; orders: number }> = [];
  for (let i = 0; i <= steps; i++) {
    const b = round2((maxBudget / steps) * i);
    const calc = calculateAds({ ...input, mode: 'forward', budget: b });
    result.push({
      budget: b,
      adNetProfit: calc.adNetProfit,
      roas: calc.roas,
      orders: calc.netOrdersAfterRefund,
    });
  }
  return result;
}
