import React, { useMemo, useState } from 'react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { AdCalcInput, ProductResearch } from '../types/domain';
import { buildAdProfitCurve, calculateAds } from '../engine/ads';
import { formatInt, formatMoney, formatPercent } from '../engine/math';
import { productToAdInput } from '../utils/productHelpers';
import {
  MetricCell,
  NoticeBar,
  NumberField,
  ProductQuickLoader,
  SectionHeader,
} from '../components/ui';

interface AdCalculatorPageProps {
  products: ProductResearch[];
  activeProductId: string;
}

export const AdCalculatorPage: React.FC<AdCalculatorPageProps> = ({
  products,
  activeProductId,
}) => {
  const initialProduct = products.find((p) => p.id === activeProductId);
  const [selectedId, setSelectedId] = useState(initialProduct?.id ?? '');
  const [input, setInput] = useState<AdCalcInput>(() =>
    initialProduct
      ? productToAdInput(initialProduct)
      : {
          mode: 'forward',
          budget: 3000,
          cpm: 40,
          cpc: 1.5,
          ctr: 2.5,
          clicksInput: 2000,
          conversionRate: 3.5,
          ordersInput: 70,
          aov: 89,
          grossProfitPerOrder: 52,
          refundRate: 6,
          newCustomerRatio: 80,
          useCpcDirectly: true,
        },
  );

  const result = useMemo(() => calculateAds(input), [input]);
  const curve = useMemo(() => buildAdProfitCurve(input, 8), [input]);

  const patch = <K extends keyof AdCalcInput>(key: K, val: AdCalcInput[K]) => {
    setInput((prev) => ({ ...prev, [key]: val }));
  };

  return (
    <div className="space-y-5">
      <SectionHeader
        title="广告投放测算器"
        subtitle="支持正向预算推演与反向订单倒推 · 实时滑块灵敏度模拟 · 明确区分单单获客 CPA 与新客获取 CAC。"
        action={
          <div className="flex items-center gap-1 bg-[var(--bg-subtle)] p-1 rounded-[10px]">
            <button
              type="button"
              onClick={() => patch('mode', 'forward')}
              className={`pressable px-3 py-1.5 rounded-[8px] text-[13px] font-medium ${
                input.mode === 'forward'
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)]'
                  : 'text-[var(--text-secondary)]'
              }`}
            >
              正向测算（预算→订单）
            </button>
            <button
              type="button"
              onClick={() => patch('mode', 'reverse')}
              className={`pressable px-3 py-1.5 rounded-[8px] text-[13px] font-medium ${
                input.mode === 'reverse'
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)]'
                  : 'text-[var(--text-secondary)]'
              }`}
            >
              反向录入（实测点击/单量）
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
            setInput(productToAdInput(prod));
          }}
        />
      </div>

      {/* 关键指标输出 */}
      <div className="surface-panel p-5 space-y-4">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <MetricCell label="预计曝光量" value={formatInt(result.impressions)} hint={`等效 CPM ${formatMoney(result.effectiveCpm)}`} />
          <MetricCell label="预计点击量" value={formatInt(result.clicks)} hint={`等效 CPC ${formatMoney(result.effectiveCpc)}`} />
          <MetricCell
            label="预计成交 / 净有效单"
            value={`${result.estimatedOrders} / ${result.netOrdersAfterRefund}`}
            hint={`退款率 ${formatPercent(input.refundRate)}`}
          />
          <MetricCell
            label="ROAS / 净 ROAS"
            value={`${result.roas}x / ${result.netRoasAfterRefund}x`}
            hint={`保本 ROAS ${result.breakEvenRoas !== null ? `${result.breakEvenRoas}x` : '无解'}`}
            tone={
              result.breakEvenRoas !== null && result.netRoasAfterRefund >= result.breakEvenRoas
                ? 'profit'
                : 'loss'
            }
          />
          <MetricCell
            label="CPA / 新客 CAC"
            value={`${formatMoney(result.cpa)} / ${formatMoney(result.cac)}`}
            hint={`新客占比 ${formatPercent(input.newCustomerRatio, 0)}`}
          />
          <MetricCell
            label="广告预计净利润"
            value={formatMoney(result.adNetProfit)}
            hint={`最大 CPC ${formatMoney(result.maxAffordableCpc)}`}
            tone={result.adNetProfit >= 0 ? 'profit' : 'loss'}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-[13px] pt-2 border-t border-[var(--border-hairline)] tabular-nums">
          <div>
            最大可承受 CPA：<strong className="text-[var(--accent)]">{formatMoney(result.maxAffordableCpa)}</strong>
          </div>
          <div>
            最大可承受 CPC：<strong className="text-[var(--accent)]">{formatMoney(result.maxAffordableCpc)}</strong>
          </div>
          <div>
            广告盈亏平衡单量：
            <strong className="text-[var(--text-primary)]">
              {result.breakEvenOrders !== null ? `${result.breakEvenOrders} 单` : '无法回本'}
            </strong>
          </div>
        </div>

        <NoticeBar tone="info">
          <strong>CPA 与 CAC 适用区分：</strong>CPA 衡量每笔广告成交订单成本（广告费 ÷ 广告单量），适合评估单次转化效率；CAC 衡量每个「新客户」获取成本（CPA ÷ 新客占比），适合评估真实拉新及与客户生命周期毛利（LTV）对比。
        </NoticeBar>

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

      {/* 滑块实时灵敏度模拟 + 利润曲线 */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-5 surface-panel p-5 space-y-4">
          <h3 className="text-[15px] font-semibold text-[var(--text-primary)]">实时滑块灵敏度模拟</h3>

          <div className="space-y-3.5">
            <div>
              <div className="flex justify-between text-[13px] mb-1">
                <span className="text-[var(--text-secondary)]">点击成本 (CPC)</span>
                <strong className="tabular-nums text-[var(--accent)]">{formatMoney(input.cpc)}</strong>
              </div>
              <input
                type="range"
                min={0.1}
                max={10}
                step={0.1}
                value={input.cpc}
                onChange={(e) => {
                  patch('useCpcDirectly', true);
                  patch('cpc', Number(e.target.value));
                }}
                className="w-full accent-[var(--accent)]"
              />
            </div>

            <div>
              <div className="flex justify-between text-[13px] mb-1">
                <span className="text-[var(--text-secondary)]">进店转化率 (CVR)</span>
                <strong className="tabular-nums text-[var(--accent)]">{formatPercent(input.conversionRate)}</strong>
              </div>
              <input
                type="range"
                min={0.5}
                max={15}
                step={0.1}
                value={input.conversionRate}
                onChange={(e) => patch('conversionRate', Number(e.target.value))}
                className="w-full accent-[var(--accent)]"
              />
            </div>

            <div>
              <div className="flex justify-between text-[13px] mb-1">
                <span className="text-[var(--text-secondary)]">客单价 / 商品售价</span>
                <strong className="tabular-nums text-[var(--accent)]">{formatMoney(input.aov)}</strong>
              </div>
              <input
                type="range"
                min={20}
                max={800}
                step={5}
                value={input.aov}
                onChange={(e) => patch('aov', Number(e.target.value))}
                className="w-full accent-[var(--accent)]"
              />
            </div>

            <div>
              <div className="flex justify-between text-[13px] mb-1">
                <span className="text-[var(--text-secondary)]">广告投放预算</span>
                <strong className="tabular-nums text-[var(--accent)]">{formatMoney(input.budget)}</strong>
              </div>
              <input
                type="range"
                min={200}
                max={50000}
                step={200}
                value={input.budget}
                onChange={(e) => patch('budget', Number(e.target.value))}
                className="w-full accent-[var(--accent)]"
              />
            </div>
          </div>
        </div>

        <div className="xl:col-span-7 surface-panel p-5">
          <h3 className="text-[15px] font-semibold text-[var(--text-primary)] mb-3">
            广告投入与广告净利润变化曲线
          </h3>
          <div className="h-[250px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={curve} margin={{ top: 10, right: 16, left: 0, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-hairline)" />
                <XAxis
                  dataKey="budget"
                  tickFormatter={(v) => `¥${v}`}
                  tick={{ fontSize: 11, fill: 'var(--text-secondary)' }}
                />
                <YAxis tick={{ fontSize: 11, fill: 'var(--text-secondary)' }} />
                <Tooltip
                  formatter={(value: number) => [formatMoney(value), '广告净利润']}
                  labelFormatter={(l) => `预算 ${formatMoney(Number(l))}`}
                  contentStyle={{
                    backgroundColor: 'var(--bg-surface)',
                    border: '1px solid var(--border-strong)',
                    borderRadius: 10,
                    fontSize: 12,
                  }}
                />
                <ReferenceLine y={0} stroke="var(--risk)" strokeDasharray="4 4" />
                <Line
                  type="monotone"
                  dataKey="adNetProfit"
                  stroke="#0F4C81"
                  strokeWidth={2.5}
                  dot={{ r: 3.5 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* 完整参数精确输入 */}
      <div className="surface-panel p-5 space-y-3.5">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <h3 className="text-[15px] font-semibold text-[var(--text-primary)]">精确投放参数录入</h3>
          {input.mode === 'forward' && (
            <label className="inline-flex items-center gap-2 text-[13px] text-[var(--text-secondary)] cursor-pointer">
              <input
                type="checkbox"
                checked={input.useCpcDirectly}
                onChange={(e) => patch('useCpcDirectly', e.target.checked)}
              />
              直接按 CPC 计算点击（取消则按 CPM × CTR 推导）
            </label>
          )}
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          <NumberField label="广告预算" unit="元" step={100} min={0} value={input.budget} onChange={(v) => patch('budget', v)} />
          <NumberField label="CPM (千次曝光)" unit="元" step={1} min={0} value={input.cpm} onChange={(v) => patch('cpm', v)} />
          <NumberField label="CPC (单次点击)" unit="元" step={0.1} min={0} value={input.cpc} onChange={(v) => patch('cpc', v)} />
          <NumberField label="点击率 (CTR)" unit="%" step={0.1} min={0} max={100} value={input.ctr} onChange={(v) => patch('ctr', v)} />
          <NumberField label="转化率 (CVR)" unit="%" step={0.1} min={0} max={100} value={input.conversionRate} onChange={(v) => patch('conversionRate', v)} />
          <NumberField label="客单价 (AOV)" unit="元" step={1} min={0} value={input.aov} onChange={(v) => patch('aov', v)} />
          <NumberField label="广告前单单毛利" unit="元" step={1} value={input.grossProfitPerOrder} onChange={(v) => patch('grossProfitPerOrder', v)} />
          <NumberField label="退款率" unit="%" step={0.5} min={0} max={100} value={input.refundRate} onChange={(v) => patch('refundRate', v)} />
          <NumberField label="新客占比 (算CAC)" unit="%" step={5} min={1} max={100} value={input.newCustomerRatio} onChange={(v) => patch('newCustomerRatio', v)} />
          {input.mode === 'reverse' && (
            <>
              <NumberField label="实测点击量" unit="次" min={0} value={input.clicksInput} onChange={(v) => patch('clicksInput', v)} />
              <NumberField label="实测订单量" unit="单" min={0} value={input.ordersInput} onChange={(v) => patch('ordersInput', v)} />
            </>
          )}
        </div>
      </div>
    </div>
  );
};
