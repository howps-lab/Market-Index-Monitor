export type TrackedSymbol = '^GSPC' | '^NDX' | 'GC=F' | 'BTC-USD';

export type AssetClass = 'index' | 'commodity' | 'crypto';

export interface DailyClosePoint {
  date: string; // YYYY-MM-DD in exchange timezone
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
  priceTimestamp: string; // ISO timestamp of latest market price
  latestMarketDate: string; // YYYY-MM-DD in exchange timezone
  previousClose: number | null;
  dayChange: number | null;
  dayChangePercent: number | null;
  allTimeHigh: number;
  allTimeHighDate: string; // YYYY-MM-DD
  pctFromAth: number;
  threeMonthLow: number;
  threeMonthLowDate: string; // YYYY-MM-DD
  pctFromThreeMonthLow: number;
  threeMonthLowPctFromAth: number;
  threeMonthWindowStart: string; // YYYY-MM-DD
  threeMonthWindowEnd: string; // YYYY-MM-DD
  completedDailyBarsCount: number;
  historyStartDate: string; // YYYY-MM-DD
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
  fetchedAt: string; // ISO timestamp of last successful upstream fetch
  source: string;
  cached: boolean;
  nextAllowedManualRefreshAt: string | null;
  rateLimited?: boolean;
}
