import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ExcelJS from 'exceljs';
import { DetailedCellError, HyperFormula, RawCellContent } from 'hyperformula';
import { describe, expect, it } from 'vitest';
import {
  CurrencyCode,
  getPresetAssumptions,
  PresetId,
  runFinancialModel,
  ScenarioId,
} from '../src/engine';
import { generateWorkbookBuffer } from '../src/export';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SAMPLES_DIR = path.resolve(__dirname, '..', 'samples');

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

function colLetterToIndex(col: string): number {
  let idx = 0;
  for (let i = 0; i < col.length; i++) {
    idx = idx * 26 + (col.charCodeAt(i) - 64);
  }
  return idx - 1;
}

function parseA1Address(a1: string): { row: number; col: number } {
  const match = /^([A-Z]+)(\d+)$/.exec(a1);
  if (!match) {
    throw new Error(`Invalid A1 cell reference: ${a1}`);
  }
  return {
    col: colLetterToIndex(match[1]),
    row: Number(match[2]) - 1,
  };
}

/**
 * Loads an ExcelJS workbook into HyperFormula using ONLY raw inputs and raw formula strings
 * (ignoring cached results), evaluating every formula across all 4 sheets from scratch.
 */
function buildEvaluatedHyperFormula(wb: ExcelJS.Workbook): {
  hf: HyperFormula;
  totalFormulaCellsEvaluated: number;
} {
  const sheetsRecord: Record<string, RawCellContent[][]> = {};
  let totalFormulaCellsEvaluated = 0;

  for (const ws of wb.worksheets) {
    const maxRow = Math.max(ws.rowCount, 80);
    const maxCol = Math.max(ws.columnCount, 12);
    const grid: RawCellContent[][] = [];

    for (let r = 1; r <= maxRow; r++) {
      const rowArr: RawCellContent[] = [];
      const row = ws.getRow(r);

      for (let c = 1; c <= maxCol; c++) {
        const cell = row.getCell(c);
        if (cell.isMerged && cell.address !== cell.master.address) {
          rowArr.push(null);
          continue;
        }

        const raw = cell.value;
        if (raw === null || raw === undefined) {
          rowArr.push(null);
        } else if (
          typeof raw === 'number' ||
          typeof raw === 'string' ||
          typeof raw === 'boolean'
        ) {
          rowArr.push(raw);
        } else if (typeof raw === 'object' && 'formula' in raw && typeof raw.formula === 'string') {
          const cleanFml = raw.formula.trim();
          expect(cleanFml.startsWith('=')).toBe(false);
          expect(hasBalancedParentheses(cleanFml)).toBe(true);
          rowArr.push(`=${cleanFml}`);
          totalFormulaCellsEvaluated++;
        } else {
          rowArr.push(null);
        }
      }
      grid.push(rowArr);
    }

    sheetsRecord[ws.name] = grid;
  }

  const hf = HyperFormula.buildFromSheets(sheetsRecord, {
    licenseKey: 'gpl-v3',
  });

  // Scan EVERY cell across all 4 sheets to assert zero evaluation/circular errors
  for (const sheetName of Object.keys(sheetsRecord)) {
    const sheetId = hf.getSheetId(sheetName)!;
    const dims = hf.getSheetDimensions(sheetId);
    for (let r = 0; r < dims.height; r++) {
      for (let c = 0; c < dims.width; c++) {
        const val = hf.getCellValue({ sheet: sheetId, row: r, col: c });
        if (val instanceof DetailedCellError) {
          throw new Error(
            `Formula evaluation error on '${sheetName}'!R${r + 1}C${c + 1}: ${val.value} (${val.message})`
          );
        }
        if (typeof val === 'string') {
          expect(val).not.toMatch(
            /^#REF!|^#NAME\?|^#VALUE!|^#DIV\/0!|^#NUM!|^#N\/A|^#CYCLE!|^Err:/i
          );
        }
      }
    }
  }

  return { hf, totalFormulaCellsEvaluated };
}

