import React, { useMemo, useState } from 'react';
import { BookOpen, BookmarkCheck, RotateCcw, X } from 'lucide-react';
import type { ProductResearch, ProfitCalcInput, RecentCalcRecord } from '../types/domain';
import { calculateProfit } from '../engine/profit';
import { formatInt, formatMoney, formatPercent } from '../engine/math';
import { productToProfitInput } from '../utils/productHelpers';
import {
  Badge,
  MarginWaterfallBar,
  MetricCell,
  NoticeBar,
  NumberField,
  ProductQuickLoader,
  SectionHeader,
  SelectField,
} from '../components/ui';

interface ProfitCalculatorPageProps {
  products: ProductResearch[];
  activeProductId: string;
  onRecordCalc: (record: RecentCalcRecord) => void;
}

const DEFAULT_INPUT: ProfitCalcInput = {
  sellingPrice: 89,
  quantity: 300,
  customerShipping: 0,
  discount: 0,
  otherRevenue: 0,
  procurementCost: 24,
  packagingCost: 3.5,
  domesticShipping: 4.5,
  internationalShipping: 0,
  tariffCost: 0,
  shrinkageCost: 0.8,
  otherProductCost: 1,
  platformCommissionRate: 5,
  paymentFeeRate: 0.6,
  platformFeeBase: 'net_price',
  platformFixedFeePerUnit: 0,
  listingFeeFixed: 300,
  storageFeeFixed: 400,
  fulfillmentFeePerUnit: 0,
  adCostMode: 'per_unit',
  adCostPerUnit: 13,
  adBudgetTotal: 3900,
  influencerCommissionRate: 0,
  affiliateRate: 0,
  couponCostPerUnit: 0,
  promotionServiceFeeFixed: 200,
  refundOnlyRate: 1,
  returnRate: 4.5,
  returnShippingCost: 5,
  nonRecoverableLossPerReturn: 8,
  afterSalesHandlingCost: 1.5,
  taxMode: 'on_revenue',
  taxRate: 1,
  otherTaxPerUnit: 0,
};

