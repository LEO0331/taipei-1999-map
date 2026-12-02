import type { RefreshIndex } from '../../scripts/officialData';

export type PetitionCell = {
  month: string;
  mainCategory: string;
  subcategory: string;
  agency: string;
  count: number;
  missingClosureDates: number;
};
export type PetitionFilters = { month: string; mainCategory: string; subcategory: string; agency: string };
export type PetitionSummary = {
  count: number;
  missingClosureDates: number;
  recordedClosureDates: number;
  agencyCount: number;
  byMonth: Array<{ label: string; value: number }>;
  byCategory: Array<{ label: string; value: number }>;
  byAgency: Array<{ label: string; value: number }>;
};
export type PetitionSnapshot = {
  schemaVersion: 1;
  datasetId: string;
  generatedAt: string;
  source: RefreshIndex;
  months: string[];
  quality: { inputRows: number; duplicateRows: number; outsideReceiptMonth: number; missingClosureDates: number };
  cells: PetitionCell[];
};
