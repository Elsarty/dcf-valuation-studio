import {
  BalanceSheetYear,
  DCFOutput,
  ForecastUfcfYear,
  IncomeStatementYear,
  ModelAssumptions,
  SensitivityMatrix,
  ValuationMethodSummary,
  WaccBreakdown,
} from './types';

export function computeWaccBreakdown(assumptions: ModelAssumptions): WaccBreakdown {
  const debtWeight = Math.min(0.99, Math.max(0, assumptions.targetDebtWeight));
  const equityWeight = 1 - debtWeight;
  const costOfEquity =
    assumptions.riskFreeRate + assumptions.beta * assumptions.equityRiskPremium;
  const afterTaxCostOfDebt =
    assumptions.preTaxCostOfDebt * (1 - assumptions.taxRate);
  const calculatedWacc =
    costOfEquity * equityWeight + afterTaxCostOfDebt * debtWeight;
  const rawEffective =
    assumptions.waccOverride !== null ? assumptions.waccOverride : calculatedWacc;
  const effectiveWacc = Math.max(0.02, rawEffective);

  return {
    riskFreeRate: assumptions.riskFreeRate,
    equityRiskPremium: assumptions.equityRiskPremium,
    beta: assumptions.beta,
    costOfEquity,
    preTaxCostOfDebt: assumptions.preTaxCostOfDebt,
    taxRate: assumptions.taxRate,
    afterTaxCostOfDebt,
    debtWeight,
    equityWeight,
    calculatedWacc,
    waccOverride: assumptions.waccOverride,
    effectiveWacc,
  };
}

export interface CoreValuationResult {
  wacc: WaccBreakdown;
  ufcfSchedule: ForecastUfcfYear[];
  sumPvOfUfcf: number;
  perpetuity: ValuationMethodSummary;
  exitMultiple: ValuationMethodSummary;
  blended: DCFOutput['blended'];
}

export function computeCoreValuation(
  assumptions: ModelAssumptions,
  incomeStatement: IncomeStatementYear[],
  balanceSheet: BalanceSheetYear[],
  effectiveFxScale?: number
): CoreValuationResult {
  const scale =
    effectiveFxScale ??
    (assumptions.currency === 'EGP' ? assumptions.baseFxRate : 1.0) *
      assumptions.fxMultiplier;

  const wacc = computeWaccBreakdown(assumptions);
  const effectiveWacc = wacc.effectiveWacc;

  const ufcfSchedule: ForecastUfcfYear[] = [];
  let sumPvOfUfcf = 0;

  for (let k = 1; k <= 5; k++) {
    const t = 2 + k; // indices 3..7 -> 2026E..2030E
    const isYear = incomeStatement[t];
    const bsYear = balanceSheet[t];
    const prevBsYear = balanceSheet[t - 1];

    const ebit = isYear.ebit;
    const taxesOnEbit = ebit * assumptions.taxRate;
    const nopat = ebit * (1 - assumptions.taxRate);
    const da = isYear.da;
    const capexPositive = isYear.revenue * assumptions.capexPct;
    const deltaNWC = bsYear.netWorkingCapital - prevBsYear.netWorkingCapital;
    const ufcf = nopat + da - capexPositive - deltaNWC;
    const discountFactor = 1 / Math.pow(1 + effectiveWacc, k);
    const pvOfUfcf = ufcf * discountFactor;

    sumPvOfUfcf += pvOfUfcf;
    ufcfSchedule.push({
      year: isYear.year,
      periodIndex: k,
      ebit,
      taxesOnEbit,
      nopat,
      da,
      capexPositive,
      deltaNWC,
      ufcf,
      discountFactor,
      pvOfUfcf,
    });
  }

  const anchorBs = balanceSheet[2]; // 2025A valuation date balance sheet
  const plusCash = anchorBs.cash;
  const lessTotalDebt = anchorBs.totalDebt;
  const netDebt = lessTotalDebt - plusCash;
  const sharesOutstanding = Math.max(1e-6, assumptions.sharesOutstanding);
  const currentSharePrice = assumptions.currentSharePrice * scale;
  const discountFactor5 = 1 / Math.pow(1 + effectiveWacc, 5);

  // Method 1: Gordon Growth Perpetuity (strict WACC > TGR guardrail: min 50 bps spread)
  const ufcf5 = ufcfSchedule[4].ufcf;
  const effectiveTgr = Math.min(
    assumptions.terminalGrowthRate,
    effectiveWacc - 0.005
  );
  const perpSpread = effectiveWacc - effectiveTgr;
  const tvPerp = (ufcf5 * (1 + effectiveTgr)) / perpSpread;
  const pvTvPerp = tvPerp * discountFactor5;
  const evPerp = sumPvOfUfcf + pvTvPerp;
  const eqPerp = evPerp - netDebt;
  const pricePerp = eqPerp / sharesOutstanding;
  const upsidePerp =
    currentSharePrice > 0 ? (pricePerp - currentSharePrice) / currentSharePrice : 0;

  const perpetuity: ValuationMethodSummary = {
    terminalValue: tvPerp,
    pvOfTerminalValue: pvTvPerp,
    pvOfStage1Ufcf: sumPvOfUfcf,
    enterpriseValue: evPerp,
    terminalValuePctOfEv: evPerp !== 0 ? pvTvPerp / evPerp : 0,
    plusCash,
    lessTotalDebt,
    netDebt,
    equityValue: eqPerp,
    sharesOutstanding,
    impliedSharePrice: pricePerp,
    currentSharePrice,
    upsidePct: upsidePerp,
  };

  // Method 2: Exit EV / EBITDA Multiple
  const ebitda5 = incomeStatement[7].ebitda;
  const tvExit = ebitda5 * assumptions.exitMultiple;
  const pvTvExit = tvExit * discountFactor5;
  const evExit = sumPvOfUfcf + pvTvExit;
  const eqExit = evExit - netDebt;
  const priceExit = eqExit / sharesOutstanding;
  const upsideExit =
    currentSharePrice > 0 ? (priceExit - currentSharePrice) / currentSharePrice : 0;

  const exitMultiple: ValuationMethodSummary = {
    terminalValue: tvExit,
    pvOfTerminalValue: pvTvExit,
    pvOfStage1Ufcf: sumPvOfUfcf,
    enterpriseValue: evExit,
    terminalValuePctOfEv: evExit !== 0 ? pvTvExit / evExit : 0,
    plusCash,
    lessTotalDebt,
    netDebt,
    equityValue: eqExit,
    sharesOutstanding,
    impliedSharePrice: priceExit,
    currentSharePrice,
    upsidePct: upsideExit,
  };

  // Blended 50/50 Valuation
  const blendedEv = 0.5 * (evPerp + evExit);
  const blendedEq = 0.5 * (eqPerp + eqExit);
  const blendedPrice = 0.5 * (pricePerp + priceExit);
  const blendedUpside =
    currentSharePrice > 0 ? (blendedPrice - currentSharePrice) / currentSharePrice : 0;

  return {
    wacc,
    ufcfSchedule,
    sumPvOfUfcf,
    perpetuity,
    exitMultiple,
    blended: {
      enterpriseValue: blendedEv,
      equityValue: blendedEq,
      impliedSharePrice: blendedPrice,
      currentSharePrice,
      upsidePct: blendedUpside,
    },
  };
}

