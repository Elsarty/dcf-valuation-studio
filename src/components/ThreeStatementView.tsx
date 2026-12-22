import React, { useState } from 'react';
import { ShieldCheck, AlertTriangle } from 'lucide-react';
import type { FullModelOutput } from '../engine';
import { formatAccountingCell, formatPct } from './formatters';

interface ThreeStatementViewProps {
  model: FullModelOutput;
}

type StatementFilter = 'all' | 'is' | 'bs' | 'cfs';

interface RowSpec {
  label: string;
  values: Array<number | null>;
  format: 'money' | 'pct' | 'check';
  isSubtotal?: boolean;
  isTotal?: boolean;
  indent?: boolean;
  hideZero2023?: boolean;
}

export const ThreeStatementView: React.FC<ThreeStatementViewProps> = ({
  model,
}) => {
  const [filter, setFilter] = useState<StatementFilter>('all');
  const { currency, years, incomeStatement, balanceSheet, cashFlowStatement } =
    model;

  const checkFormatted = Math.abs(model.maxAbsBalanceDiff).toFixed(2);

  const isRows: RowSpec[] = [
    {
      label: 'Revenue',
      values: incomeStatement.map((y) => y.revenue),
      format: 'money',
      isSubtotal: true,
    },
    {
      label: 'YoY Revenue Growth (%)',
      values: incomeStatement.map((y) => y.revenueGrowth),
      format: 'pct',
      indent: true,
    },
    {
      label: 'Cost of Goods Sold (COGS)',
      values: incomeStatement.map((y) => -y.cogs),
      format: 'money',
      indent: true,
    },
    {
      label: 'Gross Profit',
      values: incomeStatement.map((y) => y.grossProfit),
      format: 'money',
      isSubtotal: true,
    },
    {
      label: 'Gross Margin (%)',
      values: incomeStatement.map((y) => y.grossMargin),
      format: 'pct',
      indent: true,
    },
    {
      label: 'Research & Development (R&D)',
      values: incomeStatement.map((y) => -y.rdExpense),
      format: 'money',
      indent: true,
    },
    {
      label: 'Sales & Marketing (S&M)',
      values: incomeStatement.map((y) => -y.smExpense),
      format: 'money',
      indent: true,
    },
    {
      label: 'General & Administrative (G&A)',
      values: incomeStatement.map((y) => -y.gaExpense),
      format: 'money',
      indent: true,
    },
    {
      label: 'Total Operating Expenses (OpEx)',
      values: incomeStatement.map((y) => -y.totalOpex),
      format: 'money',
      isSubtotal: true,
    },
    {
      label: 'EBITDA',
      values: incomeStatement.map((y) => y.ebitda),
      format: 'money',
      isSubtotal: true,
    },
    {
      label: 'EBITDA Margin (%)',
      values: incomeStatement.map((y) => y.ebitdaMargin),
      format: 'pct',
      indent: true,
    },
    {
      label: 'Depreciation & Amortization (D&A)',
      values: incomeStatement.map((y) => -y.da),
      format: 'money',
      indent: true,
    },
    {
      label: 'EBIT (Operating Income)',
      values: incomeStatement.map((y) => y.ebit),
      format: 'money',
      isSubtotal: true,
    },
    {
      label: 'EBIT Margin (%)',
      values: incomeStatement.map((y) => y.ebitMargin),
      format: 'pct',
      indent: true,
    },
    {
      label: 'Interest Expense (BoP Debt & Revolver)',
      values: incomeStatement.map((y) => -y.interestExpense),
      format: 'money',
      indent: true,
    },
    {
      label: 'Earnings Before Taxes (EBT)',
      values: incomeStatement.map((y) => y.ebt),
      format: 'money',
      isSubtotal: true,
    },
    {
      label: 'Income Tax Expense',
      values: incomeStatement.map((y) => -y.taxExpense),
      format: 'money',
      indent: true,
    },
    {
      label: 'Net Income',
      values: incomeStatement.map((y) => y.netIncome),
      format: 'money',
      isTotal: true,
    },
    {
      label: 'Net Profit Margin (%)',
      values: incomeStatement.map((y) => y.netMargin),
      format: 'pct',
      indent: true,
    },
  ];

  const bsRows: RowSpec[] = [
    {
      label: 'Cash & Cash Equivalents',
      values: balanceSheet.map((y) => y.cash),
      format: 'money',
      indent: true,
    },
    {
      label: 'Accounts Receivable',
      values: balanceSheet.map((y) => y.accountsReceivable),
      format: 'money',
      indent: true,
    },
    {
      label: 'Inventory',
      values: balanceSheet.map((y) => y.inventory),
      format: 'money',
      indent: true,
    },
    {
      label: 'Total Current Assets',
      values: balanceSheet.map((y) => y.totalCurrentAssets),
      format: 'money',
      isSubtotal: true,
    },
    {
      label: 'Net Property, Plant & Equipment (PP&E)',
      values: balanceSheet.map((y) => y.netPPE),
      format: 'money',
      indent: true,
    },
    {
      label: 'Total Assets',
      values: balanceSheet.map((y) => y.totalAssets),
      format: 'money',
      isTotal: true,
    },
    {
      label: 'Accounts Payable',
      values: balanceSheet.map((y) => y.accountsPayable),
      format: 'money',
      indent: true,
    },
    {
      label: 'Revolving Credit Facility (Liquidity Plug)',
      values: balanceSheet.map((y) => y.revolver),
      format: 'money',
      indent: true,
    },
    {
      label: 'Total Current Liabilities',
      values: balanceSheet.map((y) => y.totalCurrentLiabilities),
      format: 'money',
      isSubtotal: true,
    },
    {
      label: 'Long-Term Debt (Scheduled Amort + Sweep)',
      values: balanceSheet.map((y) => y.longTermDebt),
      format: 'money',
      indent: true,
    },
    {
      label: 'Total Liabilities',
      values: balanceSheet.map((y) => y.totalLiabilities),
      format: 'money',
      isSubtotal: true,
    },
    {
      label: 'Common Stock & Paid-In Capital',
      values: balanceSheet.map((y) => y.commonStock),
      format: 'money',
      indent: true,
    },
    {
      label: 'Retained Earnings',
      values: balanceSheet.map((y) => y.retainedEarnings),
      format: 'money',
      indent: true,
    },
    {
      label: "Total Shareholders' Equity",
      values: balanceSheet.map((y) => y.totalEquity),
      format: 'money',
      isSubtotal: true,
    },
    {
      label: 'Total Liabilities & Equity',
      values: balanceSheet.map((y) => y.totalLiabilitiesAndEquity),
      format: 'money',
      isTotal: true,
    },
    {
      label: 'Balance Check: Assets - (Liabilities + Equity)',
      values: balanceSheet.map((y) => y.balanceCheck),
      format: 'check',
    },
  ];

  const cfsRows: RowSpec[] = [
    {
      label: 'Net Income',
      values: cashFlowStatement.map((y, idx) => (idx === 0 ? null : y.netIncome)),
      format: 'money',
      indent: true,
      hideZero2023: true,
    },
    {
      label: 'Depreciation & Amortization (D&A)',
      values: cashFlowStatement.map((y, idx) => (idx === 0 ? null : y.da)),
      format: 'money',
      indent: true,
      hideZero2023: true,
    },
    {
      label: '(Increase) / Decrease in Accounts Receivable',
      values: cashFlowStatement.map((y, idx) => (idx === 0 ? null : y.changeInAR)),
      format: 'money',
      indent: true,
      hideZero2023: true,
    },
    {
      label: '(Increase) / Decrease in Inventory',
      values: cashFlowStatement.map((y, idx) =>
        idx === 0 ? null : y.changeInInventory
      ),
      format: 'money',
      indent: true,
      hideZero2023: true,
    },
    {
      label: 'Increase / (Decrease) in Accounts Payable',
      values: cashFlowStatement.map((y, idx) => (idx === 0 ? null : y.changeInAP)),
      format: 'money',
      indent: true,
      hideZero2023: true,
    },
    {
      label: 'Cash Flow from Operations (CFO)',
      values: cashFlowStatement.map((y, idx) =>
        idx === 0 ? null : y.cashFromOperations
      ),
      format: 'money',
      isSubtotal: true,
    },
    {
      label: 'Capital Expenditures (CapEx)',
      values: cashFlowStatement.map((y, idx) => (idx === 0 ? null : y.capex)),
      format: 'money',
      indent: true,
    },
    {
      label: 'Cash Flow from Investing (CFI)',
      values: cashFlowStatement.map((y, idx) =>
        idx === 0 ? null : y.cashFromInvesting
      ),
      format: 'money',
      isSubtotal: true,
    },
    {
      label: 'Long-Term Debt Issuance / (Repayment & Sweep)',
      values: cashFlowStatement.map((y, idx) =>
        idx === 0 ? null : y.ltDebtChange
      ),
      format: 'money',
      indent: true,
    },
    {
      label: 'Revolver Draw / (Paydown)',
      values: cashFlowStatement.map((y, idx) =>
        idx === 0 ? null : y.revolverChange
      ),
      format: 'money',
      indent: true,
    },
    {
      label: 'Cash Flow from Financing (CFF)',
      values: cashFlowStatement.map((y, idx) =>
        idx === 0 ? null : y.cashFromFinancing
      ),
      format: 'money',
      isSubtotal: true,
    },
    {
      label: 'Net Change in Cash',
      values: cashFlowStatement.map((y, idx) =>
        idx === 0 ? null : y.netChangeInCash
      ),
      format: 'money',
      isSubtotal: true,
    },
    {
      label: 'Beginning Cash Balance',
      values: cashFlowStatement.map((y) => y.beginningCash),
      format: 'money',
      indent: true,
    },
    {
      label: 'Ending Cash Balance',
      values: cashFlowStatement.map((y) => y.endingCash),
      format: 'money',
      isTotal: true,
    },
  ];

  const renderTableCard = (title: string, subtitle: string, rows: RowSpec[]) => (
    <section className="rounded bg-[#0d1117] border border-[#1f2937] overflow-hidden">
      <div className="px-4 py-3 border-b border-[#1f2937] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 bg-[#131922]/70">
        <div>
          <h3 className="text-sm font-semibold text-slate-100">{title}</h3>
          <p className="text-[11px] text-slate-400">{subtitle}</p>
        </div>
        <span className="font-mono text-[11px] text-slate-400">
          Units: {currency} Millions
        </span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[780px] text-xs border-collapse">
          <thead>
            <tr className="border-b border-[#1f2937] bg-[#080a0e]">
              <th className="py-2.5 px-4 text-left font-semibold text-slate-300 w-[290px] sticky left-0 bg-[#080a0e] z-10">
                Line Item ({currency} M)
              </th>
              {years.map((yr, idx) => {
                const isForecast = idx >= 3;
                return (
                  <th
                    key={yr}
                    className={`py-2.5 px-3 text-right font-mono font-semibold ${
                      isForecast
                        ? 'text-sky-300 bg-sky-500/[0.04]'
                        : 'text-slate-400'
                    }`}
                  >
                    <div>{yr}</div>
                    <div className="text-[9px] font-normal uppercase tracking-wider opacity-75">
                      {isForecast ? 'Forecast' : 'Actual'}
                    </div>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#1f2937]/50">
            {rows.map((row) => {
              const isCheck = row.format === 'check';
              let trClass = 'hover:bg-[#18202c]/50 transition-colors';
              if (isCheck) {
                trClass = 'bg-emerald-500/10 border-t border-emerald-500/30';
              } else if (row.isTotal) {
                trClass =
                  'bg-[#131922] font-semibold border-t border-b-2 border-[#283548]';
              } else if (row.isSubtotal) {
                trClass = 'bg-[#131922]/55 font-semibold';
              }

              return (
                <tr key={row.label} className={trClass}>
                  <td
                    className={`py-2 px-4 sticky left-0 z-10 ${
                      isCheck
                        ? 'bg-[#0c1f1c] text-emerald-300 font-semibold'
                        : row.isTotal
                        ? 'bg-[#131922] text-slate-100 font-semibold'
                        : row.isSubtotal
                        ? 'bg-[#10161e] text-slate-200 font-semibold'
                        : row.format === 'pct'
                        ? 'bg-[#0d1117] text-slate-400 italic pl-7'
                        : row.indent
                        ? 'bg-[#0d1117] text-slate-300 pl-7'
                        : 'bg-[#0d1117] text-slate-200'
                    }`}
                  >
                    {row.label}
                  </td>

                  {row.values.map((val, colIdx) => {
                    const isForecast = colIdx >= 3;
                    if (val === null) {
                      return (
                        <td
                          key={years[colIdx]}
                          className="py-2 px-3 text-right font-mono tabular-nums text-slate-600"
                        >
                          —
                        </td>
                      );
                    }

                    if (row.format === 'pct') {
                      return (
                        <td
                          key={years[colIdx]}
                          className={`py-2 px-3 text-right font-mono tabular-nums text-[11px] ${
                            val < 0 ? 'text-rose-400' : 'text-slate-400'
                          } ${isForecast ? 'bg-sky-500/[0.02]' : ''}`}
                        >
                          {formatPct(val, 1)}
                        </td>
                      );
                    }

                    if (row.format === 'check') {
                      const ok = Math.abs(val) < 0.001;
                      return (
                        <td
                          key={years[colIdx]}
                          className={`py-2 px-3 text-right font-mono tabular-nums font-bold ${
                            ok ? 'text-emerald-400' : 'text-rose-400'
                          }`}
                        >
                          {Math.abs(val) < 0.005 ? '0.00' : val.toFixed(2)}
                        </td>
                      );
                    }

                    const cell = formatAccountingCell(val, 1);
                    return (
                      <td
                        key={years[colIdx]}
                        className={`py-2 px-3 text-right font-mono tabular-nums ${
                          cell.isNegative
                            ? 'text-rose-300'
                            : row.isTotal
                            ? 'text-sky-200'
                            : row.isSubtotal
                            ? 'text-slate-100'
                            : 'text-slate-300'
                        } ${isForecast ? 'bg-sky-500/[0.02]' : ''}`}
                      >
                        {cell.text}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );

  return (
    <div className="space-y-4">
      {/* Audit Header Bar with Explicit Live Balance Check Badge */}
      <div className="rounded bg-[#0d1117] border border-[#1f2937] p-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <div
            id="balance-check-badge"
            className={`inline-flex items-center gap-2 px-3 py-1.5 rounded font-mono tabular-nums text-xs font-bold border ${
              model.allBalanced
                ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                : 'bg-rose-500/15 border-rose-500/40 text-rose-300'
            }`}
          >
            {model.allBalanced ? (
              <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
            )}
            <span>
              Balance Check: {checkFormatted}{' '}
              {model.allBalanced ? 'PASS' : 'FAIL'}
            </span>
          </div>

          <span className="text-xs text-slate-400">
            Revolver &amp; Excess Cash Sweep dynamically balance Assets = Liabilities + Equity across all 8 periods ({currency} M)
          </span>
        </div>

        {/* Statement Filter Pills */}
        <div
          role="group"
          aria-label="Statement Filter"
          className="inline-flex items-center p-0.5 rounded bg-[#080a0e] border border-[#1f2937] self-start sm:self-auto"
        >
          {(
            [
              ['all', 'All Statements'],
              ['is', 'Income Statement'],
              ['bs', 'Balance Sheet'],
              ['cfs', 'Cash Flow'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setFilter(id)}
              className={`px-2.5 py-1 rounded text-xs font-medium transition-colors ${
                filter === id
                  ? 'bg-[#18202c] text-sky-300 border border-[#283548]'
                  : 'text-slate-400 hover:text-slate-200 border border-transparent'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {(filter === 'all' || filter === 'is') &&
        renderTableCard(
          'Consolidated Income Statement',
          'Top-line growth, gross margin profile, R&D / S&M / G&A operating leverage, and non-circular BoP debt interest',
          isRows
        )}

      {(filter === 'all' || filter === 'bs') &&
        renderTableCard(
          'Consolidated Balance Sheet',
          'Working capital driven by DSO/DIO/DPO, Net PP&E roll-forward, Revolving Credit Facility plug, and LT Debt sweep',
          bsRows
        )}

      {(filter === 'all' || filter === 'cfs') &&
        renderTableCard(
          'Consolidated Cash Flow Statement (Indirect Method)',
          'Full reconciliation of Net Income, D&A, Working Capital movements, CapEx, and Financing cash flows',
          cfsRows
        )}
    </div>
  );
};
