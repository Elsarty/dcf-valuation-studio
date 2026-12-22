import React, { useState } from 'react';
import {
  BarChart3,
  Download,
  RotateCcw,
  SlidersHorizontal,
  Check,
  Loader2,
  AlertCircle,
} from 'lucide-react';
import type {
  CurrencyCode,
  ModelAssumptions,
  PresetId,
  ScenarioId,
} from '../engine';
import { PRESET_METADATA } from '../engine';
import { downloadLiveExcelWorkbook } from '../export';

interface TopBarProps {
  assumptions: ModelAssumptions;
  hasCustomOverrides: boolean;
  onSelectPreset: (presetId: PresetId) => void;
  onSelectScenario: (scenario: ScenarioId) => void;
  onSelectCurrency: (currency: CurrencyCode) => void;
  onResetDefaults: () => void;
  onOpenMobileAssumptions: () => void;
}

const PRESET_FALLBACK_LABELS: Record<PresetId, string> = {
  saas: 'SaaS / FinTech Growth',
  fmcg: 'Mature FMCG / Manufacturing',
  custom: 'Custom Model',
};

const SCENARIOS: ScenarioId[] = ['Base', 'Bull', 'Bear'];
const CURRENCIES: CurrencyCode[] = ['USD', 'EGP'];

function resolvePresetLabel(presetId: PresetId): string {
  // Use PRESET_METADATA if available while guaranteeing exact institutional labels
  const meta = PRESET_METADATA as unknown;
  if (meta && typeof meta === 'object' && !Array.isArray(meta)) {
    const rec = (meta as Record<string, { label?: string; name?: string }>)[presetId];
    if (rec?.label) return PRESET_FALLBACK_LABELS[presetId] ?? rec.label;
  }
  return PRESET_FALLBACK_LABELS[presetId];
}

