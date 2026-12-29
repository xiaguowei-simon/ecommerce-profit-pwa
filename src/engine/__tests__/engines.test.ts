import { describe, expect, it } from 'vitest';
import { calculateProfit } from '../profit';
import { calculateReversePricing } from '../reversePricing';
import { buildAdProfitCurve, calculateAds } from '../ads';
import { DEFAULT_SCORING_WEIGHTS, evaluateProductScore } from '../scoring';
import { compareAcrossPlatforms } from '../platformCompare';
import { calculateCrossBorder } from '../crossBorder';
import { calculateStartupCashflow } from '../cashflow';
import { buildDefaultScenarios, evaluateScenario } from '../scenario';
import { calculateInventory } from '../inventory';
import { analyzeCompetitors, compareSuppliers } from '../marketCompare';
import type { PlatformTemplate, ProfitCalcInput } from '../../types/domain';

const baseProfitInput: ProfitCalcInput = {
  sellingPrice: 100,
  quantity: 100,
  customerShipping: 0,
  discount: 0,
  otherRevenue: 0,
  procurementCost: 30,
  packagingCost: 3,
  domesticShipping: 5,
  internationalShipping: 0,
  tariffCost: 0,
  shrinkageCost: 1,
  otherProductCost: 1,
  platformCommissionRate: 5,
  paymentFeeRate: 1,
  platformFeeBase: 'net_price',
  platformFixedFeePerUnit: 0,
  listingFeeFixed: 500,
  storageFeeFixed: 300,
  fulfillmentFeePerUnit: 0,
  adCostMode: 'per_unit',
  adCostPerUnit: 12,
  adBudgetTotal: 99999, // must be ignored in per_unit mode
  influencerCommissionRate: 0,
  affiliateRate: 0,
  couponCostPerUnit: 0,
  promotionServiceFeeFixed: 200,
  refundOnlyRate: 2,
  returnRate: 5,
  returnShippingCost: 6,
  nonRecoverableLossPerReturn: 10,
  afterSalesHandlingCost: 2,
  taxMode: 'on_revenue',
  taxRate: 3,
  otherTaxPerUnit: 0,
};

describe('calculateProfit', () => {
  it('distinguishes gross margin from markup and avoids double-counting ads', () => {
    const res = calculateProfit(baseProfitInput);
    expect(res.unitSalesRevenue).toBe(100);
    expect(res.unitProductCost).toBe(40);
    expect(res.unitGrossProfit).toBe(60);
    expect(res.grossMarginRate).toBe(60); // 60 / 100
    expect(res.markupRate).toBe(150); // 60 / 40
    // adCostMode = 'per_unit' must ignore adBudgetTotal
    expect(res.unitAdCostEffective).toBe(12);
    expect(res.totalFixedCost).toBe(1000); // 500 + 300 + 200
    expect(res.unitAllocatedFixedCost).toBe(10); // 1000 / 100
    expect(res.unitNetProfit).toBeGreaterThan(0);
    expect(res.breakEvenPrice).not.toBeNull();
    expect(res.breakEvenUnits).not.toBeNull();
    expect(res.formulas.length).toBeGreaterThan(8);
  });

  it('uses total_budget divided by quantity without double counting', () => {
    const res = calculateProfit({
      ...baseProfitInput,
      adCostMode: 'total_budget',
      adCostPerUnit: 50,
      adBudgetTotal: 1500,
      quantity: 100,
    });
    expect(res.unitAdCostEffective).toBe(15);
  });

  it('handles zero quantity, zero price, zero cost without NaN or Infinity', () => {
    const res = calculateProfit({
      ...baseProfitInput,
      sellingPrice: 0,
      quantity: 0,
      procurementCost: 0,
      packagingCost: 0,
      domesticShipping: 0,
      shrinkageCost: 0,
      otherProductCost: 0,
    });
    expect(Number.isFinite(res.grossMarginRate)).toBe(true);
    expect(Number.isFinite(res.markupRate)).toBe(true);
    expect(Number.isFinite(res.netMarginRate)).toBe(true);
    expect(Number.isFinite(res.roi)).toBe(true);
    expect(res.missingHints.length).toBeGreaterThan(0);
  });

  it('normalizes refundOnlyRate + returnRate > 100% and handles extreme fee rates >= 100%', () => {
    const res = calculateProfit({
      ...baseProfitInput,
      platformCommissionRate: 60,
      paymentFeeRate: 30,
      refundOnlyRate: 70,
      returnRate: 60,
    });
    expect(res.breakEvenPrice).toBeNull();
    expect(res.warnings.some((w) => w.includes('归一化'))).toBe(true);
    expect(res.warnings.some((w) => w.includes('≥100%'))).toBe(true);
  });

  it('supports profit-based simplified tax mode (zero tax on loss)', () => {
    const lossRes = calculateProfit({
      ...baseProfitInput,
      sellingPrice: 30,
      taxMode: 'on_profit',
      taxRate: 25,
    });
    expect(lossRes.unitNetProfit).toBeLessThan(0);
    expect(lossRes.unitTaxCost).toBe(0);
  });
});

