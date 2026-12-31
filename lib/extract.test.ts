import { describe, expect, it } from 'vitest';
import { runExtracts, type Capture } from './extract';
import type { Resp } from './request';

const res = (p: Partial<Resp> = {}): Resp => ({ status: 201, statusText: '', ms: 1, size: 1, headers: [['Content-Type', 'application/json'], ['X-Token', 'abc']], body: JSON.stringify({ id: 42, user: { name: 'Mara', roles: ['a', 'b'] }, ok: true, nothing: null }), binary: false, at: 0, ...p });
const cap = (p: Partial<Capture>): Capture => ({ on: true, name: 'v', source: 'json', path: '$.id', ...p });

describe('runExtracts', () => {
  it('reads JSON paths, turning numbers, booleans and objects into text', () => {
    const { values } = runExtracts([cap({ name: 'id' }), cap({ name: 'name', path: '$.user.name' }), cap({ name: 'ok', path: '$.ok' }), cap({ name: 'roles', path: '$.user.roles' })], res());
    expect(values).toEqual({ id: '42', name: 'Mara', ok: 'true', roles: '["a","b"]' });
  });
  it('reads headers case-insensitively, and the status code', () => {
    const { values } = runExtracts([cap({ name: 't', source: 'header', path: 'x-token' }), cap({ name: 's', source: 'status', path: '' })], res());
    expect(values).toEqual({ t: 'abc', s: '201' });
  });
  it('reports what it could not find instead of guessing', () => {
    const { values, problems } = runExtracts([cap({ name: 'a', path: '$.missing' }), cap({ name: 'b', path: '$.nothing' }), cap({ name: 'c', source: 'header', path: 'X-Nope' })], res());
    expect(values).toEqual({});
    expect(problems).toEqual(['Couldn’t save {{a}}: nothing at $.missing', 'Couldn’t save {{b}}: nothing at $.nothing', 'Couldn’t save {{c}}: no “X-Nope” header']);
  });
  it('explains non-JSON responses and bad names, and skips disabled or unnamed rows', () => {
    expect(runExtracts([cap({ name: 'x' })], res({ body: '<html>' })).problems).toEqual(['Couldn’t save {{x}}: the response isn’t JSON']);
    expect(runExtracts([cap({ name: 'bad name' })], res()).problems).toEqual(['“bad name” isn’t a valid variable name']);
    expect(runExtracts([cap({ on: false, name: 'off' }), cap({ name: '  ' })], res())).toEqual({ values: {}, problems: [] });
  });
  it('still reads headers and status from a non-JSON response', () => expect(runExtracts([cap({ name: 's', source: 'status' })], res({ body: 'text' })).values).toEqual({ s: '201' }));
});
