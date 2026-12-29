import type {
  CashflowPoint,
  StartupCashflowInput,
  StartupCashflowResult,
} from '../types/domain';
import { clamp, nonNegative, round2 } from './math';

export function calculateStartupCashflow(
  input: StartupCashflowInput,
): StartupCashflowResult {
  const warnings: string[] = [];

  const initialPurchaseQty = nonNegative(input.initialPurchaseQty);
  const unitProcurementCost = nonNegative(input.unitProcurementCost);
  const packagingDesignFee = nonNegative(input.packagingDesignFee);
  const sampleFee = nonNegative(input.sampleFee);
  const initialLogisticsFee = nonNegative(input.initialLogisticsFee);
  const storeSetupFee = nonNegative(input.storeSetupFee);
  const initialAdBudget = nonNegative(input.initialAdBudget);
  const otherStartupFee = nonNegative(input.otherStartupFee);

  const sellingPrice = nonNegative(input.sellingPrice);
  const unitVarFee = nonNegative(input.unitVariableFulfillmentAndFee);
  const estimatedDailyUnits = nonNegative(input.estimatedDailyUnits);
  const payoutCycleDays = nonNegative(input.payoutCycleDays);
  const periodDays = input.periodMode === 'weekly' ? 7 : 30;
  const horizonPeriods = Math.round(clamp(input.horizonPeriods, 4, 24));

  const initialInventoryCost = initialPurchaseQty * unitProcurementCost;
  const upfrontNonInventory =
    packagingDesignFee +
    sampleFee +
    initialLogisticsFee +
    storeSetupFee +
    initialAdBudget +
    otherStartupFee;
  const totalStartupCapital = initialInventoryCost + upfrontNonInventory;

  const unitContributionBeforeInventory = sellingPrice - unitVarFee;
  const unitNetProfit = sellingPrice - unitProcurementCost - unitVarFee;

  if (unitNetProfit <= 0) {
    warnings.push('预计单件净利润 ≤ 0，持续销售无法收回启动资金。');
  }
  if (estimatedDailyUnits <= 0) {
    warnings.push('预计日均销量为 0，无法计算回本周期与现金流回笼。');
  }

  const breakEvenUnits =
    unitNetProfit > 0 ? Math.ceil(upfrontNonInventory / unitNetProfit) : null;
  // 含首批备货全部收回本金所需销量（按现金流入视角：每件回款净额 = sellingPrice - unitVarFee）
  const fullCapitalRecoveryUnits =
    unitContributionBeforeInventory > 0
      ? Math.ceil(totalStartupCapital / unitContributionBeforeInventory)
      : null;

  const estimatedPaybackDays =
    estimatedDailyUnits > 0 && fullCapitalRecoveryUnits !== null && unitNetProfit > 0
      ? Math.ceil(fullCapitalRecoveryUnits / estimatedDailyUnits + payoutCycleDays)
      : null;

  const series: CashflowPoint[] = [];
  const salesRevenueByPeriod: number[] = [];
  const lagPeriods = Math.floor(payoutCycleDays / periodDays);

  let cumulativeCashflow = -totalStartupCapital;
  let minCumulative = cumulativeCashflow;
  let remainingStock = initialPurchaseQty;

  // 第 0 期：启动投入
  series.push({
    periodIndex: 0,
    label: '启动期',
    unitsSold: 0,
    cashIn: 0,
    cashOut: round2(totalStartupCapital),
    netCashflow: round2(-totalStartupCapital),
    cumulativeCashflow: round2(cumulativeCashflow),
  });

  for (let p = 1; p <= horizonPeriods; p++) {
    const periodUnits = estimatedDailyUnits * periodDays;
    const periodGrossSales = periodUnits * sellingPrice;
    salesRevenueByPeriod.push(periodGrossSales);

    // 平台回款受回款周期延迟影响
    const settledIndex = p - 1 - lagPeriods;
    const cashIn = settledIndex >= 0 ? salesRevenueByPeriod[settledIndex] : 0;

    // 变动费用当期支付；库存耗尽后自动触发补货采购支出
    let restockCost = 0;
    remainingStock -= periodUnits;
    if (remainingStock < 0 && initialPurchaseQty > 0) {
      const restockUnits = Math.max(Math.ceil(-remainingStock), Math.ceil(periodUnits));
      restockCost = restockUnits * unitProcurementCost;
      remainingStock += restockUnits;
    } else if (initialPurchaseQty === 0) {
      restockCost = periodUnits * unitProcurementCost;
    }

    const cashOut = periodUnits * unitVarFee + restockCost;
    const netCashflow = cashIn - cashOut;
    cumulativeCashflow += netCashflow;
    if (cumulativeCashflow < minCumulative) {
      minCumulative = cumulativeCashflow;
    }

    series.push({
      periodIndex: p,
      label: input.periodMode === 'weekly' ? `第${p}周` : `第${p}月`,
      unitsSold: round2(periodUnits),
      cashIn: round2(cashIn),
      cashOut: round2(cashOut),
      netCashflow: round2(netCashflow),
      cumulativeCashflow: round2(cumulativeCashflow),
    });
  }

  const maxFundingGap = Math.max(0, round2(-minCumulative));
  const inventoryDays =
    estimatedDailyUnits > 0 ? initialPurchaseQty / estimatedDailyUnits : 0;
  const cashTurnoverDays = round2(inventoryDays + payoutCycleDays);

  if (maxFundingGap > totalStartupCapital * 1.15) {
    warnings.push(
      `受回款账期与二次补货影响，最大资金缺口 (${maxFundingGap}) 高于初始启动预算 (${round2(totalStartupCapital)})，建议预留额外周转金。`,
    );
  }

  return {
    initialInventoryCost: round2(initialInventoryCost),
    totalStartupCapital: round2(totalStartupCapital),
    unitNetProfit: round2(unitNetProfit),
    breakEvenUnits,
    estimatedPaybackDays,
    maxFundingGap,
    cashTurnoverDays,
    endingCumulativeCashflow: round2(cumulativeCashflow),
    series,
    warnings,
  };
}
