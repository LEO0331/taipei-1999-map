import { useMemo, useState } from 'react';
import { useDataFile } from '../hooks/useStaticData';
import { formatMonth, formatQuarter, type Language } from '../lib/i18n';
import { filterPublicWorksRows } from '../lib/publicWorks';
import type { PublicWorksSnapshot, PublicWorksTable } from '../types/publicWorks';
import { DataLoading } from './DataLoading';
import { StatisticBars, StatisticCards, StatisticSource } from './StatisticsViews';

const copy = {
  zh: { title: '工務統計', description: '道路養護、道路挖掘案件與路燈存量的官方歷史統計。', table: '主題', item: '統計項目（官方名稱）', from: '起始年度', to: '結束年度', all: '全部', latest: '最近一期數值', latestPeriod: '最近資料期', observations: '資料期數', missing: '缺值期數', trend: '最近 24 期', records: '資料表', period: '資料期', value: '數值', unit: '單位', previous: '上一頁', next: '下一頁', noData: '沒有符合條件的資料。', invalid: '統計資料格式不符，請重新整理或重試。', notice: '每次只顯示一個項目與單位；缺值以「—」顯示。路燈為各期存量，不跨期加總。挖掘總計與各類別、全市與行政區數值可能重疊，不相加，也不直接與1999案件連結。', stock: '路燈為存量快照；不代表故障率或維修成效。', sourceLabels: '項目名稱沿用官方中文。', annual: '道路養護（年）', quarterly: '道路挖掘案件（季）', monthly: '路燈存量（月）' },
  en: { title: 'Public-works statistics', description: 'Historical official statistics on road maintenance, excavation applications and streetlight inventory.', table: 'Topic', item: 'Measure (official label)', from: 'From year', to: 'To year', all: 'All', latest: 'Latest value', latestPeriod: 'Latest period', observations: 'Periods', missing: 'Missing values', trend: 'Latest 24 periods', records: 'Data table', period: 'Period', value: 'Value', unit: 'Unit', previous: 'Previous', next: 'Next', noData: 'No matching data.', invalid: 'Statistics data has an unsupported format. Refresh or retry.', notice: 'One measure and unit at a time; missing values appear as “—”. Streetlights are inventory snapshots and are never summed over time. Excavation totals overlap their categories; city totals overlap districts. These values are not added together or linked to 1999 cases.', stock: 'Streetlights are inventory snapshots, not failure rates or repair outcomes.', sourceLabels: 'Measure names retain the official Chinese labels.', annual: 'Road maintenance (annual)', quarterly: 'Excavation applications (quarterly)', monthly: 'Streetlight inventory (monthly)' }
};
export const publicWorksPeriodLabel = (period: string, language: Language) => period.includes('-Q') ? formatQuarter(period, language) : period.includes('-') ? formatMonth(period, language) : language === 'zh' ? `${period}年` : period;