export const TopBar: React.FC<TopBarProps> = ({
  assumptions,
  hasCustomOverrides,
  onSelectPreset,
  onSelectScenario,
  onSelectCurrency,
  onResetDefaults,
  onOpenMobileAssumptions,
}) => {
  const [exportStatus, setExportStatus] = useState<'idle' | 'loading' | 'done' | 'error'>('idle');

  const effectiveEgpPerUsd = assumptions.baseFxRate * assumptions.fxMultiplier;
  const fxBadgeText =
    assumptions.currency === 'EGP'
      ? `${effectiveEgpPerUsd.toFixed(2)} EGP/USD`
      : assumptions.fxMultiplier !== 1
      ? `USD (${assumptions.fxMultiplier.toFixed(2)}x FX) • ${effectiveEgpPerUsd.toFixed(2)} EGP/USD`
      : `${effectiveEgpPerUsd.toFixed(2)} EGP/USD`;

  const handleExportExcel = async () => {
    if (exportStatus === 'loading') return;
    setExportStatus('loading');
    try {
      await downloadLiveExcelWorkbook(assumptions);
      setExportStatus('done');
      window.setTimeout(() => {
        setExportStatus('idle');
      }, 2600);
    } catch (err) {
      console.error('Excel export failed:', err);
      setExportStatus('error');
      window.setTimeout(() => {
        setExportStatus('idle');
      }, 3500);
    }
  };

  return (
    <header className="sticky top-0 z-30 w-full bg-[#0d1117]/95 backdrop-blur border-b border-[#1f2937]">
      <div className="w-full px-3 sm:px-5 py-2.5 flex flex-col gap-2.5 2xl:flex-row 2xl:items-center 2xl:justify-between">
        {/* Brand + Mobile Drawer Trigger */}
        <div className="flex items-center justify-between gap-2 min-w-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded bg-[#131922] border border-[#283548] flex items-center justify-center shrink-0">
              <BarChart3 className="w-4 h-4 text-sky-400" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-sm sm:text-base font-semibold tracking-tight text-slate-100 leading-tight">
                  DCF Valuation Studio
                </h1>
                <span className="font-mono tabular-nums text-[11px] font-semibold px-1.5 py-0.5 rounded bg-sky-500/10 border border-sky-500/30 text-sky-300">
                  {assumptions.ticker || 'MODEL'}
                </span>
              </div>
              <p className="text-[11px] text-slate-400 truncate">
                {assumptions.companyName} • {resolvePresetLabel(assumptions.presetId)}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenMobileAssumptions}
            className="xl:hidden inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-[#131922] hover:bg-[#18202c] border border-[#283548] text-xs font-medium text-slate-200 shrink-0 transition-colors"
            aria-label="Open Live Assumptions Drawer"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-sky-400" />
            <span>Assumptions</span>
            {hasCustomOverrides && (
              <span
                className="w-2 h-2 rounded-full bg-amber-400"
                title="Custom assumption overrides active"
              />
            )}
          </button>
        </div>

        {/* Institutional Controls Toolbar */}
        <div className="flex flex-wrap items-center gap-2 sm:gap-2.5 min-w-0">
          {/* Company Preset Selector */}
          <div className="flex items-center gap-1.5 w-full sm:w-auto">
            <label
              htmlFor="preset-selector"
              className="hidden md:inline text-[11px] font-semibold uppercase tracking-wider text-slate-400"
            >
              Preset
            </label>
            <select
              id="preset-selector"
              aria-label="Company Preset"
              value={assumptions.presetId}
              onChange={(e) => onSelectPreset(e.target.value as PresetId)}
              className="w-full sm:w-auto bg-[#131922] hover:bg-[#18202c] text-slate-100 text-xs font-medium px-2.5 py-1.5 rounded border border-[#283548] focus:outline-none focus:border-sky-400 transition-colors cursor-pointer"
            >
              <option value="saas">SaaS / FinTech Growth</option>
              <option value="fmcg">Mature FMCG / Manufacturing</option>
              <option value="custom">Custom Model</option>
            </select>
          </div>

          {/* Scenario Segmented Toggle */}
          <div className="flex items-center gap-1.5">
            <div
              role="group"
              aria-label="Scenario Toggle"
              className="inline-flex items-center p-0.5 rounded bg-[#080a0e] border border-[#1f2937]"
            >
              {SCENARIOS.map((sc) => {
                const active = assumptions.scenario === sc;
                let activeClass = 'bg-[#18202c] text-sky-300 border-[#283548]';
                if (active && sc === 'Bull') {
                  activeClass = 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40';
                } else if (active && sc === 'Bear') {
                  activeClass = 'bg-rose-500/15 text-rose-300 border-rose-500/40';
                }
                return (
                  <button
                    key={sc}
                    type="button"
                    onClick={() => onSelectScenario(sc)}
                    className={`px-2.5 py-1 text-xs font-medium rounded transition-colors border ${
                      active
                        ? activeClass
                        : 'border-transparent text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {sc}
                  </button>
                );
              })}
            </div>

            {hasCustomOverrides && (
              <span
                className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold uppercase tracking-wider bg-amber-500/10 border border-amber-500/30 text-amber-400"
                title="One or more live sliders deviate from the scenario preset baseline"
              >
                Modified
              </span>
            )}
          </div>

          {/* Currency Segmented Toggle + Live FX Badge */}
          <div className="flex items-center gap-1.5">
            <div
              role="group"
              aria-label="Currency Toggle"
              className="inline-flex items-center p-0.5 rounded bg-[#080a0e] border border-[#1f2937]"
            >
              {CURRENCIES.map((curr) => {
                const active = assumptions.currency === curr;
                return (
                  <button
                    key={curr}
                    type="button"
                    onClick={() => onSelectCurrency(curr)}
                    className={`px-2.5 py-1 text-xs font-mono font-semibold rounded transition-colors border ${
                      active
                        ? 'bg-[#18202c] text-sky-300 border-[#283548]'
                        : 'border-transparent text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {curr}
                  </button>
                );
              })}
            </div>
            <span className="font-mono tabular-nums text-[11px] text-slate-300 bg-[#131922] border border-[#1f2937] px-2 py-1 rounded">
              {fxBadgeText}
            </span>
          </div>

          {/* Reset Defaults + Export Live Excel (.xlsx) */}
          <div className="flex items-center gap-2 w-full sm:w-auto sm:ml-auto 2xl:ml-2">
            <button
              type="button"
              onClick={onResetDefaults}
              className="inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded bg-[#131922] hover:bg-[#18202c] border border-[#283548] text-xs font-medium text-slate-300 hover:text-slate-100 transition-colors shrink-0"
              title="Reset assumptions to preset defaults"
            >
              <RotateCcw className="w-3.5 h-3.5 text-slate-400" />
              <span>Reset Defaults</span>
            </button>

            <button
              type="button"
              onClick={handleExportExcel}
              disabled={exportStatus === 'loading'}
              className={`flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded text-xs font-semibold transition-colors border shrink-0 ${
                exportStatus === 'done'
                  ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-300'
                  : exportStatus === 'error'
                  ? 'bg-rose-500/20 border-rose-500/50 text-rose-300'
                  : 'bg-sky-500 hover:bg-sky-400 border-sky-400 text-slate-950'
              }`}
            >
              {exportStatus === 'loading' ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Building .xlsx...</span>
                </>
              ) : exportStatus === 'done' ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  <span>Workbook Downloaded</span>
                </>
              ) : exportStatus === 'error' ? (
                <>
                  <AlertCircle className="w-3.5 h-3.5" />
                  <span>Export Failed</span>
                </>
              ) : (
                <>
                  <Download className="w-3.5 h-3.5" />
                  <span>Export Live Excel (.xlsx)</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </header>
  );
};
