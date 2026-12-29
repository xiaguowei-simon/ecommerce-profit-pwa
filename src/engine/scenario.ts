import type { ScenarioConfig, ScenarioResult } from '../types/domain';
import { clamp, nonNegative, round2, safeDiv } from './math';

export function evaluateScenario(config: ScenarioConfig): ScenarioResult {
  const monthlyUnits = nonNegative(config.monthlyUnits);
  const fxMultiplier = config.fxMultiplier > 0 && Number.isFinite(config.fxMultiplier) ? config.fxMultiplier : 1;
  const effectivePrice = nonNegative(config.sellingPrice) * fxMultiplier;
  const procurement = nonNegative(config.procurementCost);
  const shipping = nonNegative(config.shippingPerUnit);
  const baseAdCost = nonNegative(config.adCostPerUnit);
  const cvr = clamp(config.conversionRate, 0.1, 100);
  // 转化率越低，获取同一订单的实际广告消耗越高（以 3% 为参考基线，避免用户调整转化率却对成本无感）
  const adCostAdjusted = baseAdCost * (3 / cvr);
  const returnRate = clamp(config.returnRate, 0, 100);
  const platformFeeRate = clamp(config.platformFeeRate, 0, 100);
  const fixedMonthlyCost = nonNegative(config.fixedMonthlyCost);
  const initMonths = Math.max(0.5, nonNegative(config.initialInventoryMonths) || 1);

  const monthlyRevenue = monthlyUnits * effectivePrice;
  const platformFee = (monthlyRevenue * platformFeeRate) / 100;
  const returnLoss = (monthlyRevenue * returnRate) / 100;
  const productAndShip = monthlyUnits * (procurement + shipping);
  const adTotal = monthlyUnits * adCostAdjusted;

  const monthlyCost = productAndShip + platformFee + adTotal + returnLoss + fixedMonthlyCost;
  const monthlyProfit = monthlyRevenue - monthlyCost;
  const netMarginRate =
    monthlyRevenue > 0 ? safeDiv(monthlyProfit, monthlyRevenue) * 100 : 0;

  // 资金需求 = 首批备货（月销量 × 备货月数 × 采购价）+ 1 个月推广与固定费用预备
  const capitalRequired =
    monthlyUnits * initMonths * procurement + adTotal + fixedMonthlyCost;

  const paybackMonths =
    monthlyProfit > 0 ? round2(capitalRequired / monthlyProfit) : null;

  // 最大亏损风险估算：若滞销清仓损失 60% 首批库存 + 已投入广告与固定费用
  const maxLossRisk =
    monthlyUnits * initMonths * procurement * 0.6 +
    adTotal +
    fixedMonthlyCost +
    (monthlyProfit < 0 ? Math.abs(monthlyProfit) : 0);

  return {
    id: config.id,
    name: config.name,
    presetType: config.presetType,
    monthlyRevenue: round2(monthlyRevenue),
    monthlyCost: round2(monthlyCost),
    monthlyProfit: round2(monthlyProfit),
    netMarginRate: round2(netMarginRate),
    capitalRequired: round2(capitalRequired),
    paybackMonths,
    maxLossRisk: round2(maxLossRisk),
  };
}

export function buildDefaultScenarios(base: {
  monthlyUnits: number;
  sellingPrice: number;
  procurementCost: number;
  adCostPerUnit: number;
  returnRate: number;
  shippingPerUnit: number;
  platformFeeRate: number;
}): ScenarioConfig[] {
  return [
    {
      id: 'scenario-optimistic',
      name: '乐观场景',
      presetType: 'optimistic',
      monthlyUnits: Math.round(base.monthlyUnits * 1.4),
      sellingPrice: round2(base.sellingPrice * 1.06),
      procurementCost: round2(base.procurementCost * 0.92),
      adCostPerUnit: round2(base.adCostPerUnit * 0.85),
      conversionRate: 4.2,
      returnRate: round2(Math.max(1, base.returnRate * 0.7)),
      shippingPerUnit: round2(base.shippingPerUnit * 0.95),
      fxMultiplier: 1.03,
      platformFeeRate: base.platformFeeRate,
      fixedMonthlyCost: 800,
      initialInventoryMonths: 1.5,
    },
    {
      id: 'scenario-base',
      name: '基准场景',
      presetType: 'base',
      monthlyUnits: Math.round(base.monthlyUnits),
      sellingPrice: round2(base.sellingPrice),
      procurementCost: round2(base.procurementCost),
      adCostPerUnit: round2(base.adCostPerUnit),
      conversionRate: 3.0,
      returnRate: round2(base.returnRate),
      shippingPerUnit: round2(base.shippingPerUnit),
      fxMultiplier: 1.0,
      platformFeeRate: base.platformFeeRate,
      fixedMonthlyCost: 1000,
      initialInventoryMonths: 1.5,
    },
    {
      id: 'scenario-pessimistic',
      name: '悲观场景',
      presetType: 'pessimistic',
      monthlyUnits: Math.max(10, Math.round(base.monthlyUnits * 0.55)),
      sellingPrice: round2(base.sellingPrice * 0.92),
      procurementCost: round2(base.procurementCost * 1.08),
      adCostPerUnit: round2(base.adCostPerUnit * 1.3),
      conversionRate: 1.8,
      returnRate: round2(Math.min(50, base.returnRate * 1.6)),
      shippingPerUnit: round2(base.shippingPerUnit * 1.12),
      fxMultiplier: 0.95,
      platformFeeRate: base.platformFeeRate,
      fixedMonthlyCost: 1200,
      initialInventoryMonths: 2.0,
    },
  ];
}
