export type PresetId = 'saas' | 'fmcg' | 'custom';
export type ScenarioId = 'Base' | 'Bull' | 'Bear';
export type CurrencyCode = 'USD' | 'EGP';

export interface HistoricalYearInput {
  year: string; // '2023A', '2024A', '2025A'
  revenue: number; // Base USD Millions
  cogs: number;
  rdExpense: number;
  smExpense: number;
  gaExpense: number;
  da: number;
  interestExpense: number;
  taxRate: number;
  capex: number; // positive CapEx amount
  cash: number;
  accountsReceivable: number;
  inventory: number;
  netPPE: number;
  accountsPayable: number;
  longTermDebt: number;
  revolver: number;
  commonStock: number;
  retainedEarnings: number; // MUST satisfy cash + AR + inv + netPPE === AP + LTD + revolver + commonStock + retainedEarnings
}

export interface ModelAssumptions {
  presetId: PresetId;
  companyName: string;
  ticker: string;
  scenario: ScenarioId;
  currency: CurrencyCode;
  baseFxRate: number; // EGP per 1 USD (default 53.85 — CBE Dec 22, 2026 average)
  fxMultiplier: number; // FX sensitivity multiplier (default 1.0, range 0.70..1.40)

  // Forecast Operational Drivers (decimals)
  revenueGrowth: number; // Year 1 forecast growth (2026E)
  growthFadePerYear: number; // Step change per forecast year i=0..4: yearGrowth[i] = Math.max(-0.45, revenueGrowth + i * growthFadePerYear)
  grossMargin: number;
  opexPct: number; // Total OpEx % of revenue
  rdShareOfOpex: number; // rdShareOfOpex + smShareOfOpex + gaShareOfOpex === 1.0
  smShareOfOpex: number;
  gaShareOfOpex: number;
  daPct: number; // D&A % of revenue
  capexPct: number; // CapEx % of revenue

  // Working Capital & Debt / Liquidity Drivers
  dso: number; // AR = Revenue * dso / 365
  dio: number; // Inventory = COGS * dio / 365
  dpo: number; // AP = COGS * dpo / 365
  minCash: number; // Base USD Millions
  mandatoryDebtAmort: number; // Base USD Millions annual scheduled LT debt repayment
  cashSweepPct: number; // 0..1 share of excess cash above minCash (after paying off revolver) used to prepay LT debt
  revolverInterestRate: number; // Interest rate on BoP revolver

  // Tax, CAPM & WACC Drivers
  taxRate: number;
  riskFreeRate: number;
  equityRiskPremium: number;
  beta: number;
  preTaxCostOfDebt: number;
  targetDebtWeight: number; // D / (D + E)
  waccOverride: number | null; // if non-null, overrides CAPM WACC

  // Terminal Value & Share Drivers
  terminalGrowthRate: number;
  exitMultiple: number; // Exit EV / 2030E EBITDA
  sharesOutstanding: number; // Millions
  currentSharePrice: number; // Base USD per share

  historical: [HistoricalYearInput, HistoricalYearInput, HistoricalYearInput];
}

export interface IncomeStatementYear {
  year: string;
  isForecast: boolean;
  revenueGrowth: number | null;
  revenue: number;
  cogs: number;
  grossProfit: number;
  grossMargin: number;
  rdExpense: number;
  smExpense: number;
  gaExpense: number;
  totalOpex: number;
  opexPct: number;
  ebitda: number;
  ebitdaMargin: number;
  da: number;
  ebit: number;
  ebitMargin: number;
  interestExpense: number;
  ebt: number;
  taxExpense: number;
  netIncome: number;
  netMargin: number;
}

export interface BalanceSheetYear {
  year: string;
  isForecast: boolean;
  cash: number;
  accountsReceivable: number;
  inventory: number;
  totalCurrentAssets: number;
  netPPE: number;
  totalAssets: number;
  accountsPayable: number;
  revolver: number;
  totalCurrentLiabilities: number;
  longTermDebt: number;
  totalLiabilities: number;
  commonStock: number;
  retainedEarnings: number;
  totalEquity: number;
  totalLiabilitiesAndEquity: number;
  netWorkingCapital: number;
  totalDebt: number;
  netDebt: number;
  balanceCheck: number; // totalAssets - totalLiabilitiesAndEquity
  isBalanced: boolean;
}

