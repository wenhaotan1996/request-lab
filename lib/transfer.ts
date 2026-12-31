import { countCollections, countRequests, listRequests, newId, type Collection, type SavedRequest } from './collections';
import { type Method, type Row } from './data';
import { bodyTypeOf, reconcile, type BodyType } from './draft';
import type { Capture } from './extract';
import { KINDS, type Assertion } from './tests';

export type Format = 'request-lab' | 'postman';
export type Strategy = 'keep' | 'replace';
export type Parsed = { format: Format; collections: Collection[]; requests: number; subcollections: number; warnings: string[] };
export type ParseOutcome = { ok: true; value: Parsed } | { ok: false; error: string };

const METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'];
const BODY_TYPES = ['none', 'json', 'text', 'form', 'urlencoded'];
const isJson = (s: string) => { try { JSON.parse(s); return true; } catch { return false; } };
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const str = (v: unknown, d = '') => (typeof v === 'string' ? v : d);
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);

/* ---------- import: Request Lab ---------- */
const rows = (v: unknown): Row[] => arr(v).filter(isObj).map((r) => ({ on: r.on !== false, k: str(r.k), v: str(r.v), d: str(r.d), ...(r.auto === true ? { auto: true } : {}) }));
const captures = (v: unknown): Capture[] => arr(v).filter(isObj).filter((c) => ['json', 'header', 'status'].includes(str(c.source)))
  .map((c) => ({ on: c.on !== false, name: str(c.name), source: c.source as Capture['source'], path: str(c.path) }));
const assertions = (v: unknown): Assertion[] => arr(v).filter(isObj).filter((t) => KINDS.some(([k]) => k === t.kind))
  .map((t) => ({ on: t.on !== false, name: str(t.name), kind: t.kind as Assertion['kind'], path: str(t.path), expected: str(t.expected) }));

function nativeRequest(v: unknown, path: string, warn: string[]): SavedRequest | null {
  if (!isObj(v) || !isObj(v.draft)) { warn.push(`${path}: not a request, skipped`); return null; }
  const d = v.draft;
  const method = str(d.method).toUpperCase();
  if (!METHODS.includes(method)) { warn.push(`${path}: unsupported method “${str(d.method)}”, skipped`); return null; }
  return { id: newId(), name: str(v.name) || 'Untitled request', draft: { method: method as Method, url: str(d.url), body: str(d.body), params: rows(d.params), headers: rows(d.headers), tests: assertions(d.tests), ...(BODY_TYPES.includes(str(d.bodyType)) ? { bodyType: str(d.bodyType) as BodyType } : {}), form: rows(d.form), captures: captures(d.captures) } };
}
function nativeCollection(v: unknown, trail: string, warn: string[]): Collection | null {
  if (!isObj(v) || typeof v.name !== 'string' || !v.name.trim()) { warn.push(`${trail || 'Top level'}: a collection without a name was skipped`); return null; }
  const path = trail ? `${trail} › ${v.name}` : v.name;
  return {
    id: newId(), name: v.name,
    collections: arr(v.collections).map((c) => nativeCollection(c, path, warn)).filter((c): c is Collection => !!c),
    requests: arr(v.requests).map((r) => nativeRequest(r, `${path} › ${isObj(r) ? str(r.name, '?') : '?'}`, warn)).filter((r): r is SavedRequest => !!r),
  };
}

/* ---------- import: Postman Collection v2.1 (raw bodies and headers only) ---------- */
function pmFolder(name: string, items: unknown[], trail: string, warn: string[]): Collection {
  const path = trail ? `${trail} › ${name}` : name;
  const col: Collection = { id: newId(), name: name || 'Untitled', collections: [], requests: [] };
  for (const it of items) {
    if (!isObj(it)) continue;
    const label = str(it.name, 'Untitled');
    if (Array.isArray(it.item)) { col.collections.push(pmFolder(label, it.item, path, warn)); continue; }
    if (!isObj(it.request)) { warn.push(`${path} › ${label}: no request, skipped`); continue; }
    const r = it.request;
    const method = str(r.method, 'GET').toUpperCase();
    if (!METHODS.includes(method)) { warn.push(`${path} › ${label}: unsupported method “${method}”, skipped`); continue; }
    const url = typeof r.url === 'string' ? r.url : isObj(r.url) ? str(r.url.raw) : '';
    const custom: Row[] = arr(r.header).filter(isObj).map((h) => ({ on: h.disabled !== true, k: str(h.key), v: str(h.value), d: str(h.description) }));
    let body = '';
    let bodyType: BodyType | undefined;
    let form: Row[] = [];
    if (isObj(r.body)) {
      const mode = r.body.mode;
      if (mode === 'raw') { body = str(r.body.raw); bodyType = isJson(body) ? 'json' : 'text'; }
      else if (mode === 'urlencoded' || mode === 'formdata') {
        const list = arr(mode === 'urlencoded' ? r.body.urlencoded : r.body.formdata).filter(isObj);
        const files = list.filter((x) => x.type === 'file').length;
        if (files) warn.push(`${path} › ${label}: ${files} file field${files > 1 ? 's' : ''} not imported`);
        form = list.filter((x) => x.type !== 'file').map((x) => ({ on: x.disabled !== true, k: str(x.key), v: str(x.value), d: '' }));
        bodyType = mode === 'urlencoded' ? 'urlencoded' : 'form';
      } else if (mode) warn.push(`${path} › ${label}: ${str(mode)} body not imported`);
    }
    col.requests.push({ id: newId(), name: label, draft: { method: method as Method, url, body, params: [], headers: custom, tests: [], ...(bodyType ? { bodyType } : {}), form } });
  }
  return col;
}

