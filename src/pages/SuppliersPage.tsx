import React, { useMemo, useState } from 'react';
import { Edit3, Plus, Star, Trash2, X } from 'lucide-react';
import type { ProductResearch, SupplierProfile } from '../types/domain';
import { compareSuppliers } from '../engine/marketCompare';
import { formatMoney } from '../engine/math';
import {
  Badge,
  EmptyState,
  NumberField,
  SectionHeader,
  TextField,
} from '../components/ui';

interface SuppliersPageProps {
  suppliers: SupplierProfile[];
  products: ProductResearch[];
  onSaveSupplier: (s: SupplierProfile) => void;
  onDeleteSupplier: (id: string) => void;
}

function createBlankSupplier(product?: ProductResearch): SupplierProfile {
  return {
    id: `sup-${Date.now()}`,
    productId: product?.id,
    productNameRef: product?.name ?? '',
    name: '',
    contact: '',
    region: '',
    procurementUrl: '',
    category: product?.category ?? '手机配件',
    unitQuote: product?.procurementPrice ?? 25,
    moq: 100,
    tierPrices: [
      { minQty: 100, unitPrice: 25 },
      { minQty: 500, unitPrice: 22 },
    ],
    shippingPerUnit: 1.5,
    leadTimeDays: 10,
    qualityScore: 80,
    sampleFee: 50,
    afterSalesPolicy: '次品包换',
    paymentTerms: '30%定金 + 验货付尾款',
    riskScore: 25,
    notes: '',
    favorite: false,
    updatedAt: new Date().toISOString().slice(0, 10),
  };
}

