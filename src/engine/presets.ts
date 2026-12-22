import {
  CurrencyCode,
  HistoricalYearInput,
  ModelAssumptions,
  PresetId,
  ScenarioId,
} from './types';

export interface PresetMeta {
  id: PresetId;
  label: string;
  shortLabel: string;
  companyName: string;
  ticker: string;
  sector: string;
  description: string;
}

export const PRESET_METADATA: readonly PresetMeta[] = [
  {
    id: 'saas',
    label: 'SaaS / FinTech Growth',
    shortLabel: 'SaaS / FinTech',
    companyName: 'ApexFlow Cloud Systems Inc.',
    ticker: 'APEX',
    sector: 'Enterprise SaaS & FinTech Infrastructure',
    description:
      'High-growth recurring cloud & payments platform with ~77% gross margins, asset-light CapEx, and expanding operating leverage.',
  },
  {
    id: 'fmcg',
    label: 'Mature FMCG / Manufacturing',
    shortLabel: 'FMCG / Mfg',
    companyName: 'NileDelta Consumer Goods SAE',
    ticker: 'NDCG',
    sector: 'Consumer Staples & Industrial Manufacturing',
    description:
      'Cash-generative consumer goods manufacturer with physical inventory cycles, steady plant CapEx, and scheduled debt amortization.',
  },
  {
    id: 'custom',
    label: 'Custom Model',
    shortLabel: 'Custom',
    companyName: 'Custom Enterprise Corp.',
    ticker: 'CUST',
    sector: 'Diversified Enterprise & Technology',
    description:
      'Balanced institutional baseline model ready for bespoke operational, working capital, and capital structure assumptions.',
  },
];

interface ScenarioDriverOverrides {
  revenueGrowth: number;
  growthFadePerYear: number;
  grossMargin: number;
  opexPct: number;
  capexPct: number;
  beta: number;
  terminalGrowthRate: number;
  exitMultiple: number;
}

interface CurrencyMacroRates {
  riskFreeRate: number;
  equityRiskPremium: number;
  preTaxCostOfDebt: number;
  revolverInterestRate: number;
  taxRate: number;
}

const CURRENCY_MACRO_BY_PRESET: Record<
  CurrencyCode,
  Record<PresetId, CurrencyMacroRates>
> = {
  USD: {
    saas: {
      riskFreeRate: 0.0425, // US 10Y Treasury benchmark
      equityRiskPremium: 0.055,
      preTaxCostOfDebt: 0.065,
      revolverInterestRate: 0.075,
      taxRate: 0.21,
    },
    fmcg: {
      riskFreeRate: 0.0425,
      equityRiskPremium: 0.055,
      preTaxCostOfDebt: 0.068,
      revolverInterestRate: 0.08,
      taxRate: 0.225,
    },
    custom: {
      riskFreeRate: 0.0425,
      equityRiskPremium: 0.055,
      preTaxCostOfDebt: 0.065,
      revolverInterestRate: 0.075,
      taxRate: 0.21,
    },
  },
  EGP: {
    // Dec 22, 2026 Egyptian Nominal Market Benchmarks:
    // - Rf = 24.00% (Egypt 10Y EGP government bond yield: 24.09%)
    // - ERP = 5.50% (avoids double-counting sovereign default spread already embedded in the 24.00% local bond yield)
    // - Pre-Tax Kd = CBE 21.00% overnight lending rate + 250 bps (FMCG: 23.50%) / +350 bps (SaaS & Custom: 24.50%)
    // - Revolver = 24.50%, Statutory Corporate Tax = 22.5%
    saas: {
      riskFreeRate: 0.24,
      equityRiskPremium: 0.055,
      preTaxCostOfDebt: 0.245,
      revolverInterestRate: 0.245,
      taxRate: 0.225,
    },
    fmcg: {
      riskFreeRate: 0.24,
      equityRiskPremium: 0.055,
      preTaxCostOfDebt: 0.235,
      revolverInterestRate: 0.245,
      taxRate: 0.225,
    },
    custom: {
      riskFreeRate: 0.24,
      equityRiskPremium: 0.055,
      preTaxCostOfDebt: 0.245,
      revolverInterestRate: 0.245,
      taxRate: 0.225,
    },
  },
};