describe('calculateReversePricing', () => {
  it('solves target net margin accurately including proportional platform fees', () => {
    const res = calculateReversePricing({
      targetType: 'net_margin',
      targetValue: 20,
      monthlyUnits: 100,
      procurementCost: 30,
      packagingAndLogisticsCost: 10,
      adCostPerUnit: 10,
      otherVariableCostPerUnit: 0,
      monthlyFixedCost: 1000, // 10 per unit -> total base = 60
      platformCommissionRate: 10,
      paymentFeeRate: 2,
      influencerAndAffiliateRate: 5,
      refundAndReturnLossRate: 3,
      revenueTaxRate: 0,
    });
    // baseUnitCost = 60, r = 0.20, target net margin = 0.20 => P = 60 / (1 - 0.20 - 0.20) = 100
    expect(res.feasible).toBe(true);
    expect(res.targetPrice).toBe(100);
    expect(res.minBreakEvenPrice).toBe(75); // 60 / 0.8
    expect(res.projectedNetMargin).toBe(20);
  });

  it('flags mathematically impossible targets with clear reason', () => {
    const res = calculateReversePricing({
      targetType: 'net_margin',
      targetValue: 75,
      monthlyUnits: 100,
      procurementCost: 20,
      packagingAndLogisticsCost: 5,
      adCostPerUnit: 5,
      otherVariableCostPerUnit: 0,
      monthlyFixedCost: 0,
      platformCommissionRate: 20,
      paymentFeeRate: 5,
      influencerAndAffiliateRate: 5,
      refundAndReturnLossRate: 5,
      revenueTaxRate: 0,
    });
    expect(res.feasible).toBe(false);
    expect(res.infeasibleReason).toContain('数学上无法通过涨价实现');
  });

  it('solves target ROI and flags infeasible ROI', () => {
    const ok = calculateReversePricing({
      targetType: 'roi',
      targetValue: 50,
      monthlyUnits: 100,
      procurementCost: 20,
      packagingAndLogisticsCost: 5,
      adCostPerUnit: 5,
      otherVariableCostPerUnit: 0,
      monthlyFixedCost: 0,
      platformCommissionRate: 10,
      paymentFeeRate: 0,
      influencerAndAffiliateRate: 0,
      refundAndReturnLossRate: 0,
      revenueTaxRate: 0,
    });
    expect(ok.feasible).toBe(true);
    expect(ok.targetPrice).toBeGreaterThan(ok.minBreakEvenPrice ?? 0);

    const fail = calculateReversePricing({
      targetType: 'roi',
      targetValue: 500,
      monthlyUnits: 100,
      procurementCost: 20,
      packagingAndLogisticsCost: 5,
      adCostPerUnit: 5,
      otherVariableCostPerUnit: 0,
      monthlyFixedCost: 0,
      platformCommissionRate: 25,
      paymentFeeRate: 0,
      influencerAndAffiliateRate: 0,
      refundAndReturnLossRate: 0,
      revenueTaxRate: 0,
    });
    expect(fail.feasible).toBe(false);
  });
});

