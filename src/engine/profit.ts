import type { FormulaItem, ProfitCalcInput, ProfitCalcResult } from '../types/domain';
import { clamp, formatMoney, formatPercent, nonNegative, round2, safeDiv } from './math';

export function calculateProfit(input: ProfitCalcInput): ProfitCalcResult {
  const warnings: string[] = [];
  const missingHints: string[] = [];

  const sellingPrice = nonNegative(input.sellingPrice);
  const quantity = nonNegative(input.quantity);
  const customerShipping = nonNegative(input.customerShipping);
  const discount = nonNegative(input.discount);
  const otherRevenue = nonNegative(input.otherRevenue);

  const procurementCost = nonNegative(input.procurementCost);
  const packagingCost = nonNegative(input.packagingCost);
  const domesticShipping = nonNegative(input.domesticShipping);
  const internationalShipping = nonNegative(input.internationalShipping);
  const tariffCost = nonNegative(input.tariffCost);
  const shrinkageCost = nonNegative(input.shrinkageCost);
  const otherProductCost = nonNegative(input.otherProductCost);

  const platformCommissionRate = clamp(input.platformCommissionRate, 0, 100);
  const paymentFeeRate = clamp(input.paymentFeeRate, 0, 100);
  const platformFixedFeePerUnit = nonNegative(input.platformFixedFeePerUnit);
  const listingFeeFixed = nonNegative(input.listingFeeFixed);
  const storageFeeFixed = nonNegative(input.storageFeeFixed);
  const fulfillmentFeePerUnit = nonNegative(input.fulfillmentFeePerUnit);

  const influencerCommissionRate = clamp(input.influencerCommissionRate, 0, 100);
  const affiliateRate = clamp(input.affiliateRate, 0, 100);
  const couponCostPerUnit = nonNegative(input.couponCostPerUnit);
  const promotionServiceFeeFixed = nonNegative(input.promotionServiceFeeFixed);

  let refundOnlyRate = clamp(input.refundOnlyRate, 0, 100);
  let returnRate = clamp(input.returnRate, 0, 100);
  const returnShippingCost = nonNegative(input.returnShippingCost);
  const nonRecoverableLossPerReturn = nonNegative(input.nonRecoverableLossPerReturn);
  const afterSalesHandlingCost = nonNegative(input.afterSalesHandlingCost);

  const taxRate = clamp(input.taxRate, 0, 100);
  const otherTaxPerUnit = nonNegative(input.otherTaxPerUnit);

  // 缺失数据提示
  if (sellingPrice <= 0) {
    missingHints.push('尚未填写商品售价，收入与毛利率无法有效评估。');
  }
  if (procurementCost <= 0) {
    missingHints.push('采购成本为 0，若为实物商品请补充真实采购单价。');
  }
  if (quantity <= 0) {
    missingHints.push('销售数量为 0，仅展示单件测算结果，固定成本无法分摊。');
  }
  if (discount > sellingPrice && sellingPrice > 0) {
    warnings.push('优惠折扣高于商品原售价，折后商品售价已按 0 处理。');
  }
  if (refundOnlyRate + returnRate > 100) {
    warnings.push(
      `仅退款率 (${refundOnlyRate}%) 与退货率 (${returnRate}%) 之和超过 100%，系统已按比例归一化至 100% 避免重复扣除。`,
    );
    const totalR = refundOnlyRate + returnRate;
    refundOnlyRate = (refundOnlyRate / totalR) * 100;
    returnRate = (returnRate / totalR) * 100;
  }

  // 1. 销售收入
  const unitNetPrice = Math.max(0, sellingPrice - discount);
  const unitSalesRevenue = unitNetPrice + customerShipping + otherRevenue;

  // 2. 单件商品变动成本（COGS）
  const unitProductCost =
    procurementCost +
    packagingCost +
    domesticShipping +
    internationalShipping +
    tariffCost +
    shrinkageCost +
    otherProductCost;

  // 3. 平台抽成与变动平台费用（明确计费基数）
  const platformFeeBaseAmount =
    input.platformFeeBase === 'gross_with_shipping' ? unitSalesRevenue : unitNetPrice;
  const platformRateSum = platformCommissionRate + paymentFeeRate;
  const unitPlatformVariableFee =
    (platformFeeBaseAmount * platformRateSum) / 100 +
    platformFixedFeePerUnit +
    fulfillmentFeePerUnit;

  // 4. 营销变动费用（广告费严格按单件模式或总预算模式二选一，绝不重复计算）
  const unitAdCostEffective =
    input.adCostMode === 'total_budget'
      ? quantity > 0
        ? nonNegative(input.adBudgetTotal) / quantity
        : 0
      : nonNegative(input.adCostPerUnit);

  if (input.adCostMode === 'total_budget' && quantity <= 0 && nonNegative(input.adBudgetTotal) > 0) {
    warnings.push('已选择按总广告预算分摊，但销售数量为 0，单件广告成本暂按 0 显示。');
  }

  const marketingRateSum = influencerCommissionRate + affiliateRate;
  const unitMarketingVariableFee =
    unitAdCostEffective + (platformFeeBaseAmount * marketingRateSum) / 100 + couponCostPerUnit;

  // 5. 售后损失（仅退款与退货互斥，避免重复扣除商品成本）
  // 仅退款：商品未退回，进货成本已在 unitProductCost 中计入一次，此处仅计被退回的销售收入损失。
  const refundOnlyLossPerUnit = (refundOnlyRate / 100) * unitSalesRevenue;
  // 退货退款：商品退回，可二次销售残值 = max(0, unitProductCost - nonRecoverableLossPerReturn) 冲抵进货成本，
  // 实际净损失 = 退回收入 - 可回收商品残值 + 退货运费 + 售后处理费。
  const cappedNonRecoverable = Math.min(unitProductCost, nonRecoverableLossPerReturn);
  const recoverableGoodsValue = Math.max(0, unitProductCost - cappedNonRecoverable);
  const singleReturnNetImpact = Math.max(
    0,
    unitSalesRevenue - recoverableGoodsValue + returnShippingCost + afterSalesHandlingCost,
  );
  const returnLossPerUnit = (returnRate / 100) * singleReturnNetImpact;
  const unitAfterSalesLoss = refundOnlyLossPerUnit + returnLossPerUnit;

  // 6. 固定成本（不随销量线性变动，与变动成本严格分离）
  const totalFixedCost = listingFeeFixed + storageFeeFixed + promotionServiceFeeFixed;
  const unitAllocatedFixedCost = quantity > 0 ? totalFixedCost / quantity : 0;

  // 7. 税费（简化模型：按营收简算 或 按税前利润计提）
  const revenueTaxPerUnit =
    input.taxMode === 'on_revenue' ? (unitSalesRevenue * taxRate) / 100 : 0;

  const unitVariableCostBeforeProfitTax =
    unitProductCost +
    unitPlatformVariableFee +
    unitMarketingVariableFee +
    unitAfterSalesLoss +
    revenueTaxPerUnit +
    otherTaxPerUnit;

  const unitContributionMargin = unitSalesRevenue - unitVariableCostBeforeProfitTax;
  const preTaxNetProfitPerUnit = unitContributionMargin - unitAllocatedFixedCost;

  const profitTaxPerUnit =
    input.taxMode === 'on_profit' && preTaxNetProfitPerUnit > 0
      ? (preTaxNetProfitPerUnit * taxRate) / 100
      : 0;

  const unitTaxCost = revenueTaxPerUnit + profitTaxPerUnit + otherTaxPerUnit;
  const unitVariableCost = unitVariableCostBeforeProfitTax + profitTaxPerUnit;
  const unitTotalCost = unitVariableCost + unitAllocatedFixedCost;

  // 8. 利润与核心比率（严格区分毛利率与加价率）
  const unitGrossProfit = unitSalesRevenue - unitProductCost;
  const grossMarginRate =
    unitSalesRevenue > 0 ? safeDiv(unitGrossProfit, unitSalesRevenue) * 100 : 0;
  const markupRate = unitProductCost > 0 ? safeDiv(unitGrossProfit, unitProductCost) * 100 : 0;
  const unitNetProfit = unitSalesRevenue - unitTotalCost;
  const netMarginRate = unitSalesRevenue > 0 ? safeDiv(unitNetProfit, unitSalesRevenue) * 100 : 0;

  // 9. 汇总指标
  const totalRevenue = unitSalesRevenue * quantity;
  const totalVariableCost = unitVariableCost * quantity;
  const totalCost = totalVariableCost + totalFixedCost;
  const totalGrossProfit = unitGrossProfit * quantity;
  const totalNetProfit = totalRevenue - totalCost;
  const roi = totalCost > 0 ? safeDiv(totalNetProfit, totalCost) * 100 : 0;

  // 10. 盈亏平衡售价（解析求解，考虑所有按售价比例变动的费率）
  const proportionalRateDecimal =
    (platformCommissionRate +
      paymentFeeRate +
      influencerCommissionRate +
      affiliateRate +
      refundOnlyRate +
      returnRate +
      (input.taxMode === 'on_revenue' ? taxRate : 0)) /
    100;

  // 当售价变动时，与售价无关的固定/单件成本项之和
  const nonPriceDependentUnitCost =
    unitProductCost +
    platformFixedFeePerUnit +
    fulfillmentFeePerUnit +
    unitAdCostEffective +
    couponCostPerUnit +
    otherTaxPerUnit +
    unitAllocatedFixedCost +
    (returnRate / 100) * (returnShippingCost + afterSalesHandlingCost - recoverableGoodsValue);

  const shippingAndOtherOffset = customerShipping + otherRevenue;
  const baseShippingFee =
    input.platformFeeBase === 'gross_with_shipping'
      ? (shippingAndOtherOffset * (platformCommissionRate + paymentFeeRate + marketingRateSum)) / 100
      : 0;
  const otherProportionalOnShipping =
    (shippingAndOtherOffset *
      (refundOnlyRate + returnRate + (input.taxMode === 'on_revenue' ? taxRate : 0))) /
    100;

  let breakEvenPrice: number | null = null;
  if (proportionalRateDecimal >= 1) {
    warnings.push(
      `按售价比例收取的综合费率已达 ${round2(proportionalRateDecimal * 100)}%（≥100%），不存在可盈利的盈亏平衡售价。`,
    );
  } else {
    const numerator =
      nonPriceDependentUnitCost +
      baseShippingFee +
      otherProportionalOnShipping -
      shippingAndOtherOffset;
    const netPriceBreakEven = Math.max(0, numerator / (1 - proportionalRateDecimal));
    breakEvenPrice = round2(netPriceBreakEven + discount);
  }

  // 11. 盈亏平衡销量
  let breakEvenUnits: number | null = null;
  if (unitContributionMargin <= 0) {
    warnings.push('单件贡献利润 ≤ 0，每多卖一件亏损会扩大，无法通过增加销量回本。');
    breakEvenUnits = null;
  } else if (totalFixedCost === 0) {
    breakEvenUnits = 1;
  } else {
    breakEvenUnits = Math.ceil(totalFixedCost / unitContributionMargin);
  }

  if (unitNetProfit < 0 && sellingPrice > 0) {
    warnings.push('当前参数下预计单件净利润为负，请核查定价、广告成本或退货率。');
  }
  if (proportionalRateDecimal > 0.65 && proportionalRateDecimal < 1) {
    warnings.push('按售价比例扣除的佣金/支付/推广/退货合计超过 65%，定价杠杆风险较高。');
  }

  const formulas: FormulaItem[] = [
    {
      label: '单件有效销售收入',
      formula: 'max(0, 商品售价 - 优惠折扣) + 客户付运费 + 其他收入',
      valueText: formatMoney(round2(unitSalesRevenue)),
    },
    {
      label: '单件商品成本 (COGS)',
      formula: '采购 + 包装 + 国内运费 + 国际运费 + 关税 + 损耗 + 其他商品成本',
      valueText: formatMoney(round2(unitProductCost)),
    },
    {
      label: '单件毛利润 & 毛利率',
      formula: '毛利润 = 单件收入 - 商品成本；毛利率 = 毛利润 ÷ 单件收入',
      valueText: `${formatMoney(round2(unitGrossProfit))} (${formatPercent(round2(grossMarginRate))})`,
      note: '毛利率以售价为分母，绝不等于加价率。',
    },
    {
      label: '加价率 (Markup)',
      formula: '加价率 = (单件收入 - 商品成本) ÷ 商品成本',
      valueText: formatPercent(round2(markupRate)),
      note: '加价率以采购商品成本为分母，用于采购倍价参考。',
    },
    {
      label: '单件平台变动费',
      formula: `计费基数(${input.platformFeeBase === 'gross_with_shipping' ? '含运费实收' : '折后商品价'}) × (佣金${platformCommissionRate}% + 支付${paymentFeeRate}%) + 单件固定费 + 配送费`,
      valueText: formatMoney(round2(unitPlatformVariableFee)),
    },
    {
      label: '单件营销变动费',
      formula:
        input.adCostMode === 'total_budget'
          ? '总广告预算 ÷ 销量 + 达人/联盟佣金 + 优惠券（避免重复计算）'
          : '单件广告费 + 达人/联盟佣金 + 优惠券（避免重复计算）',
      valueText: formatMoney(round2(unitMarketingVariableFee)),
    },
    {
      label: '单件售后摊销损失（去重模型）',
      formula: '仅退款率×单件收入 + 退货率×(单件收入 - 可回收货值 + 退货运费 + 售后处理费)',
      valueText: formatMoney(round2(unitAfterSalesLoss)),
      note: '仅退款与退货率严格互斥，已避免对同一订单重复扣除商品成本。',
    },
    {
      label: '税费简化模型',
      formula:
        input.taxMode === 'on_revenue'
          ? `按营收简算：单件收入 × ${taxRate}% + 其他单件税费`
          : `按利润计提：max(0, 税前单件净利) × ${taxRate}% + 其他单件税费`,
      valueText: formatMoney(round2(unitTaxCost)),
      note: '实际税务请以企业适用税种及当地法规为准。',
    },
    {
      label: '单件贡献利润',
      formula: '单件收入 - 单件全部变动成本（不含批次固定成本）',
      valueText: formatMoney(round2(unitContributionMargin)),
    },
    {
      label: '单件预计净利润 & 净利率',
      formula: '单件收入 - (单件变动成本 + 分摊固定成本)',
      valueText: `${formatMoney(round2(unitNetProfit))} (${formatPercent(round2(netMarginRate))})`,
    },
    {
      label: '盈亏平衡销量',
      formula: '总固定成本 ÷ 单件贡献利润（向上取整）',
      valueText: breakEvenUnits === null ? '无法回本' : `${breakEvenUnits} 件`,
    },
    {
      label: '投资回报率 (ROI)',
      formula: '总预计净利润 ÷ 总投入成本 × 100%',
      valueText: formatPercent(round2(roi)),
    },
  ];

  return {
    unitNetPrice: round2(unitNetPrice),
    unitSalesRevenue: round2(unitSalesRevenue),
    unitProductCost: round2(unitProductCost),
    unitPlatformVariableFee: round2(unitPlatformVariableFee),
    unitMarketingVariableFee: round2(unitMarketingVariableFee),
    unitAdCostEffective: round2(unitAdCostEffective),
    unitAfterSalesLoss: round2(unitAfterSalesLoss),
    unitTaxCost: round2(unitTaxCost),
    unitVariableCost: round2(unitVariableCost),
    unitAllocatedFixedCost: round2(unitAllocatedFixedCost),
    unitTotalCost: round2(unitTotalCost),

    unitGrossProfit: round2(unitGrossProfit),
    grossMarginRate: round2(grossMarginRate),
    markupRate: round2(markupRate),
    unitContributionMargin: round2(unitContributionMargin),
    unitNetProfit: round2(unitNetProfit),
    netMarginRate: round2(netMarginRate),

    totalRevenue: round2(totalRevenue),
    totalVariableCost: round2(totalVariableCost),
    totalFixedCost: round2(totalFixedCost),
    totalCost: round2(totalCost),
    totalGrossProfit: round2(totalGrossProfit),
    totalNetProfit: round2(totalNetProfit),

    breakEvenPrice,
    breakEvenUnits,
    roi: round2(roi),
    effectiveFeeRatePercent: round2(proportionalRateDecimal * 100),

    warnings,
    missingHints,
    formulas,
  };
}
