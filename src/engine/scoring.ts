import type {
  ProductScores,
  ScoreEvaluationResult,
  ScoringDimensionMeta,
  ScoringWeights,
} from '../types/domain';
import { clamp, round2 } from './math';

export const SCORING_DIMENSIONS: ScoringDimensionMeta[] = [
  {
    key: 'marketDemand',
    label: '市场需求',
    description: '目标客群痛点明确度与真实购买需求体量',
    defaultWeight: 10,
    highScoreMeaning: '高频刚需或明确细分痛点',
  },
  {
    key: 'marketGrowth',
    label: '市场增长潜力',
    description: '品类所处生命周期及未来 1-2 年需求趋势',
    defaultWeight: 7,
    highScoreMeaning: '成长期品类、渗透率持续提升',
  },
  {
    key: 'competition',
    label: '竞争友好度',
    description: '头部垄断程度、价格战烈度与新卖家切入空间',
    defaultWeight: 9,
    highScoreMeaning: '差异化切入容易、无恶性低价内卷',
  },
  {
    key: 'grossMargin',
    label: '毛利率水平',
    description: '售价扣除直接商品成本后的毛利空间',
    defaultWeight: 10,
    highScoreMeaning: '毛利率充足（通常 ≥ 50% 更易承受获客成本）',
  },
  {
    key: 'netMargin',
    label: '净利率水平',
    description: '扣除平台费、物流、广告与售后后的真实净利',
    defaultWeight: 10,
    highScoreMeaning: '净利率稳健（通常 ≥ 15% 具备安全垫）',
  },
  {
    key: 'startupCapital',
    label: '启动资金友好度',
    description: '首批起订量、备货与测试预算是否可控',
    defaultWeight: 7,
    highScoreMeaning: '低起订量、小资金即可完成市场验证',
  },
  {
    key: 'supplyChain',
    label: '供应链稳定性',
    description: '优质备选工厂数量、交期与品控一致度',
    defaultWeight: 7,
    highScoreMeaning: '多家稳定货源、交期准时、良率高',
  },
  {
    key: 'logisticsEase',
    label: '物流履约友好度',
    description: '体积重量、易碎性、普货/敏感货属性与运费占比',
    defaultWeight: 6,
    highScoreMeaning: '轻小件、不易碎、非带电液体、运费占比低',
  },
  {
    key: 'afterSalesEase',
    label: '售后与退货友好度',
    description: '使用门槛、尺码适配问题与预期退货率高低',
    defaultWeight: 6,
    highScoreMeaning: '非标尺码少、上手简单、退货率低',
  },
  {
    key: 'repurchase',
    label: '复购潜力',
    description: '是否具备消耗品属性或配件连带复购场景',
    defaultWeight: 5,
    highScoreMeaning: '周期消耗或强搭配复购，摊薄获客成本',
  },
  {
    key: 'differentiation',
    label: '差异化空间',
    description: '在材质、结构、包装、内容表达上的微创新机会',
    defaultWeight: 6,
    highScoreMeaning: '能做出清晰卖点区隔，不必纯拼低价',
  },
  {
    key: 'seasonalitySafety',
    label: '抗季节性风险',
    description: '全年动销平稳度，避免过季库存积压',
    defaultWeight: 4,
    highScoreMeaning: '全年可卖，淡旺季库存风险小',
  },
  {
    key: 'complianceSafety',
    label: '合规与侵权安全度',
    description: '专利、商标、类目认证（CE/FCC/3C 等）风险可控性',
    defaultWeight: 5,
    highScoreMeaning: '无外观专利冲突、认证门槛清晰可控',
  },
  {
    key: 'cashTurnover',
    label: '资金周转速度',
    description: '回款周期与动销效率带来的现金回笼速度',
    defaultWeight: 4,
    highScoreMeaning: '回款快、库存周转天数短',
  },
  {
    key: 'brandPotential',
    label: '品牌建设潜力',
    description: '能否延展系列产品、沉淀私域或长期品牌溢价',
    defaultWeight: 4,
    highScoreMeaning: '可做系列化延展与用户口碑资产沉淀',
  },
];

export const DEFAULT_SCORING_WEIGHTS: ScoringWeights = SCORING_DIMENSIONS.reduce(
  (acc, item) => {
    acc[item.key] = item.defaultWeight;
    return acc;
  },
  {} as ScoringWeights,
);

