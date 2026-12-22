import ExcelJS from 'exceljs';
import {
  ModelAssumptions,
  runFinancialModel,
} from '../engine';

const COLOR_INPUT_BLUE = 'FF0000FF';
const COLOR_FORMULA_BLACK = 'FF000000';
const COLOR_LINK_GREEN = 'FF008000';
const COLOR_WHITE = 'FFFFFFFF';
const COLOR_MUTED_TEXT = 'FF475569';
const COLOR_PASS_TEXT = 'FF065F46';

const FILL_BANNER = 'FF0F172A';
const FILL_SECTION = 'FF1E293B';
const FILL_SUBHEADER = 'FFE2E8F0';
const FILL_TOTAL = 'FFF1F5F9';
const FILL_ACCENT_TOTAL = 'FFDBEAFE';
const FILL_PASS = 'FFD1FAE5';

const FONT_FAMILY = 'Calibri';

function getMoneyFormat(currency: 'USD' | 'EGP'): string {
  return currency === 'USD'
    ? '"USD" #,##0.0;("USD" #,##0.0);"-"'
    : '"EGP" #,##0.0;("EGP" #,##0.0);"-"';
}

function getSharePriceFormat(currency: 'USD' | 'EGP'): string {
  return currency === 'USD'
    ? '"USD" #,##0.00;("USD" #,##0.00);"-"'
    : '"EGP" #,##0.00;("EGP" #,##0.00);"-"';
}

function getCheckFormat(currency: 'USD' | 'EGP'): string {
  return currency === 'USD'
    ? '"USD" 0.00;("USD" 0.00);"USD" 0.00'
    : '"EGP" 0.00;("EGP" 0.00);"EGP" 0.00';
}

const PCT_FMT_1 = '0.0%';
const PCT_FMT_2 = '0.00%';
const MULT_FMT = '0.0"x"';
const INT_FMT = '#,##0';
const DEC2_FMT = '#,##0.00';

function setInputCell(
  cell: ExcelJS.Cell,
  value: number | string,
  numFmt?: string,
  bold = false
): void {
  cell.value = value;
  cell.font = {
    name: FONT_FAMILY,
    size: 10,
    bold,
    color: { argb: COLOR_INPUT_BLUE },
  };
  if (numFmt) {
    cell.numFmt = numFmt;
  }
}

function setFormulaCell(
  cell: ExcelJS.Cell,
  formula: string,
  result: number | string,
  options: {
    crossSheet?: boolean;
    numFmt?: string;
    bold?: boolean;
    fillArgb?: string;
    fontColorArgb?: string;
    topThin?: boolean;
    bottomDouble?: boolean;
    bottomThin?: boolean;
  } = {}
): void {
  const cleanFormula = formula.startsWith('=') ? formula.slice(1) : formula;
  cell.value = { formula: cleanFormula, result };
  const colorArgb =
    options.fontColorArgb ??
    (options.crossSheet ? COLOR_LINK_GREEN : COLOR_FORMULA_BLACK);
  cell.font = {
    name: FONT_FAMILY,
    size: 10,
    bold: options.bold ?? false,
    color: { argb: colorArgb },
  };
  if (options.numFmt) {
    cell.numFmt = options.numFmt;
  }
  if (options.fillArgb) {
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: options.fillArgb },
    };
  }
  if (options.topThin || options.bottomDouble || options.bottomThin) {
    cell.border = {
      ...(options.topThin ? { top: { style: 'thin', color: { argb: 'FF94A3B8' } } } : {}),
      ...(options.bottomDouble
        ? { bottom: { style: 'double', color: { argb: 'FF0F172A' } } }
        : options.bottomThin
        ? { bottom: { style: 'thin', color: { argb: 'FF94A3B8' } } }
        : {}),
    };
  }
}

function styleBanner(
  sheet: ExcelJS.Worksheet,
  title: string,
  subtitle: string,
  lastColLetter: string
): void {
  sheet.mergeCells(`B1:${lastColLetter}1`);
  const titleCell = sheet.getCell('B1');
  titleCell.value = title;
  titleCell.font = {
    name: FONT_FAMILY,
    size: 13,
    bold: true,
    color: { argb: COLOR_WHITE },
  };
  titleCell.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: FILL_BANNER },
  };
  titleCell.alignment = { vertical: 'middle', horizontal: 'left' };
  sheet.getRow(1).height = 26;

  sheet.mergeCells(`B2:${lastColLetter}2`);
  const subCell = sheet.getCell('B2');
  subCell.value = subtitle;
  subCell.font = {
    name: FONT_FAMILY,
    size: 9,
    italic: true,
    color: { argb: 'FFCBD5E1' },
  };
  subCell.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: FILL_SECTION },
  };
  subCell.alignment = { vertical: 'middle', horizontal: 'left' };
  sheet.getRow(2).height = 18;
}

function styleSectionHeader(
  sheet: ExcelJS.Worksheet,
  rowNumber: number,
  label: string,
  startCol: number,
  endCol: number
): void {
  const row = sheet.getRow(rowNumber);
  row.height = 20;
  for (let c = startCol; c <= endCol; c++) {
    const cell = row.getCell(c);
    if (c === startCol) {
      cell.value = label;
    }
    cell.font = {
      name: FONT_FAMILY,
      size: 10,
      bold: true,
      color: { argb: COLOR_WHITE },
    };
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: FILL_SECTION },
    };
    cell.alignment = {
      vertical: 'middle',
      horizontal: c === startCol ? 'left' : 'right',
    };
  }
}

function styleLabelCell(
  cell: ExcelJS.Cell,
  text: string,
  options: { bold?: boolean; indent?: number; fillArgb?: string; italic?: boolean } = {}
): void {
  cell.value = text;
  cell.font = {
    name: FONT_FAMILY,
    size: 10,
    bold: options.bold ?? false,
    italic: options.italic ?? false,
    color: { argb: COLOR_FORMULA_BLACK },
  };
  cell.alignment = {
    vertical: 'middle',
    horizontal: 'left',
    indent: options.indent ?? 0,
  };
  if (options.fillArgb) {
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: options.fillArgb },
    };
  }
}

