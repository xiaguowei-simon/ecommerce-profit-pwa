import React from 'react';
import { AlertTriangle, CheckCircle2, Info, PackageOpen } from 'lucide-react';
import type { ProductResearch, ProfitCalcResult } from '../types/domain';
import { formatMoney, formatPercent } from '../engine/math';

export const SectionHeader: React.FC<{
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}> = ({ title, subtitle, action }) => (
  <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between pb-4 border-b border-[var(--border-hairline)]">
    <div className="min-w-0">
      <h1 className="text-[22px] sm:text-[26px] font-semibold tracking-[-0.02em] leading-tight text-[var(--text-primary)]">
        {title}
      </h1>
      {subtitle && (
        <p className="mt-1 text-[13.5px] text-[var(--text-secondary)] leading-relaxed">
          {subtitle}
        </p>
      )}
    </div>
    {action && <div className="flex items-center gap-2 shrink-0 flex-wrap">{action}</div>}
  </div>
);

export const MetricCell: React.FC<{
  label: string;
  value: string;
  hint?: string;
  tone?: 'default' | 'accent' | 'profit' | 'risk' | 'loss';
}> = ({ label, value, hint, tone = 'default' }) => {
  const toneColor =
    tone === 'profit'
      ? 'text-[var(--profit)]'
      : tone === 'risk'
        ? 'text-[var(--risk)]'
        : tone === 'loss'
          ? 'text-[var(--loss)]'
          : tone === 'accent'
            ? 'text-[var(--accent)]'
            : 'text-[var(--text-primary)]';

  return (
    <div className="p-3.5 rounded-[12px] bg-[var(--bg-subtle)]/70">
      <div className="text-[12.5px] text-[var(--text-secondary)]">{label}</div>
      <div className={`mt-1 text-[20px] sm:text-[22px] font-semibold tabular-nums leading-snug ${toneColor}`}>
        {value}
      </div>
      {hint && <div className="mt-0.5 text-[11.5px] text-[var(--text-muted)]">{hint}</div>}
    </div>
  );
};

