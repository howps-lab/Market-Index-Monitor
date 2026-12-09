import type { IncomingMessage, ServerResponse } from 'node:http';

export type TrackedSymbol = '^GSPC' | '^NDX' | 'GC=F' | 'BTC-USD';
export type AssetClass = 'index' | 'commodity' | 'crypto';

export interface DailyClosePoint {
  date: string;
  close: number;
}

export interface IndexMetricsSuccess {
  status: 'ok';
  symbol: TrackedSymbol;
  name: string;
  assetClass: AssetClass;
  currency: string;
  exchangeName: string;
  currentPrice: number;
  priceType: 'intraday' | 'close';
  priceStatusLabel: string;
  priceTimestamp: string;
  latestMarketDate: string;
  previousClose: number | null;
  dayChange: number | null;
  dayChangePercent: number | null;
  allTimeHigh: number;
  allTimeHighDate: string;
  pctFromAth: number;
  threeMonthLow: number;
  threeMonthLowDate: string;
  pctFromThreeMonthLow: number;
  threeMonthLowPctFromAth: number;
  threeMonthWindowStart: string;
  threeMonthWindowEnd: string;
  completedDailyBarsCount: number;
  historyStartDate: string;
  threeMonthSeries: DailyClosePoint[];
}

export interface IndexMetricsUnavailable {
  status: 'unavailable';
  symbol: TrackedSymbol;
  name: string;
  assetClass: AssetClass;
  error: string;
}

export type IndexMetrics = IndexMetricsSuccess | IndexMetricsUnavailable;

export interface MarketStatusInfo {
  isOpen: boolean;
  sessionPhase: 'regular' | 'pre' | 'post' | 'closed_weekend' | 'closed_holiday' | 'closed';
  label: string;
  detail: string;
  nyTimeFormatted: string;
  holidayName: string | null;
}

export interface MarketDashboardResponse {
  indices: IndexMetrics[];
  marketStatus: MarketStatusInfo;
  hasLiveAssets: boolean;
  fetchedAt: string;
  source: string;
  cached: boolean;
  nextAllowedManualRefreshAt: string | null;
  rateLimited?: boolean;
}

interface TrackedAssetConfig {
  symbol: TrackedSymbol;
  name: string;
  assetClass: AssetClass;
}

const TRACKED_ASSETS: readonly TrackedAssetConfig[] = [
  { symbol: '^GSPC', name: 'S&P 500', assetClass: 'index' },
  { symbol: '^NDX', name: 'Nasdaq 100', assetClass: 'index' },
  { symbol: 'GC=F', name: 'Gold', assetClass: 'commodity' },
  { symbol: 'BTC-USD', name: 'Bitcoin', assetClass: 'crypto' },
] as const;

