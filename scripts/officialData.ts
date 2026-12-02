import { createHash } from 'node:crypto';
import { mkdir, readFile, readdir, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import Papa from 'papaparse';

const ORIGIN = 'https://data.taipei';
const UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
export type OfficialResource = { rid: string; name: string; file_name: string; url: string; size: number; encoding?: string; last_modified: string };
export type StagedResource = { id: string; resourceName: string; fileName: string; url: string; downloadedAt: string; publishedAt: string; sha256: string; bytes: number; rowCount: number; encoding: string; period?: string };
export type RefreshIndex = { generatedAt: string; datasetPage: string; resources: StagedResource[] };

export function resourceMonth(fileName: string): string | undefined {
  const match = fileName.match(/(20\d{2})(0[1-9]|1[0-2])(?!\d)/);
  return match ? `${match[1]}-${match[2]}` : undefined;
}

function officialUrl(value: string): URL {
  const url = new URL(value, ORIGIN);
  if (url.origin !== ORIGIN || url.protocol !== 'https:' || url.username || url.password) throw new Error('Only credential-free HTTPS data.taipei URLs are allowed');
  return url;
}

export async function fetchOfficial(value: string): Promise<Response> {
  let url = officialUrl(value);
  for (let redirects = 0; ; redirects++) {
    const response = await fetch(url, { redirect: 'manual', signal: AbortSignal.timeout(60000) });
    if (response.ok) return response;
    await response.body?.cancel();
    if (![301, 302, 303, 307, 308].includes(response.status) || redirects >= 5) throw new Error(`Official download failed: HTTP ${response.status}`);
    const location = response.headers.get('location');
    if (!location) throw new Error('Official redirect missing location');
    url = officialUrl(new URL(location, url).href);
  }
}

export function parseOfficialCsv(bytes: Buffer, headers: string[], encoding = 'utf-8'): { text: string; rows: Record<string, string>[] } {
  const text = new TextDecoder(encoding, { fatal: true }).decode(bytes).replace(/^\uFEFF/, '');
  const parsed = Papa.parse<Record<string, string>>(text, { header: true, skipEmptyLines: 'greedy', transformHeader: (key) => key.trim() });
  if (parsed.errors.length || !parsed.data.length || headers.some((key) => !parsed.meta.fields?.includes(key))) throw new Error('Official CSV has missing columns, parse errors or no records');
  return { text, rows: parsed.data };
}

export async function stageOfficialDataset(rawDir: string, datasetId: string, headers: string[], select: (resources: OfficialResource[]) => OfficialResource[] = (resources) => resources): Promise<RefreshIndex> {
  if (!UUID.test(datasetId)) throw new Error('Invalid dataset UUID');
  const catalogue = await (await fetchOfficial(`/api/frontstage/tpeod/dataset.view?id=${datasetId}`)).json();
  const resources = select(catalogue.payload.resources as OfficialResource[]);
  if (!resources.length) throw new Error('Official catalogue contains no selected resources');
  const generatedAt = new Date().toISOString();
  const next: RefreshIndex = { generatedAt, datasetPage: `${ORIGIN}/dataset/detail?id=${datasetId}`, resources: [] };
  const stage = path.join(rawDir, 'refresh-staged');
  await mkdir(stage, { recursive: true });
  for (const resource of resources) {
    if (!UUID.test(resource.rid)) throw new Error('Invalid resource UUID');
    const url = officialUrl(resource.url).href;
    const bytes = Buffer.from(await (await fetchOfficial(url)).arrayBuffer());
    if (!Number.isSafeInteger(Number(resource.size)) || bytes.length !== Number(resource.size)) throw new Error(`Official byte-size mismatch: ${resource.rid}`);
    const encoding = resource.encoding || 'utf-8';
    const { rows } = parseOfficialCsv(bytes, headers, encoding);
    const sha256 = createHash('sha256').update(bytes).digest('hex');
    const fileName = `refresh-staged/${resource.rid}-${sha256}.csv`;
    await writeFile(path.join(rawDir, fileName), bytes);
    const period = resourceMonth(resource.file_name);
    next.resources.push({ id: resource.rid, resourceName: resource.name, fileName, url, downloadedAt: generatedAt, publishedAt: resource.last_modified, sha256, bytes: bytes.length, rowCount: rows.length, encoding, ...(period ? { period } : {}) });
    console.log(`Validated ${resource.name}: ${rows.length} rows, ${bytes.length} bytes`);
  }
  await writeFile(path.join(stage, 'index.json.tmp'), `${JSON.stringify(next, null, 2)}\n`);
  await rename(path.join(stage, 'index.json.tmp'), path.join(stage, 'index.json'));
  return next;
}

export async function readRefreshIndex(rawDir: string): Promise<RefreshIndex | undefined> {
  let index: RefreshIndex;
  try { index = JSON.parse(await readFile(path.join(rawDir, 'refresh-staged/index.json'), 'utf8')); }
  catch (error) { if ((error as NodeJS.ErrnoException).code === 'ENOENT') return undefined; throw error; }
  if (!index.resources?.length) throw new Error('Empty refresh index');
  for (const resource of index.resources) {
    if (!/^refresh-staged\/[0-9a-f-]{36}-[0-9a-f]{64}\.csv$/i.test(resource.fileName)) throw new Error('Invalid staged CSV path');
    const bytes = await readFile(path.join(rawDir, resource.fileName));
    if (bytes.length !== resource.bytes || createHash('sha256').update(bytes).digest('hex') !== resource.sha256) throw new Error('Staged official resource integrity mismatch');
  }
  return index;
}

/** Whole replacement datasets never union stale uploads with the current official release. */
export async function conversionFiles(rawDir: string, retainHistory = false): Promise<{ files: string[]; refresh?: RefreshIndex }> {
  const refresh = await readRefreshIndex(rawDir);
  const retained = (await readdir(rawDir)).filter((file) => file.toLowerCase().endsWith('.csv')).sort();
  return { files: refresh ? [...refresh.resources.map((entry) => entry.fileName), ...(retainHistory ? retained : [])] : retained, refresh };
}
