import { readFileSync } from 'node:fs';
import { mkdir, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { aggregatePetitionSources, PETITIONS_DATASET_ID, PETITIONS_HEADERS, petitionPublicationMonth, validatePetitionMonths } from '../src/lib/petitions';
import type { PetitionSnapshot } from '../src/types/petitions';
import { parseOfficialCsv, readRefreshIndex, stageOfficialDataset, type OfficialResource, type RefreshIndex } from './officialData';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export function latestPetitionResources(resources: OfficialResource[], currentMonth = new Date().toISOString().slice(0, 7)): OfficialResource[] {
  const dated = resources.map((resource) => ({ resource, month: petitionPublicationMonth(resource.file_name) })).filter((entry): entry is { resource: OfficialResource; month: string } => Boolean(entry.month && entry.month < currentMonth)).sort((a, b) => b.month.localeCompare(a.month)).slice(0, 6);
  validatePetitionMonths(dated.map((entry) => entry.month));
  return dated.map((entry) => entry.resource);
}

function withPublicationMonths(source: RefreshIndex): RefreshIndex {
  const resources = source.resources.map((resource) => {
    const period = petitionPublicationMonth(resource.resourceName);
    if (!period || (resource.period && resource.period !== period)) throw new Error('Petition source publication month is inconsistent');
    return { ...resource, period };
  });
  validatePetitionMonths(resources.map((resource) => resource.period));
  return { ...source, resources };
}

export async function buildPetitionCategories(refresh = false): Promise<PetitionSnapshot> {
  const rawDir = path.join(root, 'data/raw/petition-categories');
  const staged = refresh
    ? await stageOfficialDataset(rawDir, PETITIONS_DATASET_ID, PETITIONS_HEADERS, latestPetitionResources)
    : await readRefreshIndex(rawDir);
  if (!staged) throw new Error('No staged petition source. Run with --refresh first.');
  if (staged.datasetPage !== `https://data.taipei/dataset/detail?id=${PETITIONS_DATASET_ID}`) throw new Error('Unexpected petition source identity');
  const source = withPublicationMonths(staged);
  function* inputSources() {
    for (const resource of source.resources) {
      const parsed = parseOfficialCsv(readFileSync(path.join(rawDir, resource.fileName)), PETITIONS_HEADERS, resource.encoding);
      if (parsed.rows.length !== resource.rowCount) throw new Error('Petition source row-count mismatch');
      yield { month: resource.period!, rows: parsed.rows };
    }
  }
  const aggregates = aggregatePetitionSources(inputSources());
  const snapshot: PetitionSnapshot = { schemaVersion: 1, datasetId: PETITIONS_DATASET_ID, generatedAt: new Date().toISOString(), source, ...aggregates };
  // Retain explicit ROC-derived publication periods in the private reproducibility index too.
  await writeFile(path.join(rawDir, 'refresh-staged/index.json.tmp'), `${JSON.stringify(source, null, 2)}\n`);
  await rename(path.join(rawDir, 'refresh-staged/index.json.tmp'), path.join(rawDir, 'refresh-staged/index.json'));
  const output = path.join(root, 'public/data/petition-categories.json');
  await mkdir(path.dirname(output), { recursive: true });
  await writeFile(`${output}.tmp`, `${JSON.stringify(snapshot)}\n`);
  await rename(`${output}.tmp`, output);
  console.log(`Petition categories: ${aggregates.quality.inputRows} recorded rows, ${aggregates.cells.length} aggregate cells, ${aggregates.months.join(', ')}`);
  return snapshot;
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  buildPetitionCategories(process.argv.includes('--refresh')).catch((error) => { console.error(error); process.exitCode = 1; });
}
