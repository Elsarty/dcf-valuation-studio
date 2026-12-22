import React, { useEffect, useState } from 'react';
import { ChevronDown, ChevronRight, RotateCcw, SlidersHorizontal, X } from 'lucide-react';
import type { FullModelOutput, ModelAssumptions } from '../engine';
import { formatMultiple, formatPct, formatSignedPct } from './formatters';

interface AssumptionsSidebarProps {
  assumptions: ModelAssumptions;
  model: FullModelOutput;
  hasCustomOverrides: boolean;
  isMobileOpen: boolean;
  onCloseMobile: () => void;
  onUpdateAssumptions: (patch: Partial<ModelAssumptions>) => void;
  onResetDefaults: () => void;
}

interface SliderRowProps {
  id: string;
  label: string;
  badgeText: string;
  badgeTone?: 'default' | 'positive' | 'negative' | 'warning';
  min: number;
  max: number;
  step: number;
  value: number;
  minLabel: string;
  maxLabel: string;
  subNote?: React.ReactNode;
  headerAction?: React.ReactNode;
  onChange: (newVal: number) => void;
}

const SliderRow: React.FC<SliderRowProps> = ({
  id,
  label,
  badgeText,
  badgeTone = 'default',
  min,
  max,
  step,
  value,
  minLabel,
  maxLabel,
  subNote,
  headerAction,
  onChange,
}) => {
  let badgeClass = 'bg-[#18202c] border-[#283548] text-sky-300';
  if (badgeTone === 'positive') {
    badgeClass = 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300';
  } else if (badgeTone === 'negative') {
    badgeClass = 'bg-rose-500/10 border-rose-500/30 text-rose-300';
  } else if (badgeTone === 'warning') {
    badgeClass = 'bg-amber-500/10 border-amber-500/30 text-amber-300';
  }

  return (
    <div className="py-2.5 border-b border-[#1f2937]/80 last:border-b-0">
      <div className="flex items-center justify-between gap-2 mb-1.5">
        <div className="flex items-center gap-1.5 min-w-0">
          <label
            htmlFor={id}
            className="text-xs font-medium text-slate-200 truncate cursor-pointer"
          >
            {label}
          </label>
          {headerAction}
        </div>
        <span
          className={`font-mono tabular-nums text-xs font-semibold px-2 py-0.5 rounded border shrink-0 ${badgeClass}`}
        >
          {badgeText}
        </span>
      </div>

      <input
        id={id}
        type="range"
        aria-label={label}
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="inst-slider"
      />

      <div className="flex items-center justify-between text-[10px] font-mono tabular-nums text-slate-500 mt-1">
        <span>{minLabel}</span>
        <span>{maxLabel}</span>
      </div>

      {subNote && <div className="mt-1 text-[11px] text-slate-400">{subNote}</div>}
    </div>
  );
};

