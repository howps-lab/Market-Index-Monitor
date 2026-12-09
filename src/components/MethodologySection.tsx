import type { IndexMetrics } from '../types/market';
import { formatCalendarDate } from '../utils/formatters';

interface MethodologySectionProps {
  indices: IndexMetrics[];
  source: string | null;
}

export function MethodologySection({ indices, source }: MethodologySectionProps) {
  const activeIndices = indices.filter((idx) => idx.status === 'ok');
  const firstActive = activeIndices[0];

  return (
    <section
      id="methodology"
      aria-labelledby="methodology-heading"
      className="bg-[#111722] border border-white/[0.08] rounded-xl p-6"
    >
      <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2 pb-4 border-b border-white/[0.06]">
        <h2 id="methodology-heading" className="text-base font-semibold text-slate-100">
          Calculation Formulas &amp; Historical Data Basis
        </h2>
        <span className="text-xs text-slate-400">
          {source ?? 'Yahoo Finance Daily Historical & Market Data'}
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 pt-5 text-sm">
        <div>
          <h3 className="text-xs font-medium text-slate-400 mb-2">Percentage from All-Time High</h3>
          <p className="font-mono text-xs text-slate-200 bg-[#0B0F17] border border-white/[0.06] rounded-lg px-3 py-2.5">
            (Current Price / All-Time High − 1) × 100
          </p>
          <p className="text-xs text-slate-400 leading-relaxed mt-2.5">
            All-time high is calculated dynamically from completed daily closing prices across full available history
            {firstActive ? ` (spanning from ${formatCalendarDate(firstActive.historyStartDate)})` : ''}.
          </p>
        </div>

        <div>
          <h3 className="text-xs font-medium text-slate-400 mb-2">Percentage from 3-Month Low</h3>
          <p className="font-mono text-xs text-slate-200 bg-[#0B0F17] border border-white/[0.06] rounded-lg px-3 py-2.5">
            (Current Price / 3-Month Low − 1) × 100
          </p>
          <p className="text-xs text-slate-400 leading-relaxed mt-2.5">
            Rolling 3 calendar months ending on the latest available market date
            {firstActive
              ? ` (${formatCalendarDate(firstActive.threeMonthWindowStart)} – ${formatCalendarDate(
                  firstActive.threeMonthWindowEnd
                )})`
              : ''}
            , using completed daily closes only.
          </p>
        </div>

        <div>
          <h3 className="text-xs font-medium text-slate-400 mb-2">3-Month Low % From ATH</h3>
          <p className="font-mono text-xs text-slate-200 bg-[#0B0F17] border border-white/[0.06] rounded-lg px-3 py-2.5">
            (3-Month Low / All-Time High − 1) × 100
          </p>
          <p className="text-xs text-slate-400 leading-relaxed mt-2.5">
            Measures the deepest completed daily closing drawdown reached during the rolling 3-month window relative to the all-time high.
          </p>
        </div>

        <div>
          <h3 className="text-xs font-medium text-slate-400 mb-2">Session &amp; Candle Integrity</h3>
          <ul className="space-y-2 text-xs text-slate-400 leading-relaxed">
            <li>
              <span className="text-slate-200 font-medium">Incomplete candle exclusion:</span> In-progress daily bars are excluded from historical ATH and 3-month low figures.
            </li>
            <li>
              <span className="text-slate-200 font-medium">Market hours &amp; sessions:</span> Tracks NYSE/NASDAQ hours (9:30 AM – 4:00 PM ET) and US holidays for equity indices, COMEX futures sessions for Gold (GC=F), and 24/7 UTC daily closes for Bitcoin (BTC-USD).
            </li>
          </ul>
        </div>
      </div>
    </section>
  );
}
