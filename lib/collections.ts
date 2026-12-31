import { headers, requestBody, type Method } from './data';
import type { Draft } from './request';
import { bodyTypeOf, reconcile } from './draft';

export type SavedDraft = Omit<Draft, 'auth'>;
export type SavedRequest = { id: string; name: string; draft: SavedDraft };
export type Collection = { id: string; name: string; collections: Collection[]; requests: SavedRequest[] };
/** Drop destination. 'col'+'in' appends inside a collection, 'col'+'before' puts a collection ahead of a sibling,
 *  'req' puts a request ahead of another request, 'root' is the top level (collections only). */
export type Target = { kind: 'col' | 'req' | 'root'; id: string; pos?: 'in' | 'before' };

export const newId = () => Math.random().toString(36).slice(2, 10);
export const countRequests = (c: Collection): number => c.requests.length + c.collections.reduce((n, x) => n + countRequests(x), 0);
export const countCollections = (c: Collection): number => c.collections.reduce((n, x) => n + 1 + countCollections(x), 0);
export const sameDraft = (a: SavedDraft, b: SavedDraft) => {
  const key = (d: SavedDraft) => { const r = reconcile(d); return JSON.stringify([r.method, r.url, r.body, bodyTypeOf(r), r.form ?? [], r.captures ?? [], r.params, r.headers, r.tests]); };
  return key(a) === key(b);
};

const mk = (id: string, name: string, method: Method, path: string, body = '', code = '200'): SavedRequest => ({
  id, name,
  draft: { method, url: `{{baseUrl}}${path}`, body, params: [], headers, tests: [{ on: true, name: `Status is ${code}`, kind: 'status', path: '', expected: code }] },
});
const upd = JSON.stringify({ title: 'Updated order note' }, null, 2);

export const defaultCollections: Collection[] = [
  { id: 'c-example', name: 'example',
    collections: [{ id: 'c-example-payments', name: 'Payments', collections: [], requests: [mk('r-create', 'Create order', 'POST', '/posts', requestBody, '201'), mk('r-get', 'Get order', 'GET', '/posts/1'), mk('r-void', 'Void payment', 'DELETE', '/posts/1')] }],
    requests: [mk('r-list', 'List orders', 'GET', '/posts?_limit=5'), mk('r-ship', 'Update shipping', 'PATCH', '/posts/1', upd), mk('r-replace', 'Replace order', 'PUT', '/posts/1', upd), mk('r-search', 'Search customers', 'GET', '/users')] },
];

/* Saved data from before nesting stored `folders`; fold them into child collections. Returns the same array when nothing needs converting. */
type Legacy = { id: string; name: string; requests?: SavedRequest[]; collections?: Legacy[]; folders?: { id: string; name: string; requests?: SavedRequest[] }[] };
const needs = (cs: Legacy[]): boolean => cs.some((c) => c.folders !== undefined || !c.collections || needs(c.collections));
const norm = (c: Legacy): Collection => ({
  id: c.id, name: c.name, requests: c.requests ?? [],
  collections: [...(c.collections ?? []).map(norm), ...(c.folders ?? []).map((f) => ({ id: f.id, name: f.name, requests: f.requests ?? [], collections: [] }))],
});
export const migrate = (cols: Collection[]): Collection[] => (needs(cols) ? (cols as Legacy[]).map(norm) : cols);

const mapTree = (cols: Collection[], fn: (c: Collection) => Collection): Collection[] => cols.map((c) => fn({ ...c, collections: mapTree(c.collections, fn) }));
const mapLists = (cols: Collection[], fn: (rs: SavedRequest[]) => SavedRequest[]) => mapTree(cols, (c) => ({ ...c, requests: fn(c.requests) }));

export function findCollection(cols: Collection[], id: string): Collection | undefined {
  for (const c of cols) { if (c.id === id) return c; const f = findCollection(c.collections, id); if (f) return f; }
  return undefined;
}
export const subtreeIds = (c: Collection): string[] => [c.id, ...c.collections.flatMap(subtreeIds)];
export const containsRequest = (c: Collection, id: string): boolean => c.requests.some((r) => r.id === id) || c.collections.some((x) => containsRequest(x, id));

export function findRequest(cols: Collection[], id: string, trail: string[] = []): { req: SavedRequest; col: Collection; path: string } | null {
  for (const c of cols) {
    const names = [...trail, c.name];
    const req = c.requests.find((r) => r.id === id);
    if (req) return { req, col: c, path: names.join(' / ') };
    const deeper = findRequest(c.collections, id, names);
    if (deeper) return deeper;
  }
  return null;
}

