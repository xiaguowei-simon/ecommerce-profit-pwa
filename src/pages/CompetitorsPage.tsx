import React, { useMemo, useState } from 'react';
import { Edit3, ImagePlus, Plus, Trash2, X } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { CompetitorProfile, PlatformId, ProductResearch } from '../types/domain';
import { PLATFORM_NAMES } from '../data/platforms';
import { analyzeCompetitors } from '../engine/marketCompare';
import { compressImageFile } from '../db/storage';
import { formatMoney } from '../engine/math';
import {
  Badge,
  EmptyState,
  MetricCell,
  NoticeBar,
  NumberField,
  SectionHeader,
  SelectField,
  TextField,
} from '../components/ui';

interface CompetitorsPageProps {
  competitors: CompetitorProfile[];
  products: ProductResearch[];
  onSaveCompetitor: (c: CompetitorProfile) => void;
  onDeleteCompetitor: (id: string) => void;
}

function createBlankCompetitor(product?: ProductResearch): CompetitorProfile {
  return {
    id: `comp-${Date.now()}`,
    productId: product?.id,
    productNameRef: product?.name ?? '',
    name: '',
    platform: product?.targetPlatform ?? 'taobao',
    url: '',
    regularPrice: 99,
    promoPrice: 89,
    observedSalesNote: '',
    reviewCount: 0,
    rating: 4.8,
    sellingPoints: '',
    specs: '',
    shippingFee: 0,
    strengths: '',
    weaknesses: '',
    differentiationOpportunity: '',
    observedDate: new Date().toISOString().slice(0, 10),
  };
}

