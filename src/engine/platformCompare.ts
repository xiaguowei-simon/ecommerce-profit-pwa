import type { PlatformComparisonRow, PlatformTemplate } from '../types/domain';
import { clamp, nonNegative, round2, safeDiv } from './math';

export interface PlatformCompareBaseProduct {
  sellingPrice: number;
  procurementCost: number;
  packagingCost: number;
  monthlyUnits: number;
  priceOverrides?: Record<string, number>;
}

export function compareAcrossPlatforms(
  base: PlatformCompareBaseProduct,
  platforms: PlatformTemplate[],
): PlatformComparisonRow[] {
  const procurementAndPack = nonNegative(base.procurementCost) + nonNegative(base.packagingCost);
  const monthlyUnits = nonNegative(base.monthlyUnits);

  return platforms.map((platform) => {
    const sellingPrice = nonNegative(
      base.priceOverrides?.[platform.id] ?? base.sellingPrice,
    );
    const commissionRate = clamp(platform.commissionRate, 0, 100);
    const paymentRate = clamp(platform.paymentFeeRate, 0, 100);
    const adRate = clamp(platform.adCostRate, 0, 100);
    const returnRate = clamp(platform.returnCostRate, 0, 100);

    const platformFee = (sellingPrice * (commissionRate + paymentRate)) / 100 + nonNegative(platform.fixedFeePerUnit);
    const ads = (sellingPrice * adRate) / 100;
    const returns = (sellingPrice * returnRate) / 100;
    const logisticsAndStorage =
      nonNegative(platform.logisticsFeePerUnit) + nonNegative(platform.storageFeePerUnit);

    const totalUnitCost =
      procurementAndPack + platformFee + logisticsAndStorage + ads + returns;
    const unitProfit = sellingPrice - totalUnitCost;
    const netMarginRate = sellingPrice > 0 ? safeDiv(unitProfit, sellingPrice) * 100 : 0;

    const proportionalRate = (commissionRate + paymentRate + adRate + returnRate) / 100;
    const fixedPerUnit = procurementAndPack + logisticsAndStorage + nonNegative(platform.fixedFeePerUnit);
    const breakEvenPrice =
      proportionalRate < 1 ? round2(fixedPerUnit / (1 - proportionalRate)) : null;

    // 资金占用估算：回款周期内所需垫付的货款 + 物流 + 广告 + 15天基础安全备货
    const dailyUnits = monthlyUnits / 30;
    const cashOutPerUnit = procurementAndPack + logisticsAndStorage + ads;
    const workingCapitalNeeded =
      dailyUnits * (nonNegative(platform.payoutDays) + 15) * cashOutPerUnit;

    return {
      platformId: platform.id,
      platformName: platform.name,
      region: platform.region,
      sellingPrice: round2(sellingPrice),
      totalUnitCost: round2(totalUnitCost),
      unitProfit: round2(unitProfit),
      netMarginRate: round2(netMarginRate),
      breakEvenPrice,
      workingCapitalNeeded: round2(workingCapitalNeeded),
      payoutDays: nonNegative(platform.payoutDays),
      costStructure: {
        product: round2(procurementAndPack),
        platformFee: round2(platformFee),
        logisticsAndStorage: round2(logisticsAndStorage),
        ads: round2(ads),
        returns: round2(returns),
      },
    };
  });
}
