export function safeNum(value: number | undefined | null, fallback = 0): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return fallback;
  }
  return value;
}

export function nonNegative(value: number | undefined | null): number {
  return Math.max(0, safeNum(value, 0));
}

export function clamp(value: number, min: number, max: number): number {
  const n = safeNum(value, min);
  return Math.min(max, Math.max(min, n));
}

export function safeDiv(numerator: number, denominator: number, fallback = 0): number {
  const num = safeNum(numerator, 0);
  const den = safeNum(denominator, 0);
  if (den === 0) return fallback;
  const res = num / den;
  return Number.isFinite(res) ? res : fallback;
}

export function round2(value: number): number {
  const n = safeNum(value, 0);
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export function round4(value: number): number {
  const n = safeNum(value, 0);
  return Math.round((n + Number.EPSILON) * 10000) / 10000;
}

export function formatMoney(value: number | null | undefined, symbol = '¥'): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return '—';
  }
  const abs = Math.abs(value);
  const formatted = abs.toLocaleString('zh-CN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return value < 0 ? `-${symbol}${formatted}` : `${symbol}${formatted}`;
}

export function formatPercent(value: number | null | undefined, digits = 1): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return '—';
  }
  return `${value.toFixed(digits)}%`;
}

export function formatInt(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return '—';
  }
  return Math.round(value).toLocaleString('zh-CN');
}
