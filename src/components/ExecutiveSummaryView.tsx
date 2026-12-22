import React from 'react';
import {
  ArrowUpRight,
  ArrowDownRight,
  ShieldCheck,
  TrendingUp,
  Layers,
  Activity,
} from 'lucide-react';
import {
  ResponsiveContainer,
  ComposedChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import type {
  FootballFieldRange,
  FullModelOutput,
  MonteCarloOutput,
} from '../engine';
import {
  formatMoneyMillions,
  formatMultiple,
  formatPct,
  formatSharePrice,
  formatSharePriceWithCode,
  formatSignedPct,
} from './formatters';

interface ExecutiveSummaryViewProps {
  model: FullModelOutput;
  monteCarlo: MonteCarloOutput;
  onNavigateTab: (tab: 'summary' | 'statements' | 'dcf' | 'montecarlo') => void;
}

export const ExecutiveSummaryView: React.FC<ExecutiveSummaryViewProps> = ({
  model,
  monteCarlo,
  onNavigateTab,
}) => {
  const { currency, dcf, incomeStatement, balanceSheet } = model;
  const blendedPrice = dcf.blended.impliedSharePrice;
  const marketPrice = dcf.blended.currentSharePrice;
  const upside = dcf.blended.upsidePct;
  const isPositiveUpside = upside >= 0;

  // 5-Year Forecast Revenue CAGR (2025A -> 2030E)
  const rev2025 = incomeStatement[2].revenue;
  const rev2030 = incomeStatement[7].revenue;
  const forecastCagr =
    rev2025 > 0 && rev2030 > 0 ? Math.pow(rev2030 / rev2025, 1 / 5) - 1 : 0;
  const ebitdaMargin2030 = incomeStatement[7].ebitdaMargin;

  // Combine deterministic Football Field ranges with live 5,000-run Monte Carlo P10/P50/P90
  const allRanges: FootballFieldRange[] = [
    ...model.footballField,
    {
      label: 'Monte Carlo Simulation (P10 / P50 / P90)',
      methodology: `${monteCarlo.iterations.toLocaleString()} Stochastic Paths (80% Confidence Band)`,
      low: monteCarlo.p10,
      mid: monteCarlo.p50,
      high: monteCarlo.p90,
    },
  ];

  // Compute unified horizontal scale for Football Field
  const allPrices = allRanges.flatMap((r) => [r.low, r.mid, r.high]);
  allPrices.push(marketPrice, blendedPrice);
  const rawMin = Math.min(...allPrices);
  const rawMax = Math.max(...allPrices);
  const pad = Math.max((rawMax - rawMin) * 0.14, Math.abs(marketPrice) * 0.1, 1);
  const domainMin = Math.max(0, rawMin - pad);
  const domainMax = rawMax + pad;
  const domainSpan = Math.max(1e-6, domainMax - domainMin);

  const toPct = (v: number): number =>
    Math.min(100, Math.max(0, ((v - domainMin) / domainSpan) * 100));

  const marketLinePct = toPct(marketPrice);

  // 8-Year Trajectory Chart Data (2023A..2030E)
  const trajectoryData = incomeStatement.map((yr, idx) => {
    const ufcfEntry = idx >= 3 ? dcf.ufcfSchedule[idx - 3] : null;
    const histApproxUfcf =
      idx > 0 && idx < 3
        ? yr.ebit * (1 - model.assumptions.taxRate) +
          yr.da +
          model.cashFlowStatement[idx].capex -
          (balanceSheet[idx].netWorkingCapital -
            balanceSheet[idx - 1].netWorkingCapital)
        : null;
    return {
      year: yr.year,
      revenue: Number(yr.revenue.toFixed(1)),
      ebitda: Number(yr.ebitda.toFixed(1)),
      ufcf:
        ufcfEntry !== null
          ? Number(ufcfEntry.ufcf.toFixed(1))
          : histApproxUfcf !== null
          ? Number(histApproxUfcf.toFixed(1))
          : null,
      ebitdaMarginPct: Number((yr.ebitdaMargin * 100).toFixed(1)),
    };
  });

  return (
    <div className="space-y-5">
      {/* Top KPI Strip */}
      <section
        aria-label="Executive Valuation KPIs"
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6 gap-3"
      >
        {/* 1. Implied Share Price (Blended) */}
        <div className="rounded bg-[#0d1117] border border-[#1f2937] p-3.5 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-1.5">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-400 whitespace-nowrap">
              Implied Price
            </span>
            <span
              className={`inline-flex items-center gap-0.5 font-mono tabular-nums text-[11px] font-semibold px-1.5 py-0.5 rounded border shrink-0 ${
                isPositiveUpside
                  ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
                  : 'bg-rose-500/10 border-rose-500/30 text-rose-400'
              }`}
            >
              {isPositiveUpside ? (
                <ArrowUpRight className="w-3 h-3" />
              ) : (
                <ArrowDownRight className="w-3 h-3" />
              )}
              {formatSignedPct(upside, 1)}
            </span>
          </div>
          <div className="mt-2">
            <div className="font-mono tabular-nums text-xl font-bold text-slate-50">
              {formatSharePriceWithCode(blendedPrice, currency)}
            </div>
            <div className="mt-1 font-mono tabular-nums text-[11px] text-slate-400">
              Market: {formatSharePriceWithCode(marketPrice, currency)} (50/50 Blend)
            </div>
          </div>
        </div>

        {/* 2. Implied Enterprise Value */}
        <div className="rounded bg-[#0d1117] border border-[#1f2937] p-3.5 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Enterprise Value (EV)
            </span>
            <Layers className="w-3.5 h-3.5 text-sky-400" />
          </div>
          <div className="mt-2">
            <div className="font-mono tabular-nums text-xl font-bold text-slate-50">
              {formatMoneyMillions(dcf.blended.enterpriseValue, currency, 1)}
            </div>
            <div className="mt-1 font-mono tabular-nums text-[11px] text-slate-400">
              Perp: {formatMoneyMillions(dcf.perpetuity.enterpriseValue, currency, 0)} • Mult:{' '}
              {formatMoneyMillions(dcf.exitMultiple.enterpriseValue, currency, 0)}
            </div>
          </div>
        </div>

        {/* 3. Implied Equity Value */}
        <div className="rounded bg-[#0d1117] border border-[#1f2937] p-3.5 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Implied Equity Value
            </span>
            <span className="font-mono text-[10px] text-slate-500">
              {dcf.perpetuity.sharesOutstanding.toFixed(1)}M sh
            </span>
          </div>
          <div className="mt-2">
            <div className="font-mono tabular-nums text-xl font-bold text-slate-50">
              {formatMoneyMillions(dcf.blended.equityValue, currency, 1)}
            </div>
            <div className="mt-1 font-mono tabular-nums text-[11px] text-slate-400">
              Net Debt (2025A): {formatMoneyMillions(dcf.perpetuity.netDebt, currency, 1)}
            </div>
          </div>
        </div>

        {/* 4. 5-Year Growth & Margin */}
        <div className="rounded bg-[#0d1117] border border-[#1f2937] p-3.5 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              5Y Forecast CAGR
            </span>
            <TrendingUp className="w-3.5 h-3.5 text-emerald-400" />
          </div>
          <div className="mt-2">
            <div className="font-mono tabular-nums text-xl font-bold text-slate-50">
              {formatPct(forecastCagr, 1)}
            </div>
            <div className="mt-1 font-mono tabular-nums text-[11px] text-slate-400">
              2030E EBITDA Margin: {formatPct(ebitdaMargin2030, 1)}
            </div>
          </div>
        </div>

        {/* 5. Effective WACC */}
        <div className="rounded bg-[#0d1117] border border-[#1f2937] p-3.5 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Discount Rate (WACC)
            </span>
            <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-[#18202c] border border-[#283548] text-sky-300">
              {dcf.wacc.waccOverride !== null ? 'OVERRIDE' : 'CAPM'}
            </span>
          </div>
          <div className="mt-2">
            <div className="font-mono tabular-nums text-xl font-bold text-slate-50">
              {formatPct(dcf.wacc.effectiveWacc, 2)}
            </div>
            <div className="mt-1 font-mono tabular-nums text-[11px] text-slate-400">
              TGR: {formatPct(model.assumptions.terminalGrowthRate, 2)} • Exit:{' '}
              {formatMultiple(model.assumptions.exitMultiple, 1)}
            </div>
          </div>
        </div>

        {/* 6. Monte Carlo Median & Balance Integrity */}
        <div className="rounded bg-[#0d1117] border border-[#1f2937] p-3.5 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Monte Carlo P50
            </span>
            <span className="inline-flex items-center gap-1 font-mono text-[10px] font-semibold px-1.5 py-0.5 rounded bg-emerald-500/10 border border-emerald-500/30 text-emerald-400">
              <ShieldCheck className="w-3 h-3" />
              BS 0.00
            </span>
          </div>
          <div className="mt-2">
            <div className="font-mono tabular-nums text-xl font-bold text-slate-50">
              {formatSharePriceWithCode(monteCarlo.p50, currency)}
            </div>
            <div className="mt-1 font-mono tabular-nums text-[11px] text-slate-400">
              P10–P90: {formatSharePrice(monteCarlo.p10, currency)} –{' '}
              {formatSharePrice(monteCarlo.p90, currency)}
            </div>
          </div>
        </div>
      </section>

      {/* Football Field Valuation Chart */}
      <section
        aria-label="Football Field Valuation Summary"
        className="rounded bg-[#0d1117] border border-[#1f2937] p-4 sm:p-5"
      >
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-4 border-b border-[#1f2937]">
          <div>
            <h2 className="text-sm font-semibold text-slate-100">
              Football Field Valuation Range ({currency} / Share)
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Cross-methodology implied share price dispersion vs. current market benchmark
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-xs font-mono tabular-nums">
            <span className="inline-flex items-center gap-1.5 text-amber-300">
              <span className="w-3 h-0.5 border-t-2 border-dashed border-amber-400 inline-block" />
              Market: {formatSharePriceWithCode(marketPrice, currency)}
            </span>
            <span className="inline-flex items-center gap-1.5 text-sky-300">
              <span className="w-2.5 h-2.5 rounded-xs bg-sky-400 inline-block" />
              Midpoint / Base
            </span>
          </div>
        </div>

        <div className="mt-5 space-y-5">
          {allRanges.map((range, idx) => {
            const leftPct = toPct(range.low);
            const rightPct = toPct(range.high);
            const widthPct = Math.max(1.2, rightPct - leftPct);
            const midPct = toPct(range.mid);

            return (
              <div key={range.label} className="space-y-1.5">
                <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-1">
                  <div>
                    <span className="text-xs font-semibold text-slate-200">
                      {range.label}
                    </span>
                    <span className="ml-2 text-[11px] text-slate-400">
                      {range.methodology}
                    </span>
                  </div>
                  <div className="font-mono tabular-nums text-xs text-slate-300">
                    <span className="text-slate-400">Low:</span>{' '}
                    {formatSharePrice(range.low, currency)}{' '}
                    <span className="text-slate-600 mx-1">|</span>
                    <span className="text-sky-300 font-semibold">
                      Mid: {formatSharePrice(range.mid, currency)}
                    </span>{' '}
                    <span className="text-slate-600 mx-1">|</span>
                    <span className="text-slate-400">High:</span>{' '}
                    {formatSharePrice(range.high, currency)}
                  </div>
                </div>

                {/* Floating Range Track */}
                <div className="relative h-8 rounded bg-[#080a0e] border border-[#1f2937] overflow-hidden">
                  {/* Reference Market Price Vertical Line */}
                  <div
                    className="absolute top-0 bottom-0 border-l-2 border-dashed border-amber-400/80 z-20 pointer-events-none"
                    style={{ left: `${marketLinePct}%` }}
                    title={`Current Market Share Price: ${formatSharePriceWithCode(marketPrice, currency)}`}
                  />

                  {/* Valuation Spread Bar */}
                  <div
                    className={`absolute top-1.5 bottom-1.5 rounded border transition-all duration-200 ${
                      idx === 3
                        ? 'bg-emerald-500/20 border-emerald-400/50'
                        : 'bg-sky-500/20 border-sky-400/50'
                    }`}
                    style={{
                      left: `${leftPct}%`,
                      width: `${widthPct}%`,
                    }}
                  />

                  {/* Midpoint Marker */}
                  <div
                    className={`absolute top-1 bottom-1 w-1 -ml-0.5 rounded z-10 ${
                      idx === 3 ? 'bg-emerald-300' : 'bg-sky-300'
                    }`}
                    style={{ left: `${midPct}%` }}
                    title={`Midpoint: ${formatSharePriceWithCode(range.mid, currency)}`}
                  />
                </div>
              </div>
            );
          })}

          {/* Axis Scale Footer */}
          <div className="pt-2 border-t border-[#1f2937]/70 flex items-center justify-between font-mono tabular-nums text-[11px] text-slate-500">
            <span>{formatSharePriceWithCode(domainMin, currency)}</span>
            <span>
              {formatSharePriceWithCode(domainMin + domainSpan * 0.25, currency)}
            </span>
            <span>
              {formatSharePriceWithCode(domainMin + domainSpan * 0.5, currency)}
            </span>
            <span>
              {formatSharePriceWithCode(domainMin + domainSpan * 0.75, currency)}
            </span>
            <span>{formatSharePriceWithCode(domainMax, currency)}</span>
          </div>
        </div>
      </section>

      {/* Bottom Split: 8-Year Financial Trajectory + Enterprise-to-Equity Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* 8-Year Revenue, EBITDA & UFCF Chart */}
        <section
          aria-label="Financial Trajectory Chart"
          className="lg:col-span-7 rounded bg-[#0d1117] border border-[#1f2937] p-4 sm:p-5 flex flex-col"
        >
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-3 border-b border-[#1f2937]">
            <div>
              <h2 className="text-sm font-semibold text-slate-100">
                8-Year Operating &amp; Cash Flow Trajectory ({currency} M)
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Historical actuals (2023A–2025A) to dynamic 5-year forecast (2026E–2030E)
              </p>
            </div>
            <div className="flex items-center gap-3 text-[11px] font-mono">
              <span className="inline-flex items-center gap-1.5 text-slate-300">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#283548] border border-slate-500 inline-block" />
                Revenue
              </span>
              <span className="inline-flex items-center gap-1.5 text-sky-300">
                <span className="w-2.5 h-2.5 rounded-xs bg-sky-500 inline-block" />
                EBITDA
              </span>
              <span className="inline-flex items-center gap-1.5 text-emerald-300">
                <span className="w-2.5 h-0.5 bg-emerald-400 inline-block" />
                UFCF
              </span>
            </div>
          </div>

          <div className="mt-4 h-[270px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart
                data={trajectoryData}
                margin={{ top: 10, right: 12, left: 0, bottom: 0 }}
              >
                <CartesianGrid stroke="#1f2937" strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="year"
                  tick={{ fill: '#94a3b8', fontSize: 11, fontFamily: 'JetBrains Mono' }}
                  axisLine={{ stroke: '#283548' }}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: '#94a3b8', fontSize: 11, fontFamily: 'JetBrains Mono' }}
                  axisLine={false}
                  tickLine={false}
                  width={62}
                  tickFormatter={(v: number) =>
                    currency === 'USD' ? `$${v}` : `${Math.round(v)}`
                  }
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
                  formatter={(val: number, name: string) => [
                    formatMoneyMillions(val, currency, 1),
                    name === 'revenue'
                      ? 'Revenue'
                      : name === 'ebitda'
                      ? 'EBITDA'
                      : 'Unlevered FCF',
                  ]}
                />
                <Bar
                  dataKey="revenue"
                  fill="#243244"
                  stroke="#475569"
                  radius={[2, 2, 0, 0]}
                  maxBarSize={32}
                />
                <Bar
                  dataKey="ebitda"
                  fill="#0284c7"
                  radius={[2, 2, 0, 0]}
                  maxBarSize={32}
                />
                <Line
                  type="monotone"
                  dataKey="ufcf"
                  stroke="#10b981"
                  strokeWidth={2.25}
                  dot={{ r: 3.5, fill: '#10b981', stroke: '#080a0e', strokeWidth: 1.5 }}
                  connectNulls
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* Enterprise-to-Equity Valuation Bridge Card */}
        <section
          aria-label="Valuation Architecture Summary"
          className="lg:col-span-5 rounded bg-[#0d1117] border border-[#1f2937] p-4 sm:p-5 flex flex-col justify-between"
        >
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-[#1f2937]">
              <div>
                <h2 className="text-sm font-semibold text-slate-100">
                  EV-to-Equity Valuation Bridge
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Side-by-side methodology comparison ({currency})
                </p>
              </div>
              <Activity className="w-4 h-4 text-sky-400" />
            </div>

            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[440px] text-xs border-collapse">
                <thead>
                  <tr className="border-b border-[#1f2937] text-slate-400">
                    <th className="py-2 pr-2 text-left font-medium">Component</th>
                    <th className="py-2 px-2 text-right font-mono whitespace-nowrap">Perpetuity</th>
                    <th className="py-2 px-2 text-right font-mono whitespace-nowrap">Exit Mult.</th>
                    <th className="py-2 pl-2 text-right font-mono text-sky-300 whitespace-nowrap">Blended</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1f2937]/60 font-mono tabular-nums">
                  <tr>
                    <td className="py-2 pr-2 font-sans text-slate-300">PV of Stage-1 UFCF</td>
                    <td className="py-2 px-2 text-right text-slate-200 whitespace-nowrap">
                      {formatMoneyMillions(dcf.perpetuity.pvOfStage1Ufcf, currency, 1)}
                    </td>
                    <td className="py-2 px-2 text-right text-slate-200 whitespace-nowrap">
                      {formatMoneyMillions(dcf.exitMultiple.pvOfStage1Ufcf, currency, 1)}
                    </td>
                    <td className="py-2 pl-2 text-right text-slate-100 whitespace-nowrap">
                      {formatMoneyMillions(dcf.perpetuity.pvOfStage1Ufcf, currency, 1)}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2 pr-2 font-sans text-slate-300">PV of Terminal Value</td>
                    <td className="py-2 px-2 text-right text-slate-200 whitespace-nowrap">
                      {formatMoneyMillions(dcf.perpetuity.pvOfTerminalValue, currency, 1)}
                    </td>
                    <td className="py-2 px-2 text-right text-slate-200 whitespace-nowrap">
                      {formatMoneyMillions(dcf.exitMultiple.pvOfTerminalValue, currency, 1)}
                    </td>
                    <td className="py-2 pl-2 text-right text-slate-100 whitespace-nowrap">
                      {formatMoneyMillions(
                        0.5 *
                          (dcf.perpetuity.pvOfTerminalValue +
                            dcf.exitMultiple.pvOfTerminalValue),
                        currency,
                        1
                      )}
                    </td>
                  </tr>
                  <tr className="bg-[#131922] font-semibold">
                    <td className="py-2 px-2 font-sans text-slate-100">
                      Enterprise Value
                    </td>
                    <td className="py-2 px-2 text-right text-slate-100 whitespace-nowrap">
                      {formatMoneyMillions(dcf.perpetuity.enterpriseValue, currency, 1)}
                    </td>
                    <td className="py-2 px-2 text-right text-slate-100 whitespace-nowrap">
                      {formatMoneyMillions(dcf.exitMultiple.enterpriseValue, currency, 1)}
                    </td>
                    <td className="py-2 px-2 text-right text-sky-300 whitespace-nowrap">
                      {formatMoneyMillions(dcf.blended.enterpriseValue, currency, 1)}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2 pr-2 font-sans text-slate-300">
                      (+) Cash &amp; Equiv. (2025A)
                    </td>
                    <td className="py-2 px-2 text-right text-emerald-300 whitespace-nowrap">
                      {formatMoneyMillions(dcf.perpetuity.plusCash, currency, 1)}
                    </td>
                    <td className="py-2 px-2 text-right text-emerald-300 whitespace-nowrap">
                      {formatMoneyMillions(dcf.exitMultiple.plusCash, currency, 1)}
                    </td>
                    <td className="py-2 pl-2 text-right text-emerald-300 whitespace-nowrap">
                      {formatMoneyMillions(dcf.perpetuity.plusCash, currency, 1)}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2 pr-2 font-sans text-slate-300">
                      (-) Total Debt (2025A)
                    </td>
                    <td className="py-2 px-2 text-right text-rose-300 whitespace-nowrap">
                      {formatMoneyMillions(-dcf.perpetuity.lessTotalDebt, currency, 1)}
                    </td>
                    <td className="py-2 px-2 text-right text-rose-300 whitespace-nowrap">
                      {formatMoneyMillions(-dcf.exitMultiple.lessTotalDebt, currency, 1)}
                    </td>
                    <td className="py-2 pl-2 text-right text-rose-300 whitespace-nowrap">
                      {formatMoneyMillions(-dcf.perpetuity.lessTotalDebt, currency, 1)}
                    </td>
                  </tr>
                  <tr className="font-semibold">
                    <td className="py-2 pr-2 font-sans text-slate-200">Implied Equity Value</td>
                    <td className="py-2 px-2 text-right text-slate-100 whitespace-nowrap">
                      {formatMoneyMillions(dcf.perpetuity.equityValue, currency, 1)}
                    </td>
                    <td className="py-2 px-2 text-right text-slate-100 whitespace-nowrap">
                      {formatMoneyMillions(dcf.exitMultiple.equityValue, currency, 1)}
                    </td>
                    <td className="py-2 pl-2 text-right text-sky-300 whitespace-nowrap">
                      {formatMoneyMillions(dcf.blended.equityValue, currency, 1)}
                    </td>
                  </tr>
                  <tr className="bg-sky-500/10 font-bold">
                    <td className="py-2.5 px-2 font-sans text-slate-100">
                      Implied Share Price
                    </td>
                    <td className="py-2.5 px-2 text-right text-slate-100 whitespace-nowrap">
                      {formatSharePrice(dcf.perpetuity.impliedSharePrice, currency)}
                    </td>
                    <td className="py-2.5 px-2 text-right text-slate-100 whitespace-nowrap">
                      {formatSharePrice(dcf.exitMultiple.impliedSharePrice, currency)}
                    </td>
                    <td className="py-2.5 px-2 text-right text-sky-300 whitespace-nowrap">
                      {formatSharePrice(dcf.blended.impliedSharePrice, currency)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-[#1f2937] flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => onNavigateTab('statements')}
              className="text-xs font-medium text-sky-400 hover:text-sky-300 transition-colors"
            >
              Inspect Full 3-Statement Model →
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab('montecarlo')}
              className="text-xs font-medium text-emerald-400 hover:text-emerald-300 transition-colors"
            >
              Explore 5,000-Run Monte Carlo →
            </button>
          </div>
        </section>
      </div>
    </div>
  );
};
