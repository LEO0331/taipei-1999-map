import type { Language } from '../lib/i18n';

export function StatisticCards({ cards }: { cards: { label: string; value: string }[] }) {
  return <div className="summary-grid statistics-cards">{cards.map(({ label, value }) => <article className="summary-card" key={label}><span>{label}</span><strong>{value}</strong></article>)}</div>;
}

export function StatisticBars({ title, rows, language }: { title: string; rows: { label: string; value: number | null }[]; language: Language }) {
  const max = Math.max(1, ...rows.map((row) => row.value ?? 0));
  return <section className="chart statistics-chart"><h3>{title}</h3>{!rows.length && <p>{language === 'zh' ? '沒有符合條件的資料。' : 'No matching data.'}</p>}{rows.map((row) => <div className="bar-row" key={row.label}><span title={row.label}>{row.label}</span><div aria-hidden="true"><i style={{ width: `${Math.max(0, (row.value ?? 0) / max * 100)}%` }} /></div><b>{row.value === null ? '—' : row.value.toLocaleString(language === 'zh' ? 'zh-TW' : 'en-US')}</b></div>)}</section>;
}

export function StatisticSource({ url, generatedAt, publishedAt, retrievedAt, language }: { url: string; generatedAt: string; publishedAt: string; retrievedAt: string; language: Language }) {
  const dateTime = (value: string) => {
    const date = new Date(value.includes('T') ? value : `${value.replace(' ', 'T')}+08:00`);
    return Number.isFinite(date.getTime()) ? date.toLocaleString(language === 'zh' ? 'zh-TW' : 'en-GB', { timeZone: 'Asia/Taipei', hour12: false }) : value;
  };
  return <section className="notice-band statistics-source"><a href={url} target="_blank" rel="noreferrer">{language === 'zh' ? '官方資料來源：臺北市資料大平臺' : 'Official source: Taipei Open Data'}</a><span>{language === 'zh' ? '來源更新' : 'Source updated'}: {dateTime(publishedAt)} · {language === 'zh' ? '擷取' : 'Retrieved'}: {dateTime(retrievedAt)} · {language === 'zh' ? '彙整' : 'Processed'}: {dateTime(generatedAt)}</span></section>;
}