// Official NYSE / NASDAQ full-day market holidays (2024–2028) in America/New_York YYYY-MM-DD format
const US_MARKET_HOLIDAYS: Record<string, string> = {
  // 2024
  '2024-01-01': "New Year's Day",
  '2024-01-15': 'Martin Luther King Jr. Day',
  '2024-02-19': "Washington's Birthday",
  '2024-03-29': 'Good Friday',
  '2024-05-27': 'Memorial Day',
  '2024-06-19': 'Juneteenth National Independence Day',
  '2024-07-04': 'Independence Day',
  '2024-09-02': 'Labor Day',
  '2024-11-28': 'Thanksgiving Day',
  '2024-12-25': 'Christmas Day',
  // 2025
  '2025-01-01': "New Year's Day",
  '2025-01-09': 'National Day of Mourning',
  '2025-01-20': 'Martin Luther King Jr. Day',
  '2025-02-17': "Washington's Birthday",
  '2025-04-18': 'Good Friday',
  '2025-05-26': 'Memorial Day',
  '2025-06-19': 'Juneteenth National Independence Day',
  '2025-07-04': 'Independence Day',
  '2025-09-01': 'Labor Day',
  '2025-11-27': 'Thanksgiving Day',
  '2025-12-25': 'Christmas Day',
  // 2026
  '2026-01-01': "New Year's Day",
  '2026-01-19': 'Martin Luther King Jr. Day',
  '2026-02-16': "Washington's Birthday",
  '2026-04-03': 'Good Friday',
  '2026-05-25': 'Memorial Day',
  '2026-06-19': 'Juneteenth National Independence Day',
  '2026-07-03': 'Independence Day (Observed)',
  '2026-09-07': 'Labor Day',
  '2026-11-26': 'Thanksgiving Day',
  '2026-12-25': 'Christmas Day',
  // 2027
  '2027-01-01': "New Year's Day",
  '2027-01-18': 'Martin Luther King Jr. Day',
  '2027-02-15': "Washington's Birthday",
  '2027-03-26': 'Good Friday',
  '2027-05-31': 'Memorial Day',
  '2027-06-18': 'Juneteenth National Independence Day (Observed)',
  '2027-07-05': 'Independence Day (Observed)',
  '2027-09-06': 'Labor Day',
  '2027-11-25': 'Thanksgiving Day',
  '2027-12-24': 'Christmas Day (Observed)',
  // 2028
  '2028-01-17': 'Martin Luther King Jr. Day',
  '2028-02-21': "Washington's Birthday",
  '2028-04-14': 'Good Friday',
  '2028-05-29': 'Memorial Day',
  '2028-06-19': 'Juneteenth National Independence Day',
  '2028-07-04': 'Independence Day',
  '2028-09-04': 'Labor Day',
  '2028-11-23': 'Thanksgiving Day',
  '2028-12-25': 'Christmas Day',
};

const YAHOO_CHART_HOSTS = [
  'https://query1.finance.yahoo.com/v8/finance/chart',
  'https://query2.finance.yahoo.com/v8/finance/chart',
] as const;

const BROWSER_HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  Accept: 'application/json, text/plain, */*',
  'Accept-Language': 'en-US,en;q=0.9',
  Origin: 'https://finance.yahoo.com',
  Referer: 'https://finance.yahoo.com/',
} as const;

const DEFAULT_CACHE_TTL_MS = (() => {
  const parsed = Number.parseInt(process.env.MARKET_CACHE_TTL_SECONDS ?? '30', 10);
  const clampedSec = Number.isFinite(parsed) ? Math.min(Math.max(parsed, 10), 300) : 30;
  return clampedSec * 1000;
})();

const MANUAL_REFRESH_COOLDOWN_MS = 10_000;
const FETCH_TIMEOUT_MS = 12_000;

interface YahooTradingPeriod {
  start?: number;
  end?: number;
  timezone?: string;
}

interface YahooChartMeta {
  currency?: string;
  symbol?: string;
  exchangeName?: string;
  exchangeTimezoneName?: string;
  regularMarketPrice?: number;
  regularMarketTime?: number;
  previousClose?: number;
  chartPreviousClose?: number;
  dataGranularity?: string;
  currentTradingPeriod?: {
    pre?: YahooTradingPeriod;
    regular?: YahooTradingPeriod;
    post?: YahooTradingPeriod;
  };
}

interface YahooChartResult {
  meta?: YahooChartMeta;
  timestamp?: number[];
  indicators?: {
    quote?: Array<{
      close?: Array<number | null>;
    }>;
  };
}

interface YahooChartResponse {
  chart?: {
    result?: YahooChartResult[] | null;
    error?: { code?: string; description?: string } | null;
  };
}

const nyDateFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/New_York',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

const utcDateFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'UTC',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

const nyPartsFormatter = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/New_York',
  weekday: 'short',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});

const nyReadableTimeFormatter = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/New_York',
  month: 'short',
  day: 'numeric',
  year: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
  timeZoneName: 'short',
});

function toNyDateString(epochMs: number): string {
  return nyDateFormatter.format(new Date(epochMs));
}

