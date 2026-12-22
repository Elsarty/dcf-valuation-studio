import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getPresetAssumptions } from '../src/engine/index.js';
import { generateWorkbookBuffer } from '../src/export/index.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const SAMPLES_DIR = path.join(ROOT_DIR, 'samples');

async function main(): Promise<void> {
  await mkdir(SAMPLES_DIR, { recursive: true });

  const targets = [
    {
      filename: 'SaaS_FinTech_DCF_Model_USD.xlsx',
      assumptions: getPresetAssumptions('saas', 'Base', 'USD'),
    },
    {
      filename: 'FMCG_DCF_Model_EGP.xlsx',
      assumptions: getPresetAssumptions('fmcg', 'Base', 'EGP'),
    },
  ] as const;

  for (const target of targets) {
    const buffer = await generateWorkbookBuffer(target.assumptions);
    const outPath = path.join(SAMPLES_DIR, target.filename);
    await writeFile(outPath, buffer);
    console.log(
      `[generate:samples] Wrote ${target.filename} (${buffer.byteLength.toLocaleString()} bytes)`
    );
  }
}

main().catch((err) => {
  console.error('[generate:samples] Failed:', err);
  process.exit(1);
});
