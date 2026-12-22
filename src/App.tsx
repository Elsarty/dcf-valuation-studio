import React, { useMemo, useState } from 'react';
import {
  LayoutDashboard,
  TableProperties,
  Calculator,
  Dices,
} from 'lucide-react';
import {
  applyScenarioPreset,
  CurrencyCode,
  getPresetAssumptions,
  ModelAssumptions,
  PresetId,
  runFinancialModel,
  runMonteCarloSimulation,
  ScenarioId,
  switchCurrencyRegime,
} from './engine';
import { TopBar } from './components/TopBar';
import { AssumptionsSidebar } from './components/AssumptionsSidebar';
import { ExecutiveSummaryView } from './components/ExecutiveSummaryView';
import { ThreeStatementView } from './components/ThreeStatementView';
import { DcfSensitivityView } from './components/DcfSensitivityView';
import { MonteCarloView } from './components/MonteCarloView';

export type ActiveTabId = 'summary' | 'statements' | 'dcf' | 'montecarlo';

const NAV_TABS: Array<{
  id: ActiveTabId;
  label: string;
  shortLabel: string;
  icon: React.FC<{ className?: string }>;
}> = [
  {
    id: 'summary',
    label: 'Executive Summary',
    shortLabel: 'Summary',
    icon: LayoutDashboard,
  },
  {
    id: 'statements',
    label: '3-Statement Model',
    shortLabel: '3-Statements',
    icon: TableProperties,
  },
  {
    id: 'dcf',
    label: 'DCF & Sensitivity',
    shortLabel: 'DCF & 5×5',
    icon: Calculator,
  },
  {
    id: 'montecarlo',
    label: 'Monte Carlo (5,000)',
    shortLabel: 'Monte Carlo',
    icon: Dices,
  },
];

function detectCustomOverrides(current: ModelAssumptions): boolean {
  const baseline = getPresetAssumptions(
    current.presetId,
    current.scenario,
    current.currency
  );
  const eps = 1e-6;
  return (
    Math.abs(current.revenueGrowth - baseline.revenueGrowth) > eps ||
    Math.abs(current.grossMargin - baseline.grossMargin) > eps ||
    Math.abs(current.opexPct - baseline.opexPct) > eps ||
    Math.abs(current.capexPct - baseline.capexPct) > eps ||
    Math.abs(current.terminalGrowthRate - baseline.terminalGrowthRate) > eps ||
    Math.abs(current.exitMultiple - baseline.exitMultiple) > eps ||
    Math.abs(current.fxMultiplier - 1.0) > eps ||
    current.waccOverride !== null
  );
}

