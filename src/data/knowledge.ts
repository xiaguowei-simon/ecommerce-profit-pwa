import type { KnowledgeItem } from '../types/domain';
import { KNOWLEDGE_PART_1 } from './knowledgePart1';
import { KNOWLEDGE_PART_2 } from './knowledgePart2';

export const KNOWLEDGE_TOPICS: string[] = [
  '电商商业模式',
  '如何寻找商品需求',
  '如何进行选品',
  '如何分析竞争',
  '如何寻找供应商',
  '如何谈采购价格',
  '如何计算成本',
  '如何制定售价',
  '如何计算利润',
  '如何控制库存',
  '如何进行广告投放',
  '如何理解转化率',
  '如何分析广告数据',
  '如何控制退货率',
  '如何建立品牌',
  '如何开展跨境电商',
  '如何经营独立站',
  '如何进行现金流管理',
  '如何小规模测试商品',
  '如何复盘失败产品',
];

export const KNOWLEDGE_ITEMS: KnowledgeItem[] = [
  ...KNOWLEDGE_PART_1,
  ...KNOWLEDGE_PART_2,
];
