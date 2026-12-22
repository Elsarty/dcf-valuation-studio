import React from 'react';
import type { FullModelOutput, SensitivityMatrix } from '../engine';
import {
  formatAccountingCell,
  formatMoneyMillions,
  formatMultiple,
  formatPct,
  formatSharePrice,
  formatSharePriceWithCode,
  formatSignedPct,
} from './formatters';

interface DcfSensitivityViewProps {
  model: FullModelOutput;
}

export const DcfSensitivityView: React.FC<DcfSensitivityViewProps> = ({
  model,
}) => {
  const { currency, dcf } = model;
  const { wacc, ufcfSchedule, perpetuity, exitMultiple, blended } = dcf;
  const marketPrice = blended.currentSharePrice;

  const getHeatmapCellClasses = (
    price: number,
    isCenter: boolean
  ): string => {
    if (isCenter) {
      return 'bg-sky-500/25 border-2 border-sky-400 text-sky-100 font-bold';
    }
    if (marketPrice <= 0) {
      return 'bg-[#131922] text-slate-200 border border-[#1f2937]';
    }
    const diffPct = (price - marketPrice) / marketPrice;
    if (diffPct >= 0.25) {
      return 'bg-emerald-500/20 text-emerald-200 border border-emerald-500/30';
    }
    if (diffPct >= 0.05) {
      return 'bg-emerald-500/10 text-emerald-300 border border-emerald-500/20';
    }
    if (diffPct > -0.05) {
      return 'bg-[#131922] text-slate-200 border border-[#283548]';
    }
    if (diffPct > -0.2) {
      return 'bg-rose-500/10 text-rose-300 border border-rose-500/20';
    }
    return 'bg-rose-500/20 text-rose-200 border border-rose-500/30';
  };

  const renderSensitivityHeatmap = (
    title: string,
    subtitle: string,
    matrix: SensitivityMatrix,
    isMultipleAxis: boolean
  ) => (
    <section className="rounded bg-[#0d1117] border border-[#1f2937] p-4 flex flex-col">
      <div className="pb-3 border-b border-[#1f2937] flex items-start justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-slate-100">{title}</h3>
          <p className="text-[11px] text-slate-400 mt-0.5">{subtitle}</p>
        </div>
        <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-[#131922] border border-[#283548] text-slate-300 shrink-0">
          5×5 Matrix ({currency})
        </span>
      </div>

      <div className="mt-3 overflow-x-auto">
        <table className="w-full min-w-[460px] text-xs border-collapse">
          <thead>
            <tr>
              <th className="p-2 text-left font-mono text-[11px] text-slate-400 bg-[#080a0e] border border-[#1f2937]">
                WACC \ {isMultipleAxis ? 'Exit Mult.' : 'TGR'}
              </th>
              {matrix.colValues.map((colVal, cIdx) => (
                <th
                  key={`col-${cIdx}`}
                  className={`p-2 text-right font-mono tabular-nums text-[11px] bg-[#080a0e] border border-[#1f2937] ${
                    cIdx === 2 ? 'text-sky-300 font-bold' : 'text-slate-300'
                  }`}
                >
                  {isMultipleAxis
                    ? formatMultiple(colVal, 1)
                    : formatPct(colVal, 2)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {matrix.rowValues.map((rowWacc, rIdx) => (
              <tr key={`row-${rIdx}`}>
                <th
                  className={`p-2 text-left font-mono tabular-nums text-[11px] bg-[#080a0e] border border-[#1f2937] ${
                    rIdx === 2 ? 'text-sky-300 font-bold' : 'text-slate-300'
                  }`}
                >
                  {formatPct(rowWacc, 2)}
                </th>
                {matrix.sharePrices[rIdx].map((price, cIdx) => {
                  const isCenter = rIdx === 2 && cIdx === 2;
                  const cellUp =
                    marketPrice > 0 ? (price - marketPrice) / marketPrice : 0;
                  return (
                    <td
                      key={`cell-${rIdx}-${cIdx}`}
                      className={`p-2 text-right font-mono tabular-nums transition-colors ${getHeatmapCellClasses(
                        price,
                        isCenter
                      )}`}
                      title={`WACC ${formatPct(rowWacc, 2)} | ${
                        isMultipleAxis
                          ? formatMultiple(matrix.colValues[cIdx], 1)
                          : formatPct(matrix.colValues[cIdx], 2)
                      } → ${formatSharePriceWithCode(price, currency)} (${formatSignedPct(
                        cellUp,
                        1
                      )})`}
                    >
                      <div>{formatSharePrice(price, currency)}</div>
                      <div className="text-[10px] opacity-75">
                        {formatSignedPct(cellUp, 0)}
                      </div>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );

  return (
    <div className="space-y-5">
      {/* Top Row: CAPM WACC Build + Valuation Bridge Summary */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        {/* CAPM & WACC Breakdown */}
        <section
          aria-label="CAPM and WACC Breakdown"
          className="xl:col-span-5 rounded bg-[#0d1117] border border-[#1f2937] p-4 sm:p-5 flex flex-col justify-between"
        >
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-[#1f2937]">
              <div>
                <h2 className="text-sm font-semibold text-slate-100">
                  CAPM &amp; WACC Derivation
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Cost of Equity (Ke) &amp; After-Tax Cost of Debt (Kd)
                </p>
              </div>
              <span className="font-mono tabular-nums text-sm font-bold px-2.5 py-1 rounded bg-sky-500/15 border border-sky-500/40 text-sky-300">
                {formatPct(wacc.effectiveWacc, 2)}
              </span>
            </div>

            <dl className="mt-3 divide-y divide-[#1f2937]/70 text-xs">
              <div className="py-2 flex items-center justify-between">
                <dt className="text-slate-400">Risk-Free Rate (Rf)</dt>
                <dd className="font-mono tabular-nums text-slate-200">
                  {formatPct(wacc.riskFreeRate, 2)}
                </dd>
              </div>
              <div className="py-2 flex items-center justify-between">
                <dt className="text-slate-400">Equity Risk Premium (ERP)</dt>
                <dd className="font-mono tabular-nums text-slate-200">
                  {formatPct(wacc.equityRiskPremium, 2)}
                </dd>
              </div>
              <div className="py-2 flex items-center justify-between">
                <dt className="text-slate-400">Equity Levered Beta (β)</dt>
                <dd className="font-mono tabular-nums text-slate-200">
                  {wacc.beta.toFixed(2)}
                </dd>
              </div>
              <div className="py-2 flex items-center justify-between bg-[#131922] px-2 rounded">
                <dt className="font-semibold text-slate-200">
                  Cost of Equity (Ke = Rf + β × ERP)
                </dt>
                <dd className="font-mono tabular-nums font-semibold text-sky-300">
                  {formatPct(wacc.costOfEquity, 2)}
                </dd>
              </div>
              <div className="py-2 flex items-center justify-between">
                <dt className="text-slate-400">
                  Pre-Tax Cost of Debt (Kd) / Tax ({formatPct(wacc.taxRate, 1)})
                </dt>
                <dd className="font-mono tabular-nums text-slate-200">
                  {formatPct(wacc.preTaxCostOfDebt, 2)}
                </dd>
              </div>
              <div className="py-2 flex items-center justify-between bg-[#131922] px-2 rounded">
                <dt className="font-semibold text-slate-200">
                  After-Tax Cost of Debt
                </dt>
                <dd className="font-mono tabular-nums font-semibold text-sky-300">
                  {formatPct(wacc.afterTaxCostOfDebt, 2)}
                </dd>
              </div>
              <div className="py-2 flex items-center justify-between">
                <dt className="text-slate-400">
                  Capital Weights (Equity / Debt)
                </dt>
                <dd className="font-mono tabular-nums text-slate-200">
                  {formatPct(wacc.equityWeight, 1)} /{' '}
                  {formatPct(wacc.debtWeight, 1)}
                </dd>
              </div>
              <div className="py-2 flex items-center justify-between">
                <dt className="text-slate-300 font-medium">
                  Calculated CAPM WACC
                </dt>
                <dd className="font-mono tabular-nums font-semibold text-slate-100">
                  {formatPct(wacc.calculatedWacc, 2)}
                </dd>
              </div>
            </dl>
          </div>

          {wacc.waccOverride !== null && (
            <div className="mt-2 px-3 py-2 rounded bg-amber-500/10 border border-amber-500/30 text-[11px] font-mono text-amber-300">
              Active Manual WACC Override: {formatPct(wacc.waccOverride, 2)}
            </div>
          )}
        </section>

        {/* Dual-Methodology DCF Valuation Bridge */}
        <section
          aria-label="DCF Valuation Methodology Comparison"
          className="xl:col-span-7 rounded bg-[#0d1117] border border-[#1f2937] p-4 sm:p-5"
        >
          <div className="pb-3 border-b border-[#1f2937] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
            <div>
              <h2 className="text-sm font-semibold text-slate-100">
                Dual-Method DCF Enterprise-to-Equity Bridge ({currency})
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Gordon Growth Perpetuity ({formatPct(model.assumptions.terminalGrowthRate, 2)} TGR) vs. Exit EV/EBITDA ({formatMultiple(model.assumptions.exitMultiple, 1)})
              </p>
            </div>
            <span className="font-mono text-xs text-slate-400">
              Anchor Balance Sheet: 2025A
            </span>
          </div>

          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[520px] text-xs border-collapse">
              <thead>
                <tr className="border-b border-[#1f2937] text-slate-400">
                  <th className="py-2 text-left font-semibold">Valuation Step</th>
                  <th className="py-2 text-right font-mono">Perpetuity Growth</th>
                  <th className="py-2 text-right font-mono">Exit EV/EBITDA</th>
                  <th className="py-2 text-right font-mono text-sky-300">
                    50/50 Blended
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1f2937]/60 font-mono tabular-nums">
                <tr>
                  <td className="py-2 font-sans text-slate-300">
                    Stage-1 PV of Forecast UFCF (2026E–2030E)
                  </td>
                  <td className="py-2 text-right text-slate-200">
                    {formatMoneyMillions(perpetuity.pvOfStage1Ufcf, currency, 1)}
                  </td>
                  <td className="py-2 text-right text-slate-200">
                    {formatMoneyMillions(exitMultiple.pvOfStage1Ufcf, currency, 1)}
                  </td>
                  <td className="py-2 text-right text-slate-100">
                    {formatMoneyMillions(perpetuity.pvOfStage1Ufcf, currency, 1)}
                  </td>
                </tr>
                <tr>
                  <td className="py-2 font-sans text-slate-300">
                    Undiscounted Terminal Value (2030E)
                  </td>
                  <td className="py-2 text-right text-slate-300">
                    {formatMoneyMillions(perpetuity.terminalValue, currency, 1)}
                  </td>
                  <td className="py-2 text-right text-slate-300">
                    {formatMoneyMillions(exitMultiple.terminalValue, currency, 1)}
                  </td>
                  <td className="py-2 text-right text-slate-300">
                    {formatMoneyMillions(
                      0.5 * (perpetuity.terminalValue + exitMultiple.terminalValue),
                      currency,
                      1
                    )}
                  </td>
                </tr>
                <tr>
                  <td className="py-2 font-sans text-slate-300">
                    Present Value of Terminal Value
                  </td>
                  <td className="py-2 text-right text-slate-200">
                    {formatMoneyMillions(perpetuity.pvOfTerminalValue, currency, 1)}
                  </td>
                  <td className="py-2 text-right text-slate-200">
                    {formatMoneyMillions(exitMultiple.pvOfTerminalValue, currency, 1)}
                  </td>
                  <td className="py-2 text-right text-slate-100">
                    {formatMoneyMillions(
                      0.5 *
                        (perpetuity.pvOfTerminalValue +
                          exitMultiple.pvOfTerminalValue),
                      currency,
                      1
                    )}
                  </td>
                </tr>
                <tr>
                  <td className="py-2 font-sans text-slate-400 italic">
                    Terminal Value % of Enterprise Value
                  </td>
                  <td className="py-2 text-right text-slate-400">
                    {formatPct(perpetuity.terminalValuePctOfEv, 1)}
                  </td>
                  <td className="py-2 text-right text-slate-400">
                    {formatPct(exitMultiple.terminalValuePctOfEv, 1)}
                  </td>
                  <td className="py-2 text-right text-slate-400">
                    {formatPct(
                      0.5 *
                        (perpetuity.terminalValuePctOfEv +
                          exitMultiple.terminalValuePctOfEv),
                      1
                    )}
                  </td>
                </tr>
                <tr className="bg-[#131922] font-semibold">
                  <td className="py-2 px-2 font-sans text-slate-100">
                    Implied Enterprise Value (EV)
                  </td>
                  <td className="py-2 text-right text-slate-100">
                    {formatMoneyMillions(perpetuity.enterpriseValue, currency, 1)}
                  </td>
                  <td className="py-2 text-right text-slate-100">
                    {formatMoneyMillions(exitMultiple.enterpriseValue, currency, 1)}
                  </td>
                  <td className="py-2 pr-2 text-right text-sky-300">
                    {formatMoneyMillions(blended.enterpriseValue, currency, 1)}
                  </td>
                </tr>
                <tr>
                  <td className="py-2 font-sans text-slate-300">
                    (+) Cash &amp; Equivalents (2025A)
                  </td>
                  <td className="py-2 text-right text-emerald-300">
                    {formatMoneyMillions(perpetuity.plusCash, currency, 1)}
                  </td>
                  <td className="py-2 text-right text-emerald-300">
                    {formatMoneyMillions(exitMultiple.plusCash, currency, 1)}
                  </td>
                  <td className="py-2 text-right text-emerald-300">
                    {formatMoneyMillions(perpetuity.plusCash, currency, 1)}
                  </td>
                </tr>
                <tr>
                  <td className="py-2 font-sans text-slate-300">
                    (-) Total Debt &amp; Revolver (2025A)
                  </td>
                  <td className="py-2 text-right text-rose-300">
                    {formatMoneyMillions(-perpetuity.lessTotalDebt, currency, 1)}
                  </td>
                  <td className="py-2 text-right text-rose-300">
                    {formatMoneyMillions(-exitMultiple.lessTotalDebt, currency, 1)}
                  </td>
                  <td className="py-2 text-right text-rose-300">
                    {formatMoneyMillions(-perpetuity.lessTotalDebt, currency, 1)}
                  </td>
                </tr>
                <tr className="font-semibold">
                  <td className="py-2 font-sans text-slate-100">
                    Implied Equity Value
                  </td>
                  <td className="py-2 text-right text-slate-100">
                    {formatMoneyMillions(perpetuity.equityValue, currency, 1)}
                  </td>
                  <td className="py-2 text-right text-slate-100">
                    {formatMoneyMillions(exitMultiple.equityValue, currency, 1)}
                  </td>
                  <td className="py-2 text-right text-sky-300">
                    {formatMoneyMillions(blended.equityValue, currency, 1)}
                  </td>
                </tr>
                <tr className="bg-sky-500/10 font-bold border-t border-sky-500/30">
                  <td className="py-2.5 px-2 font-sans text-slate-50">
                    Implied Share Price ({perpetuity.sharesOutstanding.toFixed(1)}M sh)
                  </td>
                  <td className="py-2.5 text-right text-slate-50">
                    {formatSharePriceWithCode(perpetuity.impliedSharePrice, currency)}
                  </td>
                  <td className="py-2.5 text-right text-slate-50">
                    {formatSharePriceWithCode(exitMultiple.impliedSharePrice, currency)}
                  </td>
                  <td className="py-2.5 pr-2 text-right text-sky-300">
                    {formatSharePriceWithCode(blended.impliedSharePrice, currency)}
                  </td>
                </tr>
                <tr>
                  <td className="py-2 font-sans text-slate-400">
                    Upside / (Downside) vs. {formatSharePriceWithCode(marketPrice, currency)}
                  </td>
                  <td
                    className={`py-2 text-right font-semibold ${
                      perpetuity.upsidePct >= 0
                        ? 'text-emerald-400'
                        : 'text-rose-400'
                    }`}
                  >
                    {formatSignedPct(perpetuity.upsidePct, 1)}
                  </td>
                  <td
                    className={`py-2 text-right font-semibold ${
                      exitMultiple.upsidePct >= 0
                        ? 'text-emerald-400'
                        : 'text-rose-400'
                    }`}
                  >
                    {formatSignedPct(exitMultiple.upsidePct, 1)}
                  </td>
                  <td
                    className={`py-2 text-right font-semibold ${
                      blended.upsidePct >= 0 ? 'text-emerald-400' : 'text-rose-400'
                    }`}
                  >
                    {formatSignedPct(blended.upsidePct, 1)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {/* 5-Year Unlevered Free Cash Flow (UFCF) Build Table */}
      <section
        aria-label="Unlevered Free Cash Flow Schedule"
        className="rounded bg-[#0d1117] border border-[#1f2937] overflow-hidden"
      >
        <div className="px-4 py-3 border-b border-[#1f2937] bg-[#131922]/70 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
          <div>
            <h3 className="text-sm font-semibold text-slate-100">
              5-Year Unlevered Free Cash Flow (UFCF) Projection Bridge
            </h3>
            <p className="text-[11px] text-slate-400">
              UFCF = NOPAT + D&amp;A − CapEx − ΔNWC | End-of-year discounting matching Excel NPV()
            </p>
          </div>
          <span className="font-mono text-xs text-sky-300 font-semibold">
            Stage-1 Sum PV: {formatMoneyMillions(dcf.sumPvOfUfcf, currency, 1)}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-xs border-collapse">
            <thead>
              <tr className="border-b border-[#1f2937] bg-[#080a0e]">
                <th className="py-2.5 px-4 text-left font-semibold text-slate-300">
                  UFCF Line Item ({currency} M)
                </th>
                {ufcfSchedule.map((u) => (
                  <th
                    key={u.year}
                    className="py-2.5 px-3 text-right font-mono font-semibold text-sky-300"
                  >
                    {u.year} (t={u.periodIndex})
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1f2937]/50 font-mono tabular-nums">
              <tr>
                <td className="py-2 px-4 font-sans font-medium text-slate-200">
                  EBIT (Operating Income)
                </td>
                {ufcfSchedule.map((u) => (
                  <td key={u.year} className="py-2 px-3 text-right text-slate-200">
                    {formatAccountingCell(u.ebit, 1).text}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-2 px-4 pl-7 font-sans text-slate-400">
                  (-) Cash Taxes on EBIT ({formatPct(wacc.taxRate, 1)})
                </td>
                {ufcfSchedule.map((u) => (
                  <td key={u.year} className="py-2 px-3 text-right text-rose-300">
                    {formatAccountingCell(-u.taxesOnEbit, 1).text}
                  </td>
                ))}
              </tr>
              <tr className="bg-[#131922]/60 font-semibold">
                <td className="py-2 px-4 font-sans text-slate-100">
                  NOPAT (Net Operating Profit After Tax)
                </td>
                {ufcfSchedule.map((u) => (
                  <td key={u.year} className="py-2 px-3 text-right text-slate-100">
                    {formatAccountingCell(u.nopat, 1).text}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-2 px-4 pl-7 font-sans text-slate-300">
                  (+) Depreciation &amp; Amortization (D&amp;A)
                </td>
                {ufcfSchedule.map((u) => (
                  <td key={u.year} className="py-2 px-3 text-right text-slate-300">
                    {formatAccountingCell(u.da, 1).text}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-2 px-4 pl-7 font-sans text-slate-300">
                  (-) Capital Expenditures (CapEx)
                </td>
                {ufcfSchedule.map((u) => (
                  <td key={u.year} className="py-2 px-3 text-right text-rose-300">
                    {formatAccountingCell(-u.capexPositive, 1).text}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-2 px-4 pl-7 font-sans text-slate-300">
                  (-) Increase / (+) Decrease in NWC
                </td>
                {ufcfSchedule.map((u) => {
                  const cell = formatAccountingCell(-u.deltaNWC, 1);
                  return (
                    <td
                      key={u.year}
                      className={`py-2 px-3 text-right ${
                        cell.isNegative ? 'text-rose-300' : 'text-slate-300'
                      }`}
                    >
                      {cell.text}
                    </td>
                  );
                })}
              </tr>
              <tr className="bg-[#131922] font-semibold border-t border-[#283548]">
                <td className="py-2 px-4 font-sans text-sky-200">
                  Unlevered Free Cash Flow (UFCF)
                </td>
                {ufcfSchedule.map((u) => (
                  <td key={u.year} className="py-2 px-3 text-right text-sky-200">
                    {formatAccountingCell(u.ufcf, 1).text}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-2 px-4 pl-7 font-sans text-slate-400">
                  Discount Factor @ {formatPct(wacc.effectiveWacc, 2)}
                </td>
                {ufcfSchedule.map((u) => (
                  <td key={u.year} className="py-2 px-3 text-right text-slate-400">
                    {u.discountFactor.toFixed(4)}
                  </td>
                ))}
              </tr>
              <tr className="bg-sky-500/10 font-bold">
                <td className="py-2.5 px-4 font-sans text-slate-100">
                  Present Value of UFCF
                </td>
                {ufcfSchedule.map((u) => (
                  <td key={u.year} className="py-2.5 px-3 text-right text-sky-300">
                    {formatAccountingCell(u.pvOfUfcf, 1).text}
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {/* Dual 5x5 Sensitivity Heatmaps */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        {renderSensitivityHeatmap(
          'WACC vs. Terminal Growth Rate (TGR)',
          'Implied Share Price sensitivity under Gordon Growth Perpetuity method',
          dcf.sensitivityWaccVsTgr,
          false
        )}
        {renderSensitivityHeatmap(
          'WACC vs. Exit EV / EBITDA Multiple',
          'Implied Share Price sensitivity under Terminal Multiple method',
          dcf.sensitivityWaccVsExitMultiple,
          true
        )}
      </div>
    </div>
  );
};
