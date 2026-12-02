import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import Papa from 'papaparse';
import {
  aggregateByCategory,
  aggregateByDistrict,
  aggregateByHotspot,
  aggregateByTime,
  buildConversionReport,
  buildOpen1999Record,
  deduplicateRecords
} from '../src/lib/open1999';
import type { Open1999Record } from '../src/types/open1999';
import { conversionFiles } from './officialData';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const rawDir = path.join(root, 'data/raw/open1999');
const publicDataDir = path.join(root, 'public/data');
const publicRecordLimit = Number(process.env.OPEN1999_PUBLIC_RECORD_LIMIT ?? '150000');

async function main(): Promise<void> {
  await mkdir(rawDir, { recursive: true });
  await mkdir(publicDataDir, { recursive: true });

  const { files, refresh } = await conversionFiles(rawDir, true);
  const refreshedMonths = new Set(refresh?.resources.map((resource) => resource.period));
  const records: Open1999Record[] = [];
  let inputRecords = 0;
  let skippedRecords = 0;

  for (const file of files) {
    const content = await readCsvText(path.join(rawDir, file));
    const parsed = Papa.parse<Record<string, unknown>>(content, {
      header: true,
      skipEmptyLines: true,
      transformHeader: (header) => header.trim().replace(/^\uFEFF/, '')
    });
    inputRecords += parsed.data.length;
    parsed.data.forEach((row, index) => {
      try {
        const record = buildOpen1999Record(row, file, index);
        if (record && !file.startsWith('refresh-staged/') && refreshedMonths.has(record.createdAt.slice(0, 7))) return;
        if (record) records.push(record);
        else skippedRecords += 1;
      } catch {
        skippedRecords += 1;
      }
    });
  }

  const deduplicatedRecords = deduplicateRecords(records);
  const duplicateRecords = records.length - deduplicatedRecords.length;
  const publicRecords = deduplicatedRecords
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, publicRecordLimit > 0 ? publicRecordLimit : undefined)
    .map(({ originalAddress: _originalAddress, ...record }) => record);
  const report = buildConversionReport(publicRecords, files, inputRecords, skippedRecords + duplicateRecords);
  report.notes.push(
    `Raw CSV rows retained locally under data/raw/open1999. Public JSON contains ${publicRecords.length.toLocaleString()} sanitized latest records for mobile performance.`,
    `Removed ${duplicateRecords.toLocaleString()} duplicate case ID record(s) before publishing.`
  );
  await writeJson('open1999-records.json', publicRecords);
  await writeJson('open1999-district-summary.json', aggregateByDistrict(publicRecords));
  await writeJson('open1999-category-summary.json', aggregateByCategory(publicRecords));
  await writeJson('open1999-hotspots.json', aggregateByHotspot(publicRecords));
  await writeJson('open1999-time-summary.json', aggregateByTime(publicRecords));
  let previousReport: Record<string, unknown> = {};
  try { previousReport = JSON.parse(await readFile(path.join(publicDataDir, 'conversion-report.json'), 'utf8')); }
  catch (error) { if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error; }
  await writeJson('conversion-report.json', { ...previousReport, ...report });

  console.log(`Converted ${publicRecords.length}/${inputRecords} records from ${files.length} CSV file(s).`);
  if (skippedRecords) console.log(`Skipped ${skippedRecords} incomplete or unsupported row(s).`);
}

async function readCsvText(filePath: string): Promise<string> {
  const buffer = await readFile(filePath);
  const utf8 = buffer.toString('utf8').replace(/^\uFEFF/, '');
  if (!utf8.includes('案件編號') && typeof TextDecoder !== 'undefined') {
    try {
      return new TextDecoder('big5').decode(buffer);
    } catch {
      return utf8;
    }
  }
  return utf8;
}

async function writeJson(fileName: string, value: unknown): Promise<void> {
  await writeFile(path.join(publicDataDir, fileName), `${JSON.stringify(value, null, 2)}\n`, 'utf8');
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
