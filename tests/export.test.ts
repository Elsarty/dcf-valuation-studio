import ExcelJS from 'exceljs';
import { describe, expect, it } from 'vitest';
import {
  CurrencyCode,
  getPresetAssumptions,
  PresetId,
  runFinancialModel,
  ScenarioId,
} from '../src/engine';
import { generateWorkbookBuffer } from '../src/export';

function hasBalancedParentheses(expr: string): boolean {
  let depth = 0;
  for (let i = 0; i < expr.length; i++) {
    const ch = expr[i];
    if (ch === '(') depth++;
    else if (ch === ')') depth--;
    if (depth < 0) return false;
  }
  return depth === 0;
}

function assertLiveFormulaCell(
  cell: ExcelJS.Cell,
  expectedResult?: number | string,
  tolerance = 0.02
): string {
  const val = cell.value as { formula?: unknown; result?: unknown } | null;
  expect(val, `Cell ${cell.address} should be a formula object`).toBeTypeOf('object');
  expect(val, `Cell ${cell.address} should not be null`).not.toBeNull();
  expect(
    typeof val?.formula,
    `Cell ${cell.address} must contain a live Excel formula string`
  ).toBe('string');

  const formula = (val!.formula as string).trim();
  expect(formula.length, `Cell ${cell.address} formula must be non-empty`).toBeGreaterThan(0);
  expect(
    formula.startsWith('='),
    `Cell ${cell.address} formula "${formula}" must not start with '=' in ExcelJS`
  ).toBe(false);
  expect(formula).not.toMatch(/#REF!|#NAME\?|#VALUE!|#DIV\/0!|undefined|NaN/i);
  expect(
    hasBalancedParentheses(formula),
    `Cell ${cell.address} formula "${formula}" has unbalanced parentheses`
  ).toBe(true);

  if (expectedResult !== undefined) {
    if (typeof expectedResult === 'number') {
      // ExcelJS omits the <v>0</v> tag for exact-zero cached formula values during XLSX XML serialization
      if (Math.abs(expectedResult) < 1e-9 && val?.result === undefined) {
        return formula;
      }
      expect(typeof val?.result, `Cell ${cell.address} cached result should be numeric`).toBe('number');
      expect(
        Math.abs((val!.result as number) - expectedResult),
        `Cell ${cell.address} cached result ${val?.result} differs from ${expectedResult}`
      ).toBeLessThan(tolerance);
    } else {
      expect(val?.result).toBe(expectedResult);
    }
  }
  return formula;
}

async function roundTripWorkbook(
  presetId: PresetId,
  scenario: ScenarioId,
  currency: CurrencyCode
): Promise<{
  wb: ExcelJS.Workbook;
  bytes: Uint8Array;
  model: ReturnType<typeof runFinancialModel>;
}> {
  const assumptions = getPresetAssumptions(presetId, scenario, currency);
  const model = runFinancialModel(assumptions);
  const bytes = await generateWorkbookBuffer(assumptions);

  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(Buffer.from(bytes) as unknown as ExcelJS.Buffer);
  return { wb, bytes, model };
}

describe('Live-Formula Institutional Excel (.xlsx) Exporter', () => {
  const cases: Array<[PresetId, ScenarioId, CurrencyCode]> = [
    ['saas', 'Base', 'USD'],
    ['fmcg', 'Base', 'EGP'],
    ['custom', 'Bull', 'USD'],
  ];

  for (const [presetId, scenario, currency] of cases) {
    it(`builds a valid 4-tab live-formula workbook for ${presetId.toUpperCase()} (${scenario}, ${currency})`, async () => {
      const { wb, bytes, model } = await roundTripWorkbook(presetId, scenario, currency);

      // Non-empty valid ZIP/XLSX binary signature ("PK")
      expect(bytes.byteLength).toBeGreaterThan(10_000);
      expect(bytes[0]).toBe(0x50); // 'P'
      expect(bytes[1]).toBe(0x4b); // 'K'

      // 1. Verify all 4 required worksheets exist with frozen panes
      const expectedTabs = [
        'Assumptions',
        '3-Statement Model',
        'DCF & Sensitivity',
        'Audit Check',
      ];
      expect(wb.worksheets.map((ws) => ws.name)).toEqual(expectedTabs);

      for (const tabName of expectedTabs) {
        const ws = wb.getWorksheet(tabName)!;
        expect(ws.views.length).toBeGreaterThan(0);
        expect(ws.views[0].state).toBe('frozen');
      }

      // 2. Verify Assumptions tab formulas & Wall Street Blue input color coding
      const wsAssump = wb.getWorksheet('Assumptions')!;
      expect(wsAssump.getCell('C15').font?.color?.argb).toBe('FF0000FF'); // Blue input
      assertLiveFormulaCell(wsAssump.getCell('C12'), model.effectiveFxScale, 1e-4);
      assertLiveFormulaCell(wsAssump.getCell('C39'), model.dcf.wacc.costOfEquity, 1e-4);
      assertLiveFormulaCell(wsAssump.getCell('C41'), model.dcf.wacc.afterTaxCostOfDebt, 1e-4);
      assertLiveFormulaCell(wsAssump.getCell('C44'), model.dcf.wacc.calculatedWacc, 1e-4);
      assertLiveFormulaCell(wsAssump.getCell('C47'), model.dcf.wacc.effectiveWacc, 1e-4);
      expect(wsAssump.getCell('C47').font?.color?.argb).toBe('FF000000'); // Black same-sheet formula

      // 3. Verify 3-Statement Model live formulas, currency format, and Balance Check row
      const ws3S = wb.getWorksheet('3-Statement Model')!;
      const cols = ['C', 'D', 'E', 'F', 'G', 'H', 'I', 'J'];
      expect(ws3S.getCell('F6').numFmt).toContain(`"${currency}"`);
      expect(ws3S.getCell('F6').font?.color?.argb).toBe('FF008000'); // Green cross-sheet link
      expect(ws3S.getCell('F9').font?.color?.argb).toBe('FF000000'); // Black same-sheet formula

      for (let i = 0; i < 8; i++) {
        const col = cols[i];
        const isYr = model.incomeStatement[i];
        const bsYr = model.balanceSheet[i];
        const cfsYr = model.cashFlowStatement[i];

        assertLiveFormulaCell(ws3S.getCell(`${col}6`), isYr.revenue, 0.05);
        assertLiveFormulaCell(ws3S.getCell(`${col}9`), isYr.grossProfit, 0.05);
        assertLiveFormulaCell(ws3S.getCell(`${col}14`), isYr.totalOpex, 0.05);
        assertLiveFormulaCell(ws3S.getCell(`${col}15`), isYr.ebitda, 0.05);
        assertLiveFormulaCell(ws3S.getCell(`${col}18`), isYr.ebit, 0.05);
        assertLiveFormulaCell(ws3S.getCell(`${col}23`), isYr.netIncome, 0.05);

        assertLiveFormulaCell(ws3S.getCell(`${col}31`), bsYr.totalAssets, 0.05);
        assertLiveFormulaCell(ws3S.getCell(`${col}34`), bsYr.revolver, 0.05);
        assertLiveFormulaCell(ws3S.getCell(`${col}36`), bsYr.longTermDebt, 0.05);
        assertLiveFormulaCell(ws3S.getCell(`${col}40`), bsYr.totalEquity, 0.05);
        assertLiveFormulaCell(
          ws3S.getCell(`${col}41`),
          bsYr.totalLiabilitiesAndEquity,
          0.05
        );

        // Balance Sheet Check row MUST be explicit Assets - L&E formula evaluating to 0.00
        const checkFormula = assertLiveFormulaCell(ws3S.getCell(`${col}42`), 0, 0.001);
        expect(checkFormula).toBe(`${col}31-${col}41`);

        // Cash Flow Statement key rows
        assertLiveFormulaCell(ws3S.getCell(`${col}50`), cfsYr.cashFromOperations, 0.05);
        assertLiveFormulaCell(ws3S.getCell(`${col}52`), cfsYr.cashFromInvesting, 0.05);
        assertLiveFormulaCell(ws3S.getCell(`${col}55`), cfsYr.cashFromFinancing, 0.05);
        assertLiveFormulaCell(ws3S.getCell(`${col}58`), cfsYr.endingCash, 0.05);
      }

      // 4. Verify DCF & Sensitivity tab formulas including NPV() and all 50 sensitivity cells
      const wsDcf = wb.getWorksheet('DCF & Sensitivity')!;
      assertLiveFormulaCell(wsDcf.getCell('C14'), model.dcf.wacc.effectiveWacc, 1e-4);

      const npvPerpFormula = assertLiveFormulaCell(
        wsDcf.getCell('C31'),
        model.dcf.perpetuity.pvOfStage1Ufcf,
        0.05
      );
      expect(npvPerpFormula).toContain('NPV(');

      const npvMultFormula = assertLiveFormulaCell(
        wsDcf.getCell('D31'),
        model.dcf.exitMultiple.pvOfStage1Ufcf,
        0.05
      );
      expect(npvMultFormula).toContain('NPV(');

      assertLiveFormulaCell(wsDcf.getCell('C34'), model.dcf.perpetuity.enterpriseValue, 0.1);
      assertLiveFormulaCell(wsDcf.getCell('D34'), model.dcf.exitMultiple.enterpriseValue, 0.1);
      assertLiveFormulaCell(wsDcf.getCell('E34'), model.dcf.blended.enterpriseValue, 0.1);
      assertLiveFormulaCell(wsDcf.getCell('C41'), model.dcf.perpetuity.impliedSharePrice, 0.05);
      assertLiveFormulaCell(wsDcf.getCell('D41'), model.dcf.exitMultiple.impliedSharePrice, 0.05);
      assertLiveFormulaCell(wsDcf.getCell('E41'), model.dcf.blended.impliedSharePrice, 0.05);
      expect(wsDcf.getCell('E41').numFmt).toContain(`"${currency}"`);

      const dcfCols = ['C', 'D', 'E', 'F', 'G'];
      for (let r = 0; r < 5; r++) {
        for (let c = 0; c < 5; c++) {
          const f1 = assertLiveFormulaCell(
            wsDcf.getCell(`${dcfCols[c]}${47 + r}`),
            model.dcf.sensitivityWaccVsTgr.sharePrices[r][c],
            0.05
          );
          expect(f1).toContain('NPV(');

          const f2 = assertLiveFormulaCell(
            wsDcf.getCell(`${dcfCols[c]}${55 + r}`),
            model.dcf.sensitivityWaccVsExitMultiple.sharePrices[r][c],
            0.05
          );
          expect(f2).toContain('NPV(');
        }
      }

      // 5. Verify Audit Check tab live cross-sheet reconciliation formulas
      const wsAudit = wb.getWorksheet('Audit Check')!;
      for (let r = 6; r <= 11; r++) {
        assertLiveFormulaCell(wsAudit.getCell(`C${r}`), 0, 0.001);
        const statusFormula = assertLiveFormulaCell(wsAudit.getCell(`D${r}`), 'PASS');
        expect(statusFormula).toContain('IF(');
      }
      assertLiveFormulaCell(wsAudit.getCell('C13'), 0, 0.001);
      assertLiveFormulaCell(wsAudit.getCell('D13'), 'ALL CHECKS PASSED');
    });
  }
});
