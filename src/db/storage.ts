import type {
  CompetitorProfile,
  CurrencyCode,
  PlatformTemplate,
  ProductResearch,
  RecentCalcRecord,
  ScenarioConfig,
  ScoringWeights,
  SupplierProfile,
  WorkspaceSnapshot,
} from '../types/domain';
import { DEFAULT_SCORING_WEIGHTS } from '../engine/scoring';
import { DEFAULT_MANUAL_FX_RATES } from '../engine/crossBorder';
import { DEFAULT_PLATFORM_TEMPLATES } from '../data/platforms';
import {
  INITIAL_SAMPLE_COMPETITORS,
  INITIAL_SAMPLE_PRODUCTS,
  INITIAL_SAMPLE_SUPPLIERS,
} from '../data/defaults';
import { buildDefaultScenarios } from '../engine/scenario';

const DB_NAME = 'ecommerce_profit_lab_db';
const DB_VERSION = 1;
const STORE_KV = 'kv_store';
const WORKSPACE_KEY = 'workspace_v1';
export const CURRENT_SCHEMA_VERSION = 1;

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_KV)) {
        db.createObjectStore(STORE_KV);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Failed to open IndexedDB'));
  });
}

export function createInitialSnapshot(): WorkspaceSnapshot {
  const sample = INITIAL_SAMPLE_PRODUCTS[0];
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    products: INITIAL_SAMPLE_PRODUCTS,
    suppliers: INITIAL_SAMPLE_SUPPLIERS,
    competitors: INITIAL_SAMPLE_COMPETITORS,
    platforms: DEFAULT_PLATFORM_TEMPLATES,
    scenarios: buildDefaultScenarios({
      monthlyUnits: sample.estimatedMonthlyUnits,
      sellingPrice: sample.plannedPrice,
      procurementCost: sample.procurementPrice + sample.packagingCost,
      adCostPerUnit: sample.adCostPerUnit,
      returnRate: sample.returnRate,
      shippingPerUnit: sample.domesticShipping,
      platformFeeRate: sample.platformCommissionRate + sample.paymentFeeRate,
    }),
    fxRates: { ...DEFAULT_MANUAL_FX_RATES },
    scoringWeights: { ...DEFAULT_SCORING_WEIGHTS },
    recentCalcs: [
      {
        id: 'rc-demo-1',
        timestamp: new Date().toISOString(),
        productName: sample.name,
        calcType: 'profit',
        summary: '售价 ¥89 · 预估净利率 26.8%（示例初始化测算）',
        netMarginRate: 26.8,
        unitProfit: 23.85,
      },
    ],
  };
}

