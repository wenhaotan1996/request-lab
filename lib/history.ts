import type { Method } from './data';
import type { SavedDraft } from './collections';

/** `draft` keeps the unresolved {{variables}} so reopening restores the editable request. `status` 0 means the request failed. */
export type HistoryEntry = { id: string; at: number; method: Method; url: string; status: number; ms: number; draft: SavedDraft };
export type HistoryFilter = { q: string; method: string; status: string; range: string };
export const noFilter: HistoryFilter = { q: '', method: 'all', status: 'all', range: 'all' };
export const isFiltered = (f: HistoryFilter) => JSON.stringify(f) !== JSON.stringify(noFilter);

const RANGES: Record<string, number> = { hour: 3_600_000, day: 86_400_000, week: 604_800_000 };

export function filterHistory(list: HistoryEntry[], f: HistoryFilter, now = Date.now()): HistoryEntry[] {
  const q = f.q.trim().toLowerCase();
  return list.filter((h) =>
    (!q || h.url.toLowerCase().includes(q)) &&
    (f.method === 'all' || h.method === f.method) &&
    (f.status === 'all' || (f.status === 'fail' ? h.status === 0 : h.status > 0 && Math.floor(h.status / 100) === Number(f.status[0]))) &&
    (f.range === 'all' || now - h.at <= RANGES[f.range]));
}

export function fmtAgo(at: number, now = Date.now()): string {
  const s = Math.max(0, Math.round((now - at) / 1000));
  return s < 60 ? 'now' : s < 3600 ? `${Math.floor(s / 60)}m` : s < 86400 ? `${Math.floor(s / 3600)}h` : `${Math.floor(s / 86400)}d`;
}
