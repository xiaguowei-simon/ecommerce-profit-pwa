import React, { useMemo, useState } from 'react';
import { Download, FileJson, FileSpreadsheet, Image as ImageIcon, Printer } from 'lucide-react';
import type {
  CompetitorProfile,
  ProductResearch,
  ScoringWeights,
  SupplierProfile,
} from '../types/domain';
import { calculateProfit } from '../engine/profit';
import { calculateAds } from '../engine/ads';
import { evaluateProductScore } from '../engine/scoring';
import { analyzeCompetitors, compareSuppliers } from '../engine/marketCompare';
import { productToAdInput, productToProfitInput } from '../utils/productHelpers';
import { renderCommercialReportCanvas } from '../utils/reportCanvas';
import { exportProductsToCsv, triggerDownload } from '../db/storage';
import { PLATFORM_NAMES } from '../data/platforms';
import { formatMoney, formatPercent } from '../engine/math';
import { Badge, EmptyState, MarginWaterfallBar, MetricCell, SectionHeader } from '../components/ui';

interface ReportPageProps {
  products: ProductResearch[];
  suppliers: SupplierProfile[];
  competitors: CompetitorProfile[];
  scoringWeights: ScoringWeights;
  activeProductId: string;
  onSelectActiveProduct: (id: string) => void;
}