export interface CashFlowYear {
  year: string;
  isForecast: boolean;
  netIncome: number;
  da: number;
  changeInAR: number; // signed cash impact: -(AR[t] - AR[t-1])
  changeInInventory: number; // signed cash impact: -(Inv[t] - Inv[t-1])
  changeInAP: number; // signed cash impact: +(AP[t] - AP[t-1])
  changeInNWC: number; // changeInAR + changeInInventory + changeInAP
  cashFromOperations: number;
  capex: number; // negative cash outflow: -positiveCapex
  cashFromInvesting: number; // equals capex
  ltDebtChange: number; // LTD[t] - LTD[t-1]
  revolverChange: number; // Revolver[t] - Revolver[t-1]
  cashFromFinancing: number; // ltDebtChange + revolverChange
  netChangeInCash: number; // CFO + CFI + CFF
  beginningCash: number;
  endingCash: number;
}

export interface WaccBreakdown {
  riskFreeRate: number;
  equityRiskPremium: number;
  beta: number;
  costOfEquity: number;
  preTaxCostOfDebt: number;
  taxRate: number;
  afterTaxCostOfDebt: number;
  debtWeight: number;
  equityWeight: number;
  calculatedWacc: number;
  waccOverride: number | null;
  effectiveWacc: number;
}

export interface ForecastUfcfYear {
  year: string;
  periodIndex: number; // 1..5
  ebit: number;
  taxesOnEbit: number; // ebit * taxRate
  nopat: number; // ebit * (1 - taxRate)
  da: number;
  capexPositive: number;
  deltaNWC: number; // NWC[t] - NWC[t-1]
  ufcf: number; // nopat + da - capexPositive - deltaNWC
  discountFactor: number; // 1 / (1 + effectiveWacc)^periodIndex
  pvOfUfcf: number;
}

export interface ValuationMethodSummary {
  terminalValue: number;
  pvOfTerminalValue: number;
  pvOfStage1Ufcf: number;
  enterpriseValue: number;
  terminalValuePctOfEv: number;
  plusCash: number; // 2025A cash
  lessTotalDebt: number; // 2025A totalDebt
  netDebt: number;
  equityValue: number;
  sharesOutstanding: number;
  impliedSharePrice: number;
  currentSharePrice: number;
  upsidePct: number;
}

export interface SensitivityMatrix {
  rowLabel: string;
  colLabel: string;
  rowValues: number[]; // length 5 (WACC)
  colValues: number[]; // length 5 (TGR or Exit Multiple)
  sharePrices: number[][]; // 5x5 [rowIdx][colIdx]
  enterpriseValues: number[][]; // 5x5 [rowIdx][colIdx]
}

export interface FootballFieldRange {
  label: string;
  methodology: string;
  low: number;
  mid: number;
  high: number;
}

export interface DCFOutput {
  wacc: WaccBreakdown;
  ufcfSchedule: ForecastUfcfYear[];
  sumPvOfUfcf: number;
  perpetuity: ValuationMethodSummary;
  exitMultiple: ValuationMethodSummary;
  blended: {
    enterpriseValue: number;
    equityValue: number;
    impliedSharePrice: number;
    currentSharePrice: number;
    upsidePct: number;
  };
  sensitivityWaccVsTgr: SensitivityMatrix;
  sensitivityWaccVsExitMultiple: SensitivityMatrix;
}

export interface MonteCarloBin {
  binStart: number;
  binEnd: number;
  binMid: number;
  binLabel: string;
  count: number;
  frequency: number;
  inInterdecileRange: boolean;
}

export interface TornadoItem {
  driver: string;
  lowInputLabel: string;
  highInputLabel: string;
  lowSharePrice: number;
  highSharePrice: number;
  minPrice: number;
  maxPrice: number;
  basePrice: number;
  spread: number;
}

export interface MonteCarloOutput {
  iterations: number;
  seed: number;
  p10: number;
  p25: number;
  p50: number;
  p75: number;
  p90: number;
  mean: number;
  stdDev: number;
  min: number;
  max: number;
  probAboveCurrentPrice: number;
  histogram: MonteCarloBin[];
  tornado: TornadoItem[];
}

export interface FullModelOutput {
  assumptions: ModelAssumptions;
  currency: CurrencyCode;
  effectiveFxScale: number; // (currency === 'EGP' ? baseFxRate : 1) * fxMultiplier
  effectiveExchangeRateLabel: string;
  years: string[]; // ['2023A','2024A','2025A','2026E','2027E','2028E','2029E','2030E']
  incomeStatement: IncomeStatementYear[];
  balanceSheet: BalanceSheetYear[];
  cashFlowStatement: CashFlowYear[];
  maxAbsBalanceDiff: number;
  allBalanced: boolean;
  dcf: DCFOutput;
  footballField: FootballFieldRange[];
}
