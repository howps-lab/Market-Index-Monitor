import { ArrowDownRight, ArrowUpRight, AlertTriangle } from 'lucide-react';
import type { IndexMetrics, TrackedSymbol } from '../types/market';
import {
  formatAssetPrice,
  formatCalendarDate,
  formatSignedDelta,
  formatSignedPercent,
} from '../utils/formatters';

interface IndexComparisonTableProps {
  indices: IndexMetrics[];
  loading: boolean;
  selectedSymbol: TrackedSymbol | null;
  onSelectSymbol: (symbol: TrackedSymbol) => void;
}

function SkeletonRows() {
  return (
    <>
      {[0, 1, 2, 3].map((row) => (
        <tr key={row} className="border-t border-white/[0.06]">
          <td className="py-5 px-5">
            <div className="h-5 w-28 bg-white/[0.06] rounded animate-pulse mb-2" />
            <div className="h-3.5 w-36 bg-white/[0.04] rounded animate-pulse" />
          </td>
          <td className="py-5 px-5 text-right">
            <div className="h-6 w-28 bg-white/[0.07] rounded animate-pulse ml-auto mb-2" />
            <div className="h-3.5 w-24 bg-white/[0.04] rounded animate-pulse ml-auto" />
          </td>
          <td className="py-5 px-5 text-right">
            <div className="h-5 w-24 bg-white/[0.06] rounded animate-pulse ml-auto mb-2" />
            <div className="h-3.5 w-20 bg-white/[0.04] rounded animate-pulse ml-auto" />
          </td>
          <td className="py-5 px-5 text-right">
            <div className="h-5 w-20 bg-white/[0.06] rounded animate-pulse ml-auto" />
          </td>
          <td className="py-5 px-5 text-right">
            <div className="h-5 w-24 bg-white/[0.06] rounded animate-pulse ml-auto mb-2" />
            <div className="h-3.5 w-20 bg-white/[0.04] rounded animate-pulse ml-auto" />
          </td>
          <td className="py-5 px-4 xl:px-5 text-right">
            <div className="h-5 w-20 bg-white/[0.06] rounded animate-pulse ml-auto" />
          </td>
          <td className="py-5 px-4 xl:px-5 text-right">
            <div className="h-5 w-20 bg-white/[0.06] rounded animate-pulse ml-auto" />
          </td>
        </tr>
      ))}
    </>
  );
}