/** Every collection with its full "Parent / Child" path, for pickers. */
export function flattenCollections(cols: Collection[], trail: string[] = []): { id: string; label: string }[] {
  return cols.flatMap((c) => { const names = [...trail, c.name]; return [{ id: c.id, label: names.join(' / ') }, ...flattenCollections(c.collections, names)]; });
}

export const updateRequest = (cols: Collection[], id: string, fn: (r: SavedRequest) => SavedRequest) => mapLists(cols, (rs) => rs.map((r) => (r.id === id ? fn(r) : r)));
export const removeRequest = (cols: Collection[], id: string) => mapLists(cols, (rs) => rs.filter((r) => r.id !== id));
export const duplicateRequest = (cols: Collection[], id: string) =>
  mapLists(cols, (rs) => rs.flatMap((r) => (r.id === id ? [r, { ...r, id: newId(), name: `${r.name} copy` }] : [r])));
export const addRequest = (cols: Collection[], colId: string, req: SavedRequest) => mapTree(cols, (c) => (c.id === colId ? { ...c, requests: [...c.requests, req] } : c));

export function addCollection(cols: Collection[], name: string, parentId?: string): Collection[] {
  const c: Collection = { id: newId(), name, collections: [], requests: [] };
  return parentId ? mapTree(cols, (x) => (x.id === parentId ? { ...x, collections: [...x.collections, c] } : x)) : [...cols, c];
}
export const renameCollection = (cols: Collection[], id: string, name: string) => mapTree(cols, (c) => (c.id === id ? { ...c, name } : c));
export const removeCollection = (cols: Collection[], id: string): Collection[] => cols.filter((c) => c.id !== id).map((c) => ({ ...c, collections: removeCollection(c.collections, id) }));

export function moveRequest(cols: Collection[], reqId: string, t: Target): Collection[] {
  const item = findRequest(cols, reqId)?.req;
  if (!item || t.kind === 'root' || (t.kind === 'req' && t.id === reqId)) return cols;
  const rest = removeRequest(cols, reqId);
  if (t.kind === 'col') return mapTree(rest, (c) => (c.id === t.id ? { ...c, requests: [...c.requests, item] } : c));
  return mapLists(rest, (rs) => { const i = rs.findIndex((r) => r.id === t.id); return i < 0 ? rs : [...rs.slice(0, i), item, ...rs.slice(i)]; });
}

/** Re-parents or reorders a collection. Refuses to drop a collection into itself or one of its own descendants. */
export function moveCollection(cols: Collection[], id: string, t: Target): Collection[] {
  const node = findCollection(cols, id);
  if (!node || t.kind === 'req' || (t.kind === 'col' && subtreeIds(node).includes(t.id))) return cols;
  const rest = removeCollection(cols, id);
  if (t.kind === 'root') return [...rest, node];
  if (t.pos === 'before') {
    const ins = (cs: Collection[]): Collection[] => {
      const i = cs.findIndex((c) => c.id === t.id);
      return i >= 0 ? [...cs.slice(0, i), node, ...cs.slice(i)] : cs.map((c) => ({ ...c, collections: ins(c.collections) }));
    };
    return ins(rest);
  }
  return mapTree(rest, (c) => (c.id === t.id ? { ...c, collections: [...c.collections, node] } : c));
}

export function listRequests(cols: Collection[], trail: string[] = []): { req: SavedRequest; path: string }[] {
  return cols.flatMap((c) => { const names = [...trail, c.name]; return [...c.requests.map((req) => ({ req, path: names.join(' / ') })), ...listRequests(c.collections, names)]; });
}

/** Keeps collections whose name matches (with everything inside) and collections that contain a request matching by name, method or URL. */
export function filterTree(cols: Collection[], query: string): Collection[] {
  const needle = query.trim().toLowerCase();
  if (!needle) return cols;
  const hit = (r: SavedRequest) => `${r.name} ${r.draft.method} ${r.draft.url}`.toLowerCase().includes(needle);
  const walk = (cs: Collection[]): Collection[] => cs.flatMap((c) => {
    if (c.name.toLowerCase().includes(needle)) return [c];
    const requests = c.requests.filter(hit);
    const collections = walk(c.collections);
    return requests.length || collections.length ? [{ ...c, requests, collections }] : [];
  });
  return walk(cols);
}

const cloneCollection = (c: Collection): Collection => ({ id: newId(), name: c.name, requests: c.requests.map((r) => ({ ...r, id: newId() })), collections: c.collections.map(cloneCollection) });
/** Deep copy with fresh ids, placed right after the original. */
export function duplicateCollection(cols: Collection[], id: string): Collection[] {
  const copy = (list: Collection[]): Collection[] => list.flatMap((c) => (c.id === id ? [c, { ...cloneCollection(c), name: `${c.name} copy` }] : [{ ...c, collections: copy(c.collections) }]));
  return copy(cols);
}
