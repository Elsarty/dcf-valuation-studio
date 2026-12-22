import { computeCoreValuation, computeDCF } from './dcf';
import { applyScenarioPreset } from './presets';
import {
  BalanceSheetYear,
  CashFlowYear,
  FootballFieldRange,
  FullModelOutput,
  IncomeStatementYear,
  ModelAssumptions,
} from './types';

const FORECAST_YEARS = ['2026E', '2027E', '2028E', '2029E', '2030E'] as const;

export interface StatementsBundle {
  effectiveFxScale: number;
  effectiveExchangeRateLabel: string;
  years: string[];
  incomeStatement: IncomeStatementYear[];
  balanceSheet: BalanceSheetYear[];
  cashFlowStatement: CashFlowYear[];
  maxAbsBalanceDiff: number;
  allBalanced: boolean;
}

export function computeEffectiveFxScale(assumptions: ModelAssumptions): number {
  return (
    (assumptions.currency === 'EGP' ? assumptions.baseFxRate : 1.0) *
    assumptions.fxMultiplier
  );
}

function formatExchangeRateLabel(assumptions: ModelAssumptions, scale: number): string {
  if (assumptions.currency === 'EGP') {
    return `${scale.toFixed(2)} EGP/USD`;
  }
  if (Math.abs(assumptions.fxMultiplier - 1.0) < 1e-6) {
    return '1.00 USD (Base)';
  }
  return `${scale.toFixed(2)}x USD FX Adj.`;
}

function buildBalanceSheetYear(params: {
  year: string;
  isForecast: boolean;
  cash: number;
  accountsReceivable: number;
  inventory: number;
  netPPE: number;
  accountsPayable: number;
  revolver: number;
  longTermDebt: number;
  commonStock: number;
  retainedEarnings: number;
}): BalanceSheetYear {
  const totalCurrentAssets =
    params.cash + params.accountsReceivable + params.inventory;
  const totalAssets = totalCurrentAssets + params.netPPE;

  const totalCurrentLiabilities = params.accountsPayable + params.revolver;
  const totalLiabilities = totalCurrentLiabilities + params.longTermDebt;

  const totalEquity = params.commonStock + params.retainedEarnings;
  const totalLiabilitiesAndEquity = totalLiabilities + totalEquity;

  const netWorkingCapital =
    params.accountsReceivable + params.inventory - params.accountsPayable;
  const totalDebt = params.longTermDebt + params.revolver;
  const netDebt = totalDebt - params.cash;

  const balanceCheck = totalAssets - totalLiabilitiesAndEquity;
  const isBalanced = Math.abs(balanceCheck) < 0.001;

  return {
    year: params.year,
    isForecast: params.isForecast,
    cash: params.cash,
    accountsReceivable: params.accountsReceivable,
    inventory: params.inventory,
    totalCurrentAssets,
    netPPE: params.netPPE,
    totalAssets,
    accountsPayable: params.accountsPayable,
    revolver: params.revolver,
    totalCurrentLiabilities,
    longTermDebt: params.longTermDebt,
    totalLiabilities,
    commonStock: params.commonStock,
    retainedEarnings: params.retainedEarnings,
    totalEquity,
    totalLiabilitiesAndEquity,
    netWorkingCapital,
    totalDebt,
    netDebt,
    balanceCheck,
    isBalanced,
  };
}

