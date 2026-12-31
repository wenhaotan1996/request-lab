import type { Resp } from './request';

export type Kind = 'status' | 'time' | 'json-eq' | 'json-contains' | 'json-exists';
export type Assertion = { on: boolean; name: string; kind: Kind; path: string; expected: string };
export type Outcome = { name: string; status: 'pass' | 'fail' | 'skip'; expected: string; actual: string; note?: string };

export const KINDS: [Kind, string][] = [
  ['status', 'Status equals'], ['time', 'Response time under (ms)'], ['json-eq', 'JSON value equals'],
  ['json-contains', 'JSON value contains'], ['json-exists', 'JSON path exists'],
];

export const defaultTests: Assertion[] = [
  { on: true, name: 'Status is 201', kind: 'status', path: '', expected: '201' },
  { on: true, name: 'Responds in under 800 ms', kind: 'time', path: '', expected: '800' },
  { on: true, name: 'Echoes the title', kind: 'json-eq', path: '$.title', expected: 'Order note' },
  { on: true, name: 'Assigns an id', kind: 'json-exists', path: '$.id', expected: '' },
  { on: true, name: 'Body mentions “invoice”', kind: 'json-contains', path: '$.body', expected: 'invoice' },
];

/** Resolves simple paths like $.customer.items[0].sku. Returns undefined when any step is missing. */
export function getPath(root: unknown, path: string): unknown {
  const keys = path.trim().replace(/^\$\.?/, '').match(/[^.[\]]+/g) ?? [];
  let cur: unknown = root;
  for (const k of keys) {
    if (cur === null || typeof cur !== 'object') return undefined;
    cur = (cur as Record<string, unknown>)[k];
  }
  return cur;
}

export function runTests(tests: Assertion[], res: Resp): Outcome[] {
  let json: unknown;
  let isJson = true;
  try { json = JSON.parse(res.body); } catch { isJson = false; }
  const show = (v: unknown) => (v === undefined ? '(missing)' : typeof v === 'string' ? v : JSON.stringify(v));

  const check = (t: Assertion): Omit<Outcome, 'name'> => {
    const exp = t.expected.trim();
    if (!t.on) return { status: 'skip', expected: exp, actual: '', note: 'Disabled' };
    if (t.kind === 'status') {
      const actual = String(res.status);
      const pass = /^\dxx$/i.test(exp) ? actual[0] === exp[0] : actual === exp;
      return { status: pass ? 'pass' : 'fail', expected: exp || '(empty)', actual };
    }
    if (t.kind === 'time') {
      const limit = Number(exp);
      const actual = `${Math.round(res.ms)} ms`;
      if (!exp || Number.isNaN(limit)) return { status: 'fail', expected: 'a number of milliseconds', actual, note: 'Set a numeric threshold.' };
      return { status: res.ms < limit ? 'pass' : 'fail', expected: `under ${limit} ms`, actual };
    }
    if (!isJson) return { status: 'fail', expected: t.path, actual: 'Response body isn’t JSON' };
    const v = getPath(json, t.path);
    const actual = show(v);
    if (t.kind === 'json-exists') return { status: v !== undefined ? 'pass' : 'fail', expected: `${t.path} to exist`, actual };
    if (t.kind === 'json-contains') return { status: v !== undefined && actual.includes(exp) ? 'pass' : 'fail', expected: `contains “${exp}”`, actual };
    return { status: v !== undefined && actual === exp ? 'pass' : 'fail', expected: exp, actual };
  };
  return tests.map((t) => ({ name: t.name || 'Untitled test', ...check(t) }));
}
