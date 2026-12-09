import { useMemo, useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import type { IndexMetrics, IndexMetricsSuccess } from '../types/market';
import {
  formatAssetPrice,
  formatCalendarDate,
  formatShortCalendarDate,
  formatSignedDelta,
  formatSignedPercent,
} from '../utils/formatters';

interface IndexTrajectoryPanelProps {
  index: IndexMetrics;
  highlighted?: boolean;
}

interface ChartPoint {
  date: string;
  price: number;
  isIntraday: boolean;
}

function InteractiveIndexChart({ data }: { data: IndexMetricsSuccess }) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const points = useMemo<ChartPoint[]>(() => {
    const base: ChartPoint[] = data.threeMonthSeries.map((pt) => ({
      date: pt.date,
      price: pt.close,
      isIntraday: false,
    }));

    // Append live intraday quote distinctly when US regular session is open
    if (data.priceType === 'intraday') {
      base.push({
        date: data.latestMarketDate,
        price: data.currentPrice,
        isIntraday: true,
      });
    }
    return base;
  }, [data]);

  const width = 600;
  const height = 228;
  const padLeft = 12;
  const padRight = 84;
  const padTop = 20;
  const padBottom = 28;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const { minY, maxY, athY, lowY, coords, areaPath, linePath, intradaySegment } = useMemo(() => {
    const allPrices = points.map((p) => p.price);
    allPrices.push(data.allTimeHigh, data.threeMonthLow);
    const rawMin = Math.min(...allPrices);
    const rawMax = Math.max(...allPrices);
    const span = Math.max(rawMax - rawMin, rawMax * 0.01 || 1);
    const paddedMin = rawMin - span * 0.1;
    const paddedMax = rawMax + span * 0.1;
    const totalSpan = paddedMax - paddedMin;

    const toX = (i: number) =>
      points.length <= 1 ? padLeft + plotW / 2 : padLeft + (i / (points.length - 1)) * plotW;
    const toY = (val: number) => padTop + (1 - (val - paddedMin) / totalSpan) * plotH;

    const mapped = points.map((p, i) => ({
      ...p,
      x: toX(i),
      y: toY(p.price),
    }));

    const completedCoords = mapped.filter((p) => !p.isIntraday);
    const lineD = completedCoords
      .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(2)} ${p.y.toFixed(2)}`)
      .join(' ');

    const areaD =
      completedCoords.length > 1
        ? `${lineD} L ${completedCoords[completedCoords.length - 1].x.toFixed(2)} ${(
            padTop + plotH
          ).toFixed(2)} L ${completedCoords[0].x.toFixed(2)} ${(padTop + plotH).toFixed(2)} Z`
        : '';

    const lastCompleted = completedCoords[completedCoords.length - 1];
    const intradayPt = mapped.find((p) => p.isIntraday);
    const intradaySeg =
      lastCompleted && intradayPt
        ? { x1: lastCompleted.x, y1: lastCompleted.y, x2: intradayPt.x, y2: intradayPt.y }
        : null;

    return {
      minY: paddedMin,
      maxY: paddedMax,
      athY: toY(data.allTimeHigh),
      lowY: toY(data.threeMonthLow),
      coords: mapped,
      areaPath: areaD,
      linePath: lineD,
      intradaySegment: intradaySeg,
    };
  }, [points, data.allTimeHigh, data.threeMonthLow, plotW, plotH]);

  const activePoint =
    hoveredIdx != null && coords[hoveredIdx]
      ? coords[hoveredIdx]
      : coords[coords.length - 1];

  const activePctFromAth = activePoint ? (activePoint.price / data.allTimeHigh - 1) * 100 : data.pctFromAth;
  const activePctFromLow = activePoint
    ? (activePoint.price / data.threeMonthLow - 1) * 100
    : data.pctFromThreeMonthLow;

  // Compute linear position of current price between 3-Month Low (0%) and All-Time High (100%)
  const rangeSpan = data.allTimeHigh - data.threeMonthLow;
  const rawPositionPct =
    rangeSpan > 0 ? ((data.currentPrice - data.threeMonthLow) / rangeSpan) * 100 : 100;
  const clampedPositionPct = Math.min(Math.max(rawPositionPct, 0), 100);

  // Pick 4 clean x-axis date ticks across the 3-month window
  const xTicks = useMemo(() => {
    if (coords.length <= 2) return coords;
    const indices = [
      0,
      Math.floor((coords.length - 1) * 0.33),
      Math.floor((coords.length - 1) * 0.66),
      coords.length - 1,
    ];
    const unique = Array.from(new Set(indices));
    return unique.map((i) => coords[i]);
  }, [coords]);

  const handlePointerMove = (clientX: number, rect: DOMRect) => {
    if (coords.length === 0 || rect.width <= 0) return;
    const relSvgX = ((clientX - rect.left) / rect.width) * width;
    let nearest = 0;
    let minDist = Infinity;
    for (let i = 0; i < coords.length; i += 1) {
      const dist = Math.abs(coords[i].x - relSvgX);
      if (dist < minDist) {
        minDist = dist;
        nearest = i;
      }
    }
    setHoveredIdx(nearest);
  };

  const gradientId = `area-grad-${data.symbol.replace(/[^a-zA-Z0-9]/g, '')}`;

  return (
    <div className="space-y-5">
      {/* Position Between 3-Month Low & All-Time High */}
      <div>
        <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
          <span>
            3M Low{' '}
            <span className="font-mono tabular-nums text-sky-300">
              {formatAssetPrice(data.threeMonthLow, data.assetClass)}
            </span>
          </span>
          <span className="font-mono tabular-nums text-slate-300">
            {clampedPositionPct.toFixed(1)}% of 3M Low–ATH range
          </span>
          <span>
            ATH{' '}
            <span className="font-mono tabular-nums text-amber-300">
              {formatAssetPrice(data.allTimeHigh, data.assetClass)}
            </span>
          </span>
        </div>

        <div className="relative h-2 bg-white/[0.06] rounded-full overflow-hidden">
          <div
            className="absolute inset-y-0 left-0 bg-gradient-to-r from-sky-500/80 via-blue-500/90 to-emerald-400/90 rounded-full"
            style={{ width: `${clampedPositionPct}%` }}
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400 mt-2 font-mono tabular-nums">
          <span>
            Recovery from 3M Low:{' '}
            <span className={data.pctFromThreeMonthLow >= 0 ? 'text-emerald-400' : 'text-rose-400'}>
              {formatSignedDelta(data.currentPrice - data.threeMonthLow, data.assetClass)} ({formatSignedPercent(data.pctFromThreeMonthLow)})
            </span>
          </span>
          <span>
            Distance to ATH:{' '}
            <span className={data.pctFromAth >= 0 ? 'text-emerald-400' : 'text-rose-400'}>
              {formatSignedDelta(data.currentPrice - data.allTimeHigh, data.assetClass)} ({formatSignedPercent(data.pctFromAth)})
            </span>
          </span>
        </div>
      </div>

      {/* Interactive Crosshair Readout Strip */}
      <div className="flex flex-wrap items-center justify-between gap-y-1.5 gap-x-4 pt-4 border-t border-white/[0.06] text-xs">
        <div className="flex items-center gap-2 text-slate-300">
          <span className="font-medium text-slate-100">
            {activePoint ? formatCalendarDate(activePoint.date) : formatCalendarDate(data.latestMarketDate)}
          </span>
          <span aria-hidden="true" className="text-slate-600">·</span>
          <span className={activePoint?.isIntraday ? 'text-emerald-400' : 'text-slate-400'}>
            {activePoint?.isIntraday ? data.priceStatusLabel : 'Daily Close'}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-4 font-mono tabular-nums">
          <span className="text-slate-100 font-semibold">
            {formatAssetPrice(activePoint ? activePoint.price : data.currentPrice, data.assetClass)}
          </span>
          <span className={activePctFromAth >= -0.0005 ? 'text-emerald-400' : 'text-rose-400'}>
            ATH {formatSignedPercent(activePctFromAth)}
          </span>
          <span className={activePctFromLow >= -0.0005 ? 'text-emerald-400' : 'text-rose-400'}>
            3M Low {formatSignedPercent(activePctFromLow)}
          </span>
        </div>
      </div>

      {/* Custom SVG 3-Month Daily Close Trajectory */}
      <div className="w-full select-none">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-auto overflow-visible touch-none"
          role="img"
          aria-label={`${data.name} rolling 3-month daily closing price chart from ${data.threeMonthWindowStart} to ${data.threeMonthWindowEnd}`}
          onMouseMove={(e) => handlePointerMove(e.clientX, e.currentTarget.getBoundingClientRect())}
          onMouseLeave={() => setHoveredIdx(null)}
          onTouchMove={(e) => {
            const touch = e.touches[0];
            if (touch) handlePointerMove(touch.clientX, e.currentTarget.getBoundingClientRect());
          }}
          onTouchEnd={() => setHoveredIdx(null)}
        >
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#3B82F6" stopOpacity="0.22" />
              <stop offset="100%" stopColor="#3B82F6" stopOpacity="0.0" />
            </linearGradient>
          </defs>

          {/* Subtle horizontal gridlines */}
          {[0.25, 0.5, 0.75].map((ratio) => {
            const y = padTop + ratio * plotH;
            return (
              <line
                key={ratio}
                x1={padLeft}
                x2={padLeft + plotW}
                y1={y}
                y2={y}
                stroke="rgba(255,255,255,0.04)"
                strokeWidth="1"
              />
            );
          })}

          {/* All-Time High Reference Line */}
          <line
            x1={padLeft}
            x2={padLeft + plotW}
            y1={athY}
            y2={athY}
            stroke="rgba(251,191,36,0.55)"
            strokeWidth="1"
            strokeDasharray="4 4"
          />
          <text
            x={padLeft + plotW + 6}
            y={athY + 3.5}
            fill="#FCD34D"
            fontSize="10"
            fontFamily="IBM Plex Mono, monospace"
          >
            {formatAssetPrice(data.allTimeHigh, data.assetClass)}
          </text>

          {/* 3-Month Low Reference Line */}
          <line
            x1={padLeft}
            x2={padLeft + plotW}
            y1={lowY}
            y2={lowY}
            stroke="rgba(56,189,248,0.55)"
            strokeWidth="1"
            strokeDasharray="4 4"
          />
          <text
            x={padLeft + plotW + 6}
            y={Math.abs(lowY - athY) < 14 ? lowY + 14 : lowY + 3.5}
            fill="#7DD3FC"
            fontSize="10"
            fontFamily="IBM Plex Mono, monospace"
          >
            {formatAssetPrice(data.threeMonthLow, data.assetClass)}
          </text>

          {/* Completed Daily Close Area & Line */}
          {areaPath && <path d={areaPath} fill={`url(#${gradientId})`} />}
          {linePath && (
            <path
              d={linePath}
              fill="none"
              stroke="#60A5FA"
              strokeWidth="2"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          )}

          {/* Distinct Dashed Connector + Hollow Ring for Live Intraday Price */}
          {intradaySegment && (
            <>
              <line
                x1={intradaySegment.x1}
                y1={intradaySegment.y1}
                x2={intradaySegment.x2}
                y2={intradaySegment.y2}
                stroke="#34D399"
                strokeWidth="1.75"
                strokeDasharray="3 3"
              />
              <circle
                cx={intradaySegment.x2}
                cy={intradaySegment.y2}
                r="4"
                fill="#0B0F17"
                stroke="#34D399"
                strokeWidth="2"
              />
            </>
          )}

          {/* Active / Hovered Crosshair */}
          {activePoint && (
            <>
              <line
                x1={activePoint.x}
                x2={activePoint.x}
                y1={padTop}
                y2={padTop + plotH}
                stroke="rgba(226,232,240,0.22)"
                strokeWidth="1"
              />
              <circle
                cx={activePoint.x}
                cy={activePoint.y}
                r="4.5"
                fill={activePoint.isIntraday ? '#0B0F17' : '#60A5FA'}
                stroke={activePoint.isIntraday ? '#34D399' : '#E6EDF3'}
                strokeWidth="2"
              />
            </>
          )}

          {/* X-Axis Dates */}
          {xTicks.map((tick, idx) => (
            <text
              key={`${tick.date}-${idx}`}
              x={tick.x}
              y={height - 6}
              textAnchor={idx === 0 ? 'start' : idx === xTicks.length - 1 ? 'end' : 'middle'}
              fill="#64748B"
              fontSize="10"
              fontFamily="IBM Plex Mono, monospace"
            >
              {formatShortCalendarDate(tick.date)}
            </text>
          ))}

          {/* Invisible axis bounds label safety (not rendered, ensures minY/maxY used) */}
          <title>
            {`${data.name}: ${formatAssetPrice(minY, data.assetClass)} to ${formatAssetPrice(maxY, data.assetClass)}`}
          </title>
        </svg>
      </div>
    </div>
  );
}

export function IndexTrajectoryPanel({ index, highlighted = false }: IndexTrajectoryPanelProps) {
  if (index.status === 'unavailable') {
    return (
      <article className="bg-[#111722] border border-white/[0.08] rounded-xl p-6 flex flex-col justify-between">
        <div>
          <div className="flex items-baseline gap-2">
            <h2 className="text-base font-semibold text-slate-100">{index.name}</h2>
            <span className="text-xs font-mono text-slate-400">{index.symbol}</span>
          </div>
          <div className="flex items-start gap-2.5 text-sm text-amber-300 mt-4">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>Historical chart unavailable: {index.error}</span>
          </div>
        </div>
      </article>
    );
  }

  return (
    <article
      className={`bg-[#111722] border rounded-xl p-6 transition-colors duration-150 ${
        highlighted ? 'border-blue-500/40' : 'border-white/[0.08]'
      }`}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2 mb-5">
        <div className="flex items-baseline gap-2.5">
          <h2 className="text-lg font-semibold text-slate-50 tracking-tight">{index.name}</h2>
          <span className="text-xs font-mono text-slate-400">{index.symbol}</span>
        </div>
        <div className="text-xs text-slate-400 font-mono tabular-nums">
          3M Window: {formatShortCalendarDate(index.threeMonthWindowStart)} –{' '}
          {formatCalendarDate(index.threeMonthWindowEnd)}
        </div>
      </div>

      <InteractiveIndexChart data={index} />
    </article>
  );
}
