import React, { useMemo, useState } from 'react';
import {
  Calculator,
  ChevronLeft,
  ChevronRight,
  Copy,
  Edit3,
  ImagePlus,
  Plus,
  Search,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import type {
  KanbanStage,
  NavSectionId,
  PlatformId,
  ProductResearch,
  TierPrice,
} from '../types/domain';
import { KANBAN_STAGES, PLATFORM_NAMES } from '../data/platforms';
import { INDUSTRY_CASE_CATEGORIES } from '../data/cases';
import { compressImageFile } from '../db/storage';
import { estimateProductQuickMetrics } from '../utils/productHelpers';
import { formatMoney, formatPercent } from '../engine/math';
import { Badge, EmptyState, NumberField, SectionHeader, SelectField, TextField } from '../components/ui';

interface ProductsPageProps {
  products: ProductResearch[];
  onSaveProduct: (product: ProductResearch) => void;
  onDeleteProduct: (id: string) => void;
  onSelectActiveAndGo: (id: string, target: NavSectionId) => void;
}

function createBlankProduct(): ProductResearch {
  const today = new Date().toISOString().slice(0, 10);
  return {
    id: `prod-${Date.now()}`,
    name: '',
    category: '手机配件',
    sku: `SKU-${Math.floor(1000 + Math.random() * 9000)}`,
    brand: '',
    supplierName: '',
    procurementUrl: '',
    competitorUrl: '',
    targetPlatform: 'taobao',
    targetMarket: '中国大陆',
    description: '',
    procurementPrice: 25,
    moq: 100,
    tierPrices: [{ minQty: 100, unitPrice: 25 }],
    packagingCost: 3,
    domesticShipping: 5,
    internationalShipping: 0,
    tariffCost: 0,
    otherProcurementCost: 0,
    leadTimeDays: 10,
    plannedPrice: 89,
    competitorPrice: 95,
    platformCommissionRate: 5,
    paymentFeeRate: 0.6,
    adCostPerUnit: 12,
    storageCostPerUnit: 1,
    fulfillmentCostPerUnit: 0,
    afterSalesCostPerUnit: 1.5,
    returnRate: 5,
    refundOnlyRate: 1,
    estimatedMonthlyUnits: 200,
    targetCustomer: '',
    useScenario: '',
    marketDemand: 'medium',
    competitionLevel: 'medium',
    seasonality: 'all_year',
    repurchaseLevel: 'low',
    differentiationSpace: '',
    mainRisks: '',
    createdAt: today,
    updatedAt: today,
    status: 'to_research',
    priority: 'medium',
    nextAction: '补充供应商报价并做利润核算',
    tags: [],
    notes: '',
    source: '手工录入',
    collectedAt: today,
    favorite: false,
    scores: {},
  };
}

const FORM_STEPS = [
  { id: 0, title: '基础信息' },
  { id: 1, title: '采购信息' },
  { id: 2, title: '销售信息' },
  { id: 3, title: '市场信息' },
  { id: 4, title: '研究管理' },
];

export const ProductsPage: React.FC<ProductsPageProps> = ({
  products,
  onSaveProduct,
  onDeleteProduct,
  onSelectActiveAndGo,
}) => {
  const [search, setSearch] = useState('');
  const [filterPlatform, setFilterPlatform] = useState<string>('all');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [onlyFav, setOnlyFav] = useState(false);
  const [sortBy, setSortBy] = useState<'updated' | 'margin' | 'price'>('updated');

  const [editing, setEditing] = useState<ProductResearch | null>(null);
  const [formStep, setFormStep] = useState(0);
  const [tagsInput, setTagsInput] = useState('');
  const [uploadingImg, setUploadingImg] = useState(false);

  const openEditor = (prod: ProductResearch) => {
    setEditing({ ...prod, tierPrices: prod.tierPrices ? [...prod.tierPrices] : [] });
    setTagsInput(prod.tags.join(', '));
    setFormStep(0);
  };

  const filtered = useMemo(() => {
    const kw = search.trim().toLowerCase();
    const list = products
      .map((p) => ({ product: p, metrics: estimateProductQuickMetrics(p) }))
      .filter(({ product }) => {
        if (onlyFav && !product.favorite) return false;
        if (filterPlatform !== 'all' && product.targetPlatform !== filterPlatform) return false;
        if (filterStatus !== 'all' && product.status !== filterStatus) return false;
        if (!kw) return true;
        return (
          product.name.toLowerCase().includes(kw) ||
          product.category.toLowerCase().includes(kw) ||
          product.sku.toLowerCase().includes(kw) ||
          product.supplierName.toLowerCase().includes(kw) ||
          product.tags.some((t) => t.toLowerCase().includes(kw))
        );
      });

    list.sort((a, b) => {
      if (sortBy === 'margin') return b.metrics.profit.netMarginRate - a.metrics.profit.netMarginRate;
      if (sortBy === 'price') return b.product.plannedPrice - a.product.plannedPrice;
      return b.product.updatedAt.localeCompare(a.product.updatedAt);
    });
    return list;
  }, [products, search, filterPlatform, filterStatus, onlyFav, sortBy]);

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !editing) return;
    setUploadingImg(true);
    try {
      const dataUrl = await compressImageFile(file, 600, 0.72);
      setEditing({ ...editing, imageDataUrl: dataUrl });
    } catch {
      alert('图片压缩失败，请尝试常见 JPG/PNG 格式图片。');
    } finally {
      setUploadingImg(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    if (!editing.name.trim()) {
      setFormStep(0);
      alert('请填写商品名称。');
      return;
    }
    const cleanTags = tagsInput
      .split(/[,，\s]+/)
      .map((t) => t.trim())
      .filter(Boolean);
    onSaveProduct({
      ...editing,
      name: editing.name.trim(),
      tags: cleanTags,
      updatedAt: new Date().toISOString().slice(0, 10),
    });
    setEditing(null);
  };

  const updateTier = (idx: number, patch: Partial<TierPrice>) => {
    if (!editing) return;
    const next = editing.tierPrices.map((t, i) => (i === idx ? { ...t, ...patch } : t));
    setEditing({ ...editing, tierPrices: next });
  };

  return (
    <div className="space-y-5">
      <SectionHeader
        title="商品研究档案库"
        subtitle="建立完整本地选品数据库（基础 / 采购阶梯价 / 销售 / 市场 / 管理），图片自动压缩存于本地。"
        action={
          <button
            type="button"
            onClick={() => openEditor(createBlankProduct())}
            className="pressable hover-accent inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[10px] bg-[var(--accent)] text-white text-[13.5px] font-medium min-h-[40px]"
          >
            <Plus className="w-4 h-4" />
            新建商品档案
          </button>
        }
      />

      {/* 搜索与筛选栏 */}
      <div className="surface-panel p-4 flex flex-col lg:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="搜索商品名称、编号、品类、供应商或标签…"
            className="field-input pl-9"
          />
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 lg:w-auto">
          <select
            value={filterPlatform}
            onChange={(e) => setFilterPlatform(e.target.value)}
            className="field-input"
          >
            <option value="all">全部平台</option>
            {(Object.keys(PLATFORM_NAMES) as PlatformId[]).map((pid) => (
              <option key={pid} value={pid}>
                {PLATFORM_NAMES[pid]}
              </option>
            ))}
          </select>
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="field-input"
          >
            <option value="all">全部状态</option>
            {KANBAN_STAGES.map((st) => (
              <option key={st.id} value={st.id}>
                {st.label}
              </option>
            ))}
          </select>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'updated' | 'margin' | 'price')}
            className="field-input"
          >
            <option value="updated">按更新时间</option>
            <option value="margin">按预估净利率</option>
            <option value="price">按计划售价</option>
          </select>
          <button
            type="button"
            onClick={() => setOnlyFav((v) => !v)}
            className={`pressable inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-[10px] border text-[13px] font-medium min-h-[40px] ${
              onlyFav
                ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-secondary)]'
            }`}
          >
            <Star className={`w-4 h-4 ${onlyFav ? 'fill-current' : ''}`} />
            仅收藏
          </button>
        </div>
      </div>

      {/* 商品列表 */}
      {filtered.length === 0 ? (
        <EmptyState
          title="没有匹配的商品研究档案"
          description="点击右上角「新建商品档案」，或前往「行业案例库」一键复制教学案例开始测算。"
          action={
            <button
              type="button"
              onClick={() => openEditor(createBlankProduct())}
              className="pressable hover-accent px-4 py-2 rounded-[10px] bg-[var(--accent)] text-white text-[13.5px] font-medium"
            >
              立即创建第一条档案
            </button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map(({ product, metrics }) => {
            const stageLabel =
              KANBAN_STAGES.find((s) => s.id === product.status)?.label ?? product.status;
            return (
              <div
                key={product.id}
                className="surface-panel p-4 flex flex-col justify-between gap-3.5"
              >
                <div className="flex gap-3.5">
                  {product.imageDataUrl ? (
                    <img
                      src={product.imageDataUrl}
                      alt={product.name}
                      className="w-16 h-16 rounded-[10px] object-cover shrink-0 border border-[var(--border-hairline)]"
                    />
                  ) : (
                    <div className="w-16 h-16 rounded-[10px] bg-[var(--bg-subtle)] shrink-0 flex items-center justify-center text-[11px] text-[var(--text-muted)] text-center px-1">
                      {product.category}
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-[15px] font-semibold text-[var(--text-primary)] leading-snug line-clamp-2">
                        {product.name}
                      </h3>
                      <button
                        type="button"
                        aria-label="收藏商品"
                        onClick={() => onSaveProduct({ ...product, favorite: !product.favorite })}
                        className="pressable p-1.5 -m-1 text-[var(--text-muted)]"
                      >
                        <Star
                          className={`w-4 h-4 ${
                            product.favorite ? 'fill-[#D97706] text-[#D97706]' : ''
                          }`}
                        />
                      </button>
                    </div>
                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                      <Badge tone="accent">{PLATFORM_NAMES[product.targetPlatform]}</Badge>
                      <Badge>{stageLabel}</Badge>
                      <Badge
                        tone={
                          metrics.riskLevel === 'high'
                            ? 'loss'
                            : metrics.riskLevel === 'medium'
                              ? 'risk'
                              : 'profit'
                        }
                      >
                        {metrics.riskLevel === 'high'
                          ? '高风险'
                          : metrics.riskLevel === 'medium'
                            ? '中风险'
                            : '低风险'}
                      </Badge>
                      {product.sku && (
                        <span className="text-[11.5px] text-[var(--text-muted)] tabular-nums">
                          {product.sku}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* 核心财务数据行 */}
                <div className="grid grid-cols-4 gap-2 py-2.5 border-y border-[var(--border-hairline)] text-center tabular-nums">
                  <div>
                    <div className="text-[11px] text-[var(--text-muted)]">采购价</div>
                    <div className="text-[13.5px] font-semibold text-[var(--text-primary)]">
                      {formatMoney(product.procurementPrice)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-[var(--text-muted)]">计划售价</div>
                    <div className="text-[13.5px] font-semibold text-[var(--text-primary)]">
                      {formatMoney(product.plannedPrice)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-[var(--text-muted)]">毛利率</div>
                    <div className="text-[13.5px] font-semibold text-[var(--accent)]">
                      {formatPercent(metrics.profit.grossMarginRate)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-[var(--text-muted)]">预估净利</div>
                    <div
                      className={`text-[13.5px] font-semibold ${
                        metrics.profit.unitNetProfit >= 0
                          ? 'text-[var(--profit)]'
                          : 'text-[var(--loss)]'
                      }`}
                    >
                      {formatMoney(metrics.profit.unitNetProfit)}
                    </div>
                  </div>
                </div>

                {/* 操作栏 */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <button
                      type="button"
                      onClick={() => onSelectActiveAndGo(product.id, 'profit')}
                      className="pressable hover-surface inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[8px] bg-[var(--accent-soft)] text-[var(--accent)] text-[12.5px] font-medium"
                    >
                      <Calculator className="w-3.5 h-3.5" />
                      利润测算
                    </button>
                    <button
                      type="button"
                      onClick={() => onSelectActiveAndGo(product.id, 'scoring')}
                      className="pressable hover-surface px-2.5 py-1.5 rounded-[8px] bg-[var(--bg-subtle)] text-[var(--text-secondary)] text-[12.5px] font-medium"
                    >
                      评分
                    </button>
                    <button
                      type="button"
                      onClick={() => onSelectActiveAndGo(product.id, 'report')}
                      className="pressable hover-surface px-2.5 py-1.5 rounded-[8px] bg-[var(--bg-subtle)] text-[var(--text-secondary)] text-[12.5px] font-medium"
                    >
                      报告
                    </button>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEditor(product)}
                      className="pressable hover-surface p-2 rounded-[8px] text-[var(--text-secondary)]"
                      title="编辑档案"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const today = new Date().toISOString().slice(0, 10);
                        onSaveProduct({
                          ...product,
                          id: `prod-copy-${Date.now()}`,
                          name: `${product.name}（副本）`,
                          createdAt: today,
                          updatedAt: today,
                        });
                      }}
                      className="pressable hover-surface p-2 rounded-[8px] text-[var(--text-secondary)]"
                      title="复制商品"
                    >
                      <Copy className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (window.confirm(`确认删除「${product.name}」吗？此操作不可撤销。`)) {
                          onDeleteProduct(product.id);
                        }
                      }}
                      className="pressable hover-surface p-2 rounded-[8px] text-[var(--loss)]"
                      title="删除商品"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* 分步骤新建/编辑表单（手机端友好 + 桌面端清晰） */}
      {editing && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <form
            onSubmit={handleSubmit}
            className="w-full sm:max-w-2xl max-h-[92dvh] bg-[var(--bg-surface)] rounded-t-[20px] sm:rounded-[18px] border border-[var(--border-hairline)] flex flex-col overflow-hidden"
          >
            {/* 头部 */}
            <div className="px-5 py-4 border-b border-[var(--border-hairline)] flex items-center justify-between">
              <div>
                <h2 className="text-[17px] font-semibold text-[var(--text-primary)]">
                  {products.some((p) => p.id === editing.id) ? '编辑商品研究档案' : '新增商品研究档案'}
                </h2>
                <p className="text-[12px] text-[var(--text-muted)]">
                  第 {formStep + 1} / {FORM_STEPS.length} 步 · {FORM_STEPS[formStep].title}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="pressable p-2 rounded-[8px] text-[var(--text-secondary)]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* 步骤导航胶囊 */}
            <div className="px-5 py-2.5 border-b border-[var(--border-hairline)] flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              {FORM_STEPS.map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setFormStep(st.id)}
                  className={`pressable px-3 py-1.5 rounded-[8px] text-[12.5px] font-medium shrink-0 ${
                    formStep === st.id
                      ? 'bg-[var(--accent)] text-white'
                      : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)]'
                  }`}
                >
                  {st.id + 1}. {st.title}
                </button>
              ))}
            </div>

            {/* 表单内容区 */}
            <div className="p-5 sheet-scroll flex-1 space-y-4">
              {formStep === 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div className="sm:col-span-2">
                    <TextField
                      label="商品名称 *"
                      value={editing.name}
                      onChange={(v) => setEditing({ ...editing, name: v })}
                      placeholder="例如：铝合金磁吸折叠桌面手机支架"
                    />
                  </div>
                  <SelectField
                    label="商品类别"
                    value={editing.category}
                    onChange={(v) => setEditing({ ...editing, category: v })}
                    options={INDUSTRY_CASE_CATEGORIES.map((c) => ({ value: c, label: c }))}
                  />
                  <TextField
                    label="商品编号 (SKU)"
                    value={editing.sku}
                    onChange={(v) => setEditing({ ...editing, sku: v })}
                  />
                  <SelectField
                    label="目标平台"
                    value={editing.targetPlatform}
                    onChange={(v) => setEditing({ ...editing, targetPlatform: v as PlatformId })}
                    options={(Object.keys(PLATFORM_NAMES) as PlatformId[]).map((pid) => ({
                      value: pid,
                      label: PLATFORM_NAMES[pid],
                    }))}
                  />
                  <TextField
                    label="目标市场"
                    value={editing.targetMarket}
                    onChange={(v) => setEditing({ ...editing, targetMarket: v })}
                    placeholder="如：中国大陆 / 北美 / 东南亚"
                  />
                  <TextField
                    label="品牌规划"
                    value={editing.brand}
                    onChange={(v) => setEditing({ ...editing, brand: v })}
                  />
                  <TextField
                    label="主选供应商"
                    value={editing.supplierName}
                    onChange={(v) => setEditing({ ...editing, supplierName: v })}
                  />
                  <TextField
                    label="采购链接"
                    type="url"
                    value={editing.procurementUrl}
                    onChange={(v) => setEditing({ ...editing, procurementUrl: v })}
                    placeholder="https://..."
                  />
                  <TextField
                    label="竞品链接"
                    type="url"
                    value={editing.competitorUrl}
                    onChange={(v) => setEditing({ ...editing, competitorUrl: v })}
                    placeholder="https://..."
                  />
                  <div className="sm:col-span-2">
                    <span className="block text-[12.5px] font-medium text-[var(--text-secondary)] mb-1">
                      商品图片（本地自动压缩保存）
                    </span>
                    <div className="flex items-center gap-3">
                      {editing.imageDataUrl && (
                        <img
                          src={editing.imageDataUrl}
                          alt="预览"
                          className="w-14 h-14 rounded-[10px] object-cover border border-[var(--border-hairline)]"
                        />
                      )}
                      <label className="pressable inline-flex items-center gap-1.5 px-3 py-2 rounded-[10px] bg-[var(--bg-subtle)] text-[13px] font-medium text-[var(--text-primary)] cursor-pointer">
                        <ImagePlus className="w-4 h-4" />
                        {uploadingImg ? '压缩中…' : '选择本地图片'}
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={handleImageUpload}
                        />
                      </label>
                      {editing.imageDataUrl && (
                        <button
                          type="button"
                          onClick={() => setEditing({ ...editing, imageDataUrl: undefined })}
                          className="text-[12.5px] text-[var(--loss)]"
                        >
                          移除图片
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block">
                      <span className="block text-[12.5px] font-medium text-[var(--text-secondary)] mb-1">
                        商品描述
                      </span>
                      <textarea
                        rows={3}
                        value={editing.description}
                        onChange={(e) => setEditing({ ...editing, description: e.target.value })}
                        className="field-input"
                        placeholder="材质、规格、卖点与核心配置"
                      />
                    </label>
                  </div>
                </div>
              )}

              {formStep === 1 && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <NumberField
                      label="采购单价"
                      unit="元"
                      step={0.1}
                      min={0}
                      value={editing.procurementPrice}
                      onChange={(v) => setEditing({ ...editing, procurementPrice: v })}
                    />
                    <NumberField
                      label="最低起订量 (MOQ)"
                      unit="件"
                      min={1}
                      value={editing.moq}
                      onChange={(v) => setEditing({ ...editing, moq: v })}
                    />
                    <NumberField
                      label="包装成本"
                      unit="元/件"
                      step={0.1}
                      min={0}
                      value={editing.packagingCost}
                      onChange={(v) => setEditing({ ...editing, packagingCost: v })}
                    />
                    <NumberField
                      label="国内运费"
                      unit="元/件"
                      step={0.1}
                      min={0}
                      value={editing.domesticShipping}
                      onChange={(v) => setEditing({ ...editing, domesticShipping: v })}
                    />
                    <NumberField
                      label="国际运费（跨境）"
                      unit="元/件"
                      step={0.1}
                      min={0}
                      value={editing.internationalShipping}
                      onChange={(v) => setEditing({ ...editing, internationalShipping: v })}
                    />
                    <NumberField
                      label="预估关税"
                      unit="元/件"
                      step={0.1}
                      min={0}
                      value={editing.tariffCost}
                      onChange={(v) => setEditing({ ...editing, tariffCost: v })}
                    />
                    <NumberField
                      label="其他采购费用"
                      unit="元/件"
                      step={0.1}
                      min={0}
                      value={editing.otherProcurementCost}
                      onChange={(v) => setEditing({ ...editing, otherProcurementCost: v })}
                    />
                    <NumberField
                      label="采购交货周期"
                      unit="天"
                      min={1}
                      value={editing.leadTimeDays}
                      onChange={(v) => setEditing({ ...editing, leadTimeDays: v })}
                    />
                  </div>
                  <div className="pt-3 border-t border-[var(--border-hairline)]">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-[13px] font-medium text-[var(--text-primary)]">
                        阶梯采购价
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setEditing({
                            ...editing,
                            tierPrices: [
                              ...editing.tierPrices,
                              { minQty: 500, unitPrice: Math.max(1, editing.procurementPrice - 2) },
                            ],
                          })
                        }
                        className="pressable text-[12.5px] text-[var(--accent)] font-medium"
                      >
                        + 添加阶梯档
                      </button>
                    </div>
                    <div className="space-y-2">
                      {editing.tierPrices.map((tier, idx) => (
                        <div key={idx} className="flex items-center gap-2">
                          <input
                            type="number"
                            value={tier.minQty}
                            onChange={(e) => updateTier(idx, { minQty: Number(e.target.value) || 0 })}
                            className="field-input tabular-nums"
                            placeholder="起订量"
                          />
                          <span className="text-[12px] text-[var(--text-muted)] shrink-0">件以上 →</span>
                          <input
                            type="number"
                            step={0.1}
                            value={tier.unitPrice}
                            onChange={(e) =>
                              updateTier(idx, { unitPrice: Number(e.target.value) || 0 })
                            }
                            className="field-input tabular-nums"
                            placeholder="单价"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              setEditing({
                                ...editing,
                                tierPrices: editing.tierPrices.filter((_, i) => i !== idx),
                              })
                            }
                            className="p-2 text-[var(--loss)]"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {formStep === 2 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <NumberField
                    label="计划售价"
                    unit="元"
                    step={0.1}
                    min={0}
                    value={editing.plannedPrice}
                    onChange={(v) => setEditing({ ...editing, plannedPrice: v })}
                  />
                  <NumberField
                    label="竞品参考售价"
                    unit="元"
                    step={0.1}
                    min={0}
                    value={editing.competitorPrice}
                    onChange={(v) => setEditing({ ...editing, competitorPrice: v })}
                  />
                  <NumberField
                    label="平台佣金率"
                    unit="%"
                    step={0.1}
                    min={0}
                    max={100}
                    value={editing.platformCommissionRate}
                    onChange={(v) => setEditing({ ...editing, platformCommissionRate: v })}
                  />
                  <NumberField
                    label="支付手续费率"
                    unit="%"
                    step={0.1}
                    min={0}
                    max={100}
                    value={editing.paymentFeeRate}
                    onChange={(v) => setEditing({ ...editing, paymentFeeRate: v })}
                  />
                  <NumberField
                    label="单件广告成本"
                    unit="元/件"
                    step={0.5}
                    min={0}
                    value={editing.adCostPerUnit}
                    onChange={(v) => setEditing({ ...editing, adCostPerUnit: v })}
                  />
                  <NumberField
                    label="单件仓储费用"
                    unit="元/件"
                    step={0.1}
                    min={0}
                    value={editing.storageCostPerUnit}
                    onChange={(v) => setEditing({ ...editing, storageCostPerUnit: v })}
                  />
                  <NumberField
                    label="单件履约/配送费"
                    unit="元/件"
                    step={0.5}
                    min={0}
                    value={editing.fulfillmentCostPerUnit}
                    onChange={(v) => setEditing({ ...editing, fulfillmentCostPerUnit: v })}
                  />
                  <NumberField
                    label="单件售后处理费"
                    unit="元/件"
                    step={0.5}
                    min={0}
                    value={editing.afterSalesCostPerUnit}
                    onChange={(v) => setEditing({ ...editing, afterSalesCostPerUnit: v })}
                  />
                  <NumberField
                    label="预估退货率"
                    unit="%"
                    step={0.5}
                    min={0}
                    max={100}
                    value={editing.returnRate}
                    onChange={(v) => setEditing({ ...editing, returnRate: v })}
                  />
                  <NumberField
                    label="预估仅退款率"
                    unit="%"
                    step={0.5}
                    min={0}
                    max={100}
                    value={editing.refundOnlyRate}
                    onChange={(v) => setEditing({ ...editing, refundOnlyRate: v })}
                  />
                  <NumberField
                    label="预计月销量"
                    unit="件/月"
                    min={0}
                    value={editing.estimatedMonthlyUnits}
                    onChange={(v) => setEditing({ ...editing, estimatedMonthlyUnits: v })}
                  />
                </div>
              )}

              {formStep === 3 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <TextField
                    label="目标客户"
                    value={editing.targetCustomer}
                    onChange={(v) => setEditing({ ...editing, targetCustomer: v })}
                    placeholder="年龄、身份、消费习惯"
                  />
                  <TextField
                    label="核心使用场景"
                    value={editing.useScenario}
                    onChange={(v) => setEditing({ ...editing, useScenario: v })}
                    placeholder="何时何地使用"
                  />
                  <SelectField
                    label="市场需求判断"
                    value={editing.marketDemand}
                    onChange={(v) =>
                      setEditing({ ...editing, marketDemand: v as ProductResearch['marketDemand'] })
                    }
                    options={[
                      { value: 'high', label: '需求旺盛 / 刚需' },
                      { value: 'medium', label: '需求平稳 / 细分' },
                      { value: 'low', label: '需求偏窄 / 小众' },
                    ]}
                  />
                  <SelectField
                    label="竞争程度判断"
                    value={editing.competitionLevel}
                    onChange={(v) =>
                      setEditing({
                        ...editing,
                        competitionLevel: v as ProductResearch['competitionLevel'],
                      })
                    }
                    options={[
                      { value: 'low', label: '竞争温和 / 易切入' },
                      { value: 'medium', label: '竞争中等 / 需差异化' },
                      { value: 'high', label: '竞争激烈 / 红海' },
                    ]}
                  />
                  <SelectField
                    label="季节性特征"
                    value={editing.seasonality}
                    onChange={(v) =>
                      setEditing({ ...editing, seasonality: v as ProductResearch['seasonality'] })
                    }
                    options={[
                      { value: 'all_year', label: '全年常青' },
                      { value: 'mild_seasonal', label: '轻度淡旺季' },
                      { value: 'strong_seasonal', label: '强季节性商品' },
                    ]}
                  />
                  <SelectField
                    label="复购可能性"
                    value={editing.repurchaseLevel}
                    onChange={(v) =>
                      setEditing({
                        ...editing,
                        repurchaseLevel: v as ProductResearch['repurchaseLevel'],
                      })
                    }
                    options={[
                      { value: 'high', label: '高频消耗复购' },
                      { value: 'medium', label: '配件/组合连带复购' },
                      { value: 'low', label: '低频耐用品' },
                    ]}
                  />
                  <div className="sm:col-span-2">
                    <label className="block">
                      <span className="block text-[12.5px] font-medium text-[var(--text-secondary)] mb-1">
                        差异化空间
                      </span>
                      <textarea
                        rows={2}
                        value={editing.differentiationSpace}
                        onChange={(e) =>
                          setEditing({ ...editing, differentiationSpace: e.target.value })
                        }
                        className="field-input"
                      />
                    </label>
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block">
                      <span className="block text-[12.5px] font-medium text-[var(--text-secondary)] mb-1">
                        主要风险（侵权/认证/退货/价格战）
                      </span>
                      <textarea
                        rows={2}
                        value={editing.mainRisks}
                        onChange={(e) => setEditing({ ...editing, mainRisks: e.target.value })}
                        className="field-input"
                      />
                    </label>
                  </div>
                </div>
              )}

              {formStep === 4 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <SelectField
                    label="研究状态"
                    value={editing.status}
                    onChange={(v) => setEditing({ ...editing, status: v as KanbanStage })}
                    options={KANBAN_STAGES.map((st) => ({ value: st.id, label: st.label }))}
                  />
                  <SelectField
                    label="研究优先级"
                    value={editing.priority}
                    onChange={(v) =>
                      setEditing({ ...editing, priority: v as ProductResearch['priority'] })
                    }
                    options={[
                      { value: 'high', label: '高优先级' },
                      { value: 'medium', label: '中优先级' },
                      { value: 'low', label: '低优先级' },
                    ]}
                  />
                  <TextField
                    label="资料来源"
                    value={editing.source}
                    onChange={(v) => setEditing({ ...editing, source: v })}
                    placeholder="如：1688询价 / 小红书手工调研"
                  />
                  <TextField
                    label="数据采集日期"
                    type="date"
                    value={editing.collectedAt}
                    onChange={(v) => setEditing({ ...editing, collectedAt: v })}
                  />
                  <div className="sm:col-span-2">
                    <TextField
                      label="下一步行动"
                      value={editing.nextAction}
                      onChange={(v) => setEditing({ ...editing, nextAction: v })}
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <TextField
                      label="标签（逗号或空格分隔）"
                      value={tagsInput}
                      onChange={setTagsInput}
                      placeholder="例如：轻小件, 高毛利, 夏季测款"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block">
                      <span className="block text-[12.5px] font-medium text-[var(--text-secondary)] mb-1">
                        个人备注
                      </span>
                      <textarea
                        rows={3}
                        value={editing.notes}
                        onChange={(e) => setEditing({ ...editing, notes: e.target.value })}
                        className="field-input"
                      />
                    </label>
                  </div>
                </div>
              )}
            </div>

            {/* 底部按钮 */}
            <div className="px-5 py-3.5 border-t border-[var(--border-hairline)] flex items-center justify-between gap-2 safe-bottom">
              <button
                type="button"
                disabled={formStep === 0}
                onClick={() => setFormStep((s) => Math.max(0, s - 1))}
                className="pressable inline-flex items-center gap-1 px-3 py-2 rounded-[10px] bg-[var(--bg-subtle)] text-[13px] font-medium text-[var(--text-primary)] disabled:opacity-40"
              >
                <ChevronLeft className="w-4 h-4" />
                上一步
              </button>
              <div className="flex items-center gap-2">
                {formStep < FORM_STEPS.length - 1 && (
                  <button
                    type="button"
                    onClick={() => setFormStep((s) => Math.min(FORM_STEPS.length - 1, s + 1))}
                    className="pressable inline-flex items-center gap-1 px-3.5 py-2 rounded-[10px] border border-[var(--border-strong)] text-[13px] font-medium text-[var(--text-primary)]"
                  >
                    下一步
                    <ChevronRight className="w-4 h-4" />
                  </button>
                )}
                <button
                  type="submit"
                  className="pressable hover-accent px-4 py-2 rounded-[10px] bg-[var(--accent)] text-white text-[13.5px] font-medium"
                >
                  保存档案
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