const SAAS_HISTORICAL: [HistoricalYearInput, HistoricalYearInput, HistoricalYearInput] = [
  {
    year: '2023A',
    revenue: 320.0,
    cogs: 80.0,
    rdExpense: 68.0,
    smExpense: 84.0,
    gaExpense: 32.0,
    da: 12.0,
    interestExpense: 4.0,
    taxRate: 0.2,
    capex: 16.0,
    cash: 110.0,
    accountsReceivable: 42.0,
    inventory: 4.0,
    netPPE: 48.0,
    accountsPayable: 14.0,
    longTermDebt: 60.0,
    revolver: 0.0,
    commonStock: 120.0,
    retainedEarnings: 10.0, // Assets: 110+42+4+48 = 204 | L&E: 14+60+0+120+10 = 204
  },
  {
    year: '2024A',
    revenue: 410.0,
    cogs: 98.0,
    rdExpense: 82.0,
    smExpense: 102.0,
    gaExpense: 38.0,
    da: 15.0,
    interestExpense: 5.0,
    taxRate: 0.2,
    capex: 21.0,
    cash: 148.0, // 110 + CFO(56+15-10-1+4=64) + CFI(-21) + CFF(-5) = 148
    accountsReceivable: 52.0,
    inventory: 5.0,
    netPPE: 54.0, // 48 + 21 - 15 = 54
    accountsPayable: 18.0,
    longTermDebt: 55.0,
    revolver: 0.0,
    commonStock: 120.0,
    retainedEarnings: 66.0, // 10 + NI(56) = 66 | Assets: 259 | L&E: 259
  },
  {
    year: '2025A',
    revenue: 520.0,
    cogs: 120.0,
    rdExpense: 98.0,
    smExpense: 122.0,
    gaExpense: 45.0,
    da: 19.0,
    interestExpense: 6.0,
    taxRate: 0.2,
    capex: 25.0,
    cash: 216.0, // 148 + CFO(88+19-12-1+4=98) + CFI(-25) + CFF(-5) = 216
    accountsReceivable: 64.0,
    inventory: 6.0,
    netPPE: 60.0, // 54 + 25 - 19 = 60
    accountsPayable: 22.0,
    longTermDebt: 50.0,
    revolver: 0.0,
    commonStock: 120.0,
    retainedEarnings: 154.0, // 66 + NI(88) = 154 | Assets: 346 | L&E: 346
  },
];

const FMCG_HISTORICAL: [HistoricalYearInput, HistoricalYearInput, HistoricalYearInput] = [
  {
    year: '2023A',
    revenue: 850.0,
    cogs: 527.0,
    rdExpense: 12.0,
    smExpense: 108.0,
    gaExpense: 53.0,
    da: 34.0,
    interestExpense: 16.0,
    taxRate: 0.225,
    capex: 42.0,
    cash: 75.0,
    accountsReceivable: 88.0,
    inventory: 92.0,
    netPPE: 340.0,
    accountsPayable: 72.0,
    longTermDebt: 210.0,
    revolver: 10.0,
    commonStock: 150.0,
    retainedEarnings: 153.0, // Assets: 595.0 | L&E: 595.0
  },
  {
    year: '2024A',
    revenue: 920.0,
    cogs: 566.0,
    rdExpense: 13.0,
    smExpense: 116.0,
    gaExpense: 57.0,
    da: 36.0,
    interestExpense: 16.0,
    taxRate: 0.225,
    capex: 46.0,
    cash: 117.9, // 75 + CFO(89.9+36-7-6+6=118.9) + CFI(-46) + CFF(-20-10=-30) = 117.9
    accountsReceivable: 95.0,
    inventory: 98.0,
    netPPE: 350.0, // 340 + 46 - 36 = 350
    accountsPayable: 78.0,
    longTermDebt: 190.0,
    revolver: 0.0,
    commonStock: 150.0,
    retainedEarnings: 242.9, // 153 + NI(89.9) = 242.9 | Assets: 660.9 | L&E: 660.9
  },
  {
    year: '2025A',
    revenue: 995.0,
    cogs: 607.0,
    rdExpense: 14.0,
    smExpense: 124.0,
    gaExpense: 60.0,
    da: 38.0,
    interestExpense: 12.0,
    taxRate: 0.225,
    capex: 48.0,
    cash: 188.4, // 117.9 + CFO(108.5+38-7-7+6=138.5) + CFI(-48) + CFF(-20) = 188.4
    accountsReceivable: 102.0,
    inventory: 105.0,
    netPPE: 360.0, // 350 + 48 - 38 = 360
    accountsPayable: 84.0,
    longTermDebt: 170.0,
    revolver: 0.0,
    commonStock: 150.0,
    retainedEarnings: 351.4, // 242.9 + NI(108.5) = 351.4 | Assets: 755.4 | L&E: 755.4
  },
];