export function parseImport(text: string): ParseOutcome {
  let data: unknown;
  try { data = JSON.parse(text); } catch { return { ok: false, error: 'This file isn’t valid JSON.' }; }
  const warnings: string[] = [];
  let format: Format;
  let collections: Collection[];
  if (isObj(data) && data.app === 'request-lab' && Array.isArray(data.collections)) {
    format = 'request-lab';
    collections = data.collections.map((c) => nativeCollection(c, '', warnings)).filter((c): c is Collection => !!c);
  } else if (isObj(data) && isObj(data.info) && Array.isArray(data.item)) {
    format = 'postman';
    collections = [pmFolder(str(data.info.name, 'Imported collection'), data.item, '', warnings)];
  } else {
    return { ok: false, error: 'Unrecognized file. Expected a Request Lab export or a Postman Collection v2.1 file.' };
  }
  if (!collections.length) return { ok: false, error: 'The file doesn’t contain any collections.' };
  return { ok: true, value: { format, collections, warnings,
    requests: collections.reduce((n, c) => n + countRequests(c), 0), subcollections: collections.reduce((n, c) => n + countCollections(c), 0) } };
}

/** Top-level names that already exist, and how many incoming requests share a method and URL with a saved one. */
export const nameConflicts = (existing: Collection[], incoming: Collection[]) => incoming.filter((c) => existing.some((e) => e.name === c.name)).map((c) => c.name);
export function countDuplicates(existing: Collection[], incoming: Collection[]): number {
  const key = (r: SavedRequest) => `${r.draft.method} ${r.draft.url}`;
  const seen = new Set(listRequests(existing).map(({ req }) => key(req)));
  return listRequests(incoming).filter(({ req }) => seen.has(key(req))).length;
}

export function applyImport(existing: Collection[], incoming: Collection[], strategy: Strategy): Collection[] {
  if (strategy === 'replace') {
    const names = new Set(incoming.map((c) => c.name));
    return [...existing.filter((c) => !names.has(c.name)), ...incoming];
  }
  const taken = new Set(existing.map((c) => c.name));
  return [...existing, ...incoming.map((c) => {
    let name = c.name;
    for (let i = 1; taken.has(name); i++) name = i === 1 ? `${c.name} (imported)` : `${c.name} (imported ${i})`;
    taken.add(name);
    return { ...c, name };
  })];
}

/* ---------- export ---------- */
export const toNative = (cols: Collection[]) => JSON.stringify({ app: 'request-lab', version: 1, exportedAt: new Date().toISOString(), collections: cols }, null, 2);

const fullUrl = (d: SavedRequest['draft']) => reconcile(d).url;
const pmBody = (d: SavedRequest['draft']) => {
  if (d.method === 'GET') return {};
  const t = bodyTypeOf(d);
  if (t === 'json' || t === 'text') return d.body.trim() ? { body: { mode: 'raw', raw: d.body, options: { raw: { language: t } } } } : {};
  const fields = (d.form ?? []).filter((r) => r.k).map((r) => ({ key: r.k, value: r.v, disabled: !r.on, type: 'text' }));
  return t === 'urlencoded' ? { body: { mode: 'urlencoded', urlencoded: fields } } : t === 'form' ? { body: { mode: 'formdata', formdata: fields } } : {};
};
const pmRequest = (r: SavedRequest): unknown => ({
  name: r.name,
  request: {
    method: r.draft.method,
    header: r.draft.headers.filter((h) => !h.auto && h.k).map((h) => ({ key: h.k, value: h.v, disabled: !h.on })),
    url: { raw: fullUrl(r.draft) },
    ...pmBody(r.draft),
  },
});
const pmFolderOut = (c: Collection): unknown => ({ name: c.name, item: [...c.collections.map(pmFolderOut), ...c.requests.map(pmRequest)] });

/** One Postman file always holds one collection: a single selection becomes it, several become folders of one wrapper. */
export function toPostman(sel: Collection[], single: boolean) {
  const item = single && sel[0] ? [...sel[0].collections.map(pmFolderOut), ...sel[0].requests.map(pmRequest)] : sel.map(pmFolderOut);
  return JSON.stringify({ info: { name: single && sel[0] ? sel[0].name : 'Request Lab export', schema: 'https://schema.getpostman.com/json/collection/v2.1.0/collection.json' }, item }, null, 2);
}

export function downloadText(filename: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  Object.assign(document.createElement('a'), { href: url, download: filename }).click();
  URL.revokeObjectURL(url);
}
