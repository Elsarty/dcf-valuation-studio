import React from 'react';
import { Play, Sparkles } from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import type { CurrencyCode, MonteCarloOutput } from '../engine';
import {
  formatPct,
  formatSharePrice,
  formatSharePriceWithCode,
} from './formatters';

interface MonteCarloViewProps {
  currency: CurrencyCode;
  currentMarketPrice: number;
  baseImpliedPrice: number;
  monteCarlo: MonteCarloOutput;
  executionMs: number;
  onRerunSimulation: () => void;
}

export const MonteCarloView: React.FC<MonteCarloViewProps> = ({
  currency,
  currentMarketPrice,
  baseImpliedPrice,
  monteCarlo,
  executionMs,
  onRerunSimulation,
}) => {
  // Compute horizontal scale for Tornado Chart
  const tornadoMin = Math.min(
    baseImpliedPrice,
    ...monteCarlo.tornado.map((t) => t.minPrice)
  );
  const tornadoMax = Math.max(
    baseImpliedPrice,
    ...monteCarlo.tornado.map((t) => t.maxPrice)
  );
  const pad = Math.max((tornadoMax - tornadoMin) * 0.08, 1);
  const axisMin = tornadoMin - pad;
  const axisMax = tornadoMax + pad;
  const axisSpan = Math.max(1e-6, axisMax - axisMin);
  const toAxisPct = (val: number): number =>
    Math.min(100, Math.max(0, ((val - axisMin) / axisSpan) * 100));

  const baseAxisPct = toAxisPct(baseImpliedPrice);

  return (
    <div className="space-y-5">
      {/* Control Banner */}
      <div className="rounded bg-[#0d1117] border border-[#1f2937] p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-sky-400" />
            <h2 className="text-sm font-semibold text-slate-100">
              Stochastic Monte Carlo Valuation Engine (N ={' '}
              {monteCarlo.iterations.toLocaleString()} Iterations)
            </h2>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Joint Gaussian sampling across Revenue Growth (±3.5%), Gross Margin (±2.5%), OpEx % (±2.0%), WACC (±1.0%), TGR (±0.5%), and Exit Multiple (±1.5x)
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <div className="font-mono tabular-nums text-[11px] text-slate-400 bg-[#080a0e] border border-[#1f2937] px-2.5 py-1.5 rounded">
            Seed #{monteCarlo.seed} • {executionMs.toFixed(1)} ms
          </div>
          <button
            id="rerun-monte-carlo-btn"
            type="button"
            onClick={onRerunSimulation}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded bg-sky-500 hover:bg-sky-400 border border-sky-400 text-slate-950 text-xs font-semibold transition-colors cursor-pointer"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            <span>Re-Run 5,000 Iterations</span>
          </button>
        </div>
      </div>

      {/* Percentile & Distribution Callout Cards */}
      <section
        aria-label="Monte Carlo Percentile Callouts"
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3"
      >
        <div className="rounded bg-[#0d1117] border border-rose-500/30 p-3.5">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-rose-300">
            P10 (Bearish Decile)
          </div>
          <div className="mt-1.5 font-mono tabular-nums text-xl font-bold text-slate-50">
            {formatSharePriceWithCode(monteCarlo.p10, currency)}
          </div>
          <div className="mt-1 font-mono tabular-nums text-[11px] text-slate-400">
            10% of outcomes below
          </div>
        </div>

        <div className="rounded bg-[#0d1117] border border-sky-500/40 p-3.5">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-sky-300">
            P50 (Median Valuation)
          </div>
          <div className="mt-1.5 font-mono tabular-nums text-xl font-bold text-sky-200">
            {formatSharePriceWithCode(monteCarlo.p50, currency)}
          </div>
          <div className="mt-1 font-mono tabular-nums text-[11px] text-slate-400">
            IQR: {formatSharePrice(monteCarlo.p25, currency)} –{' '}
            {formatSharePrice(monteCarlo.p75, currency)}
          </div>
        </div>

        <div className="rounded bg-[#0d1117] border border-emerald-500/30 p-3.5">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-emerald-300">
            P90 (Bullish Decile)
          </div>
          <div className="mt-1.5 font-mono tabular-nums text-xl font-bold text-slate-50">
            {formatSharePriceWithCode(monteCarlo.p90, currency)}
          </div>
          <div className="mt-1 font-mono tabular-nums text-[11px] text-slate-400">
            90% of outcomes below
          </div>
        </div>

        <div className="rounded bg-[#0d1117] border border-[#1f2937] p-3.5">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Simulated Mean ± <span className="normal-case">σ</span>
          </div>
          <div className="mt-1.5 font-mono tabular-nums text-xl font-bold text-slate-50">
            {formatSharePriceWithCode(monteCarlo.mean, currency)}
          </div>
          <div className="mt-1 font-mono tabular-nums text-[11px] text-slate-400">
            Std Dev: {formatSharePrice(monteCarlo.stdDev, currency)}
          </div>
        </div>

        <div className="rounded bg-[#0d1117] border border-[#1f2937] p-3.5">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Prob. &gt; Market Price
          </div>
          <div
            className={`mt-1.5 font-mono tabular-nums text-xl font-bold ${
              monteCarlo.probAboveCurrentPrice >= 0.5
                ? 'text-emerald-400'
                : 'text-amber-300'
            }`}
          >
            {formatPct(monteCarlo.probAboveCurrentPrice, 1)}
          </div>
          <div className="mt-1 font-mono tabular-nums text-[11px] text-slate-400">
            vs. {formatSharePriceWithCode(currentMarketPrice, currency)}
          </div>
        </div>
      </section>

      {/* Histogram & Tornado Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        {/* 24-Bin Distribution Histogram */}
        <section
          aria-label="Implied Share Price Distribution Histogram"
          className="xl:col-span-7 rounded bg-[#0d1117] border border-[#1f2937] p-4 sm:p-5 flex flex-col"
        >
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-3 border-b border-[#1f2937]">
            <div>
              <h3 className="text-sm font-semibold text-slate-100">
                Implied Share Price Distribution ({currency} / Share)
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                24-bin empirical density across {monteCarlo.iterations.toLocaleString()} simulated DCF paths
              </p>
            </div>
            <div className="flex items-center gap-3 text-[11px] font-mono">
              <span className="inline-flex items-center gap-1.5 text-sky-300">
                <span className="w-2.5 h-2.5 rounded-xs bg-sky-500 inline-block" />
                P10–P90 Band
              </span>
              <span className="inline-flex items-center gap-1.5 text-slate-400">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#283548] inline-block" />
                Tail Deciles
              </span>
            </div>
          </div>

          <div className="mt-4 h-[310px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={monteCarlo.histogram}
                margin={{ top: 10, right: 12, left: 0, bottom: 18 }}
              >
                <CartesianGrid stroke="#1f2937" strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="binLabel"
                  tick={{ fill: '#94a3b8', fontSize: 10, fontFamily: 'JetBrains Mono' }}
                  interval={3}
                  angle={-25}
                  textAnchor="end"
                  axisLine={{ stroke: '#283548' }}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: '#94a3b8', fontSize: 11, fontFamily: 'JetBrains Mono' }}
                  axisLine={false}
                  tickLine={false}
                  width={46}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#080a0e',
                    borderColor: '#283548',
                    borderRadius: '4px',
                    fontSize: '12px',
                    fontFamily: 'JetBrains Mono, monospace',
                    color: '#f1f5f9',
                  }}
                  formatter={(count: number) => [
                    `${count.toLocaleString()} runs (${((count / monteCarlo.iterations) * 100).toFixed(1)}%)`,
                    'Frequency',
                  ]}
                  labelFormatter={(label: string) => `Bin Midpoint: ${label}`}
                />
                <Bar dataKey="count" radius={[2, 2, 0, 0]}>
                  {monteCarlo.histogram.map((bin, idx) => (
                    <Cell
                      key={`bin-${idx}`}
                      fill={bin.inInterdecileRange ? '#0284c7' : '#283548'}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="mt-2 pt-2.5 border-t border-[#1f2937] flex flex-wrap items-center justify-between gap-2 font-mono tabular-nums text-[11px] text-slate-400">
            <span>Min: {formatSharePriceWithCode(monteCarlo.min, currency)}</span>
            <span className="text-sky-300">
              P50 Median: {formatSharePriceWithCode(monteCarlo.p50, currency)}
            </span>
            <span>Max: {formatSharePriceWithCode(monteCarlo.max, currency)}</span>
          </div>
        </section>

        {/* Tornado Driver Sensitivity Ranking */}
        <section
          aria-label="Tornado Sensitivity Ranking"
          className="xl:col-span-5 rounded bg-[#0d1117] border border-[#1f2937] p-4 sm:p-5 flex flex-col justify-between"
        >
          <div>
            <div className="pb-3 border-b border-[#1f2937]">
              <h3 className="text-sm font-semibold text-slate-100">
                Tornado Driver Sensitivity Ranking (±1σ Shock)
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Ranked one-at-a-time valuation impact around Base ({formatSharePriceWithCode(baseImpliedPrice, currency)})
              </p>
            </div>

            <div className="mt-4 space-y-3.5">
              {monteCarlo.tornado.map((item, rankIdx) => {
                const downsideLeft = toAxisPct(item.minPrice);
                const downsideWidth = Math.max(0.6, baseAxisPct - downsideLeft);
                const upsideWidth = Math.max(
                  0.6,
                  toAxisPct(item.maxPrice) - baseAxisPct
                );

                // Determine which shock produced minPrice vs maxPrice
                const minInputLabel =
                  item.lowSharePrice <= item.highSharePrice
                    ? item.lowInputLabel
                    : item.highInputLabel;
                const maxInputLabel =
                  item.lowSharePrice <= item.highSharePrice
                    ? item.highInputLabel
                    : item.lowInputLabel;

                return (
                  <div key={item.driver} className="space-y-1">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-medium text-slate-200 truncate">
                        #{rankIdx + 1} {item.driver}
                      </span>
                      <span className="font-mono tabular-nums text-[11px] text-sky-300 shrink-0">
                        Δ {formatSharePrice(item.spread, currency)}
                      </span>
                    </div>

                    {/* Diverging Bar Container */}
                    <div className="relative h-6 rounded bg-[#080a0e] border border-[#1f2937] overflow-hidden">
                      {/* Center Base Line */}
                      <div
                        className="absolute top-0 bottom-0 w-px bg-slate-300 z-20"
                        style={{ left: `${baseAxisPct}%` }}
                      />

                      {/* Downside Bar */}
                      <div
                        className="absolute top-1 bottom-1 bg-rose-500/45 border border-rose-400/60 rounded-l"
                        style={{
                          left: `${downsideLeft}%`,
                          width: `${downsideWidth}%`,
                        }}
                        title={`Downside (${minInputLabel}): ${formatSharePriceWithCode(item.minPrice, currency)}`}
                      />

                      {/* Upside Bar */}
                      <div
                        className="absolute top-1 bottom-1 bg-emerald-500/45 border border-emerald-400/60 rounded-r"
                        style={{
                          left: `${baseAxisPct}%`,
                          width: `${upsideWidth}%`,
                        }}
                        title={`Upside (${maxInputLabel}): ${formatSharePriceWithCode(item.maxPrice, currency)}`}
                      />
                    </div>

                    <div className="flex items-center justify-between font-mono tabular-nums text-[10px] text-slate-400">
                      <span>
                        {formatSharePrice(item.minPrice, currency)} ({minInputLabel})
                      </span>
                      <span>
                        {formatSharePrice(item.maxPrice, currency)} ({maxInputLabel})
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-[#1f2937] flex items-center justify-between text-[11px] font-mono text-slate-400">
            <span className="text-rose-300">← Downside Shock</span>
            <span>Base: {formatSharePrice(baseImpliedPrice, currency)}</span>
            <span className="text-emerald-300">Upside Shock →</span>
          </div>
        </section>
      </div>
    </div>
  );
};
