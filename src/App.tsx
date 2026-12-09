import { useCallback, useEffect, useRef, useState } from 'react';
import { AlertCircle, Clock, RefreshCw } from 'lucide-react';
import { IndexComparisonTable } from './components/IndexComparisonTable';
import { IndexTrajectoryPanel } from './components/IndexTrajectoryPanel';
import { MethodologySection } from './components/MethodologySection';
import type { MarketDashboardResponse, TrackedSymbol } from './types/market';
import { formatLastUpdated } from './utils/formatters';

const AUTO_REFRESH_SECONDS = 60;

export default function App() {
  const [data, setData] = useState<MarketDashboardResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [selectedSymbol, setSelectedSymbol] = useState<TrackedSymbol | null>(null);
  const [secondsUntilRefresh, setSecondsUntilRefresh] = useState<number>(AUTO_REFRESH_SECONDS);

  const isFetchingRef = useRef<boolean>(false);

  const fetchMarketData = useCallback(async (forceRefresh = false) => {
    if (isFetchingRef.current) return;
    isFetchingRef.current = true;

    if (forceRefresh) {
      setRefreshing(true);
      setNotice(null);
    }

    try {
      const endpoint = forceRefresh ? '/api/market-indices?force=1' : '/api/market-indices';
      const response = await fetch(endpoint, {
        method: 'GET',
        headers: { Accept: 'application/json' },
      });

      const body = await response.json().catch(() => null);

      if (!response.ok) {
        const message =
          body && typeof body.error === 'string'
            ? body.error
            : `Market data request failed (HTTP ${response.status}).`;
        throw new Error(message);
      }

      const payload = body as MarketDashboardResponse;
      setData(payload);
      setError(null);
      setSecondsUntilRefresh(AUTO_REFRESH_SECONDS);

      if (forceRefresh && payload.rateLimited) {
        setNotice('Showing latest cached snapshot to respect market feed rate limits. Retry in a few seconds.');
      } else {
        setNotice(null);
      }
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Unable to retrieve live market index data.';
      setError(message);
    } finally {
      setLoading(false);
      setRefreshing(false);
      isFetchingRef.current = false;
    }
  }, []);

  // Initial data load
  useEffect(() => {
    void fetchMarketData(false);
  }, [fetchMarketData]);

  // Automatic 60-second refresh during US market hours or while 24/7 / futures markets are live
  const isMarketOpen = data?.marketStatus.isOpen ?? false;
  const shouldAutoRefresh = isMarketOpen || (data?.hasLiveAssets ?? false);

  useEffect(() => {
    if (!shouldAutoRefresh) {
      setSecondsUntilRefresh(AUTO_REFRESH_SECONDS);
      return;
    }

    const countdownInterval = window.setInterval(() => {
      setSecondsUntilRefresh((prev) => {
        if (prev <= 1) {
          void fetchMarketData(false);
          return AUTO_REFRESH_SECONDS;
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(countdownInterval);
  }, [shouldAutoRefresh, fetchMarketData]);

  const indices = data?.indices ?? [];
  const marketStatus = data?.marketStatus ?? null;

  return (
    <div className="min-h-screen bg-[#0B0F17] text-[#E6EDF3] flex flex-col">
      {/* Top Bar Contract: Single-line Wordmark — Concise Nav Links — Single Primary Action */}
      <header className="sticky top-0 z-30 bg-[#0B0F17]/95 backdrop-blur-sm border-b border-white/[0.08]">
        <div className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          <a
            href="#overview"
            className="text-base sm:text-lg font-semibold tracking-tight text-white whitespace-nowrap shrink-0"
          >
            Index Monitor
          </a>

          <nav
            aria-label="Primary sections"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-400"
          >
            <a
              href="#overview"
              className="hover:text-white transition-colors duration-150 whitespace-nowrap shrink-0"
            >
              Overview
            </a>
            <a
              href="#trajectories"
              className="hover:text-white transition-colors duration-150 whitespace-nowrap shrink-0"
            >
              3-Month Charts
            </a>
            <a
              href="#methodology"
              className="hover:text-white transition-colors duration-150 whitespace-nowrap shrink-0"
            >
              Methodology
            </a>
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => void fetchMarketData(true)}
              disabled={refreshing || loading}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 min-h-[40px] text-xs sm:text-sm font-medium text-white bg-blue-600 hover:bg-blue-500 disabled:opacity-60 disabled:cursor-not-allowed rounded-lg transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0B0F17]"
            >
              <RefreshCw
                className={`w-4 h-4 shrink-0 ${refreshing ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>{refreshing ? 'Refreshing…' : 'Refresh Data'}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Market Session & Update Metadata Strip (Unboxed Clean Typography) */}
      <div className="border-b border-white/[0.06] bg-[#0D121C]">
        <div className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 py-3 flex flex-col lg:flex-row lg:items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
            {marketStatus ? (
              <>
                <span
                  className={`font-semibold ${
                    marketStatus.isOpen ? 'text-emerald-400' : 'text-slate-200'
                  }`}
                >
                  {marketStatus.label}
                </span>
                <span aria-hidden="true" className="text-slate-600">·</span>
                <span className="text-slate-400">{marketStatus.detail}</span>
                <span aria-hidden="true" className="text-slate-600 hidden sm:inline">·</span>
                <span className="font-mono tabular-nums text-slate-400 hidden sm:inline">
                  {marketStatus.nyTimeFormatted}
                </span>
              </>
            ) : (
              <span className="text-slate-400">Checking US market session status…</span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-slate-400 font-mono tabular-nums">
            <span className="inline-flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-slate-500 shrink-0" aria-hidden="true" />
              <span>
                Last updated: {data?.fetchedAt ? formatLastUpdated(data.fetchedAt) : '—'}
              </span>
            </span>
            {marketStatus && (
              <>
                <span aria-hidden="true" className="text-slate-600">·</span>
                <span>
                  {marketStatus.isOpen
                    ? `Next auto-refresh in ${secondsUntilRefresh}s`
                    : shouldAutoRefresh
                      ? `Live Gold/BTC refresh in ${secondsUntilRefresh}s`
                      : 'Auto-refresh paused (markets closed)'}
                </span>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Main Content */}
      <main id="overview" className="flex-1 max-w-[1320px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-10">
        {/* Error Banner (Never fabricates data) */}
        {error && (
          <div
            role="alert"
            className="bg-rose-950/40 border border-rose-500/30 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <div className="flex items-start gap-3 text-sm text-rose-200">
              <AlertCircle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <p className="font-medium text-rose-100">Unable to retrieve latest market data</p>
                <p className="text-xs text-rose-300/90 mt-0.5">{error}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void fetchMarketData(true)}
              className="px-3.5 py-2 text-xs font-medium text-rose-100 bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/30 rounded-lg transition-colors whitespace-nowrap shrink-0 self-start sm:self-center"
            >
              Try Again
            </button>
          </div>
        )}

        {/* Rate-Limit Notice */}
        {notice && !error && (
          <div
            role="status"
            className="bg-amber-950/30 border border-amber-500/25 rounded-xl px-4 py-3 text-xs text-amber-200"
          >
            {notice}
          </div>
        )}

        {/* Primary 6-Column Financial Index Table */}
        <IndexComparisonTable
          indices={indices}
          loading={loading}
          selectedSymbol={selectedSymbol}
          onSelectSymbol={(symbol) =>
            setSelectedSymbol((prev) => (prev === symbol ? null : symbol))
          }
        />

        {/* Side-by-Side 3-Month Historical Trajectories & Range Gauges */}
        <section id="trajectories" aria-labelledby="trajectories-heading" className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
            <div>
              <h2
                id="trajectories-heading"
                className="text-lg font-semibold tracking-tight text-slate-50"
              >
                3-Month Historical Trajectory &amp; Range Position
              </h2>
              <p className="text-sm text-slate-400 mt-0.5">
                Hover or scrub any trading day to inspect completed daily closes against all-time highs and rolling 3-month lows.
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-0.5 bg-amber-300 inline-block" aria-hidden="true" />
                All-Time High
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-0.5 bg-sky-300 inline-block" aria-hidden="true" />
                3-Month Low
              </span>
            </div>
          </div>

          {loading && indices.length === 0 ? (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {[0, 1, 2, 3].map((idx) => (
                <div
                  key={idx}
                  className="bg-[#111722] border border-white/[0.08] rounded-xl p-6 space-y-5"
                >
                  <div className="h-5 w-40 bg-white/[0.06] rounded animate-pulse" />
                  <div className="h-2 w-full bg-white/[0.05] rounded-full animate-pulse" />
                  <div className="h-52 w-full bg-white/[0.04] rounded-lg animate-pulse" />
                </div>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
              {indices.map((index) => (
                <IndexTrajectoryPanel
                  key={index.symbol}
                  index={index}
                  highlighted={selectedSymbol === index.symbol}
                />
              ))}
            </div>
          )}
        </section>

        {/* Methodology & Formula Reference */}
        <MethodologySection indices={indices} source={data?.source ?? null} />
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-white/[0.06] mt-10">
        <div className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-500">
          <span>Market Benchmark Monitor · S&amp;P 500 (^GSPC), Nasdaq 100 (^NDX), Gold (GC=F) &amp; Bitcoin (BTC-USD)</span>
          <span>For informational market monitoring only. Data provided as reported by upstream exchanges.</span>
        </div>
      </footer>
    </div>
  );
}