const CUSTOM_HISTORICAL: [HistoricalYearInput, HistoricalYearInput, HistoricalYearInput] = [
  {
    year: '2023A',
    revenue: 500.0,
    cogs: 225.0,
    rdExpense: 45.0,
    smExpense: 70.0,
    gaExpense: 40.0,
    da: 20.0,
    interestExpense: 10.0,
    taxRate: 0.2,
    capex: 25.0,
    cash: 80.0,
    accountsReceivable: 60.0,
    inventory: 35.0,
    netPPE: 160.0,
    accountsPayable: 35.0,
    longTermDebt: 120.0,
    revolver: 0.0,
    commonStock: 100.0,
    retainedEarnings: 80.0, // Assets: 335 | L&E: 335
  },
  {
    year: '2024A',
    revenue: 560.0,
    cogs: 246.0,
    rdExpense: 50.0,
    smExpense: 78.0,
    gaExpense: 44.0,
    da: 22.0,
    interestExpense: 10.0,
    taxRate: 0.2,
    capex: 28.0,
    cash: 145.0, // 80 + CFO(88+22-8-3+4=103) + CFI(-28) + CFF(-10) = 145
    accountsReceivable: 68.0,
    inventory: 38.0,
    netPPE: 166.0, // 160 + 28 - 22 = 166
    accountsPayable: 39.0,
    longTermDebt: 110.0,
    revolver: 0.0,
    commonStock: 100.0,
    retainedEarnings: 168.0, // 80 + NI(88) = 168 | Assets: 417 | L&E: 417
  },
  {
    year: '2025A',
    revenue: 630.0,
    cogs: 274.0,
    rdExpense: 55.0,
    smExpense: 86.0,
    gaExpense: 48.0,
    da: 24.0,
    interestExpense: 8.0,
    taxRate: 0.2,
    capex: 30.0,
    cash: 230.0, // 145 + CFO(108+24-8-4+5=125) + CFI(-30) + CFF(-10) = 230
    accountsReceivable: 76.0,
    inventory: 42.0,
    netPPE: 172.0, // 166 + 30 - 24 = 172
    accountsPayable: 44.0,
    longTermDebt: 100.0,
    revolver: 0.0,
    commonStock: 100.0,
    retainedEarnings: 276.0, // 168 + NI(108) = 276 | Assets: 520 | L&E: 520
  },
];

const SCENARIO_DRIVERS_BY_CURRENCY: Record<
  CurrencyCode,
  Record<PresetId, Record<ScenarioId, ScenarioDriverOverrides>>
