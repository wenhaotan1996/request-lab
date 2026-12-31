import { describe, expect, it } from 'vitest';
import { getPath, runTests, type Assertion } from './tests';
import type { Resp } from './request';

const body = { id: 'o1', total: 128.4, status: 'paid', customer: { email: 'a@b.c' }, items: [{ sku: 'X' }, { sku: 'Y' }], gone: null };
const res = (p: Partial<Resp> = {}): Resp => ({ status: 201, statusText: 'Created', ms: 120, size: 10, headers: [], body: JSON.stringify(body), binary: false, at: 0, ...p });
const t = (p: Partial<Assertion>): Assertion => ({ on: true, name: 'n', kind: 'status', path: '', expected: '', ...p });
const run = (a: Partial<Assertion>, r: Partial<Resp> = {}) => runTests([t(a)], res(r))[0];

describe('getPath', () => {
  it('walks objects and arrays', () => {
    expect(getPath(body, '$.customer.email')).toBe('a@b.c');
    expect(getPath(body, '$.items[1].sku')).toBe('Y');
    expect(getPath(body, '$')).toEqual(body);
  });
  it('returns undefined for missing steps and null for null values', () => {
    expect(getPath(body, '$.nope.deeper')).toBeUndefined();
    expect(getPath(body, '$.id.length.x')).toBeUndefined();
    expect(getPath(body, '$.gone')).toBeNull();
  });
});

describe('runTests', () => {
  it('checks status codes, including patterns like 2xx', () => {
    expect(run({ kind: 'status', expected: '201' }).status).toBe('pass');
    expect(run({ kind: 'status', expected: '200' })).toEqual({ name: 'n', status: 'fail', expected: '200', actual: '201' });
    expect(run({ kind: 'status', expected: '2xx' }).status).toBe('pass');
    expect(run({ kind: 'status', expected: '4xx' }).status).toBe('fail');
  });
  it('checks response time against a numeric threshold', () => {
    expect(run({ kind: 'time', expected: '300' }).status).toBe('pass');
    expect(run({ kind: 'time', expected: '100' })).toEqual({ name: 'n', status: 'fail', expected: 'under 100 ms', actual: '120 ms' });
    const bad = run({ kind: 'time', expected: 'fast' });
    expect(bad.status).toBe('fail');
    expect(bad.note).toBe('Set a numeric threshold.');
  });
  it('compares JSON values as text, so numbers, strings and booleans all work', () => {
    expect(run({ kind: 'json-eq', path: '$.total', expected: '128.4' }).status).toBe('pass');
    expect(run({ kind: 'json-eq', path: '$.status', expected: 'paid' }).status).toBe('pass');
    expect(run({ kind: 'json-eq', path: '$.total', expected: '130' })).toEqual({ name: 'n', status: 'fail', expected: '130', actual: '128.4' });
  });
  it('supports contains and exists, and treats null as present', () => {
    expect(run({ kind: 'json-contains', path: '$.customer.email', expected: '@b' }).status).toBe('pass');
    expect(run({ kind: 'json-exists', path: '$.gone' }).status).toBe('pass');
    expect(run({ kind: 'json-exists', path: '$.missing' }).status).toBe('fail');
  });
  it('skips disabled assertions', () => expect(run({ on: false }).status).toBe('skip'));
  it('fails JSON assertions when the body is not JSON', () => {
    const o = run({ kind: 'json-exists', path: '$.id' }, { body: '<html>' });
    expect(o.status).toBe('fail');
    expect(o.actual).toBe('Response body isn’t JSON');
  });
  it('names unnamed tests', () => expect(run({ name: '' }).name).toBe('Untitled test'));
});
