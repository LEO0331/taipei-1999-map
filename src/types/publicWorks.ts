import type { RefreshIndex } from '../../scripts/officialData';

export type PublicWorksTable = 'a05' | 'a11' | 'd01';
export type PublicWorksUnit = 'm2' | 'm' | 'count';

export type PublicWorksRow = {
  table: PublicWorksTable;
  period: string;
  item: string;
  unit: PublicWorksUnit;
  value: number | null;
};

export type PublicWorksSnapshot = {
  schemaVersion: 1;
  datasetId: string;
  generatedAt: string;
  source: RefreshIndex;
  rows: PublicWorksRow[];
};