export async function loadWorkspace(): Promise<WorkspaceSnapshot> {
  try {
    const db = await openDb();
    return await new Promise<WorkspaceSnapshot>((resolve, reject) => {
      const tx = db.transaction(STORE_KV, 'readonly');
      const store = tx.objectStore(STORE_KV);
      const req = store.get(WORKSPACE_KEY);
      req.onsuccess = () => {
        if (req.result && typeof req.result === 'object') {
          resolve(normalizeSnapshot(req.result));
        } else {
          resolve(createInitialSnapshot());
        }
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    try {
      const raw = localStorage.getItem(WORKSPACE_KEY);
      if (raw) return normalizeSnapshot(JSON.parse(raw));
    } catch {
      // ignore fallback errors
    }
    return createInitialSnapshot();
  }
}

export async function saveWorkspace(snapshot: WorkspaceSnapshot): Promise<void> {
  const payload: WorkspaceSnapshot = {
    ...snapshot,
    schemaVersion: CURRENT_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
  };
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_KV, 'readwrite');
      const store = tx.objectStore(STORE_KV);
      const req = store.put(payload, WORKSPACE_KEY);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  } catch {
    try {
      localStorage.setItem(WORKSPACE_KEY, JSON.stringify(payload));
    } catch {
      // ignore quota error in fallback
    }
  }
}

export async function clearWorkspaceData(): Promise<WorkspaceSnapshot> {
  const empty: WorkspaceSnapshot = {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    products: [],
    suppliers: [],
    competitors: [],
    platforms: DEFAULT_PLATFORM_TEMPLATES,
    scenarios: buildDefaultScenarios({
      monthlyUnits: 200,
      sellingPrice: 99,
      procurementCost: 30,
      adCostPerUnit: 12,
      returnRate: 5,
      shippingPerUnit: 6,
      platformFeeRate: 6,
    }),
    fxRates: { ...DEFAULT_MANUAL_FX_RATES },
    scoringWeights: { ...DEFAULT_SCORING_WEIGHTS },
    recentCalcs: [],
  };
  await saveWorkspace(empty);
  return empty;
}

export function validateWorkspaceImport(raw: unknown): {
  valid: boolean;
  data?: WorkspaceSnapshot;
  error?: string;
} {
  if (!raw || typeof raw !== 'object') {
    return { valid: false, error: '导入文件不是合法的 JSON 对象。' };
  }
  const obj = raw as Partial<WorkspaceSnapshot>;
  if (!Array.isArray(obj.products)) {
    return { valid: false, error: '缺少必填字段 products（商品档案数组）。' };
  }
  if (obj.schemaVersion !== undefined && typeof obj.schemaVersion !== 'number') {
    return { valid: false, error: 'schemaVersion 格式不正确。' };
  }
  for (const p of obj.products) {
    if (!p || typeof p !== 'object' || typeof p.name !== 'string' || !p.id) {
      return { valid: false, error: '商品档案中存在缺少 id 或 name 的异常记录。' };
    }
  }
  return { valid: true, data: normalizeSnapshot(obj) };
}

function normalizeSnapshot(raw: Partial<WorkspaceSnapshot>): WorkspaceSnapshot {
  const base = createInitialSnapshot();
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    exportedAt: typeof raw.exportedAt === 'string' ? raw.exportedAt : new Date().toISOString(),
    products: Array.isArray(raw.products) ? (raw.products as ProductResearch[]) : base.products,
    suppliers: Array.isArray(raw.suppliers) ? (raw.suppliers as SupplierProfile[]) : [],
    competitors: Array.isArray(raw.competitors) ? (raw.competitors as CompetitorProfile[]) : [],
    platforms:
      Array.isArray(raw.platforms) && raw.platforms.length > 0
        ? (raw.platforms as PlatformTemplate[])
        : DEFAULT_PLATFORM_TEMPLATES,
    scenarios:
      Array.isArray(raw.scenarios) && raw.scenarios.length > 0
        ? (raw.scenarios as ScenarioConfig[])
        : base.scenarios,
    fxRates: {
      ...DEFAULT_MANUAL_FX_RATES,
      ...(raw.fxRates as Partial<Record<CurrencyCode, number>> | undefined),
    },
    scoringWeights: {
      ...DEFAULT_SCORING_WEIGHTS,
      ...(raw.scoringWeights as Partial<ScoringWeights> | undefined),
    },
    recentCalcs: Array.isArray(raw.recentCalcs)
      ? (raw.recentCalcs as RecentCalcRecord[]).slice(0, 30)
      : [],
  };
}

// 压缩商品图片至本地 DataURL，控制 IndexedDB 体积
export function compressImageFile(file: File, maxDimension = 640, quality = 0.72): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('读取图片失败'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('图片解码失败'));
      img.onload = () => {
        const ratio = Math.min(1, maxDimension / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * ratio));
        const height = Math.max(1, Math.round(img.height * ratio));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

