import React, { useMemo, useState } from 'react';
import type {
  CrossBorderInput,
  CrossBorderLogisticsMethod,
  CurrencyCode,
} from '../types/domain';
import {
  calculateCrossBorder,
  CURRENCY_META,
} from '../engine/crossBorder';
import { formatMoney, formatPercent } from '../engine/math';
import {
  Badge,
  MetricCell,
  NoticeBar,
  NumberField,
  SectionHeader,
  SelectField,
} from '../components/ui';

interface CrossBorderPageProps {
  fxRates: Record<CurrencyCode, number>;
  onUpdateFxRates: (rates: Record<CurrencyCode, number>) => void;
}

const LOGISTICS_PRESETS: Record<
  CrossBorderLogisticsMethod,
  { label: string; divisor: number; defaultRate: number }
> = {
  express: { label: '国际快递 (DHL/UPS/FedEx)', divisor: 5000, defaultRate: 68 },
  air: { label: '空运专线 / 空派', divisor: 6000, defaultRate: 46 },
  sea: { label: '海运头程 (按计费重折算)', divisor: 6000, defaultRate: 13 },
  rail: { label: '中欧铁路专线', divisor: 6000, defaultRate: 22 },
  overseas_warehouse: { label: '海外仓头程 + 本地配送', divisor: 6000, defaultRate: 15 },
};

