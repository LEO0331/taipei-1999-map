import type { PublicWorksRow, PublicWorksTable, PublicWorksUnit } from '../types/publicWorks';

export const PUBLIC_WORKS_DATASET_ID = 'b60ae44f-2c0e-4b9f-b76c-914db5213c78';
export const PUBLIC_WORKS_HEADERS = ['項次', '表名', '資料期', '項目', '統計數值'];
export const PUBLIC_WORKS_TABLES: Record<PublicWorksTable, string> = {
  a05: 'a05道路養護工程',
  a11: 'a11受理道路挖掘案件',
  d01: 'd01路燈-月'
};

const MAINTENANCE_ITEMS: Record<string, PublicWorksUnit> = {
  '瀝青路面維護面積(平方公尺)': 'm2',
  '路基修護面積(平方公尺)': 'm2',
  '安全島、分界島、緣石等修護(公尺)': 'm',
  '護欄、欄杆(含油漆)等修護(公尺)': 'm'
};
const EXCAVATION_TYPES = new Set(['總計', '新案', '變更', '延期', '續期', '註銷', '結案']);
const DISTRICTS = new Set(['總計', '松山區', '信義區', '大安區', '中山區', '中正區', '大同區', '萬華區', '文山區', '南港區', '內湖區', '士林區', '北投區']);
const LIGHT_ITEMS = new Set(['路燈總計', 'LED燈/合計']);

function text(value: unknown): string {
  return String(value ?? '').normalize('NFKC').trim();
}

/** Preserve annual, quarterly and monthly frequencies as separate source series. */
export function parsePublicWorksPeriod(value: unknown, table: PublicWorksTable): string {
  const period = text(value).replace(/\s+/g, '');
  const pattern = table === 'a05' ? /^(\d{1,3})年$/ : table === 'a11' ? /^(\d{1,3})年第([1-4])季$/ : /^(\d{1,3})年(\d{1,2})月$/;
  const match = period.match(pattern);
  if (!match || Number(match[1]) < 1) throw new Error(`Invalid ${table} source period: ${period}`);
  const year = String(Number(match[1]) + 1911);
  if (table === 'a05') return year;
  if (table === 'a11') return `${year}-Q${match[2]}`;
  const month = Number(match[2]);
  if (month < 1 || month > 12) throw new Error(`Invalid ${table} source month: ${period}`);
  return `${year}-${String(month).padStart(2, '0')}`;
}

function parseValue(value: unknown, context: string): number | null {
  const number = text(value);
  if (['', '-', '—', '…', '...'].includes(number)) return null;
  if (!/^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?$/.test(number)) throw new Error(`Invalid public-works value for ${context}: ${number}`);
  const parsed = Number(number.replace(/,/g, ''));
  if (!Number.isFinite(parsed)) throw new Error(`Non-finite public-works value for ${context}`);
  return parsed;
}

function itemUnit(table: PublicWorksTable, item: string): PublicWorksUnit | undefined {
  if (table === 'a05') return MAINTENANCE_ITEMS[item];
  if (table === 'd01') return LIGHT_ITEMS.has(item) ? 'count' : undefined;
  const parts = item.split('_');
  return parts.length === 2 && EXCAVATION_TYPES.has(parts[0]) && DISTRICTS.has(parts[1]) ? 'count' : undefined;
}

/** Curate exact official series; never combine stocks, units, totals or component rows. */
export function buildPublicWorksRows(source: Iterable<Record<string, unknown>>): PublicWorksRow[] {
  const selected = new Map<string, PublicWorksRow>();
  for (const row of source) {
    const table = (Object.keys(PUBLIC_WORKS_TABLES) as PublicWorksTable[]).find((key) => PUBLIC_WORKS_TABLES[key] === text(row['表名']));
    if (!table) continue;
    const item = text(row['項目']);
    const unit = itemUnit(table, item);
    if (!unit) continue;
    const period = parsePublicWorksPeriod(row['資料期'], table);
    const value = parseValue(row['統計數值'], `${table}/${period}/${item}`);
    const key = JSON.stringify([table, period, item]);
    const existing = selected.get(key);
    if (existing && existing.value !== value) throw new Error(`Conflicting public-works series-period: ${key}`);
    selected.set(key, { table, period, item, unit, value });
  }
  return [...selected.values()].sort((a, b) => a.table.localeCompare(b.table) || a.period.localeCompare(b.period) || a.item.localeCompare(b.item));
}

export function filterPublicWorksRows(rows: PublicWorksRow[], table: PublicWorksTable, item: string, startYear?: number, endYear?: number): PublicWorksRow[] {
  return rows.filter((row) => row.table === table && row.item === item && (startYear === undefined || Number(row.period.slice(0, 4)) >= startYear) && (endYear === undefined || Number(row.period.slice(0, 4)) <= endYear));
}
