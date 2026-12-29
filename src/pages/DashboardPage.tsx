import React, { useMemo } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  Calculator,
  Clock,
  FileSpreadsheet,
  Plus,
  TrendingUp,
} from 'lucide-react';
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
import type {
  NavSectionId,
  PlatformTemplate,
  ProductResearch,
  RecentCalcRecord,
  ScoringWeights,
} from '../types/domain';
import { evaluateProductScore } from '../engine/scoring';
import { compareAcrossPlatforms } from '../engine/platformCompare';
import { estimateProductQuickMetrics } from '../utils/productHelpers';
import { formatMoney, formatPercent, round2 } from '../engine/math';
import { Badge, MarginWaterfallBar, MetricCell, SectionHeader } from '../components/ui';
import { PLATFORM_NAMES } from '../data/platforms';

interface DashboardPageProps {
  products: ProductResearch[];
  platforms: PlatformTemplate[];
  scoringWeights: ScoringWeights;
  recentCalcs: RecentCalcRecord[];
  activeProductId: string;
  onSelectActiveProduct: (id: string) => void;
  onNavigate: (section: NavSectionId) => void;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({
  products,
  platforms,
  scoringWeights,
  recentCalcs,
  activeProductId,
  onSelectActiveProduct,
  onNavigate,
}) => {
  const analyzed = useMemo(() => {
    return products.map((product) => {
      const quick = estimateProductQuickMetrics(product);
      const score = evaluateProductScore(product.scores, scoringWeights);
      return { product, ...quick, score };
    });
  }, [products, scoringWeights]);

  const activeItem =
    analyzed.find((a) => a.product.id === activeProductId) ?? analyzed[0] ?? null;

  const stats = useMemo(() => {
    const total = analyzed.length;
    const toResearch = analyzed.filter(
      (a) => a.product.status === 'to_research' || a.product.status === 'collecting',
    ).length;
    const recommended = analyzed.filter(
      (a) => a.score.tier === 'deep_research' || a.score.tier === 'small_test',
    ).length;
    const avgGrossMargin =
      total > 0
        ? round2(analyzed.reduce((s, a) => s + a.profit.grossMarginRate, 0) / total)
        : 0;
    const highProfit = analyzed
      .filter((a) => a.profit.netMarginRate >= 18 && a.profit.unitNetProfit > 0)
      .sort((a, b) => b.profit.netMarginRate - a.profit.netMarginRate);
    const highRisk = analyzed
      .filter((a) => a.riskLevel === 'high')
      .sort((a, b) => a.profit.netMarginRate - b.profit.netMarginRate);

    return { total, toResearch, recommended, avgGrossMargin, highProfit, highRisk };
  }, [analyzed]);

  const platformRows = useMemo(() => {
    if (!activeItem) return [];
    const p = activeItem.product;
    return compareAcrossPlatforms(
      {
        sellingPrice: p.plannedPrice,
        procurementCost: p.procurementPrice,
        packagingCost: p.packagingCost,
        monthlyUnits: p.estimatedMonthlyUnits || 200,
      },
      platforms,
    );
  }, [activeItem, platforms]);

  return (
    <div className="space-y-6">
      <SectionHeader
        title="选品与利润决策总览"
        subtitle="本地优先商业分析工作台 · 所有商品、费率与测算均保存在您的浏览器 IndexedDB 中，支持离线运行。"
        action={
          <>
            <button
              type="button"
              onClick={() => onNavigate('products')}
              className="pressable hover-accent inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[10px] bg-[var(--accent)] text-white text-[13.5px] font-medium min-h-[40px]"
            >
              <Plus className="w-4 h-4" />
              新增选品档案
            </button>
            <button
              type="button"
              onClick={() => onNavigate('profit')}
              className="pressable hover-surface inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[10px] border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)] text-[13.5px] font-medium min-h-[40px]"
            >
              <Calculator className="w-4 h-4" />
              快速利润测算
            </button>
          </>
        }
      />

      {/* 核心指标条 */}
      <div className="surface-panel p-4 sm:p-5">
        <div className="grid grid-cols-2 lg:grid-cols-6 gap-3">
          <MetricCell label="产品档案数量" value={`${stats.total}`} hint="本地数据库总数" tone="accent" />
          <MetricCell label="待研究商品" value={`${stats.toResearch}`} hint="待研究 / 收集资料" />
          <MetricCell
            label="推荐进一步调研"
            value={`${stats.recommended}`}
            hint="评分 ≥ 小规模测试"
            tone="profit"
          />
          <MetricCell
            label="平均预估毛利率"
            value={formatPercent(stats.avgGrossMargin)}
            hint="按全部档案均算"
          />
          <MetricCell
            label="高利润商品"
            value={`${stats.highProfit.length}`}
            hint="预估净利率 ≥ 18%"
            tone="profit"
          />
          <MetricCell
            label="高风险商品"
            value={`${stats.highRisk.length}`}
            hint="低净利 / 高退货 / 红线"
            tone={stats.highRisk.length > 0 ? 'risk' : 'default'}
          />
        </div>
      </div>

      {/* Signature Element: 单位经济利润流向瀑布 */}
      {activeItem && (
        <div className="surface-panel p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-[16px] font-semibold text-[var(--text-primary)]">
                  焦点商品单位经济模型
                </h2>
                <Badge tone="accent">{PLATFORM_NAMES[activeItem.product.targetPlatform]}</Badge>
                {activeItem.score.totalScore !== null && (
                  <Badge
                    tone={
                      activeItem.score.tier === 'deep_research'
                        ? 'profit'
                        : activeItem.score.tier === 'small_test'
                          ? 'accent'
                          : 'risk'
                    }
                  >
                    评分 {activeItem.score.totalScore} · {activeItem.score.tierLabel}
                  </Badge>
                )}
              </div>
              <p className="text-[12.5px] text-[var(--text-secondary)] mt-0.5">
                切换下方商品实时透视每笔订单的成本拆解、净利安全垫与多平台落差
              </p>
            </div>
            <select
              value={activeItem.product.id}
              onChange={(e) => onSelectActiveProduct(e.target.value)}
              className="field-input sm:w-72"
            >
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>

          <MarginWaterfallBar profit={activeItem.profit} />

          <div className="pt-3 border-t border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-3 text-[13px]">
            <div className="flex flex-wrap items-center gap-4 text-[var(--text-secondary)] tabular-nums">
              <span>
                毛利率 <strong className="text-[var(--text-primary)]">{formatPercent(activeItem.profit.grossMarginRate)}</strong>
              </span>
              <span>
                盈亏平衡价{' '}
                <strong className="text-[var(--text-primary)]">
                  {activeItem.profit.breakEvenPrice !== null
                    ? formatMoney(activeItem.profit.breakEvenPrice)
                    : '不可达'}
                </strong>
              </span>
              <span>
                月预计净利 ({activeItem.product.estimatedMonthlyUnits}件){' '}
                <strong
                  className={
                    activeItem.profit.totalNetProfit >= 0
                      ? 'text-[var(--profit)]'
                      : 'text-[var(--loss)]'
                  }
                >
                  {formatMoney(activeItem.profit.totalNetProfit)}
                </strong>
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onNavigate('profit')}
                className="pressable text-[var(--accent)] font-medium inline-flex items-center gap-1"
              >
                深度利润核算 <ArrowRight className="w-3.5 h-3.5" />
              </button>
              <span className="text-[var(--border-strong)]">|</span>
              <button
                type="button"
                onClick={() => onNavigate('report')}
                className="pressable text-[var(--accent)] font-medium inline-flex items-center gap-1"
              >
                导出商业报告 <FileSpreadsheet className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 平台利润对比 + 高利润/高风险榜 */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-7 surface-panel p-5">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div className="flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-[var(--accent)]" />
              <h2 className="text-[16px] font-semibold text-[var(--text-primary)]">
                同商品 10 大平台单件净利对比（示例费率）
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('platforms')}
              className="pressable text-[12.5px] text-[var(--accent)] font-medium"
            >
              编辑费率参数
            </button>
          </div>
          {platformRows.length > 0 ? (
            <div className="h-[260px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={platformRows} margin={{ top: 8, right: 12, left: -12, bottom: 24 }}>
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
                    formatter={(value: number) => [formatMoney(value), '预计单件净利']}
                    contentStyle={{
                      backgroundColor: 'var(--bg-surface)',
                      border: '1px solid var(--border-strong)',
                      borderRadius: 10,
                      fontSize: 12,
                    }}
                  />
                  <Bar dataKey="unitProfit" radius={[6, 6, 0, 0]}>
                    {platformRows.map((entry) => (
                      <Cell
                        key={entry.platformId}
                        fill={
                          entry.unitProfit >= 15
                            ? '#0E7C55'
                            : entry.unitProfit >= 0
                              ? '#0F4C81'
                              : '#C81E1E'
                        }
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <p className="text-[13.5px] text-[var(--text-muted)] py-12 text-center">
              请先新增商品档案或从行业案例库一键复制案例，即可生成多平台对比图表。
            </p>
          )}
          <p className="mt-2 text-[11.5px] text-[var(--text-muted)]">
            注：图示基于「多平台对比」中当前可编辑的示例参数计算，非平台实时官方费率。
          </p>
        </div>

        <div className="xl:col-span-5 space-y-5">
          {/* 高利润商品 */}
          <div className="surface-panel p-5">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-[var(--profit)]" />
                <h2 className="text-[15px] font-semibold text-[var(--text-primary)]">高利润商品</h2>
              </div>
              <Badge tone="profit">净利率 ≥ 18%</Badge>
            </div>
            {stats.highProfit.length === 0 ? (
              <p className="text-[13px] text-[var(--text-muted)]">暂无达到高利润门槛的商品档案。</p>
            ) : (
              <ul className="divide-y divide-[var(--border-hairline)]">
                {stats.highProfit.slice(0, 4).map((item) => (
                  <li key={item.product.id} className="py-2.5 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onSelectActiveProduct(item.product.id);
                        onNavigate('profit');
                      }}
                      className="text-left min-w-0 flex-1 pressable"
                    >
                      <div className="text-[13.5px] font-medium text-[var(--text-primary)] truncate">
                        {item.product.name}
                      </div>
                      <div className="text-[12px] text-[var(--text-muted)]">
                        {PLATFORM_NAMES[item.product.targetPlatform]} · 售价 {formatMoney(item.product.plannedPrice)}
                      </div>
                    </button>
                    <div className="text-right tabular-nums shrink-0">
                      <div className="text-[13.5px] font-semibold text-[var(--profit)]">
                        {formatPercent(item.profit.netMarginRate)}
                      </div>
                      <div className="text-[11.5px] text-[var(--text-muted)]">
                        {formatMoney(item.profit.unitNetProfit)}/件
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* 高风险商品 */}
          <div className="surface-panel p-5">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-[var(--risk)]" />
                <h2 className="text-[15px] font-semibold text-[var(--text-primary)]">高风险商品预警</h2>
              </div>
              <Badge tone="risk">需重点复核</Badge>
            </div>
            {stats.highRisk.length === 0 ? (
              <p className="text-[13px] text-[var(--text-muted)]">当前无触发高风险红线的商品。</p>
            ) : (
              <ul className="divide-y divide-[var(--border-hairline)]">
                {stats.highRisk.slice(0, 4).map((item) => (
                  <li key={item.product.id} className="py-2.5 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onSelectActiveProduct(item.product.id);
                        onNavigate('scoring');
                      }}
                      className="text-left min-w-0 flex-1 pressable"
                    >
                      <div className="text-[13.5px] font-medium text-[var(--text-primary)] truncate">
                        {item.product.name}
                      </div>
                      <div className="text-[12px] text-[var(--text-muted)]">
                        退货+退款 {formatPercent(item.product.returnRate + item.product.refundOnlyRate)} ·{' '}
                        {item.product.mainRisks || '净利安全垫不足'}
                      </div>
                    </button>
                    <div className="text-right tabular-nums shrink-0">
                      <div className="text-[13.5px] font-semibold text-[var(--loss)]">
                        {formatPercent(item.profit.netMarginRate)}
                      </div>
                      <div className="text-[11.5px] text-[var(--text-muted)]">
                        {formatMoney(item.profit.unitNetProfit)}/件
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>

      {/* 最近测算记录 */}
      <div className="surface-panel p-5">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-[var(--accent)]" />
            <h2 className="text-[15px] font-semibold text-[var(--text-primary)]">最近测算记录</h2>
          </div>
          <span className="text-[12px] text-[var(--text-muted)]">自动记录于本地</span>
        </div>
        {recentCalcs.length === 0 ? (
          <p className="text-[13px] text-[var(--text-muted)]">
            在利润测算、反向定价、广告或跨境工具中点击「记录本次测算」后将展示在这里。
          </p>
        ) : (
          <div className="divide-y divide-[var(--border-hairline)]">
            {recentCalcs.slice(0, 6).map((rc) => (
              <div key={rc.id} className="py-2.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
                <div className="min-w-0">
                  <span className="text-[13.5px] font-medium text-[var(--text-primary)]">
                    {rc.productName}
                  </span>
                  <span className="ml-2 text-[12.5px] text-[var(--text-secondary)]">
                    {rc.summary}
                  </span>
                </div>
                <span className="text-[12px] text-[var(--text-muted)] tabular-nums shrink-0">
                  {new Date(rc.timestamp).toLocaleString('zh-CN', {
                    month: '2-digit',
                    day: '2-digit',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
