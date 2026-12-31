import { describe, expect, it } from 'vitest';
import { addCollection, containsRequest, countCollections, countRequests, defaultCollections, duplicateCollection, duplicateRequest, filterTree, findRequest, flattenCollections, migrate, moveCollection, moveRequest, removeCollection, renameCollection, sameDraft, type Collection, type SavedRequest } from './collections';

const req = (id: string, name: string, url = `https://x/${id}`): SavedRequest => ({ id, name, draft: { method: 'GET', url, body: '', params: [], headers: [], tests: [] } });
const col = (id: string, name: string, requests: SavedRequest[] = [], collections: Collection[] = []): Collection => ({ id, name, requests, collections });
const tree = (): Collection[] => [
  col('a', 'Alpha', [req('r1', 'One'), req('r2', 'Two')], [col('a1', 'Inner', [req('r3', 'Three')])]),
  col('b', 'Beta', [req('r4', 'Four')]),
];
const names = (cs: Collection[]) => cs.map((c) => c.name);
const ids = (rs: SavedRequest[]) => rs.map((r) => r.id);

describe('lookups', () => {
  it('finds a request with its full collection path', () => expect(findRequest(tree(), 'r3')?.path).toBe('Alpha / Inner'));
  it('returns null for unknown requests', () => expect(findRequest(tree(), 'nope')).toBeNull());
  it('counts requests and subcollections recursively', () => { const a = tree()[0]; expect(countRequests(a)).toBe(3); expect(countCollections(a)).toBe(1); });
  it('flattens collections with path labels', () => expect(flattenCollections(tree()).map((f) => f.label)).toEqual(['Alpha', 'Alpha / Inner', 'Beta']));
  it('checks whether a collection contains a request at any depth', () => { const a = tree()[0]; expect(containsRequest(a, 'r3')).toBe(true); expect(containsRequest(a, 'r4')).toBe(false); });
});

describe('moving requests', () => {
  it('appends to a collection', () => {
    const out = moveRequest(tree(), 'r1', { kind: 'col', id: 'b' });
    expect(ids(out[1].requests)).toEqual(['r4', 'r1']);
    expect(ids(out[0].requests)).toEqual(['r2']);
  });
  it('inserts before another request, across collections', () => {
    const out = moveRequest(tree(), 'r4', { kind: 'req', id: 'r3' });
    expect(ids(out[0].collections[0].requests)).toEqual(['r4', 'r3']);
    expect(out[1].requests).toHaveLength(0);
  });
  it('does nothing when dropped on itself or onto the root', () => {
    const t = tree();
    expect(moveRequest(t, 'r1', { kind: 'req', id: 'r1' })).toBe(t);
    expect(moveRequest(t, 'r1', { kind: 'root', id: '' })).toBe(t);
  });
  it('never loses or duplicates requests', () => {
    const out = moveRequest(tree(), 'r2', { kind: 'col', id: 'a1' });
    expect(countRequests(out[0]) + countRequests(out[1])).toBe(4);
  });
});

describe('moving collections', () => {
  it('nests a collection inside another', () => {
    const out = moveCollection(tree(), 'b', { kind: 'col', id: 'a1', pos: 'in' });
    expect(names(out)).toEqual(['Alpha']);
    expect(names(out[0].collections[0].collections)).toEqual(['Beta']);
  });
  it('places a collection before a sibling', () => expect(names(moveCollection(tree(), 'b', { kind: 'col', id: 'a', pos: 'before' }))).toEqual(['Beta', 'Alpha']));
  it('moves a nested collection to the top level', () => expect(names(moveCollection(tree(), 'a1', { kind: 'root', id: '' }))).toEqual(['Alpha', 'Beta', 'Inner']));
  it('refuses to move a collection into itself or its own descendants', () => {
    const t = tree();
    expect(moveCollection(t, 'a', { kind: 'col', id: 'a1', pos: 'in' })).toBe(t);
    expect(moveCollection(t, 'a', { kind: 'col', id: 'a', pos: 'in' })).toBe(t);
    expect(moveCollection(t, 'a', { kind: 'col', id: 'a1', pos: 'before' })).toBe(t);
  });
});

