export type ThemeMode = 'light' | 'dark';

export type NavSectionId =
  | 'dashboard'
  | 'products'
  | 'kanban'
  | 'scoring'
  | 'profit'
  | 'reverse-pricing'
  | 'ads'
  | 'platforms'
  | 'cross-border'
  | 'suppliers'
  | 'competitors'
  | 'cashflow'
  | 'scenarios'
  | 'inventory'
  | 'knowledge'
  | 'cases'
  | 'report'
  | 'data';

export type KanbanStage =
  | 'to_research'
  | 'collecting'
  | 'costing'
  | 'supplier_compare'
  | 'sample_testing'
  | 'small_trial'
  | 'active_selling'
  | 'paused'
  | 'dropped';

export type PriorityLevel = 'high' | 'medium' | 'low';

export type CurrencyCode = 'CNY' | 'USD' | 'EUR' | 'GBP' | 'JPY' | 'SGD' | 'AUD' | 'CAD';

export type PlatformId =
  | 'xianyu'
  | 'taobao'
  | 'pdd'
  | 'jd'
  | 'douyin'
  | 'xiaohongshu'
  | 'amazon'
  | 'ebay'
  | 'tiktok_shop'
  | 'independent';

export interface TierPrice {
  minQty: number;
  unitPrice: number;
}

export type ScoreDimensionKey =
  | 'marketDemand'
  | 'marketGrowth'
  | 'competition'
  | 'grossMargin'
  | 'netMargin'
  | 'startupCapital'
  | 'supplyChain'
  | 'logisticsEase'
  | 'afterSalesEase'
  | 'repurchase'
  | 'differentiation'
  | 'seasonalitySafety'
  | 'complianceSafety'
  | 'cashTurnover'
  | 'brandPotential';

export type ProductScores = Partial<Record<ScoreDimensionKey, number | null>>;

export type ScoringWeights = Record<ScoreDimensionKey, number>;

export interface ProductResearch {
  id: string;
  // 基础信息
  name: string;
  imageDataUrl?: string;
  category: string;
  sku: string;
  brand: string;
  supplierName: string;
  procurementUrl: string;
  competitorUrl: string;
  targetPlatform: PlatformId;
  targetMarket: string;
  description: string;

  // 采购信息
  procurementPrice: number;
  moq: number;
  tierPrices: TierPrice[];
  packagingCost: number;
  domesticShipping: number;
  internationalShipping: number;
  tariffCost: number;
  otherProcurementCost: number;
  leadTimeDays: number;

  // 销售信息
  plannedPrice: number;
  competitorPrice: number;
  platformCommissionRate: number; // %
  paymentFeeRate: number; // %
  adCostPerUnit: number;
  storageCostPerUnit: number;
  fulfillmentCostPerUnit: number;
  afterSalesCostPerUnit: number;
  returnRate: number; // % 退货率
  refundOnlyRate: number; // % 仅退款率
  estimatedMonthlyUnits: number;

  // 市场信息
  targetCustomer: string;
  useScenario: string;
  marketDemand: 'high' | 'medium' | 'low';
  competitionLevel: 'low' | 'medium' | 'high';
  seasonality: 'all_year' | 'mild_seasonal' | 'strong_seasonal';
  repurchaseLevel: 'high' | 'medium' | 'low';
  differentiationSpace: string;
  mainRisks: string;

  // 研究管理
  createdAt: string;
  updatedAt: string;
  status: KanbanStage;
  priority: PriorityLevel;
  nextAction: string;
  tags: string[];
  notes: string;
  source: string;
  collectedAt: string;
  favorite: boolean;
  isSampleCase?: boolean;

  // 15 维评分（null/undefined = 待补充）
  scores: ProductScores;
}

export interface ScoringDimensionMeta {
  key: ScoreDimensionKey;
  label: string;
  description: string;
  defaultWeight: number;
  highScoreMeaning: string;
}

export interface ScoreEvaluationResult {
  totalScore: number | null;
  filledCount: number;
  totalDimensions: number;
  completenessRate: number;
  missingDimensions: ScoringDimensionMeta[];
  tier: 'deep_research' | 'small_test' | 'cautious' | 'deprioritize' | 'insufficient_data';
  tierLabel: string;
  reasons: string[];
  strengths: string[];
  weaknesses: string[];
  breakdown: Array<{
    meta: ScoringDimensionMeta;
    score: number | null;
    weight: number;
    effectiveWeight: number;
    contribution: number | null;
    status: 'ok' | 'missing';
  }>;
}

