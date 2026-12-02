import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { buildPublicWorksRows, PUBLIC_WORKS_DATASET_ID, PUBLIC_WORKS_HEADERS } from '../src/lib/publicWorks';
import type { PublicWorksSnapshot } from '../src/types/publicWorks';
import { parseOfficialCsv, readRefreshIndex, stageOfficialDataset } from './officialData';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export async function buildPublicWorksStatistics(refresh = false): Promise<PublicWorksSnapshot> {
  const rawDir = path.join(root, 'data/raw/public-works-statistics');
  const source = refresh
    ? await stageOfficialDataset(rawDir, PUBLIC_WORKS_DATASET_ID, PUBLIC_WORKS_HEADERS, (resources) => {
      const selected = resources.filter((resource) => resource.name === 'data');
      if (selected.length !== 1) throw new Error('Expected one current public-works statistics resource');
      return selected;
    })
    : await readRefreshIndex(rawDir);
  if (!source) throw new Error('No staged public-works source. Run with --refresh first.');
  if (source.datasetPage !== `https://data.taipei/dataset/detail?id=${PUBLIC_WORKS_DATASET_ID}` || source.resources.length !== 1) throw new Error('Unexpected public-works source identity');
  const resource = source.resources[0];
  const parsed = parseOfficialCsv(await readFile(path.join(rawDir, resource.fileName)), PUBLIC_WORKS_HEADERS, resource.encoding);
  if (parsed.rows.length !== resource.rowCount) throw new Error('Public-works source row-count mismatch');
  const rows = buildPublicWorksRows(parsed.rows);
  for (const table of ['a05', 'a11', 'd01']) {
    if (!rows.some((row) => row.table === table)) throw new Error(`Missing selected public-works table: ${table}`);
  }
  const snapshot: PublicWorksSnapshot = { schemaVersion: 1, datasetId: PUBLIC_WORKS_DATASET_ID, generatedAt: new Date().toISOString(), source, rows };
  const output = path.join(root, 'public/data/public-works-statistics.json');
  await mkdir(path.dirname(output), { recursive: true });
  await writeFile(`${output}.tmp`, `${JSON.stringify(snapshot)}\n`);
  await rename(`${output}.tmp`, output);
  console.log(`Public-works statistics: ${rows.length} selected observations from ${resource.rowCount} official rows`);
  return snapshot;
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  buildPublicWorksStatistics(process.argv.includes('--refresh')).catch((error) => { console.error(error); process.exitCode = 1; });
}
