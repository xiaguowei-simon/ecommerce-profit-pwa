import type { FormulaItem, InventoryInput, InventoryResult } from '../types/domain';
import { formatInt, formatMoney, nonNegative, round2, safeDiv } from './math';

export function calculateInventory(
  input: InventoryInput,
  today: Date = new Date(),
): InventoryResult {
  const currentStock = nonNegative(input.currentStock);
  const inTransitStock = nonNegative(input.inTransitStock);
  const dailySales = nonNegative(input.dailySales);
  const leadTimeDays = nonNegative(input.leadTimeDays);
  const safetyDays = nonNegative(input.safetyDays);
  const targetCoverDays = Math.max(1, nonNegative(input.targetCoverDays) || 30);
  const unitCost = nonNegative(input.unitCost);

  const daysOfSupply = dailySales > 0 ? round2(currentStock / dailySales) : null;
  const safetyStock = Math.ceil(dailySales * safetyDays);
  const reorderPoint = Math.ceil(dailySales * leadTimeDays + safetyStock);

  // 目标备货总量 = (采购周期 + 目标可售天数 + 安全库存天数) × 日均销量
  const targetStockLevel = Math.ceil(
    dailySales * (leadTimeDays + targetCoverDays + safetyDays),
  );
  const availablePlusTransit = currentStock + inTransitStock;
  const recommendedReorderQty = Math.max(0, targetStockLevel - availablePlusTransit);

  let estimatedStockoutDate: string | null = null;
  if (daysOfSupply !== null) {
    const outDate = new Date(today.getTime() + Math.floor(daysOfSupply) * 24 * 60 * 60 * 1000);
    estimatedStockoutDate = outDate.toISOString().slice(0, 10);
  }

  const inventoryCapitalTied = round2(currentStock * unitCost);
  const monthlySalesUnits = dailySales * 30;
  const estimatedMonthlyTurnoverRate =
    currentStock > 0 ? round2(safeDiv(monthlySalesUnits, currentStock) * 100) : 0;
  const annualTurnoverTurns =
    currentStock > 0 ? round2(safeDiv(dailySales * 365, currentStock)) : 0;

  let stockoutAlert: InventoryResult['stockoutAlert'] = 'healthy';
  let slowMovingAlert = false;
  let alertMessage = '当前库存水位健康，按计划跟踪动销即可。';

  if (dailySales === 0 && currentStock > 0) {
    slowMovingAlert = true;
    alertMessage = '日均销量为 0 但仍有现货库存，存在严重滞销与资金占用风险，建议制定清仓或促销方案。';
  } else if (daysOfSupply !== null && daysOfSupply <= leadTimeDays) {
    stockoutAlert = 'critical';
    alertMessage = `预计 ${daysOfSupply} 天售罄，已低于采购交付周期 (${leadTimeDays} 天)，即使现在下单也可能断货！`;
  } else if (currentStock + inTransitStock <= reorderPoint) {
    stockoutAlert = 'warning';
    alertMessage = `现有+在途库存 (${formatInt(availablePlusTransit)} 件) 已触及再订货点 (${formatInt(reorderPoint)} 件)，建议尽快安排补货。`;
  } else if (daysOfSupply !== null && daysOfSupply > 90) {
    slowMovingAlert = true;
    alertMessage = `当前可售天数达 ${daysOfSupply} 天（>90天），库存周转偏慢，建议放缓补货并优化动销。`;
  }

  const assumptions = [
    `假设未来日均销量维持在 ${dailySales} 件/天，无突发性大促翻倍波动。`,
    `假设供应商从下单到入库稳定耗时 ${leadTimeDays} 天，安全缓冲期设为 ${safetyDays} 天。`,
    `目标补货覆盖周期为 ${targetCoverDays} 天，且已扣减当前在途库存 ${formatInt(inTransitStock)} 件。`,
  ];

  const formulas: FormulaItem[] = [
    {
      label: '预计可售天数',
      formula: '当前现货库存 ÷ 日均销量',
      valueText: daysOfSupply === null ? '无动销' : `${daysOfSupply} 天`,
    },
    {
      label: '安全库存',
      formula: 'ceil(日均销量 × 安全库存天数)',
      valueText: `${formatInt(safetyStock)} 件`,
    },
    {
      label: '再订货点 (ROP)',
      formula: 'ceil(日均销量 × 采购周期 + 安全库存)',
      valueText: `${formatInt(reorderPoint)} 件`,
    },
    {
      label: '建议补货数量',
      formula: 'max(0, ceil(日均销量 × (采购周期 + 目标覆盖天数 + 安全天数)) - 现货 - 在途)',
      valueText: `${formatInt(recommendedReorderQty)} 件`,
    },
    {
      label: '现货资金占用',
      formula: '当前现货库存 × 单件采购成本',
      valueText: formatMoney(inventoryCapitalTied),
    },
  ];

  return {
    daysOfSupply,
    reorderPoint,
    recommendedReorderQty,
    estimatedStockoutDate,
    inventoryCapitalTied,
    estimatedMonthlyTurnoverRate,
    annualTurnoverTurns,
    stockoutAlert,
    slowMovingAlert,
    alertMessage,
    assumptions,
    formulas,
  };
}
