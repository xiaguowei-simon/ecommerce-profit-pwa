import type { ReversePricingInput, ReversePricingResult } from '../types/domain';
import { clamp, nonNegative, round2, safeDiv } from './math';

export function calculateReversePricing(input: ReversePricingInput): ReversePricingResult {
  const warnings: string[] = [];

  const monthlyUnits = nonNegative(input.monthlyUnits);
  const procurementCost = nonNegative(input.procurementCost);
  const packagingAndLogisticsCost = nonNegative(input.packagingAndLogisticsCost);
  const adCostPerUnit = nonNegative(input.adCostPerUnit);
  const otherVariableCostPerUnit = nonNegative(input.otherVariableCostPerUnit);
  const monthlyFixedCost = nonNegative(input.monthlyFixedCost);

  const platformCommissionRate = clamp(input.platformCommissionRate, 0, 100);
  const paymentFeeRate = clamp(input.paymentFeeRate, 0, 100);
  const influencerAndAffiliateRate = clamp(input.influencerAndAffiliateRate, 0, 100);
  const refundAndReturnLossRate = clamp(input.refundAndReturnLossRate, 0, 100);
  const revenueTaxRate = clamp(input.revenueTaxRate, 0, 100);

  const totalProportionalRate =
    platformCommissionRate +
    paymentFeeRate +
    influencerAndAffiliateRate +
    refundAndReturnLossRate +
    revenueTaxRate;
  const r = totalProportionalRate / 100;

  const fixedPerUnit = monthlyUnits > 0 ? monthlyFixedCost / monthlyUnits : 0;
  const productCost = procurementCost + packagingAndLogisticsCost;
  const baseUnitCost =
    productCost + adCostPerUnit + otherVariableCostPerUnit + fixedPerUnit;

  if (r >= 1) {
    return {
      feasible: false,
      infeasibleReason: `按售价比例扣除的综合费率已达到 ${round2(totalProportionalRate)}%（≥100%），无论如何提高售价都无法覆盖比例扣点。`,
      minBreakEvenPrice: null,
      targetPrice: null,
      suggestedTestRange: null,
      maxAffordableProcurement: null,
      maxAffordableAdCost: null,
      projectedUnitProfit: null,
      projectedGrossMargin: null,
      projectedNetMargin: null,
      totalProportionalRate: round2(totalProportionalRate),
      warnings: ['请先核查佣金、支付手续费、达人抽成与退款折损率设置。'],
    };
  }

  const minBreakEvenPrice = baseUnitCost / (1 - r);
  const targetVal = input.targetValue;
  let targetPrice: number | null = null;
  let infeasibleReason: string | null = null;

  switch (input.targetType) {
    case 'gross_margin': {
      const m = targetVal / 100;
      if (m < 0 || m >= 1) {
        infeasibleReason = '目标毛利率必须大于等于 0% 且严格小于 100%。';
      } else if (productCost <= 0) {
        infeasibleReason = '采购及包装物流成本为 0，无法按目标毛利率反推售价。';
      } else {
        targetPrice = productCost / (1 - m);
        if (targetPrice < minBreakEvenPrice) {
          warnings.push(
            `按目标毛利率反推的售价 (${round2(targetPrice)}) 低于综合盈亏平衡售价 (${round2(minBreakEvenPrice)})，说明平台/广告/退货费用占比过高，此价位实际仍会亏损。`,
          );
        }
      }
      break;
    }

    case 'net_margin': {
      const m = targetVal / 100;
      if (m < 0 || m >= 1) {
        infeasibleReason = '目标净利率必须在 0% 到 100% 之间（不含 100%）。';
      } else if (1 - r - m <= 0) {
        infeasibleReason = `目标净利率 (${round2(targetVal)}%) + 综合比例费率 (${round2(totalProportionalRate)}%) = ${round2(targetVal + totalProportionalRate)}% ≥ 100%，数学上无法通过涨价实现。请降低比例费率或调低目标净利率至 ${round2(Math.max(0, 100 - totalProportionalRate - 1))}% 以下。`;
      } else {
        targetPrice = baseUnitCost / (1 - r - m);
      }
      break;
    }

    case 'unit_profit': {
      if (targetVal < 0) {
        infeasibleReason = '目标单件利润不能为负数。';
      } else {
        targetPrice = (baseUnitCost + targetVal) / (1 - r);
      }
      break;
    }

    case 'monthly_profit': {
      if (monthlyUnits <= 0) {
        infeasibleReason = '按目标月利润反推售价时，预计月销量必须大于 0。';
      } else if (targetVal < 0) {
        infeasibleReason = '目标月利润不能为负数。';
      } else {
        const requiredUnitProfit = targetVal / monthlyUnits;
        targetPrice = (baseUnitCost + requiredUnitProfit) / (1 - r);
      }
      break;
    }

    case 'roi': {
      const k = targetVal / 100;
      if (k < 0) {
        infeasibleReason = '目标投资回报率 (ROI) 不能为负数。';
      } else {
        const denom = 1 - r * (1 + k);
        if (denom <= 0) {
          const maxRoi = r > 0 ? Math.floor((1 / r - 1) * 100) : 9999;
          infeasibleReason = `当前综合比例费率 (${round2(totalProportionalRate)}%) 下，目标 ROI (${round2(targetVal)}%) 超过了理论上限（约 ${maxRoi}%），因为涨价会同步放大按比例收取的平台费与税费。`;
        } else {
          targetPrice = (baseUnitCost * (1 + k)) / denom;
        }
      }
      break;
    }
  }

  if (infeasibleReason || targetPrice === null || !Number.isFinite(targetPrice)) {
    return {
      feasible: false,
      infeasibleReason: infeasibleReason ?? '当前目标参数无法求解有效售价。',
      minBreakEvenPrice: round2(minBreakEvenPrice),
      targetPrice: null,
      suggestedTestRange: null,
      maxAffordableProcurement: null,
      maxAffordableAdCost: null,
      projectedUnitProfit: null,
      projectedGrossMargin: null,
      projectedNetMargin: null,
      totalProportionalRate: round2(totalProportionalRate),
      warnings,
    };
  }

  const proportionalCostAtTarget = targetPrice * r;
  const projectedUnitProfit = targetPrice - proportionalCostAtTarget - baseUnitCost;
  const projectedGrossMargin =
    targetPrice > 0 ? safeDiv(targetPrice - productCost, targetPrice) * 100 : 0;
  const projectedNetMargin =
    targetPrice > 0 ? safeDiv(projectedUnitProfit, targetPrice) * 100 : 0;

  // 在该目标售价下，维持不亏损（净利=0）时可承受的最高采购价与最高广告费
  const nonProcurementUnitCost =
    packagingAndLogisticsCost + adCostPerUnit + otherVariableCostPerUnit + fixedPerUnit;
  const maxAffordableProcurement = Math.max(
    0,
    targetPrice * (1 - r) - nonProcurementUnitCost,
  );

  const nonAdUnitCost =
    procurementCost + packagingAndLogisticsCost + otherVariableCostPerUnit + fixedPerUnit;
  const maxAffordableAdCost = Math.max(0, targetPrice * (1 - r) - nonAdUnitCost);

  const lowTest = Math.max(minBreakEvenPrice, targetPrice * 0.94);
  const highTest = targetPrice * 1.12;

  return {
    feasible: true,
    infeasibleReason: null,
    minBreakEvenPrice: round2(minBreakEvenPrice),
    targetPrice: round2(targetPrice),
    suggestedTestRange: [round2(lowTest), round2(highTest)],
    maxAffordableProcurement: round2(maxAffordableProcurement),
    maxAffordableAdCost: round2(maxAffordableAdCost),
    projectedUnitProfit: round2(projectedUnitProfit),
    projectedGrossMargin: round2(projectedGrossMargin),
    projectedNetMargin: round2(projectedNetMargin),
    totalProportionalRate: round2(totalProportionalRate),
    warnings,
  };
}
