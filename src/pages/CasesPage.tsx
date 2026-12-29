import React, { useMemo, useState } from 'react';
import { CopyPlus, Search } from 'lucide-react';
import type { IndustryCaseItem } from '../types/domain';
import {
  INDUSTRY_CASE_CATEGORIES,
  INDUSTRY_CASES,
} from '../data/cases';
import { PLATFORM_NAMES } from '../data/platforms';
import { formatMoney, formatPercent, round2 } from '../engine/math';
import { Badge, NoticeBar, SectionHeader } from '../components/ui';

interface CasesPageProps {
  onCloneCase: (item: IndustryCaseItem) => void;
}

function estimateCaseSummary(c: IndustryCaseItem) {
  const platformFee =
    (c.sellingPrice * (c.platformCommissionRate + c.paymentFeeRate)) / 100;
  const returnLoss = (c.sellingPrice * c.returnRate) / 100;
  const totalCost =
    c.procurementCost +
    c.packagingAndLogistics +
    platformFee +
    c.adCostPerUnit +
    returnLoss;
  const unitProfit = round2(c.sellingPrice - totalCost);
  const netMargin = c.sellingPrice > 0 ? round2((unitProfit / c.sellingPrice) * 100) : 0;
  const monthlyProfit = round2(unitProfit * c.estimatedMonthlyUnits);
  return { unitProfit, netMargin, monthlyProfit, platformFee: round2(platformFee) };
}

export const CasesPage: React.FC<CasesPageProps> = ({ onCloneCase }) => {
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [query, setQuery] = useState('');
  const [clonedId, setClonedId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const kw = query.trim().toLowerCase();
    return INDUSTRY_CASES.filter((c) => {
      if (selectedCategory !== 'all' && c.category !== selectedCategory) return false;
      if (!kw) return true;
      return (
        c.name.toLowerCase().includes(kw) ||
        c.category.toLowerCase().includes(kw) ||
        c.background.toLowerCase().includes(kw) ||
        c.targetMarket.toLowerCase().includes(kw)
      );
    });
  }, [selectedCategory, query]);

  const handleClone = (item: IndustryCaseItem) => {
    onCloneCase(item);
    setClonedId(item.id);
    setTimeout(() => setClonedId(null), 2000);
  };

  return (
    <div className="space-y-5">
      <SectionHeader
        title="行业案例库（52 套教学模拟案例）"
        subtitle={`覆盖 ${INDUSTRY_CASE_CATEGORIES.length} 大行业类目（含实物电商、门窗建材、全屋定制、虚拟数字品与 PWA 定制开发服务），支持一键复制为您的个人测算项目。`}
      />

      <NoticeBar tone="info">
        <strong>教学模拟数据声明：</strong>本案例库全部 52 个商品参数均为虚构但贴合商业逻辑的教学模拟数据，不代表真实平台实时销量或官方费率。一键复制后，请替换为您的真实工厂报价与实测费率。
      </NoticeBar>

      <div className="surface-panel p-4 space-y-3">
        <div className="relative">
          <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="搜索案例名称、品类、市场或关键词…"
            className="field-input pl-9"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setSelectedCategory('all')}
            className={`pressable px-2.5 py-1.5 rounded-[8px] text-[12px] font-medium ${
              selectedCategory === 'all'
                ? 'bg-[var(--accent)] text-white'
                : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)]'
            }`}
          >
            全部 ({INDUSTRY_CASES.length})
          </button>
          {INDUSTRY_CASE_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`pressable px-2.5 py-1.5 rounded-[8px] text-[12px] font-medium ${
                selectedCategory === cat
                  ? 'bg-[var(--accent)] text-white'
                  : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {filtered.map((item) => {
          const est = estimateCaseSummary(item);
          return (
            <div key={item.id} className="surface-panel p-4 flex flex-col justify-between gap-3">
              <div className="space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-1.5 flex-wrap mb-1">
                      <Badge tone="accent">{item.category}</Badge>
                      <Badge>{PLATFORM_NAMES[item.targetPlatform]}</Badge>
                      <Badge tone="risk">教学模拟数据</Badge>
                    </div>
                    <h3 className="text-[15px] font-semibold text-[var(--text-primary)] leading-snug">
                      {item.name}
                    </h3>
                  </div>
                </div>

                <p className="text-[12.5px] text-[var(--text-secondary)] leading-relaxed">
                  <strong>背景与市场：</strong>
                  {item.targetMarket} · {item.background}
                </p>

                <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 py-2.5 border-y border-[var(--border-hairline)] text-center tabular-nums text-[12px]">
                  <div>
                    <div className="text-[11px] text-[var(--text-muted)]">采购</div>
                    <div className="font-semibold">{formatMoney(item.procurementCost)}</div>
                  </div>
                  <div>
                    <div className="text-[11px] text-[var(--text-muted)]">包装物流</div>
                    <div className="font-semibold">{formatMoney(item.packagingAndLogistics)}</div>
                  </div>
                  <div>
                    <div className="text-[11px] text-[var(--text-muted)]">售价</div>
                    <div className="font-semibold text-[var(--accent)]">
                      {formatMoney(item.sellingPrice)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-[var(--text-muted)]">广告</div>
                    <div className="font-semibold">{formatMoney(item.adCostPerUnit)}</div>
                  </div>
                  <div>
                    <div className="text-[11px] text-[var(--text-muted)]">预计单件利</div>
                    <div
                      className={`font-semibold ${
                        est.unitProfit >= 0 ? 'text-[var(--profit)]' : 'text-[var(--loss)]'
                      }`}
                    >
                      {formatMoney(est.unitProfit)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-[var(--text-muted)]">预估净利率</div>
                    <div
                      className={`font-semibold ${
                        est.netMargin >= 15
                          ? 'text-[var(--profit)]'
                          : est.netMargin >= 0
                            ? 'text-[var(--risk)]'
                            : 'text-[var(--loss)]'
                      }`}
                    >
                      {formatPercent(est.netMargin)}
                    </div>
                  </div>
                </div>

                <div className="space-y-1 text-[12.5px] text-[var(--text-secondary)]">
                  <div>
                    <strong className="text-[var(--risk)]">风险分析：</strong>
                    {item.riskAnalysis}
                  </div>
                  <div>
                    <strong className="text-[var(--profit)]">测试建议：</strong>
                    {item.testSuggestion}
                  </div>
                </div>
              </div>

              <div className="pt-2 border-t border-[var(--border-hairline)] flex items-center justify-between gap-2">
                <span className="text-[12px] text-[var(--text-muted)] tabular-nums">
                  模拟月销 {item.estimatedMonthlyUnits} 件 · 预估月利 {formatMoney(est.monthlyProfit)}
                </span>
                <button
                  type="button"
                  onClick={() => handleClone(item)}
                  className="pressable hover-accent inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[9px] bg-[var(--accent)] text-white text-[12.5px] font-medium shrink-0"
                >
                  <CopyPlus className="w-3.5 h-3.5" />
                  {clonedId === item.id ? '已复制并打开' : '一键复制测算'}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
