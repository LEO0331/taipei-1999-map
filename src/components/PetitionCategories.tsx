import { useMemo, useState } from 'react';
import { useDataFile } from '../hooks/useStaticData';
import { formatMonth, type Language } from '../lib/i18n';
import { filterPetitionCells, summarizePetitionCells } from '../lib/petitions';
import type { PetitionSnapshot } from '../types/petitions';
import { DataLoading } from './DataLoading';
import { StatisticBars, StatisticCards, StatisticSource } from './StatisticsViews';

const copy = {
  zh: { title: '陳情類別分析', description: '依官方發布月份檢視陳情主類別、次類別與受理機關的彙整紀錄。', notice: '發布月份是官方檔案所屬月份，不等於受理月份。每個檔案可能包含前後月份受理的案件；數值是發布檔案中的紀錄數，不是當月受理總數。', missingNotice: '「未記載結案日期」只表示來源欄位缺值，不代表目前尚未結案。陳情與1999派工可能重疊，不合併計數，也不推論機關處理成效。', privacy: '僅提供類別與機關彙整數；不公開案件編號、科室或精確日期。官方類別與機關名稱保留中文。', month: '發布月份', main: '主類別', sub: '次類別', agency: '受理機關', all: '全部', count: '發布紀錄數', recorded: '有記載結案日期', missing: '未記載結案日期', agencies: '受理機關數', trend: '各發布月份紀錄數', categories: '主類別紀錄數', agencyChart: '受理機關紀錄數（前10項）', directory: '彙整資料表', previous: '上一頁', next: '下一頁', noData: '沒有符合條件的資料。', invalid: '陳情資料格式不符，請重新整理或重試。', coverage: '發布月份範圍' },
  en: { title: 'Petition categories', description: 'Explore recorded petition categories and receiving agencies by official publication month.', notice: 'Publication month identifies the official file, not the receipt month. Files can contain cases received in adjacent months; these counts describe published records, not complete monthly receipts.', missingNotice: 'A missing recorded closure date does not mean a case remains open today. Petitions can overlap 1999 dispatch records; counts are kept separate and do not measure agency performance.', privacy: 'Only category/agency aggregates are published; case identifiers, departments and exact dates are excluded. Official category and agency names remain in Chinese.', month: 'Publication month', main: 'Main category', sub: 'Subcategory', agency: 'Receiving agency', all: 'All', count: 'Published records', recorded: 'Recorded closure date', missing: 'Missing closure date', agencies: 'Receiving agencies', trend: 'Records by publication month', categories: 'Records by main category', agencyChart: 'Records by receiving agency (top 10)', directory: 'Aggregate table', previous: 'Previous', next: 'Next', noData: 'No matching data.', invalid: 'Petition data has an unsupported format. Refresh or retry.', coverage: 'Publication coverage' }
};

