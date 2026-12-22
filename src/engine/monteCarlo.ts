import { computeWaccBreakdown } from './dcf';
import { computeEffectiveFxScale, evaluateBlendedSharePrice } from './statements';
import {
  ModelAssumptions,
  MonteCarloBin,
  MonteCarloOutput,
  TornadoItem,
} from './types';

export interface MonteCarloOptions {
  iterations?: number;
  seed?: number;
}

const DRIVER_SD = {
  revenueGrowth: 0.035,
  grossMargin: 0.025,
  opexPct: 0.02,
  wacc: 0.01,
  terminalGrowthRate: 0.005,
  exitMultiple: 1.5,
} as const;

function clamp(value: number, min: number, max: number): number {
  return value < min ? min : value > max ? max : value;
}

function createMulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function createNormalSampler(uniform: () => number): () => number {
  let hasSpare = false;
  let spare = 0;

  return () => {
    if (hasSpare) {
      hasSpare = false;
      return spare;
    }
    let u1 = uniform();
    while (u1 <= 1e-12) {
      u1 = uniform();
    }
    const u2 = uniform();
    const radius = Math.sqrt(-2.0 * Math.log(u1));
    const theta = 2.0 * Math.PI * u2;
    spare = radius * Math.sin(theta);
    hasSpare = true;
    return radius * Math.cos(theta);
  };
}

function computePercentile(sorted: Float64Array, p: number): number {
  const n = sorted.length;
  if (n === 0) return 0;
  if (n === 1) return sorted[0];
  const idx = clamp(p, 0, 1) * (n - 1);
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  if (lo === hi) return sorted[lo];
  const weight = idx - lo;
  return sorted[lo] * (1 - weight) + sorted[hi] * weight;
}

function formatBinLabel(value: number, currency: 'USD' | 'EGP'): string {
  if (currency === 'EGP') {
    return `EGP ${value.toFixed(0)}`;
  }
  return `$${value.toFixed(1)}`;
}

function formatPct(val: number): string {
  return `${(val * 100).toFixed(1)}%`;
}

function buildTornadoAnalysis(
  assumptions: ModelAssumptions,
  baseWacc: number,
  basePrice: number
): TornadoItem[] {
  const specs: Array<{
    driver: string;
    lowAssumptions: ModelAssumptions;
    highAssumptions: ModelAssumptions;
    lowInputLabel: string;
    highInputLabel: string;
  }> = [];

  // 1. Revenue Growth (±3.5%)
  const revLow = clamp(assumptions.revenueGrowth - DRIVER_SD.revenueGrowth, -0.4, 0.85);
  const revHigh = clamp(assumptions.revenueGrowth + DRIVER_SD.revenueGrowth, -0.4, 0.85);
  specs.push({
    driver: 'Revenue Growth',
    lowAssumptions: { ...assumptions, revenueGrowth: revLow },
    highAssumptions: { ...assumptions, revenueGrowth: revHigh },
    lowInputLabel: formatPct(revLow),
    highInputLabel: formatPct(revHigh),
  });

  // 2. Gross Margin (±2.5%)
  const gmLow = clamp(assumptions.grossMargin - DRIVER_SD.grossMargin, 0.05, 0.96);
  const gmHigh = clamp(assumptions.grossMargin + DRIVER_SD.grossMargin, 0.05, 0.96);
  specs.push({
    driver: 'Gross Margin',
    lowAssumptions: { ...assumptions, grossMargin: gmLow },
    highAssumptions: { ...assumptions, grossMargin: gmHigh },
    lowInputLabel: formatPct(gmLow),
    highInputLabel: formatPct(gmHigh),
  });

  // 3. OpEx % of Revenue (±2.0%)
  const opexLow = clamp(assumptions.opexPct - DRIVER_SD.opexPct, 0.03, 0.92);
  const opexHigh = clamp(assumptions.opexPct + DRIVER_SD.opexPct, 0.03, 0.92);
  specs.push({
    driver: 'OpEx % of Revenue',
    lowAssumptions: { ...assumptions, opexPct: opexLow },
    highAssumptions: { ...assumptions, opexPct: opexHigh },
    lowInputLabel: formatPct(opexLow),
    highInputLabel: formatPct(opexHigh),
  });

  // 4. WACC (±1.0%)
  const waccLow = clamp(baseWacc - DRIVER_SD.wacc, 0.025, 0.35);
  const waccHigh = clamp(baseWacc + DRIVER_SD.wacc, 0.025, 0.35);
  specs.push({
    driver: 'WACC',
    lowAssumptions: { ...assumptions, waccOverride: waccLow },
    highAssumptions: { ...assumptions, waccOverride: waccHigh },
    lowInputLabel: formatPct(waccLow),
    highInputLabel: formatPct(waccHigh),
  });

  // 5. Terminal Growth Rate (±0.5%)
  const maxSafeTgr = Math.min(0.08, baseWacc - 0.0075);
  const tgrLow = clamp(
    assumptions.terminalGrowthRate - DRIVER_SD.terminalGrowthRate,
    -0.01,
    maxSafeTgr
  );
  const tgrHigh = clamp(
    assumptions.terminalGrowthRate + DRIVER_SD.terminalGrowthRate,
    -0.01,
    maxSafeTgr
  );
  specs.push({
    driver: 'Terminal Growth Rate',
    lowAssumptions: { ...assumptions, terminalGrowthRate: tgrLow },
    highAssumptions: { ...assumptions, terminalGrowthRate: tgrHigh },
    lowInputLabel: formatPct(tgrLow),
    highInputLabel: formatPct(tgrHigh),
  });

  // 6. Exit EV/EBITDA Multiple (±1.5x)
  const multLow = clamp(assumptions.exitMultiple - DRIVER_SD.exitMultiple, 2.0, 45.0);
  const multHigh = clamp(assumptions.exitMultiple + DRIVER_SD.exitMultiple, 2.0, 45.0);
  specs.push({
    driver: 'Exit EV/EBITDA Multiple',
    lowAssumptions: { ...assumptions, exitMultiple: multLow },
    highAssumptions: { ...assumptions, exitMultiple: multHigh },
    lowInputLabel: `${multLow.toFixed(1)}x`,
    highInputLabel: `${multHigh.toFixed(1)}x`,
  });

  const items: TornadoItem[] = specs.map((spec) => {
    const lowSharePrice = evaluateBlendedSharePrice(spec.lowAssumptions);
    const highSharePrice = evaluateBlendedSharePrice(spec.highAssumptions);
    const minPrice = Math.min(lowSharePrice, highSharePrice);
    const maxPrice = Math.max(lowSharePrice, highSharePrice);
    const spread = maxPrice - minPrice;

    return {
      driver: spec.driver,
      lowInputLabel: spec.lowInputLabel,
      highInputLabel: spec.highInputLabel,
      lowSharePrice,
      highSharePrice,
      minPrice,
      maxPrice,
      basePrice,
      spread,
    };
  });

  items.sort((a, b) => b.spread - a.spread);
  return items;
}

