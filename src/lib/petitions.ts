import type { PetitionCell, PetitionFilters, PetitionSnapshot, PetitionSummary } from '../types/petitions';

export const PETITIONS_DATASET_ID = 'cb423c17-88eb-4231-a725-f1b93247d1bf';
export const PETITIONS_HEADERS = ['案件編號', '案件主類別', '案件次類別', '受理機關', '受理科室', '受理日期', '送達日期', '結案日期'];

/** Names describe publication cohorts, not an assurance about receipt-date coverage. */
export function petitionPublicationMonth(name: string): string | undefined {
  const match = name.normalize('NFKC').trim().match(/^(\d{3})(0[1-9]|1[0-2])案件類別趨勢明細表(?:\.csv)?$/);
  return match && Number(match[1]) > 0 ? `${Number(match[1]) + 1911}-${match[2]}` : undefined;
}

export function validatePetitionMonths(months: string[], expectedCount = 6): string[] {
  const sorted = [...months].sort();
  if (sorted.length !== expectedCount || new Set(sorted).size !== expectedCount || sorted.some((month) => !/^\d{4}-(0[1-9]|1[0-2])$/.test(month))) throw new Error('Expected unique petition publication months');
  for (let index = 1; index < sorted.length; index++) {
    const previous = new Date(`${sorted[index - 1]}-01T00:00:00Z`);
    previous.setUTCMonth(previous.getUTCMonth() + 1);
    if (previous.toISOString().slice(0, 7) !== sorted[index]) throw new Error('Petition publication months must be contiguous');
  }
  return sorted;
}

function requiredText(value: unknown, field: string): string {
  const valueText = String(value ?? '').trim();
  if (!valueText) throw new Error(`Missing petition ${field}`);
  return valueText;
}

/** Strict local civil timestamp validation; only its month is retained in processing. */
export function petitionDateMonth(value: unknown): string {
  const timestamp = String(value ?? '').trim();
  const match = timestamp.match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})$/);
  if (!match) throw new Error('Invalid petition timestamp format');
  const [year, month, day, hour, minute, second] = match.slice(1).map(Number);
  const date = new Date(Date.UTC(year, month - 1, day, hour, minute, second));
  if (year < 1912 || date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day || date.getUTCHours() !== hour || date.getUTCMinutes() !== minute || date.getUTCSeconds() !== second) throw new Error('Invalid petition calendar timestamp');
  return `${match[1]}-${match[2]}`;
}

type PetitionInput = { month: string; rows: Iterable<Record<string, unknown>> };

/** Process source cohorts once; identifiers are used only privately to reject repeats. */
export function aggregatePetitionSources(sources: Iterable<PetitionInput>): Pick<PetitionSnapshot, 'months' | 'quality' | 'cells'> {
  const seen = new Set<string>();
  const months: string[] = [];
  const cells = new Map<string, PetitionCell>();
  const quality = { inputRows: 0, duplicateRows: 0, outsideReceiptMonth: 0, missingClosureDates: 0 };
  for (const source of sources) {
    months.push(source.month);
    for (const row of source.rows) {
      const id = requiredText(row['案件編號'], 'identifier');
      if (seen.has(id)) throw new Error('Duplicate petition identifier across source rows; refusing double counting');
      seen.add(id);
      const mainCategory = requiredText(row['案件主類別'], 'main category');
      const subcategory = requiredText(row['案件次類別'], 'subcategory');
      const agency = requiredText(row['受理機關'], 'agency');
      const receiptMonth = petitionDateMonth(row['受理日期']);
      petitionDateMonth(row['送達日期']);
      const closureDate = String(row['結案日期'] ?? '').trim();
      if (closureDate) petitionDateMonth(closureDate);
      const missing = closureDate ? 0 : 1;
      quality.inputRows++;
      quality.outsideReceiptMonth += Number(receiptMonth !== source.month);
      quality.missingClosureDates += missing;
      const key = JSON.stringify([source.month, mainCategory, subcategory, agency]);
      const cell = cells.get(key) ?? { month: source.month, mainCategory, subcategory, agency, count: 0, missingClosureDates: 0 };
      cell.count++;
      cell.missingClosureDates += missing;
      cells.set(key, cell);
    }
  }
  return {
    months: validatePetitionMonths(months), quality,
    cells: [...cells.values()].sort((a, b) => a.month.localeCompare(b.month) || a.mainCategory.localeCompare(b.mainCategory) || a.subcategory.localeCompare(b.subcategory) || a.agency.localeCompare(b.agency))
  };
}

export function filterPetitionCells(cells: PetitionCell[], filters: PetitionFilters): PetitionCell[] {
  return cells.filter((cell) => (!filters.month || cell.month === filters.month) && (!filters.mainCategory || cell.mainCategory === filters.mainCategory) && (!filters.subcategory || cell.subcategory === filters.subcategory) && (!filters.agency || cell.agency === filters.agency));
}

export function summarizePetitionCells(cells: PetitionCell[]): PetitionSummary {
  const count = cells.reduce((sum, cell) => sum + cell.count, 0);
  const missingClosureDates = cells.reduce((sum, cell) => sum + cell.missingClosureDates, 0);
  const group = (key: 'month' | 'mainCategory' | 'agency') => {
    const grouped = new Map<string, number>();
    for (const cell of cells) grouped.set(cell[key], (grouped.get(cell[key]) ?? 0) + cell.count);
    return [...grouped].map(([label, value]) => ({ label, value })).sort((a, b) => key === 'month' ? a.label.localeCompare(b.label) : b.value - a.value || a.label.localeCompare(b.label));
  };
  return { count, missingClosureDates, recordedClosureDates: count - missingClosureDates, agencyCount: new Set(cells.map((cell) => cell.agency)).size, byMonth: group('month'), byCategory: group('mainCategory'), byAgency: group('agency') };
}
