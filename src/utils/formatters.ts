import type { AssetClass } from '../types/market';

const priceFormatter = new Intl.NumberFormat('en-US', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const dateDisplayFormatter = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
  timeZone: 'UTC',
});

const shortDateFormatter = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  timeZone: 'UTC',
});

const timestampFormatter = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
  second: '2-digit',
  timeZoneName: 'short',
});

export function formatIndexPrice(value: number): string {
  return priceFormatter.format(value);
}

export function formatAssetPrice(value: number, assetClass: AssetClass = 'index'): string {
  const formatted = priceFormatter.format(value);
  return assetClass === 'index' ? formatted : `$${formatted}`;
}

export function formatSignedPercent(value: number): string {
  const fixed = Math.abs(value).toFixed(2);
  if (Math.abs(value) < 0.0005) {
    return '0.00%';
  }
  return value > 0 ? `+${fixed}%` : `-${fixed}%`;
}

export function formatSignedPoints(value: number): string {
  const formatted = priceFormatter.format(Math.abs(value));
  if (Math.abs(value) < 0.005) {
    return '0.00';
  }
  return value > 0 ? `+${formatted}` : `-${formatted}`;
}

export function formatSignedDelta(value: number, assetClass: AssetClass = 'index'): string {
  const formatted = priceFormatter.format(Math.abs(value));
  const prefix = assetClass === 'index' ? '' : '$';
  const suffix = assetClass === 'index' ? ' pts' : '';
  if (Math.abs(value) < 0.005) {
    return `${prefix}0.00${suffix}`;
  }
  return value > 0 ? `+${prefix}${formatted}${suffix}` : `-${prefix}${formatted}${suffix}`;
}

export function formatCalendarDate(isoDate: string): string {
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) {
    return isoDate;
  }
  const utcDate = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
  return dateDisplayFormatter.format(utcDate);
}

export function formatShortCalendarDate(isoDate: string): string {
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) {
    return isoDate;
  }
  const utcDate = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
  return shortDateFormatter.format(utcDate);
}

export function formatLastUpdated(isoTimestamp: string): string {
  const d = new Date(isoTimestamp);
  if (Number.isNaN(d.getTime())) {
    return 'Unavailable';
  }
  return timestampFormatter.format(d);
}
