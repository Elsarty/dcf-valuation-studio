# DCF Valuation Studio

**Institutional Dynamic 3-Statement Financial Model, DCF Valuation Engine, 5,000-Iteration Monte Carlo Simulator, and Live-Formula Excel (`.xlsx`) Exporter.**

Built with React, TypeScript, Vite, Tailwind CSS, Recharts, and ExcelJS in a dark institutional terminal interface (`obsidian/charcoal` surfaces, tabular monospace metrics, responsive desktop & mobile ergonomics).

---

## Key Capabilities

- **Integrated 3-Statement Financial Model (3Y Historical `2023A–2025A` + 5Y Forecast `2026E–2030E`)**
  - **Income Statement**: Revenue growth with annual fade schedule, COGS, Gross Profit/Margin, OpEx breakdown (R&D, S&M, G&A), EBITDA, D&A, EBIT, non-circular BoP Interest Expense, EBT, Tax, and Net Income.
  - **Balance Sheet**: Working capital modeled via DSO / DIO / DPO, Net PP&E roll-forward, Long-Term Debt with scheduled amortization and excess cash sweep, and an automatic **Revolving Credit Facility liquidity plug** guaranteeing `Assets − (Liabilities + Equity) = 0.00` across every preset, scenario, and extreme stress test.
  - **Indirect Cash Flow Statement**: Fully tied to Net Income, D&A, working capital cash movements, CapEx, LT Debt amortization/sweep, and Revolver draws/paydowns.
- **3 Switchable Institutional Company Presets**
  - **SaaS / FinTech Growth (`APEX`)**: High-margin recurring software & payments platform (`77.0%` Gross Margin, asset-light CapEx, strong operating leverage).
  - **Mature FMCG / Manufacturing (`NDCG`)**: Cash-generative staples manufacturer with physical inventory cycles, plant CapEx, and scheduled debt paydown.
  - **Custom Model (`CUST`)**: Editable institutional baseline with expandable company profile, working capital (DSO/DIO/DPO), and CAPM parameters.
- **Multi-Currency (`USD` / `EGP`) & FX Sensitivity Engine**
  - Seamless reporting currency switch between `USD` and `EGP` (default benchmark `50.00 EGP/USD`) plus a real-time **FX Sensitivity Multiplier (`0.70x–1.40x`)** scaling all monetary schedules while preserving ratios, margins, WACC, and upside percentages.
- **Dual-Method DCF Valuation & 5×5 Sensitivity Heatmaps**
  - CAPM Cost of Equity (`Ke = Rf + β × ERP`) and after-tax Cost of Debt WACC build (with optional manual WACC override).
  - 5-year Unlevered Free Cash Flow (`UFCF = NOPAT + D&A − CapEx − ΔNWC`) discounted via end-of-year convention.
  - Side-by-side **Gordon Growth Perpetuity** and **Exit EV/EBITDA Multiple** valuations, 50/50 blended Enterprise-to-Equity bridge, **Football Field valuation chart**, and two color-coded **5×5 sensitivity heatmaps** (`WACC vs. TGR` and `WACC vs. Exit Multiple`).
- **5,000-Iteration Client-Side Monte Carlo Simulator**
  - Seeded Mulberry32 + Box-Muller Gaussian sampling across 6 key value drivers (Revenue Growth, Gross Margin, OpEx %, WACC, Terminal Growth Rate, Exit Multiple).
  - Real-time P10 / P50 / P90 valuation callouts, probability of exceeding market price, 24-bin empirical histogram, and ±1σ **Tornado driver sensitivity rankings**.
- **One-Click Live-Formula Excel (`.xlsx`) Exporter**
  - Generates a 4-tab institutional workbook (`Assumptions`, `3-Statement Model`, `DCF & Sensitivity`, `Audit Check`) where **every calculated cell uses live Excel formulas** (`SUM`, `NPV`, `MAX`, `MIN`, `IF`, `ABS`, cross-sheet references — zero hardcoded calculated outputs).

---

## Pre-Generated Live-Formula Sample Workbooks

Ready-to-open institutional Excel models are committed directly in [`samples/`](./samples/):

- **[`samples/SaaS_FinTech_DCF_Model_USD.xlsx`](./samples/SaaS_FinTech_DCF_Model_USD.xlsx)** — *ApexFlow Cloud Systems Inc. (`APEX`), Base Case, USD Millions*
- **[`samples/FMCG_DCF_Model_EGP.xlsx`](./samples/FMCG_DCF_Model_EGP.xlsx)** — *NileDelta Consumer Goods SAE (`NDCG`), Base Case, EGP Millions (`50.00 EGP/USD`)*

