import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import PublicWorksStatistics from '../src/components/PublicWorksStatistics';
import PetitionCategories from '../src/components/PetitionCategories';
import { StatisticBars } from '../src/components/StatisticsViews';
import { useDataFile } from '../src/hooks/useStaticData';

vi.mock('../src/hooks/useStaticData', () => ({ useDataFile: vi.fn() }));
const source = { datasetPage: 'https://data.taipei/dataset/detail?id=test', generatedAt: '2026-12-02T00:00:00Z', resources: [{ publishedAt: '2026-11-24 09:53:04' }] };
beforeEach(() => vi.clearAllMocks());

describe('statistics dashboard presentation', () => {
  it('keeps loading/error states separate from empty statistics', () => {
    vi.mocked(useDataFile).mockReturnValue({ key: 'test', value: undefined, loading: true, retry: vi.fn() });
    expect(renderToStaticMarkup(<PublicWorksStatistics language="zh" />)).toContain('正在載入資料');
    vi.mocked(useDataFile).mockReturnValue({ key: 'test', value: undefined, loading: false, error: 'offline', retry: vi.fn() });
    const html = renderToStaticMarkup(<PublicWorksStatistics language="en" />);
    expect(html).toContain('Retry');
    expect(html).not.toContain('Latest value');
  });
  it('shows the latest inventory observation without summing stock or treating a missing value as zero', () => {
    vi.mocked(useDataFile).mockReturnValue({ key: 'test', loading: false, retry: vi.fn(), value: { schemaVersion: 1, source, generatedAt: '2026-12-02T00:00:00Z', rows: [
      { table: 'd01', item: '路燈總計', period: '2026-08', unit: 'count', value: 177000 },
      { table: 'd01', item: '路燈總計', period: '2026-09', unit: 'count', value: null },
      { table: 'd01', item: '路燈總計', period: '2026-10', unit: 'count', value: 177216 },
      { table: 'd01', item: 'LED燈/合計', period: '2026-10', unit: 'count', value: 174547 }
    ] } });
    const zh = renderToStaticMarkup(<PublicWorksStatistics language="zh" />);
    expect(zh).toContain('<strong>177,216</strong>');
    expect(zh).toContain('2026年10月');
    expect(zh).toContain('<strong>1</strong>');
    expect(zh).not.toContain('174,547');
    expect(zh).toContain('來源更新');
    const en = renderToStaticMarkup(<PublicWorksStatistics language="en" />);
    expect(en).toContain('Streetlight inventory (monthly)');
    expect(en).toContain('Latest value (lights)');
    expect(en).toContain('Source updated');
  });
  it('renders empty and missing observations explicitly', () => {
    expect(renderToStaticMarkup(<StatisticBars title="Example" rows={[]} language="zh" />)).toContain('沒有符合條件');
    const html = renderToStaticMarkup(<StatisticBars title="Example" rows={[{ label: 'Missing', value: null }, { label: 'Zero', value: 0 }]} language="en" />);
    expect(html).toContain('<b>—</b>');
    expect(html).toContain('<b>0</b>');
    expect(html).not.toMatch(/NaN|Infinity/);
  });
  it('renders petition publication cohorts and distinguishes missing closure dates from current case status', () => {
    vi.mocked(useDataFile).mockReturnValue({ key: 'test', loading: false, retry: vi.fn(), value: { schemaVersion: 1, source, generatedAt: '2026-12-02T00:00:00Z', months: ['2026-05', '2026-06', '2026-07', '2026-08', '2026-09', '2026-10'], cells: [
      { month: '2026-05', mainCategory: '環境', subcategory: '清潔', agency: '機關甲', count: 12, missingClosureDates: 2 },
      { month: '2026-10', mainCategory: '工務', subcategory: '道路', agency: '機關乙', count: 8, missingClosureDates: 3 }
    ] } });
    const zh = renderToStaticMarkup(<PetitionCategories language="zh" />);
    expect(zh).toContain('<strong>20</strong>');
    expect(zh).toContain('<strong>15</strong>');
    expect(zh).toContain('<strong>5</strong>');
    expect(zh).toContain('發布月份');
    expect(zh).toContain('不代表目前尚未結案');
    expect(zh).not.toMatch(/案件編號<|caseId|latitude|longitude/);
    const en = renderToStaticMarkup(<PetitionCategories language="en" />);
    expect(en).toContain('Publication month');
    expect(en).toContain('Missing closure date');
    expect(en).toContain('not complete monthly receipts');
    expect(en).toContain('Recorded closure date');
    expect(en).toContain('Receiving agency');
  });
});