export function buildThreeStatements(assumptions: ModelAssumptions): StatementsBundle {
  const scale = computeEffectiveFxScale(assumptions);
  const effectiveExchangeRateLabel = formatExchangeRateLabel(assumptions, scale);

  const scaledMinCash = assumptions.minCash * scale;
  const scaledMandatoryDebtAmort = assumptions.mandatoryDebtAmort * scale;

  const shareSum =
    assumptions.rdShareOfOpex +
    assumptions.smShareOfOpex +
    assumptions.gaShareOfOpex;
  const rdShare = shareSum > 0 ? assumptions.rdShareOfOpex / shareSum : 1 / 3;
  const smShare = shareSum > 0 ? assumptions.smShareOfOpex / shareSum : 1 / 3;

  const incomeStatement: IncomeStatementYear[] = [];
  const balanceSheet: BalanceSheetYear[] = [];
  const cashFlowStatement: CashFlowYear[] = [];
  const years: string[] = [];

  // 1. Historical Years (indices 0, 1, 2 -> 2023A, 2024A, 2025A)
  for (let t = 0; t < 3; t++) {
    const h = assumptions.historical[t];
    years.push(h.year);

    const revenue = h.revenue * scale;
    const cogs = h.cogs * scale;
    const grossProfit = revenue - cogs;
    const rdExpense = h.rdExpense * scale;
    const smExpense = h.smExpense * scale;
    const gaExpense = h.gaExpense * scale;
    const totalOpex = rdExpense + smExpense + gaExpense;
    const ebitda = grossProfit - totalOpex;
    const da = h.da * scale;
    const ebit = ebitda - da;
    const interestExpense = h.interestExpense * scale;
    const ebt = ebit - interestExpense;
    const taxExpense = Math.max(0, ebt * h.taxRate);
    const netIncome = ebt - taxExpense;

    const prevRevenue = t > 0 ? incomeStatement[t - 1].revenue : null;
    const revenueGrowth =
      prevRevenue !== null && prevRevenue !== 0
        ? (revenue - prevRevenue) / prevRevenue
        : null;

    incomeStatement.push({
      year: h.year,
      isForecast: false,
      revenueGrowth,
      revenue,
      cogs,
      grossProfit,
      grossMargin: revenue !== 0 ? grossProfit / revenue : 0,
      rdExpense,
      smExpense,
      gaExpense,
      totalOpex,
      opexPct: revenue !== 0 ? totalOpex / revenue : 0,
      ebitda,
      ebitdaMargin: revenue !== 0 ? ebitda / revenue : 0,
      da,
      ebit,
      ebitMargin: revenue !== 0 ? ebit / revenue : 0,
      interestExpense,
      ebt,
      taxExpense,
      netIncome,
      netMargin: revenue !== 0 ? netIncome / revenue : 0,
    });

    const bsYear = buildBalanceSheetYear({
      year: h.year,
      isForecast: false,
      cash: h.cash * scale,
      accountsReceivable: h.accountsReceivable * scale,
      inventory: h.inventory * scale,
      netPPE: h.netPPE * scale,
      accountsPayable: h.accountsPayable * scale,
      revolver: h.revolver * scale,
      longTermDebt: h.longTermDebt * scale,
      commonStock: h.commonStock * scale,
      retainedEarnings: h.retainedEarnings * scale,
    });
    balanceSheet.push(bsYear);

    if (t === 0) {
      cashFlowStatement.push({
        year: h.year,
        isForecast: false,
        netIncome: 0,
        da: 0,
        changeInAR: 0,
        changeInInventory: 0,
        changeInAP: 0,
        changeInNWC: 0,
        cashFromOperations: 0,
        capex: 0,
        cashFromInvesting: 0,
        ltDebtChange: 0,
        revolverChange: 0,
        cashFromFinancing: 0,
        netChangeInCash: 0,
        beginningCash: bsYear.cash,
        endingCash: bsYear.cash,
      });
    } else {
      const prevBs = balanceSheet[t - 1];
      const changeInAR = -(bsYear.accountsReceivable - prevBs.accountsReceivable);
      const changeInInventory = -(bsYear.inventory - prevBs.inventory);
      const changeInAP = bsYear.accountsPayable - prevBs.accountsPayable;
      const changeInNWC = changeInAR + changeInInventory + changeInAP;
      const cashFromOperations = netIncome + da + changeInNWC;
      const capex = -(h.capex * scale);
      const cashFromInvesting = capex;
      const ltDebtChange = bsYear.longTermDebt - prevBs.longTermDebt;
      const revolverChange = bsYear.revolver - prevBs.revolver;
      const cashFromFinancing = ltDebtChange + revolverChange;
      const netChangeInCash =
        cashFromOperations + cashFromInvesting + cashFromFinancing;
      const beginningCash = prevBs.cash;
      const endingCash = beginningCash + netChangeInCash;

      cashFlowStatement.push({
        year: h.year,
        isForecast: false,
        netIncome,
        da,
        changeInAR,
        changeInInventory,
        changeInAP,
        changeInNWC,
        cashFromOperations,
        capex,
        cashFromInvesting,
        ltDebtChange,
        revolverChange,
        cashFromFinancing,
        netChangeInCash,
        beginningCash,
        endingCash,
      });
    }
  }

  // 2. Forecast Years (indices 3..7 -> 2026E..2030E, forecastIdx = 0..4)
  for (let forecastIdx = 0; forecastIdx < 5; forecastIdx++) {
    const t = 3 + forecastIdx;
    const yearLabel = FORECAST_YEARS[forecastIdx];
    years.push(yearLabel);

    const prevIs = incomeStatement[t - 1];
    const prevBs = balanceSheet[t - 1];

    const yearGrowth = Math.max(
      -0.45,
      assumptions.revenueGrowth + forecastIdx * assumptions.growthFadePerYear
    );
    const revenue = prevIs.revenue * (1 + yearGrowth);
    const grossProfit = revenue * assumptions.grossMargin;
    const cogs = revenue - grossProfit;

    const totalOpex = revenue * assumptions.opexPct;
    const rdExpense = totalOpex * rdShare;
    const smExpense = totalOpex * smShare;
    const gaExpense = totalOpex - rdExpense - smExpense;

    const ebitda = grossProfit - totalOpex;
    const positiveCapex = revenue * assumptions.capexPct;
    const availablePpeBase = prevBs.netPPE + positiveCapex;
    const da = Math.min(availablePpeBase, revenue * assumptions.daPct);
    const ebit = ebitda - da;

    // Non-circular Beginning-of-Period (BoP) debt interest
    const interestExpense =
      prevBs.longTermDebt * assumptions.preTaxCostOfDebt +
      prevBs.revolver * assumptions.revolverInterestRate;
    const ebt = ebit - interestExpense;
    const taxExpense = Math.max(0, ebt * assumptions.taxRate);
    const netIncome = ebt - taxExpense;

    incomeStatement.push({
      year: yearLabel,
      isForecast: true,
      revenueGrowth: yearGrowth,
      revenue,
      cogs,
      grossProfit,
      grossMargin: revenue !== 0 ? grossProfit / revenue : assumptions.grossMargin,
      rdExpense,
      smExpense,
      gaExpense,
      totalOpex,
      opexPct: revenue !== 0 ? totalOpex / revenue : assumptions.opexPct,
      ebitda,
      ebitdaMargin: revenue !== 0 ? ebitda / revenue : 0,
      da,
      ebit,
      ebitMargin: revenue !== 0 ? ebit / revenue : 0,
      interestExpense,
      ebt,
      taxExpense,
      netIncome,
      netMargin: revenue !== 0 ? netIncome / revenue : 0,
    });

    // Working Capital & PP&E
    const accountsReceivable = revenue * (assumptions.dso / 365);
    const inventory = cogs * (assumptions.dio / 365);
    const accountsPayable = cogs * (assumptions.dpo / 365);
    const netPPE = availablePpeBase - da;

    // Cash Flow from Operations & Investing
    const changeInAR = -(accountsReceivable - prevBs.accountsReceivable);
    const changeInInventory = -(inventory - prevBs.inventory);
    const changeInAP = accountsPayable - prevBs.accountsPayable;
    const changeInNWC = changeInAR + changeInInventory + changeInAP;
    const cashFromOperations = netIncome + da + changeInNWC;

    const capex = -positiveCapex;
    const cashFromInvesting = capex;

    // Debt Amortization, Revolver Plug & Excess Cash Sweep
    const scheduledLTD = Math.min(prevBs.longTermDebt, scaledMandatoryDebtAmort);
    const cashBeforePlug =
      prevBs.cash + cashFromOperations + cashFromInvesting - scheduledLTD;
    const revolver = Math.max(
      0,
      scaledMinCash + prevBs.revolver - cashBeforePlug
    );
    const excessAfterRevolver = Math.max(
      0,
      cashBeforePlug - prevBs.revolver - scaledMinCash
    );
    const clampedSweepPct = Math.min(1, Math.max(0, assumptions.cashSweepPct));
    const optionalSweep = Math.min(
      prevBs.longTermDebt - scheduledLTD,
      excessAfterRevolver * clampedSweepPct
    );
    const longTermDebt = prevBs.longTermDebt - scheduledLTD - optionalSweep;

    const ltDebtChange = longTermDebt - prevBs.longTermDebt;
    const revolverChange = revolver - prevBs.revolver;
    const cashFromFinancing = ltDebtChange + revolverChange;
    const netChangeInCash =
      cashFromOperations + cashFromInvesting + cashFromFinancing;
    const beginningCash = prevBs.cash;
    const endingCash = beginningCash + netChangeInCash;
    const cash = endingCash;

    cashFlowStatement.push({
      year: yearLabel,
      isForecast: true,
      netIncome,
      da,
      changeInAR,
      changeInInventory,
      changeInAP,
      changeInNWC,
      cashFromOperations,
      capex,
      cashFromInvesting,
      ltDebtChange,
      revolverChange,
      cashFromFinancing,
      netChangeInCash,
      beginningCash,
      endingCash,
    });

    const commonStock = prevBs.commonStock;
    const retainedEarnings = prevBs.retainedEarnings + netIncome;

    balanceSheet.push(
      buildBalanceSheetYear({
        year: yearLabel,
        isForecast: true,
        cash,
        accountsReceivable,
        inventory,
        netPPE,
        accountsPayable,
        revolver,
        longTermDebt,
        commonStock,
        retainedEarnings,
      })
    );
  }

  let maxAbsBalanceDiff = 0;
  let allBalanced = true;
  for (let i = 0; i < balanceSheet.length; i++) {
    const absDiff = Math.abs(balanceSheet[i].balanceCheck);
    if (absDiff > maxAbsBalanceDiff) {
      maxAbsBalanceDiff = absDiff;
    }
    if (!balanceSheet[i].isBalanced) {
      allBalanced = false;
    }
  }

  return {
    effectiveFxScale: scale,
    effectiveExchangeRateLabel,
    years,
    incomeStatement,
    balanceSheet,
    cashFlowStatement,
    maxAbsBalanceDiff,
    allBalanced,
  };
}