export const ReportPage: React.FC<ReportPageProps> = ({
  products,
  suppliers,
  competitors,
  scoringWeights,
  activeProductId,
  onSelectActiveProduct,
}) => {
  const [previewImgUrl, setPreviewImgUrl] = useState<string | null>(null);

  const product = products.find((p) => p.id === activeProductId) ?? products[0] ?? null;

  const reportData = useMemo(() => {
    if (!product) return null;
    const profit = calculateProfit(productToProfitInput(product));
    const ads = calculateAds(productToAdInput(product));
    const score = evaluateProductScore(product.scores, scoringWeights);
    const relSuppliers = suppliers.filter(
      (s) => s.productId === product.id || s.productNameRef === product.name,
    );
    const relCompetitors = competitors.filter(
      (c) => c.productId === product.id || c.productNameRef === product.name,
    );
    return {
      product,
      profit,
      ads,
      score,
      suppliers: relSuppliers,
      competitors: relCompetitors,
      supplierRanked: compareSuppliers(relSuppliers, product.moq || 100),
      compSynth: analyzeCompetitors(relCompetitors),
    };
  }, [product, suppliers, competitors, scoringWeights]);

  if (!reportData) {
    return (
      <div className="space-y-5">
        <SectionHeader title="商业研究报告生成" subtitle="支持打印/PDF、HTML5 Canvas 手机分享长图、CSV 与 JSON 导出" />
        <EmptyState
          title="尚未有可生成报告的商品档案"
          description="请先新增商品档案或从行业案例库复制一个项目。"
        />
      </div>
    );
  }

  const handleGenerateLongImage = (downloadNow: boolean) => {
    const canvas = renderCommercialReportCanvas({
      product: reportData.product,
      profit: reportData.profit,
      ads: reportData.ads,
      score: reportData.score,
      suppliers: reportData.suppliers,
      competitors: reportData.competitors,
    });
    const url = canvas.toDataURL('image/png');
    setPreviewImgUrl(url);
    if (downloadNow) {
      const a = document.createElement('a');
      a.href = url;
      a.download = `选品商业报告-${reportData.product.sku || reportData.product.id}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
    }
  };

  const handleExportJson = () => {
    triggerDownload(
      `report-${reportData.product.sku || reportData.product.id}.json`,
      JSON.stringify(
        {
          generatedAt: new Date().toISOString(),
          product: reportData.product,
          profitSummary: reportData.profit,
          adSummary: reportData.ads,
          scoreSummary: reportData.score,
          suppliers: reportData.suppliers,
          competitors: reportData.competitors,
        },
        null,
        2,
      ),
      'application/json;charset=utf-8',
    );
  };

  const handleExportCsv = () => {
    triggerDownload(
      `product-${reportData.product.sku || reportData.product.id}.csv`,
      exportProductsToCsv([reportData.product]),
      'text/csv;charset=utf-8',
    );
  };

  const { profit, ads, score, supplierRanked, compSynth } = reportData;

  return (
    <div className="space-y-5">
      <div className="no-print">
        <SectionHeader
          title="商业选品研究报告"
          subtitle="一键汇总商品档案、市场定位、供应商比价、竞品价格、成本结构、利润与广告测算，支持打印 PDF 与微信分享长图。"
          action={
            <select
              value={reportData.product.id}
              onChange={(e) => {
                setPreviewImgUrl(null);
                onSelectActiveProduct(e.target.value);
              }}
              className="field-input sm:w-72"
            >
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          }
        />

        {/* 导出工具条 */}
        <div className="mt-4 surface-panel p-4 flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => handleGenerateLongImage(true)}
            className="pressable hover-accent inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[10px] bg-[var(--accent)] text-white text-[13px] font-medium"
          >
            <Download className="w-4 h-4" />
            导出商业长图 (PNG)
          </button>
          <button
            type="button"
            onClick={() => handleGenerateLongImage(false)}
            className="pressable hover-surface inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[10px] border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[13px] font-medium"
          >
            <ImageIcon className="w-4 h-4" />
            预览长图
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="pressable hover-surface inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[10px] border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[13px] font-medium"
          >
            <Printer className="w-4 h-4" />
            打印 / 另存 PDF
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="pressable hover-surface inline-flex items-center gap-1.5 px-3 py-2 rounded-[10px] bg-[var(--bg-subtle)] text-[13px] font-medium"
          >
            <FileSpreadsheet className="w-4 h-4" />
            导出 CSV
          </button>
          <button
            type="button"
            onClick={handleExportJson}
            className="pressable hover-surface inline-flex items-center gap-1.5 px-3 py-2 rounded-[10px] bg-[var(--bg-subtle)] text-[13px] font-medium"
          >
            <FileJson className="w-4 h-4" />
            导出 JSON
          </button>
        </div>
      </div>

      {/* 长图预览区 */}
      {previewImgUrl && (
        <div className="no-print surface-panel p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-[15px] font-semibold text-[var(--text-primary)]">
              HTML5 Canvas 长图预览（手机端可长按图片直接保存或转发微信）
            </h3>
            <button
              type="button"
              onClick={() => setPreviewImgUrl(null)}
              className="text-[12.5px] text-[var(--text-muted)]"
            >
              收起预览
            </button>
          </div>
          <div className="max-h-[560px] overflow-y-auto rounded-[12px] border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-3 flex justify-center">
            <img
              src={previewImgUrl}
              alt="商业选品研究报告长图"
              className="max-w-full sm:max-w-[520px] rounded-[10px] shadow-sm"
            />
          </div>
        </div>
      )}

      {/* 完整打印级商业研究报告正文 */}
      <article className="surface-panel p-6 sm:p-8 space-y-6">
        <header className="pb-5 border-b border-[var(--border-hairline)] flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 flex-wrap mb-2">
              <Badge tone="accent">{reportData.product.category}</Badge>
              <Badge>{PLATFORM_NAMES[reportData.product.targetPlatform]}</Badge>
              <Badge tone={score.tier === 'deep_research' ? 'profit' : 'risk'}>
                选品结论：{score.tierLabel}
              </Badge>
            </div>
            <h2 className="text-[22px] font-bold text-[var(--text-primary)]">
              {reportData.product.name}
            </h2>
            <p className="text-[13px] text-[var(--text-secondary)] mt-1">
              SKU：{reportData.product.sku} · 目标市场：{reportData.product.targetMarket || '未填写'} ·
              资料来源：{reportData.product.source || '手工调研'} · 更新：{reportData.product.updatedAt}
            </p>
          </div>
          {reportData.product.imageDataUrl && (
            <img
              src={reportData.product.imageDataUrl}
              alt={reportData.product.name}
              className="w-20 h-20 rounded-[12px] object-cover border border-[var(--border-hairline)] shrink-0"
            />
          )}
        </header>

        {/* 1. 核心财务与评分 */}
        <section className="space-y-3">
          <h3 className="text-[15.5px] font-semibold text-[var(--text-primary)]">
            1. 利润测算与广告边界摘要
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            <MetricCell label="计划售价" value={formatMoney(profit.unitSalesRevenue)} />
            <MetricCell label="单件总成本" value={formatMoney(profit.unitTotalCost)} />
            <MetricCell
              label="单件预计净利"
              value={formatMoney(profit.unitNetProfit)}
              tone={profit.unitNetProfit >= 0 ? 'profit' : 'loss'}
            />
            <MetricCell label="毛利率 / 净利率" value={`${formatPercent(profit.grossMarginRate)} / ${formatPercent(profit.netMarginRate)}`} tone="accent" />
            <MetricCell label="盈亏平衡售价" value={profit.breakEvenPrice !== null ? formatMoney(profit.breakEvenPrice) : '无解'} />
            <MetricCell
              label="保本 ROAS / 最大CPC"
              value={`${ads.breakEvenRoas !== null ? `${ads.breakEvenRoas}x` : '—'} / ${formatMoney(ads.maxAffordableCpc)}`}
            />
          </div>
          <div className="pt-2">
            <MarginWaterfallBar profit={profit} />
          </div>
        </section>

        {/* 2. 市场与目标客户 */}
        <section className="pt-4 border-t border-[var(--border-hairline)] space-y-2 text-[13.5px]">
          <h3 className="text-[15.5px] font-semibold text-[var(--text-primary)]">
            2. 市场定位与差异化分析
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[var(--text-secondary)]">
            <div>
              <strong className="text-[var(--text-primary)]">目标客户：</strong>
              {reportData.product.targetCustomer || '待补充'}
            </div>
            <div>
              <strong className="text-[var(--text-primary)]">使用场景：</strong>
              {reportData.product.useScenario || '待补充'}
            </div>
            <div className="sm:col-span-2">
              <strong className="text-[var(--text-primary)]">商品描述：</strong>
              {reportData.product.description || '待补充'}
            </div>
            <div className="sm:col-span-2">
              <strong className="text-[var(--text-primary)]">差异化空间：</strong>
              {reportData.product.differentiationSpace || '待补充'}
            </div>
          </div>
        </section>

        {/* 3. 供应商与竞品 */}
        <section className="pt-4 border-t border-[var(--border-hairline)] grid grid-cols-1 md:grid-cols-2 gap-5 text-[13.5px]">
          <div className="space-y-2">
            <h3 className="text-[15.5px] font-semibold text-[var(--text-primary)]">
              3. 供应商比价摘要（{supplierRanked.length} 家）
            </h3>
            {supplierRanked.length === 0 ? (
              <p className="text-[var(--text-muted)]">暂无关联供应商报价。</p>
            ) : (
              <ul className="space-y-1.5 text-[var(--text-secondary)] tabular-nums">
                {supplierRanked.map((s, idx) => (
                  <li key={s.supplier.id}>
                    {idx + 1}. <strong>{s.supplier.name}</strong> · 到货 {formatMoney(s.landedUnitCost)} ·
                    MOQ {s.supplier.moq} · 交期 {s.supplier.leadTimeDays}天 · 质量 {s.supplier.qualityScore}分
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="space-y-2">
            <h3 className="text-[15.5px] font-semibold text-[var(--text-primary)]">
              4. 竞品价格与痛点摘要（{compSynth.count} 个样本）
            </h3>
            {compSynth.count === 0 ? (
              <p className="text-[var(--text-muted)]">暂无关联竞品样本。</p>
            ) : (
              <div className="space-y-1 text-[var(--text-secondary)] tabular-nums">
                <div>
                  价格区间：{formatMoney(compSynth.minPrice)} ~ {formatMoney(compSynth.maxPrice)} ·
                  均价 {formatMoney(compSynth.avgPrice)}
                </div>
                <div>高频卖点：{compSynth.sellingPointsSummary.join('、') || '—'}</div>
                <div>差异化建议：{compSynth.differentiationAdvice.join('；') || '—'}</div>
              </div>
            )}
          </div>
        </section>

        {/* 5. 评分、风险与行动计划 */}
        <section className="pt-4 border-t border-[var(--border-hairline)] space-y-2.5 text-[13.5px]">
          <h3 className="text-[15.5px] font-semibold text-[var(--text-primary)]">
            5. 选品评分依据、风险评估与小规模测试方案
          </h3>
          <div className="text-[var(--text-secondary)] space-y-1">
            <div>
              <strong className="text-[var(--text-primary)]">综合评分：</strong>
              {score.totalScore !== null ? `${score.totalScore} / 100` : '待补充'} ·{' '}
              {score.tierLabel}（完整度 {formatPercent(score.completenessRate, 0)}）
            </div>
            {score.reasons.map((r, i) => (
              <div key={i}>• {r}</div>
            ))}
            <div className="pt-1">
              <strong className="text-[var(--risk)]">主要风险：</strong>
              {reportData.product.mainRisks || '待补充'}
            </div>
            <div>
              <strong className="text-[var(--accent)]">测试方案与下一步行动：</strong>
              {reportData.product.nextAction || '建议先进行 30-50 件小批量试卖，验证真实转化率与退货率。'}
            </div>
          </div>
        </section>

        <footer className="pt-4 border-t border-[var(--border-hairline)] text-[12px] text-[var(--text-muted)]">
          免责声明：本报告全部由本地录入参数实时测算得出，仅作商业分析辅助，不代表官方实时费率或盈利保证。
        </footer>
      </article>
    </div>
  );
};
