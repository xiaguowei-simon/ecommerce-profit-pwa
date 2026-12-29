import React, { useMemo, useState } from 'react';
import type {
  ProductResearch,
  ReversePricingInput,
  ReverseTargetType,
} from '../types/domain';
import { calculateReversePricing } from '../engine/reversePricing';
import { formatMoney, formatPercent } from '../engine/math';
import { productToReverseInput } from '../utils/productHelpers';
import {
  MetricCell,
  NoticeBar,
  NumberField,
  ProductQuickLoader,
  SectionHeader,
} from '../components/ui';

interface ReversePricingPageProps {
  products: ProductResearch[];
  activeProductId: string;
}

const TARGET_MODES: Array<{ id: ReverseTargetType; label: string; unit: string; defaultVal: number }> = [
  { id: 'net_margin', label: '目标净利率', unit: '%', defaultVal: 20 },
  { id: 'gross_margin', label: '目标毛利率', unit: '%', defaultVal: 60 },
  { id: 'unit_profit', label: '目标单件利润', unit: '元', defaultVal: 25 },
  { id: 'monthly_profit', label: '目标月利润', unit: '元/月', defaultVal: 10000 },
  { id: 'roi', label: '目标投资回报率', unit: '%', defaultVal: 40 },
];

export const ReversePricingPage: React.FC<ReversePricingPageProps> = ({
  products,
  activeProductId,
}) => {
  const initialProduct = products.find((p) => p.id === activeProductId);
  const [selectedId, setSelectedId] = useState(initialProduct?.id ?? '');
  const [input, setInput] = useState<ReversePricingInput>(() =>
    initialProduct
      ? productToReverseInput(initialProduct)
      : {
          targetType: 'net_margin',
          targetValue: 20,
          monthlyUnits: 300,
          procurementCost: 24,
          packagingAndLogisticsCost: 8,
          adCostPerUnit: 13,
          otherVariableCostPerUnit: 2.5,
          monthlyFixedCost: 1200,
          platformCommissionRate: 5,
          paymentFeeRate: 0.6,
          influencerAndAffiliateRate: 0,
          refundAndReturnLossRate: 4,
          revenueTaxRate: 1,
        },
  );

  const result = useMemo(() => calculateReversePricing(input), [input]);
  const activeModeMeta =
    TARGET_MODES.find((m) => m.id === input.targetType) ?? TARGET_MODES[0];

  const patch = <K extends keyof ReversePricingInput>(key: K, val: ReversePricingInput[K]) => {
    setInput((prev) => ({ ...prev, [key]: val }));
  };

  return (
    <div className="space-y-5">
      <SectionHeader
        title="反向定价计算器"
        subtitle="输入目标毛利率、净利率、单件/月利润或 ROI，自动反推保本价、建议测试价区与采购/广告承受上限。"
      />

      <div className="surface-panel p-4">
        <ProductQuickLoader
          products={products}
          selectedId={selectedId}
          onSelect={(prod) => {
            setSelectedId(prod.id);
            setInput(productToReverseInput(prod));
          }}
        />
      </div>

      {/* 目标切换 */}
      <div className="surface-panel p-5 space-y-4">
        <div>
          <span className="block text-[13px] font-medium text-[var(--text-secondary)] mb-2">
            选择反推目标维度
          </span>
          <div className="flex flex-wrap gap-2">
            {TARGET_MODES.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() =>
                  setInput((prev) => ({
                    ...prev,
                    targetType: m.id,
                    targetValue: m.defaultVal,
                  }))
                }
                className={`pressable px-3.5 py-2 rounded-[10px] text-[13px] font-medium ${
                  input.targetType === m.id
                    ? 'bg-[var(--accent)] text-white'
                    : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)]'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          <NumberField
            label={activeModeMeta.label}
            unit={activeModeMeta.unit}
            step={1}
            min={0}
            value={input.targetValue}
            onChange={(v) => patch('targetValue', v)}
          />
          <NumberField
            label="预计月销量"
            unit="件/月"
            min={1}
            value={input.monthlyUnits}
            onChange={(v) => patch('monthlyUnits', v)}
          />
          <NumberField
            label="月固定成本分摊基数"
            unit="元/月"
            min={0}
            value={input.monthlyFixedCost}
            onChange={(v) => patch('monthlyFixedCost', v)}
          />
        </div>
      </div>

      {/* 反推结果面板 */}
      <div className="surface-panel p-5 space-y-4">
        <h2 className="text-[16px] font-semibold text-[var(--text-primary)]">反向定价测算结果</h2>

        {!result.feasible ? (
          <NoticeBar tone="warning">
            <strong>目标不可达成：</strong>
            {result.infeasibleReason}
          </NoticeBar>
        ) : (
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-3.5">
            <MetricCell
              label="目标利润建议售价"
              value={formatMoney(result.targetPrice)}
              hint={`达成后预计净利率 ${formatPercent(result.projectedNetMargin)}`}
              tone="accent"
            />
            <MetricCell
              label="最低不亏损售价"
              value={formatMoney(result.minBreakEvenPrice)}
              hint={`综合比例费率 ${formatPercent(result.totalProportionalRate)}`}
              tone="risk"
            />
            <MetricCell
              label="建议测试售价区间"
              value={
                result.suggestedTestRange
                  ? `${formatMoney(result.suggestedTestRange[0])} ~ ${formatMoney(result.suggestedTestRange[1])}`
                  : '—'
              }
              hint="早鸟测试下沿 ~ 溢价测试上沿"
              tone="profit"
            />
            <MetricCell
              label="可承受最高采购价"
              value={formatMoney(result.maxAffordableProcurement)}
              hint="目标售价下保本采购红线"
            />
            <MetricCell
              label="可承受最高广告成本"
              value={formatMoney(result.maxAffordableAdCost)}
              hint="目标售价下保本 CPA 上限"
            />
            <MetricCell
              label="目标售价单件净利"
              value={formatMoney(result.projectedUnitProfit)}
              hint={`预计毛利率 ${formatPercent(result.projectedGrossMargin)}`}
              tone={
                (result.projectedUnitProfit ?? 0) >= 0 ? 'profit' : 'loss'
              }
            />
          </div>
        )}

        {result.warnings.length > 0 && (
          <NoticeBar tone="warning">
            {result.warnings.join(' ')}
          </NoticeBar>
        )}
      </div>

      {/* 成本与比例费率参数 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="surface-panel p-5 space-y-3">
          <h3 className="text-[15px] font-semibold text-[var(--text-primary)]">单件固定金额成本项</h3>
          <div className="grid grid-cols-2 gap-3">
            <NumberField label="商品采购价" unit="元" step={0.5} min={0} value={input.procurementCost} onChange={(v) => patch('procurementCost', v)} />
            <NumberField label="包装与物流费" unit="元" step={0.5} min={0} value={input.packagingAndLogisticsCost} onChange={(v) => patch('packagingAndLogisticsCost', v)} />
            <NumberField label="单件广告预算" unit="元" step={0.5} min={0} value={input.adCostPerUnit} onChange={(v) => patch('adCostPerUnit', v)} />
            <NumberField label="其他单件变动费" unit="元" step={0.5} min={0} value={input.otherVariableCostPerUnit} onChange={(v) => patch('otherVariableCostPerUnit', v)} />
          </div>
        </div>

        <div className="surface-panel p-5 space-y-3">
          <h3 className="text-[15px] font-semibold text-[var(--text-primary)]">
            按售价比例扣除费率（合计 {formatPercent(result.totalProportionalRate)}）
          </h3>
          <div className="grid grid-cols-2 gap-3">
            <NumberField label="平台佣金率" unit="%" step={0.1} min={0} max={100} value={input.platformCommissionRate} onChange={(v) => patch('platformCommissionRate', v)} />
            <NumberField label="支付手续费率" unit="%" step={0.1} min={0} max={100} value={input.paymentFeeRate} onChange={(v) => patch('paymentFeeRate', v)} />
            <NumberField label="达人/联盟抽成" unit="%" step={0.5} min={0} max={100} value={input.influencerAndAffiliateRate} onChange={(v) => patch('influencerAndAffiliateRate', v)} />
            <NumberField label="退款/退货折损率" unit="%" step={0.5} min={0} max={100} value={input.refundAndReturnLossRate} onChange={(v) => patch('refundAndReturnLossRate', v)} />
            <NumberField label="营收税率" unit="%" step={0.5} min={0} max={100} value={input.revenueTaxRate} onChange={(v) => patch('revenueTaxRate', v)} />
          </div>
        </div>
      </div>
    </div>
  );
};
