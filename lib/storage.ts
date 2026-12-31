import { fmtSize } from './request';

const PREFIX = 'rl:';
const keys = () => Object.keys(localStorage).filter((k) => k.startsWith(PREFIX));

export const usageLabel = () => {
  try { return fmtSize(keys().reduce((n, k) => n + (k.length + (localStorage.getItem(k)?.length ?? 0)) * 2, 0)); } catch { return 'unknown'; }
};

export function exportData() {
  const data: Record<string, unknown> = {};
  for (const k of keys()) { try { data[k] = JSON.parse(localStorage.getItem(k) ?? 'null'); } catch { /* skip unreadable entry */ } }
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
  Object.assign(document.createElement('a'), { href: url, download: 'request-lab-backup.json' }).click();
  URL.revokeObjectURL(url);
}

export function clearData() {
  keys().forEach((k) => localStorage.removeItem(k));
  location.reload();
}