export const Badge: React.FC<{
  children: React.ReactNode;
  tone?: 'neutral' | 'accent' | 'profit' | 'risk' | 'loss';
}> = ({ children, tone = 'neutral' }) => {
  const cls =
    tone === 'profit'
      ? 'bg-[var(--profit-soft)] text-[var(--profit)]'
      : tone === 'risk'
        ? 'bg-[var(--risk-soft)] text-[var(--risk)]'
        : tone === 'loss'
          ? 'bg-[var(--loss-soft)] text-[var(--loss)]'
          : tone === 'accent'
            ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
            : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)]';
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[12px] font-medium ${cls}`}>
      {children}
    </span>
  );
};

export const NumberField: React.FC<{
  label: string;
  value: number;
  onChange: (val: number) => void;
  unit?: string;
  step?: number;
  min?: number;
  max?: number;
  hint?: string;
}> = ({ label, value, onChange, unit, step = 1, min, max, hint }) => (
  <label className="block">
    <span className="flex items-center justify-between text-[12.5px] font-medium text-[var(--text-secondary)] mb-1">
      <span>{label}</span>
      {unit && <span className="text-[11.5px] text-[var(--text-muted)]">{unit}</span>}
    </span>
    <input
      type="number"
      inputMode="decimal"
      step={step}
      min={min}
      max={max}
      value={Number.isFinite(value) ? value : 0}
      onChange={(e) => {
        const raw = e.target.value;
        if (raw === '') {
          onChange(0);
          return;
        }
        const parsed = Number(raw);
        if (Number.isFinite(parsed)) onChange(parsed);
      }}
      className="field-input tabular-nums"
    />
    {hint && <span className="block mt-1 text-[11.5px] text-[var(--text-muted)]">{hint}</span>}
  </label>
);

export const TextField: React.FC<{
  label: string;
  value: string;
  onChange: (val: string) => void;
  placeholder?: string;
  type?: 'text' | 'url' | 'date';
}> = ({ label, value, onChange, placeholder, type = 'text' }) => (
  <label className="block">
    <span className="block text-[12.5px] font-medium text-[var(--text-secondary)] mb-1">
      {label}
    </span>
    <input
      type={type}
      value={value}
      placeholder={placeholder}
      onChange={(e) => onChange(e.target.value)}
      className="field-input"
    />
  </label>
);

export const SelectField: React.FC<{
  label: string;
  value: string;
  onChange: (val: string) => void;
  options: Array<{ value: string; label: string }>;
}> = ({ label, value, onChange, options }) => (
  <label className="block">
    <span className="block text-[12.5px] font-medium text-[var(--text-secondary)] mb-1">
      {label}
    </span>
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="field-input"
    >
      {options.map((opt) => (
        <option key={opt.value} value={opt.value}>
          {opt.label}
        </option>
      ))}
    </select>
  </label>
);

export const NoticeBar: React.FC<{
  tone: 'info' | 'warning' | 'profit';
  children: React.ReactNode;
}> = ({ tone, children }) => {
  const Icon = tone === 'warning' ? AlertTriangle : tone === 'profit' ? CheckCircle2 : Info;
  const cls =
    tone === 'warning'
      ? 'bg-[var(--risk-soft)] text-[var(--risk)] border-[var(--risk)]/20'
      : tone === 'profit'
        ? 'bg-[var(--profit-soft)] text-[var(--profit)] border-[var(--profit)]/20'
        : 'bg-[var(--accent-soft)] text-[var(--accent)] border-[var(--accent)]/20';
  return (
    <div className={`flex items-start gap-2.5 px-3.5 py-2.5 rounded-[12px] border text-[13px] leading-relaxed ${cls}`}>
      <Icon className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={1.8} />
      <div className="min-w-0">{children}</div>
    </div>
  );
};

export const EmptyState: React.FC<{
  title: string;
  description: string;
  action?: React.ReactNode;
}> = ({ title, description, action }) => (
  <div className="surface-panel p-10 text-center flex flex-col items-center">
    <PackageOpen className="w-9 h-9 text-[var(--text-muted)]" strokeWidth={1.5} />
    <h3 className="mt-3 text-[16px] font-semibold text-[var(--text-primary)]">{title}</h3>
    <p className="mt-1 text-[13.5px] text-[var(--text-secondary)] max-w-md">{description}</p>
    {action && <div className="mt-4">{action}</div>}
  </div>
);

/**
 * Signature Element: Unit Economics Margin Waterfall Bar
 * Visualizes exact cash flow from Selling Price down to Net Profit.
 */
export const MarginWaterfallBar: React.FC<{
  profit: ProfitCalcResult;
  title?: string;
}> = ({ profit, title = '单件售价流向拆解（单位经济模型）' }) => {
  const rev = Math.max(0.01, profit.unitSalesRevenue);
  const segments = [
    { key: 'cogs', label: '商品成本', val: profit.unitProductCost, color: '#0F4C81' },
    { key: 'platform', label: '平台与履约', val: profit.unitPlatformVariableFee, color: '#3B82F6' },
    { key: 'ads', label: '营销广告', val: profit.unitMarketingVariableFee, color: '#D97706' },
    { key: 'after', label: '售后摊销', val: profit.unitAfterSalesLoss, color: '#EA580C' },
    {
      key: 'fixed',
      label: '固定与税费',
      val: profit.unitAllocatedFixedCost + profit.unitTaxCost,
      color: '#64748B',
    },
    {
      key: 'net',
      label: profit.unitNetProfit >= 0 ? '单件净利' : '亏损缺口',
      val: Math.max(0, profit.unitNetProfit),
      color: profit.unitNetProfit >= 0 ? '#0E7C55' : '#C81E1E',
    },
  ];

  const totalDisplay = Math.max(
    rev,
    segments.reduce((s, item) => s + Math.max(0, item.val), 0),
  );

  return (
    <div>
      <div className="flex items-center justify-between gap-2 mb-2.5">
        <span className="text-[13.5px] font-semibold text-[var(--text-primary)]">{title}</span>
        <span className="text-[12.5px] text-[var(--text-secondary)] tabular-nums">
          单件实收 {formatMoney(profit.unitSalesRevenue)} → 净利{' '}
          <strong className={profit.unitNetProfit >= 0 ? 'text-[var(--profit)]' : 'text-[var(--loss)]'}>
            {formatMoney(profit.unitNetProfit)} ({formatPercent(profit.netMarginRate)})
          </strong>
        </span>
      </div>
      <div className="h-4 w-full rounded-full overflow-hidden flex bg-[var(--bg-subtle)]">
        {segments.map((seg) => {
          const pct = Math.max(0, (seg.val / totalDisplay) * 100);
          if (pct <= 0.3) return null;
          return (
            <div
              key={seg.key}
              style={{ width: `${pct}%`, backgroundColor: seg.color }}
              title={`${seg.label}: ${formatMoney(seg.val)} (${formatPercent((seg.val / rev) * 100)})`}
              className="h-full transition-[width] duration-300"
            />
          );
        })}
      </div>
      <div className="mt-3 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
        {segments.map((seg) => (
          <div key={seg.key} className="flex items-start gap-2 min-w-0">
            <span
              className="w-2.5 h-2.5 rounded-sm shrink-0 mt-1"
              style={{ backgroundColor: seg.color }}
            />
            <div className="min-w-0">
              <div className="text-[11.5px] text-[var(--text-muted)] truncate">{seg.label}</div>
              <div className="text-[13px] font-semibold tabular-nums text-[var(--text-primary)]">
                {formatMoney(seg.val)}
              </div>
              <div className="text-[11px] tabular-nums text-[var(--text-muted)]">
                {formatPercent((seg.val / rev) * 100)}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export const ProductQuickLoader: React.FC<{
  products: ProductResearch[];
  selectedId: string;
  onSelect: (product: ProductResearch) => void;
  label?: string;
}> = ({ products, selectedId, onSelect, label = '从商品档案快速导入参数' }) => {
  if (products.length === 0) return null;
  return (
    <div className="flex flex-col sm:flex-row sm:items-center gap-2">
      <span className="text-[12.5px] text-[var(--text-secondary)] shrink-0">{label}：</span>
      <select
        value={selectedId}
        onChange={(e) => {
          const found = products.find((p) => p.id === e.target.value);
          if (found) onSelect(found);
        }}
        className="field-input sm:w-72"
      >
        <option value="">— 选择商品档案加载 —</option>
        {products.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name}（售价 {formatMoney(p.plannedPrice)}）
          </option>
        ))}
      </select>
    </div>
  );
};