> = {
  USD: {
    saas: {
      Base: {
        revenueGrowth: 0.24,
        growthFadePerYear: -0.025,
        grossMargin: 0.77,
        opexPct: 0.48,
        capexPct: 0.045,
        beta: 1.25,
        terminalGrowthRate: 0.035,
        exitMultiple: 18.0,
      },
      Bull: {
        revenueGrowth: 0.29,
        growthFadePerYear: -0.02,
        grossMargin: 0.795,
        opexPct: 0.45,
        capexPct: 0.04,
        beta: 1.15,
        terminalGrowthRate: 0.04,
        exitMultiple: 21.0,
      },
      Bear: {
        revenueGrowth: 0.17,
        growthFadePerYear: -0.03,
        grossMargin: 0.74,
        opexPct: 0.52,
        capexPct: 0.055,
        beta: 1.38,
        terminalGrowthRate: 0.0275,
        exitMultiple: 14.5,
      },
    },
    fmcg: {
      Base: {
        revenueGrowth: 0.08,
        growthFadePerYear: -0.005,
        grossMargin: 0.395,
        opexPct: 0.195,
        capexPct: 0.048,
        beta: 0.85,
        terminalGrowthRate: 0.025,
        exitMultiple: 10.5,
      },
      Bull: {
        revenueGrowth: 0.11,
        growthFadePerYear: -0.004,
        grossMargin: 0.42,
        opexPct: 0.18,
        capexPct: 0.045,
        beta: 0.78,
        terminalGrowthRate: 0.03,
        exitMultiple: 12.0,
      },
      Bear: {
        revenueGrowth: 0.045,
        growthFadePerYear: -0.006,
        grossMargin: 0.365,
        opexPct: 0.215,
        capexPct: 0.055,
        beta: 0.95,
        terminalGrowthRate: 0.02,
        exitMultiple: 8.5,
      },
    },
    custom: {
      Base: {
        revenueGrowth: 0.12,
        growthFadePerYear: -0.01,
        grossMargin: 0.57,
        opexPct: 0.29,
        capexPct: 0.048,
        beta: 1.05,
        terminalGrowthRate: 0.03,
        exitMultiple: 13.5,
      },
      Bull: {
        revenueGrowth: 0.165,
        growthFadePerYear: -0.008,
        grossMargin: 0.6,
        opexPct: 0.27,
        capexPct: 0.045,
        beta: 0.98,
        terminalGrowthRate: 0.035,
        exitMultiple: 15.5,
      },
      Bear: {
        revenueGrowth: 0.07,
        growthFadePerYear: -0.012,
        grossMargin: 0.535,
        opexPct: 0.315,
        capexPct: 0.055,
        beta: 1.18,
        terminalGrowthRate: 0.0225,
        exitMultiple: 11.0,
      },
    },
  },
  EGP: {
    // Nominal EGP drivers anchored to Dec 2026 inflation pass-through & CBE 7% (+/- 2%) medium-term inflation target
    saas: {
      Base: {
        revenueGrowth: 0.37,
        growthFadePerYear: -0.03,
        grossMargin: 0.77,
        opexPct: 0.48,
        capexPct: 0.045,
        beta: 1.25,
        terminalGrowthRate: 0.085, // 8.50% nominal EGP TGR vs ~29.69% nominal EGP WACC
        exitMultiple: 14.5,
      },
      Bull: {
        revenueGrowth: 0.425,
        growthFadePerYear: -0.025,
        grossMargin: 0.795,
        opexPct: 0.45,
        capexPct: 0.04,
        beta: 1.15,
        terminalGrowthRate: 0.095,
        exitMultiple: 17.0,
      },
      Bear: {
        revenueGrowth: 0.29,
        growthFadePerYear: -0.035,
        grossMargin: 0.74,
        opexPct: 0.52,
        capexPct: 0.055,
        beta: 1.38,
        terminalGrowthRate: 0.07,
        exitMultiple: 11.5,
      },
    },
    fmcg: {
      Base: {
        revenueGrowth: 0.2,
        growthFadePerYear: -0.01,
        grossMargin: 0.395,
        opexPct: 0.195,
        capexPct: 0.048,
        beta: 0.85,
        terminalGrowthRate: 0.085, // 8.50% nominal EGP TGR vs ~26.06% nominal EGP WACC
        exitMultiple: 9.0,
      },
      Bull: {
        revenueGrowth: 0.235,
        growthFadePerYear: -0.008,
        grossMargin: 0.42,
        opexPct: 0.18,
        capexPct: 0.045,
        beta: 0.78,
        terminalGrowthRate: 0.095,
        exitMultiple: 10.5,
      },
      Bear: {
        revenueGrowth: 0.155,
        growthFadePerYear: -0.012,
        grossMargin: 0.365,
        opexPct: 0.215,
        capexPct: 0.055,
        beta: 0.95,
        terminalGrowthRate: 0.07,
        exitMultiple: 7.5,
      },
    },
    custom: {
      Base: {
        revenueGrowth: 0.245,
        growthFadePerYear: -0.015,
        grossMargin: 0.57,
        opexPct: 0.29,
        capexPct: 0.048,
        beta: 1.05,
        terminalGrowthRate: 0.085, // 8.50% nominal EGP TGR vs ~27.83% nominal EGP WACC
        exitMultiple: 11.5,
      },
      Bull: {
        revenueGrowth: 0.295,
        growthFadePerYear: -0.012,
        grossMargin: 0.6,
        opexPct: 0.27,
        capexPct: 0.045,
        beta: 0.98,
        terminalGrowthRate: 0.095,
        exitMultiple: 13.5,
      },
      Bear: {
        revenueGrowth: 0.185,
        growthFadePerYear: -0.018,
        grossMargin: 0.535,
        opexPct: 0.315,
        capexPct: 0.055,
        beta: 1.18,
        terminalGrowthRate: 0.07,
        exitMultiple: 9.5,
      },
    },
  },
};

