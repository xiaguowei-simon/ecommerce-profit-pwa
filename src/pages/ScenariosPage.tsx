import React, { useMemo, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { ScenarioConfig } from '../types/domain';
import { evaluateScenario } from '../engine/scenario';
import { formatMoney, formatPercent } from '../engine/math';
import { Badge, NumberField, SectionHeader } from '../components/ui';

interface ScenariosPageProps {
  scenarios: ScenarioConfig[];
  onUpdateScenarios: (list: ScenarioConfig[]) => void;
}

export const ScenariosPage: React.FC<ScenariosPageProps> = ({
  scenarios,
  onUpdateScenarios,
}) => {
  const [selectedId, setSelectedId] = useState(scenarios[1]?.id ?? scenarios[0]?.id ?? '');

  const results = useMemo(() => scenarios.map(evaluateScenario), [scenarios]);
  const activeScenario =
    scenarios.find((s) => s.id === selectedId) ?? scenarios[0] ?? null;

  const updateField = <K extends keyof ScenarioConfig>(key: K, val: ScenarioConfig[K]) => {
    if (!activeScenario) return;
    onUpdateScenarios(
      scenarios.map((s) => (s.id === activeScenario.id ? { ...s, [key]: val } : s)),
    );
  };

  const addCustomScenario = () => {
    const base = scenarios.find((s) => s.presetType === 'base') ?? scenarios[0];
    const next: ScenarioConfig = {
      ...(base ?? {
        monthlyUnits: 200,
        sellingPrice: 89,
        procurementCost: 24,
        adCostPerUnit: 13,
        conversionRate: 3,
        returnRate: 5,
        shippingPerUnit: 5,
        fxMultiplier: 1,
        platformFeeRate: 6,
        fixedMonthlyCost: 1000,
        initialInventoryMonths: 1.5,
      }),
      id: `scenario-custom-${Date.now()}`,
      name: `自定义场景 ${scenarios.length - 2}`,
      presetType: 'custom',
    };
    onUpdateScenarios([...scenarios, next]);
    setSelectedId(next.id);
  };

  return (
    <div className="space-y-5">
      <SectionHeader
        title="情景模拟器（压力测试）"
        subtitle="并行对比乐观、基准、悲观及自定义场景下的营收、净利、资金需求、回本周期与最大亏损底线。"
        action={
          <button
            type="button"
            onClick={addCustomScenario}
            className="pressable hover-accent inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[10px] bg-[var(--accent)] text-white text-[13.5px] font-medium"
          >
            <Plus className="w-4 h-4" />
            新建自定义场景
          </button>
        }
      />

      {/* 横向对比表 + 柱状图 */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-7 surface-panel overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[600px]">
            <thead>
              <tr className="border-b border-[var(--border-hairline)] text-[12px] text-[var(--text-muted)]">
                <th className="py-3 px-4 font-medium">场景</th>
                <th className="py-3 px-3 font-medium text-right">月营收</th>
                <th className="py-3 px-3 font-medium text-right">月净利</th>
                <th className="py-3 px-3 font-medium text-right">净利率</th>
                <th className="py-3 px-3 font-medium text-right">资金需求</th>
                <th className="py-3 px-3 font-medium text-right">回本周期</th>
                <th className="py-3 px-4 font-medium text-right">最大亏损风险</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-hairline)] text-[13.5px] tabular-nums">
              {results.map((r) => (
                <tr
                  key={r.id}
                  onClick={() => setSelectedId(r.id)}
                  className={`cursor-pointer ${
                    activeScenario?.id === r.id ? 'bg-[var(--accent-soft)]' : 'hover-surface'
                  }`}
                >
                  <td className="py-3 px-4 font-semibold text-[var(--text-primary)]">
                    <div className="flex items-center gap-1.5">
                      <span>{r.name}</span>
                      {r.presetType === 'pessimistic' && <Badge tone="risk">底线压测</Badge>}
                    </div>
                  </td>
                  <td className="py-3 px-3 text-right">{formatMoney(r.monthlyRevenue)}</td>
                  <td
                    className={`py-3 px-3 text-right font-semibold ${
                      r.monthlyProfit >= 0 ? 'text-[var(--profit)]' : 'text-[var(--loss)]'
                    }`}
                  >
                    {formatMoney(r.monthlyProfit)}
                  </td>
                  <td className="py-3 px-3 text-right">{formatPercent(r.netMarginRate)}</td>
                  <td className="py-3 px-3 text-right">{formatMoney(r.capitalRequired)}</td>
                  <td className="py-3 px-3 text-right">
                    {r.paybackMonths !== null ? `${r.paybackMonths} 月` : '无法回本'}
                  </td>
                  <td className="py-3 px-4 text-right text-[var(--loss)] font-medium">
                    {formatMoney(r.maxLossRisk)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="xl:col-span-5 surface-panel p-5">
          <h3 className="text-[15px] font-semibold text-[var(--text-primary)] mb-3">
            各场景预计月净利润对比
          </h3>
          <div className="h-[220px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={results} margin={{ top: 8, right: 8, left: -6, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-hairline)" />
                <XAxis dataKey="name" tick={{ fontSize: 12, fill: 'var(--text-secondary)' }} />
                <YAxis tick={{ fontSize: 11, fill: 'var(--text-secondary)' }} />
                <Tooltip
                  formatter={(v: number) => [formatMoney(v), '预计月净利']}
                  contentStyle={{
                    backgroundColor: 'var(--bg-surface)',
                    border: '1px solid var(--border-strong)',
                    borderRadius: 10,
                    fontSize: 12,
                  }}
                />
                <Bar dataKey="monthlyProfit" radius={[6, 6, 0, 0]}>
                  {results.map((r) => (
                    <Cell
                      key={r.id}
                      fill={
                        r.monthlyProfit >= 0
                          ? r.presetType === 'optimistic'
                            ? '#0E7C55'
                            : '#0F4C81'
                          : '#C81E1E'
                      }
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* 参数调节器 */}
      {activeScenario && (
        <div className="surface-panel p-5 space-y-4">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div className="flex items-center gap-2 flex-wrap">
              {scenarios.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setSelectedId(s.id)}
                  className={`pressable px-3 py-1.5 rounded-[8px] text-[13px] font-medium ${
                    activeScenario.id === s.id
                      ? 'bg-[var(--accent)] text-white'
                      : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)]'
                  }`}
                >
                  {s.name}
                </button>
              ))}
            </div>
            {activeScenario.presetType === 'custom' && (
              <button
                type="button"
                onClick={() => {
                  const next = scenarios.filter((s) => s.id !== activeScenario.id);
                  onUpdateScenarios(next);
                  setSelectedId(next[0]?.id ?? '');
                }}
                className="pressable inline-flex items-center gap-1 text-[12.5px] text-[var(--loss)]"
              >
                <Trash2 className="w-3.5 h-3.5" />
                删除该自定义场景
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            <label className="block">
              <span className="block text-[12.5px] font-medium text-[var(--text-secondary)] mb-1">
                场景名称
              </span>
              <input
                type="text"
                value={activeScenario.name}
                onChange={(e) => updateField('name', e.target.value)}
                className="field-input"
              />
            </label>
            <NumberField label="月销量" unit="件" min={0} value={activeScenario.monthlyUnits} onChange={(v) => updateField('monthlyUnits', v)} />
            <NumberField label="售价" unit="元" step={1} min={0} value={activeScenario.sellingPrice} onChange={(v) => updateField('sellingPrice', v)} />
            <NumberField label="采购成本" unit="元" step={0.5} min={0} value={activeScenario.procurementCost} onChange={(v) => updateField('procurementCost', v)} />
            <NumberField label="基准广告费" unit="元/件" step={0.5} min={0} value={activeScenario.adCostPerUnit} onChange={(v) => updateField('adCostPerUnit', v)} />
            <NumberField label="转化率 (基准3%)" unit="%" step={0.1} min={0.2} max={100} value={activeScenario.conversionRate} onChange={(v) => updateField('conversionRate', v)} />
            <NumberField label="退货率" unit="%" step={0.5} min={0} max={100} value={activeScenario.returnRate} onChange={(v) => updateField('returnRate', v)} />
            <NumberField label="单件运费" unit="元" step={0.5} min={0} value={activeScenario.shippingPerUnit} onChange={(v) => updateField('shippingPerUnit', v)} />
            <NumberField label="汇率系数 (1=基准)" step={0.01} min={0.2} max={3} value={activeScenario.fxMultiplier} onChange={(v) => updateField('fxMultiplier', v)} />
            <NumberField label="平台综合费率" unit="%" step={0.5} min={0} max={100} value={activeScenario.platformFeeRate} onChange={(v) => updateField('platformFeeRate', v)} />
          </div>
        </div>
      )}
    </div>
  );
};
