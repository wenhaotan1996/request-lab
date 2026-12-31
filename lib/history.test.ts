import { describe, expect, it } from 'vitest';
import { filterHistory, fmtAgo, isFiltered, noFilter, type HistoryEntry } from './history';

const NOW = 1_000_000_000_000;
const e = (id: string, method: HistoryEntry['method'], url: string, status: number, agoMs: number): HistoryEntry =>
  ({ id, at: NOW - agoMs, method, url, status, ms: 10, draft: { method, url, body: '', params: [], headers: [], tests: [] } });
const list = [e('1', 'GET', 'https://a/users', 200, 60_000), e('2', 'POST', 'https://a/orders', 404, 2 * 3_600_000), e('3', 'GET', 'https://b/ping', 0, 3 * 86_400_000), e('4', 'DELETE', 'https://a/orders/1', 503, 10 * 86_400_000)];
const ids = (f: Partial<typeof noFilter>) => filterHistory(list, { ...noFilter, ...f }, NOW).map((x) => x.id);

describe('filterHistory', () => {
  it('returns everything with no filter', () => expect(ids({})).toEqual(['1', '2', '3', '4']));
  it('searches the URL, ignoring case', () => expect(ids({ q: 'ORDERS' })).toEqual(['2', '4']));
  it('filters by method', () => expect(ids({ method: 'GET' })).toEqual(['1', '3']));
  it('filters by status class, with failures as status 0', () => {
    expect(ids({ status: '2xx' })).toEqual(['1']);
    expect(ids({ status: '4xx' })).toEqual(['2']);
    expect(ids({ status: '5xx' })).toEqual(['4']);
    expect(ids({ status: 'fail' })).toEqual(['3']);
  });
  it('filters by age', () => {
    expect(ids({ range: 'hour' })).toEqual(['1']);
    expect(ids({ range: 'day' })).toEqual(['1', '2']);
    expect(ids({ range: 'week' })).toEqual(['1', '2', '3']);
  });
  it('combines filters', () => expect(ids({ method: 'GET', status: 'fail' })).toEqual(['3']));
});

describe('helpers', () => {
  it('formats relative times', () => { expect(fmtAgo(NOW - 5_000, NOW)).toBe('now'); expect(fmtAgo(NOW - 5 * 60_000, NOW)).toBe('5m'); expect(fmtAgo(NOW - 3 * 3_600_000, NOW)).toBe('3h'); expect(fmtAgo(NOW - 2 * 86_400_000, NOW)).toBe('2d'); });
  it('knows when filters are active', () => { expect(isFiltered(noFilter)).toBe(false); expect(isFiltered({ ...noFilter, q: 'x' })).toBe(true); });
});