export default function PublicWorksStatistics({ language }: { language: Language }) {
  const data = useDataFile<PublicWorksSnapshot>('public-works-statistics.json');
  const [table, setTable] = useState<PublicWorksTable>('d01');
  const [item, setItem] = useState('路燈總計');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [page, setPage] = useState(0);
  const t = copy[language];
  const snapshot = data.value;
  const valid = snapshot?.schemaVersion === 1 && Array.isArray(snapshot.rows) && snapshot.source?.resources?.length;
  const rows = valid ? snapshot.rows : [];
  const items = useMemo(() => [...new Set(rows.filter((row) => row.table === table).map((row) => row.item))].sort(), [rows, table]);
  const years = useMemo(() => [...new Set(rows.filter((row) => row.table === table).map((row) => row.period.slice(0, 4)))].sort(), [rows, table]);
  const selected = useMemo(() => filterPublicWorksRows(rows, table, item, from ? Number(from) : undefined, to ? Number(to) : undefined).sort((a, b) => a.period.localeCompare(b.period)), [rows, table, item, from, to]);
  const latest = selected.at(-1);
  const units = { m2: language === 'zh' ? '平方公尺' : 'm²', m: language === 'zh' ? '公尺' : 'm', count: table === 'd01' ? (language === 'zh' ? '盞' : 'lights') : (language === 'zh' ? '件' : 'applications') };
  const unit = latest ? units[latest.unit] : '—';
  const displayValue = (value: number | null | undefined) => value == null ? '—' : value.toLocaleString(language === 'zh' ? 'zh-TW' : 'en-US');
  const visiblePage = Math.min(page, Math.max(0, Math.ceil(selected.length / 24) - 1));
  const pageRows = [...selected].reverse().slice(visiblePage * 24, (visiblePage + 1) * 24);
  const publishedAt = snapshot?.source?.resources?.map((source) => source.publishedAt).sort().at(-1) ?? '';
  return <>
    <section className="section-heading"><div><h2>{t.title}</h2><p>{t.description}</p></div></section>
    <DataLoading {...data} language={language} />
    {snapshot && !valid && <p role="alert">{t.invalid}</p>}
    {valid && <>
      <section className="notice-band"><strong>{t.notice}</strong><span>{t.stock} {t.sourceLabels}</span></section>
      <section className="filters statistics-filters" aria-label={t.title}>
        <label>{t.table}<select value={table} onChange={(event) => { const next = event.target.value as PublicWorksTable; setTable(next); setItem(next === 'd01' ? '路燈總計' : next === 'a11' ? '總計_總計' : '瀝青路面維護面積(平方公尺)'); setFrom(''); setTo(''); setPage(0); }}><option value="d01">{t.monthly}</option><option value="a05">{t.annual}</option><option value="a11">{t.quarterly}</option></select></label>
        <label>{t.item}<select value={item} onChange={(event) => { setItem(event.target.value); setPage(0); }}>{items.map((value) => <option key={value}>{value}</option>)}</select></label>
        <label>{t.from}<select value={from} onChange={(event) => { setFrom(event.target.value); setPage(0); }}><option value="">{t.all}</option>{years.map((value) => <option key={value}>{value}</option>)}</select></label>
        <label>{t.to}<select value={to} onChange={(event) => { setTo(event.target.value); setPage(0); }}><option value="">{t.all}</option>{years.map((value) => <option key={value}>{value}</option>)}</select></label>
      </section>
      <StatisticCards cards={[{ label: `${t.latest} (${unit})`, value: displayValue(latest?.value) }, { label: t.latestPeriod, value: latest ? publicWorksPeriodLabel(latest.period, language) : '—' }, { label: t.observations, value: displayValue(selected.length) }, { label: t.missing, value: displayValue(selected.filter((row) => row.value === null).length) }]} />
      <StatisticBars title={`${t.trend} · ${item} (${unit})`} rows={selected.slice(-24).map((row) => ({ label: publicWorksPeriodLabel(row.period, language), value: row.value }))} language={language} />
      <section className="chart"><h3>{t.records} · {item}</h3><div className="statistics-table"><table><thead><tr><th>{t.period}</th><th>{t.value}</th><th>{t.unit}</th></tr></thead><tbody>{pageRows.map((row) => <tr key={row.period}><th scope="row">{publicWorksPeriodLabel(row.period, language)}</th><td>{displayValue(row.value)}</td><td>{units[row.unit]}</td></tr>)}</tbody></table></div>{!selected.length && <p>{t.noData}</p>}<div className="statistics-pagination"><button type="button" disabled={visiblePage === 0} onClick={() => setPage(visiblePage - 1)}>{t.previous}</button><span>{visiblePage + 1} / {Math.max(1, Math.ceil(selected.length / 24))}</span><button type="button" disabled={(visiblePage + 1) * 24 >= selected.length} onClick={() => setPage(visiblePage + 1)}>{t.next}</button></div></section>
      <StatisticSource url={snapshot.source.datasetPage} generatedAt={snapshot.generatedAt} publishedAt={publishedAt} retrievedAt={snapshot.source.generatedAt} language={language} />
    </>}
  </>;
}
