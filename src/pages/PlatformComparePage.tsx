import React, { useMemo, useState } from 'react';
import { ExternalLink, RotateCcw, Sliders } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { PlatformTemplate, ProductResearch } from '../types/domain';
import { compareAcrossPlatforms } from '../engine/platformCompare';
import { DEFAULT_PLATFORM_TEMPLATES } from '../data/platforms';
import { formatMoney, formatPercent } from '../engine/math';
import {
  Badge,
  NoticeBar,
  NumberField,
  ProductQuickLoader,
  SectionHeader,
} from '../components/ui';

interface PlatformComparePageProps {
  products: ProductResearch[];
  activeProductId: string;
  platforms: PlatformTemplate[];
  onUpdatePlatforms: (platforms: PlatformTemplate[]) => void;
}

export const PlatformComparePage: React.FC<PlatformComparePageProps> = ({
  products,
  activeProductId,
  platforms,
  onUpdatePlatforms,
}) => {
  const initialProduct = products.find((p) => p.id === activeProductId);
  const [selectedId, setSelectedId] = useState(initialProduct?.id ?? '');
  const [sellingPrice, setSellingPrice] = useState(initialProduct?.plannedPrice ?? 89);
  const [procurementCost, setProcurementCost] = useState(initialProduct?.procurementPrice ?? 24);
  const [packagingCost, setPackagingCost] = useState(initialProduct?.packagingCost ?? 3.5);
  const [monthlyUnits, setMonthlyUnits] = useState(initialProduct?.estimatedMonthlyUnits ?? 300);
  const [editingPlatformId, setEditingPlatformId] = useState<string | null>(null);

  const rows = useMemo(
    () =>
      compareAcrossPlatforms(
        { sellingPrice, procurementCost, packagingCost, monthlyUnits },
        platforms,
      ),
    [sellingPrice, procurementCost, packagingCost, monthlyUnits, platforms],
  );

  const stackedData = useMemo(
    () =>
      rows.map((r) => ({
        name: r.platformName,
        商品与包装: r.costStructure.product,
        平台佣金与支付: r.costStructure.platformFee,
        物流仓储: r.costStructure.logisticsAndStorage,
        广告推广: r.costStructure.ads,
        退货损耗: r.costStructure.returns,
        单件净利: Math.max(0, r.unitProfit),
      })),
    [rows],
  );

  const editingPlatform = platforms.find((p) => p.id === editingPlatformId) ?? null;

  const updateTemplate = (id: string, patch: Partial<PlatformTemplate>) => {
    const today = new Date().toISOString().slice(0, 10);
    onUpdatePlatforms(
      platforms.map((p) => (p.id === id ? { ...p, ...patch, updatedAt: today } : p)),
    );
  };

  return (
    <div className="space-y-5">
      <SectionHeader
        title="多平台利润对比"
        subtitle="同一商品跨 10 大海内外渠道的成本结构、单件利润、盈亏平衡价与资金占用横向测算。"
        action={
          <button
            type="button"
            onClick={() => onUpdatePlatforms(DEFAULT_PLATFORM_TEMPLATES)}
            className="pressable hover-surface inline-flex items-center gap-1.5 px-3 py-2 rounded-[10px] border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[13px] font-medium"
          >
            <RotateCcw className="w-4 h-4" />
            恢复默认示例费率
          </button>
        }
      />

      <NoticeBar tone="warning">
        <strong>参数声明：</strong>下列 10 个平台的佣金、支付、物流与推广费率均为
        <strong>可编辑的示例参考参数</strong>，<strong>并非实时官方费率</strong>
        。请点击每行右侧「核实官方」前往平台规则页确认后，点击「调整参数」录入您的真实类目费率。
      </NoticeBar>

      {/* 基准商品参数 */}
      <div className="surface-panel p-5 space-y-4">
        <ProductQuickLoader
          products={products}
          selectedId={selectedId}
          onSelect={(prod) => {
            setSelectedId(prod.id);
            setSellingPrice(prod.plannedPrice);
            setProcurementCost(prod.procurementPrice);
            setPackagingCost(prod.packagingCost);
            setMonthlyUnits(prod.estimatedMonthlyUnits || 200);
          }}
        />
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <NumberField label="对比统一售价" unit="元" step={1} min={0} value={sellingPrice} onChange={setSellingPrice} />
          <NumberField label="采购单价" unit="元" step={0.5} min={0} value={procurementCost} onChange={setProcurementCost} />
          <NumberField label="包装成本" unit="元" step={0.5} min={0} value={packagingCost} onChange={setPackagingCost} />
          <NumberField label="预计月销量" unit="件" min={0} value={monthlyUnits} onChange={setMonthlyUnits} />
        </div>
      </div>

      {/* 图表双联：单件利润柱状图 + 利润/成本结构堆叠图 */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        <div className="surface-panel p-5">
          <h3 className="text-[15px] font-semibold text-[var(--text-primary)] mb-3">
            各平台预计单件净利润对比
          </h3>
          <div className="h-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={rows} margin={{ top: 8, right: 8, left: -12, bottom: 26 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-hairline)" />
                <XAxis
                  dataKey="platformName"
                  tick={{ fontSize: 11, fill: 'var(--text-secondary)' }}
                  interval={0}
                  angle={-25}
                  textAnchor="end"
                />
                <YAxis tick={{ fontSize: 11, fill: 'var(--text-secondary)' }} />
                <Tooltip
                  formatter={(v: number) => [formatMoney(v), '单件净利']}
                  contentStyle={{
                    backgroundColor: 'var(--bg-surface)',
                    border: '1px solid var(--border-strong)',
                    borderRadius: 10,
                    fontSize: 12,
                  }}
                />
                <Bar dataKey="unitProfit" radius={[6, 6, 0, 0]}>
                  {rows.map((r) => (
                    <Cell
                      key={r.platformId}
                      fill={r.unitProfit >= 15 ? '#0E7C55' : r.unitProfit >= 0 ? '#0F4C81' : '#C81E1E'}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="surface-panel p-5">
          <h3 className="text-[15px] font-semibold text-[var(--text-primary)] mb-3">
            各平台单件成本与利润结构图
          </h3>
          <div className="h-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stackedData} margin={{ top: 8, right: 8, left: -12, bottom: 26 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-hairline)" />
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 11, fill: 'var(--text-secondary)' }}
                  interval={0}
                  angle={-25}
                  textAnchor="end"
                />
                <YAxis tick={{ fontSize: 11, fill: 'var(--text-secondary)' }} />
                <Tooltip
                  formatter={(v: number) => formatMoney(v)}
                  contentStyle={{
                    backgroundColor: 'var(--bg-surface)',
                    border: '1px solid var(--border-strong)',
                    borderRadius: 10,
                    fontSize: 12,
                  }}
                />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="商品与包装" stackId="a" fill="#0F4C81" />
                <Bar dataKey="平台佣金与支付" stackId="a" fill="#3B82F6" />
                <Bar dataKey="物流仓储" stackId="a" fill="#64748B" />
                <Bar dataKey="广告推广" stackId="a" fill="#D97706" />
                <Bar dataKey="退货损耗" stackId="a" fill="#EA580C" />
                <Bar dataKey="单件净利" stackId="a" fill="#0E7C55" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* 可编辑参数抽屉面板 */}
      {editingPlatform && (
        <div className="surface-panel p-5 space-y-3 border-[var(--accent)]">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div>
              <h3 className="text-[15px] font-semibold text-[var(--text-primary)]">
                编辑「{editingPlatform.name}」示例费率参数
              </h3>
              <p className="text-[12px] text-[var(--text-muted)]">
                参数更新时间：{editingPlatform.updatedAt} · {editingPlatform.note}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setEditingPlatformId(null)}
              className="pressable px-3 py-1.5 rounded-[8px] bg-[var(--accent)] text-white text-[12.5px] font-medium"
            >
              完成编辑
            </button>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <NumberField label="佣金率" unit="%" step={0.1} min={0} max={100} value={editingPlatform.commissionRate} onChange={(v) => updateTemplate(editingPlatform.id, { commissionRate: v })} />
            <NumberField label="支付费率" unit="%" step={0.1} min={0} max={100} value={editingPlatform.paymentFeeRate} onChange={(v) => updateTemplate(editingPlatform.id, { paymentFeeRate: v })} />
            <NumberField label="参考广告费率" unit="%" step={0.5} min={0} max={100} value={editingPlatform.adCostRate} onChange={(v) => updateTemplate(editingPlatform.id, { adCostRate: v })} />
            <NumberField label="物流配送费" unit="元/件" step={0.5} min={0} value={editingPlatform.logisticsFeePerUnit} onChange={(v) => updateTemplate(editingPlatform.id, { logisticsFeePerUnit: v })} />
            <NumberField label="仓储费" unit="元/件" step={0.5} min={0} value={editingPlatform.storageFeePerUnit} onChange={(v) => updateTemplate(editingPlatform.id, { storageFeePerUnit: v })} />
            <NumberField label="退货损耗率" unit="%" step={0.5} min={0} max={100} value={editingPlatform.returnCostRate} onChange={(v) => updateTemplate(editingPlatform.id, { returnCostRate: v })} />
            <NumberField label="单件固定费" unit="元" step={0.5} min={0} value={editingPlatform.fixedFeePerUnit} onChange={(v) => updateTemplate(editingPlatform.id, { fixedFeePerUnit: v })} />
            <NumberField label="回款周期" unit="天" min={0} value={editingPlatform.payoutDays} onChange={(v) => updateTemplate(editingPlatform.id, { payoutDays: v })} />
          </div>
        </div>
      )}

      {/* 10 大平台对比总表 */}
      <div className="surface-panel overflow-x-auto">
        <table className="w-full text-left border-collapse min-w-[820px]">
          <thead>
            <tr className="border-b border-[var(--border-hairline)] text-[12px] text-[var(--text-muted)]">
              <th className="py-3 px-4 font-medium">平台（示例参数）</th>
              <th className="py-3 px-3 font-medium text-right">售价</th>
              <th className="py-3 px-3 font-medium text-right">单件总成本</th>
              <th className="py-3 px-3 font-medium text-right">单件净利</th>
              <th className="py-3 px-3 font-medium text-right">净利率</th>
              <th className="py-3 px-3 font-medium text-right">盈亏平衡价</th>
              <th className="py-3 px-3 font-medium text-right">预估资金占用</th>
              <th className="py-3 px-3 font-medium text-right">参数日期</th>
              <th className="py-3 px-4 font-medium text-right">操作与核实</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-hairline)] text-[13.5px] tabular-nums">
            {rows.map((row) => {
              const tpl = platforms.find((p) => p.id === row.platformId)!;
              return (
                <tr key={row.platformId} className="hover-surface">
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-[var(--text-primary)]">{row.platformName}</span>
                      <Badge tone={row.region === 'cross_border' ? 'accent' : 'neutral'}>
                        {row.region === 'cross_border' ? '跨境' : '国内'}
                      </Badge>
                    </div>
                    <div className="text-[11.5px] text-[var(--text-muted)]">
                      佣{tpl.commissionRate}% + 付{tpl.paymentFeeRate}% + 广{tpl.adCostRate}% · 回款{tpl.payoutDays}天
                    </div>
                  </td>
                  <td className="py-3 px-3 text-right">{formatMoney(row.sellingPrice)}</td>
                  <td className="py-3 px-3 text-right">{formatMoney(row.totalUnitCost)}</td>
                  <td
                    className={`py-3 px-3 text-right font-semibold ${
                      row.unitProfit >= 0 ? 'text-[var(--profit)]' : 'text-[var(--loss)]'
                    }`}
                  >
                    {formatMoney(row.unitProfit)}
                  </td>
                  <td
                    className={`py-3 px-3 text-right font-semibold ${
                      row.netMarginRate >= 15
                        ? 'text-[var(--profit)]'
                        : row.netMarginRate >= 0
                          ? 'text-[var(--risk)]'
                          : 'text-[var(--loss)]'
                    }`}
                  >
                    {formatPercent(row.netMarginRate)}
                  </td>
                  <td className="py-3 px-3 text-right">
                    {row.breakEvenPrice !== null ? formatMoney(row.breakEvenPrice) : '无解'}
                  </td>
                  <td className="py-3 px-3 text-right">{formatMoney(row.workingCapitalNeeded)}</td>
                  <td className="py-3 px-3 text-right text-[12px] text-[var(--text-muted)]">
                    {tpl.updatedAt}
                  </td>
                  <td className="py-3 px-4 text-right">
                    <div className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingPlatformId(tpl.id)}
                        className="pressable inline-flex items-center gap-1 px-2.5 py-1 rounded-[8px] bg-[var(--bg-subtle)] text-[12px] font-medium text-[var(--text-primary)]"
                      >
                        <Sliders className="w-3.5 h-3.5" />
                        编辑
                      </button>
                      <a
                        href={tpl.officialDocUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-0.5 text-[12px] text-[var(--accent)]"
                      >
                        官方核实 <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