describe('calculateAds', () => {
  it('computes forward metrics, CAC vs CPA, breakeven ROAS, max CPC/CPA', () => {
    const res = calculateAds({
      mode: 'forward',
      budget: 2000,
      cpm: 40,
      cpc: 2,
      ctr: 2,
      clicksInput: 0,
      conversionRate: 4,
      ordersInput: 0,
      aov: 150,
      grossProfitPerOrder: 75,
      refundRate: 10,
      newCustomerRatio: 80,
      useCpcDirectly: true,
    });
    expect(res.clicks).toBe(1000);
    expect(res.estimatedOrders).toBe(40);
    expect(res.cpa).toBe(50);
    expect(res.cac).toBe(62.5); // 50 / 0.8
    expect(res.roas).toBe(3); // (40 * 150) / 2000
    expect(res.maxAffordableCpa).toBe(67.5); // 75 * 0.9
    expect(res.maxAffordableCpc).toBe(2.7); // 67.5 * 0.04
    expect(res.adNetProfit).toBe(700); // 40 * 67.5 - 2000
    const curve = buildAdProfitCurve({
      mode: 'forward',
      budget: 2000,
      cpm: 40,
      cpc: 2,
      ctr: 2,
      clicksInput: 0,
      conversionRate: 4,
      ordersInput: 0,
      aov: 150,
      grossProfitPerOrder: 75,
      refundRate: 10,
      newCustomerRatio: 80,
      useCpcDirectly: true,
    });
    expect(curve.length).toBe(9);
  });
});

describe('evaluateProductScore', () => {
  it('marks missing dimensions as pending instead of 0 or 100', () => {
    const res = evaluateProductScore(
      {
        marketDemand: 80,
        grossMargin: 80,
        netMargin: 80,
        competition: 80,
        supplyChain: 80,
      },
      DEFAULT_SCORING_WEIGHTS,
    );
    expect(res.filledCount).toBe(5);
    expect(res.missingDimensions.length).toBe(10);
    expect(res.totalScore).toBe(80);
    expect(res.tier).toBe('small_test'); // completeness < 60% prevents deep_research
  });

  it('downgrades tier when compliance or netMargin hits redline', () => {
    const allHigh = Object.fromEntries(
      Object.keys(DEFAULT_SCORING_WEIGHTS).map((k) => [k, 88]),
    );
    const res = evaluateProductScore(
      { ...allHigh, complianceSafety: 25 },
      DEFAULT_SCORING_WEIGHTS,
    );
    expect(res.tier).toBe('cautious');
    expect(res.reasons.some((r) => r.includes('红线'))).toBe(true);
  });
});

describe('compareAcrossPlatforms', () => {
  it('compares multiple platforms accurately', () => {
    const templates: PlatformTemplate[] = [
      {
        id: 'taobao',
        name: '淘宝',
        region: 'domestic',
        commissionRate: 0.6,
        paymentFeeRate: 0.6,
        adCostRate: 12,
        logisticsFeePerUnit: 5,
        storageFeePerUnit: 1,
        returnCostRate: 4,
        fixedFeePerUnit: 0,
        payoutDays: 10,
        updatedAt: '2026-01-01',
        officialDocUrl: 'https://rulechannel.taobao.com/',
        note: '示例参数',
      },
      {
        id: 'amazon',
        name: 'Amazon',
        region: 'cross_border',
        commissionRate: 15,
        paymentFeeRate: 1,
        adCostRate: 15,
        logisticsFeePerUnit: 25,
        storageFeePerUnit: 3,
        returnCostRate: 6,
        fixedFeePerUnit: 0,
        payoutDays: 14,
        updatedAt: '2026-01-01',
        officialDocUrl: 'https://sell.amazon.com/pricing',
        note: '示例参数',
      },
    ];
    const rows = compareAcrossPlatforms(
      { sellingPrice: 120, procurementCost: 30, packagingCost: 3, monthlyUnits: 300 },
      templates,
    );
    expect(rows).toHaveLength(2);
    expect(rows[0].unitProfit).toBeGreaterThan(rows[1].unitProfit);
    expect(rows[0].breakEvenPrice).not.toBeNull();
  });
});