export interface ProfitCalcInput {
  // 销售收入
  sellingPrice: number;
  quantity: number;
  customerShipping: number;
  discount: number;
  otherRevenue: number;

  // 商品成本（单件）
  procurementCost: number;
  packagingCost: number;
  domesticShipping: number;
  internationalShipping: number;
  tariffCost: number;
  shrinkageCost: number;
  otherProductCost: number;

  // 平台费用
  platformCommissionRate: number; // %
  paymentFeeRate: number; // %
  platformFeeBase: 'net_price' | 'gross_with_shipping';
  platformFixedFeePerUnit: number;
  listingFeeFixed: number; // 批次/月度固定
  storageFeeFixed: number; // 批次/月度固定
  fulfillmentFeePerUnit: number;

  // 营销费用
  adCostMode: 'per_unit' | 'total_budget';
  adCostPerUnit: number;
  adBudgetTotal: number;
  influencerCommissionRate: number; // %
  affiliateRate: number; // %
  couponCostPerUnit: number;
  promotionServiceFeeFixed: number; // 固定推广服务费

  // 售后费用
  refundOnlyRate: number; // % 仅退款率（与退货率互斥）
  returnRate: number; // % 退货率
  returnShippingCost: number; // 单次退货运费
  nonRecoverableLossPerReturn: number; // 单次退货不可回收商品损失
  afterSalesHandlingCost: number; // 单次售后人工/处理成本

  // 税费（明确简化模型）
  taxMode: 'on_revenue' | 'on_profit';
  taxRate: number; // %
  otherTaxPerUnit: number;
}

export interface FormulaItem {
  label: string;
  formula: string;
  valueText: string;
  note?: string;
}

export interface ProfitCalcResult {
  unitNetPrice: number;
  unitSalesRevenue: number;
  unitProductCost: number;
  unitPlatformVariableFee: number;
  unitMarketingVariableFee: number;
  unitAdCostEffective: number;
  unitAfterSalesLoss: number;
  unitTaxCost: number;
  unitVariableCost: number;
  unitAllocatedFixedCost: number;
  unitTotalCost: number;

  unitGrossProfit: number;
  grossMarginRate: number; // 毛利率 (%)
  markupRate: number; // 加价率 (%)
  unitContributionMargin: number;
  unitNetProfit: number;
  netMarginRate: number; // 净利率 (%)

  totalRevenue: number;
  totalVariableCost: number;
  totalFixedCost: number;
  totalCost: number;
  totalGrossProfit: number;
  totalNetProfit: number;

  breakEvenPrice: number | null;
  breakEvenUnits: number | null;
  roi: number; // %
  effectiveFeeRatePercent: number;

  warnings: string[];
  missingHints: string[];
  formulas: FormulaItem[];
}

export type ReverseTargetType =
  | 'gross_margin'
  | 'net_margin'
  | 'unit_profit'
  | 'monthly_profit'
  | 'roi';

export interface ReversePricingInput {
  targetType: ReverseTargetType;
  targetValue: number; // 百分比(如 30 表示 30%) 或 金额
  monthlyUnits: number;
  procurementCost: number;
  packagingAndLogisticsCost: number;
  adCostPerUnit: number;
  otherVariableCostPerUnit: number;
  monthlyFixedCost: number;
  platformCommissionRate: number; // %
  paymentFeeRate: number; // %
  influencerAndAffiliateRate: number; // %
  refundAndReturnLossRate: number; // % 等效营收折损率
  revenueTaxRate: number; // %
}

export interface ReversePricingResult {
  feasible: boolean;
  infeasibleReason: string | null;
  minBreakEvenPrice: number | null;
  targetPrice: number | null;
  suggestedTestRange: [number, number] | null;
  maxAffordableProcurement: number | null;
  maxAffordableAdCost: number | null;
  projectedUnitProfit: number | null;
  projectedGrossMargin: number | null;
  projectedNetMargin: number | null;
  totalProportionalRate: number; // %
  warnings: string[];
}

export interface AdCalcInput {
  mode: 'forward' | 'reverse';
  budget: number;
  cpm: number;
  cpc: number;
  ctr: number; // %
  clicksInput: number;
  conversionRate: number; // %
  ordersInput: number;
  aov: number; // 客单价
  grossProfitPerOrder: number; // 单单毛利（扣除货值、物流、平台佣金后的可承接广告空间）
  refundRate: number; // %
  newCustomerRatio: number; // % 用于区分 CPA 与 CAC（新客占比）
  attributedRevenueOverride?: number | null;
  useCpcDirectly: boolean;
}