function discountStage1Ufcf(ufcfSchedule: ForecastUfcfYear[], waccRate: number): number {
  let pv = 0;
  for (let i = 0; i < ufcfSchedule.length; i++) {
    const item = ufcfSchedule[i];
    pv += item.ufcf / Math.pow(1 + waccRate, item.periodIndex);
  }
  return pv;
}

export function computeDCF(
  assumptions: ModelAssumptions,
  incomeStatement: IncomeStatementYear[],
  balanceSheet: BalanceSheetYear[],
  effectiveFxScale?: number
): DCFOutput {
  const core = computeCoreValuation(
    assumptions,
    incomeStatement,
    balanceSheet,
    effectiveFxScale
  );

  const baseWacc = core.wacc.effectiveWacc;
  const waccSteps = [-0.01, -0.005, 0, 0.005, 0.01];
  const tgrSteps = [-0.01, -0.005, 0, 0.005, 0.01];
  const multSteps = [-2.0, -1.0, 0, 1.0, 2.0];

  const waccValues = waccSteps.map((s) => Math.max(0.005, baseWacc + s));
  const tgrValues = tgrSteps.map((s) => assumptions.terminalGrowthRate + s);
  const multValues = multSteps.map((s) => Math.max(0.5, assumptions.exitMultiple + s));

  const ufcf5 = core.ufcfSchedule[4].ufcf;
  const ebitda5 = incomeStatement[7].ebitda;
  const netDebt = core.perpetuity.netDebt;
  const shares = core.perpetuity.sharesOutstanding;

  const tgrSharePrices: number[][] = [];
  const tgrEnterpriseValues: number[][] = [];

  const multSharePrices: number[][] = [];
  const multEnterpriseValues: number[][] = [];

  for (let r = 0; r < 5; r++) {
    const rowWacc = waccValues[r];
    const stage1Pv = discountStage1Ufcf(core.ufcfSchedule, rowWacc);
    const df5 = 1 / Math.pow(1 + rowWacc, 5);

    const rowTgrPrices: number[] = [];
    const rowTgrEvs: number[] = [];

    for (let c = 0; c < 5; c++) {
      const colTgr = tgrValues[c];
      const cellEffectiveTgr = Math.min(colTgr, rowWacc - 0.005);
      const spread = rowWacc - cellEffectiveTgr;
      const tv = (ufcf5 * (1 + cellEffectiveTgr)) / spread;
      const ev = stage1Pv + tv * df5;
      const price = (ev - netDebt) / shares;
      rowTgrEvs.push(ev);
      rowTgrPrices.push(price);
    }
    tgrEnterpriseValues.push(rowTgrEvs);
    tgrSharePrices.push(rowTgrPrices);

    const rowMultPrices: number[] = [];
    const rowMultEvs: number[] = [];

    for (let c = 0; c < 5; c++) {
      const colMult = multValues[c];
      const tv = ebitda5 * colMult;
      const ev = stage1Pv + tv * df5;
      const price = (ev - netDebt) / shares;
      rowMultEvs.push(ev);
      rowMultPrices.push(price);
    }
    multEnterpriseValues.push(rowMultEvs);
    multSharePrices.push(rowMultPrices);
  }

  const sensitivityWaccVsTgr: SensitivityMatrix = {
    rowLabel: 'WACC',
    colLabel: 'Terminal Growth Rate',
    rowValues: waccValues,
    colValues: tgrValues,
    sharePrices: tgrSharePrices,
    enterpriseValues: tgrEnterpriseValues,
  };

  const sensitivityWaccVsExitMultiple: SensitivityMatrix = {
    rowLabel: 'WACC',
    colLabel: 'Exit EV / EBITDA Multiple',
    rowValues: waccValues,
    colValues: multValues,
    sharePrices: multSharePrices,
    enterpriseValues: multEnterpriseValues,
  };

  return {
    ...core,
    sensitivityWaccVsTgr,
    sensitivityWaccVsExitMultiple,
  };
}
