import React, { useMemo, useState } from 'react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { ProductResearch, StartupCashflowInput } from '../types/domain';
import { calculateStartupCashflow } from '../engine/cashflow';
import { formatInt, formatMoney } from '../engine/math';
import { productToCashflowInput } from '../utils/productHelpers';
import {
  MetricCell,
  NoticeBar,
  NumberField,
  ProductQuickLoader,
  SectionHeader,
} from '../components/ui';

interface CashflowPageProps {
  products: ProductResearch[];
  activeProductId: string;
}

export const CashflowPage: React.FC<CashflowPageProps> = ({
  products,
  activeProductId,
}) => {
  const initialProduct = products.find((p) => p.id === activeProductId);
  const [selectedId, setSelectedId] = useState(initialProduct?.id ?? '');
  const [input, setInput] = useState<StartupCashflowInput>(() =>
    initialProduct
      ? productToCashflowInput(initialProduct)
      : {
          initialPurchaseQty: 200,
          unitProcurementCost: 24,
          packagingDesignFee: 800,
          sampleFee: 200,
          initialLogisticsFee: 600,
          storeSetupFee: 1000,
          initialAdBudget: 2500,
          otherStartupFee: 300,
          sellingPrice: 89,
          unitVariableFulfillmentAndFee: 28,
          estimatedDailyUnits: 10,
          payoutCycleDays: 12,
          periodMode: 'weekly',
          horizonPeriods: 12,
        },
  );

  const result = useMemo(() => calculateStartupCashflow(input), [input]);
  const patch = <K extends keyof StartupCashflowInput>(
    key: K,
    val: StartupCashflowInput[K],
  ) => setInput((prev) => ({ ...prev, [key]: val }));

  return (
    <div className="space-y-5">
      <SectionHeader
        title="启动资金与回本测算"
        subtitle="综合考虑首批库存、前期启动开支、平台回款账期与二次补货节点，精准预测最大资金缺口与现金流曲线。"
        action={
          <div className="flex items-center gap-1 bg-[var(--bg-subtle)] p-1 rounded-[10px]">
            <button
              type="button"
              onClick={() => patch('periodMode', 'weekly')}
              className={`pressable px-3 py-1.5 rounded-[8px] text-[13px] font-medium ${
                input.periodMode === 'weekly'
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)]'
                  : 'text-[var(--text-secondary)]'
              }`}
            >
              按周预测
            </button>
            <button
              type="button"
              onClick={() => patch('periodMode', 'monthly')}
              className={`pressable px-3 py-1.5 rounded-[8px] text-[13px] font-medium ${
                input.periodMode === 'monthly'
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)]'
                  : 'text-[var(--text-secondary)]'
              }`}
            >
              按月预测
            </button>
          </div>
        }
      />

      <div className="surface-panel p-4">
        <ProductQuickLoader
          products={products}
          selectedId={selectedId}
          onSelect={(prod) => {
            setSelectedId(prod.id);
            setInput(productToCashflowInput(prod));
          }}
        />
      </div>

      <div className="surface-panel p-5 space-y-4">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <MetricCell label="启动总资金" value={formatMoney(result.totalStartupCapital)} tone="accent" />
          <MetricCell label="首批库存成本" value={formatMoney(result.initialInventoryCost)} hint={`${formatInt(input.initialPurchaseQty)} 件`} />
          <MetricCell
            label="单件预计净利"
            value={formatMoney(result.unitNetProfit)}
            tone={result.unitNetProfit > 0 ? 'profit' : 'loss'}
          />
          <MetricCell
            label="预计回本时间"
            value={result.estimatedPaybackDays !== null ? `${result.estimatedPaybackDays} 天` : '无法回本'}
            hint={`含 ${input.payoutCycleDays} 天回款周期`}
          />
          <MetricCell
            label="最大资金缺口"
            value={formatMoney(result.maxFundingGap)}
            hint="建议最低准备金"
            tone="risk"
          />
          <MetricCell
            label="资金周转周期"
            value={`${result.cashTurnoverDays} 天`}
            hint={`期末累计 ${formatMoney(result.endingCumulativeCashflow)}`}
          />
        </div>

        {result.warnings.length > 0 && (
          <NoticeBar tone="warning">
            <ul className="space-y-1">
              {result.warnings.map((w, i) => (
                <li key={i}>• {w}</li>
              ))}
            </ul>
          </NoticeBar>
        )}

        <div className="h-[270px] w-full pt-2">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={result.series} margin={{ top: 10, right: 16, left: 4, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border-hairline)" />
              <XAxis dataKey="label" tick={{ fontSize: 11, fill: 'var(--text-secondary)' }} />
              <YAxis tick={{ fontSize: 11, fill: 'var(--text-secondary)' }} />
              <Tooltip
                formatter={(value: number, name: string) => [formatMoney(value), name]}
                contentStyle={{
                  backgroundColor: 'var(--bg-surface)',
                  border: '1px solid var(--border-strong)',
                  borderRadius: 10,
                  fontSize: 12,
                }}
              />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <ReferenceLine y={0} stroke="var(--risk)" strokeDasharray="4 4" />
              <Line
                type="monotone"
                dataKey="cumulativeCashflow"
                name="累计现金流"
                stroke="#0F4C81"
                strokeWidth={2.5}
                dot={{ r: 3 }}
              />
              <Line
                type="monotone"
                dataKey="netCashflow"
                name="当期净现金流"
                stroke="#0E7C55"
                strokeWidth={1.8}
                dot={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="surface-panel p-5 space-y-3">
          <h3 className="text-[15px] font-semibold text-[var(--text-primary)]">1. 启动期投入预算</h3>
          <div className="grid grid-cols-2 gap-3">
            <NumberField label="首批采购数量" unit="件" min={0} value={input.initialPurchaseQty} onChange={(v) => patch('initialPurchaseQty', v)} />
            <NumberField label="单件采购成本" unit="元" step={0.5} min={0} value={input.unitProcurementCost} onChange={(v) => patch('unitProcurementCost', v)} />
            <NumberField label="包装与拍摄设计费" unit="元" step={100} min={0} value={input.packagingDesignFee} onChange={(v) => patch('packagingDesignFee', v)} />
            <NumberField label="拿样/打样费用" unit="元" step={50} min={0} value={input.sampleFee} onChange={(v) => patch('sampleFee', v)} />
            <NumberField label="首批头程物流费" unit="元" step={100} min={0} value={input.initialLogisticsFee} onChange={(v) => patch('initialLogisticsFee', v)} />
            <NumberField label="店铺保证金/软件费" unit="元" step={100} min={0} value={input.storeSetupFee} onChange={(v) => patch('storeSetupFee', v)} />
            <NumberField label="首批测试广告预算" unit="元" step={100} min={0} value={input.initialAdBudget} onChange={(v) => patch('initialAdBudget', v)} />
            <NumberField label="其他启动杂费" unit="元" step={100} min={0} value={input.otherStartupFee} onChange={(v) => patch('otherStartupFee', v)} />
          </div>
        </div>

        <div className="surface-panel p-5 space-y-3">
          <h3 className="text-[15px] font-semibold text-[var(--text-primary)]">2. 销售动销与回款账期</h3>
          <div className="grid grid-cols-2 gap-3">
            <NumberField label="预计售价" unit="元" step={1} min={0} value={input.sellingPrice} onChange={(v) => patch('sellingPrice', v)} />
            <NumberField label="单件变动费（不含货本）" unit="元" step={0.5} min={0} value={input.unitVariableFulfillmentAndFee} onChange={(v) => patch('unitVariableFulfillmentAndFee', v)} hint="含平台、物流、广告与售后" />
            <NumberField label="预计日均销量" unit="件/天" step={0.5} min={0} value={input.estimatedDailyUnits} onChange={(v) => patch('estimatedDailyUnits', v)} />
            <NumberField label="平台回款周期" unit="天" min={0} value={input.payoutCycleDays} onChange={(v) => patch('payoutCycleDays', v)} />
            <NumberField label="预测期数" unit={input.periodMode === 'weekly' ? '周' : '月'} min={4} max={24} value={input.horizonPeriods} onChange={(v) => patch('horizonPeriods', v)} />
          </div>
        </div>
      </div>
    </div>
  );
};