describe('calculateCrossBorder', () => {
  it('computes volumetric vs actual weight and FX sensitivity', () => {
    const res = calculateCrossBorder({
      saleCurrency: 'USD',
      fxRateToCny: 7.2,
      fxShockPercent: 0,
      sellingPriceForeign: 29.99,
      procurementCostCny: 38,
      packagingCostCny: 4,
      domesticShippingCny: 2,
      lengthCm: 30,
      widthCm: 20,
      heightCm: 15,
      actualWeightKg: 0.6,
      unitsPerCarton: 20,
      logisticsMethod: 'air',
      volumetricDivisor: 6000,
      freightRatePerKgCny: 45,
      freightFixedFeePerCartonCny: 100,
      tariffRate: 10,
      platformCommissionRate: 15,
      crossBorderPaymentFeeRate: 1.5,
      overseasWarehouseFeeForeign: 4.5,
      adCostForeign: 3.5,
      returnLossRate: 4,
      payoutDays: 14,
    });
    // Volumetric = 30*20*15 / 6000 = 1.5kg > 0.6kg
    expect(res.billingBasis).toBe('volumetric');
    expect(res.billableWeightPerUnitKg).toBe(1.5);
    expect(res.fxSensitivity).toHaveLength(5);
    expect(res.warnings.some((w) => w.includes('抛货'))).toBe(true);
  });

  it('guards against zero or negative FX rate', () => {
    const res = calculateCrossBorder({
      saleCurrency: 'USD',
      fxRateToCny: 0,
      fxShockPercent: 0,
      sellingPriceForeign: 20,
      procurementCostCny: 30,
      packagingCostCny: 2,
      domesticShippingCny: 1,
      lengthCm: 10,
      widthCm: 10,
      heightCm: 10,
      actualWeightKg: 0.3,
      unitsPerCarton: 10,
      logisticsMethod: 'express',
      volumetricDivisor: 5000,
      freightRatePerKgCny: 50,
      freightFixedFeePerCartonCny: 0,
      tariffRate: 5,
      platformCommissionRate: 15,
      crossBorderPaymentFeeRate: 1,
      overseasWarehouseFeeForeign: 3,
      adCostForeign: 2,
      returnLossRate: 3,
      payoutDays: 14,
    });
    expect(Number.isFinite(res.unitNetProfitCny)).toBe(true);
    expect(res.warnings.some((w) => w.includes('汇率'))).toBe(true);
  });
});

describe('calculateStartupCashflow & evaluateScenario & calculateInventory', () => {
  it('simulates startup cashflow with payout lag', () => {
    const res = calculateStartupCashflow({
      initialPurchaseQty: 300,
      unitProcurementCost: 25,
      packagingDesignFee: 1000,
      sampleFee: 300,
      initialLogisticsFee: 600,
      storeSetupFee: 1000,
      initialAdBudget: 2000,
      otherStartupFee: 100,
      sellingPrice: 89,
      unitVariableFulfillmentAndFee: 32,
      estimatedDailyUnits: 12,
      payoutCycleDays: 14,
      periodMode: 'weekly',
      horizonPeriods: 12,
    });
    expect(res.initialInventoryCost).toBe(7500);
    expect(res.totalStartupCapital).toBe(12500);
    expect(res.unitNetProfit).toBe(32);
    expect(res.estimatedPaybackDays).not.toBeNull();
    expect(res.series).toHaveLength(13);
  });

  it('builds and compares scenarios cleanly', () => {
    const defaults = buildDefaultScenarios({
      monthlyUnits: 300,
      sellingPrice: 99,
      procurementCost: 28,
      adCostPerUnit: 14,
      returnRate: 5,
      shippingPerUnit: 6,
      platformFeeRate: 8,
    });
    const evaluated = defaults.map(evaluateScenario);
    expect(evaluated[0].monthlyProfit).toBeGreaterThan(evaluated[1].monthlyProfit);
    expect(evaluated[1].monthlyProfit).toBeGreaterThan(evaluated[2].monthlyProfit);
  });

  it('computes inventory alerts, ROP, and reorder quantity', () => {
    const res = calculateInventory(
      {
        currentStock: 80,
        dailySales: 10,
        leadTimeDays: 12,
        safetyDays: 5,
        targetCoverDays: 30,
        unitCost: 25,
        sellingPrice: 79,
        inTransitStock: 0,
      },
      new Date('2026-06-01T00:00:00Z'),
    );
    expect(res.daysOfSupply).toBe(8);
    expect(res.stockoutAlert).toBe('critical');
    expect(res.reorderPoint).toBe(170);
    expect(res.recommendedReorderQty).toBe(390); // 10 * (12+30+5) - 80
    expect(res.estimatedStockoutDate).toBe('2026-06-09');
  });
});