export default function PetitionCategories({ language }: { language: Language }) {
  const data = useDataFile<PetitionSnapshot>('petition-categories.json');
  const [filters, setFilters] = useState({ month: '', mainCategory: '', subcategory: '', agency: '' });
  const [page, setPage] = useState(0);
  const t = copy[language];
  const snapshot = data.value;
  const valid = snapshot?.schemaVersion === 1 && Array.isArray(snapshot.cells) && Array.isArray(snapshot.months) && snapshot.source?.resources?.length;
  const cells = valid ? snapshot.cells : [];
  const selected = useMemo(() => filterPetitionCells(cells, filters), [cells, filters]);
  const summary = useMemo(() => summarizePetitionCells(selected), [selected]);
  const trend = valid && selected.length ? snapshot.months.filter((month) => !filters.month || month === filters.month).map((month) => ({ label: formatMonth(month, language), value: summary.byMonth.find((row) => row.label === month)?.value ?? 0 })) : [];
  const options = useMemo(() => ({
    mainCategory: [...new Set(cells.map((cell) => cell.mainCategory))].sort(),
    subcategory: [...new Set(cells.filter((cell) => !filters.mainCategory || cell.mainCategory === filters.mainCategory).map((cell) => cell.subcategory))].sort(),
    agency: [...new Set(cells.map((cell) => cell.agency))].sort()
  }), [cells, filters.mainCategory]);
  const update = (key: keyof typeof filters, value: string) => { setFilters((current) => ({ ...current, [key]: value, ...(key === 'mainCategory' ? { subcategory: '' } : {}) })); setPage(0); };
  const format = (value: number) => value.toLocaleString(language === 'zh' ? 'zh-TW' : 'en-US');
  const visiblePage = Math.min(page, Math.max(0, Math.ceil(selected.length / 30) - 1));
  const rows = selected.slice(visiblePage * 30, (visiblePage + 1) * 30);
  const publishedAt = snapshot?.source?.resources?.map((source) => source.publishedAt).sort().at(-1) ?? '';
  return <>
    <section className="section-heading"><div><h2>{t.title}</h2><p>{t.description}</p></div>{valid && <span>{t.coverage}: {formatMonth(snapshot.months[0], language)} – {formatMonth(snapshot.months.at(-1), language)}</span>}</section>
    <DataLoading {...data} language={language} />
    {snapshot && !valid && <p role="alert">{t.invalid}</p>}
    {valid && <>
      <section className="notice-band"><strong>{t.notice}</strong><span>{t.missingNotice}</span><span>{t.privacy}</span></section>
      <section className="filters statistics-filters" aria-label={t.title}>
        <label>{t.month}<select value={filters.month} onChange={(event) => update('month', event.target.value)}><option value="">{t.all}</option>{snapshot.months.map((month) => <option value={month} key={month}>{formatMonth(month, language)}</option>)}</select></label>
        <label>{t.main}<select value={filters.mainCategory} onChange={(event) => update('mainCategory', event.target.value)}><option value="">{t.all}</option>{options.mainCategory.map((value) => <option key={value}>{value}</option>)}</select></label>
        <label>{t.sub}<select value={filters.subcategory} onChange={(event) => update('subcategory', event.target.value)}><option value="">{t.all}</option>{options.subcategory.map((value) => <option key={value}>{value}</option>)}</select></label>
        <label>{t.agency}<select value={filters.agency} onChange={(event) => update('agency', event.target.value)}><option value="">{t.all}</option>{options.agency.map((value) => <option key={value}>{value}</option>)}</select></label>
      </section>
      <StatisticCards cards={[{ label: t.count, value: format(summary.count) }, { label: t.recorded, value: format(summary.recordedClosureDates) }, { label: t.missing, value: format(summary.missingClosureDates) }, { label: t.agencies, value: format(summary.agencyCount) }]} />
      <StatisticBars title={t.trend} rows={trend} language={language} />
      <div className="chart-grid"><StatisticBars title={t.categories} rows={summary.byCategory} language={language} /><StatisticBars title={t.agencyChart} rows={summary.byAgency.slice(0, 10)} language={language} /></div>
      <section className="chart"><h3>{t.directory}</h3><div className="statistics-table"><table><thead><tr><th>{t.month}</th><th>{t.main}</th><th>{t.sub}</th><th>{t.agency}</th><th>{t.count}</th><th>{t.missing}</th></tr></thead><tbody>{rows.map((row) => <tr key={JSON.stringify([row.month, row.mainCategory, row.subcategory, row.agency])}><th scope="row">{formatMonth(row.month, language)}</th><td>{row.mainCategory}</td><td>{row.subcategory}</td><td>{row.agency}</td><td>{format(row.count)}</td><td>{format(row.missingClosureDates)}</td></tr>)}</tbody></table></div>{!selected.length && <p>{t.noData}</p>}<div className="statistics-pagination"><button type="button" disabled={visiblePage === 0} onClick={() => setPage(visiblePage - 1)}>{t.previous}</button><span>{visiblePage + 1} / {Math.max(1, Math.ceil(selected.length / 30))}</span><button type="button" disabled={(visiblePage + 1) * 30 >= selected.length} onClick={() => setPage(visiblePage + 1)}>{t.next}</button></div></section>
      <StatisticSource url={snapshot.source.datasetPage} generatedAt={snapshot.generatedAt} publishedAt={publishedAt} retrievedAt={snapshot.source.generatedAt} language={language} />
    </>}
  </>;
}