function escapeCsvCell(val: string | number | boolean | undefined): string {
  const str = String(val ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

const CSV_HEADERS = [
  '商品名称',
  '商品编号',
  '商品类别',
  '目标平台',
  '目标市场',
  '采购单价',
  '最低起订量',
  '包装成本',
  '国内运费',
  '国际运费',
  '关税',
  '计划售价',
  '竞品售价',
  '平台佣金%',
  '支付费率%',
  '单件广告费',
  '退货率%',
  '仅退款率%',
  '预计月销量',
  '研究状态',
  '供应商',
  '标签',
  '个人备注',
];

export function exportProductsToCsv(products: ProductResearch[]): string {
  const rows = [
    CSV_HEADERS.join(','),
    ...products.map((p) =>
      [
        p.name,
        p.sku,
        p.category,
        p.targetPlatform,
        p.targetMarket,
        p.procurementPrice,
        p.moq,
        p.packagingCost,
        p.domesticShipping,
        p.internationalShipping,
        p.tariffCost,
        p.plannedPrice,
        p.competitorPrice,
        p.platformCommissionRate,
        p.paymentFeeRate,
        p.adCostPerUnit,
        p.returnRate,
        p.refundOnlyRate,
        p.estimatedMonthlyUnits,
        p.status,
        p.supplierName,
        p.tags.join('|'),
        p.notes,
      ]
        .map(escapeCsvCell)
        .join(','),
    ),
  ];
  return '\uFEFF' + rows.join('\n');
}

function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') {
        current += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        current += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

export function importProductsFromCsv(csvText: string): {
  products: ProductResearch[];
  errors: string[];
} {
  const cleaned = csvText.replace(/^\uFEFF/, '').trim();
  if (!cleaned) return { products: [], errors: ['CSV 文件为空。'] };

  const lines = cleaned.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length < 2) {
    return { products: [], errors: ['CSV 至少需要包含表头与 1 行商品数据。'] };
  }

  const products: ProductResearch[] = [];
  const errors: string[] = [];
  const today = new Date().toISOString().slice(0, 10);

  for (let i = 1; i < lines.length; i++) {
    const cols = parseCsvLine(lines[i]);
    const name = cols[0];
    if (!name) {
      errors.push(`第 ${i + 1} 行缺少商品名称，已跳过。`);
      continue;
    }
    const num = (idx: number, fallback = 0) => {
      const v = Number(cols[idx]);
      return Number.isFinite(v) && v >= 0 ? v : fallback;
    };
    const validPlatforms = [
      'xianyu',
      'taobao',
      'pdd',
      'jd',
      'douyin',
      'xiaohongshu',
      'amazon',
      'ebay',
      'tiktok_shop',
      'independent',
    ];
    const rawPlatform = cols[3] || 'taobao';
    const targetPlatform = (
      validPlatforms.includes(rawPlatform) ? rawPlatform : 'taobao'
    ) as ProductResearch['targetPlatform'];

    products.push({
      id: `prod-csv-${Date.now()}-${i}`,
      name,
      sku: cols[1] || `CSV-${i}`,
      category: cols[2] || '未分类',
      brand: '',
      supplierName: cols[20] || '',
      procurementUrl: '',
      competitorUrl: '',
      targetPlatform,
      targetMarket: cols[4] || '中国大陆',
      description: '',
      procurementPrice: num(5, 0),
      moq: num(6, 50),
      tierPrices: [],
      packagingCost: num(7, 2),
      domesticShipping: num(8, 5),
      internationalShipping: num(9, 0),
      tariffCost: num(10, 0),
      otherProcurementCost: 0,
      leadTimeDays: 10,
      plannedPrice: num(11, 0),
      competitorPrice: num(12, 0),
      platformCommissionRate: num(13, 5),
      paymentFeeRate: num(14, 0.6),
      adCostPerUnit: num(15, 0),
      storageCostPerUnit: 1,
      fulfillmentCostPerUnit: 0,
      afterSalesCostPerUnit: 1,
      returnRate: num(16, 5),
      refundOnlyRate: num(17, 1),
      estimatedMonthlyUnits: num(18, 100),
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
      nextAction: '检查 CSV 导入成本字段并补充竞品调研',
      tags: cols[21] ? cols[21].split('|').filter(Boolean) : ['CSV导入'],
      notes: cols[22] || '',
      source: 'CSV 批量导入',
      collectedAt: today,
      favorite: false,
      scores: {},
    });
  }

  return { products, errors };
}

export function triggerDownload(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