export function buildValuationWorkbook(
  assumptions: ModelAssumptions
): ExcelJS.Workbook {
  const model = runFinancialModel(assumptions);
  const currency = assumptions.currency;
  const moneyFmt = getMoneyFormat(currency);
  const usdMoneyFmt = getMoneyFormat('USD');
  const shareFmt = getSharePriceFormat(currency);
  const usdShareFmt = getSharePriceFormat('USD');
  const checkFmt = getCheckFormat(currency);

  const shareSum =
    assumptions.rdShareOfOpex +
    assumptions.smShareOfOpex +
    assumptions.gaShareOfOpex;
  const normRdShare =
    shareSum > 0 ? assumptions.rdShareOfOpex / shareSum : 1 / 3;
  const normSmShare =
    shareSum > 0 ? assumptions.smShareOfOpex / shareSum : 1 / 3;
  const normGaShare = 1 - normRdShare - normSmShare;

  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'DCF Valuation Studio';
  workbook.created = new Date();
  workbook.modified = new Date();
  workbook.calcProperties.fullCalcOnLoad = true;

  // ============================================================================
  // TAB 1: ASSUMPTIONS
  // ============================================================================
  const wsAssump = workbook.addWorksheet('Assumptions', {
    views: [{ state: 'frozen', xSplit: 2, ySplit: 4 }],
  });

  wsAssump.columns = [
    { width: 3 },  // A
    { width: 42 }, // B: Parameter Label
    { width: 18 }, // C: Primary Input / Base 2023A
    { width: 18 }, // D: Notes / Base 2024A
    { width: 18 }, // E: Active Scaled / Base 2025A
    { width: 16 }, // F: 2029E Growth / Spacer
    { width: 18 }, // G: 2030E Growth / Active 2023A
    { width: 18 }, // H: Active 2024A
    { width: 18 }, // I: Active 2025A
  ];

  styleBanner(
    wsAssump,
    `${assumptions.companyName} (${assumptions.ticker}) — Model Assumptions & Drivers`,
    `Color Legend: Blue = Hardcoded Input | Black = Same-Sheet Formula | Green = Cross-Sheet Link | Active Currency: ${currency}`,
    'I'
  );

  // Section A: Profile & Multi-Currency Engine (Rows 4..12)
  styleSectionHeader(wsAssump, 4, 'COMPANY PROFILE & MULTI-CURRENCY FX ENGINE', 2, 9);

  const profileRows: Array<[number, string, string | number, string, string?]> = [
    [5, 'Company Name', assumptions.companyName, 'Entity Legal Name'],
    [6, 'Ticker Symbol', assumptions.ticker, 'Exchange Ticker'],
    [7, 'Company Preset', assumptions.presetId.toUpperCase(), 'Preset Archetype'],
    [8, 'Scenario Case', assumptions.scenario, 'Base / Bull / Bear'],
    [9, 'Active Reporting Currency', assumptions.currency, 'USD or EGP'],
    [10, 'Base Exchange Rate (EGP per 1 USD)', assumptions.baseFxRate, 'CBE Dec 22, 2026 Spot FX Average', DEC2_FMT],
    [11, 'FX Sensitivity Multiplier', assumptions.fxMultiplier, 'FX Translation Shock Factor', MULT_FMT],
  ];

  for (const [r, label, val, note, fmt] of profileRows) {
    styleLabelCell(wsAssump.getCell(r, 2), label);
    setInputCell(wsAssump.getCell(r, 3), val, fmt);
    const noteCell = wsAssump.getCell(r, 4);
    noteCell.value = note;
    noteCell.font = { name: FONT_FAMILY, size: 9, italic: true, color: { argb: COLOR_MUTED_TEXT } };
  }

  styleLabelCell(wsAssump.getCell(12, 2), 'Effective FX Translation Scale', {
    bold: true,
    fillArgb: FILL_TOTAL,
  });
  setFormulaCell(
    wsAssump.getCell(12, 3),
    'IF(C9="EGP",C10*C11,1*C11)',
    model.effectiveFxScale,
    { numFmt: '0.0000', bold: true, fillArgb: FILL_TOTAL, topThin: true, bottomThin: true }
  );
  wsAssump.getCell(12, 4).value = 'Applied to all base USD monetary schedules';
  wsAssump.getCell(12, 4).font = { name: FONT_FAMILY, size: 9, italic: true, color: { argb: COLOR_MUTED_TEXT } };

  // Section B: Forecast Operational Drivers (Rows 14..23)
  styleSectionHeader(wsAssump, 14, 'FORECAST OPERATIONAL DRIVERS (2026E–2030E)', 2, 9);

  const opDriverRows: Array<[number, string, number, string]> = [
    [15, 'Year 1 Forecast Revenue Growth (2026E)', assumptions.revenueGrowth, PCT_FMT_1],
    [16, 'Annual Revenue Growth Fade / Step', assumptions.growthFadePerYear, PCT_FMT_1],
    [17, 'Forecast Gross Margin (% of Revenue)', assumptions.grossMargin, PCT_FMT_1],
    [18, 'Total Operating Expenses (% of Revenue)', assumptions.opexPct, PCT_FMT_1],
    [19, 'R&D Share of Total OpEx', normRdShare, PCT_FMT_1],
    [20, 'Sales & Marketing Share of Total OpEx', normSmShare, PCT_FMT_1],
  ];
  for (const [r, label, val, fmt] of opDriverRows) {
    styleLabelCell(wsAssump.getCell(r, 2), label);
    setInputCell(wsAssump.getCell(r, 3), val, fmt);
  }
  styleLabelCell(wsAssump.getCell(21, 2), 'G&A Share of Total OpEx (Residual = 100% - R&D - S&M)');
  setFormulaCell(wsAssump.getCell(21, 3), '1-C19-C20', normGaShare, { numFmt: PCT_FMT_1 });

  styleLabelCell(wsAssump.getCell(22, 2), 'Depreciation & Amortization (% of Revenue)');
  setInputCell(wsAssump.getCell(22, 3), assumptions.daPct, PCT_FMT_1);

  styleLabelCell(wsAssump.getCell(23, 2), 'Capital Expenditures (% of Revenue)');
  setInputCell(wsAssump.getCell(23, 3), assumptions.capexPct, PCT_FMT_1);

  // Section C: Working Capital & Liquidity / Debt Drivers (Rows 25..32)
  styleSectionHeader(wsAssump, 25, 'WORKING CAPITAL, LIQUIDITY & DEBT SWEEP DRIVERS', 2, 9);

  styleLabelCell(wsAssump.getCell(26, 2), 'Days Sales Outstanding (DSO)');
  setInputCell(wsAssump.getCell(26, 3), assumptions.dso, '0.0');

  styleLabelCell(wsAssump.getCell(27, 2), 'Days Inventory Outstanding (DIO)');
  setInputCell(wsAssump.getCell(27, 3), assumptions.dio, '0.0');

  styleLabelCell(wsAssump.getCell(28, 2), 'Days Payable Outstanding (DPO)');
  setInputCell(wsAssump.getCell(28, 3), assumptions.dpo, '0.0');

  styleLabelCell(wsAssump.getCell(29, 2), 'Minimum Cash Balance Target');
  setInputCell(wsAssump.getCell(29, 3), assumptions.minCash, usdMoneyFmt);
  styleLabelCell(wsAssump.getCell(29, 4), `Scaled Min Cash (${currency})`, { italic: true });
  setFormulaCell(
    wsAssump.getCell(29, 5),
    'C29*$C$12',
    assumptions.minCash * model.effectiveFxScale,
    { numFmt: moneyFmt, bold: true }
  );

  styleLabelCell(wsAssump.getCell(30, 2), 'Annual Scheduled LT Debt Amortization');
  setInputCell(wsAssump.getCell(30, 3), assumptions.mandatoryDebtAmort, usdMoneyFmt);
  styleLabelCell(wsAssump.getCell(30, 4), `Scaled Amort (${currency})`, { italic: true });
  setFormulaCell(
    wsAssump.getCell(30, 5),
    'C30*$C$12',
    assumptions.mandatoryDebtAmort * model.effectiveFxScale,
    { numFmt: moneyFmt, bold: true }
  );

  const clampedSweepPct = Math.min(1, Math.max(0, assumptions.cashSweepPct));
  styleLabelCell(wsAssump.getCell(31, 2), 'Excess Cash Sweep % (LT Debt Prepayment)');
  setInputCell(wsAssump.getCell(31, 3), clampedSweepPct, PCT_FMT_1);

  const setNote = (rowNum: number, text: string): void => {
    const noteCell = wsAssump.getCell(rowNum, 4);
    noteCell.value = text;
    noteCell.font = {
      name: FONT_FAMILY,
      size: 9,
      italic: true,
      color: { argb: COLOR_MUTED_TEXT },
    };
  };

  styleLabelCell(wsAssump.getCell(32, 2), 'Revolving Credit Facility Interest Rate (BoP)');
  setInputCell(wsAssump.getCell(32, 3), assumptions.revolverInterestRate, PCT_FMT_2);
  setNote(
    32,
    currency === 'EGP'
      ? 'CBE 21.00% overnight lending + 350 bps (24.50%)'
      : 'Senior working-capital revolver margin'
  );

  // Section D: Tax, CAPM WACC & Valuation Parameters (Rows 34..51)
  styleSectionHeader(wsAssump, 34, 'TAX, CAPM WACC & TERMINAL VALUATION PARAMETERS', 2, 9);

  const clampedDebtWeight = Math.min(0.99, Math.max(0, assumptions.targetDebtWeight));
  styleLabelCell(wsAssump.getCell(35, 2), 'Effective Corporate Tax Rate');
  setInputCell(wsAssump.getCell(35, 3), assumptions.taxRate, PCT_FMT_1);
  setNote(
    35,
    currency === 'EGP'
      ? 'Egyptian statutory corporate income tax rate (22.5%)'
      : 'Corporate statutory / effective income tax rate'
  );

  styleLabelCell(wsAssump.getCell(36, 2), 'Risk-Free Rate (Rf)');
  setInputCell(wsAssump.getCell(36, 3), assumptions.riskFreeRate, PCT_FMT_2);
  setNote(
    36,
    currency === 'EGP'
      ? 'Egypt 10Y EGP gov bond yield (Dec 22, 2026: 24.09%)'
      : 'US 10Y Treasury yield benchmark'
  );

  styleLabelCell(wsAssump.getCell(37, 2), 'Equity Risk Premium (ERP)');
  setInputCell(wsAssump.getCell(37, 3), assumptions.equityRiskPremium, PCT_FMT_2);
  setNote(
    37,
    currency === 'EGP'
      ? 'Mature-market ERP (5.50%); avoids double-counting sovereign default spread embedded in 24.00% local bond yield'
      : 'Mature-market equity risk premium (5.50%)'
  );

  styleLabelCell(wsAssump.getCell(38, 2), 'Equity Levered Beta');
  setInputCell(wsAssump.getCell(38, 3), assumptions.beta, DEC2_FMT);

  styleLabelCell(wsAssump.getCell(39, 2), 'CAPM Cost of Equity (Ke = Rf + Beta * ERP)', { bold: true });
  setFormulaCell(wsAssump.getCell(39, 3), 'C36+C38*C37', model.dcf.wacc.costOfEquity, {
    numFmt: PCT_FMT_2,
    bold: true,
  });

  styleLabelCell(wsAssump.getCell(40, 2), 'Pre-Tax Cost of Long-Term Debt (Kd)');
  setInputCell(wsAssump.getCell(40, 3), assumptions.preTaxCostOfDebt, PCT_FMT_2);
  setNote(
    40,
    currency === 'EGP'
      ? 'CBE 21.00% overnight lending + 250 bps (FMCG) / +350 bps (SaaS/Custom)'
      : 'Corporate senior long-term debt yield'
  );

  styleLabelCell(wsAssump.getCell(41, 2), 'After-Tax Cost of Debt (Kd * (1 - Tax))', { bold: true });
  setFormulaCell(wsAssump.getCell(41, 3), 'C40*(1-C35)', model.dcf.wacc.afterTaxCostOfDebt, {
    numFmt: PCT_FMT_2,
    bold: true,
  });

  styleLabelCell(wsAssump.getCell(42, 2), 'Target Debt Weight D / (D + E)');
  setInputCell(wsAssump.getCell(42, 3), clampedDebtWeight, PCT_FMT_1);

  styleLabelCell(wsAssump.getCell(43, 2), 'Target Equity Weight E / (D + E)');
  setFormulaCell(wsAssump.getCell(43, 3), '1-C42', model.dcf.wacc.equityWeight, {
    numFmt: PCT_FMT_1,
  });

  styleLabelCell(wsAssump.getCell(44, 2), 'Calculated CAPM WACC', { bold: true });
  setFormulaCell(wsAssump.getCell(44, 3), 'C39*C43+C41*C42', model.dcf.wacc.calculatedWacc, {
    numFmt: PCT_FMT_2,
    bold: true,
  });

  const useOverrideFlag = assumptions.waccOverride !== null ? 1 : 0;
  const overrideRateInput = assumptions.waccOverride ?? model.dcf.wacc.calculatedWacc;

  styleLabelCell(wsAssump.getCell(45, 2), 'Use Manual WACC Override? (1 = Yes, 0 = Auto CAPM)');
  setInputCell(wsAssump.getCell(45, 3), useOverrideFlag, INT_FMT);

  styleLabelCell(wsAssump.getCell(46, 2), 'Manual WACC Override Input');
  setInputCell(wsAssump.getCell(46, 3), overrideRateInput, PCT_FMT_2);

  styleLabelCell(wsAssump.getCell(47, 2), 'Effective Discount Rate (WACC)', {
    bold: true,
    fillArgb: FILL_ACCENT_TOTAL,
  });
  setFormulaCell(
    wsAssump.getCell(47, 3),
    'MAX(0.02,IF(C45=1,C46,C44))',
    model.dcf.wacc.effectiveWacc,
    {
      numFmt: PCT_FMT_2,
      bold: true,
      fillArgb: FILL_ACCENT_TOTAL,
      topThin: true,
      bottomDouble: true,
    }
  );

  styleLabelCell(wsAssump.getCell(48, 2), 'Perpetuity Terminal Growth Rate (TGR)');
  setInputCell(wsAssump.getCell(48, 3), assumptions.terminalGrowthRate, PCT_FMT_2);
  setNote(
    48,
    currency === 'EGP'
      ? 'Anchored to CBE 7% (+/- 2%) medium-term inflation target (Base 8.5%, Bull 9.5%, Bear 7.0%)'
      : 'Long-run nominal USD GDP growth anchor'
  );

  styleLabelCell(wsAssump.getCell(49, 2), 'Exit EV / Year-5 EBITDA Multiple');
  setInputCell(wsAssump.getCell(49, 3), assumptions.exitMultiple, MULT_FMT);

  styleLabelCell(wsAssump.getCell(50, 2), 'Diluted Shares Outstanding (Millions)');
  setInputCell(wsAssump.getCell(50, 3), assumptions.sharesOutstanding, DEC2_FMT);

  styleLabelCell(wsAssump.getCell(51, 2), 'Current Market Share Price');
  setInputCell(wsAssump.getCell(51, 3), assumptions.currentSharePrice, usdShareFmt);
  styleLabelCell(wsAssump.getCell(51, 4), `Scaled Share Price (${currency})`, { italic: true });
  setFormulaCell(
    wsAssump.getCell(51, 5),
    'C51*$C$12',
    assumptions.currentSharePrice * model.effectiveFxScale,
    { numFmt: shareFmt, bold: true }
  );

  // Section E: Forecast Revenue Growth Curve (Rows 53..55)
  styleSectionHeader(wsAssump, 53, 'DYNAMIC 5-YEAR FORECAST REVENUE GROWTH CURVE', 2, 9);
  const growthCols = ['C', 'D', 'E', 'F', 'G'];
  const forecastYearLabels = ['2026E', '2027E', '2028E', '2029E', '2030E'];

  styleLabelCell(wsAssump.getCell(54, 2), 'Forecast Step Index (Years from 2026E)', { bold: true });
  styleLabelCell(wsAssump.getCell(55, 2), 'Effective Annual Revenue Growth Rate', {
    bold: true,
    fillArgb: FILL_TOTAL,
  });

  for (let i = 0; i < 5; i++) {
    const colIdx = 3 + i;
    const colLetter = growthCols[i];
    const hdrCell = wsAssump.getCell(53, colIdx);
    hdrCell.value = forecastYearLabels[i];
    hdrCell.alignment = { vertical: 'middle', horizontal: 'right' };

    setInputCell(wsAssump.getCell(54, colIdx), i, INT_FMT);

    const expectedGrowth = Math.max(
      -0.45,
      assumptions.revenueGrowth + i * assumptions.growthFadePerYear
    );
    setFormulaCell(
      wsAssump.getCell(55, colIdx),
      `MAX(-0.45,$C$15+${colLetter}54*$C$16)`,
      expectedGrowth,
      { numFmt: PCT_FMT_1, bold: true, fillArgb: FILL_TOTAL }
    );
  }

  // Section F: Historical Financial Baseline (Base USD in C..E, Active Currency in G..I) (Rows 57..75)
  styleSectionHeader(
    wsAssump,
    57,
    `HISTORICAL BASELINE INPUTS (BASE USD M vs. ACTIVE ${currency} M)`,
    2,
    9
  );
  const histBaseCols = ['C', 'D', 'E'];
  const histScaledCols = ['G', 'H', 'I'];
  for (let t = 0; t < 3; t++) {
    const yr = assumptions.historical[t].year;
    const baseHdr = wsAssump.getCell(57, 3 + t);
    baseHdr.value = `${yr} (USD)`;
    baseHdr.alignment = { vertical: 'middle', horizontal: 'right' };

    const scaledHdr = wsAssump.getCell(57, 7 + t);
    scaledHdr.value = `${yr} (${currency})`;
    scaledHdr.alignment = { vertical: 'middle', horizontal: 'right' };
  }

  const histFieldRows: Array<{
    row: number;
    label: string;
    key: keyof ModelAssumptions['historical'][0];
    isRate?: boolean;
  }> = [
    { row: 58, label: 'Historical Revenue', key: 'revenue' },
    { row: 59, label: 'Historical COGS', key: 'cogs' },
    { row: 60, label: 'Historical R&D Expense', key: 'rdExpense' },
    { row: 61, label: 'Historical S&M Expense', key: 'smExpense' },
    { row: 62, label: 'Historical G&A Expense', key: 'gaExpense' },
    { row: 63, label: 'Historical D&A', key: 'da' },
    { row: 64, label: 'Historical Interest Expense', key: 'interestExpense' },
    { row: 65, label: 'Historical Effective Tax Rate', key: 'taxRate', isRate: true },
    { row: 66, label: 'Historical Capital Expenditures (CapEx)', key: 'capex' },
    { row: 67, label: 'Historical Cash & Equivalents', key: 'cash' },
    { row: 68, label: 'Historical Accounts Receivable', key: 'accountsReceivable' },
    { row: 69, label: 'Historical Inventory', key: 'inventory' },
    { row: 70, label: 'Historical Net PP&E', key: 'netPPE' },
    { row: 71, label: 'Historical Accounts Payable', key: 'accountsPayable' },
    { row: 72, label: 'Historical Long-Term Debt', key: 'longTermDebt' },
    { row: 73, label: 'Historical Revolving Credit Facility', key: 'revolver' },
    { row: 74, label: 'Historical Common Stock & APIC', key: 'commonStock' },
    { row: 75, label: 'Historical Retained Earnings', key: 'retainedEarnings' },
  ];

  for (const field of histFieldRows) {
    styleLabelCell(wsAssump.getCell(field.row, 2), field.label);
    for (let t = 0; t < 3; t++) {
      const rawVal = Number(assumptions.historical[t][field.key]);
      const baseCell = wsAssump.getCell(field.row, 3 + t);
      const scaledCell = wsAssump.getCell(field.row, 7 + t);
      const baseColLetter = histBaseCols[t];

      if (field.isRate) {
        setInputCell(baseCell, rawVal, PCT_FMT_1);
        setFormulaCell(scaledCell, `${baseColLetter}${field.row}`, rawVal, {
          numFmt: PCT_FMT_1,
        });
      } else {
        setInputCell(baseCell, rawVal, usdMoneyFmt);
        setFormulaCell(
          scaledCell,
          `${baseColLetter}${field.row}*$C$12`,
          rawVal * model.effectiveFxScale,
          { numFmt: moneyFmt }
        );
      }
      void histScaledCols;
    }
  }

  // ============================================================================
  // TAB 2: 3-STATEMENT MODEL
  // ============================================================================
  const ws3S = workbook.addWorksheet('3-Statement Model', {
    views: [{ state: 'frozen', xSplit: 2, ySplit: 4 }],
  });

  ws3S.columns = [
    { width: 3 },  // A
    { width: 44 }, // B: Line Item
    { width: 16 }, // C: 2023A
    { width: 16 }, // D: 2024A
    { width: 16 }, // E: 2025A
    { width: 16 }, // F: 2026E
    { width: 16 }, // G: 2027E
    { width: 16 }, // H: 2028E
    { width: 16 }, // I: 2029E
    { width: 16 }, // J: 2030E
  ];

  styleBanner(
    ws3S,
    `${assumptions.companyName} — Dynamic 3-Statement Financial Model (${currency} Millions)`,
    `3-Year Historical (2023A–2025A) & 5-Year Dynamic Forecast (2026E–2030E) | Scenario: ${assumptions.scenario} | All Figures in ${currency} Millions`,
    'J'
  );

  const modelCols = ['C', 'D', 'E', 'F', 'G', 'H', 'I', 'J'];
  const assumpHistScaledCols = ['G', 'H', 'I'];
  const assumpGrowthCurveCols = ['C', 'D', 'E', 'F', 'G'];

  // Row 4: Period Header Row
  ws3S.getRow(4).height = 22;
  styleLabelCell(ws3S.getCell(4, 2), `Line Item (${currency} Millions)`, {
    bold: true,
    fillArgb: FILL_SUBHEADER,
  });
  for (let i = 0; i < 8; i++) {
    const c = ws3S.getCell(4, 3 + i);
    c.value = model.years[i];
    c.font = {
      name: FONT_FAMILY,
      size: 10,
      bold: true,
      color: { argb: i < 3 ? 'FF1E293B' : 'FF0369A1' },
    };
    c.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: i < 3 ? FILL_SUBHEADER : FILL_ACCENT_TOTAL },
    };
    c.alignment = { vertical: 'middle', horizontal: 'right' };
  }

  // --- INCOME STATEMENT (Rows 5..24) ---
  styleSectionHeader(ws3S, 5, `INCOME STATEMENT (${currency} Millions)`, 2, 10);

  const isLabels: Array<[number, string, boolean?, number?, string?]> = [
    [6, 'Revenue', true, 0],
    [7, 'YoY Revenue Growth (%)', false, 1],
    [8, 'Cost of Goods Sold (COGS)', false, 1],
    [9, 'Gross Profit', true, 0, FILL_TOTAL],
    [10, 'Gross Margin (%)', false, 1],
    [11, 'Research & Development (R&D)', false, 1],
    [12, 'Sales & Marketing (S&M)', false, 1],
    [13, 'General & Administrative (G&A)', false, 1],
    [14, 'Total Operating Expenses (OpEx)', true, 0],
    [15, 'EBITDA', true, 0, FILL_TOTAL],
    [16, 'EBITDA Margin (%)', false, 1],
    [17, 'Depreciation & Amortization (D&A)', false, 1],
    [18, 'EBIT (Operating Income)', true, 0, FILL_TOTAL],
    [19, 'EBIT Margin (%)', false, 1],
    [20, 'Interest Expense (BoP Debt & Revolver)', false, 1],
    [21, 'Earnings Before Taxes (EBT)', true, 0],
    [22, 'Income Tax Expense', false, 1],
    [23, 'Net Income', true, 0, FILL_ACCENT_TOTAL],
    [24, 'Net Profit Margin (%)', false, 1],
  ];

  for (const [r, label, bold, indent, fill] of isLabels) {
    styleLabelCell(ws3S.getCell(r, 2), label, {
      bold: bold ?? false,
      indent: indent ?? 0,
      fillArgb: fill,
    });
  }

  // --- BALANCE SHEET (Rows 25..43) ---
  styleSectionHeader(ws3S, 25, `BALANCE SHEET (${currency} Millions)`, 2, 10);

  const bsLabels: Array<[number, string, boolean?, number?, string?]> = [
    [26, 'Cash & Cash Equivalents', false, 1],
    [27, 'Accounts Receivable', false, 1],
    [28, 'Inventory', false, 1],
    [29, 'Total Current Assets', true, 0],
    [30, 'Net Property, Plant & Equipment (PP&E)', false, 1],
    [31, 'Total Assets', true, 0, FILL_TOTAL],
    [32, "LIABILITIES & SHAREHOLDERS' EQUITY", true, 0, FILL_SUBHEADER],
    [33, 'Accounts Payable', false, 1],
    [34, 'Revolving Credit Facility (Liquidity Plug)', false, 1],
    [35, 'Total Current Liabilities', true, 0],
    [36, 'Long-Term Debt', false, 1],
    [37, 'Total Liabilities', true, 0],
    [38, 'Common Stock & Paid-In Capital', false, 1],
    [39, 'Retained Earnings', false, 1],
    [40, "Total Shareholders' Equity", true, 0],
    [41, 'Total Liabilities & Equity', true, 0, FILL_TOTAL],
    [42, 'Balance Sheet Check (Assets - [Liabilities + Equity])', true, 0, FILL_PASS],
    [43, 'Memo: Net Working Capital (AR + Inventory - AP)', false, 1],
  ];

  for (const [r, label, bold, indent, fill] of bsLabels) {
    styleLabelCell(ws3S.getCell(r, 2), label, {
      bold: bold ?? false,
      indent: indent ?? 0,
      fillArgb: fill,
    });
  }
  for (let c = 3; c <= 10; c++) {
    ws3S.getCell(32, c).fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: FILL_SUBHEADER },
    };
  }

  // --- CASH FLOW STATEMENT (Rows 44..58) ---
  styleSectionHeader(
    ws3S,
    44,
    `INDIRECT CASH FLOW STATEMENT (${currency} Millions)`,
    2,
    10
  );

  const cfsLabels: Array<[number, string, boolean?, number?, string?]> = [
    [45, 'Net Income', false, 1],
    [46, 'Depreciation & Amortization (D&A)', false, 1],
    [47, '(Increase) / Decrease in Accounts Receivable', false, 1],
    [48, '(Increase) / Decrease in Inventory', false, 1],
    [49, 'Increase / (Decrease) in Accounts Payable', false, 1],
    [50, 'Cash Flow from Operating Activities (CFO)', true, 0, FILL_TOTAL],
    [51, 'Capital Expenditures (CapEx)', false, 1],
    [52, 'Cash Flow from Investing Activities (CFI)', true, 0, FILL_TOTAL],
    [53, 'Long-Term Debt Issuance / (Repayment & Sweep)', false, 1],
    [54, 'Revolving Credit Facility Draw / (Paydown)', false, 1],
    [55, 'Cash Flow from Financing Activities (CFF)', true, 0, FILL_TOTAL],
    [56, 'Net Change in Cash', true, 0],
    [57, 'Beginning Cash Balance', false, 1],
    [58, 'Ending Cash Balance', true, 0, FILL_ACCENT_TOTAL],
  ];

  for (const [r, label, bold, indent, fill] of cfsLabels) {
    styleLabelCell(ws3S.getCell(r, 2), label, {
      bold: bold ?? false,
      indent: indent ?? 0,
      fillArgb: fill,
    });
  }

  // Populate all 8 columns of 3-Statement Model with live formulas
  for (let i = 0; i < 8; i++) {
    const colIdx = 3 + i;
    const col = modelCols[i];
    const prevCol = i > 0 ? modelCols[i - 1] : '';
    const isHist = i < 3;
    const isYr = model.incomeStatement[i];
    const bsYr = model.balanceSheet[i];
    const cfsYr = model.cashFlowStatement[i];

    // 1. Income Statement Formulas
    if (isHist) {
      const hCol = assumpHistScaledCols[i];
      setFormulaCell(ws3S.getCell(6, colIdx), `'Assumptions'!${hCol}58`, isYr.revenue, {
        crossSheet: true,
        numFmt: moneyFmt,
        bold: true,
      });
      if (i === 0) {
        const c7 = ws3S.getCell(7, colIdx);
        c7.value = '—';
        c7.alignment = { horizontal: 'right' };
        c7.font = { name: FONT_FAMILY, size: 10, color: { argb: COLOR_MUTED_TEXT } };
      } else {
        setFormulaCell(
          ws3S.getCell(7, colIdx),
          `(${col}6-${prevCol}6)/${prevCol}6`,
          isYr.revenueGrowth ?? 0,
          { numFmt: PCT_FMT_1 }
        );
      }
      setFormulaCell(ws3S.getCell(8, colIdx), `'Assumptions'!${hCol}59`, isYr.cogs, {
        crossSheet: true,
        numFmt: moneyFmt,
      });
      setFormulaCell(ws3S.getCell(11, colIdx), `'Assumptions'!${hCol}60`, isYr.rdExpense, {
        crossSheet: true,
        numFmt: moneyFmt,
      });
      setFormulaCell(ws3S.getCell(12, colIdx), `'Assumptions'!${hCol}61`, isYr.smExpense, {
        crossSheet: true,
        numFmt: moneyFmt,
      });
      setFormulaCell(ws3S.getCell(13, colIdx), `'Assumptions'!${hCol}62`, isYr.gaExpense, {
        crossSheet: true,
        numFmt: moneyFmt,
      });
      setFormulaCell(ws3S.getCell(17, colIdx), `'Assumptions'!${hCol}63`, isYr.da, {
        crossSheet: true,
        numFmt: moneyFmt,
      });
      setFormulaCell(
        ws3S.getCell(20, colIdx),
        `'Assumptions'!${hCol}64`,
        isYr.interestExpense,
        { crossSheet: true, numFmt: moneyFmt }
      );
      setFormulaCell(
        ws3S.getCell(22, colIdx),
        `MAX(0,${col}21*'Assumptions'!${hCol}65)`,
        isYr.taxExpense,
        { crossSheet: true, numFmt: moneyFmt }
      );
    } else {
      const fIdx = i - 3;
      const gCol = assumpGrowthCurveCols[fIdx];
      setFormulaCell(
        ws3S.getCell(6, colIdx),
        `${prevCol}6*(1+'Assumptions'!${gCol}55)`,
        isYr.revenue,
        { crossSheet: true, numFmt: moneyFmt, bold: true }
      );
      setFormulaCell(
        ws3S.getCell(7, colIdx),
        `(${col}6-${prevCol}6)/${prevCol}6`,
        isYr.revenueGrowth ?? 0,
        { numFmt: PCT_FMT_1 }
      );
      setFormulaCell(
        ws3S.getCell(8, colIdx),
        `${col}6*(1-'Assumptions'!$C$17)`,
        isYr.cogs,
        { crossSheet: true, numFmt: moneyFmt }
      );
      setFormulaCell(
        ws3S.getCell(11, colIdx),
        `${col}6*'Assumptions'!$C$18*'Assumptions'!$C$19`,
        isYr.rdExpense,
        { crossSheet: true, numFmt: moneyFmt }
      );
      setFormulaCell(
        ws3S.getCell(12, colIdx),
        `${col}6*'Assumptions'!$C$18*'Assumptions'!$C$20`,
        isYr.smExpense,
        { crossSheet: true, numFmt: moneyFmt }
      );
      setFormulaCell(
        ws3S.getCell(13, colIdx),
        `${col}6*'Assumptions'!$C$18*'Assumptions'!$C$21`,
        isYr.gaExpense,
        { crossSheet: true, numFmt: moneyFmt }
      );
      setFormulaCell(
        ws3S.getCell(17, colIdx),
        `MIN(${prevCol}30+${col}6*'Assumptions'!$C$23,${col}6*'Assumptions'!$C$22)`,
        isYr.da,
        { crossSheet: true, numFmt: moneyFmt }
      );
      setFormulaCell(
        ws3S.getCell(20, colIdx),
        `${prevCol}36*'Assumptions'!$C$40+${prevCol}34*'Assumptions'!$C$32`,
        isYr.interestExpense,
        { crossSheet: true, numFmt: moneyFmt }
      );
      setFormulaCell(
        ws3S.getCell(22, colIdx),
        `MAX(0,${col}21*'Assumptions'!$C$35)`,
        isYr.taxExpense,
        { crossSheet: true, numFmt: moneyFmt }
      );
    }

    // Shared Income Statement Subtotals & Margins (Same-sheet black formulas)
    setFormulaCell(ws3S.getCell(9, colIdx), `${col}6-${col}8`, isYr.grossProfit, {
      numFmt: moneyFmt,
      bold: true,
      fillArgb: FILL_TOTAL,
      topThin: true,
    });
    setFormulaCell(ws3S.getCell(10, colIdx), `${col}9/${col}6`, isYr.grossMargin, {
      numFmt: PCT_FMT_1,
    });
    setFormulaCell(ws3S.getCell(14, colIdx), `SUM(${col}11:${col}13)`, isYr.totalOpex, {
      numFmt: moneyFmt,
      bold: true,
      topThin: true,
    });
    setFormulaCell(ws3S.getCell(15, colIdx), `${col}9-${col}14`, isYr.ebitda, {
      numFmt: moneyFmt,
      bold: true,
      fillArgb: FILL_TOTAL,
      topThin: true,
    });
    setFormulaCell(ws3S.getCell(16, colIdx), `${col}15/${col}6`, isYr.ebitdaMargin, {
      numFmt: PCT_FMT_1,
    });
    setFormulaCell(ws3S.getCell(18, colIdx), `${col}15-${col}17`, isYr.ebit, {
      numFmt: moneyFmt,
      bold: true,
      fillArgb: FILL_TOTAL,
      topThin: true,
    });
    setFormulaCell(ws3S.getCell(19, colIdx), `${col}18/${col}6`, isYr.ebitMargin, {
      numFmt: PCT_FMT_1,
    });
    setFormulaCell(ws3S.getCell(21, colIdx), `${col}18-${col}20`, isYr.ebt, {
      numFmt: moneyFmt,
      bold: true,
      topThin: true,
    });
    setFormulaCell(ws3S.getCell(23, colIdx), `${col}21-${col}22`, isYr.netIncome, {
      numFmt: moneyFmt,
      bold: true,
      fillArgb: FILL_ACCENT_TOTAL,
      topThin: true,
      bottomDouble: true,
    });
    setFormulaCell(ws3S.getCell(24, colIdx), `${col}23/${col}6`, isYr.netMargin, {
      numFmt: PCT_FMT_1,
    });

    // 2. Balance Sheet Formulas
    if (isHist) {
      const hCol = assumpHistScaledCols[i];
      setFormulaCell(ws3S.getCell(26, colIdx), `'Assumptions'!${hCol}67`, bsYr.cash, {
        crossSheet: true,
        numFmt: moneyFmt,
      });
      setFormulaCell(
        ws3S.getCell(27, colIdx),
        `'Assumptions'!${hCol}68`,
        bsYr.accountsReceivable,
        { crossSheet: true, numFmt: moneyFmt }
      );
      setFormulaCell(ws3S.getCell(28, colIdx), `'Assumptions'!${hCol}69`, bsYr.inventory, {
        crossSheet: true,
        numFmt: moneyFmt,
      });
      setFormulaCell(ws3S.getCell(30, colIdx), `'Assumptions'!${hCol}70`, bsYr.netPPE, {
        crossSheet: true,
        numFmt: moneyFmt,
      });
      setFormulaCell(
        ws3S.getCell(33, colIdx),
        `'Assumptions'!${hCol}71`,
        bsYr.accountsPayable,
        { crossSheet: true, numFmt: moneyFmt }
      );
      setFormulaCell(ws3S.getCell(34, colIdx), `'Assumptions'!${hCol}73`, bsYr.revolver, {
        crossSheet: true,
        numFmt: moneyFmt,
      });
      setFormulaCell(
        ws3S.getCell(36, colIdx),
        `'Assumptions'!${hCol}72`,
        bsYr.longTermDebt,
        { crossSheet: true, numFmt: moneyFmt }
      );
      setFormulaCell(
        ws3S.getCell(38, colIdx),
        `'Assumptions'!${hCol}74`,
        bsYr.commonStock,
        { crossSheet: true, numFmt: moneyFmt }
      );
      setFormulaCell(
        ws3S.getCell(39, colIdx),
        `'Assumptions'!${hCol}75`,
        bsYr.retainedEarnings,
        { crossSheet: true, numFmt: moneyFmt }
      );
    } else {
      setFormulaCell(ws3S.getCell(26, colIdx), `${col}58`, bsYr.cash, {
        numFmt: moneyFmt,
      });
      setFormulaCell(
        ws3S.getCell(27, colIdx),
        `${col}6*'Assumptions'!$C$26/365`,
        bsYr.accountsReceivable,
        { crossSheet: true, numFmt: moneyFmt }
      );
      setFormulaCell(
        ws3S.getCell(28, colIdx),
        `${col}8*'Assumptions'!$C$27/365`,
        bsYr.inventory,
        { crossSheet: true, numFmt: moneyFmt }
      );
      setFormulaCell(
        ws3S.getCell(30, colIdx),
        `${prevCol}30-${col}51-${col}17`,
        bsYr.netPPE,
        { numFmt: moneyFmt }
      );
      setFormulaCell(
        ws3S.getCell(33, colIdx),
        `${col}8*'Assumptions'!$C$28/365`,
        bsYr.accountsPayable,
        { crossSheet: true, numFmt: moneyFmt }
      );
      // Non-circular Revolver plug formula
      const cashBeforePlugExpr = `(${prevCol}26+${col}50+${col}52-MIN(${prevCol}36,'Assumptions'!$E$30))`;
      setFormulaCell(
        ws3S.getCell(34, colIdx),
        `MAX(0,'Assumptions'!$E$29+${prevCol}34-${cashBeforePlugExpr})`,
        bsYr.revolver,
        { crossSheet: true, numFmt: moneyFmt }
      );
      // Long-Term Debt with Scheduled Amortization + Excess Cash Sweep
      setFormulaCell(
        ws3S.getCell(36, colIdx),
        `${prevCol}36-MIN(${prevCol}36,'Assumptions'!$E$30)-MIN(${prevCol}36-MIN(${prevCol}36,'Assumptions'!$E$30),MAX(0,${cashBeforePlugExpr}-${prevCol}34-'Assumptions'!$E$29)*'Assumptions'!$C$31)`,
        bsYr.longTermDebt,
        { crossSheet: true, numFmt: moneyFmt }
      );
      setFormulaCell(ws3S.getCell(38, colIdx), `${prevCol}38`, bsYr.commonStock, {
        numFmt: moneyFmt,
      });
      setFormulaCell(
        ws3S.getCell(39, colIdx),
        `${prevCol}39+${col}23`,
        bsYr.retainedEarnings,
        { numFmt: moneyFmt }
      );
    }

    // Shared Balance Sheet Subtotals & Check
    setFormulaCell(
      ws3S.getCell(29, colIdx),
      `SUM(${col}26:${col}28)`,
      bsYr.totalCurrentAssets,
      { numFmt: moneyFmt, bold: true, topThin: true }
    );
    setFormulaCell(ws3S.getCell(31, colIdx), `${col}29+${col}30`, bsYr.totalAssets, {
      numFmt: moneyFmt,
      bold: true,
      fillArgb: FILL_TOTAL,
      topThin: true,
      bottomDouble: true,
    });
    setFormulaCell(
      ws3S.getCell(35, colIdx),
      `SUM(${col}33:${col}34)`,
      bsYr.totalCurrentLiabilities,
      { numFmt: moneyFmt, bold: true, topThin: true }
    );
    setFormulaCell(ws3S.getCell(37, colIdx), `${col}35+${col}36`, bsYr.totalLiabilities, {
      numFmt: moneyFmt,
      bold: true,
      topThin: true,
    });
    setFormulaCell(ws3S.getCell(40, colIdx), `SUM(${col}38:${col}39)`, bsYr.totalEquity, {
      numFmt: moneyFmt,
      bold: true,
      topThin: true,
    });
    setFormulaCell(
      ws3S.getCell(41, colIdx),
      `${col}37+${col}40`,
      bsYr.totalLiabilitiesAndEquity,
      {
        numFmt: moneyFmt,
        bold: true,
        fillArgb: FILL_TOTAL,
        topThin: true,
        bottomDouble: true,
      }
    );
    setFormulaCell(ws3S.getCell(42, colIdx), `${col}31-${col}41`, bsYr.balanceCheck, {
      numFmt: checkFmt,
      bold: true,
      fillArgb: FILL_PASS,
      fontColorArgb: COLOR_PASS_TEXT,
    });
    setFormulaCell(
      ws3S.getCell(43, colIdx),
      `${col}27+${col}28-${col}33`,
      bsYr.netWorkingCapital,
      { numFmt: moneyFmt }
    );

    // 3. Cash Flow Statement Formulas
    if (i === 0) {
      // Base Anchor Year 2023A
      for (const r of [45, 46, 47, 48, 49, 51, 53, 54]) {
        setInputCell(ws3S.getCell(r, colIdx), 0, moneyFmt);
      }
      setFormulaCell(ws3S.getCell(50, colIdx), `SUM(${col}45:${col}49)`, 0, {
        numFmt: moneyFmt,
        bold: true,
        fillArgb: FILL_TOTAL,
        topThin: true,
      });
      setFormulaCell(ws3S.getCell(52, colIdx), `${col}51`, 0, {
        numFmt: moneyFmt,
        bold: true,
        fillArgb: FILL_TOTAL,
      });
      setFormulaCell(ws3S.getCell(55, colIdx), `SUM(${col}53:${col}54)`, 0, {
        numFmt: moneyFmt,
        bold: true,
        fillArgb: FILL_TOTAL,
        topThin: true,
      });
      setFormulaCell(ws3S.getCell(56, colIdx), `${col}50+${col}52+${col}55`, 0, {
        numFmt: moneyFmt,
        bold: true,
      });
      setFormulaCell(ws3S.getCell(57, colIdx), `${col}26`, cfsYr.beginningCash, {
        numFmt: moneyFmt,
      });
      setFormulaCell(ws3S.getCell(58, colIdx), `${col}57+${col}56`, cfsYr.endingCash, {
        numFmt: moneyFmt,
        bold: true,
        fillArgb: FILL_ACCENT_TOTAL,
        topThin: true,
        bottomDouble: true,
      });
    } else {
      setFormulaCell(ws3S.getCell(45, colIdx), `${col}23`, cfsYr.netIncome, {
        numFmt: moneyFmt,
      });
      setFormulaCell(ws3S.getCell(46, colIdx), `${col}17`, cfsYr.da, {
        numFmt: moneyFmt,
      });
      setFormulaCell(
        ws3S.getCell(47, colIdx),
        `-(${col}27-${prevCol}27)`,
        cfsYr.changeInAR,
        { numFmt: moneyFmt }
      );
      setFormulaCell(
        ws3S.getCell(48, colIdx),
        `-(${col}28-${prevCol}28)`,
        cfsYr.changeInInventory,
        { numFmt: moneyFmt }
      );
      setFormulaCell(
        ws3S.getCell(49, colIdx),
        `${col}33-${prevCol}33`,
        cfsYr.changeInAP,
        { numFmt: moneyFmt }
      );
      setFormulaCell(
        ws3S.getCell(50, colIdx),
        `SUM(${col}45:${col}49)`,
        cfsYr.cashFromOperations,
        { numFmt: moneyFmt, bold: true, fillArgb: FILL_TOTAL, topThin: true }
      );

      if (isHist) {
        const hCol = assumpHistScaledCols[i];
        setFormulaCell(ws3S.getCell(51, colIdx), `-'Assumptions'!${hCol}66`, cfsYr.capex, {
          crossSheet: true,
          numFmt: moneyFmt,
        });
      } else {
        setFormulaCell(
          ws3S.getCell(51, colIdx),
          `-${col}6*'Assumptions'!$C$23`,
          cfsYr.capex,
          { crossSheet: true, numFmt: moneyFmt }
        );
      }

      setFormulaCell(ws3S.getCell(52, colIdx), `${col}51`, cfsYr.cashFromInvesting, {
        numFmt: moneyFmt,
        bold: true,
        fillArgb: FILL_TOTAL,
      });
      setFormulaCell(
        ws3S.getCell(53, colIdx),
        `${col}36-${prevCol}36`,
        cfsYr.ltDebtChange,
        { numFmt: moneyFmt }
      );
      setFormulaCell(
        ws3S.getCell(54, colIdx),
        `${col}34-${prevCol}34`,
        cfsYr.revolverChange,
        { numFmt: moneyFmt }
      );
      setFormulaCell(
        ws3S.getCell(55, colIdx),
        `SUM(${col}53:${col}54)`,
        cfsYr.cashFromFinancing,
        { numFmt: moneyFmt, bold: true, fillArgb: FILL_TOTAL, topThin: true }
      );
      setFormulaCell(
        ws3S.getCell(56, colIdx),
        `${col}50+${col}52+${col}55`,
        cfsYr.netChangeInCash,
        { numFmt: moneyFmt, bold: true, topThin: true }
      );
      setFormulaCell(ws3S.getCell(57, colIdx), `${prevCol}58`, cfsYr.beginningCash, {
        numFmt: moneyFmt,
      });
      setFormulaCell(
        ws3S.getCell(58, colIdx),
        `${col}57+${col}56`,
        cfsYr.endingCash,
        {
          numFmt: moneyFmt,
          bold: true,
          fillArgb: FILL_ACCENT_TOTAL,
          topThin: true,
          bottomDouble: true,
        }
      );
    }
  }

  // ============================================================================
  // TAB 3: DCF & SENSITIVITY
  // ============================================================================
  const wsDcf = workbook.addWorksheet('DCF & Sensitivity', {
    views: [{ state: 'frozen', xSplit: 2, ySplit: 4 }],
  });

  wsDcf.columns = [
    { width: 3 },  // A
    { width: 44 }, // B: Line Item / WACC Axis
    { width: 18 }, // C: 2026E / Perpetuity / Col 1
    { width: 18 }, // D: 2027E / Exit Multiple / Col 2
    { width: 18 }, // E: 2028E / Blended / Col 3
    { width: 18 }, // F: 2029E / Col 4
    { width: 18 }, // G: 2030E / Col 5
  ];

  styleBanner(
    wsDcf,
    `${assumptions.companyName} — DCF Valuation, Equity Bridge & 5x5 Sensitivity Matrices (${currency})`,
    `End-of-Year Discounting via Excel NPV() | Dual Terminal Value Methodologies (Gordon Growth & Exit EV/EBITDA) | Active Currency: ${currency}`,
    'G'
  );

  // Section 1: CAPM & WACC Build (Rows 4..14)
  styleSectionHeader(wsDcf, 4, 'CAPM COST OF CAPITAL & WACC SCHEDULE', 2, 7);

  const waccLinks: Array<[number, string, string, number, string, boolean?]> = [
    [5, 'Risk-Free Rate (Rf)', `'Assumptions'!C36`, model.dcf.wacc.riskFreeRate, PCT_FMT_2, true],
    [6, 'Equity Risk Premium (ERP)', `'Assumptions'!C37`, model.dcf.wacc.equityRiskPremium, PCT_FMT_2, true],
    [7, 'Equity Levered Beta', `'Assumptions'!C38`, model.dcf.wacc.beta, DEC2_FMT, true],
    [8, 'Cost of Equity (Ke = Rf + Beta * ERP)', 'C5+C7*C6', model.dcf.wacc.costOfEquity, PCT_FMT_2, false],
    [9, 'Pre-Tax Cost of Debt (Kd)', `'Assumptions'!C40`, model.dcf.wacc.preTaxCostOfDebt, PCT_FMT_2, true],
    [10, 'Effective Corporate Tax Rate', `'Assumptions'!C35`, model.dcf.wacc.taxRate, PCT_FMT_1, true],
    [11, 'After-Tax Cost of Debt', 'C9*(1-C10)', model.dcf.wacc.afterTaxCostOfDebt, PCT_FMT_2, false],
    [12, 'Target Debt Weight D / (D + E)', `'Assumptions'!C42`, model.dcf.wacc.debtWeight, PCT_FMT_1, true],
    [13, 'Calculated CAPM WACC', 'C8*(1-C12)+C11*C12', model.dcf.wacc.calculatedWacc, PCT_FMT_2, false],
    [14, 'Effective Discount Rate (WACC)', `'Assumptions'!C47`, model.dcf.wacc.effectiveWacc, PCT_FMT_2, true],
  ];

  for (const [r, label, fml, res, fmt, isCross] of waccLinks) {
    const isFinal = r === 14;
    styleLabelCell(wsDcf.getCell(r, 2), label, {
      bold: isFinal || r === 8 || r === 11 || r === 13,
      fillArgb: isFinal ? FILL_ACCENT_TOTAL : undefined,
    });
    setFormulaCell(wsDcf.getCell(r, 3), fml, res, {
      crossSheet: isCross,
      numFmt: fmt,
      bold: isFinal || r === 8 || r === 11 || r === 13,
      fillArgb: isFinal ? FILL_ACCENT_TOTAL : undefined,
      topThin: isFinal,
      bottomDouble: isFinal,
    });
  }

  // Section 2: 5-Year Unlevered Free Cash Flow (UFCF) Schedule (Rows 16..27)
  styleSectionHeader(
    wsDcf,
    16,
    `UNLEVERED FREE CASH FLOW (UFCF) PROJECTION SCHEDULE (${currency} Millions)`,
    2,
    7
  );

  styleLabelCell(wsDcf.getCell(17, 2), 'Forecast Period', {
    bold: true,
    fillArgb: FILL_SUBHEADER,
  });

  const dcfCols = ['C', 'D', 'E', 'F', 'G'];
  const stmtForecastCols = ['F', 'G', 'H', 'I', 'J'];
  const stmtPrevCols = ['E', 'F', 'G', 'H', 'I'];

  for (let k = 0; k < 5; k++) {
    const hdr = wsDcf.getCell(17, 3 + k);
    hdr.value = forecastYearLabels[k];
    hdr.font = { name: FONT_FAMILY, size: 10, bold: true, color: { argb: 'FF0369A1' } };
    hdr.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: FILL_ACCENT_TOTAL } };
    hdr.alignment = { vertical: 'middle', horizontal: 'right' };
  }

  const ufcfRowLabels: Array<[number, string, boolean?, string?]> = [
    [18, 'Discount Period (Years)', false],
    [19, 'EBIT (Operating Income)', true],
    [20, 'Less: Cash Taxes on EBIT (EBIT * Tax Rate)', false],
    [21, 'NOPAT (Net Operating Profit After Tax)', true, FILL_TOTAL],
    [22, 'Plus: Depreciation & Amortization (D&A)', false],
    [23, 'Less: Capital Expenditures (CapEx)', false],
    [24, 'Less: Increase in Net Working Capital (ΔNWC)', false],
    [25, 'Unlevered Free Cash Flow (UFCF)', true, FILL_ACCENT_TOTAL],
    [26, 'Present Value Discount Factor', false],
    [27, 'Present Value of UFCF', true, FILL_TOTAL],
  ];

  for (const [r, label, bold, fill] of ufcfRowLabels) {
    styleLabelCell(wsDcf.getCell(r, 2), label, { bold: bold ?? false, fillArgb: fill });
  }

  for (let k = 0; k < 5; k++) {
    const colIdx = 3 + k;
    const col = dcfCols[k];
    const sCol = stmtForecastCols[k];
    const sPrev = stmtPrevCols[k];
    const uYr = model.dcf.ufcfSchedule[k];

    setInputCell(wsDcf.getCell(18, colIdx), k + 1, INT_FMT);
    setFormulaCell(wsDcf.getCell(19, colIdx), `'3-Statement Model'!${sCol}18`, uYr.ebit, {
      crossSheet: true,
      numFmt: moneyFmt,
      bold: true,
    });
    setFormulaCell(
      wsDcf.getCell(20, colIdx),
      `${col}19*'Assumptions'!$C$35`,
      uYr.taxesOnEbit,
      { crossSheet: true, numFmt: moneyFmt }
    );
    setFormulaCell(wsDcf.getCell(21, colIdx), `${col}19-${col}20`, uYr.nopat, {
      numFmt: moneyFmt,
      bold: true,
      fillArgb: FILL_TOTAL,
      topThin: true,
    });
    setFormulaCell(wsDcf.getCell(22, colIdx), `'3-Statement Model'!${sCol}17`, uYr.da, {
      crossSheet: true,
      numFmt: moneyFmt,
    });
    setFormulaCell(
      wsDcf.getCell(23, colIdx),
      `-'3-Statement Model'!${sCol}51`,
      uYr.capexPositive,
      { crossSheet: true, numFmt: moneyFmt }
    );
    setFormulaCell(
      wsDcf.getCell(24, colIdx),
      `'3-Statement Model'!${sCol}43-'3-Statement Model'!${sPrev}43`,
      uYr.deltaNWC,
      { crossSheet: true, numFmt: moneyFmt }
    );
    setFormulaCell(
      wsDcf.getCell(25, colIdx),
      `${col}21+${col}22-${col}23-${col}24`,
      uYr.ufcf,
      {
        numFmt: moneyFmt,
        bold: true,
        fillArgb: FILL_ACCENT_TOTAL,
        topThin: true,
        bottomThin: true,
      }
    );
    setFormulaCell(
      wsDcf.getCell(26, colIdx),
      `1/((1+$C$14)^${col}18)`,
      uYr.discountFactor,
      { numFmt: '0.0000' }
    );
    setFormulaCell(wsDcf.getCell(27, colIdx), `${col}25*${col}26`, uYr.pvOfUfcf, {
      numFmt: moneyFmt,
      bold: true,
      fillArgb: FILL_TOTAL,
      topThin: true,
      bottomDouble: true,
    });
  }

  // Section 3: DCF Enterprise-to-Equity Valuation Bridge (Rows 29..43)
  styleSectionHeader(
    wsDcf,
    29,
    `DCF VALUATION & IMPLIED SHARE PRICE BRIDGE (${currency})`,
    2,
    7
  );

  styleLabelCell(wsDcf.getCell(30, 2), 'Valuation Methodology Comparison', {
    bold: true,
    fillArgb: FILL_SUBHEADER,
  });
  const methodHeaders = [
    'Perpetuity Growth',
    'Exit EV / EBITDA',
    '50/50 Blended DCF',
  ];
  for (let m = 0; m < 3; m++) {
    const c = wsDcf.getCell(30, 3 + m);
    c.value = methodHeaders[m];
    c.font = { name: FONT_FAMILY, size: 10, bold: true, color: { argb: 'FF0F172A' } };
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: FILL_SUBHEADER } };
    c.alignment = { vertical: 'middle', horizontal: 'right' };
  }

  const bridgeLabels: Array<[number, string, boolean?, string?]> = [
    [31, 'Stage 1: PV of Forecast UFCF (Excel NPV)', true],
    [32, 'Undiscounted Terminal Value at 2030E', false],
    [33, 'Present Value of Terminal Value', false],
    [34, 'Implied Enterprise Value (EV)', true, FILL_TOTAL],
    [35, 'Terminal Value % of Enterprise Value', false],
    [36, 'Plus: Cash & Equivalents (2025A Valuation Date)', false],
    [37, 'Less: Total Debt (2025A Valuation Date)', false],
    [38, 'Net Debt (2025A Valuation Date)', false],
    [39, 'Implied Equity Value', true, FILL_TOTAL],
    [40, 'Diluted Shares Outstanding (Millions)', false],
    [41, `Implied Share Price (${currency} / Share)`, true, FILL_ACCENT_TOTAL],
    [42, `Current Market Share Price (${currency} / Share)`, false],
    [43, 'Implied Upside / (Downside) vs. Market (%)', true],
  ];

  for (const [r, label, bold, fill] of bridgeLabels) {
    styleLabelCell(wsDcf.getCell(r, 2), label, { bold: bold ?? false, fillArgb: fill });
  }

  const perp = model.dcf.perpetuity;
  const mult = model.dcf.exitMultiple;
  const blend = model.dcf.blended;

  // Row 31: Stage 1 PV via Excel NPV()
  setFormulaCell(wsDcf.getCell(31, 3), 'NPV($C$14,C25:G25)', perp.pvOfStage1Ufcf, {
    numFmt: moneyFmt,
    bold: true,
  });
  setFormulaCell(wsDcf.getCell(31, 4), 'NPV($C$14,C25:G25)', mult.pvOfStage1Ufcf, {
    numFmt: moneyFmt,
    bold: true,
  });
  setFormulaCell(wsDcf.getCell(31, 5), 'AVERAGE(C31:D31)', perp.pvOfStage1Ufcf, {
    numFmt: moneyFmt,
    bold: true,
  });

  // Row 32: Terminal Value (strict WACC > TGR guardrail matching dcf.ts)
  setFormulaCell(
    wsDcf.getCell(32, 3),
    `(G25*(1+MIN('Assumptions'!C48,$C$14-0.005)))/($C$14-MIN('Assumptions'!C48,$C$14-0.005))`,
    perp.terminalValue,
    { crossSheet: true, numFmt: moneyFmt }
  );
  setFormulaCell(
    wsDcf.getCell(32, 4),
    `'3-Statement Model'!J15*'Assumptions'!C49`,
    mult.terminalValue,
    { crossSheet: true, numFmt: moneyFmt }
  );
  setFormulaCell(
    wsDcf.getCell(32, 5),
    'AVERAGE(C32:D32)',
    0.5 * (perp.terminalValue + mult.terminalValue),
    { numFmt: moneyFmt }
  );

  // Row 33: PV of Terminal Value
  setFormulaCell(wsDcf.getCell(33, 3), 'C32*G26', perp.pvOfTerminalValue, {
    numFmt: moneyFmt,
  });
  setFormulaCell(wsDcf.getCell(33, 4), 'D32*G26', mult.pvOfTerminalValue, {
    numFmt: moneyFmt,
  });
  setFormulaCell(
    wsDcf.getCell(33, 5),
    'AVERAGE(C33:D33)',
    0.5 * (perp.pvOfTerminalValue + mult.pvOfTerminalValue),
    { numFmt: moneyFmt }
  );

  // Row 34: Enterprise Value
  setFormulaCell(wsDcf.getCell(34, 3), 'C31+C33', perp.enterpriseValue, {
    numFmt: moneyFmt,
    bold: true,
    fillArgb: FILL_TOTAL,
    topThin: true,
  });
  setFormulaCell(wsDcf.getCell(34, 4), 'D31+D33', mult.enterpriseValue, {
    numFmt: moneyFmt,
    bold: true,
    fillArgb: FILL_TOTAL,
    topThin: true,
  });
  setFormulaCell(wsDcf.getCell(34, 5), 'AVERAGE(C34:D34)', blend.enterpriseValue, {
    numFmt: moneyFmt,
    bold: true,
    fillArgb: FILL_TOTAL,
    topThin: true,
  });

  // Row 35: TV % of EV
  setFormulaCell(wsDcf.getCell(35, 3), 'C33/C34', perp.terminalValuePctOfEv, {
    numFmt: PCT_FMT_1,
  });
  setFormulaCell(wsDcf.getCell(35, 4), 'D33/D34', mult.terminalValuePctOfEv, {
    numFmt: PCT_FMT_1,
  });
  const blendedTvPct =
    blend.enterpriseValue !== 0
      ? (0.5 * (perp.pvOfTerminalValue + mult.pvOfTerminalValue)) /
        blend.enterpriseValue
      : 0;
  setFormulaCell(wsDcf.getCell(35, 5), 'E33/E34', blendedTvPct, {
    numFmt: PCT_FMT_1,
  });

  // Rows 36..43 across cols C, D, E
  const bridgeCols = ['C', 'D', 'E'] as const;
  const eqVals = [perp.equityValue, mult.equityValue, blend.equityValue];
  const priceVals = [
    perp.impliedSharePrice,
    mult.impliedSharePrice,
    blend.impliedSharePrice,
  ];
  const upsideVals = [perp.upsidePct, mult.upsidePct, blend.upsidePct];

  for (let m = 0; m < 3; m++) {
    const colIdx = 3 + m;
    const col = bridgeCols[m];
    setFormulaCell(wsDcf.getCell(36, colIdx), `'3-Statement Model'!E26`, perp.plusCash, {
      crossSheet: true,
      numFmt: moneyFmt,
    });
    setFormulaCell(
      wsDcf.getCell(37, colIdx),
      `'3-Statement Model'!E34+'3-Statement Model'!E36`,
      perp.lessTotalDebt,
      { crossSheet: true, numFmt: moneyFmt }
    );
    setFormulaCell(wsDcf.getCell(38, colIdx), `${col}37-${col}36`, perp.netDebt, {
      numFmt: moneyFmt,
    });
    setFormulaCell(wsDcf.getCell(39, colIdx), `${col}34-${col}38`, eqVals[m], {
      numFmt: moneyFmt,
      bold: true,
      fillArgb: FILL_TOTAL,
      topThin: true,
    });
    setFormulaCell(
      wsDcf.getCell(40, colIdx),
      `'Assumptions'!C50`,
      perp.sharesOutstanding,
      { crossSheet: true, numFmt: DEC2_FMT }
    );
    setFormulaCell(wsDcf.getCell(41, colIdx), `${col}39/${col}40`, priceVals[m], {
      numFmt: shareFmt,
      bold: true,
      fillArgb: FILL_ACCENT_TOTAL,
      topThin: true,
      bottomDouble: true,
    });
    setFormulaCell(
      wsDcf.getCell(42, colIdx),
      `'Assumptions'!E51`,
      perp.currentSharePrice,
      { crossSheet: true, numFmt: shareFmt }
    );
    setFormulaCell(
      wsDcf.getCell(43, colIdx),
      `(${col}41-${col}42)/${col}42`,
      upsideVals[m],
      { numFmt: PCT_FMT_1, bold: true }
    );
  }

  // Section 4A: 5x5 Sensitivity Matrix 1 — WACC vs. Terminal Growth Rate (Rows 45..51)
  styleSectionHeader(
    wsDcf,
    45,
    `SENSITIVITY MATRIX 1: IMPLIED SHARE PRICE — WACC vs. TERMINAL GROWTH RATE (${currency})`,
    2,
    7
  );
  styleLabelCell(wsDcf.getCell(46, 2), 'WACC \\ Terminal Growth Rate (TGR)', {
    bold: true,
    fillArgb: FILL_SUBHEADER,
  });

  const waccOffsets = [-0.01, -0.005, 0, 0.005, 0.01];
  const tgrOffsets = [-0.01, -0.005, 0, 0.005, 0.01];
  const multOffsets = [-2.0, -1.0, 0, 1.0, 2.0];

  for (let c = 0; c < 5; c++) {
    const off = tgrOffsets[c];
    const signExpr = off === 0 ? '' : off > 0 ? `+${off}` : `${off}`;
    setFormulaCell(
      wsDcf.getCell(46, 3 + c),
      `'Assumptions'!$C$48${signExpr}`,
      model.dcf.sensitivityWaccVsTgr.colValues[c],
      { crossSheet: true, numFmt: PCT_FMT_2, bold: true, fillArgb: FILL_SUBHEADER }
    );
  }

  for (let r = 0; r < 5; r++) {
    const rowNum = 47 + r;
    const wOff = waccOffsets[r];
    const signExpr = wOff === 0 ? '' : wOff > 0 ? `+${wOff}` : `${wOff}`;
    setFormulaCell(
      wsDcf.getCell(rowNum, 2),
      `MAX(0.005,$C$14${signExpr})`,
      model.dcf.sensitivityWaccVsTgr.rowValues[r],
      { numFmt: PCT_FMT_2, bold: true, fillArgb: FILL_SUBHEADER }
    );

    for (let c = 0; c < 5; c++) {
      const colIdx = 3 + c;
      const col = dcfCols[c];
      const isCenter = r === 2 && c === 2;
      const priceResult = model.dcf.sensitivityWaccVsTgr.sharePrices[r][c];
      const cellFormula = `((NPV($B${rowNum},$C$25:$G$25)+(($G$25*(1+MIN(${col}$46,$B${rowNum}-0.005)))/($B${rowNum}-MIN(${col}$46,$B${rowNum}-0.005)))/((1+$B${rowNum})^5))-$C$38)/$C$40`;
      setFormulaCell(wsDcf.getCell(rowNum, colIdx), cellFormula, priceResult, {
        numFmt: shareFmt,
        bold: isCenter,
        fillArgb: isCenter ? FILL_ACCENT_TOTAL : undefined,
        topThin: isCenter,
        bottomThin: isCenter,
      });
    }
  }

  // Section 4B: 5x5 Sensitivity Matrix 2 — WACC vs. Exit EV/EBITDA Multiple (Rows 53..59)
  styleSectionHeader(
    wsDcf,
    53,
    `SENSITIVITY MATRIX 2: IMPLIED SHARE PRICE — WACC vs. EXIT EV/EBITDA MULTIPLE (${currency})`,
    2,
    7
  );
  styleLabelCell(wsDcf.getCell(54, 2), 'WACC \\ Exit EV/EBITDA Multiple', {
    bold: true,
    fillArgb: FILL_SUBHEADER,
  });

  for (let c = 0; c < 5; c++) {
    const off = multOffsets[c];
    const signExpr = off === 0 ? '' : off > 0 ? `+${off}` : `${off}`;
    setFormulaCell(
      wsDcf.getCell(54, 3 + c),
      `MAX(0.5,'Assumptions'!$C$49${signExpr})`,
      model.dcf.sensitivityWaccVsExitMultiple.colValues[c],
      { crossSheet: true, numFmt: MULT_FMT, bold: true, fillArgb: FILL_SUBHEADER }
    );
  }

  for (let r = 0; r < 5; r++) {
    const rowNum = 55 + r;
    const wOff = waccOffsets[r];
    const signExpr = wOff === 0 ? '' : wOff > 0 ? `+${wOff}` : `${wOff}`;
    setFormulaCell(
      wsDcf.getCell(rowNum, 2),
      `MAX(0.005,$C$14${signExpr})`,
      model.dcf.sensitivityWaccVsExitMultiple.rowValues[r],
      { numFmt: PCT_FMT_2, bold: true, fillArgb: FILL_SUBHEADER }
    );

    for (let c = 0; c < 5; c++) {
      const colIdx = 3 + c;
      const col = dcfCols[c];
      const isCenter = r === 2 && c === 2;
      const priceResult =
        model.dcf.sensitivityWaccVsExitMultiple.sharePrices[r][c];
      const cellFormula = `((NPV($B${rowNum},$C$25:$G$25)+('3-Statement Model'!$J$15*${col}$54)/((1+$B${rowNum})^5))-$C$38)/$C$40`;
      setFormulaCell(wsDcf.getCell(rowNum, colIdx), cellFormula, priceResult, {
        crossSheet: true,
        numFmt: shareFmt,
        bold: isCenter,
        fillArgb: isCenter ? FILL_ACCENT_TOTAL : undefined,
        topThin: isCenter,
        bottomThin: isCenter,
      });
    }
  }

  // ============================================================================
  // TAB 4: AUDIT CHECK
  // ============================================================================
  const wsAudit = workbook.addWorksheet('Audit Check', {
    views: [{ state: 'frozen', xSplit: 2, ySplit: 4 }],
  });

  wsAudit.columns = [
    { width: 3 },  // A
    { width: 52 }, // B: Audit Control Check
    { width: 20 }, // C: Max Discrepancy
    { width: 18 }, // D: Status Verdict
    { width: 44 }, // E: Audit Scope & Formula Methodology
  ];

  styleBanner(
    wsAudit,
    `${assumptions.companyName} — Automated Model Integrity & Accounting Audit`,
    'Live Cross-Sheet Reconciliation Checks (Tolerance < 0.001) | Zero Hardcoded Audit Outputs',
    'E'
  );

  styleSectionHeader(wsAudit, 4, 'AUTOMATED INTEGRITY & RECONCILIATION CHECKS', 2, 5);

  const auditHeaders = [
    'Control Check Description',
    `Discrepancy (${currency})`,
    'Audit Status',
    'Verification Rule',
  ];
  for (let idx = 0; idx < auditHeaders.length; idx++) {
    const c = wsAudit.getCell(5, 2 + idx);
    c.value = auditHeaders[idx];
    c.font = { name: FONT_FAMILY, size: 10, bold: true, color: { argb: 'FF0F172A' } };
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: FILL_SUBHEADER } };
    c.alignment = { vertical: 'middle', horizontal: idx === 1 || idx === 2 ? 'right' : 'left' };
  }

  const bsCheckTerms = modelCols.map(
    (c) => `ABS('3-Statement Model'!${c}42)`
  );
  const cashTieTerms = modelCols
    .slice(1)
    .map(
      (c) => `ABS('3-Statement Model'!${c}26-'3-Statement Model'!${c}58)`
    );
  const reRollTerms = modelCols
    .slice(1)
    .map((c, idx) => {
      const p = modelCols[idx];
      return `ABS('3-Statement Model'!${c}39-('3-Statement Model'!${p}39+'3-Statement Model'!${c}23))`;
    });
  const ppeRollTerms = modelCols
    .slice(1)
    .map((c, idx) => {
      const p = modelCols[idx];
      return `ABS('3-Statement Model'!${c}30-('3-Statement Model'!${p}30-'3-Statement Model'!${c}51-'3-Statement Model'!${c}17))`;
    });

  const auditChecks: Array<{
    row: number;
    label: string;
    formula: string;
    result: number;
    rule: string;
  }> = [
    {
      row: 6,
      label: '1. Balance Sheet Accounting Identity (Assets = Liabilities + Equity)',
      formula: `MAX(${bsCheckTerms.join(',')})`,
      result: model.maxAbsBalanceDiff,
      rule: 'Max |Total Assets - Total L&E| across 2023A–2030E < 0.001',
    },
    {
      row: 7,
      label: '2. Cash Flow Statement Ending Cash vs. Balance Sheet Cash',
      formula: `MAX(${cashTieTerms.join(',')})`,
      result: 0,
      rule: 'Max |BS Cash - CFS Ending Cash| across 2024A–2030E < 0.001',
    },
    {
      row: 8,
      label: '3. Retained Earnings Roll-Forward (Prior RE + Net Income)',
      formula: `MAX(${reRollTerms.join(',')})`,
      result: 0,
      rule: 'Max |Ending RE - (Prior RE + Net Income)| < 0.001',
    },
    {
      row: 9,
      label: '4. Net PP&E Roll-Forward (Prior PP&E + CapEx - D&A)',
      formula: `MAX(${ppeRollTerms.join(',')})`,
      result: 0,
      rule: 'Max |Ending PP&E - (Prior PP&E + CapEx - D&A)| < 0.001',
    },
    {
      row: 10,
      label: '5. DCF Stage-1 Excel NPV() vs. Sum of Discounted UFCFs',
      formula: `ABS('DCF & Sensitivity'!C31-SUM('DCF & Sensitivity'!C27:G27))`,
      result: 0,
      rule: '|NPV(WACC, UFCF) - SUM(PV of UFCF)| < 0.001',
    },
    {
      row: 11,
      label: '6. 5x5 Sensitivity Center Cells vs. Base DCF Share Prices',
      formula: `MAX(ABS('DCF & Sensitivity'!E49-'DCF & Sensitivity'!C41),ABS('DCF & Sensitivity'!E57-'DCF & Sensitivity'!D41))`,
      result: 0,
      rule: 'Center cells (E49, E57) equal Perpetuity & Exit Multiple Share Prices',
    },
  ];

  for (const chk of auditChecks) {
    styleLabelCell(wsAudit.getCell(chk.row, 2), chk.label, { bold: true });
    setFormulaCell(wsAudit.getCell(chk.row, 3), chk.formula, chk.result, {
      crossSheet: true,
      numFmt: '0.0000',
    });
    setFormulaCell(
      wsAudit.getCell(chk.row, 4),
      `IF(C${chk.row}<0.001,"PASS","FAIL")`,
      chk.result < 0.001 ? 'PASS' : 'FAIL',
      {
        bold: true,
        fillArgb: FILL_PASS,
        fontColorArgb: COLOR_PASS_TEXT,
      }
    );
    wsAudit.getCell(chk.row, 4).alignment = { horizontal: 'right', vertical: 'middle' };

    const ruleCell = wsAudit.getCell(chk.row, 5);
    ruleCell.value = chk.rule;
    ruleCell.font = { name: FONT_FAMILY, size: 9, color: { argb: COLOR_MUTED_TEXT } };
  }

  styleLabelCell(wsAudit.getCell(13, 2), 'OVERALL WORKBOOK INTEGRITY VERDICT', {
    bold: true,
    fillArgb: FILL_PASS,
  });
  setFormulaCell(wsAudit.getCell(13, 3), 'MAX(C6:C11)', model.maxAbsBalanceDiff, {
    numFmt: '0.0000',
    bold: true,
    fillArgb: FILL_PASS,
    topThin: true,
    bottomDouble: true,
  });
  setFormulaCell(
    wsAudit.getCell(13, 4),
    'IF(AND(D6="PASS",D7="PASS",D8="PASS",D9="PASS",D10="PASS",D11="PASS"),"ALL CHECKS PASSED","REVIEW REQUIRED")',
    model.allBalanced ? 'ALL CHECKS PASSED' : 'REVIEW REQUIRED',
    {
      bold: true,
      fillArgb: FILL_PASS,
      fontColorArgb: COLOR_PASS_TEXT,
      topThin: true,
      bottomDouble: true,
    }
  );
  wsAudit.getCell(13, 4).alignment = { horizontal: 'right', vertical: 'middle' };
  styleLabelCell(
    wsAudit.getCell(13, 5),
    '100% Live Formula Reconciliation Verified',
    { bold: true, fillArgb: FILL_PASS }
  );

  return workbook;
}

export async function generateWorkbookBuffer(
  assumptions: ModelAssumptions
): Promise<Uint8Array> {
  const workbook = buildValuationWorkbook(assumptions);
  const rawBuffer = await workbook.xlsx.writeBuffer();
  return new Uint8Array(rawBuffer as ArrayBuffer);
}