describe('editing the tree', () => {
  it('adds top-level and nested collections', () => {
    expect(names(addCollection(tree(), 'Gamma'))).toEqual(['Alpha', 'Beta', 'Gamma']);
    expect(names(addCollection(tree(), 'Deep', 'a1')[0].collections[0].collections)).toEqual(['Deep']);
  });
  it('renames and removes collections at any depth', () => {
    expect(renameCollection(tree(), 'a1', 'Renamed')[0].collections[0].name).toBe('Renamed');
    expect(removeCollection(tree(), 'a1')[0].collections).toHaveLength(0);
  });
  it('duplicates a request right after the original', () => expect(duplicateRequest(tree(), 'r1')[0].requests.map((r) => r.name)).toEqual(['One', 'One copy', 'Two']));
  it('duplicates a collection deeply with fresh ids, placed after the original', () => {
    const out = duplicateCollection(tree(), 'a');
    expect(names(out)).toEqual(['Alpha', 'Alpha copy', 'Beta']);
    const all = (cs: Collection[]): string[] => cs.flatMap((c) => [c.id, ...ids(c.requests), ...all(c.collections)]);
    const everyId = all(out);
    expect(new Set(everyId).size).toBe(everyId.length);
    expect(countRequests(out[1])).toBe(3);
  });
});

describe('filtering', () => {
  it('keeps matching requests with their ancestors', () => {
    const out = filterTree(tree(), 'three');
    expect(names(out)).toEqual(['Alpha']);
    expect(ids(out[0].requests)).toEqual([]);
    expect(ids(out[0].collections[0].requests)).toEqual(['r3']);
  });
  it('keeps everything inside a collection whose name matches', () => expect(countRequests(filterTree(tree(), 'alpha')[0])).toBe(3));
  it('matches by method and URL, ignoring case', () => { expect(ids(filterTree(tree(), 'X/R4')[0].requests)).toEqual(['r4']); expect(filterTree(tree(), 'get')).toHaveLength(2); });
  it('returns the tree unchanged for an empty query and nothing for no match', () => { const t = tree(); expect(filterTree(t, '  ')).toBe(t); expect(filterTree(t, 'zzz')).toHaveLength(0); });
});

describe('saved data upgrades', () => {
  it('turns legacy folders into child collections', () => {
    const legacy = [{ id: 'c', name: 'Old', requests: [req('r1', 'One')], folders: [{ id: 'f', name: 'Folder', requests: [req('r2', 'Two')] }] }] as unknown as Collection[];
    const out = migrate(legacy);
    expect(out[0].collections.map((c) => [c.name, c.requests.length])).toEqual([['Folder', 1]]);
  });
  it('returns current data as is', () => { const t = tree(); expect(migrate(t)).toBe(t); });
});

describe('sameDraft', () => {
  const base = req('r', 'R').draft;
  it('ignores stored auto headers and legacy params that are not yet in the URL', () => {
    const legacy = { ...base, url: 'https://x/r', params: [{ on: true, k: 'a', v: '1', d: '' }], headers: [{ on: true, k: 'Host', v: '', d: '', auto: true }] };
    const upgraded = { ...base, url: 'https://x/r?a=1', params: [{ on: true, k: 'a', v: '1', d: '' }] };
    expect(sameDraft(legacy, upgraded)).toBe(true);
  });
  it('notices real changes, including body type', () => {
    expect(sameDraft(base, { ...base, url: 'https://x/other' })).toBe(false);
    expect(sameDraft({ ...base, body: '{}' }, { ...base, body: '{}', bodyType: 'text' })).toBe(false);
  });
});

describe('default data', () => {
  it('puts every example request in one collection called "example"', () => {
    expect(names(defaultCollections)).toEqual(['example']);
    expect(countRequests(defaultCollections[0])).toBe(7);
  });
});
