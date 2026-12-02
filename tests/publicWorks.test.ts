import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buildPublicWorksRows, filterPublicWorksRows, parsePublicWorksPeriod, PUBLIC_WORKS_DATASET_ID, PUBLIC_WORKS_TABLES } from '../src/lib/publicWorks';
import type { PublicWorksSnapshot, PublicWorksTable } from '../src/types/publicWorks';

const sourceRow = (table: PublicWorksTable, item: string, value: string, period = table === 'a05' ? '114年' : table === 'a11' ? '115年第3季' : '115年10月') => ({
  項次: '1', 表名: PUBLIC_WORKS_TABLES[table], 資料期: period, 項目: item, 統計數值: value
});

describe('curated public-works statistics', () => {
  it('keeps annual, quarterly and monthly ROC periods distinct and validates them', () => {
    expect(parsePublicWorksPeriod('１１４ 年', 'a05')).toBe('2025');
    expect(parsePublicWorksPeriod('115 年第３季', 'a11')).toBe('2026-Q3');
    expect(parsePublicWorksPeriod('115年１月', 'd01')).toBe('2026-01');
    expect(() => parsePublicWorksPeriod('115年13月', 'd01')).toThrow();
    expect(() => parsePublicWorksPeriod('115年第5季', 'a11')).toThrow();
    expect(() => parsePublicWorksPeriod('115年10月', 'a05')).toThrow();
  });

  it('preserves missing observations as null, real zero, decimal precision and series units', () => {
    const rows = buildPublicWorksRows([
      sourceRow('a05', '瀝青路面維護面積(平方公尺)', '1,234.5'),
      sourceRow('a05', '安全島、分界島、緣石等修護(公尺)', '0'),
      sourceRow('d01', '路燈總計', '-'),
      sourceRow('d01', 'LED燈/合計', '0')
    ]);
    expect(rows.find((row) => row.item.startsWith('瀝青'))).toMatchObject({ value: 1234.5, unit: 'm2' });
    expect(rows.find((row) => row.item.startsWith('安全島'))).toMatchObject({ value: 0, unit: 'm' });
    expect(rows.find((row) => row.item === '路燈總計')).toMatchObject({ value: null, unit: 'count' });
    expect(rows.find((row) => row.item === 'LED燈/合計')).toMatchObject({ value: 0, unit: 'count' });
    expect(() => buildPublicWorksRows([sourceRow('d01', '路燈總計', '1,23')])).toThrow('Invalid public-works value');
    expect(() => buildPublicWorksRows([sourceRow('d01', '路燈總計', '未知')])).toThrow('Invalid public-works value');
  });

  it('excludes sidewalk inventories, other works tables, unrelated lights and invalid excavation dimensions', () => {
    expect(buildPublicWorksRows([
      sourceRow('a05', '人行道地磚修護面積(平方公尺)', '1'),
      { 表名: 'a09人行道長度面積', 資料期: '114年', 項目: '人行道長度(公尺)_總計', 統計數值: '2' },
      sourceRow('d01', '鈉光燈/合計', '3'),
      sourceRow('a11', '新案_臺北市', '4'),
      sourceRow('a11', '未審查_總計', '5'),
      sourceRow('a11', '新案_北投區', '6')
    ])).toEqual([{ table: 'a11', period: '2026-Q3', item: '新案_北投區', unit: 'count', value: 6 }]);
  });

  it('deduplicates equal series observations and refuses conflicting revisions', () => {
    const row = sourceRow('d01', '路燈總計', '100');
    expect(buildPublicWorksRows([row, row])).toHaveLength(1);
    expect(() => buildPublicWorksRows([row, { ...row, 統計數值: '101' }])).toThrow('Conflicting public-works');
    expect(() => buildPublicWorksRows([row, { ...row, 統計數值: '-' }])).toThrow('Conflicting public-works');
  });

  it('filters one source series and an inclusive year range without mixing totals or components', () => {
    const rows = buildPublicWorksRows([
      sourceRow('d01', '路燈總計', '100', '114年12月'),
      sourceRow('d01', '路燈總計', '101', '115年1月'),
      sourceRow('d01', 'LED燈/合計', '90', '115年1月'),
      sourceRow('a11', '總計_總計', '200')
    ]);
    expect(filterPublicWorksRows(rows, 'd01', '路燈總計', 2026, 2026)).toEqual([
      { table: 'd01', period: '2026-01', item: '路燈總計', unit: 'count', value: 101 }
    ]);
  });

  it('ships validated official series at their own actual latest periods', () => {
    const snapshot = JSON.parse(readFileSync('public/data/public-works-statistics.json', 'utf8')) as PublicWorksSnapshot;
    expect(snapshot).toMatchObject({ schemaVersion: 1, datasetId: PUBLIC_WORKS_DATASET_ID });
    expect(snapshot.source.resources[0]).toMatchObject({ rowCount: 166602, bytes: 16305316 });
    expect(snapshot.rows).toHaveLength(4540);
    expect(filterPublicWorksRows(snapshot.rows, 'a05', '瀝青路面維護面積(平方公尺)').at(-1)).toMatchObject({ period: '2025', value: 244097 });
    expect(filterPublicWorksRows(snapshot.rows, 'a11', '總計_總計').at(-1)).toMatchObject({ period: '2026-Q3', value: 5367 });
    expect(filterPublicWorksRows(snapshot.rows, 'd01', '路燈總計').at(-1)).toMatchObject({ period: '2026-10', value: 177216 });
    expect(filterPublicWorksRows(snapshot.rows, 'd01', 'LED燈/合計').at(-1)).toMatchObject({ period: '2026-10', value: 174547 });
  });
});