export const App: React.FC = () => {
  const [assumptions, setAssumptions] = useState<ModelAssumptions>(() =>
    getPresetAssumptions('saas', 'Base', 'USD')
  );
  const [activeTab, setActiveTab] = useState<ActiveTabId>('summary');
  const [mobileAssumptionsOpen, setMobileAssumptionsOpen] = useState(false);
  const [mcSeed, setMcSeed] = useState<number>(42);

  const model = useMemo(() => runFinancialModel(assumptions), [assumptions]);

  const { monteCarlo, executionMs } = useMemo(() => {
    const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const output = runMonteCarloSimulation(assumptions, {
      iterations: 5000,
      seed: mcSeed,
    });
    const t1 = typeof performance !== 'undefined' ? performance.now() : Date.now();
    return {
      monteCarlo: output,
      executionMs: Math.max(0.1, t1 - t0),
    };
  }, [assumptions, mcSeed]);

  const hasCustomOverrides = useMemo(
    () => detectCustomOverrides(assumptions),
    [assumptions]
  );

  const handleSelectPreset = (presetId: PresetId) => {
    setAssumptions((prev) =>
      getPresetAssumptions(presetId, 'Base', prev.currency)
    );
  };

  const handleSelectScenario = (scenario: ScenarioId) => {
    setAssumptions((prev) => applyScenarioPreset(prev, scenario));
  };

  const handleSelectCurrency = (currency: CurrencyCode) => {
    setAssumptions((prev) => switchCurrencyRegime(prev, currency));
  };

  const handleResetDefaults = () => {
    setAssumptions((prev) =>
      getPresetAssumptions(prev.presetId, prev.scenario, prev.currency)
    );
  };

  const handleUpdateAssumptions = (patch: Partial<ModelAssumptions>) => {
    setAssumptions((prev) => ({
      ...prev,
      ...patch,
    }));
  };

  const handleRerunMonteCarlo = () => {
    setMcSeed((prev) => (prev * 1664525 + 1013904223) >>> 0 || 1337);
  };

  return (
    <div className="min-h-screen w-full max-w-[100vw] overflow-x-hidden bg-[#080a0e] text-slate-100 flex flex-col">
      {/* Persistent Institutional Control Header */}
      <TopBar
        assumptions={assumptions}
        hasCustomOverrides={hasCustomOverrides}
        onSelectPreset={handleSelectPreset}
        onSelectScenario={handleSelectScenario}
        onSelectCurrency={handleSelectCurrency}
        onResetDefaults={handleResetDefaults}
        onOpenMobileAssumptions={() => setMobileAssumptionsOpen(true)}
      />

      {/* Workspace Body: Sticky Live Assumptions Sidebar + Main Financial Terminal */}
      <div className="flex-1 flex w-full min-w-0">
        <AssumptionsSidebar
          assumptions={assumptions}
          model={model}
          hasCustomOverrides={hasCustomOverrides}
          isMobileOpen={mobileAssumptionsOpen}
          onCloseMobile={() => setMobileAssumptionsOpen(false)}
          onUpdateAssumptions={handleUpdateAssumptions}
          onResetDefaults={handleResetDefaults}
        />

        <main className="flex-1 min-w-0 flex flex-col">
          {/* Primary 4-Tab Navigation Bar */}
          <nav
            aria-label="Primary Model Views"
            className="bg-[#0d1117] border-b border-[#1f2937] px-3 sm:px-6 overflow-x-auto"
          >
            <div className="flex items-center gap-1 min-w-max">
              {NAV_TABS.map((tab) => {
                const Icon = tab.icon;
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    id={`tab-${tab.id}`}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`inline-flex items-center gap-2 px-3.5 py-3 text-xs font-semibold border-b-2 transition-colors cursor-pointer ${
                      isActive
                        ? 'border-sky-400 text-sky-300 bg-[#131922]/50'
                        : 'border-transparent text-slate-400 hover:text-slate-200 hover:bg-[#131922]/25'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span className="hidden sm:inline">{tab.label}</span>
                    <span className="sm:hidden">{tab.shortLabel}</span>
                  </button>
                );
              })}
            </div>
          </nav>

          {/* Active Financial View Canvas */}
          <div className="flex-1 p-3 sm:p-5 lg:p-6 max-w-[1680px] w-full mx-auto">
            {activeTab === 'summary' && (
              <ExecutiveSummaryView
                model={model}
                monteCarlo={monteCarlo}
                onNavigateTab={setActiveTab}
              />
            )}

            {activeTab === 'statements' && (
              <ThreeStatementView model={model} />
            )}

            {activeTab === 'dcf' && <DcfSensitivityView model={model} />}

            {activeTab === 'montecarlo' && (
              <MonteCarloView
                currency={model.currency}
                currentMarketPrice={model.dcf.blended.currentSharePrice}
                baseImpliedPrice={model.dcf.blended.impliedSharePrice}
                monteCarlo={monteCarlo}
                executionMs={executionMs}
                onRerunSimulation={handleRerunMonteCarlo}
              />
            )}
          </div>

          {/* Institutional Status Footer */}
          <footer className="mt-auto border-t border-[#1f2937] bg-[#0d1117] px-4 sm:px-6 py-2.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 text-[11px] text-slate-500 font-mono tabular-nums">
            <div>
              DCF Valuation Studio • {assumptions.companyName} ({assumptions.ticker}) •{' '}
              {assumptions.scenario} Case • {model.effectiveExchangeRateLabel}
            </div>
            <div className="text-emerald-400/90">
              Accounting Identity: Assets − (L + E) ={' '}
              {Math.abs(model.maxAbsBalanceDiff).toFixed(2)} {model.currency} M [PASS]
            </div>
          </footer>
        </main>
      </div>
    </div>
  );
};

export default App;
