import { describe, expect, it } from 'vitest';
import {
  applyScenarioPreset,
  CurrencyCode,
  getPresetAssumptions,
  ModelAssumptions,
  PresetId,
  runFinancialModel,
  runMonteCarloSimulation,
  ScenarioId,
} from '../src/engine';

function createSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe('Core 3-Statement Financial Engine', () => {
  const presets: PresetId[] = ['saas', 'fmcg', 'custom'];
  const scenarios: ScenarioId[] = ['Base', 'Bull', 'Bear'];
  const currencies: CurrencyCode[] = ['USD', 'EGP'];

  it('balances Assets - (Liabilities + Equity) === 0 across all presets, scenarios, and currencies', () => {
    for (const preset of presets) {
      for (const scenario of scenarios) {
        for (const currency of currencies) {
          const assumptions = getPresetAssumptions(preset, scenario, currency);
          const output = runFinancialModel(assumptions);

          expect(output.years).toEqual([
            '2023A',
            '2024A',
            '2025A',
            '2026E',
            '2027E',
            '2028E',
            '2029E',
            '2030E',
          ]);
          expect(output.allBalanced).toBe(true);
          expect(output.maxAbsBalanceDiff).toBeLessThan(0.001);

          for (let i = 0; i < output.balanceSheet.length; i++) {
            const bs = output.balanceSheet[i];
            const cfs = output.cashFlowStatement[i];
            expect(Math.abs(bs.balanceCheck)).toBeLessThan(0.001);
            expect(bs.isBalanced).toBe(true);
            // Cash Flow Ending Cash ties to Balance Sheet Cash
            expect(Math.abs(cfs.endingCash - bs.cash)).toBeLessThan(0.001);
            expect(
              Math.abs(cfs.beginningCash + cfs.netChangeInCash - cfs.endingCash)
            ).toBeLessThan(0.001);

            if (i > 0) {
              const prevBs = output.balanceSheet[i - 1];
              const isYr = output.incomeStatement[i];
              // Retained Earnings roll-forward
              expect(
                Math.abs(bs.retainedEarnings - (prevBs.retainedEarnings + isYr.netIncome))
              ).toBeLessThan(0.001);
              // Net PP&E roll-forward (note cfs.capex is negative outflow)
              expect(
                Math.abs(bs.netPPE - (prevBs.netPPE - cfs.capex - isYr.da))
              ).toBeLessThan(0.001);
            }
          }
        }
      }
    }
  });

  it('maintains Balance Sheet identity within 0.001 across 100 randomized stress-test input sets', () => {
    const rng = createSeededRng(20261222);
    let revolverTriggeredCount = 0;
    let cashSweepTriggeredCount = 0;

    for (let iter = 0; iter < 100; iter++) {
      const preset = presets[iter % presets.length];
      const scenario = scenarios[iter % scenarios.length];
      const currency: CurrencyCode = iter % 2 === 0 ? 'USD' : 'EGP';
      const base = getPresetAssumptions(preset, scenario, currency);

      // Wide stress ranges including deep contraction, margin squeeze, and hyper-cash generation
      const stressed: ModelAssumptions = {
        ...base,
        fxMultiplier: 0.5 + rng() * 1.5, // 0.5x .. 2.0x
        revenueGrowth: -0.35 + rng() * 0.9, // -35% .. +55%
        growthFadePerYear: -0.06 + rng() * 0.08,
        grossMargin: 0.1 + rng() * 0.8,
        opexPct: 0.08 + rng() * 0.72,
        daPct: 0.01 + rng() * 0.15,
        capexPct: 0.01 + rng() * 0.22,
        dso: rng() * 120,
        dio: rng() * 120,
        dpo: rng() * 120,
        minCash: 5 + rng() * 180,
        mandatoryDebtAmort: rng() * 60,
        cashSweepPct: rng(),
        revolverInterestRate: 0.04 + rng() * 0.14,
        taxRate: 0.05 + rng() * 0.35,
        waccOverride: rng() > 0.5 ? 0.06 + rng() * 0.16 : null,
        terminalGrowthRate: 0.005 + rng() * 0.045,
        exitMultiple: 4.0 + rng() * 24.0,
      };

      const output = runFinancialModel(stressed);
      expect(output.allBalanced).toBe(true);
      expect(output.maxAbsBalanceDiff).toBeLessThan(0.001);

      for (let t = 3; t < 8; t++) {
        const bs = output.balanceSheet[t];
        const prevBs = output.balanceSheet[t - 1];
        const cfs = output.cashFlowStatement[t];

        expect(Math.abs(bs.balanceCheck)).toBeLessThan(0.001);
        expect(Math.abs(bs.cash - cfs.endingCash)).toBeLessThan(0.001);
        expect(bs.netPPE).toBeGreaterThanOrEqual(-1e-9);
        expect(bs.revolver).toBeGreaterThanOrEqual(-1e-9);
        expect(bs.longTermDebt).toBeGreaterThanOrEqual(-1e-9);

        if (bs.revolver > 0.01) {
          revolverTriggeredCount++;
        }
        if (prevBs.longTermDebt - bs.longTermDebt > stressed.mandatoryDebtAmort * output.effectiveFxScale + 0.01) {
          cashSweepTriggeredCount++;
        }
      }
    }

    // Confirm stress suite genuinely exercised both Liquidity Revolver draw and Excess Cash Sweep
    expect(revolverTriggeredCount).toBeGreaterThan(10);
    expect(cashSweepTriggeredCount).toBeGreaterThan(10);
  });

  it('scales USD and EGP monetary values proportionally while preserving ratios and upside %', () => {
    const usdAssump = getPresetAssumptions('fmcg', 'Base', 'USD');
    const egpAssump: ModelAssumptions = {
      ...getPresetAssumptions('fmcg', 'Base', 'EGP'),
      baseFxRate: 50.0,
      fxMultiplier: 1.15,
    };
    const expectedScale = 50.0 * 1.15;

    const usdOut = runFinancialModel(usdAssump);
    const egpOut = runFinancialModel(egpAssump);

    expect(egpOut.effectiveFxScale).toBeCloseTo(expectedScale, 8);
    expect(egpOut.incomeStatement[7].revenue).toBeCloseTo(
      usdOut.incomeStatement[7].revenue * expectedScale,
      6
    );
    expect(egpOut.dcf.blended.impliedSharePrice).toBeCloseTo(
      usdOut.dcf.blended.impliedSharePrice * expectedScale,
      6
    );
    expect(egpOut.dcf.blended.upsidePct).toBeCloseTo(
      usdOut.dcf.blended.upsidePct,
      8
    );
    expect(egpOut.dcf.wacc.effectiveWacc).toBeCloseTo(
      usdOut.dcf.wacc.effectiveWacc,
      8
    );
  });

  it('matches independent benchmark DCF, WACC, Terminal Value, and 5x5 Sensitivity formulas', () => {
    const assumptions = getPresetAssumptions('saas', 'Base', 'USD');
    const output = runFinancialModel(assumptions);

    // 1. Independent CAPM WACC benchmark
    const expectedKe =
      assumptions.riskFreeRate + assumptions.beta * assumptions.equityRiskPremium;
    const expectedAfterTaxKd =
      assumptions.preTaxCostOfDebt * (1 - assumptions.taxRate);
    const expectedWacc =
      expectedKe * (1 - assumptions.targetDebtWeight) +
      expectedAfterTaxKd * assumptions.targetDebtWeight;

    expect(output.dcf.wacc.costOfEquity).toBeCloseTo(expectedKe, 8);
    expect(output.dcf.wacc.afterTaxCostOfDebt).toBeCloseTo(expectedAfterTaxKd, 8);
    expect(output.dcf.wacc.calculatedWacc).toBeCloseTo(expectedWacc, 8);
    expect(output.dcf.wacc.effectiveWacc).toBeCloseTo(expectedWacc, 8);

    // 2. Independent UFCF and Stage-1 PV benchmark
    let manualSumPv = 0;
    const manualUfcfs: number[] = [];
    for (let k = 1; k <= 5; k++) {
      const idx = 2 + k;
      const isYr = output.incomeStatement[idx];
      const bsYr = output.balanceSheet[idx];
      const prevBs = output.balanceSheet[idx - 1];

      const nopat = isYr.ebit * (1 - assumptions.taxRate);
      const capexPos = isYr.revenue * assumptions.capexPct;
      const dNwc = bsYr.netWorkingCapital - prevBs.netWorkingCapital;
      const ufcf = nopat + isYr.da - capexPos - dNwc;
      const df = 1 / Math.pow(1 + expectedWacc, k);
      const pv = ufcf * df;
      manualUfcfs.push(ufcf);
      manualSumPv += pv;

      expect(output.dcf.ufcfSchedule[k - 1].nopat).toBeCloseTo(nopat, 6);
      expect(output.dcf.ufcfSchedule[k - 1].ufcf).toBeCloseTo(ufcf, 6);
      expect(output.dcf.ufcfSchedule[k - 1].pvOfUfcf).toBeCloseTo(pv, 6);
    }

    expect(output.dcf.sumPvOfUfcf).toBeCloseTo(manualSumPv, 6);

    // 3. Independent Perpetuity & Exit Multiple EV / Equity / Share Price
    const anchorBs = output.balanceSheet[2]; // 2025A
    const netDebt2025 = anchorBs.totalDebt - anchorBs.cash;
    const df5 = 1 / Math.pow(1 + expectedWacc, 5);

    const expectedTvPerp =
      (manualUfcfs[4] * (1 + assumptions.terminalGrowthRate)) /
      Math.max(0.005, expectedWacc - assumptions.terminalGrowthRate);
    const expectedEvPerp = manualSumPv + expectedTvPerp * df5;
    const expectedEqPerp = expectedEvPerp - netDebt2025;
    const expectedPricePerp = expectedEqPerp / assumptions.sharesOutstanding;

    expect(output.dcf.perpetuity.terminalValue).toBeCloseTo(expectedTvPerp, 6);
    expect(output.dcf.perpetuity.enterpriseValue).toBeCloseTo(expectedEvPerp, 6);
    expect(output.dcf.perpetuity.equityValue).toBeCloseTo(expectedEqPerp, 6);
    expect(output.dcf.perpetuity.impliedSharePrice).toBeCloseTo(
      expectedPricePerp,
      6
    );

    const expectedTvExit =
      output.incomeStatement[7].ebitda * assumptions.exitMultiple;
    const expectedEvExit = manualSumPv + expectedTvExit * df5;
    const expectedEqExit = expectedEvExit - netDebt2025;
    const expectedPriceExit = expectedEqExit / assumptions.sharesOutstanding;

    expect(output.dcf.exitMultiple.terminalValue).toBeCloseTo(expectedTvExit, 6);
    expect(output.dcf.exitMultiple.enterpriseValue).toBeCloseTo(expectedEvExit, 6);
    expect(output.dcf.exitMultiple.equityValue).toBeCloseTo(expectedEqExit, 6);
    expect(output.dcf.exitMultiple.impliedSharePrice).toBeCloseTo(
      expectedPriceExit,
      6
    );

    expect(output.dcf.blended.impliedSharePrice).toBeCloseTo(
      0.5 * (expectedPricePerp + expectedPriceExit),
      6
    );

    // 4. Verify 5x5 Sensitivity Grids & Monotonicity
    const matTgr = output.dcf.sensitivityWaccVsTgr;
    const matMult = output.dcf.sensitivityWaccVsExitMultiple;
    expect(matTgr.rowValues).toHaveLength(5);
    expect(matTgr.colValues).toHaveLength(5);
    expect(matTgr.sharePrices[2][2]).toBeCloseTo(expectedPricePerp, 6);
    expect(matMult.sharePrices[2][2]).toBeCloseTo(expectedPriceExit, 6);

    // Higher WACC lowers share price; higher TGR or Exit Multiple raises share price
    expect(matTgr.sharePrices[0][2]).toBeGreaterThan(matTgr.sharePrices[4][2]);
    expect(matTgr.sharePrices[2][4]).toBeGreaterThan(matTgr.sharePrices[2][0]);
    expect(matMult.sharePrices[0][2]).toBeGreaterThan(matMult.sharePrices[4][2]);
    expect(matMult.sharePrices[2][4]).toBeGreaterThan(matMult.sharePrices[2][0]);

    // 5. Scenario ordering: Bear < Base < Bull
    const bear = runFinancialModel(applyScenarioPreset(assumptions, 'Bear'));
    const bull = runFinancialModel(applyScenarioPreset(assumptions, 'Bull'));
    expect(bear.dcf.blended.impliedSharePrice).toBeLessThan(
      output.dcf.blended.impliedSharePrice
    );
    expect(output.dcf.blended.impliedSharePrice).toBeLessThan(
      bull.dcf.blended.impliedSharePrice
    );
  });

  it('executes 5,000-iteration Monte Carlo simulation with valid percentiles, histogram, and sorted Tornado rankings', () => {
    const assumptions = getPresetAssumptions('saas', 'Base', 'USD');
    const mc1 = runMonteCarloSimulation(assumptions, {
      iterations: 5000,
      seed: 42,
    });
    const mc1Repeat = runMonteCarloSimulation(assumptions, {
      iterations: 5000,
      seed: 42,
    });
    const mc2 = runMonteCarloSimulation(assumptions, {
      iterations: 5000,
      seed: 9999,
    });

    expect(mc1.iterations).toBe(5000);
    expect(mc1.min).toBeLessThanOrEqual(mc1.p10);
    expect(mc1.p10).toBeLessThanOrEqual(mc1.p25);
    expect(mc1.p25).toBeLessThanOrEqual(mc1.p50);
    expect(mc1.p50).toBeLessThanOrEqual(mc1.p75);
    expect(mc1.p75).toBeLessThanOrEqual(mc1.p90);
    expect(mc1.p90).toBeLessThanOrEqual(mc1.max);
    expect(mc1.p10).toBeLessThan(mc1.p90);
    expect(mc1.stdDev).toBeGreaterThan(0);
    expect(mc1.probAboveCurrentPrice).toBeGreaterThanOrEqual(0);
    expect(mc1.probAboveCurrentPrice).toBeLessThanOrEqual(1);

    // Deterministic repeatability for same seed & distinct values for new seed
    expect(mc1.p50).toBeCloseTo(mc1Repeat.p50, 10);
    expect(mc1.mean).not.toBeCloseTo(mc2.mean, 4);

    // Histogram counts sum to 5,000
    expect(mc1.histogram).toHaveLength(24);
    const totalCount = mc1.histogram.reduce((acc, bin) => acc + bin.count, 0);
    expect(totalCount).toBe(5000);

    // Tornado sensitivity ranking has 6 drivers sorted descending by spread
    expect(mc1.tornado).toHaveLength(6);
    for (let i = 1; i < mc1.tornado.length; i++) {
      expect(mc1.tornado[i - 1].spread).toBeGreaterThanOrEqual(
        mc1.tornado[i].spread
      );
    }
  });
});