export function runMonteCarloSimulation(
  assumptions: ModelAssumptions,
  options: MonteCarloOptions = {}
): MonteCarloOutput {
  const iterations = Math.max(10, Math.floor(options.iterations ?? 5000));
  const seed = Math.floor(options.seed ?? 42);

  const uniform = createMulberry32(seed);
  const randNormal = createNormalSampler(uniform);

  const baseWacc = computeWaccBreakdown(assumptions).effectiveWacc;
  const basePrice = evaluateBlendedSharePrice(assumptions);
  const scaledCurrentPrice =
    assumptions.currentSharePrice * computeEffectiveFxScale(assumptions);

  const prices = new Float64Array(iterations);
  const simAssumptions: ModelAssumptions = { ...assumptions };

  let sum = 0;
  let aboveCurrentCount = 0;

  for (let i = 0; i < iterations; i++) {
    const sampledRevGrowth = clamp(
      assumptions.revenueGrowth + randNormal() * DRIVER_SD.revenueGrowth,
      -0.4,
      0.85
    );
    const sampledGrossMargin = clamp(
      assumptions.grossMargin + randNormal() * DRIVER_SD.grossMargin,
      0.05,
      0.96
    );
    const sampledOpexPct = clamp(
      assumptions.opexPct + randNormal() * DRIVER_SD.opexPct,
      0.03,
      0.92
    );
    const sampledWacc = clamp(
      baseWacc + randNormal() * DRIVER_SD.wacc,
      0.03,
      0.35
    );
    const sampledTgr = clamp(
      assumptions.terminalGrowthRate + randNormal() * DRIVER_SD.terminalGrowthRate,
      -0.01,
      Math.min(0.08, sampledWacc - 0.01)
    );
    const sampledExitMult = clamp(
      assumptions.exitMultiple + randNormal() * DRIVER_SD.exitMultiple,
      2.0,
      45.0
    );

    simAssumptions.revenueGrowth = sampledRevGrowth;
    simAssumptions.grossMargin = sampledGrossMargin;
    simAssumptions.opexPct = sampledOpexPct;
    simAssumptions.waccOverride = sampledWacc;
    simAssumptions.terminalGrowthRate = sampledTgr;
    simAssumptions.exitMultiple = sampledExitMult;

    const price = evaluateBlendedSharePrice(simAssumptions);
    prices[i] = price;
    sum += price;
    if (price > scaledCurrentPrice) {
      aboveCurrentCount++;
    }
  }

  const mean = sum / iterations;
  let varianceSum = 0;
  for (let i = 0; i < iterations; i++) {
    const diff = prices[i] - mean;
    varianceSum += diff * diff;
  }
  const stdDev = Math.sqrt(varianceSum / iterations);

  const sorted = new Float64Array(prices);
  sorted.sort();

  const min = sorted[0];
  const max = sorted[iterations - 1];
  const p10 = computePercentile(sorted, 0.1);
  const p25 = computePercentile(sorted, 0.25);
  const p50 = computePercentile(sorted, 0.5);
  const p75 = computePercentile(sorted, 0.75);
  const p90 = computePercentile(sorted, 0.9);

  const numBins = 24;
  const span = max - min > 1e-6 ? max - min : 1.0;
  const binWidth = span / numBins;
  const counts = new Int32Array(numBins);

  for (let i = 0; i < iterations; i++) {
    const rawBin = Math.floor((prices[i] - min) / binWidth);
    const idx = rawBin < 0 ? 0 : rawBin >= numBins ? numBins - 1 : rawBin;
    counts[idx]++;
  }

  const histogram: MonteCarloBin[] = [];
  for (let b = 0; b < numBins; b++) {
    const binStart = min + b * binWidth;
    const binEnd = b === numBins - 1 ? max : min + (b + 1) * binWidth;
    const binMid = 0.5 * (binStart + binEnd);
    const count = counts[b];
    histogram.push({
      binStart,
      binEnd,
      binMid,
      binLabel: formatBinLabel(binMid, assumptions.currency),
      count,
      frequency: count / iterations,
      inInterdecileRange: binEnd >= p10 && binStart <= p90,
    });
  }

  const tornado = buildTornadoAnalysis(assumptions, baseWacc, basePrice);

  return {
    iterations,
    seed,
    p10,
    p25,
    p50,
    p75,
    p90,
    mean,
    stdDev,
    min,
    max,
    probAboveCurrentPrice: aboveCurrentCount / iterations,
    histogram,
    tornado,
  };
}