export const CrossBorderPage: React.FC<CrossBorderPageProps> = ({
  fxRates,
  onUpdateFxRates,
}) => {
  const [input, setInput] = useState<CrossBorderInput>({
    saleCurrency: 'USD',
    fxRateToCny: fxRates.USD ?? 7.2,
    fxShockPercent: 0,
    sellingPriceForeign: 29.99,
    procurementCostCny: 36,
    packagingCostCny: 4,
    domesticShippingCny: 2,
    lengthCm: 22,
    widthCm: 15,
    heightCm: 8,
    actualWeightKg: 0.42,
    unitsPerCarton: 30,
    logisticsMethod: 'air',
    volumetricDivisor: 6000,
    freightRatePerKgCny: 46,
    freightFixedFeePerCartonCny: 120,
    tariffRate: 8,
    platformCommissionRate: 15,
    crossBorderPaymentFeeRate: 1.2,
    overseasWarehouseFeeForeign: 4.6,
    adCostForeign: 4.2,
    returnLossRate: 5,
    payoutDays: 14,
  });

  const result = useMemo(() => calculateCrossBorder(input), [input]);
  const currencyInfo = CURRENCY_META[input.saleCurrency];

  const patch = <K extends keyof CrossBorderInput>(key: K, val: CrossBorderInput[K]) => {
    setInput((prev) => ({ ...prev, [key]: val }));
  };

  const handleCurrencyChange = (code: CurrencyCode) => {
    setInput((prev) => ({
      ...prev,
      saleCurrency: code,
      fxRateToCny: fxRates[code] ?? 1,
    }));
  };

  const handleMethodChange = (method: CrossBorderLogisticsMethod) => {
    const preset = LOGISTICS_PRESETS[method];
    setInput((prev) => ({
      ...prev,
      logisticsMethod: method,
      volumetricDivisor: preset.divisor,
      freightRatePerKgCny: preset.defaultRate,
    }));
  };

  return (
    <div className="space-y-5">
      <SectionHeader
        title="跨境电商专用测算工具"
        subtitle="支持 8 大货币手工汇率保存、汇率波动压测、体积重 vs 实重抛货核算、关税、海外仓与跨境回款分析。"
      />

      <NoticeBar tone="info">
        所有汇率、物流费率与预估关税均由您手动输入并本地保存，系统绝不伪造实时官方汇率或物流报价。
      </NoticeBar>

      {/* 手动汇率表 */}
      <div className="surface-panel p-5 space-y-3">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <h2 className="text-[15px] font-semibold text-[var(--text-primary)]">
            自定义参考汇率表（1 外币 = ? 人民币，修改自动保存本地）
          </h2>
          <Badge tone="accent">当前测算币种：{currencyInfo.name} ({input.saleCurrency})</Badge>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2.5">
          {(Object.keys(CURRENCY_META) as CurrencyCode[]).map((code) => (
            <label key={code} className="block">
              <span className="block text-[11.5px] text-[var(--text-muted)] mb-1">
                {code} · {CURRENCY_META[code].name}
              </span>
              <input
                type="number"
                step={0.001}
                min={0.0001}
                value={fxRates[code]}
                onChange={(e) => {
                  const val = Math.max(0.0001, Number(e.target.value) || 0);
                  const next = { ...fxRates, [code]: val };
                  onUpdateFxRates(next);
                  if (input.saleCurrency === code) {
                    patch('fxRateToCny', val);
                  }
                }}
                className="field-input py-1.5 tabular-nums text-[13px]"
              />
            </label>
          ))}
        </div>
      </div>

      {/* 核心结果展示 */}
      <div className="surface-panel p-5 space-y-4">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <MetricCell
            label="折合人民币售价"
            value={formatMoney(result.sellingPriceCny)}
            hint={`有效汇率 ${result.effectiveFxRate}`}
          />
          <MetricCell
            label="计费重量 / 件"
            value={`${result.billableWeightPerUnitKg} kg`}
            hint={
              result.billingBasis === 'volumetric'
                ? `按体积重（抛货）· 实重 ${result.actualWeightPerUnitKg}kg`
                : `按实际重 · 体积重 ${result.volumetricWeightPerUnitKg}kg`
            }
            tone={result.billingBasis === 'volumetric' ? 'risk' : 'default'}
          />
          <MetricCell
            label="国际头程运费"
            value={formatMoney(result.internationalFreightPerUnitCny)}
            hint={`关税 ${formatMoney(result.tariffPerUnitCny)}`}
          />
          <MetricCell
            label="单件到岸总成本"
            value={formatMoney(result.totalLandedCostCny)}
            hint="采购+包装+头程+关税"
          />
          <MetricCell
            label="单件预计净利"
            value={formatMoney(result.unitNetProfitCny)}
            hint={`折合 ${currencyInfo.symbol}${result.unitNetProfitForeign.toFixed(2)}`}
            tone={result.unitNetProfitCny >= 0 ? 'profit' : 'loss'}
          />
          <MetricCell
            label="预计净利率"
            value={formatPercent(result.netMarginRate)}
            hint={`回款周期 ${input.payoutDays} 天`}
            tone={
              result.netMarginRate >= 15
                ? 'profit'
                : result.netMarginRate >= 0
                  ? 'risk'
                  : 'loss'
            }
          />
        </div>

        {/* 汇率波动模拟滑块 + 5档压力表 */}
        <div className="pt-3 border-t border-[var(--border-hairline)] space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <span className="text-[13.5px] font-semibold text-[var(--text-primary)]">
              汇率波动实时压力测试（当前模拟偏移：{input.fxShockPercent >= 0 ? '+' : ''}
              {input.fxShockPercent}%）
            </span>
            <input
              type="range"
              min={-15}
              max={15}
              step={0.5}
              value={input.fxShockPercent}
              onChange={(e) => patch('fxShockPercent', Number(e.target.value))}
              className="sm:w-72 accent-[var(--accent)]"
            />
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 tabular-nums">
            {result.fxSensitivity.map((item) => (
              <div
                key={item.shockPercent}
                className="p-2.5 rounded-[10px] bg-[var(--bg-subtle)]/75 text-center"
              >
                <div className="text-[11.5px] text-[var(--text-muted)]">
                  汇率 {item.shockPercent >= 0 ? `+${item.shockPercent}%` : `${item.shockPercent}%`} ({item.fxRate})
                </div>
                <div
                  className={`mt-0.5 text-[14px] font-semibold ${
                    item.unitNetProfitCny >= 0 ? 'text-[var(--profit)]' : 'text-[var(--loss)]'
                  }`}
                >
                  {formatMoney(item.unitNetProfitCny)}
                </div>
                <div className="text-[11.5px] text-[var(--text-secondary)]">
                  净利率 {formatPercent(item.netMarginRate)}
                </div>
              </div>
            ))}
          </div>
        </div>

        {result.warnings.length > 0 && (
          <NoticeBar tone="warning">
            <ul className="space-y-1">
              {result.warnings.map((w, i) => (
                <li key={i}>• {w}</li>
              ))}
            </ul>
          </NoticeBar>
        )}
      </div>

      {/* 输入参数区 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="surface-panel p-5 space-y-3.5">
          <h3 className="text-[15px] font-semibold text-[var(--text-primary)]">
            1. 售价、采购与物流体积重规则
          </h3>
          <div className="grid grid-cols-2 gap-3">
            <SelectField
              label="销售币种"
              value={input.saleCurrency}
              onChange={(v) => handleCurrencyChange(v as CurrencyCode)}
              options={(Object.keys(CURRENCY_META) as CurrencyCode[]).map((c) => ({
                value: c,
                label: `${c} · ${CURRENCY_META[c].name}`,
              }))}
            />
            <NumberField
              label={`外币售价 (${currencyInfo.symbol})`}
              step={0.5}
              min={0}
              value={input.sellingPriceForeign}
              onChange={(v) => patch('sellingPriceForeign', v)}
            />
            <NumberField label="国内采购价" unit="CNY" step={1} min={0} value={input.procurementCostCny} onChange={(v) => patch('procurementCostCny', v)} />
            <NumberField label="包装成本" unit="CNY" step={0.5} min={0} value={input.packagingCostCny} onChange={(v) => patch('packagingCostCny', v)} />
            <NumberField label="国内头程送仓费" unit="CNY/件" step={0.5} min={0} value={input.domesticShippingCny} onChange={(v) => patch('domesticShippingCny', v)} />
            <SelectField
              label="跨境物流方式"
              value={input.logisticsMethod}
              onChange={(v) => handleMethodChange(v as CrossBorderLogisticsMethod)}
              options={(Object.keys(LOGISTICS_PRESETS) as CrossBorderLogisticsMethod[]).map((k) => ({
                value: k,
                label: LOGISTICS_PRESETS[k].label,
              }))}
            />
            <NumberField label="单件包装长" unit="cm" step={0.5} min={0} value={input.lengthCm} onChange={(v) => patch('lengthCm', v)} />
            <NumberField label="单件包装宽" unit="cm" step={0.5} min={0} value={input.widthCm} onChange={(v) => patch('widthCm', v)} />
            <NumberField label="单件包装高" unit="cm" step={0.5} min={0} value={input.heightCm} onChange={(v) => patch('heightCm', v)} />
            <NumberField label="单件实际毛重" unit="kg" step={0.05} min={0} value={input.actualWeightKg} onChange={(v) => patch('actualWeightKg', v)} />
            <NumberField label="体积重除数 (可编辑)" unit="cm³/kg" step={500} min={1000} value={input.volumetricDivisor} onChange={(v) => patch('volumetricDivisor', v)} />
            <NumberField label="每箱装箱数" unit="件/箱" min={1} value={input.unitsPerCarton} onChange={(v) => patch('unitsPerCarton', v)} />
          </div>
        </div>

        <div className="surface-panel p-5 space-y-3.5">
          <h3 className="text-[15px] font-semibold text-[var(--text-primary)]">
            2. 运费单价、关税、平台与海外仓费
          </h3>
          <div className="grid grid-cols-2 gap-3">
            <NumberField label="国际运费单价" unit="CNY/kg" step={1} min={0} value={input.freightRatePerKgCny} onChange={(v) => patch('freightRatePerKgCny', v)} />
            <NumberField label="每箱报关/杂费" unit="CNY/箱" step={10} min={0} value={input.freightFixedFeePerCartonCny} onChange={(v) => patch('freightFixedFeePerCartonCny', v)} />
            <NumberField label="预估关税率（按货值）" unit="%" step={0.5} min={0} max={200} value={input.tariffRate} onChange={(v) => patch('tariffRate', v)} />
            <NumberField label="平台佣金率" unit="%" step={0.5} min={0} max={100} value={input.platformCommissionRate} onChange={(v) => patch('platformCommissionRate', v)} />
            <NumberField label="跨境收款/支付费率" unit="%" step={0.1} min={0} max={100} value={input.crossBorderPaymentFeeRate} onChange={(v) => patch('crossBorderPaymentFeeRate', v)} />
            <NumberField label={`海外仓/FBA尾程 (${currencyInfo.symbol})`} step={0.2} min={0} value={input.overseasWarehouseFeeForeign} onChange={(v) => patch('overseasWarehouseFeeForeign', v)} />
            <NumberField label={`单件海外广告 (${currencyInfo.symbol})`} step={0.2} min={0} value={input.adCostForeign} onChange={(v) => patch('adCostForeign', v)} />
            <NumberField label="退货损失率" unit="%" step={0.5} min={0} max={100} value={input.returnLossRate} onChange={(v) => patch('returnLossRate', v)} />
            <NumberField label="平台回款周期" unit="天" min={0} value={input.payoutDays} onChange={(v) => patch('payoutDays', v)} />
          </div>
          <div className="pt-3 border-t border-[var(--border-hairline)] grid grid-cols-2 gap-2 text-[12.5px] tabular-nums text-[var(--text-secondary)]">
            <div>平台与支付费：{formatMoney(result.platformAndPaymentFeeCny)}</div>
            <div>海外仓尾程：{formatMoney(result.overseasWarehouseFeeCny)}</div>
            <div>折合广告费：{formatMoney(result.adCostCny)}</div>
            <div>退货损耗：{formatMoney(result.returnLossCny)}</div>
          </div>
        </div>
      </div>
    </div>
  );
};
