import React, { useMemo, useState } from 'react';
import { RotateCcw, SlidersHorizontal } from 'lucide-react';
import type {
  ProductResearch,
  ScoreDimensionKey,
  ScoringWeights,
} from '../types/domain';
import {
  DEFAULT_SCORING_WEIGHTS,
  evaluateProductScore,
  SCORING_DIMENSIONS,
} from '../engine/scoring';
import { formatPercent } from '../engine/math';
import { Badge, EmptyState, NoticeBar, SectionHeader } from '../components/ui';

interface ScoringPageProps {
  products: ProductResearch[];
  activeProductId: string;
  weights: ScoringWeights;
  onSelectActiveProduct: (id: string) => void;
  onUpdateProduct: (product: ProductResearch) => void;
  onUpdateWeights: (weights: ScoringWeights) => void;
}

export const ScoringPage: React.FC<ScoringPageProps> = ({
  products,
  activeProductId,
  weights,
  onSelectActiveProduct,
  onUpdateProduct,
  onUpdateWeights,
}) => {
  const [showWeights, setShowWeights] = useState(false);

  const product = products.find((p) => p.id === activeProductId) ?? products[0] ?? null;

  const evaluation = useMemo(() => {
    if (!product) return null;
    return evaluateProductScore(product.scores, weights);
  }, [product, weights]);

  const totalWeight = useMemo(
    () => Object.values(weights).reduce((s, w) => s + (Number.isFinite(w) ? w : 0), 0),
    [weights],
  );

  if (!product || !evaluation) {
    return (
      <div className="space-y-5">
        <SectionHeader title="智能选品评分系统" subtitle="15 维可自定义权重评分模型" />
        <EmptyState
          title="尚未创建商品档案"
          description="请先在「商品研究档案」中新增商品，或从行业案例库复制案例后进行 15 维打分评估。"
        />
      </div>
    );
  }

  const updateScore = (key: ScoreDimensionKey, value: number | null) => {
    onUpdateProduct({
      ...product,
      scores: { ...product.scores, [key]: value },
      updatedAt: new Date().toISOString().slice(0, 10),
    });
  };

  const tierTone =
    evaluation.tier === 'deep_research'
      ? 'profit'
      : evaluation.tier === 'small_test'
        ? 'accent'
        : evaluation.tier === 'cautious'
          ? 'risk'
          : evaluation.tier === 'deprioritize'
            ? 'loss'
            : 'neutral';

  return (
    <div className="space-y-5">
      <SectionHeader
        title="智能选品评分系统"
        subtitle="15 项商业维度 0–100 分独立评估 · 支持自定义权重 · 缺失项自动标为「待补充」绝不误算为 0 或满分。"
        action={
          <div className="flex items-center gap-2 flex-wrap">
            <select
              value={product.id}
              onChange={(e) => onSelectActiveProduct(e.target.value)}
              className="field-input sm:w-64"
            >
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => setShowWeights((v) => !v)}
              className="pressable hover-surface inline-flex items-center gap-1.5 px-3 py-2 rounded-[10px] border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[13px] font-medium"
            >
              <SlidersHorizontal className="w-4 h-4" />
              {showWeights ? '收起权重设置' : '调整权重'}
            </button>
          </div>
        }
      />

      {/* 综合结果面板 */}
      <div className="surface-panel p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-20 h-20 rounded-[16px] bg-[var(--bg-subtle)] flex flex-col items-center justify-center shrink-0">
              <div className="text-[28px] font-bold tabular-nums leading-none text-[var(--accent)]">
                {evaluation.totalScore !== null ? evaluation.totalScore : '—'}
              </div>
              <div className="text-[11px] text-[var(--text-muted)] mt-1">综合分 / 100</div>
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-[18px] font-semibold text-[var(--text-primary)]">
                  {evaluation.tierLabel}
                </h2>
                <Badge tone={tierTone}>
                  已完成 {evaluation.filledCount} / {evaluation.totalDimensions} 项（
                  {formatPercent(evaluation.completenessRate, 0)}）
                </Badge>
              </div>
              <p className="text-[12.5px] text-[var(--text-secondary)] mt-1">
                当前商品：{product.name} · 评分仅用于结构化筛选与风险暴露，不构成盈利保证。
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {evaluation.strengths.slice(0, 3).map((s) => (
              <Badge key={s} tone="profit">
                优势：{s}
              </Badge>
            ))}
            {evaluation.weaknesses.slice(0, 3).map((w) => (
              <Badge key={w} tone="risk">
                短板：{w}
              </Badge>
            ))}
          </div>
        </div>

        <div className="pt-3 border-t border-[var(--border-hairline)] space-y-1.5">
          <div className="text-[13px] font-semibold text-[var(--text-primary)]">评估依据与具体原因</div>
          {evaluation.reasons.map((reason, idx) => (
            <p key={idx} className="text-[13px] text-[var(--text-secondary)] leading-relaxed">
              • {reason}
            </p>
          ))}
        </div>

        {evaluation.missingDimensions.length > 0 && (
          <NoticeBar tone="warning">
            有 {evaluation.missingDimensions.length} 项维度处于「待补充」状态：
            {evaluation.missingDimensions.map((m) => m.label).join('、')}。系统已自动在有效权重中剔除未填项，请尽快调研补齐。
          </NoticeBar>
        )}
      </div>

      {/* 权重编辑器 */}
      {showWeights && (
        <div className="surface-panel p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-[15px] font-semibold text-[var(--text-primary)]">
                自定义 15 维权重（当前权重总和：{totalWeight}，系统自动归一化）
              </h3>
              <p className="text-[12px] text-[var(--text-muted)]">
                例如新手资金有限可调高「启动资金友好度」；做跨境可调高「物流履约」与「合规安全」。
              </p>
            </div>
            <button
              type="button"
              onClick={() => onUpdateWeights({ ...DEFAULT_SCORING_WEIGHTS })}
              className="pressable inline-flex items-center gap-1 px-3 py-1.5 rounded-[8px] bg-[var(--bg-subtle)] text-[12.5px] font-medium text-[var(--text-primary)]"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              恢复默认权重
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {SCORING_DIMENSIONS.map((dim) => (
              <div
                key={dim.key}
                className="flex items-center justify-between gap-2 px-3 py-2 rounded-[10px] bg-[var(--bg-subtle)]/70"
              >
                <span className="text-[13px] text-[var(--text-primary)]">{dim.label}</span>
                <input
                  type="number"
                  min={0}
                  max={50}
                  value={weights[dim.key]}
                  onChange={(e) =>
                    onUpdateWeights({
                      ...weights,
                      [dim.key]: Math.max(0, Number(e.target.value) || 0),
                    })
                  }
                  className="w-20 field-input py-1 text-right tabular-nums"
                />
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 15 维度评分清单 */}
      <div className="surface-panel divide-y divide-[var(--border-hairline)]">
        {evaluation.breakdown.map((row) => {
          const isMissing = row.status === 'missing';
          return (
            <div
              key={row.meta.key}
              className="p-4 flex flex-col lg:flex-row lg:items-center gap-3 lg:gap-6"
            >
              <div className="lg:w-[340px] shrink-0">
                <div className="flex items-center gap-2">
                  <span className="text-[14px] font-semibold text-[var(--text-primary)]">
                    {row.meta.label}
                  </span>
                  <span className="text-[11.5px] text-[var(--text-muted)] tabular-nums">
                    权重 {row.weight}
                    {!isMissing && `（占有效 ${formatPercent(row.effectiveWeight, 1)}）`}
                  </span>
                  {isMissing && <Badge tone="risk">待补充</Badge>}
                </div>
                <p className="text-[12px] text-[var(--text-secondary)] mt-0.5">
                  {row.meta.description} · 高分含义：{row.meta.highScoreMeaning}
                </p>
              </div>

              <div className="flex-1 flex items-center gap-3">
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={row.score ?? 50}
                  onChange={(e) => updateScore(row.meta.key, Number(e.target.value))}
                  className="flex-1 accent-[var(--accent)]"
                />
                <input
                  type="number"
                  min={0}
                  max={100}
                  placeholder="待补充"
                  value={row.score ?? ''}
                  onChange={(e) => {
                    if (e.target.value === '') {
                      updateScore(row.meta.key, null);
                    } else {
                      updateScore(
                        row.meta.key,
                        Math.min(100, Math.max(0, Number(e.target.value) || 0)),
                      );
                    }
                  }}
                  className="w-20 field-input py-1.5 text-center tabular-nums"
                />
                <button
                  type="button"
                  onClick={() => updateScore(row.meta.key, isMissing ? 70 : null)}
                  className="pressable px-2.5 py-1.5 rounded-[8px] bg-[var(--bg-subtle)] text-[12px] text-[var(--text-secondary)] shrink-0"
                >
                  {isMissing ? '设为70' : '待补充'}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
