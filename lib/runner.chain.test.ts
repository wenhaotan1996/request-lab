import { describe, expect, it } from 'vitest';
import { runItems, type RunItem, type RunOptions } from './runner';
import type { ExecResult } from './execute';
import type { Capture } from './extract';
import { varMap, type Environment } from './env';

const env: Environment = { id: 'e', name: 'E', vars: [{ on: true, name: 'base', value: 'https://api.test', secret: false, desc: '' }] };
const item = (id: string, url: string, captures: Capture[] = [], headers: { on: boolean; k: string; v: string; d: string }[] = []): RunItem =>
  ({ id, name: id, path: 'C', draft: { method: 'GET', url, body: '', params: [], headers, tests: [], captures } });
const reply = (body: unknown, status = 200): ExecResult => ({ kind: 'done', res: { status, statusText: '', ms: 1, size: 1, headers: [], body: JSON.stringify(body), binary: false, at: 0 } });
const rig = (answer: (url: string) => ExecResult) => {
  const sent: { url: string; auth: string | undefined }[] = [];
  const base = varMap(env);
  const o: RunOptions = { vars: base, timeoutMs: 1000, delayMs: 0, stopOnFail: false, sleep: async () => {}, send: async (d) => { sent.push({ url: d.url, auth: d.headers.find((h) => h.k === 'Authorization')?.v }); return answer(d.url); } };
  return { o, sent, base };
};
const token: Capture = { on: true, name: 'token', source: 'json', path: '$.token' };
const id: Capture = { on: true, name: 'id', source: 'json', path: '$.id' };

describe('chaining values between requests', () => {
  it('feeds a saved value into later requests, in URLs and headers', async () => {
    const { o, sent } = rig((u) => (u.endsWith('/login') ? reply({ token: 't-1', id: 7 }) : reply({ ok: true })));
    const rs = await runItems([
      item('login', '{{base}}/login', [token, id]),
      item('get', '{{base}}/orders/{{id}}', [], [{ on: true, k: 'Authorization', v: 'Bearer {{token}}', d: '' }]),
    ], o);
    expect(rs.map((r) => r.status)).toEqual(['passed', 'passed']);
    expect(sent).toEqual([{ url: 'https://api.test/login', auth: undefined }, { url: 'https://api.test/orders/7', auth: 'Bearer t-1' }]);
    expect(rs[0].extracted).toEqual(['token', 'id']);
  });
  it('skips later requests when a value could not be saved, and says why', async () => {
    const { o, sent } = rig(() => reply({ nothing: 1 }));
    const rs = await runItems([item('login', '{{base}}/login', [token]), item('use', '{{base}}/x/{{token}}')], o);
    expect(rs[0].note).toMatch(/Couldn’t save \{\{token\}\}: nothing at \$\.token/);
    expect([rs[1].status, rs[1].note]).toEqual(['skipped', 'Missing variable: {{token}}']);
    expect(sent).toHaveLength(1);
  });
  it('saved values override environment variables of the same name, for the run only', async () => {
    const { o, sent, base } = rig((u) => (u.endsWith('/a') ? reply({ b: 'https://other.test' }) : reply({})));
    await runItems([item('a', '{{base}}/a', [{ on: true, name: 'base', source: 'json', path: '$.b' }]), item('b', '{{base}}/b')], o);
    expect(sent.map((s) => s.url)).toEqual(['https://api.test/a', 'https://other.test/b']);
    expect(base.get('base')).toBe('https://api.test');
  });
  it('saves values even when the response fails its assertions', async () => {
    const { o } = rig(() => reply({ token: 'x' }, 500));
    const [r] = await runItems([item('a', '{{base}}/a', [token])], o);
    expect(r.status).toBe('failed');
    expect(r.extracted).toEqual(['token']);
  });
});