describe('supplier & competitor comparison', () => {
  it('ranks suppliers with tier prices and analyzes competitors', () => {
    const ranked = compareSuppliers(
      [
        {
          id: 's1',
          productNameRef: '手机支架',
          name: '工厂A',
          contact: '张厂长',
          region: '深圳',
          procurementUrl: '',
          category: '手机配件',
          unitQuote: 20,
          moq: 100,
          tierPrices: [{ minQty: 200, unitPrice: 16 }],
          shippingPerUnit: 1.5,
          leadTimeDays: 7,
          qualityScore: 88,
          sampleFee: 50,
          afterSalesPolicy: '次品包换',
          paymentTerms: '30%定金',
          riskScore: 20,
          notes: '',
          favorite: true,
          updatedAt: '2026-06-01',
        },
        {
          id: 's2',
          productNameRef: '手机支架',
          name: '工厂B',
          contact: '李经理',
          region: '义乌',
          procurementUrl: '',
          category: '手机配件',
          unitQuote: 19,
          moq: 300,
          tierPrices: [],
          shippingPerUnit: 2,
          leadTimeDays: 14,
          qualityScore: 70,
          sampleFee: 100,
          afterSalesPolicy: '不退换',
          paymentTerms: '全款',
          riskScore: 55,
          notes: '',
          favorite: false,
          updatedAt: '2026-06-01',
        },
      ],
      250,
    );
    expect(ranked[0].supplier.id).toBe('s1');
    expect(ranked[0].effectiveUnitPrice).toBe(16);

    const comp = analyzeCompetitors([
      {
        id: 'c1',
        productNameRef: '手机支架',
        name: '竞品A',
        platform: 'taobao',
        url: '',
        regularPrice: 69,
        promoPrice: 59,
        observedSalesNote: '月销约2000',
        reviewCount: 420,
        rating: 4.8,
        sellingPoints: '铝合金, 360度旋转',
        specs: '120g',
        shippingFee: 0,
        strengths: '做工扎实',
        weaknesses: '阻尼偏松',
        differentiationOpportunity: '升级双阻尼转轴',
        observedDate: '2026-06-01',
      },
      {
        id: 'c2',
        productNameRef: '手机支架',
        name: '竞品B',
        platform: 'taobao',
        url: '',
        regularPrice: 99,
        promoPrice: 89,
        observedSalesNote: '月销约800',
        reviewCount: 150,
        rating: 4.9,
        sellingPoints: '磁吸, 折叠便携',
        specs: '140g',
        shippingFee: 0,
        strengths: '颜值高',
        weaknesses: '价格偏贵',
        differentiationOpportunity: '附赠引磁环与收纳袋',
        observedDate: '2026-06-01',
      },
    ]);
    expect(comp.minPrice).toBe(59);
    expect(comp.maxPrice).toBe(89);
    expect(comp.avgPrice).toBe(74);
  });
});