function getHfNumber(hf: HyperFormula, sheetName: string, a1: string): number {
  const sheetId = hf.getSheetId(sheetName)!;
  const { row, col } = parseA1Address(a1);
  const val = hf.getCellValue({ sheet: sheetId, row, col });
  expect(
    typeof val,
    `Expected numeric evaluated result at '${sheetName}'!${a1}, got ${String(val)}`
  ).toBe('number');
  return val as number;
}

function getHfString(hf: HyperFormula, sheetName: string, a1: string): string {
  const sheetId = hf.getSheetId(sheetName)!;
  const { row, col } = parseA1Address(a1);
  const val = hf.getCellValue({ sheet: sheetId, row, col });
  expect(
    typeof val,
    `Expected string evaluated result at '${sheetName}'!${a1}, got ${String(val)}`
  ).toBe('string');
  return val as string;
}

function expectWithinRelativeTolerance(
  actual: number,
  expected: number,
  maxRelPct = 0.001, // 0.1%
  label = ''
): void {
  if (Math.abs(expected) < 1e-6) {
    expect(Math.abs(actual - expected), label).toBeLessThan(1e-3);
    return;
  }
  const relErr = Math.abs(actual - expected) / Math.abs(expected);
  expect(
    relErr,
    `${label}: evaluated=${actual}, engine=${expected}, relErr=${(relErr * 100).toFixed(5)}%`
  ).toBeLessThan(maxRelPct);
}

