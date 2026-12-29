import React, { useMemo, useState } from 'react';
import type { InventoryInput, ProductResearch } from '../types/domain';
import { calculateInventory } from '../engine/inventory';
import { formatInt, formatMoney, formatPercent } from '../engine/math';
import { productToInventoryInput } from '../utils/productHelpers';
import {
  MetricCell,
  NoticeBar,
  NumberField,
  ProductQuickLoader,
  SectionHeader,
} from '../components/ui';

interface InventoryPageProps {
  products: ProductResearch[];
  activeProductId: string;
}

export const InventoryPage: React.FC<InventoryPageProps> = ({
  products,
  activeProductId,
}) => {
  const initialProduct = products.find((p) => p.id === activeProductId);
  const [selectedId, setSelectedId] = useState(initialProduct?.id ?? '');
  const [input, setInput] = useState<InventoryInput>(() =>
    initialProduct
      ? productToInventoryInput(initialProduct)
      : {
          currentStock: 180,
          dailySales: 8,
          leadTimeDays: 12,
          safetyDays: 7,
          targetCoverDays: 30,
          unitCost: 27.5,
          sellingPrice: 89,
          inTransitStock: 0,
        },
  );

  const result = useMemo(() => calculateInventory(input), [input]);
  const patch = <K extends keyof InventoryInput>(key: K, val: InventoryInput[K]) =>
    setInput((prev) => ({ ...prev, [key]: val }));

  return (
    <div className="space-y-5">
      <SectionHeader
        title="库存与补货测算工具"
        subtitle="实时计算再订货点 (ROP)、建议补货数量、预计售罄日期、资金占用与滞销/断货预警，附透明公式与假设。"
      />

      <div className="surface-panel p-4">
        <ProductQuickLoader
          products={products}
          selectedId={selectedId}
          onSelect={(prod) => {
            setSelectedId(prod.id);
            setInput(productToInventoryInput(prod));
          }}
        />
      </div>

      {/* 预警与核心结果 */}
      <div className="surface-panel p-5 space-y-4">
        <NoticeBar
          tone={
            result.stockoutAlert === 'critical' || result.slowMovingAlert
              ? 'warning'
              : result.stockoutAlert === 'warning'
                ? 'info'
                : 'profit'
          }
        >
          {result.alertMessage}
        </NoticeBar>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <MetricCell
            label="预计可售天数"
            value={result.daysOfSupply !== null ? `${result.daysOfSupply} 天` : '无动销'}
            hint={`采购交期 ${input.leadTimeDays} 天`}
            tone={
              result.stockoutAlert === 'critical'
                ? 'loss'
                : result.stockoutAlert === 'warning' || result.slowMovingAlert
                  ? 'risk'
                  : 'profit'
            }
          />
          <MetricCell
            label="预计售罄日期"
            value={result.estimatedStockoutDate ?? '—'}
            hint="按当前日均销量"
          />
          <MetricCell
            label="再订货点 (ROP)"
            value={`${formatInt(result.reorderPoint)} 件`}
            hint="现货+在途触线即补"
            tone="accent"
          />
          <MetricCell
            label="建议本次补货量"
            value={`${formatInt(result.recommendedReorderQty)} 件`}
            hint={`预计采购额 ${formatMoney(result.recommendedReorderQty * input.unitCost)}`}
            tone="accent"
          />
          <MetricCell
            label="现货库存资金占用"
            value={formatMoney(result.inventoryCapitalTied)}
            hint={`单件成本 ${formatMoney(input.unitCost)}`}
          />
          <MetricCell
            label="月周转 / 年周转"
            value={`${formatPercent(result.estimatedMonthlyTurnoverRate, 0)} / ${result.annualTurnoverTurns}次`}
            hint="越高资金效率越好"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="surface-panel p-5 space-y-3">
          <h3 className="text-[15px] font-semibold text-[var(--text-primary)]">库存与动销参数</h3>
          <div className="grid grid-cols-2 gap-3">
            <NumberField label="当前现货库存" unit="件" min={0} value={input.currentStock} onChange={(v) => patch('currentStock', v)} />
            <NumberField label="在途库存（已下单未到）" unit="件" min={0} value={input.inTransitStock} onChange={(v) => patch('inTransitStock', v)} />
            <NumberField label="近期日均销量" unit="件/天" step={0.5} min={0} value={input.dailySales} onChange={(v) => patch('dailySales', v)} />
            <NumberField label="供应商采购周期" unit="天" min={0} value={input.leadTimeDays} onChange={(v) => patch('leadTimeDays', v)} />
            <NumberField label="安全库存缓冲天数" unit="天" min={0} value={input.safetyDays} onChange={(v) => patch('safetyDays', v)} />
            <NumberField label="目标补货覆盖天数" unit="天" min={1} value={input.targetCoverDays} onChange={(v) => patch('targetCoverDays', v)} />
            <NumberField label="单件入库成本" unit="元" step={0.5} min={0} value={input.unitCost} onChange={(v) => patch('unitCost', v)} />
            <NumberField label="单件售价参考" unit="元" step={1} min={0} value={input.sellingPrice} onChange={(v) => patch('sellingPrice', v)} />
          </div>
        </div>

        <div className="surface-panel p-5 space-y-4">
          <div>
            <h3 className="text-[15px] font-semibold text-[var(--text-primary)] mb-2.5">
              补货建议计算公式
            </h3>
            <div className="space-y-2">
              {result.formulas.map((f) => (
                <div
                  key={f.label}
                  className="p-2.5 rounded-[10px] bg-[var(--bg-subtle)]/70 flex flex-col gap-0.5"
                >
                  <div className="flex items-center justify-between text-[13px]">
                    <span className="font-medium text-[var(--text-primary)]">{f.label}</span>
                    <span className="font-semibold tabular-nums text-[var(--accent)]">
                      {f.valueText}
                    </span>
                  </div>
                  <div className="text-[12px] text-[var(--text-secondary)]">{f.formula}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="pt-3 border-t border-[var(--border-hairline)]">
            <h4 className="text-[13.5px] font-semibold text-[var(--text-primary)] mb-1.5">
              测算前提假设
            </h4>
            <ul className="space-y-1 text-[12.5px] text-[var(--text-secondary)]">
              {result.assumptions.map((a, i) => (
                <li key={i}>• {a}</li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
};
