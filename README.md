# DCF Valuation Studio

**Institutional Dynamic 3-Statement Financial Model, Currency-Consistent DCF Valuation Engine (`USD` & `EGP`), 5,000-Iteration Monte Carlo Simulator, and Live-Formula Excel (`.xlsx`) Exporter.**

- **Live Production Application:** **[https://elsarty.github.io/dcf-valuation-studio/](https://elsarty.github.io/dcf-valuation-studio/)**
- **Committed Live-Formula Excel Sample (USD — SaaS / FinTech):** **[`samples/SaaS_FinTech_DCF_Model_USD.xlsx`](./samples/SaaS_FinTech_DCF_Model_USD.xlsx)**
- **Committed Live-Formula Excel Sample (EGP — FMCG / Manufacturing):** **[`samples/FMCG_DCF_Model_EGP.xlsx`](./samples/FMCG_DCF_Model_EGP.xlsx)**

Built with React, TypeScript, Vite, Tailwind CSS, Recharts, and ExcelJS in a dark institutional terminal interface (`obsidian/charcoal` surfaces, tabular monospace metrics, responsive `1920×1080` desktop and `390×844` mobile ergonomics).

---

## Key Capabilities

- **Integrated 3-Statement Financial Model (3Y Historical `2023A–2025A` + 5Y Forecast `2026E–2030E`)**
  - **Income Statement**: Revenue growth with annual fade schedule, COGS, Gross Profit/Margin, OpEx breakdown (R&D, S&M, G&A), EBITDA, D&A, EBIT, non-circular BoP Interest Expense, EBT, Tax, and Net Income.
  - **Balance Sheet**: Working capital modeled via DSO / DIO / DPO, Net PP&E roll-forward, Long-Term Debt with scheduled amortization and excess cash sweep, and an automatic **Revolving Credit Facility liquidity plug** guaranteeing `Assets − (Liabilities + Equity) = 0.00` across every preset, scenario, currency, and stress test.
  - **Indirect Cash Flow Statement**: Fully tied to Net Income, D&A, working capital cash movements, CapEx, LT Debt amortization/sweep, and Revolver draws/paydowns.
- **3 Switchable Institutional Company Presets**
  - **SaaS / FinTech Growth (`APEX`)**: High-margin recurring software & payments platform (`77.0%` Gross Margin, asset-light CapEx, strong operating leverage).
  - **Mature FMCG / Manufacturing (`NDCG`)**: Cash-generative consumer staples manufacturer with physical inventory cycles, steady plant CapEx, and scheduled debt paydown.
  - **Custom Model (`CUST`)**: Editable institutional baseline with expandable company profile, working capital (DSO/DIO/DPO), and CAPM parameters.
- **Currency-Consistent Multi-Currency Engine (`USD` & `EGP`)**
  - Enforces **International Fisher & Damodaran Currency Consistency**: nominal `USD` cash flows are discounted with US nominal CAPM rates (`4.25%` Rf, `8.0%–10.5%` WACC, `2.5%–3.5%` TGR), while nominal `EGP` cash flows automatically transition to **December 22, 2026 Egyptian market benchmarks** (`53.85 EGP/USD` CBE spot average, `24.00%` Rf matching Egypt 10Y EGP bond yield of `24.09%`, `5.50%` mature-market ERP to avoid double-counting sovereign default spread already embedded in the local bond yield, `23.50%–24.50%` Pre-Tax Kd reflecting CBE `21.00%` overnight lending + `250–350 bps`, `24.50%` Revolver rate, `22.5%` Egyptian statutory corporate tax rate, `26.06%–29.69%` nominal EGP WACC, and `8.50%` Base / `9.50%` Bull / `7.00%` Bear TGR anchored to CBE's `7% ± 2%` medium-term inflation target) plus a live **FX Sensitivity Multiplier (`0.70x–1.40x`)**.
- **Dual-Method DCF Valuation & 5×5 Sensitivity Heatmaps**
  - CAPM Cost of Equity (`Ke = Rf + β × ERP`) and after-tax Cost of Debt WACC build (with optional manual WACC override).
  - 5-year Unlevered Free Cash Flow (`UFCF = NOPAT + D&A − CapEx − ΔNWC`) discounted via end-of-year convention matching Excel `NPV()`.
  - Side-by-side **Gordon Growth Perpetuity** and **Exit EV/EBITDA Multiple** valuations, 50/50 blended Enterprise-to-Equity bridge (`Equity Value = EV − Total Debt + Cash`), **Football Field valuation chart**, and two color-coded **5×5 sensitivity heatmaps** (`WACC vs. TGR` and `WACC vs. Exit Multiple`).
- **5,000-Iteration Client-Side Monte Carlo Simulator**
  - Seeded Mulberry32 + Box-Muller Gaussian sampling across 6 key value drivers (Revenue Growth, Gross Margin, OpEx %, WACC, Terminal Growth Rate, Exit Multiple) with strict `WACC > TGR` (`≥ 100 bps` spread) enforcement on every draw.
  - Real-time P10 / P50 / P90 valuation callouts, probability of exceeding market price, 24-bin empirical histogram, and ±1σ **Tornado driver sensitivity rankings**.
- **One-Click Live-Formula Excel (`.xlsx`) Exporter**
  - Generates a 4-tab institutional workbook (`Assumptions`, `3-Statement Model`, `DCF & Sensitivity`, `Audit Check`) containing **638 live working Excel formulas** (`SUM`, `NPV`, `MAX`, `MIN`, `IF`, `ABS`, cross-sheet references — zero hardcoded calculated outputs), verified in CI by headless **HyperFormula** spreadsheet evaluation.

---

## Pre-Generated Live-Formula Sample Workbooks

Ready-to-open institutional Excel models are committed directly in [`samples/`](./samples/):

- **[`samples/SaaS_FinTech_DCF_Model_USD.xlsx`](./samples/SaaS_FinTech_DCF_Model_USD.xlsx)** — *ApexFlow Cloud Systems Inc. (`APEX`), Base Case, USD Millions (`WACC = 10.53%`, `TGR = 3.50%`, Blended EV = `USD 3,553.5M`, Implied Share Price = `USD 37.19`)*
- **[`samples/FMCG_DCF_Model_EGP.xlsx`](./samples/FMCG_DCF_Model_EGP.xlsx)** — *NileDelta Consumer Goods SAE (`NDCG`), Base Case, EGP Millions (`53.85 EGP/USD`, Nominal EGP `WACC = 26.06%`, Nominal EGP `TGR = 8.50%`, Blended EV = `EGP 68,010.6M`, Implied Share Price = `EGP 460.01`)*

### Wall Street Formatting Standard Inside Exported Workbooks
| Font Color | Meaning |
| :--- | :--- |
| **Blue (`#0000FF`)** | Hardcoded assumptions & historical baseline inputs |
| **Black (`#000000`)** | Same-sheet live Excel formulas (`SUM`, `NPV`, subtotals, checks) |
| **Green (`#008000`)** | Cross-sheet formula links (`'Assumptions'!`, `'3-Statement Model'!`) |

All 4 tabs include frozen header/label panes, explicit ISO currency number formatting (`"USD"` / `"EGP"`), double-bottom accounting borders on key totals, and an automated **`Audit Check`** tab verifying 6 cross-sheet accounting reconciliations (`Balance Sheet = 0.00`, `CFS Ending Cash = BS Cash`, `Retained Earnings Roll-Forward`, `Net PP&E Roll-Forward`, `Excel NPV() vs. Sum PV`, and `5×5 Center Cell Parity`).

---

## Corporate Finance Methodology & Institutional Assumptions

| Parameter | `USD` Nominal Regime | `EGP` Nominal Regime (Dec 22, 2026 Egypt Market Benchmarks) |
| :--- | :--- | :--- |
| **Spot FX Default** | `1.00 USD` | `53.85 EGP/USD` (CBE Dec 22, 2026 average) |
| **Risk-Free Rate (`Rf`)** | `4.25%` (US 10Y Treasury) | `24.00%` (Egypt 10Y EGP government bond yield: `24.09%`) |
| **Equity Risk Premium (`ERP`)** | `5.50%` | `5.50%` *(avoids double-counting sovereign default spread already embedded in the `24.00%` local bond yield)* |
| **Pre-Tax Cost of Debt (`Kd`)** | `6.50% – 6.80%` | `23.50%` (FMCG) / `24.50%` (SaaS & Custom) *(CBE `21.00%` overnight lending + `250–350 bps`)* |
| **Revolver Interest Rate (BoP)** | `7.50% – 8.00%` | `24.50%` |
| **Corporate Income Tax Rate** | `21.0%` (SaaS/Custom) / `22.5%` (FMCG) | `22.5%` (Egyptian Statutory Corporate Tax Rate) |
| **Base CAPM WACC Range** | `8.01% – 10.53%` | `26.06% – 29.69%` |
| **Nominal Terminal Growth (`TGR`)** | `2.50% – 3.50%` | `8.50%` Base / `9.50%` Bull / `7.00%` Bear *(anchored to CBE `7% ± 2%` medium-term inflation target)* |

> **Sovereign Spread Non-Double-Counting Note (EGP CAPM):** Because the `24.00%` local-currency 10-year Egyptian government bond yield already embeds sovereign credit/default risk alongside expected EGP inflation, the EGP CAPM applies a mature-market `ERP = 5.50%` rather than stacking an additional country risk premium on top of an unadjusted sovereign yield. This methodological assumption is also documented directly in the `Assumptions` tab of every exported `.xlsx` workbook.

1. **Non-Circular Debt & Liquidity Engine**: Interest expense is computed on **Beginning-of-Period (BoP)** debt balances (`LTD[t-1] × PreTaxKd + Revolver[t-1] × RevolverRate`) to eliminate iterative circular references both in TypeScript and in Excel.
2. **Automatic Revolver Plug & Excess Cash Sweep**:
   - Scheduled LT Debt amortization is capped at beginning LT Debt: `ScheduledAmort = MIN(LTD[t-1], MandatoryAmort)`.
   - Cash before financing plug: `CashBeforePlug = Cash[t-1] + CFO[t] + CFI[t] − ScheduledAmort`.
   - If `CashBeforePlug − Revolver[t-1] < MinCash`, the Revolving Credit Facility draws automatically to maintain `MinCash`: `Revolver[t] = MAX(0, MinCash + Revolver[t-1] − CashBeforePlug)`.
   - Excess cash above `MinCash` (after retiring any prior Revolver balance) sweeps `CashSweepPct` toward optional LT Debt prepayment, ensuring `Assets − (Liabilities + Equity) = 0.00` identically across all scenarios.
3. **D&A Asset Floor**: Forecast D&A is bounded by `MIN(NetPPE[t-1] + CapEx[t], Revenue[t] × daPct)` so Net PP&E never becomes negative while keeping IS D&A, BS Net PP&E, and CFS D&A 100% reconciled.
4. **Strict `WACC > TGR` Guardrail & EV-to-Equity Bridge**:
   - Gordon Growth Perpetuity caps effective TGR at `MIN(TGR, WACC − 0.50%)` in both numerator and denominator (`100 bps` spread floor in Monte Carlo draws), preventing mathematical blow-up or negative denominators under extreme stress overrides.
   - Implied Equity Value bridges from Enterprise Value using the `2025A` valuation-date balance sheet: `Equity Value = Enterprise Value − Total Debt (2025A) + Cash (2025A)`.

---

## Repository Architecture

```text
dcf-valuation-studio/
├── src/
│   ├── engine/               # Pure TypeScript financial modeling & simulation core
│   │   ├── types.ts          # Locked interfaces for statements, DCF, and Monte Carlo
│   │   ├── presets.ts        # USD & EGP currency-consistent macro & company presets
│   │   ├── statements.ts     # 3-Statement engine with Revolver plug & Cash Sweep
│   │   ├── dcf.ts            # CAPM WACC, UFCF, Perpetuity/Exit DCF & 5x5 matrices
│   │   └── monteCarlo.ts     # 5,000-iteration seeded Monte Carlo & Tornado engine
│   ├── export/               # Live-formula Excel (.xlsx) exporter (ExcelJS)
│   │   ├── excelExporter.ts  # 4-tab live-formula workbook builder (638 formulas)
│   │   └── browserDownload.ts# Client-side Blob .xlsx download trigger
│   ├── components/           # Dark institutional UI components & charts
│   │   ├── TopBar.tsx
│   │   ├── AssumptionsSidebar.tsx
│   │   ├── ExecutiveSummaryView.tsx
│   │   ├── ThreeStatementView.tsx
│   │   ├── DcfSensitivityView.tsx
│   │   ├── MonteCarloView.tsx
│   │   └── formatters.ts
│   └── App.tsx
├── scripts/
│   └── generate-samples.ts   # CLI script generating committed samples/*.xlsx
├── samples/                  # Pre-generated live-formula Excel workbooks
├── tests/
│   ├── engine.test.ts        # Balance Sheet, currency parity, 100-case stress & DCF tests
│   └── export.test.ts        # Real HyperFormula Excel recalculation & formula audit suite
└── .github/workflows/
    └── deploy.yml            # Zero-warning Node 24 GitHub Pages CI/CD workflow
```

---

## Local Development, Testing & Build

```bash
# 1. Install dependencies
npm install

# 2. Start local development server
npm run dev

# 3. Regenerate live-formula sample workbooks in samples/
npm run generate:samples

# 4. Run full unit + HyperFormula live Excel evaluation suite (Vitest)
npm run test

# 5. Type-check and build production bundle (configured with base: './')
npm run build

# 6. Preview production build locally
npm run preview
```