export const AssumptionsSidebar: React.FC<AssumptionsSidebarProps> = ({
  assumptions,
  model,
  hasCustomOverrides,
  isMobileOpen,
  onCloseMobile,
  onUpdateAssumptions,
  onResetDefaults,
}) => {
  const [companySectionOpen, setCompanySectionOpen] = useState<boolean>(
    assumptions.presetId === 'custom'
  );
  const [wcCapmSectionOpen, setWcCapmSectionOpen] = useState<boolean>(
    assumptions.presetId === 'custom'
  );

  useEffect(() => {
    if (assumptions.presetId === 'custom') {
      setCompanySectionOpen(true);
      setWcCapmSectionOpen(true);
    }
  }, [assumptions.presetId]);

  const effectiveWacc = model.dcf.wacc.effectiveWacc;
  const calculatedWacc = model.dcf.wacc.calculatedWacc;
  const isManualWacc = assumptions.waccOverride !== null;

  const year5Growth = Math.max(
    -0.45,
    assumptions.revenueGrowth + 4 * assumptions.growthFadePerYear
  );
  const impliedEbitdaMargin = assumptions.grossMargin - assumptions.opexPct;
  const scaledCurrentSharePrice =
    assumptions.currentSharePrice * model.effectiveFxScale;

  const panelContent = (
    <div className="flex flex-col h-full bg-[#0d1117] text-slate-100 select-none">
      {/* Sidebar Header */}
      <div className="px-4 py-3 border-b border-[#1f2937] flex items-center justify-between gap-2 bg-[#0d1117]">
        <div className="flex items-center gap-2 min-w-0">
          <SlidersHorizontal className="w-3.5 h-3.5 text-sky-400 shrink-0" />
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-200 truncate">
            Live Assumptions
          </h2>
          {hasCustomOverrides && (
            <span className="font-mono text-[10px] font-semibold px-1.5 py-0.5 rounded bg-amber-500/10 border border-amber-500/30 text-amber-400">
              CUSTOM
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          {hasCustomOverrides && (
            <button
              type="button"
              onClick={onResetDefaults}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-400 hover:text-sky-300 px-1.5 py-0.5 rounded hover:bg-[#18202c] transition-colors"
              title="Reset sliders to scenario baseline"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reset</span>
            </button>
          )}
          <button
            type="button"
            onClick={onCloseMobile}
            className="xl:hidden p-1 rounded hover:bg-[#18202c] text-slate-400 hover:text-slate-100"
            aria-label="Close Assumptions Drawer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Scrollable Sliders & Inputs */}
      <div className="flex-1 overflow-y-auto px-4 py-2 space-y-3">
        {/* Core Operating & Valuation Sliders */}
        <section aria-label="Core Operating and Valuation Sliders">
          <div className="pt-1 pb-1 flex items-center justify-between">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Operating &amp; Valuation Drivers
            </span>
            <span className="font-mono text-[10px] text-slate-500">Real-Time</span>
          </div>

          {/* 1. Revenue Growth */}
          <SliderRow
            id="slider-rev-growth"
            label="Revenue Growth (2026E)"
            badgeText={formatSignedPct(assumptions.revenueGrowth, 1)}
            badgeTone={
              assumptions.revenueGrowth > 0
                ? 'positive'
                : assumptions.revenueGrowth < 0
                ? 'negative'
                : 'default'
            }
            min={-10}
            max={50}
            step={0.5}
            value={Number((assumptions.revenueGrowth * 100).toFixed(2))}
            minLabel="-10.0%"
            maxLabel="+50.0%"
            subNote={
              <span className="font-mono tabular-nums text-[10px] text-slate-400">
                2030E Fade Target: {formatSignedPct(year5Growth, 1)} ({formatSignedPct(assumptions.growthFadePerYear, 1)}/yr)
              </span>
            }
            onChange={(val) => onUpdateAssumptions({ revenueGrowth: val / 100 })}
          />

          {/* 2. Gross Margin */}
          <SliderRow
            id="slider-gross-margin"
            label="Gross Margin"
            badgeText={formatPct(assumptions.grossMargin, 1)}
            min={15}
            max={90}
            step={0.5}
            value={Number((assumptions.grossMargin * 100).toFixed(2))}
            minLabel="15.0%"
            maxLabel="90.0%"
            onChange={(val) => onUpdateAssumptions({ grossMargin: val / 100 })}
          />

          {/* 3. OpEx % of Revenue */}
          <SliderRow
            id="slider-opex-pct"
            label="OpEx % of Revenue"
            badgeText={formatPct(assumptions.opexPct, 1)}
            min={10}
            max={75}
            step={0.5}
            value={Number((assumptions.opexPct * 100).toFixed(2))}
            minLabel="10.0%"
            maxLabel="75.0%"
            subNote={
              <span className="font-mono tabular-nums text-[10px] text-slate-400">
                Implied Forecast EBITDA Margin:{' '}
                <span
                  className={
                    impliedEbitdaMargin >= 0 ? 'text-emerald-400' : 'text-rose-400'
                  }
                >
                  {formatPct(impliedEbitdaMargin, 1)}
                </span>
              </span>
            }
            onChange={(val) => onUpdateAssumptions({ opexPct: val / 100 })}
          />

          {/* 4. CapEx % of Revenue */}
          <SliderRow
            id="slider-capex-pct"
            label="CapEx % of Revenue"
            badgeText={formatPct(assumptions.capexPct, 1)}
            min={1}
            max={20}
            step={0.5}
            value={Number((assumptions.capexPct * 100).toFixed(2))}
            minLabel="1.0%"
            maxLabel="20.0%"
            onChange={(val) => onUpdateAssumptions({ capexPct: val / 100 })}
          />

          {/* 5. WACC */}
          <SliderRow
            id="slider-wacc"
            label="WACC"
            badgeText={formatPct(effectiveWacc, 2)}
            badgeTone={isManualWacc ? 'warning' : 'default'}
            min={5}
            max={35}
            step={0.25}
            value={Number((effectiveWacc * 100).toFixed(2))}
            minLabel="5.00%"
            maxLabel="35.00%"
            headerAction={
              isManualWacc ? (
                <button
                  type="button"
                  onClick={() => onUpdateAssumptions({ waccOverride: null })}
                  className="text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/40 text-sky-300 transition-colors"
                  title="Reset WACC to calculated CAPM WACC"
                >
                  Auto CAPM
                </button>
              ) : (
                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-emerald-500/10 border border-emerald-500/25 text-emerald-400">
                  CAPM
                </span>
              )
            }
            subNote={
              isManualWacc ? (
                <span className="font-mono tabular-nums text-[10px] text-amber-400/90">
                  Manual override active (CAPM WACC: {formatPct(calculatedWacc, 2)})
                </span>
              ) : (
                <span className="font-mono tabular-nums text-[10px] text-slate-400">
                  Derived via CAPM Ke &amp; After-Tax Kd ({assumptions.currency})
                </span>
              )
            }
            onChange={(val) => onUpdateAssumptions({ waccOverride: val / 100 })}
          />

          {/* 6. Terminal Growth Rate */}
          <SliderRow
            id="slider-tgr"
            label="Terminal Growth Rate"
            badgeText={formatPct(assumptions.terminalGrowthRate, 2)}
            min={0.5}
            max={14.0}
            step={0.25}
            value={Number((assumptions.terminalGrowthRate * 100).toFixed(2))}
            minLabel="0.50%"
            maxLabel="14.00%"
            subNote={
              assumptions.terminalGrowthRate >= effectiveWacc - 0.005 ? (
                <span className="text-[10px] text-amber-400 font-mono">
                  Min 0.50% WACC-TGR spread guard enforced
                </span>
              ) : undefined
            }
            onChange={(val) =>
              onUpdateAssumptions({ terminalGrowthRate: val / 100 })
            }
          />

          {/* 7. Exit EV/EBITDA Multiple */}
          <SliderRow
            id="slider-exit-mult"
            label="Exit EV/EBITDA Multiple"
            badgeText={formatMultiple(assumptions.exitMultiple, 1)}
            min={4.0}
            max={30.0}
            step={0.5}
            value={Number(assumptions.exitMultiple.toFixed(1))}
            minLabel="4.0x"
            maxLabel="30.0x"
            onChange={(val) => onUpdateAssumptions({ exitMultiple: val })}
          />

          {/* 8. FX Sensitivity Multiplier */}
          <SliderRow
            id="slider-fx-mult"
            label="FX Sensitivity Multiplier"
            badgeText={`${assumptions.fxMultiplier.toFixed(2)}x`}
            badgeTone={assumptions.fxMultiplier !== 1 ? 'warning' : 'default'}
            min={0.7}
            max={1.4}
            step={0.05}
            value={Number(assumptions.fxMultiplier.toFixed(2))}
            minLabel="0.70x"
            maxLabel="1.40x"
            subNote={
              <span className="font-mono tabular-nums text-[10px] text-slate-400">
                Effective Scale: {model.effectiveFxScale.toFixed(2)}x ({(assumptions.baseFxRate * assumptions.fxMultiplier).toFixed(2)} EGP/USD)
              </span>
            }
            onChange={(val) => onUpdateAssumptions({ fxMultiplier: val })}
          />
        </section>

        {/* Accordion 1: Company & Share Parameters */}
        <section className="rounded bg-[#131922] border border-[#1f2937]">
          <button
            type="button"
            onClick={() => setCompanySectionOpen((prev) => !prev)}
            className="w-full px-3 py-2 flex items-center justify-between text-left text-[11px] font-semibold uppercase tracking-wider text-slate-300 hover:text-slate-100"
          >
            <span>Company &amp; Share Profile</span>
            {companySectionOpen ? (
              <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
            ) : (
              <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
            )}
          </button>

          {companySectionOpen && (
            <div className="px-3 pb-3 pt-1 space-y-2.5 border-t border-[#1f2937]">
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">
                  Company Name
                </label>
                <input
                  type="text"
                  value={assumptions.companyName}
                  onChange={(e) =>
                    onUpdateAssumptions({ companyName: e.target.value })
                  }
                  className="w-full px-2.5 py-1.5 rounded bg-[#080a0e] border border-[#283548] text-xs text-slate-100 focus:outline-none focus:border-sky-400"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">
                    Ticker
                  </label>
                  <input
                    type="text"
                    maxLength={8}
                    value={assumptions.ticker}
                    onChange={(e) =>
                      onUpdateAssumptions({
                        ticker: e.target.value.toUpperCase(),
                      })
                    }
                    className="w-full px-2.5 py-1.5 rounded bg-[#080a0e] border border-[#283548] font-mono text-xs text-slate-100 uppercase focus:outline-none focus:border-sky-400"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">
                    Shares Out (M)
                  </label>
                  <input
                    type="number"
                    min={0.1}
                    step={1}
                    value={Number(assumptions.sharesOutstanding.toFixed(2))}
                    onChange={(e) => {
                      const val = parseFloat(e.target.value);
                      if (Number.isFinite(val) && val > 0) {
                        onUpdateAssumptions({ sharesOutstanding: val });
                      }
                    }}
                    className="w-full px-2.5 py-1.5 rounded bg-[#080a0e] border border-[#283548] font-mono tabular-nums text-xs text-slate-100 focus:outline-none focus:border-sky-400"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">
                    Market Price ({assumptions.currency})
                  </label>
                  <input
                    type="number"
                    min={0.01}
                    step={0.5}
                    value={Number(scaledCurrentSharePrice.toFixed(2))}
                    onChange={(e) => {
                      const val = parseFloat(e.target.value);
                      if (
                        Number.isFinite(val) &&
                        val > 0 &&
                        model.effectiveFxScale > 0
                      ) {
                        onUpdateAssumptions({
                          currentSharePrice: val / model.effectiveFxScale,
                        });
                      }
                    }}
                    className="w-full px-2.5 py-1.5 rounded bg-[#080a0e] border border-[#283548] font-mono tabular-nums text-xs text-slate-100 focus:outline-none focus:border-sky-400"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">
                    Base EGP/USD
                  </label>
                  <input
                    type="number"
                    min={1}
                    step={0.5}
                    value={Number(assumptions.baseFxRate.toFixed(2))}
                    onChange={(e) => {
                      const val = parseFloat(e.target.value);
                      if (Number.isFinite(val) && val > 0) {
                        onUpdateAssumptions({ baseFxRate: val });
                      }
                    }}
                    className="w-full px-2.5 py-1.5 rounded bg-[#080a0e] border border-[#283548] font-mono tabular-nums text-xs text-slate-100 focus:outline-none focus:border-sky-400"
                  />
                </div>
              </div>
            </div>
          )}
        </section>

        {/* Accordion 2: Working Capital, Tax & CAPM Parameters */}
        <section className="rounded bg-[#131922] border border-[#1f2937]">
          <button
            type="button"
            onClick={() => setWcCapmSectionOpen((prev) => !prev)}
            className="w-full px-3 py-2 flex items-center justify-between text-left text-[11px] font-semibold uppercase tracking-wider text-slate-300 hover:text-slate-100"
          >
            <span>Working Capital &amp; CAPM Inputs</span>
            {wcCapmSectionOpen ? (
              <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
            ) : (
              <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
            )}
          </button>

          {wcCapmSectionOpen && (
            <div className="px-3 pb-3 pt-2 space-y-2.5 border-t border-[#1f2937]">
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-[10px] text-slate-400 mb-1">
                    DSO (Days)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={240}
                    step={1}
                    value={Math.round(assumptions.dso)}
                    onChange={(e) => {
                      const val = parseFloat(e.target.value);
                      if (Number.isFinite(val) && val >= 0) {
                        onUpdateAssumptions({ dso: val });
                      }
                    }}
                    className="w-full px-2 py-1 rounded bg-[#080a0e] border border-[#283548] font-mono tabular-nums text-xs text-slate-100 focus:outline-none focus:border-sky-400"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-slate-400 mb-1">
                    DIO (Days)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={240}
                    step={1}
                    value={Math.round(assumptions.dio)}
                    onChange={(e) => {
                      const val = parseFloat(e.target.value);
                      if (Number.isFinite(val) && val >= 0) {
                        onUpdateAssumptions({ dio: val });
                      }
                    }}
                    className="w-full px-2 py-1 rounded bg-[#080a0e] border border-[#283548] font-mono tabular-nums text-xs text-slate-100 focus:outline-none focus:border-sky-400"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-slate-400 mb-1">
                    DPO (Days)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={240}
                    step={1}
                    value={Math.round(assumptions.dpo)}
                    onChange={(e) => {
                      const val = parseFloat(e.target.value);
                      if (Number.isFinite(val) && val >= 0) {
                        onUpdateAssumptions({ dpo: val });
                      }
                    }}
                    className="w-full px-2 py-1 rounded bg-[#080a0e] border border-[#283548] font-mono tabular-nums text-xs text-slate-100 focus:outline-none focus:border-sky-400"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] text-slate-400 mb-1">
                    Tax Rate (%)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={60}
                    step={0.5}
                    value={Number((assumptions.taxRate * 100).toFixed(1))}
                    onChange={(e) => {
                      const val = parseFloat(e.target.value);
                      if (Number.isFinite(val) && val >= 0 && val <= 60) {
                        onUpdateAssumptions({ taxRate: val / 100 });
                      }
                    }}
                    className="w-full px-2 py-1 rounded bg-[#080a0e] border border-[#283548] font-mono tabular-nums text-xs text-slate-100 focus:outline-none focus:border-sky-400"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-slate-400 mb-1">
                    D&amp;A (% Rev)
                  </label>
                  <input
                    type="number"
                    min={0.5}
                    max={25}
                    step={0.5}
                    value={Number((assumptions.daPct * 100).toFixed(1))}
                    onChange={(e) => {
                      const val = parseFloat(e.target.value);
                      if (Number.isFinite(val) && val >= 0 && val <= 30) {
                        onUpdateAssumptions({ daPct: val / 100 });
                      }
                    }}
                    className="w-full px-2 py-1 rounded bg-[#080a0e] border border-[#283548] font-mono tabular-nums text-xs text-slate-100 focus:outline-none focus:border-sky-400"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] text-slate-400 mb-1">
                    Risk-Free Rf (%)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={25}
                    step={0.25}
                    value={Number((assumptions.riskFreeRate * 100).toFixed(2))}
                    onChange={(e) => {
                      const val = parseFloat(e.target.value);
                      if (Number.isFinite(val) && val >= 0 && val <= 35) {
                        onUpdateAssumptions({ riskFreeRate: val / 100 });
                      }
                    }}
                    className="w-full px-2 py-1 rounded bg-[#080a0e] border border-[#283548] font-mono tabular-nums text-xs text-slate-100 focus:outline-none focus:border-sky-400"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-slate-400 mb-1">
                    Equity Beta (β)
                  </label>
                  <input
                    type="number"
                    min={0.1}
                    max={3.5}
                    step={0.05}
                    value={Number(assumptions.beta.toFixed(2))}
                    onChange={(e) => {
                      const val = parseFloat(e.target.value);
                      if (Number.isFinite(val) && val > 0 && val <= 4) {
                        onUpdateAssumptions({ beta: val });
                      }
                    }}
                    className="w-full px-2 py-1 rounded bg-[#080a0e] border border-[#283548] font-mono tabular-nums text-xs text-slate-100 focus:outline-none focus:border-sky-400"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] text-slate-400 mb-1">
                    ERP (%)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={20}
                    step={0.25}
                    value={Number((assumptions.equityRiskPremium * 100).toFixed(2))}
                    onChange={(e) => {
                      const val = parseFloat(e.target.value);
                      if (Number.isFinite(val) && val >= 0 && val <= 25) {
                        onUpdateAssumptions({ equityRiskPremium: val / 100 });
                      }
                    }}
                    className="w-full px-2 py-1 rounded bg-[#080a0e] border border-[#283548] font-mono tabular-nums text-xs text-slate-100 focus:outline-none focus:border-sky-400"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-slate-400 mb-1">
                    Pre-Tax Kd (%)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={35}
                    step={0.25}
                    value={Number((assumptions.preTaxCostOfDebt * 100).toFixed(2))}
                    onChange={(e) => {
                      const val = parseFloat(e.target.value);
                      if (Number.isFinite(val) && val >= 0 && val <= 40) {
                        onUpdateAssumptions({ preTaxCostOfDebt: val / 100 });
                      }
                    }}
                    className="w-full px-2 py-1 rounded bg-[#080a0e] border border-[#283548] font-mono tabular-nums text-xs text-slate-100 focus:outline-none focus:border-sky-400"
                  />
                </div>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sticky Sidebar */}
      <aside
        aria-label="Desktop Live Assumptions Sidebar"
        className="hidden xl:block w-[336px] shrink-0 border-r border-[#1f2937] bg-[#0d1117]"
      >
        <div className="sticky top-[58px] h-[calc(100vh-58px)]">
          {panelContent}
        </div>
      </aside>

      {/* Mobile / Tablet Slide-Over Drawer */}
      {isMobileOpen && (
        <div
          className="xl:hidden fixed inset-0 z-50 flex"
          role="dialog"
          aria-modal="true"
          aria-label="Live Assumptions Drawer"
        >
          <div
            className="fixed inset-0 bg-black/75 backdrop-blur-xs"
            onClick={onCloseMobile}
          />
          <div className="relative z-10 w-[336px] max-w-[92vw] h-full border-r border-[#283548] shadow-2xl">
            {panelContent}
          </div>
        </div>
      )}
    </>
  );
};
