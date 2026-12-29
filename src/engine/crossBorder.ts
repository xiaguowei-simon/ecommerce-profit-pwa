import type { CrossBorderInput, CrossBorderResult, CurrencyCode } from '../types/domain';
import { clamp, nonNegative, round2, round4, safeDiv } from './math';

export const CURRENCY_META: Record<CurrencyCode, { name: string; symbol: string }> = {
  CNY: { name: '人民币', symbol: '¥' },
  USD: { name: '美元', symbol: '$' },
  EUR: { name: '欧元', symbol: '€' },
  GBP: { name: '英镑', symbol: '£' },
  JPY: { name: '日元', symbol: '¥' },
  SGD: { name: '新加坡元', symbol: 'S$' },
  AUD: { name: '澳元', symbol: 'A$' },
  CAD: { name: '加元', symbol: 'C$' },
};

export const DEFAULT_MANUAL_FX_RATES: Record<CurrencyCode, number> = {
  CNY: 1,
  USD: 7.2,
  EUR: 7.8,
  GBP: 9.1,
  JPY: 0.048,
  SGD: 5.35,
  AUD: 4.7,
  CAD: 5.2,
};

function computeCrossBorderAtFx(
  input: CrossBorderInput,
  fxRate: number,
  billableWeightPerUnitKg: number,
  internationalFreightPerUnitCny: number,
  tariffPerUnitCny: number,
) {
  const sellingPriceForeign = nonNegative(input.sellingPriceForeign);
  const sellingPriceCny = sellingPriceForeign * fxRate;

  const platformCommissionRate = clamp(input.platformCommissionRate, 0, 100);
  const paymentRate = clamp(input.crossBorderPaymentFeeRate, 0, 100);
  const returnLossRate = clamp(input.returnLossRate, 0, 100);

  const platformAndPaymentFeeCny =
    (sellingPriceCny * (platformCommissionRate + paymentRate)) / 100;
  const overseasWarehouseFeeCny = nonNegative(input.overseasWarehouseFeeForeign) * fxRate;
  const adCostCny = nonNegative(input.adCostForeign) * fxRate;
  const returnLossCny = (sellingPriceCny * returnLossRate) / 100;

  const totalLandedCostCny =
    nonNegative(input.procurementCostCny) +
    nonNegative(input.packagingCostCny) +
    nonNegative(input.domesticShippingCny) +
    internationalFreightPerUnitCny +
    tariffPerUnitCny;

  const totalCostCny =
    totalLandedCostCny +
    platformAndPaymentFeeCny +
    overseasWarehouseFeeCny +
    adCostCny +
    returnLossCny;

  const unitNetProfitCny = sellingPriceCny - totalCostCny;
  const unitNetProfitForeign = fxRate > 0 ? unitNetProfitCny / fxRate : 0;
  const netMarginRate =
    sellingPriceCny > 0 ? safeDiv(unitNetProfitCny, sellingPriceCny) * 100 : 0;

  return {
    billableWeightPerUnitKg,
    sellingPriceCny,
    platformAndPaymentFeeCny,
    overseasWarehouseFeeCny,
    adCostCny,
    returnLossCny,
    totalLandedCostCny,
    totalCostCny,
    unitNetProfitCny,
    unitNetProfitForeign,
    netMarginRate,
  };
}

