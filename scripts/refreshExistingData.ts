import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { writeFile } from 'node:fs/promises';
import { resourceMonth, stageOfficialDataset, type OfficialResource } from './officialData';
import { acquireOfficialMonths, writeSnapshot } from './auditOpen1999Coverage';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sources = {
  open1999: { dir: 'open1999', id: 'b796f87a-0ed8-4e57-89f6-225a4941b1ed', headers: ['案件編號', '派工項目', '案件地址', '立案日期', '立案時間'], converter: 'convertOpen1999.ts' },
  streetlight: { dir: 'streetlight-repairs', id: '0219b559-c9e4-4efe-93f0-9961360bd7bf', headers: ['查報序號', '行政區', '查報地點', '故障情形', '查報日期'], converter: 'convertStreetlightRepairs.ts' },
  constructionAudits: { dir: 'public-works-construction-audit-records', id: 'a8104214-5416-48d3-8006-c22c18a90283', headers: ['工程名稱', '主辦單位', '查核日期', '評分'], converter: 'convertPublicWorksConstructionAuditRecords.ts' },
  stopResume: { dir: 'construction-stop-resume-work-records', id: '49802349-ad4e-4551-be78-668e247f4d16', headers: ['工程名稱', '事業單位名稱', '停工日期', '復工或復工審查日期', '停工範圍', '停工原因'], converter: 'convertConstructionStopResumeWorkRecords.ts' }
};
export type ExistingModule = keyof typeof sources;

export function latestMonths(resources: OfficialResource[], currentMonth = new Date().toISOString().slice(0, 7)): OfficialResource[] {
  const dated = resources.map((resource) => ({ resource, period: resourceMonth(resource.file_name) })).filter((entry) => entry.period && entry.period < currentMonth).sort((a, b) => b.period!.localeCompare(a.period!)).slice(0, 6);
  if (dated.length !== 6) throw new Error('Expected six complete official monthly resources');
  for (let index = 1; index < dated.length; index++) {
    const previous = new Date(`${dated[index - 1].period}-01T00:00:00Z`);
    previous.setUTCMonth(previous.getUTCMonth() - 1);
    if (dated[index].period !== previous.toISOString().slice(0, 7)) throw new Error('Official monthly resources must be unique and contiguous');
  }
  return dated.map((entry) => entry.resource);
}

async function convert(script: string) {
  await new Promise<void>((resolve, reject) => {
    const child = spawn(process.execPath, ['--import', 'tsx', path.join(root, 'scripts', script)], { cwd: root, stdio: 'inherit' });
    child.on('error', reject);
    child.on('exit', (code) => code === 0 ? resolve() : reject(new Error(`${script} failed: ${code}`)));
  });
}

export async function refreshExisting(modules: ExistingModule[] = ['open1999', 'streetlight', 'constructionAudits', 'stopResume']) {
  for (const key of modules) {
    const source = sources[key];
    const rawDir = path.join(root, 'data/raw', source.dir);
    const index = await stageOfficialDataset(rawDir, source.id, source.headers, key === 'open1999' ? latestMonths : undefined);
    await convert(source.converter);
    await writeFile(path.join(root, 'public/data', `${source.dir}-source.json`), `${JSON.stringify(index, null, 2)}\n`);
    if (key === 'open1999') {
      await acquireOfficialMonths(rawDir);
      const snapshot = await writeSnapshot(rawDir, path.join(root, 'public/data/civic-decision/snapshot.json'));
      console.log('Verified Civic months:', snapshot.months.filter((month) => month.status === 'complete').map((month) => month.month).join(', '));
    }
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const selected = process.argv[2] as ExistingModule | undefined;
  if (selected && !(selected in sources)) throw new Error('Unknown existing data module');
  refreshExisting(selected ? [selected] : undefined).catch((error) => { console.error(error); process.exitCode = 1; });
}