async function verifyWorkbookFormulasAndValues(
  bytes: Uint8Array,
  presetId: PresetId,
  scenario: ScenarioId,
  currency: CurrencyCode
): Promise<number> {
  const assumptions = getPresetAssumptions(presetId, scenario, currency);
  const model = runFinancialModel(assumptions);

  expect(bytes.byteLength).toBeGreaterThan(10_000);
  expect(bytes[0]).toBe(0x50);
  expect(bytes[1]).toBe(0x4b);

  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(Buffer.from(bytes) as unknown as ExcelJS.Buffer);

  const expectedTabs = [
    'Assumptions',
    '3-Statement Model',
    'DCF & Sensitivity',
    'Audit Check',
  ];
  expect(wb.worksheets.map((ws) => ws.name)).toEqual(expectedTabs);

  for (const tabName of expectedTabs) {
    const ws = wb.getWorksheet(tabName)!;
    expect(ws.views[0]?.state).toBe('frozen');
  }

  // Color coding & currency number format checks
  const wsAssump = wb.getWorksheet('Assumptions')!;
  const ws3S = wb.getWorksheet('3-Statement Model')!;
  const wsDcf = wb.getWorksheet('DCF & Sensitivity')!;
  expect(wsAssump.getCell('C15').font?.color?.argb).toBe('FF0000FF'); // Blue hardcoded input
  expect(wsAssump.getCell('C47').font?.color?.argb).toBe('FF000000'); // Black same-sheet formula
  expect(ws3S.getCell('F6').font?.color?.argb).toBe('FF008000'); // Green cross-sheet link
  expect(ws3S.getCell('F6').numFmt).toContain(`"${currency}"`);
  expect(wsDcf.getCell('E41').numFmt).toContain(`"${currency}"`);
  if (currency === 'EGP') {
    expect(String(wsAssump.getCell('D37').value)).toContain('double-counting');
  }

  // Real Excel formula engine recalculation via HyperFormula
  const { hf, totalFormulaCellsEvaluated } = buildEvaluatedHyperFormula(wb);
  expect(totalFormulaCellsEvaluated).toBeGreaterThan(350);

  // 1. Assumptions evaluated WACC & FX Scale
  expectWithinRelativeTolerance(
    getHfNumber(hf, 'Assumptions', 'C12'),
    model.effectiveFxScale,
    0.0001,
    'Effective FX Scale'
  );
  expectWithinRelativeTolerance(
    getHfNumber(hf, 'Assumptions', 'C47'),
    model.dcf.wacc.effectiveWacc,
    0.0001,
    'Effective WACC'
  );

  // 2. 3-Statement Model evaluated values & Balance Sheet Check === 0.00 across all 8 years
  const cols = ['C', 'D', 'E', 'F', 'G', 'H', 'I', 'J'];
  for (let i = 0; i < 8; i++) {
    const col = cols[i];
    const isYr = model.incomeStatement[i];
    const bsYr = model.balanceSheet[i];
    const cfsYr = model.cashFlowStatement[i];

    expectWithinRelativeTolerance(
      getHfNumber(hf, '3-Statement Model', `${col}6`),
      isYr.revenue,
      0.001,
      `Revenue ${model.years[i]}`
    );
    expectWithinRelativeTolerance(
      getHfNumber(hf, '3-Statement Model', `${col}15`),
      isYr.ebitda,
      0.001,
      `EBITDA ${model.years[i]}`
    );
    expectWithinRelativeTolerance(
      getHfNumber(hf, '3-Statement Model', `${col}23`),
      isYr.netIncome,
      0.001,
      `Net Income ${model.years[i]}`
    );
    expectWithinRelativeTolerance(
      getHfNumber(hf, '3-Statement Model', `${col}31`),
      bsYr.totalAssets,
      0.001,
      `Total Assets ${model.years[i]}`
    );
    expectWithinRelativeTolerance(
      getHfNumber(hf, '3-Statement Model', `${col}41`),
      bsYr.totalLiabilitiesAndEquity,
      0.001,
      `Total L&E ${model.years[i]}`
    );

    // Every Balance Sheet Check cell must evaluate to 0.00 within 0.001
    const evaluatedBsCheck = getHfNumber(hf, '3-Statement Model', `${col}42`);
    expect(Math.abs(evaluatedBsCheck)).toBeLessThan(0.001);

    expectWithinRelativeTolerance(
      getHfNumber(hf, '3-Statement Model', `${col}58`),
      cfsYr.endingCash,
      0.001,
      `Ending Cash ${model.years[i]}`
    );
  }

  // 3. DCF & Sensitivity evaluated EV, Equity Value, Implied Share Price, and 5x5 grids (within 0.1%)
  expectWithinRelativeTolerance(
    getHfNumber(hf, 'DCF & Sensitivity', 'C31'),
    model.dcf.perpetuity.pvOfStage1Ufcf,
    0.001,
    'Excel NPV Stage-1 UFCF'
  );
  expectWithinRelativeTolerance(
    getHfNumber(hf, 'DCF & Sensitivity', 'C34'),
    model.dcf.perpetuity.enterpriseValue,
    0.001,
    'Perpetuity Enterprise Value'
  );
  expectWithinRelativeTolerance(
    getHfNumber(hf, 'DCF & Sensitivity', 'D34'),
    model.dcf.exitMultiple.enterpriseValue,
    0.001,
    'Exit Multiple Enterprise Value'
  );
  expectWithinRelativeTolerance(
    getHfNumber(hf, 'DCF & Sensitivity', 'E34'),
    model.dcf.blended.enterpriseValue,
    0.001,
    'Blended Enterprise Value'
  );

  expectWithinRelativeTolerance(
    getHfNumber(hf, 'DCF & Sensitivity', 'C39'),
    model.dcf.perpetuity.equityValue,
    0.001,
    'Perpetuity Equity Value'
  );
  expectWithinRelativeTolerance(
    getHfNumber(hf, 'DCF & Sensitivity', 'D39'),
    model.dcf.exitMultiple.equityValue,
    0.001,
    'Exit Multiple Equity Value'
  );
  expectWithinRelativeTolerance(
    getHfNumber(hf, 'DCF & Sensitivity', 'E39'),
    model.dcf.blended.equityValue,
    0.001,
    'Blended Equity Value'
  );

  expectWithinRelativeTolerance(
    getHfNumber(hf, 'DCF & Sensitivity', 'C41'),
    model.dcf.perpetuity.impliedSharePrice,
    0.001,
    'Perpetuity Implied Share Price'
  );
  expectWithinRelativeTolerance(
    getHfNumber(hf, 'DCF & Sensitivity', 'D41'),
    model.dcf.exitMultiple.impliedSharePrice,
    0.001,
    'Exit Multiple Implied Share Price'
  );
  expectWithinRelativeTolerance(
    getHfNumber(hf, 'DCF & Sensitivity', 'E41'),
    model.dcf.blended.impliedSharePrice,
    0.001,
    'Blended Implied Share Price'
  );

  const dcfCols = ['C', 'D', 'E', 'F', 'G'];
  for (let r = 0; r < 5; r++) {
    for (let c = 0; c < 5; c++) {
      expectWithinRelativeTolerance(
        getHfNumber(hf, 'DCF & Sensitivity', `${dcfCols[c]}${47 + r}`),
        model.dcf.sensitivityWaccVsTgr.sharePrices[r][c],
        0.001,
        `5x5 WACC vs TGR [${r},${c}]`
      );
      expectWithinRelativeTolerance(
        getHfNumber(hf, 'DCF & Sensitivity', `${dcfCols[c]}${55 + r}`),
        model.dcf.sensitivityWaccVsExitMultiple.sharePrices[r][c],
        0.001,
        `5x5 WACC vs ExitMult [${r},${c}]`
      );
    }
  }

  // 4. Audit Check tab live cross-sheet reconciliation verdicts
  for (let r = 6; r <= 11; r++) {
    expect(Math.abs(getHfNumber(hf, 'Audit Check', `C${r}`))).toBeLessThan(0.001);
    expect(getHfString(hf, 'Audit Check', `D${r}`)).toBe('PASS');
  }
  expect(Math.abs(getHfNumber(hf, 'Audit Check', 'C13'))).toBeLessThan(0.001);
  expect(getHfString(hf, 'Audit Check', 'D13')).toBe('ALL CHECKS PASSED');

  return totalFormulaCellsEvaluated;
}

