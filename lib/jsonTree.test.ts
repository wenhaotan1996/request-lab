import { describe, expect, it } from 'vitest';
import { allContainers, childPath, defaultOpen, matchAncestors, summary } from './jsonTree';

const doc = { a: { b: { c: 'needle' } }, list: [{ x: 1 }, { x: 2 }], n: 1 };
const sorted = (s: Set<string>) => [...s].sort();

describe('jsonTree', () => {
  it('summarises containers', () => { expect(summary({})).toBe('{}'); expect(summary({ a: 1, b: 2 })).toBe('{2}'); expect(summary([])).toBe('[]'); expect(summary([1, 2, 3])).toBe('[3]'); });
  it('builds paths for keys and array indexes', () => { expect(childPath('$', 'a', false)).toBe('$.a'); expect(childPath('$.list', '0', true)).toBe('$.list[0]'); });
  it('opens only the first two levels by default', () => expect(sorted(defaultOpen(doc))).toEqual(['$', '$.a', '$.list']));
  it('can open everything', () => expect(sorted(allContainers(doc))).toEqual(['$', '$.a', '$.a.b', '$.list', '$.list[0]', '$.list[1]']));
  it('finds the containers that lead to a matching value', () => expect(sorted(matchAncestors(doc, 'NEEDLE'))).toEqual(['$', '$.a', '$.a.b']));
  it('matches object keys but not array indexes', () => {
    expect(sorted(matchAncestors(doc, 'list'))).toEqual(['$']);
    expect(matchAncestors({ list: [1, 2] }, '0').size).toBe(0);
  });
  it('returns nothing for an empty search or no match', () => { expect(matchAncestors(doc, '').size).toBe(0); expect(matchAncestors(doc, 'zzz').size).toBe(0); });
});