export interface AdCalcResult {
  impressions: number;
  clicks: number;
  effectiveCpc: number;
  effectiveCpm: number;
  estimatedOrders: number;
  netOrdersAfterRefund: number;
  grossRevenue: number;
  netAttributedRevenue: number;
  cpa: number | null; // 每笔成交订单获客/转化成本
  cac: number | null; // 每个新客户获取成本 (CPA / 新客占比)
  roas: number;
  netRoasAfterRefund: number;
  adNetProfit: number;
  breakEvenRoas: number | null;
  maxAffordableCpa: number;
  maxAffordableCpc: number;
  breakEvenOrders: number | null;
  warnings: string[];
}

export interface PlatformTemplate {
  id: PlatformId;
  name: string;
  region: 'domestic' | 'cross_border';
  commissionRate: number; // %
  paymentFeeRate: number; // %
  adCostRate: number; // % 示例参考广告费率
  logisticsFeePerUnit: number;
  storageFeePerUnit: number;
  returnCostRate: number; // % 综合退货/退款损耗率
  fixedFeePerUnit: number;
  payoutDays: number;
  updatedAt: string;
  officialDocUrl: string;
  note: string;
}

export interface PlatformComparisonRow {
  platformId: PlatformId;
  platformName: string;
  region: 'domestic' | 'cross_border';
  sellingPrice: number;
  totalUnitCost: number;
  unitProfit: number;
  netMarginRate: number;
  breakEvenPrice: number | null;
  workingCapitalNeeded: number;
  payoutDays: number;
  costStructure: {
    product: number;
    platformFee: number;
    logisticsAndStorage: number;
    ads: number;
    returns: number;
  };
}

export type CrossBorderLogisticsMethod =
  | 'express'
  | 'air'
  | 'sea'
  | 'rail'
  | 'overseas_warehouse';

export interface CrossBorderInput {
  saleCurrency: CurrencyCode;
  fxRateToCny: number; // 1 unit of saleCurrency = ? CNY
  fxShockPercent: number; // 汇率波动模拟 % (如 -5 ~ +5)
  sellingPriceForeign: number;
  procurementCostCny: number;
  packagingCostCny: number;
  domesticShippingCny: number;

  // 尺寸与重量
  lengthCm: number;
  widthCm: number;
  heightCm: number;
  actualWeightKg: number;
  unitsPerCarton: number;
  logisticsMethod: CrossBorderLogisticsMethod;
  volumetricDivisor: number; // 默认快递 5000, 空运 6000, 海运/铁路按需自定义
  freightRatePerKgCny: number;
  freightFixedFeePerCartonCny: number;

  // 跨境费用
  tariffRate: number; // % 基于申报/采购价值估算
  platformCommissionRate: number; // %
  crossBorderPaymentFeeRate: number; // %
  overseasWarehouseFeeForeign: number; // 单件海外仓尾程+操作费
  adCostForeign: number;
  returnLossRate: number; // %
  payoutDays: number;
}

export interface CrossBorderResult {
  effectiveFxRate: number;
  actualWeightPerUnitKg: number;
  volumetricWeightPerUnitKg: number;
  billableWeightPerUnitKg: number;
  billingBasis: 'actual' | 'volumetric';
  internationalFreightPerUnitCny: number;
  tariffPerUnitCny: number;
  sellingPriceCny: number;
  platformAndPaymentFeeCny: number;
  overseasWarehouseFeeCny: number;
  adCostCny: number;
  returnLossCny: number;
  totalLandedCostCny: number;
  totalCostCny: number;
  unitNetProfitCny: number;
  unitNetProfitForeign: number;
  netMarginRate: number;
  fxSensitivity: Array<{
    shockPercent: number;
    fxRate: number;
    unitNetProfitCny: number;
    netMarginRate: number;
  }>;
  warnings: string[];
}

export interface SupplierProfile {
  id: string;
  productId?: string;
  productNameRef: string;
  name: string;
  contact: string;
  region: string;
  procurementUrl: string;
  category: string;
  unitQuote: number;
  moq: number;
  tierPrices: TierPrice[];
  shippingPerUnit: number;
  leadTimeDays: number;
  qualityScore: number; // 1-100
  sampleFee: number;
  afterSalesPolicy: string;
  paymentTerms: string;
  riskScore: number; // 1-100 (越高风险越大)
  notes: string;
  favorite: boolean;
  updatedAt: string;
}