### Wall Street Formatting Standard Inside Exported Workbooks
| Font Color | Meaning |
| :--- | :--- |
| **Blue (`#0000FF`)** | Hardcoded assumptions & historical baseline inputs |
| **Black (`#000000`)** | Same-sheet live Excel formulas (`SUM`, `NPV`, subtotals, checks) |
| **Green (`#008000`)** | Cross-sheet formula links (`'Assumptions'!`, `'3-Statement Model'!`) |

All 4 tabs include frozen header/label panes, explicit ISO currency number formatting (`"USD"` / `"EGP"`), double-bottom accounting borders on key totals, and an automated **`Audit Check`** tab verifying 6 cross-sheet accounting reconciliations (`Balance Sheet = 0.00`, `CFS Ending Cash = BS Cash`, `Retained Earnings Roll-Forward`, `Net PP&E Roll-Forward`, `Excel NPV() vs. Sum PV`, and `5×5 Center Cell Parity`).

---

## Corporate Finance Methodology & Assumptions

1. **Non-Circular Debt & Liquidity Engine**: Interest expense is computed on **Beginning-of-Period (BoP)** debt balances (`LTD[t-1] × PreTaxKd + Revolver[t-1] × RevolverRate`) to eliminate iterative circular references both in TypeScript and in Excel.
2. **Automatic Revolver Plug & Excess Cash Sweep**:
   - Scheduled LT Debt amortization is capped at beginning LT Debt: `ScheduledAmort = MIN(LTD[t-1], MandatoryAmort)`.
   - Cash before financing plug: `CashBeforePlug = Cash[t-1] + CFO[t] + CFI[t] − ScheduledAmort`.
   - If `CashBeforePlug − Revolver[t-1] < MinCash`, the Revolving Credit Facility draws automatically to maintain `MinCash`: `Revolver[t] = MAX(0, MinCash + Revolver[t-1] − CashBeforePlug)`.
   - Excess cash above `MinCash` (after retiring any prior Revolver balance) sweeps `CashSweepPct` toward optional LT Debt prepayment, ensuring `Assets − (Liabilities + Equity) = 0.00` identically across all scenarios.
3. **D&A Asset Floor**: Forecast D&A is bounded by `MIN(NetPPE[t-1] + CapEx[t], Revenue[t] × daPct)` so Net PP&E never becomes negative while keeping IS D&A, BS Net PP&E, and CFS D&A 100% reconciled.
4. **DCF Valuation & Equity Bridge**:
   - `WACC = Ke × (1 − Wd) + Kd × (1 − TaxRate) × Wd`, where `Ke = Rf + β × ERP`.
   - End-of-year discounting (`t = 1..5`) matching Excel's native `NPV(WACC, UFCF_2026E:UFCF_2030E)`.
   - Perpetuity Terminal Value enforces a minimum 50 bps spread (`MAX(0.5%, WACC − TGR)`).
   - Implied Equity Value bridges from Enterprise Value using the `2025A` valuation-date balance sheet (`+ Cash − Total Debt`).
5. **Monte Carlo Sampling Parameters**:
   - 5,000 independent paths sampling `Revenue Growth (σ = 3.5%)`, `Gross Margin (σ = 2.5%)`, `OpEx % (σ = 2.0%)`, `WACC (σ = 1.0%)`, `TGR (σ = 0.5%)`, and `Exit Multiple (σ = 1.5x)` with institutional sanity clamps.

---

## Repository Architecture

```text
dcf-valuation-studio/
├── src/
│   ├── engine/               # Pure TypeScript financial modeling & simulation core
│   │   ├── types.ts          # Locked interfaces for statements, DCF, and Monte Carlo
│   │   ├── presets.ts        # SaaS, FMCG, and Custom historical & scenario presets
│   │   ├── statements.ts     # 3-Statement engine with Revolver plug & Cash Sweep
│   │   ├── dcf.ts            # CAPM WACC, UFCF, Perpetuity/Exit DCF & 5x5 matrices
│   │   └── monteCarlo.ts     # 5,000-iteration seeded Monte Carlo & Tornado engine
│   ├── export/               # Live-formula Excel (.xlsx) exporter (ExcelJS)
│   │   ├── excelExporter.ts  # 4-tab live-formula workbook builder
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
│   ├── engine.test.ts        # Balance Sheet, 100-case stress, DCF & Monte Carlo tests
│   └── export.test.ts        # ExcelJS round-trip formula & audit-check tests
└── .github/workflows/
    └── deploy.yml            # GitHub Pages automated CI/CD workflow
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

# 4. Run full automated unit & Excel formula verification suite (Vitest)
npm run test

# 5. Type-check and build production bundle (configured with base: './')
npm run build

# 6. Preview production build locally
npm run preview
```

---

## GitHub Pages Deployment

Configured with `base: './'` in `vite.config.ts` and automated deployment via GitHub Actions on push to `main` (see `.github/workflows/deploy.yml`, or `docs/github-pages-deploy.yml` if deployed via OAuth token without `workflow` scope).