import type { CurrencyCode } from '../engine';

function formatAbsNumber(absVal: number, decimals: number): string {
  return absVal.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

/**
 * Formats monetary values in Millions with institutional accounting parentheses for negatives.
 * Examples:
 *  USD: "$142.5M" or "($12.4M)"
 *  EGP: "EGP 7,125.0M" or "(EGP 620.0M)"
 */
export function formatMoneyMillions(
  val: number,
  currency: CurrencyCode,
  decimals = 1
): string {
  const threshold = 0.5 * Math.pow(10, -decimals);
  if (!Number.isFinite(val) || Math.abs(val) < threshold) {
    const zero = formatAbsNumber(0, decimals);
    return currency === 'USD' ? `$${zero}M` : `EGP ${zero}M`;
  }
  const absStr = formatAbsNumber(Math.abs(val), decimals);
  const core = currency === 'USD' ? `$${absStr}M` : `EGP ${absStr}M`;
  return val < 0 ? `(${core})` : core;
}

/**
 * Formats per-share prices with currency symbol/code and accounting parentheses if negative.
 * Examples:
 *  USD: "$48.20" or "($3.15)"
 *  EGP: "EGP 2,410.00"
 */
export function formatSharePrice(
  val: number,
  currency: CurrencyCode,
  decimals = 2
): string {
  const threshold = 0.5 * Math.pow(10, -decimals);
  if (!Number.isFinite(val) || Math.abs(val) < threshold) {
    const zero = formatAbsNumber(0, decimals);
    return currency === 'USD' ? `$${zero}` : `EGP ${zero}`;
  }
  const absStr = formatAbsNumber(Math.abs(val), decimals);
  const core = currency === 'USD' ? `$${absStr}` : `EGP ${absStr}`;
  return val < 0 ? `(${core})` : core;
}

/**
 * Formats per-share prices ALWAYS prefixed with explicit ISO currency code ("USD 48.20" / "EGP 2,410.00").
 */
export function formatSharePriceWithCode(
  val: number,
  currency: CurrencyCode,
  decimals = 2
): string {
  const threshold = 0.5 * Math.pow(10, -decimals);
  if (!Number.isFinite(val) || Math.abs(val) < threshold) {
    return `${currency} ${formatAbsNumber(0, decimals)}`;
  }
  const absStr = formatAbsNumber(Math.abs(val), decimals);
  const core = `${currency} ${absStr}`;
  return val < 0 ? `(${core})` : core;
}

/**
 * Formats raw statement table cells in accounting format (parentheses for negative, clean zero).
 */
export function formatAccountingCell(
  val: number,
  decimals = 1
): { text: string; isNegative: boolean; isZero: boolean } {
  const threshold = 0.5 * Math.pow(10, -decimals);
  if (!Number.isFinite(val) || Math.abs(val) < threshold) {
    return {
      text: formatAbsNumber(0, decimals),
      isNegative: false,
      isZero: true,
    };
  }
  const absStr = formatAbsNumber(Math.abs(val), decimals);
  if (val < 0) {
    return {
      text: `(${absStr})`,
      isNegative: true,
      isZero: false,
    };
  }
  return {
    text: absStr,
    isNegative: false,
    isZero: false,
  };
}

/**
 * Formats decimal percentages (0.185 -> "18.5%"). Null returns "—".
 */
export function formatPct(val: number | null | undefined, decimals = 1): string {
  if (val === null || val === undefined || !Number.isFinite(val)) {
    return '—';
  }
  const pct = val * 100;
  const threshold = 0.5 * Math.pow(10, -decimals);
  if (Math.abs(pct) < threshold) {
    return `${(0).toFixed(decimals)}%`;
  }
  return `${pct.toFixed(decimals)}%`;
}

/**
 * Formats signed decimal percentages (0.185 -> "+18.5%", -0.062 -> "-6.2%").
 */
export function formatSignedPct(val: number, decimals = 1): string {
  if (!Number.isFinite(val)) {
    return '0.0%';
  }
  const pct = val * 100;
  const threshold = 0.5 * Math.pow(10, -decimals);
  if (Math.abs(pct) < threshold) {
    return `${(0).toFixed(decimals)}%`;
  }
  const sign = pct > 0 ? '+' : '';
  return `${sign}${pct.toFixed(decimals)}%`;
}

/**
 * Formats valuation multiples (14.5 -> "14.5x").
 */
export function formatMultiple(val: number, decimals = 1): string {
  if (!Number.isFinite(val)) return '0.0x';
  return `${val.toFixed(decimals)}x`;
}
