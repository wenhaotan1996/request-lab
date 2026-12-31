import { describe, expect, it } from 'vitest';
import { needsWrite, parseRemote } from './persist';

describe('parseRemote', () => {
  it('reads a value written by another tab', () => expect(parseRemote('{"a":[1,2]}', {})).toEqual({ value: { a: [1, 2] } }));
  it('falls back to the default when the key was removed', () => expect(parseRemote(null, { fresh: true })).toEqual({ value: { fresh: true } }));
  it('ignores corrupt data instead of throwing', () => expect(parseRemote('{oops', {})).toBeNull());
});

describe('needsWrite', () => {
  it('skips writes that would not change storage', () => { expect(needsWrite('{"a":1}', '{"a":1}')).toBe(false); expect(needsWrite('{"a":1}', '{"a":2}')).toBe(true); expect(needsWrite(null, '1')).toBe(true); });
  it('settles after one round trip, so two tabs never ping-pong', () => {
    const original = JSON.stringify({ n: 0.1 + 0.2, list: [{ k: 'v', on: true }], s: 'é€' });
    const received = parseRemote<unknown>(original, null)!.value;
    expect(needsWrite(original, JSON.stringify(received))).toBe(false);
  });
});
