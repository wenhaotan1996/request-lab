import { describe, expect, it } from 'vitest';
import { applyImport, countDuplicates, nameConflicts, parseImport, toNative, toPostman } from './transfer';
import { countRequests, defaultCollections, type Collection } from './collections';

const must = (text: string) => { const r = parseImport(text); if (!r.ok) throw new Error(r.error); return r.value; };
const col = (name: string, urls: string[] = []): Collection => ({ id: name, name, collections: [], requests: urls.map((u, i) => ({ id: `${name}${i}`, name: `R${i}`, draft: { method: 'GET', url: u, body: '', params: [], headers: [], tests: [] } })) });

const postman = JSON.stringify({ info: { name: 'Shop', schema: 'https://schema.getpostman.com/json/collection/v2.1.0/collection.json' }, item: [
  { name: 'Orders', item: [
    { name: 'Create', request: { method: 'POST', header: [{ key: 'X-A', value: '1' }, { key: 'X-B', value: '2', disabled: true }], url: { raw: 'https://api.test/orders' }, body: { mode: 'raw', raw: '{"a":1}' } } },
    { name: 'Login', request: { method: 'POST', url: 'https://api.test/login', body: { mode: 'urlencoded', urlencoded: [{ key: 'u', value: 'me' }] } } },
  ] },
  { name: 'Upload', request: { method: 'POST', url: 'https://api.test/up', body: { mode: 'formdata', formdata: [{ key: 'a', value: 'b', type: 'text' }, { key: 'f', type: 'file' }] } } },
  { name: 'Weird', request: { method: 'CONNECT', url: 'https://x' } },
] });

describe('parseImport', () => {
  it('rejects text that is not JSON, unknown formats and empty exports', () => {
    expect(parseImport('nope')).toEqual({ ok: false, error: 'This file isn’t valid JSON.' });
    expect(parseImport('{"hello":1}').ok).toBe(false);
    expect(parseImport('{"app":"request-lab","collections":[]}')).toEqual({ ok: false, error: 'The file doesn’t contain any collections.' });
  });
  it('round-trips a Request Lab export with new ids', () => {
    const v = must(toNative(defaultCollections));
    expect(v.format).toBe('request-lab');
    expect(v.requests).toBe(7);
    expect(v.subcollections).toBe(1);
    expect(v.collections[0].id).not.toBe(defaultCollections[0].id);
  });
  it('skips invalid requests and unnamed collections with warnings', () => {
    const bad = { app: 'request-lab', collections: [{ name: 'C', requests: [{ name: 'ok', draft: { method: 'get', url: 'u' } }, { name: 'bad', draft: { method: 'TRACE', url: 'u' } }, 5], collections: [{ requests: [] }] }] };
    const v = must(JSON.stringify(bad));
    expect(v.requests).toBe(1);
    expect(v.collections[0].requests[0].draft.method).toBe('GET');
    expect(v.warnings).toHaveLength(3);
  });
  it('imports Postman collections: folders, headers, raw, urlencoded and form bodies', () => {
    const v = must(postman);
    expect(v.format).toBe('postman');
    const shop = v.collections[0];
    expect(shop.name).toBe('Shop');
    expect(shop.collections[0].name).toBe('Orders');
    const [create, login] = shop.collections[0].requests;
    expect(create.draft.bodyType).toBe('json');
    expect(create.draft.headers.map((h) => [h.k, h.on])).toEqual([['X-A', true], ['X-B', false]]);
    expect(login.draft.bodyType).toBe('urlencoded');
    expect(login.draft.form?.[0]).toEqual({ on: true, k: 'u', v: 'me', d: '' });
    const upload = shop.requests[0];
    expect(upload.draft.bodyType).toBe('form');
    expect(upload.draft.form).toHaveLength(1);
    expect(v.requests).toBe(3);
    expect(v.warnings.join('|')).toMatch(/file field/);
    expect(v.warnings.join('|')).toMatch(/unsupported method/);
  });
});

describe('conflicts and applying an import', () => {
  const existing = [col('Shop', ['https://a/1']), col('Other')];
  it('finds clashing names and duplicate method + URL pairs', () => {
    expect(nameConflicts(existing, [col('Shop'), col('New')])).toEqual(['Shop']);
    expect(countDuplicates(existing, [col('New', ['https://a/1', 'https://a/2'])])).toBe(1);
  });
  it('keep both renames the imported collection, numbering repeats', () => {
    const once = applyImport(existing, [col('Shop')], 'keep');
    expect(once.map((c) => c.name)).toEqual(['Shop', 'Other', 'Shop (imported)']);
    expect(applyImport(once, [col('Shop')], 'keep').map((c) => c.name)).toContain('Shop (imported 2)');
  });
  it('replace removes the existing collection with the same name', () => {
    const out = applyImport(existing, [col('Shop', ['https://new'])], 'replace');
    expect(out.map((c) => c.name)).toEqual(['Other', 'Shop']);
    expect(out[1].requests[0].draft.url).toBe('https://new');
  });
});

describe('toPostman', () => {
  const sel: Collection[] = [{ id: 'c', name: 'Shop', requests: [{ id: 'r', name: 'Login', draft: { method: 'POST', url: 'https://a/l', body: '', bodyType: 'urlencoded', form: [{ on: true, k: 'u', v: 'me', d: '' }], params: [{ on: true, k: 'q', v: '1', d: '' }], headers: [{ on: true, k: 'Host', v: '', d: '', auto: true }, { on: true, k: 'X-A', v: '1', d: '' }], tests: [] } }], collections: [] }];
  it('names the file after a single collection and keeps form fields, params and custom headers only', () => {
    const out = JSON.parse(toPostman(sel, true));
    expect(out.info.name).toBe('Shop');
    const r = out.item[0].request;
    expect(r.body).toEqual({ mode: 'urlencoded', urlencoded: [{ key: 'u', value: 'me', disabled: false, type: 'text' }] });
    expect(r.url.raw).toBe('https://a/l?q=1');
    expect(r.header).toEqual([{ key: 'X-A', value: '1', disabled: false }]);
  });
  it('wraps several collections as folders of one file', () => {
    const out = JSON.parse(toPostman(sel, false));
    expect(out.info.name).toBe('Request Lab export');
    expect(out.item[0].name).toBe('Shop');
  });
  it('survives a round trip through the importer', () => expect(countRequests(must(toPostman(sel, true)).collections[0])).toBe(1));
});