export const SuppliersPage: React.FC<SuppliersPageProps> = ({
  suppliers,
  products,
  onSaveSupplier,
  onDeleteSupplier,
}) => {
  const [filterProductId, setFilterProductId] = useState<string>('all');
  const [compareQty, setCompareQty] = useState<number>(200);
  const [editing, setEditing] = useState<SupplierProfile | null>(null);

  const filtered = useMemo(() => {
    const list =
      filterProductId === 'all'
        ? suppliers
        : suppliers.filter((s) => s.productId === filterProductId);
    return compareSuppliers(list, compareQty);
  }, [suppliers, filterProductId, compareQty]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing || !editing.name.trim()) {
      alert('请填写供应商名称。');
      return;
    }
    const matchedProd = products.find((p) => p.id === editing.productId);
    onSaveSupplier({
      ...editing,
      name: editing.name.trim(),
      productNameRef: matchedProd ? matchedProd.name : editing.productNameRef,
      updatedAt: new Date().toISOString().slice(0, 10),
    });
    setEditing(null);
  };

  return (
    <div className="space-y-5">
      <SectionHeader
        title="采购与供应商管理"
        subtitle="同一商品多工厂横向比价：自动按采购量命中阶梯价，综合评估到货成本、MOQ 资金、交期、质量与风险。"
        action={
          <button
            type="button"
            onClick={() => setEditing(createBlankSupplier(products[0]))}
            className="pressable hover-accent inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[10px] bg-[var(--accent)] text-white text-[13.5px] font-medium"
          >
            <Plus className="w-4 h-4" />
            新增供应商档案
          </button>
        }
      />

      <div className="surface-panel p-4 flex flex-col sm:flex-row sm:items-end gap-3.5">
        <label className="block flex-1">
          <span className="block text-[12.5px] font-medium text-[var(--text-secondary)] mb-1">
            按关联商品筛选比价
          </span>
          <select
            value={filterProductId}
            onChange={(e) => setFilterProductId(e.target.value)}
            className="field-input"
          >
            <option value="all">全部供应商 ({suppliers.length})</option>
            {products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </label>
        <div className="sm:w-52">
          <NumberField
            label="模拟本次采购数量（自动匹配阶梯价）"
            unit="件"
            min={1}
            value={compareQty}
            onChange={setCompareQty}
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="暂无供应商报价记录"
          description="为同一商品录入 2～3 家候选工厂报价，即可一键对比综合到货成本、起订资金与供应风险。"
        />
      ) : (
        <div className="surface-panel overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[860px]">
            <thead>
              <tr className="border-b border-[var(--border-hairline)] text-[12px] text-[var(--text-muted)]">
                <th className="py-3 px-4 font-medium">综合排序 / 供应商</th>
                <th className="py-3 px-3 font-medium text-right">适用单价</th>
                <th className="py-3 px-3 font-medium text-right">综合到货成本</th>
                <th className="py-3 px-3 font-medium text-right">起订资金 (含样品)</th>
                <th className="py-3 px-3 font-medium text-right">交货周期</th>
                <th className="py-3 px-3 font-medium text-right">质量 / 风险</th>
                <th className="py-3 px-4 font-medium text-right">操作</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-hairline)] text-[13.5px] tabular-nums">
              {filtered.map((row, idx) => (
                <tr key={row.supplier.id} className="hover-surface">
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-2">
                      <Badge tone={idx === 0 ? 'profit' : 'neutral'}>#{idx + 1}</Badge>
                      <span className="font-semibold text-[var(--text-primary)]">
                        {row.supplier.name}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          onSaveSupplier({ ...row.supplier, favorite: !row.supplier.favorite })
                        }
                        className="pressable text-[var(--text-muted)]"
                      >
                        <Star
                          className={`w-3.5 h-3.5 ${
                            row.supplier.favorite ? 'fill-[#D97706] text-[#D97706]' : ''
                          }`}
                        />
                      </button>
                    </div>
                    <div className="text-[11.5px] text-[var(--text-muted)] mt-0.5">
                      {row.supplier.region || '地区未填'} · MOQ {row.supplier.moq} 件 ·{' '}
                      {row.supplier.paymentTerms || '付款方式未填'} · 关联：
                      {row.supplier.productNameRef || '通用'}
                    </div>
                  </td>
                  <td className="py-3 px-3 text-right font-medium">
                    {formatMoney(row.effectiveUnitPrice)}
                  </td>
                  <td className="py-3 px-3 text-right font-semibold text-[var(--accent)]">
                    {formatMoney(row.landedUnitCost)}
                  </td>
                  <td className="py-3 px-3 text-right">{formatMoney(row.moqCapital)}</td>
                  <td className="py-3 px-3 text-right">{row.supplier.leadTimeDays} 天</td>
                  <td className="py-3 px-3 text-right">
                    <span className="text-[var(--profit)] font-medium">
                      质 {row.supplier.qualityScore}
                    </span>
                    <span className="mx-1 text-[var(--text-muted)]">/</span>
                    <span
                      className={
                        row.supplier.riskScore >= 50
                          ? 'text-[var(--loss)] font-medium'
                          : 'text-[var(--text-secondary)]'
                      }
                    >
                      险 {row.supplier.riskScore}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setEditing(row.supplier)}
                        className="pressable p-1.5 rounded-[8px] text-[var(--text-secondary)]"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (window.confirm(`删除供应商「${row.supplier.name}」？`)) {
                            onDeleteSupplier(row.supplier.id);
                          }
                        }}
                        className="pressable p-1.5 rounded-[8px] text-[var(--loss)]"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {editing && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <form
            onSubmit={handleSubmit}
            className="w-full sm:max-w-2xl max-h-[90dvh] bg-[var(--bg-surface)] rounded-t-[20px] sm:rounded-[18px] border border-[var(--border-hairline)] flex flex-col overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-[var(--border-hairline)] flex items-center justify-between">
              <h3 className="text-[16px] font-semibold text-[var(--text-primary)]">供应商档案</h3>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="pressable p-1.5 text-[var(--text-secondary)]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 sheet-scroll grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <TextField
                label="供应商名称 *"
                value={editing.name}
                onChange={(v) => setEditing({ ...editing, name: v })}
              />
              <label className="block">
                <span className="block text-[12.5px] font-medium text-[var(--text-secondary)] mb-1">
                  关联商品档案
                </span>
                <select
                  value={editing.productId ?? ''}
                  onChange={(e) => setEditing({ ...editing, productId: e.target.value || undefined })}
                  className="field-input"
                >
                  <option value="">通用 / 不绑定特定商品</option>
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </label>
              <TextField label="联系方式" value={editing.contact} onChange={(v) => setEditing({ ...editing, contact: v })} />
              <TextField label="所在地区 / 产业带" value={editing.region} onChange={(v) => setEditing({ ...editing, region: v })} />
              <TextField label="采购链接" type="url" value={editing.procurementUrl} onChange={(v) => setEditing({ ...editing, procurementUrl: v })} />
              <TextField label="商品类别" value={editing.category} onChange={(v) => setEditing({ ...editing, category: v })} />
              <NumberField label="基础报价" unit="元/件" step={0.1} min={0} value={editing.unitQuote} onChange={(v) => setEditing({ ...editing, unitQuote: v })} />
              <NumberField label="单件头程到仓运费" unit="元/件" step={0.1} min={0} value={editing.shippingPerUnit} onChange={(v) => setEditing({ ...editing, shippingPerUnit: v })} />
              <NumberField label="最低起订量 (MOQ)" unit="件" min={1} value={editing.moq} onChange={(v) => setEditing({ ...editing, moq: v })} />
              <NumberField label="交货周期" unit="天" min={1} value={editing.leadTimeDays} onChange={(v) => setEditing({ ...editing, leadTimeDays: v })} />
              <NumberField label="质量评分 (0-100)" min={0} max={100} value={editing.qualityScore} onChange={(v) => setEditing({ ...editing, qualityScore: v })} />
              <NumberField label="供应风险分 (0-100 越高越险)" min={0} max={100} value={editing.riskScore} onChange={(v) => setEditing({ ...editing, riskScore: v })} />
              <NumberField label="样品费用" unit="元" min={0} value={editing.sampleFee} onChange={(v) => setEditing({ ...editing, sampleFee: v })} />
              <TextField label="付款方式" value={editing.paymentTerms} onChange={(v) => setEditing({ ...editing, paymentTerms: v })} />
              <TextField label="售后政策" value={editing.afterSalesPolicy} onChange={(v) => setEditing({ ...editing, afterSalesPolicy: v })} />
              <div className="sm:col-span-2">
                <label className="block">
                  <span className="block text-[12.5px] font-medium text-[var(--text-secondary)] mb-1">备注</span>
                  <textarea
                    rows={2}
                    value={editing.notes}
                    onChange={(e) => setEditing({ ...editing, notes: e.target.value })}
                    className="field-input"
                  />
                </label>
              </div>
            </div>
            <div className="px-5 py-3.5 border-t border-[var(--border-hairline)] flex justify-end gap-2 safe-bottom">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="pressable px-4 py-2 rounded-[10px] bg-[var(--bg-subtle)] text-[13px] font-medium"
              >
                取消
              </button>
              <button
                type="submit"
                className="pressable hover-accent px-4 py-2 rounded-[10px] bg-[var(--accent)] text-white text-[13px] font-medium"
              >
                保存供应商
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
