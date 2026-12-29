import React, { useState } from 'react';
import { ArrowRight, Flag, GripVertical } from 'lucide-react';
import type {
  KanbanStage,
  NavSectionId,
  PriorityLevel,
  ProductResearch,
  ScoringWeights,
} from '../types/domain';
import { KANBAN_STAGES } from '../data/platforms';
import { evaluateProductScore } from '../engine/scoring';
import { estimateProductQuickMetrics } from '../utils/productHelpers';
import { formatMoney, formatPercent } from '../engine/math';
import { Badge, SectionHeader } from '../components/ui';

interface KanbanPageProps {
  products: ProductResearch[];
  scoringWeights: ScoringWeights;
  onUpdateProduct: (product: ProductResearch) => void;
  onSelectActiveAndGo: (id: string, target: NavSectionId) => void;
}

const PRIORITY_LABEL: Record<PriorityLevel, string> = {
  high: '高优',
  medium: '中优',
  low: '低优',
};

export const KanbanPage: React.FC<KanbanPageProps> = ({
  products,
  scoringWeights,
  onUpdateProduct,
  onSelectActiveAndGo,
}) => {
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [priorityFilter, setPriorityFilter] = useState<'all' | PriorityLevel>('all');

  const moveStage = (product: ProductResearch, nextStage: KanbanStage) => {
    if (product.status === nextStage) return;
    onUpdateProduct({
      ...product,
      status: nextStage,
      updatedAt: new Date().toISOString().slice(0, 10),
    });
  };

  const visibleProducts = products.filter(
    (p) => priorityFilter === 'all' || p.priority === priorityFilter,
  );

  return (
    <div className="space-y-5">
      <SectionHeader
        title="选品机会池看板"
        subtitle="按 9 个研究阶段追踪选品推进漏斗，桌面端支持拖拽换列，手机端可直接选择下一阶段。"
        action={
          <div className="flex items-center gap-1.5 bg-[var(--bg-subtle)] p-1 rounded-[10px]">
            {(['all', 'high', 'medium', 'low'] as const).map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => setPriorityFilter(lvl)}
                className={`pressable px-2.5 py-1 rounded-[8px] text-[12.5px] font-medium ${
                  priorityFilter === lvl
                    ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs'
                    : 'text-[var(--text-secondary)]'
                }`}
              >
                {lvl === 'all' ? '全部优先级' : PRIORITY_LABEL[lvl]}
              </button>
            ))}
          </div>
        }
      />

      <div className="flex gap-3.5 overflow-x-auto pb-4 -mx-1 px-1">
        {KANBAN_STAGES.map((stage) => {
          const items = visibleProducts.filter((p) => p.status === stage.id);
          return (
            <div
              key={stage.id}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                if (!draggingId) return;
                const prod = products.find((p) => p.id === draggingId);
                if (prod) moveStage(prod, stage.id);
                setDraggingId(null);
              }}
              className="w-[276px] shrink-0 rounded-[14px] bg-[var(--bg-subtle)]/75 border border-[var(--border-hairline)] p-3 flex flex-col gap-2.5 min-h-[380px]"
            >
              <div className="flex items-center justify-between px-1">
                <span className="text-[13.5px] font-semibold text-[var(--text-primary)]">
                  {stage.label}
                </span>
                <Badge
                  tone={
                    stage.tone === 'green'
                      ? 'profit'
                      : stage.tone === 'amber'
                        ? 'risk'
                        : stage.tone === 'red'
                          ? 'loss'
                          : stage.tone === 'blue'
                            ? 'accent'
                            : 'neutral'
                  }
                >
                  {items.length}
                </Badge>
              </div>

              {items.length === 0 ? (
                <div className="flex-1 flex items-center justify-center text-[12px] text-[var(--text-muted)] border border-dashed border-[var(--border-hairline)] rounded-[10px] p-4 text-center">
                  拖拽或移动商品到此阶段
                </div>
              ) : (
                <div className="space-y-2.5">
                  {items.map((product) => {
                    const quick = estimateProductQuickMetrics(product);
                    const score = evaluateProductScore(product.scores, scoringWeights);
                    return (
                      <div
                        key={product.id}
                        draggable
                        onDragStart={() => setDraggingId(product.id)}
                        onDragEnd={() => setDraggingId(null)}
                        className="bg-[var(--bg-surface)] rounded-[12px] border border-[var(--border-hairline)] p-3 space-y-2.5 cursor-grab active:cursor-grabbing"
                      >
                        <div className="flex items-start justify-between gap-1.5">
                          <div className="flex items-start gap-1.5 min-w-0">
                            <GripVertical className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0 mt-0.5" />
                            <h3 className="text-[13.5px] font-semibold text-[var(--text-primary)] leading-snug line-clamp-2">
                              {product.name}
                            </h3>
                          </div>
                          <button
                            type="button"
                            title="切换优先级"
                            onClick={() => {
                              const order: PriorityLevel[] = ['high', 'medium', 'low'];
                              const next =
                                order[(order.indexOf(product.priority) + 1) % order.length];
                              onUpdateProduct({ ...product, priority: next });
                            }}
                            className="pressable shrink-0"
                          >
                            <Badge
                              tone={
                                product.priority === 'high'
                                  ? 'loss'
                                  : product.priority === 'medium'
                                    ? 'risk'
                                    : 'neutral'
                              }
                            >
                              <Flag className="w-2.5 h-2.5" />
                              {PRIORITY_LABEL[product.priority]}
                            </Badge>
                          </button>
                        </div>

                        <div className="grid grid-cols-2 gap-1.5 text-[12px] tabular-nums bg-[var(--bg-subtle)]/65 rounded-[8px] p-2">
                          <div>
                            <span className="text-[var(--text-muted)]">评分：</span>
                            <strong className="text-[var(--text-primary)]">
                              {score.totalScore !== null ? `${score.totalScore}分` : '待补充'}
                            </strong>
                          </div>
                          <div>
                            <span className="text-[var(--text-muted)]">净利率：</span>
                            <strong
                              className={
                                quick.profit.netMarginRate >= 15
                                  ? 'text-[var(--profit)]'
                                  : quick.profit.netMarginRate >= 0
                                    ? 'text-[var(--risk)]'
                                    : 'text-[var(--loss)]'
                              }
                            >
                              {formatPercent(quick.profit.netMarginRate)}
                            </strong>
                          </div>
                          <div>
                            <span className="text-[var(--text-muted)]">启动金：</span>
                            <strong className="text-[var(--text-primary)]">
                              {formatMoney(quick.startupCapital)}
                            </strong>
                          </div>
                          <div>
                            <span className="text-[var(--text-muted)]">风险：</span>
                            <strong
                              className={
                                quick.riskLevel === 'high'
                                  ? 'text-[var(--loss)]'
                                  : quick.riskLevel === 'medium'
                                    ? 'text-[var(--risk)]'
                                    : 'text-[var(--profit)]'
                              }
                            >
                              {quick.riskLevel === 'high'
                                ? '高'
                                : quick.riskLevel === 'medium'
                                  ? '中'
                                  : '低'}
                            </strong>
                          </div>
                        </div>

                        <p className="text-[12px] text-[var(--text-secondary)] line-clamp-2">
                          下一步：{product.nextAction || '待明确行动计划'}
                        </p>

                        <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-[var(--border-hairline)]">
                          <select
                            aria-label="移动阶段"
                            value={product.status}
                            onChange={(e) => moveStage(product, e.target.value as KanbanStage)}
                            className="text-[12px] bg-[var(--bg-subtle)] text-[var(--text-primary)] rounded-[6px] px-2 py-1 border-none"
                          >
                            {KANBAN_STAGES.map((st) => (
                              <option key={st.id} value={st.id}>
                                移至：{st.label}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            onClick={() => onSelectActiveAndGo(product.id, 'report')}
                            className="pressable text-[12px] text-[var(--accent)] font-medium inline-flex items-center gap-0.5 shrink-0"
                          >
                            详情 <ArrowRight className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
