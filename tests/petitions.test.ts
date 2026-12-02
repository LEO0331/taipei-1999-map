import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { aggregatePetitionSources, filterPetitionCells, PETITIONS_DATASET_ID, petitionDateMonth, petitionPublicationMonth, summarizePetitionCells, validatePetitionMonths } from '../src/lib/petitions';
import type { PetitionSnapshot } from '../src/types/petitions';
import { latestPetitionResources } from '../scripts/buildPetitionCategories';
import type { OfficialResource } from '../scripts/officialData';

const months = ['2026-05', '2026-06', '2026-07', '2026-08', '2026-09', '2026-10'];
const row = (id: string, month = '2026-05', closed = true) => ({
  案件編號: id, 案件主類別: '道路、山坡地、路樹及路燈', 案件次類別: '道路養護', 受理機關: '工務局', 受理科室: '測試科室',
  受理日期: `${month.replace('-', '')}01T010203`, 送達日期: `${month.replace('-', '')}01T020304`, 結案日期: closed ? `${month.replace('-', '')}02T030405` : ''
});
const fixtures = () => months.map((month, index) => ({ month, rows: [row(`private-id-${index}`, month)] }));
const resource = (name: string): OfficialResource => ({ rid: name, name, file_name: `${name}.csv`, url: '/unused', size: 1, last_modified: '2026-11-09 10:43:13' });

describe('petition publication cohorts and aggregate-only statistics', () => {
  it('derives publication months from exact ROC cohort names and validates unique contiguous coverage', () => {
    expect(petitionPublicationMonth('１１５１０案件類別趨勢明細表.csv')).toBe('2026-10');
    expect(petitionPublicationMonth('11513案件類別趨勢明細表.csv')).toBeUndefined();
    expect(petitionPublicationMonth('任意11510資料.csv')).toBeUndefined();
    expect(validatePetitionMonths([...months].reverse())).toEqual(months);
    expect(() => validatePetitionMonths([...months.slice(0, 5), '2026-11'])).toThrow('contiguous');
    expect(() => validatePetitionMonths([...months.slice(0, 5), '2026-09'])).toThrow('unique');
  });

  it('selects the latest six source cohorts by period rather than catalogue order or modification time', () => {
    const selected = latestPetitionResources(['11508', '11504', '11510', '11507', '11505', '11509', '11506', '11512'].map((period) => resource(`${period}案件類別趨勢明細表`)), '2026-12');
    expect(selected.map((entry) => petitionPublicationMonth(entry.file_name))).toEqual([...months].reverse());
    expect(() => latestPetitionResources(['11504', '11505', '11506', '11508', '11509', '11510'].map((period) => resource(`${period}案件類別趨勢明細表`)), '2026-12')).toThrow('contiguous');
  });

  it('validates Gregorian calendar timestamps without date rollover or coercing invalid times', () => {
    expect(petitionDateMonth('20240229T235959')).toBe('2024-02');
    expect(() => petitionDateMonth('20260229T120000')).toThrow('calendar');
    expect(() => petitionDateMonth('20261031T240000')).toThrow('calendar');
    expect(() => petitionDateMonth('20261001T126000')).toThrow('calendar');
    expect(() => petitionDateMonth('2026-10-01')).toThrow('format');
  });

  it('retains publication cohorts when receipt or closure timestamps cross month boundaries', () => {
    const sources = fixtures();
    sources[0].rows = [row('private-cross-month', '2026-04', false), { ...row('private-next-month', '2026-05'), 結案日期: '20260603T120000' }];
    const result = aggregatePetitionSources(sources);
    expect(result.quality).toEqual({ inputRows: 7, duplicateRows: 0, outsideReceiptMonth: 1, missingClosureDates: 1 });
    expect(result.cells.find((cell) => cell.month === '2026-05')).toMatchObject({ count: 2, missingClosureDates: 1 });
    expect(JSON.stringify(result)).not.toContain('private-');
    expect(JSON.stringify(result)).not.toContain('20260603');
    expect(JSON.stringify(result)).not.toContain('測試科室');
  });

  it('fails closed on repeated identifiers within a source or across source cohorts', () => {
    const within = fixtures();
    within[0].rows.push({ ...within[0].rows[0] });
    expect(() => aggregatePetitionSources(within)).toThrow('Duplicate petition identifier');
    const across = fixtures();
    across[1].rows[0].案件編號 = across[0].rows[0].案件編號;
    across[1].rows[0].案件次類別 = '另一類別';
    expect(() => aggregatePetitionSources(across)).toThrow('Duplicate petition identifier');
  });

  it('refuses missing dimensions, invalid delivery dates and malformed nonempty closure dates', () => {
    for (const patch of [{ 受理機關: '' }, { 送達日期: '' }, { 結案日期: '未結案' }]) {
      const sources = fixtures();
      Object.assign(sources[0].rows[0], patch);
      expect(() => aggregatePetitionSources(sources)).toThrow();
    }
  });

  it('applies combined filters to every summary and keeps missing closure distinct from recorded closure', () => {
    const sources = fixtures();
    sources[0].rows.push({ ...row('private-another-agency', '2026-05', false), 受理機關: '教育局', 案件次類別: '教育事務' });
    const { cells } = aggregatePetitionSources(sources);
    const filtered = filterPetitionCells(cells, { month: '2026-05', mainCategory: '道路、山坡地、路樹及路燈', subcategory: '教育事務', agency: '教育局' });
    expect(summarizePetitionCells(filtered)).toEqual({ count: 1, missingClosureDates: 1, recordedClosureDates: 0, agencyCount: 1, byMonth: [{ label: '2026-05', value: 1 }], byCategory: [{ label: '道路、山坡地、路樹及路燈', value: 1 }], byAgency: [{ label: '教育局', value: 1 }] });
    expect(summarizePetitionCells(filterPetitionCells(cells, { month: '', mainCategory: '', subcategory: '', agency: '' })).count).toBe(7);
    expect(summarizePetitionCells([])).toMatchObject({ count: 0, recordedClosureDates: 0, missingClosureDates: 0, agencyCount: 0 });
  });

  it('ships six provenance-backed official cohorts with aggregate allowlisted fields only', () => {
    const snapshot = JSON.parse(readFileSync('public/data/petition-categories.json', 'utf8')) as PetitionSnapshot;
    expect(snapshot).toMatchObject({ schemaVersion: 1, datasetId: PETITIONS_DATASET_ID, months, quality: { inputRows: 265350, duplicateRows: 0, outsideReceiptMonth: 3696, missingClosureDates: 22225 } });
    expect(snapshot.source.resources.map((entry) => entry.period).sort()).toEqual(months);
    expect(snapshot.source.resources.reduce((sum, entry) => sum + entry.rowCount, 0)).toBe(snapshot.quality.inputRows);
    expect(summarizePetitionCells(snapshot.cells)).toMatchObject({ count: 265350, missingClosureDates: 22225, recordedClosureDates: 243125, agencyCount: 148 });
    for (const cell of snapshot.cells) expect(Object.keys(cell).sort()).toEqual(['agency', 'count', 'mainCategory', 'missingClosureDates', 'month', 'subcategory']);
    const serialized = JSON.stringify(snapshot);
    for (const privateKey of ['案件編號', '受理科室', '受理日期', '送達日期', '結案日期']) expect(serialized).not.toContain(privateKey);
    expect(serialized).not.toMatch(/\d{8}T\d{6}/);
  });
});