export const ProfitCalculatorPage: React.FC<ProfitCalculatorPageProps> = ({
  products,
  activeProductId,
  onRecordCalc,
}) => {
  const initialProduct = products.find((p) => p.id === activeProductId);
  const [selectedId, setSelectedId] = useState(initialProduct?.id ?? '');
  const [labelName, setLabelName] = useState(initialProduct?.name ?? '自定义利润测算');
  const [input, setInput] = useState<ProfitCalcInput>(() =>
    initialProduct ? productToProfitInput(initialProduct) : DEFAULT_INPUT,
  );
  const [showFormulas, setShowFormulas] = useState(false);
  const [savedToast, setSavedToast] = useState(false);

  const result = useMemo(() => calculateProfit(input), [input]);

  const patch = <K extends keyof ProfitCalcInput>(key: K, val: ProfitCalcInput[K]) => {
    setInput((prev) => ({ ...prev, [key]: val }));
  };

  const handleLoadProduct = (prod: ProductResearch) => {
    setSelectedId(prod.id);
    setLabelName(prod.name);
    setInput(productToProfitInput(prod));
  };

  const handleSaveRecord = () => {
    onRecordCalc({
      id: `rc-${Date.now()}`,
      timestamp: new Date().toISOString(),
      productName: labelName,
      calcType: 'profit',
      summary: `售价 ${formatMoney(result.unitSalesRevenue)} · 单件净利 ${formatMoney(result.unitNetProfit)} · 净利率 ${formatPercent(result.netMarginRate)}`,
      netMarginRate: result.netMarginRate,
      unitProfit: result.unitNetProfit,
    });
    setSavedToast(true);
    setTimeout(() => setSavedToast(false), 2000);
  };

  return (
    <div className="space-y-5">
      <SectionHeader
        title="电商利润测算器"
        subtitle="严格区分毛利率与加价率、固定与变动成本、仅退款与退货去重模型，所有指标实时更新。"
        action={
          <>
            <button
              type="button"
              onClick={() => setShowFormulas((prev) => !prev)}
              className="pressable hover-surface inline-flex items-center gap-1.5 px-3 py-2 rounded-[10px] border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)] text-[13px] font-medium"
            >
              <BookOpen className="w-4 h-4" />
              查看公式
            </button>
            <button
              type="button"
              onClick={handleSaveRecord}
              className="pressable hover-accent inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[10px] bg-[var(--accent)] text-white text-[13px] font-medium"
            >
              <BookmarkCheck className="w-4 h-4" />
              {savedToast ? '已记入最近测算' : '记录本次测算'}
            </button>
            <button
              type="button"
              onClick={() => {
                setSelectedId('');
                setLabelName('自定义利润测算');
                setInput(DEFAULT_INPUT);
              }}
              className="pressable p-2 rounded-[10px] bg-[var(--bg-subtle)] text-[var(--text-secondary)]"
              title="重置示例参数"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </>
        }
      />

      <div className="surface-panel p-4">
        <ProductQuickLoader
          products={products}
          selectedId={selectedId}
          onSelect={handleLoadProduct}
        />
      </div>

      {/* 实时输出核心结果面板 */}
      <div className="surface-panel p-5 space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <h2 className="text-[16px] font-semibold text-[var(--text-primary)]">
            实时盈利测算结果 · {labelName}
          </h2>
          <div className="flex items-center gap-2">
            <Badge tone="accent">毛利率 {formatPercent(result.grossMarginRate)}</Badge>
            <Badge tone="neutral">加价率 {formatPercent(result.markupRate)}</Badge>
            <Badge
              tone={
                result.netMarginRate >= 15
                  ? 'profit'
                  : result.netMarginRate >= 0
                    ? 'risk'
                    : 'loss'
              }
            >
              净利率 {formatPercent(result.netMarginRate)}
            </Badge>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          <MetricCell
            label="单件销售收入"
            value={formatMoney(result.unitSalesRevenue)}
            hint={`折后商品价 ${formatMoney(result.unitNetPrice)}`}
          />
          <MetricCell
            label="单件总成本"
            value={formatMoney(result.unitTotalCost)}
            hint={`变动 ${formatMoney(result.unitVariableCost)} + 分摊固定 ${formatMoney(result.unitAllocatedFixedCost)}`}
          />
          <MetricCell
            label="单件毛利润"
            value={formatMoney(result.unitGrossProfit)}
            hint={`毛利率 ${formatPercent(result.grossMarginRate)} | 加价率 ${formatPercent(result.markupRate)}`}
            tone="accent"
          />
          <MetricCell
            label="单件贡献利润"
            value={formatMoney(result.unitContributionMargin)}
            hint="扣除全部变动费"
            tone={result.unitContributionMargin > 0 ? 'profit' : 'loss'}
          />
          <MetricCell
            label="单件预计净利润"
            value={formatMoney(result.unitNetProfit)}
            hint={`净利率 ${formatPercent(result.netMarginRate)}`}
            tone={result.unitNetProfit >= 0 ? 'profit' : 'loss'}
          />
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <MetricCell label="总销售收入" value={formatMoney(result.totalRevenue)} hint={`${formatInt(input.quantity)} 件`} />
          <MetricCell label="总成本" value={formatMoney(result.totalCost)} hint={`固定成本 ${formatMoney(result.totalFixedCost)}`} />
          <MetricCell
            label="总预计净利润"
            value={formatMoney(result.totalNetProfit)}
            tone={result.totalNetProfit >= 0 ? 'profit' : 'loss'}
          />
          <MetricCell
            label="盈亏平衡售价"
            value={result.breakEvenPrice !== null ? formatMoney(result.breakEvenPrice) : '无解'}
            hint={`综合比例费 ${formatPercent(result.effectiveFeeRatePercent)}`}
          />
          <MetricCell
            label="盈亏平衡销量"
            value={result.breakEvenUnits !== null ? `${formatInt(result.breakEvenUnits)} 件` : '无法回本'}
            hint="覆盖批次固定费"
          />
          <MetricCell
            label="投资回报率 (ROI)"
            value={formatPercent(result.roi)}
            hint="总净利 ÷ 总成本"
            tone={result.roi >= 20 ? 'profit' : result.roi >= 0 ? 'risk' : 'loss'}
          />
        </div>

        <div className="pt-3 border-t border-[var(--border-hairline)]">
          <MarginWaterfallBar profit={result} />
        </div>

        {result.missingHints.length > 0 && (
          <NoticeBar tone="info">
            {result.missingHints.join(' ')}
          </NoticeBar>
        )}
        {result.warnings.length > 0 && (
          <NoticeBar tone="warning">
            <ul className="space-y-1">
              {result.warnings.map((w, i) => (
                <li key={i}>• {w}</li>
              ))}
            </ul>
          </NoticeBar>
        )}
      </div>

      {/* 6 大输入分组 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* 1. 销售收入 */}
        <div className="surface-panel p-5 space-y-3.5">
          <h3 className="text-[15px] font-semibold text-[var(--text-primary)]">1. 销售收入</h3>
          <div className="grid grid-cols-2 gap-3">
            <NumberField label="商品售价" unit="元" step={0.5} min={0} value={input.sellingPrice} onChange={(v) => patch('sellingPrice', v)} />
            <NumberField label="预计销售数量" unit="件" min={0} value={input.quantity} onChange={(v) => patch('quantity', v)} />
            <NumberField label="客户支付运费" unit="元/件" step={0.5} min={0} value={input.customerShipping} onChange={(v) => patch('customerShipping', v)} />
            <NumberField label="优惠折扣/满减" unit="元/件" step={0.5} min={0} value={input.discount} onChange={(v) => patch('discount', v)} />
            <NumberField label="其他收入" unit="元/件" step={0.5} min={0} value={input.otherRevenue} onChange={(v) => patch('otherRevenue', v)} />
          </div>
        </div>

        {/* 2. 商品成本 */}
        <div className="surface-panel p-5 space-y-3.5">
          <h3 className="text-[15px] font-semibold text-[var(--text-primary)]">2. 商品变动成本 (COGS)</h3>
          <div className="grid grid-cols-2 gap-3">
            <NumberField label="采购成本" unit="元/件" step={0.5} min={0} value={input.procurementCost} onChange={(v) => patch('procurementCost', v)} />
            <NumberField label="包装成本" unit="元/件" step={0.1} min={0} value={input.packagingCost} onChange={(v) => patch('packagingCost', v)} />
            <NumberField label="国内运输" unit="元/件" step={0.1} min={0} value={input.domesticShipping} onChange={(v) => patch('domesticShipping', v)} />
            <NumberField label="国际运输" unit="元/件" step={0.5} min={0} value={input.internationalShipping} onChange={(v) => patch('internationalShipping', v)} />
            <NumberField label="关税" unit="元/件" step={0.5} min={0} value={input.tariffCost} onChange={(v) => patch('tariffCost', v)} />
            <NumberField label="商品损耗" unit="元/件" step={0.1} min={0} value={input.shrinkageCost} onChange={(v) => patch('shrinkageCost', v)} />
            <NumberField label="其他商品成本" unit="元/件" step={0.1} min={0} value={input.otherProductCost} onChange={(v) => patch('otherProductCost', v)} />
          </div>
        </div>

        {/* 3. 平台费用 */}
        <div className="surface-panel p-5 space-y-3.5">
          <h3 className="text-[15px] font-semibold text-[var(--text-primary)]">3. 平台与履约费用</h3>
          <div className="grid grid-cols-2 gap-3">
            <NumberField label="平台佣金率" unit="%" step={0.1} min={0} max={100} value={input.platformCommissionRate} onChange={(v) => patch('platformCommissionRate', v)} />
            <NumberField label="支付手续费率" unit="%" step={0.1} min={0} max={100} value={input.paymentFeeRate} onChange={(v) => patch('paymentFeeRate', v)} />
            <SelectField
              label="平台抽成计费基数"
              value={input.platformFeeBase}
              onChange={(v) => patch('platformFeeBase', v as ProfitCalcInput['platformFeeBase'])}
              options={[
                { value: 'net_price', label: '折后商品净价' },
                { value: 'gross_with_shipping', label: '含客户运费总实收' },
              ]}
            />
            <NumberField label="平台单件固定费" unit="元/件" step={0.1} min={0} value={input.platformFixedFeePerUnit} onChange={(v) => patch('platformFixedFeePerUnit', v)} />
            <NumberField label="单件配送/尾程费" unit="元/件" step={0.5} min={0} value={input.fulfillmentFeePerUnit} onChange={(v) => patch('fulfillmentFeePerUnit', v)} />
            <NumberField label="上架/月租固定费" unit="元/批" min={0} value={input.listingFeeFixed} onChange={(v) => patch('listingFeeFixed', v)} />
            <NumberField label="仓储固定费" unit="元/批" min={0} value={input.storageFeeFixed} onChange={(v) => patch('storageFeeFixed', v)} />
          </div>
        </div>

        {/* 4. 营销费用 */}
        <div className="surface-panel p-5 space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-[15px] font-semibold text-[var(--text-primary)]">4. 营销与广告费用</h3>
            <span className="text-[11.5px] text-[var(--text-muted)]">单件/总预算二选一防重复</span>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <SelectField
              label="广告费计入方式"
              value={input.adCostMode}
              onChange={(v) => patch('adCostMode', v as ProfitCalcInput['adCostMode'])}
              options={[
                { value: 'per_unit', label: '按单件广告成本' },
                { value: 'total_budget', label: '按批次总预算分摊' },
              ]}
            />
            {input.adCostMode === 'per_unit' ? (
              <NumberField label="单件广告投入" unit="元/件" step={0.5} min={0} value={input.adCostPerUnit} onChange={(v) => patch('adCostPerUnit', v)} />
            ) : (
              <NumberField
                label="批次总广告预算"
                unit="元/批"
                step={100}
                min={0}
                value={input.adBudgetTotal}
                onChange={(v) => patch('adBudgetTotal', v)}
                hint={`当前折合单件 ${formatMoney(result.unitAdCostEffective)}`}
              />
            )}
            <NumberField label="达人佣金率" unit="%" step={0.5} min={0} max={100} value={input.influencerCommissionRate} onChange={(v) => patch('influencerCommissionRate', v)} />
            <NumberField label="联盟营销费率" unit="%" step={0.5} min={0} max={100} value={input.affiliateRate} onChange={(v) => patch('affiliateRate', v)} />
            <NumberField label="商家优惠券成本" unit="元/件" step={0.5} min={0} value={input.couponCostPerUnit} onChange={(v) => patch('couponCostPerUnit', v)} />
            <NumberField label="推广服务固定费" unit="元/批" step={50} min={0} value={input.promotionServiceFeeFixed} onChange={(v) => patch('promotionServiceFeeFixed', v)} />
          </div>
        </div>

        {/* 5. 售后费用 */}
        <div className="surface-panel p-5 space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-[15px] font-semibold text-[var(--text-primary)]">5. 售后与退货成本</h3>
            <span className="text-[11.5px] text-[var(--text-muted)]">仅退款与退货互斥去重</span>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <NumberField label="仅退款率（不退货）" unit="%" step={0.5} min={0} max={100} value={input.refundOnlyRate} onChange={(v) => patch('refundOnlyRate', v)} />
            <NumberField label="退货退款率" unit="%" step={0.5} min={0} max={100} value={input.returnRate} onChange={(v) => patch('returnRate', v)} />
            <NumberField label="单次退货运费" unit="元/单" step={0.5} min={0} value={input.returnShippingCost} onChange={(v) => patch('returnShippingCost', v)} />
            <NumberField label="不可回收商品损失" unit="元/退单" step={0.5} min={0} value={input.nonRecoverableLossPerReturn} onChange={(v) => patch('nonRecoverableLossPerReturn', v)} />
            <NumberField label="售后处理成本" unit="元/退单" step={0.5} min={0} value={input.afterSalesHandlingCost} onChange={(v) => patch('afterSalesHandlingCost', v)} />
          </div>
        </div>

        {/* 6. 税费 */}
        <div className="surface-panel p-5 space-y-3.5">
          <h3 className="text-[15px] font-semibold text-[var(--text-primary)]">6. 税费（简化测算模型）</h3>
          <div className="grid grid-cols-2 gap-3">
            <SelectField
              label="计税简化口径"
              value={input.taxMode}
              onChange={(v) => patch('taxMode', v as ProfitCalcInput['taxMode'])}
              options={[
                { value: 'on_revenue', label: '按营收比例简算（如小规模）' },
                { value: 'on_profit', label: '按税前利润比例计提' },
              ]}
            />
            <NumberField label="用户自定义税率" unit="%" step={0.5} min={0} max={100} value={input.taxRate} onChange={(v) => patch('taxRate', v)} />
            <NumberField label="其他单件税费" unit="元/件" step={0.1} min={0} value={input.otherTaxPerUnit} onChange={(v) => patch('otherTaxPerUnit', v)} />
          </div>
          <p className="text-[12px] text-[var(--text-muted)]">
            说明：本模块采用透明的商业测算简化税负模型，不替代正式税务申报，实际税种请咨询财税顾问。
          </p>
        </div>
      </div>

      {/* 查看公式弹窗 */}
      {showFormulas && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="利润测算透明公式明细"
          onClick={() => setShowFormulas(false)}
          className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-2xl max-h-[88dvh] bg-[var(--bg-surface)] rounded-t-[20px] sm:rounded-[18px] border border-[var(--border-hairline)] flex flex-col overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-[var(--border-hairline)] flex items-center justify-between">
              <h3 className="text-[16px] font-semibold text-[var(--text-primary)]">
                利润测算透明公式明细
              </h3>
              <button
                type="button"
                aria-label="关闭公式弹窗"
                onClick={() => setShowFormulas(false)}
                className="pressable p-2 rounded-[8px] text-[var(--text-secondary)]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 sheet-scroll space-y-3 safe-bottom">
              {result.formulas.map((f) => (
                <div
                  key={f.label}
                  className="p-3.5 rounded-[12px] bg-[var(--bg-subtle)]/70 space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[13.5px] font-semibold text-[var(--text-primary)]">
                      {f.label}
                    </span>
                    <span className="text-[13.5px] font-semibold tabular-nums text-[var(--accent)]">
                      {f.valueText}
                    </span>
                  </div>
                  <div className="text-[12.5px] text-[var(--text-secondary)]">{f.formula}</div>
                  {f.note && <div className="text-[11.5px] text-[var(--text-muted)]">{f.note}</div>}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
