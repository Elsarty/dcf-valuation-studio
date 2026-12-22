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
  switchCurrencyRegime,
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

describe('Core 3-Statement Financial Engine & Institutional Currency Parity', () => {
  const presets: PresetId[] = ['saas', 'fmcg', 'custom'];
  const scenarios: ScenarioId[] = ['Base', 'Bull', 'Bear'];
  const currencies: CurrencyCode[] = ['USD', 'EGP'];

  it('balances Assets - (Liabilities + Equity) === 0 and reconciles WC, PP&E, RE, and Cash across all 18 preset/scenario/currency combinations', () => {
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

          // Verify EV-to-Equity bridge identity: EV - TotalDebt + Cash === EquityValue
          for (const method of [output.dcf.perpetuity, output.dcf.exitMultiple]) {
            const anchorBs = output.balanceSheet[2]; // 2025A
            expect(method.plusCash).toBeCloseTo(anchorBs.cash, 8);
            expect(method.lessTotalDebt).toBeCloseTo(anchorBs.totalDebt, 8);
            expect(method.netDebt).toBeCloseTo(
              anchorBs.totalDebt - anchorBs.cash,
              8
            );
            expect(method.equityValue).toBeCloseTo(
              method.enterpriseValue - method.lessTotalDebt + method.plusCash,
              6
            );
            expect(method.impliedSharePrice).toBeCloseTo(
              method.equityValue / method.sharesOutstanding,
              6
            );
          }

          for (let i = 0; i < output.balanceSheet.length; i++) {
            const bs = output.balanceSheet[i];
            const cfs = output.cashFlowStatement[i];
            expect(Math.abs(bs.balanceCheck)).toBeLessThan(0.001);
            expect(bs.isBalanced).toBe(true);
            expect(Math.abs(cfs.endingCash - bs.cash)).toBeLessThan(0.001);
            expect(
              Math.abs(cfs.beginningCash + cfs.netChangeInCash - cfs.endingCash)
            ).toBeLessThan(0.001);

            if (i > 0) {
              const prevBs = output.balanceSheet[i - 1];
              const isYr = output.incomeStatement[i];

              // Working Capital cash flow sign checks
              expect(cfs.changeInAR).toBeCloseTo(
                -(bs.accountsReceivable - prevBs.accountsReceivable),
                6
              );
              expect(cfs.changeInInventory).toBeCloseTo(
                -(bs.inventory - prevBs.inventory),
                6
              );
              expect(cfs.changeInAP).toBeCloseTo(
                bs.accountsPayable - prevBs.accountsPayable,
                6
              );

              // Retained Earnings & Net PP&E roll-forwards
              expect(
                Math.abs(
                  bs.retainedEarnings - (prevBs.retainedEarnings + isYr.netIncome)
                )
              ).toBeLessThan(0.001);
              expect(
                Math.abs(bs.netPPE - (prevBs.netPPE - cfs.capex - isYr.da))
              ).toBeLessThan(0.001);
            }
          }
        }
      }
    }
  });

  it('enforces EGP (Dec 22, 2026 Egypt benchmarks) vs. USD discount-rate, cost-of-debt, and TGR parity plus strict WACC > TGR guardrails', () => {
    const expectedEgpTgr: Record<ScenarioId, number> = {
      Base: 0.085,
      Bull: 0.095,
      Bear: 0.07,
    };

    for (const preset of presets) {
      for (const scenario of scenarios) {
        const usdAssump = getPresetAssumptions(preset, scenario, 'USD');
        const egpAssump = getPresetAssumptions(preset, scenario, 'EGP');

        const usdOut = runFinancialModel(usdAssump);
        const egpOut = runFinancialModel(egpAssump);

        // Spot FX default: 53.85 EGP/USD (CBE Dec 22, 2026 average)
        expect(egpAssump.baseFxRate).toBeCloseTo(53.85, 6);
        expect(egpOut.effectiveFxScale).toBeCloseTo(53.85, 6);

        // USD nominal benchmark checks (unchanged US 10Y Rf 4.25%, ERP 5.50%, WACC ~8-11%, TGR 2.0-4.0%)
        expect(usdAssump.riskFreeRate).toBeCloseTo(0.0425, 6);
        expect(usdAssump.equityRiskPremium).toBeCloseTo(0.055, 6);
        expect(usdOut.dcf.wacc.effectiveWacc).toBeGreaterThan(0.07);
        expect(usdOut.dcf.wacc.effectiveWacc).toBeLessThan(0.14);
        expect(usdAssump.terminalGrowthRate).toBeGreaterThanOrEqual(0.015);
        expect(usdAssump.terminalGrowthRate).toBeLessThanOrEqual(0.045);
        expect(usdOut.dcf.wacc.effectiveWacc).toBeGreaterThan(
          usdAssump.terminalGrowthRate + 0.02
        );

        // EGP Dec 22, 2026 Egyptian nominal market benchmarks
        expect(egpAssump.riskFreeRate).toBeCloseTo(0.24, 6);
        expect(egpAssump.equityRiskPremium).toBeCloseTo(0.055, 6);
        expect(egpAssump.preTaxCostOfDebt).toBeCloseTo(
          preset === 'fmcg' ? 0.235 : 0.245,
          6
        );
        expect(egpAssump.revolverInterestRate).toBeCloseTo(0.245, 6);
        expect(egpAssump.taxRate).toBeCloseTo(0.225, 6);
        expect(egpAssump.terminalGrowthRate).toBeCloseTo(
          expectedEgpTgr[scenario],
          6
        );

        // Nominal EGP WACC > 25% and well above nominal TGR
        expect(egpOut.dcf.wacc.effectiveWacc).toBeGreaterThan(0.25);
        expect(egpOut.dcf.wacc.effectiveWacc).toBeGreaterThan(
          egpAssump.terminalGrowthRate + 0.15
        );

        // Nominal EGP forecast revenue growth exceeds CBE 7% medium-term inflation across all 5 forecast years
        for (let t = 3; t < 8; t++) {
          expect(egpOut.incomeStatement[t].revenueGrowth!).toBeGreaterThan(0.09);
        }
        expect(egpAssump.revenueGrowth).toBeGreaterThan(usdAssump.revenueGrowth);
      }
    }

    // Verify switchCurrencyRegime transitions macro rates cleanly without leaving USD WACC on EGP cash flows
    const startUsd = getPresetAssumptions('fmcg', 'Base', 'USD');
    const switchedEgp = switchCurrencyRegime(startUsd, 'EGP');
    expect(switchedEgp.currency).toBe('EGP');
    expect(switchedEgp.riskFreeRate).toBeCloseTo(0.24, 6);
    expect(switchedEgp.equityRiskPremium).toBeCloseTo(0.055, 6);
    expect(switchedEgp.preTaxCostOfDebt).toBeCloseTo(0.235, 6);
    expect(switchedEgp.revolverInterestRate).toBeCloseTo(0.245, 6);
    expect(switchedEgp.terminalGrowthRate).toBeCloseTo(0.085, 6);
    expect(runFinancialModel(switchedEgp).dcf.wacc.effectiveWacc).toBeCloseTo(
      0.26059375,
      6
    );

    const switchedBackUsd = switchCurrencyRegime(switchedEgp, 'USD');
    expect(switchedBackUsd.currency).toBe('USD');
    expect(switchedBackUsd.riskFreeRate).toBeCloseTo(0.0425, 6);
    expect(switchedBackUsd.terminalGrowthRate).toBeCloseTo(0.025, 6);

    // Verify strict WACC > TGR guardrail when user forces TGR >= WACC
    const invertedTgr: ModelAssumptions = {
      ...startUsd,
      waccOverride: 0.07,
      terminalGrowthRate: 0.11, // TGR > WACC stress input
    };
    const guardedOut = runFinancialModel(invertedTgr);
    const ufcf5 = guardedOut.dcf.ufcfSchedule[4].ufcf;
    const expectedCappedTgr = 0.07 - 0.005; // 6.50%
    const expectedGuardedTv = (ufcf5 * (1 + expectedCappedTgr)) / 0.005;
    expect(Number.isFinite(guardedOut.dcf.perpetuity.terminalValue)).toBe(true);
    expect(guardedOut.dcf.perpetuity.terminalValue).toBeCloseTo(
      expectedGuardedTv,
      6
    );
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

      const stressed: ModelAssumptions = {
        ...base,
        fxMultiplier: 0.5 + rng() * 1.5,
        revenueGrowth: -0.35 + rng() * 0.9,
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
        revolverInterestRate: 0.04 + rng() * 0.22,
        taxRate: 0.05 + rng() * 0.35,
        waccOverride: rng() > 0.5 ? 0.06 + rng() * 0.24 : null,
        terminalGrowthRate: 0.005 + rng() * 0.11,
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
        if (
          prevBs.longTermDebt - bs.longTermDebt >
          stressed.mandatoryDebtAmort * output.effectiveFxScale + 0.01
        ) {
          cashSweepTriggeredCount++;
        }
      }
    }

    expect(revolverTriggeredCount).toBeGreaterThan(10);
    expect(cashSweepTriggeredCount).toBeGreaterThan(10);
  });

  it('scales monetary values proportionally under fxMultiplier within a currency regime while preserving ratios and upside %', () => {
    const egpBase = getPresetAssumptions('fmcg', 'Base', 'EGP');
    const egpShocked: ModelAssumptions = {
      ...egpBase,
      fxMultiplier: 1.2,
    };

    const baseOut = runFinancialModel(egpBase);
    const shockedOut = runFinancialModel(egpShocked);

    expect(shockedOut.effectiveFxScale).toBeCloseTo(
      baseOut.effectiveFxScale * 1.2,
      8
    );
    expect(shockedOut.incomeStatement[7].revenue).toBeCloseTo(
      baseOut.incomeStatement[7].revenue * 1.2,
      5
    );
    expect(shockedOut.dcf.blended.impliedSharePrice).toBeCloseTo(
      baseOut.dcf.blended.impliedSharePrice * 1.2,
      5
    );
    expect(shockedOut.dcf.blended.upsidePct).toBeCloseTo(
      baseOut.dcf.blended.upsidePct,
      8
    );
    expect(shockedOut.dcf.wacc.effectiveWacc).toBeCloseTo(
      baseOut.dcf.wacc.effectiveWacc,
      8
    );
  });

  it('matches independent benchmark DCF, WACC, Terminal Value, and 5x5 Sensitivity formulas', () => {
    const assumptions = getPresetAssumptions('saas', 'Base', 'USD');
    const output = runFinancialModel(assumptions);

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

    const anchorBs = output.balanceSheet[2];
    const netDebt2025 = anchorBs.totalDebt - anchorBs.cash;
    const df5 = 1 / Math.pow(1 + expectedWacc, 5);

    const expectedTvPerp =
      (manualUfcfs[4] * (1 + assumptions.terminalGrowthRate)) /
      (expectedWacc - assumptions.terminalGrowthRate);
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

    const matTgr = output.dcf.sensitivityWaccVsTgr;
    const matMult = output.dcf.sensitivityWaccVsExitMultiple;
    expect(matTgr.sharePrices[2][2]).toBeCloseTo(expectedPricePerp, 6);
    expect(matMult.sharePrices[2][2]).toBeCloseTo(expectedPriceExit, 6);
    expect(matTgr.sharePrices[0][2]).toBeGreaterThan(matTgr.sharePrices[4][2]);
    expect(matTgr.sharePrices[2][4]).toBeGreaterThan(matTgr.sharePrices[2][0]);
    expect(matMult.sharePrices[0][2]).toBeGreaterThan(matMult.sharePrices[4][2]);
    expect(matMult.sharePrices[2][4]).toBeGreaterThan(matMult.sharePrices[2][0]);

    const bear = runFinancialModel(applyScenarioPreset(assumptions, 'Bear'));
    const bull = runFinancialModel(applyScenarioPreset(assumptions, 'Bull'));
    expect(bear.dcf.blended.impliedSharePrice).toBeLessThan(
      output.dcf.blended.impliedSharePrice
    );
    expect(output.dcf.blended.impliedSharePrice).toBeLessThan(
      bull.dcf.blended.impliedSharePrice
    );
  });

  it('executes 5,000-iteration Monte Carlo simulation cleanly in both USD and EGP modes', () => {
    for (const [preset, curr] of [
      ['saas', 'USD'],
      ['fmcg', 'EGP'],
    ] as const) {
      const assumptions = getPresetAssumptions(preset, 'Base', curr);
      const mc1 = runMonteCarloSimulation(assumptions, {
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
      expect(mc1.mean).not.toBeCloseTo(mc2.mean, 4);

      const totalCount = mc1.histogram.reduce((acc, bin) => acc + bin.count, 0);
      expect(totalCount).toBe(5000);
      expect(mc1.tornado).toHaveLength(6);
      for (let i = 1; i < mc1.tornado.length; i++) {
        expect(mc1.tornado[i - 1].spread).toBeGreaterThanOrEqual(
          mc1.tornado[i].spread
        );
      }
    }
  });
});
