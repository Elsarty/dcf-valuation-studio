import type { ModelAssumptions } from '../engine';
import { generateWorkbookBuffer } from './excelExporter';

function sanitizeToken(value: string): string {
  return value.replace(/[^a-zA-Z0-9_-]+/g, '_').replace(/^_+|_+$/g, '') || 'Model';
}

export function buildDefaultExcelFilename(assumptions: ModelAssumptions): string {
  const ticker = sanitizeToken(assumptions.ticker || assumptions.presetId.toUpperCase());
  const scenario = sanitizeToken(assumptions.scenario);
  return `${ticker}_DCF_3Statement_${scenario}_${assumptions.currency}.xlsx`;
}

export async function downloadLiveExcelWorkbook(
  assumptions: ModelAssumptions,
  filename?: string
): Promise<void> {
  const bytes = await generateWorkbookBuffer(assumptions);
  const targetFilename = filename ?? buildDefaultExcelFilename(assumptions);

  const safeBytes = new Uint8Array(bytes.byteLength);
  safeBytes.set(bytes);

  const blob = new Blob([safeBytes.buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });

  const url = URL.createObjectURL(blob);
  try {
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = targetFilename;
    anchor.style.display = 'none';
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
  } finally {
    window.setTimeout(() => {
      URL.revokeObjectURL(url);
    }, 1500);
  }
}
