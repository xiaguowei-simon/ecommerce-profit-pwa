import type {
  AdCalcInput,
  InventoryInput,
  ProductResearch,
  ProfitCalcInput,
  ProfitCalcResult,
  ReversePricingInput,
  StartupCashflowInput,
} from '../types/domain';
import { calculateProfit } from '../engine/profit';

export function productToProfitInput(product: ProductResearch): ProfitCalcInput {
  return {
    sellingPrice: product.plannedPrice,
    quantity: product.estimatedMonthlyUnits || 100,
    customerShipping: 0,
    discount: 0,
    otherRevenue: 0,
    procurementCost: product.procurementPrice,
    packagingCost: product.packagingCost,
    domesticShipping: product.domesticShipping,
    internationalShipping: product.internationalShipping,
    tariffCost: product.tariffCost,
    shrinkageCost: Math.round(product.procurementPrice * 0.02 * 100) / 100,
    otherProductCost: product.otherProcurementCost,
    platformCommissionRate: product.platformCommissionRate,
    paymentFeeRate: product.paymentFeeRate,
    platformFeeBase: 'net_price',
    platformFixedFeePerUnit: 0,
    listingFeeFixed: 0,
    storageFeeFixed: Math.round((product.storageCostPerUnit || 0) * (product.estimatedMonthlyUnits || 100)),
    fulfillmentFeePerUnit: product.fulfillmentCostPerUnit,
    adCostMode: 'per_unit',
    adCostPerUnit: product.adCostPerUnit,
    adBudgetTotal: Math.round(product.adCostPerUnit * (product.estimatedMonthlyUnits || 100)),
    influencerCommissionRate: 0,
    affiliateRate: 0,
    couponCostPerUnit: 0,
    promotionServiceFeeFixed: 0,
    refundOnlyRate: product.refundOnlyRate,
    returnRate: product.returnRate,
    returnShippingCost: Math.max(4, product.domesticShipping || 5),
    nonRecoverableLossPerReturn: Math.round((product.packagingCost + product.procurementPrice * 0.25) * 100) / 100,
    afterSalesHandlingCost: product.afterSalesCostPerUnit,
    taxMode: 'on_revenue',
    taxRate: 1,
    otherTaxPerUnit: 0,
  };
}

export function productToReverseInput(product: ProductResearch): ReversePricingInput {
  return {
    targetType: 'net_margin',
    targetValue: 20,
    monthlyUnits: product.estimatedMonthlyUnits || 100,
    procurementCost: product.procurementPrice,
    packagingAndLogisticsCost:
      product.packagingCost +
      product.domesticShipping +
      product.internationalShipping +
      product.tariffCost +
      product.fulfillmentCostPerUnit,
    adCostPerUnit: product.adCostPerUnit,
    otherVariableCostPerUnit: product.otherProcurementCost + product.afterSalesCostPerUnit,
    monthlyFixedCost: Math.round((product.storageCostPerUnit || 1) * (product.estimatedMonthlyUnits || 100)),
    platformCommissionRate: product.platformCommissionRate,
    paymentFeeRate: product.paymentFeeRate,
    influencerAndAffiliateRate: 0,
    refundAndReturnLossRate: Math.round((product.refundOnlyRate + product.returnRate * 0.65) * 100) / 100,
    revenueTaxRate: 1,
  };
}

export function productToAdInput(product: ProductResearch): AdCalcInput {
  const profit = calculateProfit(productToProfitInput(product));
  const preAdGross = Math.max(
    1,
    profit.unitSalesRevenue -
      profit.unitProductCost -
      profit.unitPlatformVariableFee -
      profit.unitTaxCost,
  );
  return {
    mode: 'forward',
    budget: Math.max(1000, Math.round(product.adCostPerUnit * (product.estimatedMonthlyUnits || 100))),
    cpm: 45,
    cpc: 1.5,
    ctr: 2.5,
    clicksInput: 1000,
    conversionRate: 3.5,
    ordersInput: 35,
    aov: product.plannedPrice || 99,
    grossProfitPerOrder: Math.round(preAdGross * 100) / 100,
    refundRate: Math.min(80, product.returnRate + product.refundOnlyRate),
    newCustomerRatio: 85,
    useCpcDirectly: true,
  };
}

export function productToCashflowInput(product: ProductResearch): StartupCashflowInput {
  const profit = calculateProfit(productToProfitInput(product));
  const varExclProc = Math.max(0, profit.unitVariableCost - product.procurementPrice);
  return {
    initialPurchaseQty: Math.max(50, product.moq || 100),
    unitProcurementCost: product.procurementPrice,
    packagingDesignFee: 800,
    sampleFee: 200,
    initialLogisticsFee: Math.round((product.domesticShipping + product.internationalShipping) * Math.max(50, product.moq || 100) * 0.25),
    storeSetupFee: 1000,
    initialAdBudget: Math.max(1000, Math.round(product.adCostPerUnit * 80)),
    otherStartupFee: 300,
    sellingPrice: product.plannedPrice,
    unitVariableFulfillmentAndFee: Math.round(varExclProc * 100) / 100,
    estimatedDailyUnits: Math.max(1, Math.round((product.estimatedMonthlyUnits || 150) / 30)),
    payoutCycleDays: product.targetPlatform === 'amazon' ? 14 : 10,
    periodMode: 'weekly',
    horizonPeriods: 12,
  };
}

export function productToInventoryInput(product: ProductResearch): InventoryInput {
  return {
    currentStock: Math.max(50, product.moq || 150),
    dailySales: Math.max(1, Math.round(((product.estimatedMonthlyUnits || 180) / 30) * 10) / 10),
    leadTimeDays: product.leadTimeDays || 12,
    safetyDays: 7,
    targetCoverDays: 30,
    unitCost: product.procurementPrice + product.packagingCost,
    sellingPrice: product.plannedPrice,
    inTransitStock: 0,
  };
}

export function estimateProductQuickMetrics(product: ProductResearch): {
  profit: ProfitCalcResult;
  startupCapital: number;
  riskLevel: 'low' | 'medium' | 'high';
} {
  const profit = calculateProfit(productToProfitInput(product));
  const startupCapital = Math.round(
    (product.moq || 100) * (product.procurementPrice + product.packagingCost) +
      product.adCostPerUnit * 50 +
      1500,
  );
  let riskLevel: 'low' | 'medium' | 'high' = 'low';
  if (
    profit.netMarginRate < 8 ||
    profit.unitNetProfit <= 0 ||
    product.returnRate + product.refundOnlyRate >= 15 ||
    (typeof product.scores.complianceSafety === 'number' && product.scores.complianceSafety < 50)
  ) {
    riskLevel = 'high';
  } else if (
    profit.netMarginRate < 16 ||
    product.competitionLevel === 'high' ||
    product.seasonality === 'strong_seasonal'
  ) {
    riskLevel = 'medium';
  }
  return { profit, startupCapital, riskLevel };
}