function cloneHistorical(
  src: [HistoricalYearInput, HistoricalYearInput, HistoricalYearInput]
): [HistoricalYearInput, HistoricalYearInput, HistoricalYearInput] {
  return [{ ...src[0] }, { ...src[1] }, { ...src[2] }];
}

export function getPresetAssumptions(
  presetId: PresetId = 'saas',
  scenario: ScenarioId = 'Base',
  currency: CurrencyCode = 'USD'
): ModelAssumptions {
  const drivers = SCENARIO_DRIVERS_BY_CURRENCY[currency][presetId][scenario];
  const macro = CURRENCY_MACRO_BY_PRESET[currency][presetId];

  if (presetId === 'saas') {
    return {
      presetId: 'saas',
      companyName: 'ApexFlow Cloud Systems Inc.',
      ticker: 'APEX',
      scenario,
      currency,
      baseFxRate: 53.85,
      fxMultiplier: 1.0,
      revenueGrowth: drivers.revenueGrowth,
      growthFadePerYear: drivers.growthFadePerYear,
      grossMargin: drivers.grossMargin,
      opexPct: drivers.opexPct,
      rdShareOfOpex: 0.37,
      smShareOfOpex: 0.46,
      gaShareOfOpex: 0.17,
      daPct: 0.035,
      capexPct: drivers.capexPct,
      dso: 45,
      dio: 15,
      dpo: 62,
      minCash: 50.0,
      mandatoryDebtAmort: 5.0,
      cashSweepPct: 0.25,
      revolverInterestRate: macro.revolverInterestRate,
      taxRate: macro.taxRate,
      riskFreeRate: macro.riskFreeRate,
      equityRiskPremium: macro.equityRiskPremium,
      beta: drivers.beta,
      preTaxCostOfDebt: macro.preTaxCostOfDebt,
      targetDebtWeight: 0.1,
      waccOverride: null,
      terminalGrowthRate: drivers.terminalGrowthRate,
      exitMultiple: drivers.exitMultiple,
      sharesOutstanding: 100.0,
      currentSharePrice: 34.0,
      historical: cloneHistorical(SAAS_HISTORICAL),
    };
  }

  if (presetId === 'fmcg') {
    return {
      presetId: 'fmcg',
      companyName: 'NileDelta Consumer Goods SAE',
      ticker: 'NDCG',
      scenario,
      currency,
      baseFxRate: 53.85,
      fxMultiplier: 1.0,
      revenueGrowth: drivers.revenueGrowth,
      growthFadePerYear: drivers.growthFadePerYear,
      grossMargin: drivers.grossMargin,
      opexPct: drivers.opexPct,
      rdShareOfOpex: 0.07,
      smShareOfOpex: 0.63,
      gaShareOfOpex: 0.3,
      daPct: 0.038,
      capexPct: drivers.capexPct,
      dso: 38,
      dio: 62,
      dpo: 50,
      minCash: 60.0,
      mandatoryDebtAmort: 20.0,
      cashSweepPct: 0.5,
      revolverInterestRate: macro.revolverInterestRate,
      taxRate: macro.taxRate,
      riskFreeRate: macro.riskFreeRate,
      equityRiskPremium: macro.equityRiskPremium,
      beta: drivers.beta,
      preTaxCostOfDebt: macro.preTaxCostOfDebt,
      targetDebtWeight: 0.25,
      waccOverride: null,
      terminalGrowthRate: drivers.terminalGrowthRate,
      exitMultiple: drivers.exitMultiple,
      sharesOutstanding: 150.0,
      currentSharePrice: 16.5,
      historical: cloneHistorical(FMCG_HISTORICAL),
    };
  }

  return {
    presetId: 'custom',
    companyName: 'Custom Enterprise Corp.',
    ticker: 'CUST',
    scenario,
    currency,
    baseFxRate: 53.85,
    fxMultiplier: 1.0,
    revenueGrowth: drivers.revenueGrowth,
    growthFadePerYear: drivers.growthFadePerYear,
    grossMargin: drivers.grossMargin,
    opexPct: drivers.opexPct,
    rdShareOfOpex: 0.29,
    smShareOfOpex: 0.46,
    gaShareOfOpex: 0.25,
    daPct: 0.038,
    capexPct: drivers.capexPct,
    dso: 44,
    dio: 55,
    dpo: 58,
    minCash: 50.0,
    mandatoryDebtAmort: 10.0,
    cashSweepPct: 0.35,
    revolverInterestRate: macro.revolverInterestRate,
    taxRate: macro.taxRate,
    riskFreeRate: macro.riskFreeRate,
    equityRiskPremium: macro.equityRiskPremium,
    beta: drivers.beta,
    preTaxCostOfDebt: macro.preTaxCostOfDebt,
    targetDebtWeight: 0.18,
    waccOverride: null,
    terminalGrowthRate: drivers.terminalGrowthRate,
    exitMultiple: drivers.exitMultiple,
    sharesOutstanding: 120.0,
    currentSharePrice: 22.5,
    historical: cloneHistorical(CUSTOM_HISTORICAL),
  };
}