export function evaluateBlendedSharePrice(assumptions: ModelAssumptions): number {
  const statements = buildThreeStatements(assumptions);
  const coreVal = computeCoreValuation(
    assumptions,
    statements.incomeStatement,
    statements.balanceSheet,
    statements.effectiveFxScale
  );
  return coreVal.blended.impliedSharePrice;
}

export function runFinancialModel(assumptions: ModelAssumptions): FullModelOutput {
  const statements = buildThreeStatements(assumptions);
  const dcf = computeDCF(
    assumptions,
    statements.incomeStatement,
    statements.balanceSheet,
    statements.effectiveFxScale
  );

  // Range 1: DCF — Perpetuity Growth (±50 bps WACC / ±50 bps TGR)
  const perpGrid = dcf.sensitivityWaccVsTgr.sharePrices;
  const perpBearish = perpGrid[3][1];
  const perpMid = dcf.perpetuity.impliedSharePrice;
  const perpBullish = perpGrid[1][3];

  // Range 2: DCF — Exit EV/EBITDA (±50 bps WACC / ±1.0x Multiple)
  const multGrid = dcf.sensitivityWaccVsExitMultiple.sharePrices;
  const multBearish = multGrid[3][1];
  const multMid = dcf.exitMultiple.impliedSharePrice;
  const multBullish = multGrid[1][3];

  // Range 3: Scenario Range (Bear / Base / Bull) via applyScenarioPreset
  const bearPrice = evaluateBlendedSharePrice(
    applyScenarioPreset(assumptions, 'Bear')
  );
  const basePrice = evaluateBlendedSharePrice(
    applyScenarioPreset(assumptions, 'Base')
  );
  const bullPrice = evaluateBlendedSharePrice(
    applyScenarioPreset(assumptions, 'Bull')
  );

  const footballField: FootballFieldRange[] = [
    {
      label: 'DCF — Perpetuity Growth',
      methodology: 'Gordon Growth (±50 bps WACC / ±50 bps TGR)',
      low: Math.min(perpBearish, perpMid, perpBullish),
      mid: perpMid,
      high: Math.max(perpBearish, perpMid, perpBullish),
    },
    {
      label: 'DCF — Exit EV/EBITDA',
      methodology: 'Terminal Multiple (±50 bps WACC / ±1.0x Multiple)',
      low: Math.min(multBearish, multMid, multBullish),
      mid: multMid,
      high: Math.max(multBearish, multMid, multBullish),
    },
    {
      label: 'Scenario Range (Bear / Base / Bull)',
      methodology: 'Operating Case Presets (50/50 Blended DCF)',
      low: Math.min(bearPrice, basePrice, bullPrice),
      mid: basePrice,
      high: Math.max(bearPrice, basePrice, bullPrice),
    },
  ];

  return {
    assumptions,
    currency: assumptions.currency,
    effectiveFxScale: statements.effectiveFxScale,
    effectiveExchangeRateLabel: statements.effectiveExchangeRateLabel,
    years: statements.years,
    incomeStatement: statements.incomeStatement,
    balanceSheet: statements.balanceSheet,
    cashFlowStatement: statements.cashFlowStatement,
    maxAbsBalanceDiff: statements.maxAbsBalanceDiff,
    allBalanced: statements.allBalanced,
    dcf,
    footballField,
  };
}