export interface CompetitorProfile {
  id: string;
  productId?: string;
  productNameRef: string;
  name: string;
  platform: PlatformId;
  url: string;
  imageDataUrl?: string;
  regularPrice: number;
  promoPrice: number;
  observedSalesNote: string;
  reviewCount: number;
  rating: number;
  sellingPoints: string;
  specs: string;
  shippingFee: number;
  strengths: string;
  weaknesses: string;
  differentiationOpportunity: string;
  observedDate: string;
}

export interface StartupCashflowInput {
  initialPurchaseQty: number;
  unitProcurementCost: number;
  packagingDesignFee: number;
  sampleFee: number;
  initialLogisticsFee: number;
  storeSetupFee: number;
  initialAdBudget: number;
  otherStartupFee: number;
  sellingPrice: number;
  unitVariableFulfillmentAndFee: number; // 除采购外的单件平台/物流/推广/售后变动费
  estimatedDailyUnits: number;
  payoutCycleDays: number;
  periodMode: 'weekly' | 'monthly';
  horizonPeriods: number;
}

export interface CashflowPoint {
  periodIndex: number;
  label: string;
  unitsSold: number;
  cashIn: number;
  cashOut: number;
  netCashflow: number;
  cumulativeCashflow: number;
}

export interface StartupCashflowResult {
  initialInventoryCost: number;
  totalStartupCapital: number;
  unitNetProfit: number;
  breakEvenUnits: number | null;
  estimatedPaybackDays: number | null;
  maxFundingGap: number;
  cashTurnoverDays: number;
  endingCumulativeCashflow: number;
  series: CashflowPoint[];
  warnings: string[];
}

export interface ScenarioConfig {
  id: string;
  name: string;
  presetType: 'optimistic' | 'base' | 'pessimistic' | 'custom';
  monthlyUnits: number;
  sellingPrice: number;
  procurementCost: number;
  adCostPerUnit: number;
  conversionRate: number; // %
  returnRate: number; // %
  shippingPerUnit: number;
  fxMultiplier: number; // 1.0 = 基准汇率
  platformFeeRate: number; // %
  fixedMonthlyCost: number;
  initialInventoryMonths: number;
}

export interface ScenarioResult {
  id: string;
  name: string;
  presetType: ScenarioConfig['presetType'];
  monthlyRevenue: number;
  monthlyCost: number;
  monthlyProfit: number;
  netMarginRate: number;
  capitalRequired: number;
  paybackMonths: number | null;
  maxLossRisk: number;
}

export interface InventoryInput {
  currentStock: number;
  dailySales: number;
  leadTimeDays: number;
  safetyDays: number;
  targetCoverDays: number;
  unitCost: number;
  sellingPrice: number;
  inTransitStock: number;
}

export interface InventoryResult {
  daysOfSupply: number | null;
  reorderPoint: number;
  recommendedReorderQty: number;
  estimatedStockoutDate: string | null;
  inventoryCapitalTied: number;
  estimatedMonthlyTurnoverRate: number;
  annualTurnoverTurns: number;
  stockoutAlert: 'critical' | 'warning' | 'healthy';
  slowMovingAlert: boolean;
  alertMessage: string;
  assumptions: string[];
  formulas: FormulaItem[];
}

export interface KnowledgeItem {
  id: string;
  topicIndex: number;
  topicName: string;
  title: string;
  summary: string;
  explanation: string;
  exampleCase: string;
  actionSteps: string[];
  commonMistakes: string[];
  relatedTool: NavSectionId;
  relatedToolLabel: string;
}

export interface IndustryCaseItem {
  id: string;
  category: string;
  name: string;
  targetMarket: string;
  targetPlatform: PlatformId;
  background: string;
  procurementCost: number;
  packagingAndLogistics: number;
  sellingPrice: number;
  platformCommissionRate: number;
  paymentFeeRate: number;
  adCostPerUnit: number;
  returnRate: number;
  estimatedMonthlyUnits: number;
  riskAnalysis: string;
  testSuggestion: string;
  isSimulationData: true;
}

export interface RecentCalcRecord {
  id: string;
  timestamp: string;
  productName: string;
  calcType: 'profit' | 'reverse' | 'ads' | 'cross_border' | 'platform';
  summary: string;
  netMarginRate?: number;
  unitProfit?: number;
}

export interface WorkspaceSnapshot {
  schemaVersion: number;
  exportedAt: string;
  products: ProductResearch[];
  suppliers: SupplierProfile[];
  competitors: CompetitorProfile[];
  platforms: PlatformTemplate[];
  scenarios: ScenarioConfig[];
  fxRates: Record<CurrencyCode, number>;
  scoringWeights: ScoringWeights;
  recentCalcs: RecentCalcRecord[];
}
