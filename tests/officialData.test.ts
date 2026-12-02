import { afterEach, describe, expect, it, vi } from 'vitest';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { conversionFiles, fetchOfficial, parseOfficialCsv, resourceMonth, stageOfficialDataset } from '../scripts/officialData';
import { latestMonths } from '../scripts/refreshExistingData';

const dirs: string[] = [];
afterEach(async () => {
  vi.unstubAllGlobals();
  await Promise.all(dirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })));
});
async function fixture() {
  const parent = path.resolve('node_modules/.tmp');
  await mkdir(parent, { recursive: true });
  const dir = await mkdtemp(path.join(parent, 'official-'));
  dirs.push(dir);
  return dir;
}
const datasetId = '49802349-ad4e-4551-be78-668e247f4d16';
const csv = '工程名稱,停工日期\n工程甲,1151101\n';
const resource = { rid: '4d5627ca-17ac-4da9-9464-9e72cef1ee4a', name: '停復工', file_name: 'current.csv', url: '/download', size: Buffer.byteLength(csv), encoding: 'utf-8', last_modified: '2026-11-16 11:34:06' };

describe('official source refresh', () => {
  it('requires six unique contiguous completed calendar months', () => {
    const months = [5, 6, 7, 8, 9, 10].map((month) => ({ ...resource, file_name: `OPEN1999_2026${String(month).padStart(2, '0')}.csv` }));
    const current = { ...resource, file_name: 'OPEN1999_202611.csv' };
    const future = { ...resource, file_name: 'OPEN1999_202612.csv' };
    expect(latestMonths([...months, current, future], '2026-11').map((entry) => resourceMonth(entry.file_name))).toEqual(['2026-10', '2026-09', '2026-08', '2026-07', '2026-06', '2026-05']);
    expect(() => latestMonths([...months, months[5]], '2026-11')).toThrow('unique and contiguous');
    expect(() => latestMonths([...months.slice(1), { ...resource, file_name: 'OPEN1999_202604.csv' }], '2026-11')).toThrow('unique and contiguous');
    expect(resourceMonth('OPEN1999_202600.csv')).toBeUndefined();
    expect(resourceMonth('OPEN1999_202613.csv')).toBeUndefined();
  });
  it('replaces an old upload rather than resurrecting removed rows and verifies retained hashes', async () => {
    const dir = await fixture();
    await writeFile(path.join(dir, 'legacy.csv'), 'removed row');
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(Response.json({ payload: { resources: [resource] } })).mockResolvedValueOnce(new Response(csv)));
    const index = await stageOfficialDataset(dir, datasetId, ['工程名稱', '停工日期']);
    const replacement = await conversionFiles(dir);
    expect(replacement.files).toEqual([index.resources[0].fileName]);
    expect(index.resources[0].rowCount).toBe(1);
    expect((await conversionFiles(dir, true)).files).toEqual([index.resources[0].fileName, 'legacy.csv']);
    await writeFile(path.join(dir, index.resources[0].fileName), 'tampered');
    await expect(conversionFiles(dir)).rejects.toThrow('integrity mismatch');
  });

  it.each([
    [resource, 'bad header\nrow\n', 'byte-size mismatch'],
    [{ ...resource, size: Buffer.byteLength('bad header\nrow\n') }, 'bad header\nrow\n', 'missing columns']
  ])('preserves the previous selection when download validation fails', async (entry, body, reason) => {
    const dir = await fixture();
    await mkdir(path.join(dir, 'refresh-staged'));
    const previous = '{"resources":[]}';
    await writeFile(path.join(dir, 'refresh-staged/index.json'), previous);
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(Response.json({ payload: { resources: [entry] } })).mockResolvedValueOnce(new Response(body)));
    await expect(stageOfficialDataset(dir, datasetId, ['工程名稱', '停工日期'])).rejects.toThrow(reason);
    expect(await readFile(path.join(dir, 'refresh-staged/index.json'), 'utf8')).toBe(previous);
  });

  it('rejects external redirects and malformed CSV rows', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: 302, headers: { location: 'https://example.com/data.csv' } })));
    await expect(fetchOfficial('/download')).rejects.toThrow('data.taipei');
    expect(() => parseOfficialCsv(Buffer.from('a,b\n1,2,3\n'), ['a', 'b'])).toThrow('parse errors');
  });
});