export function calculateCrossBorder(input: CrossBorderInput): CrossBorderResult {
  const warnings: string[] = [];

  const baseFx = nonNegative(input.fxRateToCny);
  const shockPercent = clamp(input.fxShockPercent, -50, 50);
  const effectiveFxRate = baseFx > 0 ? baseFx * (1 + shockPercent / 100) : 0;

  if (baseFx <= 0) {
    warnings.push('汇率必须大于 0，请手动输入有效的目标货币对人民币参考汇率。');
  }

  const lengthCm = nonNegative(input.lengthCm);
  const widthCm = nonNegative(input.widthCm);
  const heightCm = nonNegative(input.heightCm);
  const actualWeightKg = nonNegative(input.actualWeightKg);
  const unitsPerCarton = Math.max(1, Math.floor(nonNegative(input.unitsPerCarton) || 1));
  const volumetricDivisor = nonNegative(input.volumetricDivisor) || 5000;

  if (input.volumetricDivisor <= 0) {
    warnings.push('体积重除数无效，已默认按 5000 计算。');
  }

  const actualWeightPerUnitKg = actualWeightKg;
  const volumetricWeightPerUnitKg = (lengthCm * widthCm * heightCm) / volumetricDivisor;
  const billingBasis: 'actual' | 'volumetric' =
    volumetricWeightPerUnitKg > actualWeightPerUnitKg ? 'volumetric' : 'actual';
  const billableWeightPerUnitKg = Math.max(actualWeightPerUnitKg, volumetricWeightPerUnitKg);

  if (billingBasis === 'volumetric' && volumetricWeightPerUnitKg > actualWeightPerUnitKg * 1.3) {
    warnings.push(
      `该商品属于抛货（体积重 ${round4(volumetricWeightPerUnitKg)}kg 明显高于实重 ${round4(actualWeightPerUnitKg)}kg），建议优化压缩包装。`,
    );
  }

  const internationalFreightPerUnitCny =
    billableWeightPerUnitKg * nonNegative(input.freightRatePerKgCny) +
    nonNegative(input.freightFixedFeePerCartonCny) / unitsPerCarton;

  const tariffRate = clamp(input.tariffRate, 0, 200);
  const declaredBaseCny =
    nonNegative(input.procurementCostCny) + nonNegative(input.packagingCostCny);
  const tariffPerUnitCny = (declaredBaseCny * tariffRate) / 100;

  const main = computeCrossBorderAtFx(
    input,
    effectiveFxRate,
    billableWeightPerUnitKg,
    internationalFreightPerUnitCny,
    tariffPerUnitCny,
  );

  if (main.unitNetProfitCny < 0) {
    warnings.push('当前汇率与物流规则下跨境单件净利润为负，请注意头程运费与尾程派送占比。');
  }
  if (nonNegative(input.payoutDays) >= 21) {
    warnings.push(`回款周期较长（${Math.round(input.payoutDays)} 天），需预留充足海外备货周转资金。`);
  }

  const shocks = [-10, -5, 0, 5, 10];
  const fxSensitivity = shocks.map((s) => {
    const simFx = baseFx > 0 ? baseFx * (1 + s / 100) : 0;
    const sim = computeCrossBorderAtFx(
      input,
      simFx,
      billableWeightPerUnitKg,
      internationalFreightPerUnitCny,
      tariffPerUnitCny,
    );
    return {
      shockPercent: s,
      fxRate: round4(simFx),
      unitNetProfitCny: round2(sim.unitNetProfitCny),
      netMarginRate: round2(sim.netMarginRate),
    };
  });

  return {
    effectiveFxRate: round4(effectiveFxRate),
    actualWeightPerUnitKg: round4(actualWeightPerUnitKg),
    volumetricWeightPerUnitKg: round4(volumetricWeightPerUnitKg),
    billableWeightPerUnitKg: round4(billableWeightPerUnitKg),
    billingBasis,
    internationalFreightPerUnitCny: round2(internationalFreightPerUnitCny),
    tariffPerUnitCny: round2(tariffPerUnitCny),
    sellingPriceCny: round2(main.sellingPriceCny),
    platformAndPaymentFeeCny: round2(main.platformAndPaymentFeeCny),
    overseasWarehouseFeeCny: round2(main.overseasWarehouseFeeCny),
    adCostCny: round2(main.adCostCny),
    returnLossCny: round2(main.returnLossCny),
    totalLandedCostCny: round2(main.totalLandedCostCny),
    totalCostCny: round2(main.totalCostCny),
    unitNetProfitCny: round2(main.unitNetProfitCny),
    unitNetProfitForeign: round2(main.unitNetProfitForeign),
    netMarginRate: round2(main.netMarginRate),
    fxSensitivity,
    warnings,
  };
}
