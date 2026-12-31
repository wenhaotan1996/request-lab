import { describe, expect, it } from 'vitest';
import { bodyTypeOf, buildPayload, generatedHeaders, parseQuery, reconcile, splitUrl, syncFromParams, syncFromUrl } from './draft';
import { defaultAuth, type Draft } from './request';

const row = (k: string, v: string, on = true, d = '') => ({ on, k, v, d });
const draft = (p: Partial<Draft> = {}): Draft => ({ method: 'POST', url: 'https://api.test/items', body: '', params: [], headers: [], auth: defaultAuth, tests: [], ...p });

describe('query string and params table', () => {
  it('splits a URL into base, query and hash', () => expect(splitUrl('https://h/p?a=1&b=2#top')).toEqual({ base: 'https://h/p', query: 'a=1&b=2', hash: '#top' }));
  it('parses and decodes pairs', () => expect(parseQuery('a=1&b=x%20y&c').map((r) => [r.k, r.v])).toEqual([['a', '1'], ['b', 'x y'], ['c', '']]));
  it('rewrites the URL from enabled rows only, keeping {{variables}} readable and the hash', () => {
    const r = syncFromParams({ url: '{{baseUrl}}/p?old=1#top' }, [row('a', 'b c'), row('x', 'y', false), row('t', '{{tok}}')]);
    expect(r.url).toBe('{{baseUrl}}/p?a=b%20c&t={{tok}}#top');
  });
  it('rebuilds the table from the URL, keeping descriptions and disabled rows', () => {
    const r = syncFromUrl({ params: [row('a', '1', true, 'note'), row('off', 'z', false)] }, 'https://h/p?a=2&n=3');
    expect(r.params.map((p) => [p.k, p.v, p.d, p.on])).toEqual([['a', '2', 'note', true], ['n', '3', '', true], ['off', 'z', '', false]]);
  });
  it('round-trips awkward values', () => {
    const rows = [row('q', 'a&b=c+d'), row('pct', '100%')];
    const back = parseQuery(splitUrl(syncFromParams({ url: 'https://h' }, rows).url).query);
    expect(back.map((r) => [r.k, r.v])).toEqual([['q', 'a&b=c+d'], ['pct', '100%']]);
  });
});

describe('reconcile (older drafts)', () => {
  const legacy = { url: 'https://h/p', params: [row('expand', 'customer')], headers: [{ on: true, k: 'Host', v: '<calculated>', d: '', auto: true }, row('Accept', 'x')] };
  it('adds enabled params missing from the URL and drops stored auto headers', () => {
    const r = reconcile(legacy);
    expect(r.url).toBe('https://h/p?expand=customer');
    expect(r.headers).toHaveLength(1);
  });
  it('keeps unrelated query text and is idempotent', () => {
    const r = reconcile({ ...legacy, url: 'https://h/p?keep=1' });
    expect(r.url).toBe('https://h/p?keep=1&expand=customer');
    expect(reconcile(r)).toBe(r);
  });
  it('leaves consistent drafts untouched', () => {
    const ok = { url: 'https://h/p?a=1', params: [row('a', '1')], headers: [] };
    expect(reconcile(ok)).toBe(ok);
  });
});

describe('request body', () => {
  it('treats a non-empty body with no type as JSON, an empty one as none', () => { expect(bodyTypeOf({ body: '{}' })).toBe('json'); expect(bodyTypeOf({ body: '' })).toBe('none'); });
  it('sends JSON and text with the right content type', () => {
    expect(buildPayload({ method: 'POST', body: '{"a":1}' })).toEqual({ body: '{"a":1}', contentType: 'application/json' });
    expect(buildPayload({ method: 'PUT', body: 'hi', bodyType: 'text' })).toEqual({ body: 'hi', contentType: 'text/plain' });
  });
  it('never sends a body on GET or when empty', () => {
    expect(buildPayload({ method: 'GET', body: 'x', bodyType: 'text' })).toEqual({});
    expect(buildPayload({ method: 'POST', body: '  ', bodyType: 'json' })).toEqual({});
  });
  it('encodes URL-encoded forms, skipping disabled and unnamed rows', () => {
    const p = buildPayload({ method: 'POST', body: '', bodyType: 'urlencoded', form: [row('a', 'b c'), row('d', 'e', false), row('', 'x')] });
    expect(p).toEqual({ body: 'a=b%20c', contentType: 'application/x-www-form-urlencoded' });
  });
  it('builds multipart bodies with the given boundary', () => {
    const p = buildPayload({ method: 'POST', body: '', bodyType: 'form', form: [row('k', 'v'), row('we"ird', '1')] }, 'B');
    expect(p.contentType).toBe('multipart/form-data; boundary=B');
    expect(p.body).toBe('--B\r\nContent-Disposition: form-data; name="k"\r\n\r\nv\r\n--B\r\nContent-Disposition: form-data; name="we%22ird"\r\n\r\n1\r\n--B--\r\n');
  });
});

describe('generated headers', () => {
  it('lists Host, Content-Type and Content-Length for a JSON body', () => {
    const d = draft({ body: '{"a":1}' });
    expect(generatedHeaders(d, d)).toEqual([['Host', 'api.test', 'From the URL'], ['Content-Type', 'application/json', 'From the body type'], ['Content-Length', '7', 'Calculated when sent']]);
  });
  it('counts bytes, not characters, for Content-Length', () => {
    const d = draft({ body: '€', bodyType: 'text' });
    expect(generatedHeaders(d, d).find(([k]) => k === 'Content-Length')?.[1]).toBe('3');
  });
  it('hides Content-Type when the user set their own, and masks credentials', () => {
    const d = draft({ body: '{}', headers: [row('content-type', 'application/vnd.api+json')], auth: { ...defaultAuth, type: 'bearer', token: 'secret' } });
    const out = generatedHeaders(d, d);
    expect(out.some(([k]) => k === 'Content-Type')).toBe(false);
    expect(out.find(([k]) => k === 'Authorization')?.[1]).toBe('Bearer ••••••');
    expect(JSON.stringify(out)).not.toContain('secret');
  });
});