export function evaluateProductScore(
  scores: ProductScores,
  weights: ScoringWeights = DEFAULT_SCORING_WEIGHTS,
): ScoreEvaluationResult {
  const missingDimensions: ScoringDimensionMeta[] = [];
  let filledWeightSum = 0;

  const rawEntries = SCORING_DIMENSIONS.map((meta) => {
    const rawVal = scores[meta.key];
    const weight = Math.max(0, Number.isFinite(weights[meta.key]) ? weights[meta.key] : 0);
    const isFilled =
      rawVal !== null && rawVal !== undefined && typeof rawVal === 'number' && Number.isFinite(rawVal);

    if (!isFilled) {
      missingDimensions.push(meta);
      return { meta, score: null, weight };
    }
    filledWeightSum += weight;
    return { meta, score: clamp(rawVal, 0, 100), weight };
  });

  const filledCount = SCORING_DIMENSIONS.length - missingDimensions.length;
  const completenessRate = round2((filledCount / SCORING_DIMENSIONS.length) * 100);

  let weightedScoreSum = 0;
  const breakdown = rawEntries.map((entry) => {
    if (entry.score === null) {
      return {
        meta: entry.meta,
        score: null,
        weight: entry.weight,
        effectiveWeight: 0,
        contribution: null,
        status: 'missing' as const,
      };
    }
    const effectiveWeight = filledWeightSum > 0 ? (entry.weight / filledWeightSum) * 100 : 0;
    const contribution = (entry.score * effectiveWeight) / 100;
    weightedScoreSum += contribution;
    return {
      meta: entry.meta,
      score: round2(entry.score),
      weight: entry.weight,
      effectiveWeight: round2(effectiveWeight),
      contribution: round2(contribution),
      status: 'ok' as const,
    };
  });

  const totalScore = filledCount > 0 && filledWeightSum > 0 ? round2(weightedScoreSum) : null;

  const filledItems = breakdown.filter((b) => b.score !== null) as Array<
    (typeof breakdown)[number] & { score: number }
  >;

  const strengths = [...filledItems]
    .filter((i) => i.score >= 75)
    .sort((a, b) => b.score - a.score)
    .slice(0, 4)
    .map((i) => `${i.meta.label} (${i.score}分)`);

  const weaknesses = [...filledItems]
    .filter((i) => i.score <= 55)
    .sort((a, b) => a.score - b.score)
    .slice(0, 4)
    .map((i) => `${i.meta.label} (${i.score}分)`);

  const reasons: string[] = [];

  if (filledCount < 5 || totalScore === null) {
    reasons.push(
      `当前仅完成 ${filledCount}/${SCORING_DIMENSIONS.length} 项维度评分，缺失项已标记为「待补充」且未按 0 分或满分计入，建议至少补全 5 项核心维度后再判断。`,
    );
    return {
      totalScore,
      filledCount,
      totalDimensions: SCORING_DIMENSIONS.length,
      completenessRate,
      missingDimensions,
      tier: 'insufficient_data',
      tierLabel: '数据待补充',
      reasons,
      strengths,
      weaknesses,
      breakdown,
    };
  }

  // 检查致命风险项（合规或净利极低）
  const complianceScore = scores.complianceSafety;
  const netMarginScore = scores.netMargin;
  const hasCriticalRisk =
    (typeof complianceScore === 'number' && complianceScore < 40) ||
    (typeof netMarginScore === 'number' && netMarginScore < 35);

  let tier: ScoreEvaluationResult['tier'];
  let tierLabel: string;

  if (totalScore >= 78 && !hasCriticalRisk && completenessRate >= 60) {
    tier = 'deep_research';
    tierLabel = '值得深入研究';
  } else if (totalScore >= 64 && !hasCriticalRisk) {
    tier = 'small_test';
    tierLabel = '可以小规模测试';
  } else if (totalScore >= 50) {
    tier = 'cautious';
    tierLabel = '需要谨慎评估';
  } else {
    tier = 'deprioritize';
    tierLabel = '暂不优先考虑';
  }

  reasons.push(
    `基于已填 ${filledCount}/${SCORING_DIMENSIONS.length} 项维度加权测算，综合得分为 ${totalScore} 分（仅作筛选参考，不构成盈利保证）。`,
  );
  if (missingDimensions.length > 0) {
    reasons.push(
      `仍有 ${missingDimensions.length} 项指标处于「待补充」（如 ${missingDimensions
        .slice(0, 3)
        .map((m) => m.label)
        .join('、')}），补齐后评分可能产生变化。`,
    );
  }
  if (hasCriticalRisk) {
    reasons.push(
      '检测到核心红线项偏低（合规安全度 < 40 分或净利率评分 < 35 分），即使综合分尚可也已下调建议等级，务必先排除致命风险。',
    );
  }
  if (strengths.length > 0) {
    reasons.push(`主要优势项：${strengths.join('、')}。`);
  }
  if (weaknesses.length > 0) {
    reasons.push(`主要短板与风险项：${weaknesses.join('、')}。`);
  }

  return {
    totalScore,
    filledCount,
    totalDimensions: SCORING_DIMENSIONS.length,
    completenessRate,
    missingDimensions,
    tier,
    tierLabel,
    reasons,
    strengths,
    weaknesses,
    breakdown,
  };
}
