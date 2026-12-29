import { describe, expect, it } from 'vitest';
import { KNOWLEDGE_ITEMS, KNOWLEDGE_TOPICS } from '../../data/knowledge';
import {
  cloneCaseToProduct,
  INDUSTRY_CASE_CATEGORIES,
  INDUSTRY_CASES,
} from '../../data/cases';
import { DEFAULT_PLATFORM_TEMPLATES } from '../../data/platforms';
import {
  createInitialSnapshot,
  exportProductsToCsv,
  importProductsFromCsv,
  validateWorkspaceImport,
} from '../../db/storage';

describe('Knowledge, Cases, Platforms & Import/Export Integrity', () => {
  it('provides at least 100 complete knowledge items covering all 20 required topics', () => {
    expect(KNOWLEDGE_TOPICS).toHaveLength(20);
    expect(KNOWLEDGE_ITEMS.length).toBeGreaterThanOrEqual(100);
    const topicSet = new Set(KNOWLEDGE_ITEMS.map((k) => k.topicName));
    for (const topic of KNOWLEDGE_TOPICS) {
      expect(topicSet.has(topic)).toBe(true);
    }
    for (const item of KNOWLEDGE_ITEMS) {
      expect(item.explanation.length).toBeGreaterThan(20);
      expect(item.exampleCase.length).toBeGreaterThan(10);
      expect(item.actionSteps.length).toBeGreaterThanOrEqual(3);
      expect(item.commonMistakes.length).toBeGreaterThanOrEqual(2);
    }
  });

  it('provides at least 50 fictional simulation cases covering all 15 categories', () => {
    expect(INDUSTRY_CASE_CATEGORIES).toHaveLength(15);
    expect(INDUSTRY_CASES.length).toBeGreaterThanOrEqual(50);
    const catSet = new Set(INDUSTRY_CASES.map((c) => c.category));
    for (const cat of INDUSTRY_CASE_CATEGORIES) {
      expect(catSet.has(cat)).toBe(true);
    }
    for (const item of INDUSTRY_CASES) {
      expect(item.isSimulationData).toBe(true);
      expect(item.sellingPrice).toBeGreaterThan(0);
    }
    const cloned = cloneCaseToProduct(INDUSTRY_CASES[0]);
    expect(cloned.name).toContain(INDUSTRY_CASES[0].name);
    expect(cloned.plannedPrice).toBe(INDUSTRY_CASES[0].sellingPrice);
  });

  it('provides 10 editable platform templates with official URLs', () => {
    expect(DEFAULT_PLATFORM_TEMPLATES).toHaveLength(10);
    for (const tpl of DEFAULT_PLATFORM_TEMPLATES) {
      expect(tpl.officialDocUrl.startsWith('https://')).toBe(true);
      expect(tpl.updatedAt.length).toBeGreaterThanOrEqual(8);
    }
  });

  it('supports CSV export/import roundtrip and validates JSON workspace restore', () => {
    const snap = createInitialSnapshot();
    const csv = exportProductsToCsv(snap.products);
    const imported = importProductsFromCsv(csv);
    expect(imported.errors).toHaveLength(0);
    expect(imported.products).toHaveLength(snap.products.length);
    expect(imported.products[0].name).toBe(snap.products[0].name);
    expect(imported.products[0].plannedPrice).toBe(snap.products[0].plannedPrice);

    const validCheck = validateWorkspaceImport(snap);
    expect(validCheck.valid).toBe(true);

    const invalidCheck = validateWorkspaceImport({ foo: 'bar' });
    expect(invalidCheck.valid).toBe(false);
  });
});