export function IndexComparisonTable({
  indices,
  loading,
  selectedSymbol,
  onSelectSymbol,
}: IndexComparisonTableProps) {
  return (
    <section aria-labelledby="index-summary-heading" className="w-full">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 mb-4">
        <div>
          <h1
            id="index-summary-heading"
            className="text-xl sm:text-2xl font-semibold tracking-tight text-slate-50"
          >
            Live Market Benchmark Monitor
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            S&amp;P 500, Nasdaq 100, Gold, and Bitcoin measured against historical daily closing all-time highs and rolling 3-month lows.
          </p>
        </div>
        <p className="text-xs text-slate-400 font-mono tabular-nums whitespace-nowrap">
          Daily close basis · Incomplete candles excluded
        </p>
      </div>

      {/* Desktop & Tablet Precision Data Table */}
      <div className="hidden md:block bg-[#111722] border border-white/[0.08] rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="bg-[#0E131D] text-xs font-medium text-slate-400 tracking-wide">
                <th scope="col" className="py-3.5 px-4 xl:px-5 font-medium whitespace-nowrap">
                  Index
                </th>
                <th scope="col" className="py-3.5 px-4 xl:px-5 text-right font-medium whitespace-nowrap">
                  Current Price
                </th>
                <th scope="col" className="py-3.5 px-4 xl:px-5 text-right font-medium whitespace-nowrap">
                  All-Time High
                </th>
                <th scope="col" className="py-3.5 px-4 xl:px-5 text-right font-medium whitespace-nowrap">
                  % From ATH
                </th>
                <th scope="col" className="py-3.5 px-4 xl:px-5 text-right font-medium whitespace-nowrap">
                  3-Month Low
                </th>
                <th scope="col" className="py-3.5 px-4 xl:px-5 text-right font-medium whitespace-nowrap">
                  3M Low % From ATH
                </th>
                <th scope="col" className="py-3.5 px-4 xl:px-5 text-right font-medium whitespace-nowrap">
                  % From 3-Month Low
                </th>
              </tr>
            </thead>
            <tbody>
              {loading && indices.length === 0 ? (
                <SkeletonRows />
              ) : (
                indices.map((index) => {
                  const isSelected = selectedSymbol === index.symbol;

                  if (index.status === 'unavailable') {
                    return (
                      <tr
                        key={index.symbol}
                        className="border-t border-white/[0.06] bg-[#111722]"
                      >
                        <td className="py-5 px-4 xl:px-5 align-middle">
                          <div className="text-base font-semibold text-slate-100">
                            {index.name}
                          </div>
                          <div className="text-xs font-mono text-slate-400 mt-0.5">
                            {index.symbol}
                          </div>
                        </td>
                        <td colSpan={6} className="py-5 px-4 xl:px-5 align-middle">
                          <div className="flex items-center gap-2.5 text-sm text-amber-300">
                            <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
                            <span>Market data unavailable: {index.error}</span>
                          </div>
                        </td>
                      </tr>
                    );
                  }

                  const isAtOrAboveAth = index.pctFromAth >= -0.0005;
                  const isAboveThreeMonthLow = index.pctFromThreeMonthLow >= -0.0005;
                  const isThreeMonthLowAtOrAboveAth = index.threeMonthLowPctFromAth >= -0.0005;

                  return (
                    <tr
                      key={index.symbol}
                      onClick={() => onSelectSymbol(index.symbol)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onSelectSymbol(index.symbol);
                        }
                      }}
                      tabIndex={0}
                      role="row"
                      aria-selected={isSelected}
                      className={`border-t border-white/[0.06] transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-500 ${
                        isSelected
                          ? 'bg-blue-500/[0.06]'
                          : 'hover:bg-white/[0.025]'
                      }`}
                    >
                      {/* Asset Name & Price Type */}
                      <td className="py-5 px-4 xl:px-5 align-middle">
                        <div className="flex items-baseline gap-2.5">
                          <span className="text-base font-semibold text-slate-50 tracking-tight whitespace-nowrap">
                            {index.name}
                          </span>
                          <span className="text-xs font-mono text-slate-400">
                            {index.symbol}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 text-xs text-slate-400 mt-1 whitespace-nowrap">
                          <span
                            className={
                              index.priceType === 'intraday'
                                ? 'text-emerald-400 font-medium'
                                : 'text-slate-400'
                            }
                          >
                            {index.priceStatusLabel}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{formatCalendarDate(index.latestMarketDate)}</span>
                        </div>
                      </td>

                      {/* Prominent Current Price */}
                      <td className="py-5 px-4 xl:px-5 text-right align-middle whitespace-nowrap">
                        <div className="font-mono tabular-nums text-xl font-semibold text-white tracking-tight">
                          {formatAssetPrice(index.currentPrice, index.assetClass)}
                        </div>
                        {index.dayChange != null && index.dayChangePercent != null ? (
                          <div
                            className={`font-mono tabular-nums text-xs mt-1 ${
                              index.dayChange >= 0 ? 'text-emerald-400' : 'text-rose-400'
                            }`}
                          >
                            {formatSignedDelta(index.dayChange, index.assetClass)} ({formatSignedPercent(index.dayChangePercent)})
                          </div>
                        ) : (
                          <div className="text-xs text-slate-500 mt-1">Daily change unavailable</div>
                        )}
                      </td>

                      {/* Highlighted All-Time High */}
                      <td className="py-5 px-4 xl:px-5 text-right align-middle whitespace-nowrap">
                        <div className="font-mono tabular-nums text-base font-semibold text-amber-300">
                          {formatAssetPrice(index.allTimeHigh, index.assetClass)}
                        </div>
                        <div className="text-xs text-slate-400 mt-1">
                          {formatCalendarDate(index.allTimeHighDate)}
                        </div>
                      </td>

                      {/* % From ATH */}
                      <td className="py-5 px-4 xl:px-5 text-right align-middle whitespace-nowrap">
                        <div
                          className={`inline-flex items-center justify-end gap-1 font-mono tabular-nums text-base font-semibold ${
                            isAtOrAboveAth ? 'text-emerald-400' : 'text-rose-400'
                          }`}
                        >
                          {isAtOrAboveAth ? (
                            <ArrowUpRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                          ) : (
                            <ArrowDownRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                          )}
                          <span>{formatSignedPercent(index.pctFromAth)}</span>
                        </div>
                        <div className="text-xs text-slate-400 font-mono tabular-nums mt-1">
                          {formatSignedDelta(index.currentPrice - index.allTimeHigh, index.assetClass)}
                        </div>
                      </td>

                      {/* Highlighted 3-Month Low */}
                      <td className="py-5 px-4 xl:px-5 text-right align-middle whitespace-nowrap">
                        <div className="font-mono tabular-nums text-base font-semibold text-sky-300">
                          {formatAssetPrice(index.threeMonthLow, index.assetClass)}
                        </div>
                        <div className="text-xs text-slate-400 mt-1">
                          {formatCalendarDate(index.threeMonthLowDate)}
                        </div>
                      </td>

                      {/* 3-Month Low % From ATH */}
                      <td className="py-5 px-4 xl:px-5 text-right align-middle whitespace-nowrap">
                        <div
                          className={`inline-flex items-center justify-end gap-1 font-mono tabular-nums text-base font-semibold ${
                            isThreeMonthLowAtOrAboveAth ? 'text-emerald-400' : 'text-rose-400'
                          }`}
                        >
                          {isThreeMonthLowAtOrAboveAth ? (
                            <ArrowUpRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                          ) : (
                            <ArrowDownRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                          )}
                          <span>{formatSignedPercent(index.threeMonthLowPctFromAth)}</span>
                        </div>
                        <div className="text-xs text-slate-400 font-mono tabular-nums mt-1">
                          {formatSignedDelta(index.threeMonthLow - index.allTimeHigh, index.assetClass)}
                        </div>
                      </td>

                      {/* % From 3-Month Low */}
                      <td className="py-5 px-4 xl:px-5 text-right align-middle whitespace-nowrap">
                        <div
                          className={`inline-flex items-center justify-end gap-1 font-mono tabular-nums text-base font-semibold ${
                            isAboveThreeMonthLow ? 'text-emerald-400' : 'text-rose-400'
                          }`}
                        >
                          {isAboveThreeMonthLow ? (
                            <ArrowUpRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                          ) : (
                            <ArrowDownRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                          )}
                          <span>{formatSignedPercent(index.pctFromThreeMonthLow)}</span>
                        </div>
                        <div className="text-xs text-slate-400 font-mono tabular-nums mt-1">
                          {formatSignedDelta(index.currentPrice - index.threeMonthLow, index.assetClass)}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Mobile Responsive Asset Cards (Single-Elevation, Zero Nested Cards) */}
      <div className="md:hidden space-y-4">
        {loading && indices.length === 0 ? (
          [0, 1, 2, 3].map((idx) => (
            <div
              key={idx}
              className="bg-[#111722] border border-white/[0.08] rounded-xl p-5 space-y-4"
            >
              <div className="h-5 w-32 bg-white/[0.06] rounded animate-pulse" />
              <div className="h-8 w-40 bg-white/[0.08] rounded animate-pulse" />
              <div className="grid grid-cols-2 gap-4 pt-3 border-t border-white/[0.06]">
                <div className="h-12 bg-white/[0.04] rounded animate-pulse" />
                <div className="h-12 bg-white/[0.04] rounded animate-pulse" />
              </div>
            </div>
          ))
        ) : (
          indices.map((index) => {
            if (index.status === 'unavailable') {
              return (
                <div
                  key={index.symbol}
                  className="bg-[#111722] border border-white/[0.08] rounded-xl p-5"
                >
                  <div className="flex items-baseline gap-2">
                    <span className="text-base font-semibold text-slate-100">{index.name}</span>
                    <span className="text-xs font-mono text-slate-400">{index.symbol}</span>
                  </div>
                  <div className="flex items-start gap-2 text-sm text-amber-300 mt-3">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>Unavailable: {index.error}</span>
                  </div>
                </div>
              );
            }

            const isAtOrAboveAth = index.pctFromAth >= -0.0005;
            const isAboveThreeMonthLow = index.pctFromThreeMonthLow >= -0.0005;
            const isThreeMonthLowAtOrAboveAth = index.threeMonthLowPctFromAth >= -0.0005;

            return (
              <div
                key={index.symbol}
                className="bg-[#111722] border border-white/[0.08] rounded-xl p-5"
              >
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <div className="flex items-baseline gap-2">
                      <span className="text-base font-semibold text-slate-50">{index.name}</span>
                      <span className="text-xs font-mono text-slate-400">{index.symbol}</span>
                    </div>
                    <div className="text-xs text-slate-400 mt-1">
                      <span
                        className={
                          index.priceType === 'intraday' ? 'text-emerald-400 font-medium' : ''
                        }
                      >
                        {index.priceStatusLabel}
                      </span>
                      {' · '}
                      {formatCalendarDate(index.latestMarketDate)}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-mono tabular-nums text-2xl font-semibold text-white">
                      {formatAssetPrice(index.currentPrice, index.assetClass)}
                    </div>
                    {index.dayChange != null && index.dayChangePercent != null && (
                      <div
                        className={`font-mono tabular-nums text-xs mt-0.5 ${
                          index.dayChange >= 0 ? 'text-emerald-400' : 'text-rose-400'
                        }`}
                      >
                        {formatSignedDelta(index.dayChange, index.assetClass)} ({formatSignedPercent(index.dayChangePercent)})
                      </div>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4 pt-4 mt-4 border-t border-white/[0.06]">
                  <div>
                    <div className="text-xs text-slate-400">All-Time High</div>
                    <div className="font-mono tabular-nums text-base font-semibold text-amber-300 mt-1">
                      {formatAssetPrice(index.allTimeHigh, index.assetClass)}
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      {formatCalendarDate(index.allTimeHighDate)}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-xs text-slate-400">% From ATH</div>
                    <div
                      className={`inline-flex items-center justify-end gap-1 font-mono tabular-nums text-base font-semibold mt-1 ${
                        isAtOrAboveAth ? 'text-emerald-400' : 'text-rose-400'
                      }`}
                    >
                      {isAtOrAboveAth ? (
                        <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
                      ) : (
                        <ArrowDownRight className="w-4 h-4" aria-hidden="true" />
                      )}
                      {formatSignedPercent(index.pctFromAth)}
                    </div>
                    <div className="text-xs font-mono tabular-nums text-slate-500 mt-0.5">
                      {formatSignedDelta(index.currentPrice - index.allTimeHigh, index.assetClass)}
                    </div>
                  </div>

                  <div className="pt-3 border-t border-white/[0.06]">
                    <div className="text-xs text-slate-400">3-Month Low</div>
                    <div className="font-mono tabular-nums text-base font-semibold text-sky-300 mt-1">
                      {formatAssetPrice(index.threeMonthLow, index.assetClass)}
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      {formatCalendarDate(index.threeMonthLowDate)}
                    </div>
                  </div>
                  <div className="text-right pt-3 border-t border-white/[0.06]">
                    <div className="text-xs text-slate-400">3M Low % From ATH</div>
                    <div
                      className={`inline-flex items-center justify-end gap-1 font-mono tabular-nums text-base font-semibold mt-1 ${
                        isThreeMonthLowAtOrAboveAth ? 'text-emerald-400' : 'text-rose-400'
                      }`}
                    >
                      {isThreeMonthLowAtOrAboveAth ? (
                        <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
                      ) : (
                        <ArrowDownRight className="w-4 h-4" aria-hidden="true" />
                      )}
                      {formatSignedPercent(index.threeMonthLowPctFromAth)}
                    </div>
                    <div className="text-xs font-mono tabular-nums text-slate-500 mt-0.5">
                      {formatSignedDelta(index.threeMonthLow - index.allTimeHigh, index.assetClass)}
                    </div>
                  </div>

                  <div className="col-span-2 pt-3 border-t border-white/[0.06] flex items-center justify-between">
                    <div>
                      <div className="text-xs text-slate-400">% From 3-Month Low</div>
                      <div className="text-xs font-mono tabular-nums text-slate-500 mt-0.5">
                        {formatSignedDelta(index.currentPrice - index.threeMonthLow, index.assetClass)} above 3M low
                      </div>
                    </div>
                    <div
                      className={`inline-flex items-center gap-1 font-mono tabular-nums text-base font-semibold ${
                        isAboveThreeMonthLow ? 'text-emerald-400' : 'text-rose-400'
                      }`}
                    >
                      {isAboveThreeMonthLow ? (
                        <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
                      ) : (
                        <ArrowDownRight className="w-4 h-4" aria-hidden="true" />
                      )}
                      {formatSignedPercent(index.pctFromThreeMonthLow)}
                    </div>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </section>
  );
}