function toZoneDateString(epochMs: number, timeZone: string): string {
  if (timeZone === 'UTC') {
    return utcDateFormatter.format(new Date(epochMs));
  }
  if (timeZone === 'America/New_York') {
    return nyDateFormatter.format(new Date(epochMs));
  }
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date(epochMs));
  } catch {
    return nyDateFormatter.format(new Date(epochMs));
  }
}

function getNyClock(nowMs: number) {
  const parts = nyPartsFormatter.formatToParts(new Date(nowMs));
  const lookup = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  const hour = Number.parseInt(lookup.hour ?? '0', 10) % 24;
  const minute = Number.parseInt(lookup.minute ?? '0', 10);
  const weekday = lookup.weekday ?? 'Mon';
  const dateStr = `${lookup.year}-${lookup.month}-${lookup.day}`;
  return {
    dateStr,
    weekday,
    minutesSinceMidnight: hour * 60 + minute,
    formatted: nyReadableTimeFormatter.format(new Date(nowMs)),
  };
}

export function computeUsMarketStatus(
  nowMs: number,
  regularPeriod?: YahooTradingPeriod
): MarketStatusInfo {
  const clock = getNyClock(nowMs);
  const nowSec = Math.floor(nowMs / 1000);
  const holidayName = US_MARKET_HOLIDAYS[clock.dateStr] ?? null;

  if (clock.weekday === 'Sat' || clock.weekday === 'Sun') {
    return {
      isOpen: false,
      sessionPhase: 'closed_weekend',
      label: 'US Market Closed',
      detail: 'Weekend · Displaying latest official closing prices',
      nyTimeFormatted: clock.formatted,
      holidayName: null,
    };
  }

  if (holidayName) {
    return {
      isOpen: false,
      sessionPhase: 'closed_holiday',
      label: 'US Market Closed',
      detail: `${holidayName} · Displaying latest official closing prices`,
      nyTimeFormatted: clock.formatted,
      holidayName,
    };
  }

  if (
    regularPeriod &&
    typeof regularPeriod.start === 'number' &&
    typeof regularPeriod.end === 'number' &&
    Number.isFinite(regularPeriod.start) &&
    Number.isFinite(regularPeriod.end) &&
    toNyDateString(regularPeriod.start * 1000) === clock.dateStr
  ) {
    if (nowSec >= regularPeriod.start && nowSec < regularPeriod.end) {
      return {
        isOpen: true,
        sessionPhase: 'regular',
        label: 'US Market Open',
        detail: 'Regular Session (9:30 AM – 4:00 PM ET) · Auto-refresh every 60s',
        nyTimeFormatted: clock.formatted,
        holidayName: null,
      };
    }
    if (nowSec < regularPeriod.start) {
      return {
        isOpen: false,
        sessionPhase: 'pre',
        label: 'US Market Closed',
        detail: 'Pre-Market · Regular session opens at 9:30 AM ET',
        nyTimeFormatted: clock.formatted,
        holidayName: null,
      };
    }
    return {
      isOpen: false,
      sessionPhase: 'post',
      label: 'US Market Closed',
      detail: 'After-Hours · Displaying latest official closing prices',
      nyTimeFormatted: clock.formatted,
      holidayName: null,
    };
  }

  const marketOpenMinutes = 9 * 60 + 30;
  const marketCloseMinutes = 16 * 60;

  if (clock.minutesSinceMidnight >= marketOpenMinutes && clock.minutesSinceMidnight < marketCloseMinutes) {
    return {
      isOpen: true,
      sessionPhase: 'regular',
      label: 'US Market Open',
      detail: 'Regular Session (9:30 AM – 4:00 PM ET) · Auto-refresh every 60s',
      nyTimeFormatted: clock.formatted,
      holidayName: null,
    };
  }

  if (clock.minutesSinceMidnight < marketOpenMinutes) {
    return {
      isOpen: false,
      sessionPhase: 'pre',
      label: 'US Market Closed',
      detail: 'Pre-Market · Regular session opens at 9:30 AM ET',
      nyTimeFormatted: clock.formatted,
      holidayName: null,
    };
  }

  return {
    isOpen: false,
    sessionPhase: 'post',
    label: 'US Market Closed',
    detail: 'After-Hours · Displaying latest official closing prices',
    nyTimeFormatted: clock.formatted,
    holidayName: null,
  };
}