export function applyScenarioPreset(
  currentAssumptions: ModelAssumptions,
  scenario: ScenarioId
): ModelAssumptions {
  const { presetId, currency } = currentAssumptions;
  const drivers = SCENARIO_DRIVERS_BY_CURRENCY[currency][presetId][scenario];
  const macro = CURRENCY_MACRO_BY_PRESET[currency][presetId];

  return {
    ...currentAssumptions,
    scenario,
    revenueGrowth: drivers.revenueGrowth,
    growthFadePerYear: drivers.growthFadePerYear,
    grossMargin: drivers.grossMargin,
    opexPct: drivers.opexPct,
    capexPct: drivers.capexPct,
    beta: drivers.beta,
    riskFreeRate: macro.riskFreeRate,
    equityRiskPremium: macro.equityRiskPremium,
    preTaxCostOfDebt: macro.preTaxCostOfDebt,
    revolverInterestRate: macro.revolverInterestRate,
    taxRate: macro.taxRate,
    terminalGrowthRate: drivers.terminalGrowthRate,
    exitMultiple: drivers.exitMultiple,
    waccOverride: null,
    historical: cloneHistorical(currentAssumptions.historical),
  };
}

/**
 * Transitions the model cleanly between USD and EGP nominal currency regimes
 * so nominal EGP cash flows are always discounted with nominal Egyptian WACC/TGR/debt rates
 * and USD cash flows are always discounted with nominal US WACC/TGR/debt rates.
 */
export function switchCurrencyRegime(
  currentAssumptions: ModelAssumptions,
  targetCurrency: CurrencyCode
): ModelAssumptions {
  if (currentAssumptions.currency === targetCurrency) {
    return currentAssumptions;
  }
  const { presetId, scenario } = currentAssumptions;
  const targetDrivers =
    SCENARIO_DRIVERS_BY_CURRENCY[targetCurrency][presetId][scenario];
  const targetMacro = CURRENCY_MACRO_BY_PRESET[targetCurrency][presetId];

  return {
    ...currentAssumptions,
    currency: targetCurrency,
    revenueGrowth: targetDrivers.revenueGrowth,
    growthFadePerYear: targetDrivers.growthFadePerYear,
    riskFreeRate: targetMacro.riskFreeRate,
    equityRiskPremium: targetMacro.equityRiskPremium,
    preTaxCostOfDebt: targetMacro.preTaxCostOfDebt,
    revolverInterestRate: targetMacro.revolverInterestRate,
    taxRate: targetMacro.taxRate,
    terminalGrowthRate: targetDrivers.terminalGrowthRate,
    exitMultiple: targetDrivers.exitMultiple,
    waccOverride: null,
    historical: cloneHistorical(currentAssumptions.historical),
  };
}
