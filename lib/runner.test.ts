import { describe, expect, it } from 'vitest';
import { collectRunItems, runItems, runReport, summarize, type RunItem, type RunOptions } from './runner';
import type { ExecResult } from './execute';
import type { Collection } from './collections';
import type { Assertion } from './tests';
import { varMap, type Environment } from './env';

const env: Environment = { id: 'e', name: 'E', vars: [{ on: true, name: 'base', value: 'https://api.test', secret: false, desc: '' }] };
const is = (expected: string): Assertion => ({ on: true, name: `is ${expected}`, kind: 'status', path: '', expected });
const item = (id: string, url: string, tests: Assertion[] = []): RunItem => ({ id, name: id, path: 'C', draft: { method: 'GET', url, body: '', params: [], headers: [], tests } });
const done = (status = 200): ExecResult => ({ kind: 'done', res: { status, statusText: '', ms: 5, size: 1, headers: [], body: '{}', binary: false, at: 0 } });
const rig = (reply: (url: string) => ExecResult | Promise<ExecResult>, p: Partial<RunOptions> = {}) => {
  const calls: string[] = []; const sleeps: number[] = [];
  const o: RunOptions = { vars: varMap(env), timeoutMs: 1000, delayMs: 0, stopOnFail: false, send: async (d) => { calls.push(d.url); return reply(d.url); }, sleep: async (ms) => { sleeps.push(ms); }, ...p };
  return { o, calls, sleeps };
};
const statuses = (rs: { status: string }[]) => rs.map((r) => r.status);

describe('collectRunItems', () => {
  it('lists subcollections first, then own requests, with paths', () => {
    const req = (id: string) => ({ id, name: id, draft: item(id, 'u').draft });
    const root: Collection = { id: 'a', name: 'Root', requests: [req('r1')], collections: [{ id: 'b', name: 'Sub', requests: [req('r2')], collections: [] }] };
    expect(collectRunItems(root).map((i) => [i.id, i.path])).toEqual([['r2', 'Root / Sub'], ['r1', 'Root']]);
  });
});

describe('runItems', () => {
  it('judges requests by their assertions', async () => {
    const { o } = rig((u) => done(u.endsWith('/a') ? 200 : 500));
    const rs = await runItems([item('a', 'https://x/a', [is('200')]), item('b', 'https://x/b', [is('200')])], o);
    expect(statuses(rs)).toEqual(['passed', 'failed']);
    expect(rs[1].outcomes[0]).toEqual({ name: 'is 200', status: 'fail', expected: '200', actual: '500' });
  });
  it('judges requests without assertions by status code', async () => {
    const { o } = rig((u) => done(u.endsWith('/a') ? 204 : 404));
    const rs = await runItems([item('a', 'https://x/a'), item('b', 'https://x/b')], o);
    expect(statuses(rs)).toEqual(['passed', 'failed']);
    expect(rs[0].note).toMatch(/No assertions/);
  });
  it('resolves variables, and skips requests with undefined ones without sending them', async () => {
    const { o, calls } = rig(() => done());
    const rs = await runItems([item('a', '{{base}}/x'), item('b', '{{nope}}/y')], o);
    expect(calls).toEqual(['https://api.test/x']);
    expect(rs[1].status).toBe('skipped');
    expect(rs[1].note).toBe('Missing variable: {{nope}}');
  });
  it('reports send failures as errors', async () => {
    const { o } = rig(() => ({ kind: 'error', title: 'Network or CORS error', detail: 'down' }));
    const [r] = await runItems([item('a', 'https://x')], o);
    expect(r.status).toBe('error');
    expect(r.note).toBe('Network or CORS error. down');
  });
  it('can stop at the first failure, leaving the rest unrun', async () => {
    const { o, calls } = rig(() => done(500), { stopOnFail: true });
    const rs = await runItems([item('a', 'https://x/a', [is('200')]), item('b', 'https://x/b'), item('c', 'https://x/c')], o);
    expect(statuses(rs)).toEqual(['failed', 'skipped', 'skipped']);
    expect(rs[1].note).toBe('Not run: stopped after “a” failed');
    expect(calls).toHaveLength(1);
  });
  it('waits between requests but not after the last', async () => {
    const { o, sleeps } = rig(() => done(), { delayMs: 250 });
    await runItems([item('a', 'https://x/a'), item('b', 'https://x/b'), item('c', 'https://x/c')], o);
    expect(sleeps).toEqual([250, 250]);
  });
  it('cancels the remaining requests when the run is aborted', async () => {
    const ac = new AbortController();
    const { o, calls } = rig(() => { ac.abort(); return done(); }, { signal: ac.signal });
    const rs = await runItems([item('a', 'https://x/a'), item('b', 'https://x/b'), item('c', 'https://x/c')], o);
    expect(statuses(rs)).toEqual(['passed', 'cancelled', 'cancelled']);
    expect(calls).toHaveLength(1);
  });
  it('reports every item to the hooks, in order', async () => {
    const { o } = rig(() => done()); const seen: number[] = [];
    await runItems([item('a', 'https://x/a'), item('b', 'https://x/b')], o, { onResult: (i) => seen.push(i) });
    expect(seen).toEqual([0, 1]);
  });
});

describe('summaries', () => {
  it('counts requests, assertions and time', async () => {
    const { o } = rig((u) => done(u.endsWith('/a') ? 200 : 500));
    const rs = await runItems([item('a', 'https://x/a', [is('200'), is('201')]), item('b', 'https://x/b', [is('200')]), item('c', '{{nope}}')], o);
    expect(summarize(rs)).toEqual({ requests: 3, passed: 0, failed: 2, errored: 0, skipped: 1, cancelled: 0, assertionsPassed: 1, assertionsFailed: 2, assertionsSkipped: 0, ms: 10 });
  });
  it('builds an exportable report with assertion details', async () => {
    const { o } = rig(() => done(500));
    const rs = await runItems([item('a', 'https://x/a', [is('200')])], o);
    const rep = runReport('C', 'E', rs);
    expect(rep.collection).toBe('C');
    expect(rep.summary.failed).toBe(1);
    expect(rep.results[0].assertions).toEqual([{ name: 'is 200', result: 'fail', expected: '200', actual: '500' }]);
  });
});