function subtractThreeCalendarMonths(isoDate: string): string {
  const [year, month, day] = isoDate.split('-').map(Number);
  let targetYear = year;
  let targetMonth = month - 3;
  if (targetMonth <= 0) {
    targetMonth += 12;
    targetYear -= 1;
  }
  const daysInTargetMonth = new Date(Date.UTC(targetYear, targetMonth, 0)).getUTCDate();
  const clampedDay = Math.min(day, daysInTargetMonth);
  return `${targetYear}-${String(targetMonth).padStart(2, '0')}-${String(clampedDay).padStart(2, '0')}`;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchYahooChart(symbol: TrackedSymbol, nowSec: number): Promise<YahooChartResult> {
  let lastError: Error | null = null;
  const maxAttemptsPerHost = 2;

  for (let attempt = 0; attempt < maxAttemptsPerHost; attempt += 1) {
    const hosts = attempt === 0 ? YAHOO_CHART_HOSTS : [...YAHOO_CHART_HOSTS].reverse();

    for (const host of hosts) {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
      try {
        const url = `${host}/${encodeURIComponent(symbol)}?period1=0&period2=${nowSec}&interval=1d&includePrePost=false`;
        const response = await fetch(url, {
          method: 'GET',
          signal: controller.signal,
          headers: BROWSER_HEADERS,
        });

        if (!response.ok) {
          throw new Error(`Upstream provider returned HTTP ${response.status}`);
        }

        const payload = (await response.json()) as YahooChartResponse;
        if (payload.chart?.error) {
          throw new Error(payload.chart.error.description || payload.chart.error.code || 'Provider error');
        }

        const result = payload.chart?.result?.[0];
        if (!result || !result.meta) {
          throw new Error('Provider returned an empty chart payload');
        }

        return result;
      } catch (err) {
        lastError = err instanceof Error ? err : new Error('Unknown upstream fetch error');
      } finally {
        clearTimeout(timeout);
      }
    }

    if (attempt < maxAttemptsPerHost - 1) {
      await delay(400 * (attempt + 1));
    }
  }

  throw lastError ?? new Error('Unable to reach financial data provider');
}

function buildIndexMetrics(
  config: TrackedAssetConfig,
  chart: YahooChartResult,
  nowMs: number
): { metrics: IndexMetrics; regularPeriod?: YahooTradingPeriod } {
  const meta = chart.meta;
  const timestamps = chart.timestamp;
  const closes = chart.indicators?.quote?.[0]?.close;
  const regularPeriod = meta?.currentTradingPeriod?.regular;

  if (!meta || !Array.isArray(timestamps) || !Array.isArray(closes) || timestamps.length === 0) {
    return {
      metrics: {
        status: 'unavailable',
        symbol: config.symbol,
        name: config.name,
        assetClass: config.assetClass,
        error: 'Historical daily closing data was not returned by the market feed.',
      },
      regularPeriod,
    };
  }

  if (meta.dataGranularity && meta.dataGranularity !== '1d') {
    return {
      metrics: {
        status: 'unavailable',
        symbol: config.symbol,
        name: config.name,
        assetClass: config.assetClass,
        error: `Expected daily candle granularity (1d), received ${meta.dataGranularity}.`,
      },
      regularPeriod,
    };
  }

  const exchangeTimeZone =
    config.assetClass === 'crypto'
      ? 'UTC'
      : meta.exchangeTimezoneName || 'America/New_York';

  const nowSec = Math.floor(nowMs / 1000);
  const usEquityMarketStatus = computeUsMarketStatus(nowMs, regularPeriod);
  const todayInZone = toZoneDateString(nowMs, exchangeTimeZone);

  let isAssetLive = false;
  if (config.assetClass === 'crypto') {
    isAssetLive = true;
  } else if (config.assetClass === 'commodity') {
    if (
      regularPeriod &&
      typeof regularPeriod.start === 'number' &&
      typeof regularPeriod.end === 'number' &&
      Number.isFinite(regularPeriod.start) &&
      Number.isFinite(regularPeriod.end)
    ) {
      isAssetLive = nowSec >= regularPeriod.start && nowSec < regularPeriod.end;
    } else {
      isAssetLive = usEquityMarketStatus.isOpen;
    }
  } else {
    isAssetLive = usEquityMarketStatus.isOpen;
  }

  let incompleteSessionDate: string | null = null;
  if (config.assetClass === 'crypto') {
    incompleteSessionDate = todayInZone;
  } else if (
    regularPeriod &&
    typeof regularPeriod.start === 'number' &&
    typeof regularPeriod.end === 'number' &&
    nowSec < regularPeriod.end
  ) {
    incompleteSessionDate = toZoneDateString(regularPeriod.start * 1000, exchangeTimeZone);
  } else if (isAssetLive || (config.assetClass === 'index' && usEquityMarketStatus.sessionPhase === 'pre')) {
    incompleteSessionDate = todayInZone;
  }

  const completedByDate = new Map<string, number>();
  const len = Math.min(timestamps.length, closes.length);

  for (let i = 0; i < len; i += 1) {
    const ts = timestamps[i];
    const closeVal = closes[i];

    if (typeof ts !== 'number' || !Number.isFinite(ts)) continue;
    if (typeof closeVal !== 'number' || !Number.isFinite(closeVal) || closeVal <= 0) continue;

    const dateInZone = toZoneDateString(ts * 1000, exchangeTimeZone);

    if (incompleteSessionDate && dateInZone >= incompleteSessionDate) {
      continue;
    }

    completedByDate.set(dateInZone, closeVal);
  }

  const completedCandles: DailyClosePoint[] = Array.from(completedByDate.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([date, close]) => ({ date, close }));

  if (completedCandles.length === 0) {
    return {
      metrics: {
        status: 'unavailable',
        symbol: config.symbol,
        name: config.name,
        assetClass: config.assetClass,
        error: 'No completed daily closing prices available for historical calculation.',
      },
      regularPeriod,
    };
  }

  const latestCompletedCandle = completedCandles[completedCandles.length - 1];
  const hasValidRegularMarketPrice =
    typeof meta.regularMarketPrice === 'number' &&
    Number.isFinite(meta.regularMarketPrice) &&
    meta.regularMarketPrice > 0;

  let currentPrice: number;
  let priceType: 'intraday' | 'close';
  let priceStatusLabel: string;
  let latestMarketDate: string;
  let priceTimestamp: string;
  let previousClose: number | null = null;

  if (isAssetLive) {
    if (!hasValidRegularMarketPrice) {
      return {
        metrics: {
          status: 'unavailable',
          symbol: config.symbol,
          name: config.name,
          assetClass: config.assetClass,
          error: 'Live market quote is currently unavailable from the market feed.',
        },
        regularPeriod,
      };
    }
    currentPrice = meta.regularMarketPrice!;
    priceType = 'intraday';
    priceStatusLabel =
      config.assetClass === 'crypto'
        ? '24/7 Live'
        : config.assetClass === 'commodity'
          ? 'Live Futures'
          : 'Intraday Price';
    const quoteMs =
      typeof meta.regularMarketTime === 'number' && Number.isFinite(meta.regularMarketTime)
        ? meta.regularMarketTime * 1000
        : nowMs;
    priceTimestamp = new Date(quoteMs).toISOString();
    latestMarketDate = toZoneDateString(quoteMs, exchangeTimeZone);
    previousClose = latestCompletedCandle.close;
  } else {
    currentPrice = hasValidRegularMarketPrice ? meta.regularMarketPrice! : latestCompletedCandle.close;
    priceType = 'close';
    priceStatusLabel = 'Official Close';
    const quoteMs =
      typeof meta.regularMarketTime === 'number' && Number.isFinite(meta.regularMarketTime)
        ? meta.regularMarketTime * 1000
        : nowMs;
    priceTimestamp = new Date(quoteMs).toISOString();
    latestMarketDate = latestCompletedCandle.date;
    previousClose =
      completedCandles.length >= 2 ? completedCandles[completedCandles.length - 2].close : null;
  }

  let allTimeHigh = -Infinity;
  let allTimeHighDate = completedCandles[0].date;
  for (const bar of completedCandles) {
    if (bar.close > allTimeHigh) {
      allTimeHigh = bar.close;
      allTimeHighDate = bar.date;
    }
  }

  const threeMonthWindowEnd = latestMarketDate;
  const threeMonthWindowStart = subtractThreeCalendarMonths(threeMonthWindowEnd);
  const threeMonthSeries = completedCandles.filter(
    (bar) => bar.date >= threeMonthWindowStart && bar.date <= threeMonthWindowEnd
  );

  if (threeMonthSeries.length === 0) {
    return {
      metrics: {
        status: 'unavailable',
        symbol: config.symbol,
        name: config.name,
        assetClass: config.assetClass,
        error: 'Insufficient completed daily closes in the rolling 3-month window.',
      },
      regularPeriod,
    };
  }

  let threeMonthLow = Infinity;
  let threeMonthLowDate = threeMonthSeries[0].date;
  for (const bar of threeMonthSeries) {
    if (bar.close < threeMonthLow) {
      threeMonthLow = bar.close;
      threeMonthLowDate = bar.date;
    }
  }

  const pctFromAth = (currentPrice / allTimeHigh - 1) * 100;
  const pctFromThreeMonthLow = (currentPrice / threeMonthLow - 1) * 100;
  const threeMonthLowPctFromAth = (threeMonthLow / allTimeHigh - 1) * 100;

  const dayChange = previousClose != null ? currentPrice - previousClose : null;
  const dayChangePercent =
    previousClose != null && previousClose > 0 ? (currentPrice / previousClose - 1) * 100 : null;

  return {
    metrics: {
      status: 'ok',
      symbol: config.symbol,
      name: config.name,
      assetClass: config.assetClass,
      currency: meta.currency || 'USD',
      exchangeName: meta.exchangeName || 'US',
      currentPrice,
      priceType,
      priceStatusLabel,
      priceTimestamp,
      latestMarketDate,
      previousClose,
      dayChange,
      dayChangePercent,
      allTimeHigh,
      allTimeHighDate,
      pctFromAth,
      threeMonthLow,
      threeMonthLowDate,
      pctFromThreeMonthLow,
      threeMonthLowPctFromAth,
      threeMonthWindowStart,
      threeMonthWindowEnd,
      completedDailyBarsCount: completedCandles.length,
      historyStartDate: completedCandles[0].date,
      threeMonthSeries,
    },
    regularPeriod: config.assetClass === 'index' ? regularPeriod : undefined,
  };
}

interface CacheEntry {
  data: MarketDashboardResponse;
  storedAtMs: number;
  regularPeriod?: YahooTradingPeriod;
}

let cacheEntry: CacheEntry | null = null;
let inFlightFetch: Promise<MarketDashboardResponse> | null = null;
let lastManualRefreshMs = 0;

async function fetchFreshDashboard(): Promise<MarketDashboardResponse> {
  const nowMs = Date.now();
  const nowSec = Math.floor(nowMs / 1000);

  const settled = await Promise.allSettled(
    TRACKED_ASSETS.map(async (config) => {
      const chart = await fetchYahooChart(config.symbol, nowSec);
      return buildIndexMetrics(config, chart, nowMs);
    })
  );

  let referenceRegularPeriod: YahooTradingPeriod | undefined;
  const indices: IndexMetrics[] = settled.map((outcome, idx) => {
    const config = TRACKED_ASSETS[idx];
    if (outcome.status === 'fulfilled') {
      if (!referenceRegularPeriod && outcome.value.regularPeriod) {
        referenceRegularPeriod = outcome.value.regularPeriod;
      }
      return outcome.value.metrics;
    }
    return {
      status: 'unavailable',
      symbol: config.symbol,
      name: config.name,
      assetClass: config.assetClass,
      error: outcome.reason instanceof Error ? outcome.reason.message : 'Unable to retrieve market data',
    };
  });

  const marketStatus = computeUsMarketStatus(nowMs, referenceRegularPeriod);
  const hasLiveAssets =
    marketStatus.isOpen ||
    indices.some((item) => item.status === 'ok' && item.priceType === 'intraday');
  const fetchedAt = new Date(nowMs).toISOString();

  const response: MarketDashboardResponse = {
    indices,
    marketStatus,
    hasLiveAssets,
    fetchedAt,
    source: 'Yahoo Finance Daily Historical & Market Data',
    cached: false,
    nextAllowedManualRefreshAt: new Date(nowMs + MANUAL_REFRESH_COOLDOWN_MS).toISOString(),
  };

  if (indices.some((item) => item.status === 'ok')) {
    cacheEntry = { data: response, storedAtMs: nowMs, regularPeriod: referenceRegularPeriod };
  }

  return response;
}

export async function getMarketDashboard(
  options: { forceRefresh?: boolean } = {}
): Promise<MarketDashboardResponse> {
  const nowMs = Date.now();
  const { forceRefresh = false } = options;

  if (forceRefresh) {
    const elapsedSinceManual = nowMs - lastManualRefreshMs;
    if (cacheEntry && elapsedSinceManual < MANUAL_REFRESH_COOLDOWN_MS) {
      return {
        ...cacheEntry.data,
        marketStatus: computeUsMarketStatus(nowMs, cacheEntry.regularPeriod),
        cached: true,
        rateLimited: true,
        nextAllowedManualRefreshAt: new Date(lastManualRefreshMs + MANUAL_REFRESH_COOLDOWN_MS).toISOString(),
      };
    }
    lastManualRefreshMs = nowMs;
  } else if (cacheEntry && nowMs - cacheEntry.storedAtMs < DEFAULT_CACHE_TTL_MS) {
    return {
      ...cacheEntry.data,
      marketStatus: computeUsMarketStatus(nowMs, cacheEntry.regularPeriod),
      cached: true,
      rateLimited: false,
    };
  }

  if (!inFlightFetch) {
    inFlightFetch = fetchFreshDashboard().finally(() => {
      inFlightFetch = null;
    });
  }

  return inFlightFetch;
}

// Vercel Serverless Function entrypoint (zero relative imports for strict Node ESM compatibility)
export default async function handler(req: IncomingMessage, res: ServerResponse) {
  try {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('Content-Type', 'application/json; charset=utf-8');

    if (req.method && req.method !== 'GET') {
      res.statusCode = 405;
      res.setHeader('Allow', 'GET');
      res.end(JSON.stringify({ error: 'Method not allowed.' }));
      return;
    }

    let forceRefresh = false;
    try {
      const parsed = new URL(req.url ?? '/api/market-indices', 'http://localhost');
      const forceParam = parsed.searchParams.get('force');
      forceRefresh = forceParam === '1' || forceParam === 'true';
    } catch {
      forceRefresh = false;
    }

    const payload = await getMarketDashboard({ forceRefresh });
    if (forceRefresh) {
      res.setHeader('Cache-Control', 'no-store');
    } else {
      res.setHeader('Cache-Control', 'public, s-maxage=30, stale-while-revalidate=60');
    }
    res.statusCode = 200;
    res.end(JSON.stringify(payload));
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Unable to retrieve live market index data.';
    res.setHeader('Cache-Control', 'no-store');
    res.statusCode = 502;
    res.end(JSON.stringify({ error: message }));
  }
}