export const CompetitorsPage: React.FC<CompetitorsPageProps> = ({
  competitors,
  products,
  onSaveCompetitor,
  onDeleteCompetitor,
}) => {
  const [filterProductId, setFilterProductId] = useState('all');
  const [editing, setEditing] = useState<CompetitorProfile | null>(null);

  const filtered = useMemo(
    () =>
      filterProductId === 'all'
        ? competitors
        : competitors.filter((c) => c.productId === filterProductId),
    [competitors, filterProductId],
  );

  const synthesis = useMemo(() => analyzeCompetitors(filtered), [filtered]);

  const handleImg = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !editing) return;
    const dataUrl = await compressImageFile(file, 480, 0.72);
    setEditing({ ...editing, imageDataUrl: dataUrl });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing || !editing.name.trim()) {
      alert('请填写竞品名称。');
      return;
    }
    const matched = products.find((p) => p.id === editing.productId);
    onSaveCompetitor({
      ...editing,
      name: editing.name.trim(),
      productNameRef: matched ? matched.name : editing.productNameRef,
    });
    setEditing(null);
  };

  return (
    <div className="space-y-5">
      <SectionHeader
        title="竞品分析系统"
        subtitle="手工采集真实竞品样本，自动生成价格区间分布、核心卖点汇总与差异化切入建议，绝不伪造销量或热度指数。"
        action={
          <button
            type="button"
            onClick={() => setEditing(createBlankCompetitor(products[0]))}
            className="pressable hover-accent inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[10px] bg-[var(--accent)] text-white text-[13.5px] font-medium"
          >
            <Plus className="w-4 h-4" />
            新增竞品样本
          </button>
        }
      />

      <div className="surface-panel p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <select
          value={filterProductId}
          onChange={(e) => setFilterProductId(e.target.value)}
          className="field-input sm:w-80"
        >
          <option value="all">全部竞品样本 ({competitors.length})</option>
          {products.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
        <span className="text-[12px] text-[var(--text-muted)]">
          数据全部来自您人工采集的真实观察记录
        </span>
      </div>

      {/* 横向汇总面板 */}
      {synthesis.count > 0 && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          <div className="xl:col-span-7 surface-panel p-5 space-y-4">
            <h2 className="text-[15px] font-semibold text-[var(--text-primary)]">
              竞品价格带统计与分布（{synthesis.count} 个样本）
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <MetricCell label="最低到手价" value={formatMoney(synthesis.minPrice)} />
              <MetricCell label="平均到手价" value={formatMoney(synthesis.avgPrice)} tone="accent" />
              <MetricCell label="中位价格" value={formatMoney(synthesis.medianPrice)} />
              <MetricCell label="最高到手价" value={formatMoney(synthesis.maxPrice)} />
            </div>
            <div className="h-[190px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={synthesis.priceBuckets} margin={{ top: 8, right: 8, left: -16, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border-hairline)" />
                  <XAxis dataKey="range" tick={{ fontSize: 11, fill: 'var(--text-secondary)' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: 'var(--text-secondary)' }} />
                  <Tooltip
                    formatter={(v: number) => [`${v} 个竞品`, '样本数']}
                    contentStyle={{
                      backgroundColor: 'var(--bg-surface)',
                      border: '1px solid var(--border-strong)',
                      borderRadius: 10,
                      fontSize: 12,
                    }}
                  />
                  <Bar dataKey="count" fill="#0F4C81" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="xl:col-span-5 surface-panel p-5 space-y-3.5">
            <h2 className="text-[15px] font-semibold text-[var(--text-primary)]">
              卖点汇总与差异化切入建议
            </h2>
            <div>
              <div className="text-[12px] text-[var(--text-muted)] mb-1.5">高频核心卖点</div>
              <div className="flex flex-wrap gap-1.5">
                {synthesis.sellingPointsSummary.length === 0 ? (
                  <span className="text-[12.5px] text-[var(--text-muted)]">待录入</span>
                ) : (
                  synthesis.sellingPointsSummary.map((s) => (
                    <Badge key={s} tone="accent">
                      {s}
                    </Badge>
                  ))
                )}
              </div>
            </div>
            <div>
              <div className="text-[12px] text-[var(--text-muted)] mb-1.5">竞品高频短板 / 差评痛点</div>
              <div className="flex flex-wrap gap-1.5">
                {synthesis.commonWeaknesses.length === 0 ? (
                  <span className="text-[12.5px] text-[var(--text-muted)]">待录入</span>
                ) : (
                  synthesis.commonWeaknesses.map((w) => (
                    <Badge key={w} tone="risk">
                      {w}
                    </Badge>
                  ))
                )}
              </div>
            </div>
            <NoticeBar tone="profit">
              <div className="font-medium mb-1">差异化机会建议：</div>
              <ul className="space-y-1 text-[12.5px]">
                {synthesis.differentiationAdvice.map((adv, idx) => (
                  <li key={idx}>• {adv}</li>
                ))}
              </ul>
            </NoticeBar>
          </div>
        </div>
      )}

      {/* 竞品卡片清单 */}
      {filtered.length === 0 ? (
        <EmptyState
          title="暂无竞品样本档案"
          description="点击右上角「新增竞品样本」，手动记录 3～5 个真实观察到的竞品价格、卖点与差评痛点。"
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((c) => (
            <div key={c.id} className="surface-panel p-4 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3 min-w-0">
                  {c.imageDataUrl && (
                    <img
                      src={c.imageDataUrl}
                      alt={c.name}
                      className="w-14 h-14 rounded-[10px] object-cover shrink-0 border border-[var(--border-hairline)]"
                    />
                  )}
                  <div className="min-w-0">
                    <h3 className="text-[14.5px] font-semibold text-[var(--text-primary)] leading-snug">
                      {c.name}
                    </h3>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5">
                      <Badge tone="accent">{PLATFORM_NAMES[c.platform]}</Badge>
                      <span className="text-[12px] text-[var(--text-muted)] tabular-nums">
                        观察日期：{c.observedDate}
                      </span>
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => setEditing(c)}
                    className="pressable p-1.5 text-[var(--text-secondary)]"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (window.confirm(`删除竞品「${c.name}」？`)) onDeleteCompetitor(c.id);
                    }}
                    className="pressable p-1.5 text-[var(--loss)]"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-4 gap-2 py-2 border-y border-[var(--border-hairline)] text-center tabular-nums text-[12.5px]">
                <div>
                  <div className="text-[11px] text-[var(--text-muted)]">日常价</div>
                  <div className="font-semibold">{formatMoney(c.regularPrice)}</div>
                </div>
                <div>
                  <div className="text-[11px] text-[var(--text-muted)]">促销到手</div>
                  <div className="font-semibold text-[var(--accent)]">{formatMoney(c.promoPrice)}</div>
                </div>
                <div>
                  <div className="text-[11px] text-[var(--text-muted)]">评价数</div>
                  <div className="font-semibold">{c.reviewCount}</div>
                </div>
                <div>
                  <div className="text-[11px] text-[var(--text-muted)]">评分</div>
                  <div className="font-semibold">{c.rating}</div>
                </div>
              </div>

              <div className="space-y-1 text-[12.5px] text-[var(--text-secondary)]">
                {c.observedSalesNote && <div>销量记录：{c.observedSalesNote}</div>}
                <div>主要卖点：{c.sellingPoints || '—'}</div>
                <div>竞品劣势：{c.weaknesses || '—'}</div>
                <div className="text-[var(--profit)] font-medium">
                  差异化机会：{c.differentiationOpportunity || '—'}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {editing && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <form
            onSubmit={handleSubmit}
            className="w-full sm:max-w-2xl max-h-[90dvh] bg-[var(--bg-surface)] rounded-t-[20px] sm:rounded-[18px] border border-[var(--border-hairline)] flex flex-col overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-[var(--border-hairline)] flex items-center justify-between">
              <h3 className="text-[16px] font-semibold text-[var(--text-primary)]">竞品观察档案</h3>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="pressable p-1.5 text-[var(--text-secondary)]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 sheet-scroll grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <TextField label="竞品名称 *" value={editing.name} onChange={(v) => setEditing({ ...editing, name: v })} />
              <label className="block">
                <span className="block text-[12.5px] font-medium text-[var(--text-secondary)] mb-1">
                  关联商品档案
                </span>
                <select
                  value={editing.productId ?? ''}
                  onChange={(e) => setEditing({ ...editing, productId: e.target.value || undefined })}
                  className="field-input"
                >
                  <option value="">不绑定特定商品</option>
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </label>
              <SelectField
                label="所在平台"
                value={editing.platform}
                onChange={(v) => setEditing({ ...editing, platform: v as PlatformId })}
                options={(Object.keys(PLATFORM_NAMES) as PlatformId[]).map((pid) => ({
                  value: pid,
                  label: PLATFORM_NAMES[pid],
                }))}
              />
              <TextField label="商品链接" type="url" value={editing.url} onChange={(v) => setEditing({ ...editing, url: v })} />
              <NumberField label="日常售价" unit="元" step={0.5} min={0} value={editing.regularPrice} onChange={(v) => setEditing({ ...editing, regularPrice: v })} />
              <NumberField label="促销到手价" unit="元" step={0.5} min={0} value={editing.promoPrice} onChange={(v) => setEditing({ ...editing, promoPrice: v })} />
              <NumberField label="买家评价数" min={0} value={editing.reviewCount} onChange={(v) => setEditing({ ...editing, reviewCount: v })} />
              <NumberField label="用户评分" step={0.1} min={0} max={5} value={editing.rating} onChange={(v) => setEditing({ ...editing, rating: v })} />
              <NumberField label="运费" unit="元" step={0.5} min={0} value={editing.shippingFee} onChange={(v) => setEditing({ ...editing, shippingFee: v })} />
              <TextField label="观察日期" type="date" value={editing.observedDate} onChange={(v) => setEditing({ ...editing, observedDate: v })} />
              <TextField label="用户记录的销量备注" value={editing.observedSalesNote} onChange={(v) => setEditing({ ...editing, observedSalesNote: v })} placeholder="如：人工记录月销500+" />
              <TextField label="商品规格" value={editing.specs} onChange={(v) => setEditing({ ...editing, specs: v })} />
              <div className="sm:col-span-2">
                <label className="pressable inline-flex items-center gap-1.5 px-3 py-2 rounded-[10px] bg-[var(--bg-subtle)] text-[13px] cursor-pointer">
                  <ImagePlus className="w-4 h-4" />
                  上传竞品实拍/截图（自动压缩）
                  <input type="file" accept="image/*" className="hidden" onChange={handleImg} />
                </label>
              </div>
              <div className="sm:col-span-2">
                <TextField label="主要卖点（逗号分隔）" value={editing.sellingPoints} onChange={(v) => setEditing({ ...editing, sellingPoints: v })} />
              </div>
              <TextField label="竞品优势" value={editing.strengths} onChange={(v) => setEditing({ ...editing, strengths: v })} />
              <TextField label="竞品劣势 / 差评痛点" value={editing.weaknesses} onChange={(v) => setEditing({ ...editing, weaknesses: v })} />
              <div className="sm:col-span-2">
                <TextField label="差异化改进机会" value={editing.differentiationOpportunity} onChange={(v) => setEditing({ ...editing, differentiationOpportunity: v })} />
              </div>
            </div>
            <div className="px-5 py-3.5 border-t border-[var(--border-hairline)] flex justify-end gap-2 safe-bottom">
              <button type="button" onClick={() => setEditing(null)} className="pressable px-4 py-2 rounded-[10px] bg-[var(--bg-subtle)] text-[13px]">
                取消
              </button>
              <button type="submit" className="pressable hover-accent px-4 py-2 rounded-[10px] bg-[var(--accent)] text-white text-[13px] font-medium">
                保存竞品
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