describe('Live-Formula Excel (.xlsx) Exporter & Real HyperFormula Calculation Audit', () => {
  it('evaluates committed samples/SaaS_FinTech_DCF_Model_USD.xlsx cleanly with 0 formula errors and <0.1% parity', async () => {
    const fileBytes = new Uint8Array(
      await readFile(path.join(SAMPLES_DIR, 'SaaS_FinTech_DCF_Model_USD.xlsx'))
    );
    await verifyWorkbookFormulasAndValues(fileBytes, 'saas', 'Base', 'USD');
  });

  it('evaluates committed samples/FMCG_DCF_Model_EGP.xlsx cleanly with 0 formula errors, nominal EGP WACC/TGR, and <0.1% parity', async () => {
    const fileBytes = new Uint8Array(
      await readFile(path.join(SAMPLES_DIR, 'FMCG_DCF_Model_EGP.xlsx'))
    );
    await verifyWorkbookFormulasAndValues(fileBytes, 'fmcg', 'Base', 'EGP');
  });

  it('evaluates dynamically generated CUSTOM Bull USD & SAAS Bear EGP workbooks cleanly', async () => {
    const customBullUsd = await generateWorkbookBuffer(
      getPresetAssumptions('custom', 'Bull', 'USD')
    );
    await verifyWorkbookFormulasAndValues(customBullUsd, 'custom', 'Bull', 'USD');

    const saasBearEgp = await generateWorkbookBuffer(
      getPresetAssumptions('saas', 'Bear', 'EGP')
    );
    await verifyWorkbookFormulasAndValues(saasBearEgp, 'saas', 'Bear', 'EGP');
  });
});
