import type { Row } from './data';
import type { Draft } from './request';

export type BodyType = 'none' | 'json' | 'text' | 'form' | 'urlencoded';
/** Drafts saved before body types existed have no bodyType: a non-empty body was JSON. */
export const bodyTypeOf = (d: { bodyType?: BodyType; body: string }): BodyType => d.bodyType ?? (d.body.trim() ? 'json' : 'none');

/* ---------- query string <-> params table ---------- */
// {{variables}} stay readable in the URL instead of being percent-encoded.
const enc = (s: string) => encodeURIComponent(s).replace(/%7B%7B/gi, '{{').replace(/%7D%7D/gi, '}}');
const dec = (s: string) => { try { return decodeURIComponent(s.replace(/\+/g, ' ')); } catch { return s; } };

export function splitUrl(url: string) {
  const h = url.indexOf('#');
  const hash = h >= 0 ? url.slice(h) : '';
  const rest = h >= 0 ? url.slice(0, h) : url;
  const q = rest.indexOf('?');
  return { base: q >= 0 ? rest.slice(0, q) : rest, query: q >= 0 ? rest.slice(q + 1) : '', hash };
}
export const parseQuery = (query: string): Row[] => query.split('&').filter(Boolean).map((pair) => {
  const i = pair.indexOf('=');
  return { on: true, k: dec(i >= 0 ? pair.slice(0, i) : pair), v: dec(i >= 0 ? pair.slice(i + 1) : ''), d: '' };
});
export const buildQuery = (rows: Row[]) => rows.filter((r) => r.on && r.k).map((r) => `${enc(r.k)}=${enc(r.v)}`).join('&');
const join = (base: string, query: string, hash: string) => base + (query ? `?${query}` : '') + hash;

/** The params table changed: rewrite the URL's query from its enabled rows. */
export function syncFromParams(d: { url: string }, rows: Row[]) {
  const { base, hash } = splitUrl(d.url);
  return { params: rows, url: join(base, buildQuery(rows), hash) };
}
/** The URL changed: the table shows what's in the query, and keeps disabled rows and descriptions. */
export function syncFromUrl(d: { params: Row[] }, url: string) {
  const desc = new Map(d.params.filter((p) => p.on).map((p) => [p.k, p.d]));
  const parsed = parseQuery(splitUrl(url).query).map((p) => ({ ...p, d: desc.get(p.k) ?? '' }));
  return { url, params: [...parsed, ...d.params.filter((p) => !p.on)] };
}
/** Older drafts applied enabled params only when sending, and stored auto header rows. Bring them in line; returns the same object when nothing changes. */
export function reconcile<T extends { url: string; params: Row[]; headers: Row[] }>(d: T): T {
  const { base, query, hash } = splitUrl(d.url);
  const have = parseQuery(query);
  const enabled = d.params.filter((p) => p.on && p.k);
  const missing = enabled.some((p) => !have.some((h) => h.k === p.k && h.v === p.v));
  const headers = d.headers.filter((h) => !h.auto);
  if (!missing && headers.length === d.headers.length) return d;
  const merged = missing ? [...have.filter((h) => !enabled.some((p) => p.k === h.k)), ...enabled] : have;
  return { ...d, headers, url: missing ? join(base, buildQuery(merged), hash) : d.url };
}

/* ---------- request body ---------- */
/** The body string and content type that will actually be sent. GET never sends a body. */
export function buildPayload(d: Pick<Draft, 'method' | 'body' | 'form' | 'bodyType'>, boundary = `----RequestLab${Math.random().toString(36).slice(2)}`): { body?: string; contentType?: string } {
  if (d.method === 'GET') return {};
  const t = bodyTypeOf(d);
  if (t === 'json' || t === 'text') return d.body.trim() ? { body: d.body, contentType: t === 'json' ? 'application/json' : 'text/plain' } : {};
  const rows = (d.form ?? []).filter((r) => r.on && r.k);
  if (!rows.length) return {};
  if (t === 'urlencoded') return { body: rows.map((r) => `${enc(r.k)}=${enc(r.v)}`).join('&'), contentType: 'application/x-www-form-urlencoded' };
  if (t === 'form') {
    const parts = rows.map((r) => `--${boundary}\r\nContent-Disposition: form-data; name="${r.k.replace(/"/g, '%22')}"\r\n\r\n${r.v}\r\n`).join('');
    return { body: `${parts}--${boundary}--\r\n`, contentType: `multipart/form-data; boundary=${boundary}` };
  }
  return {};
}

/** Headers the app adds itself, shown read-only in the Headers tab: [name, value, where it comes from]. */
export function generatedHeaders(d: Draft, resolved: Draft): [string, string, string][] {
  const out: [string, string, string][] = [];
  try { out.push(['Host', new URL(resolved.url).host, 'From the URL']); } catch { /* invalid URL: nothing to show */ }
  const p = buildPayload(resolved, '----RequestLabBoundary');
  const custom = resolved.headers.some((h) => h.on && h.k.toLowerCase() === 'content-type');
  if (p.contentType && !custom) out.push(['Content-Type', p.contentType, 'From the body type']);
  if (p.body !== undefined) out.push(['Content-Length', String(new TextEncoder().encode(p.body).length), 'Calculated when sent']);
  const a = d.auth;
  if (a.type === 'bearer' && a.token) out.push(['Authorization', 'Bearer ••••••', 'From the Auth tab']);
  if (a.type === 'basic' && (a.username || a.password)) out.push(['Authorization', 'Basic ••••••', 'From the Auth tab']);
  if (a.type === 'apikey' && a.keyIn === 'header' && a.keyName && a.keyValue) out.push([a.keyName, '••••••', 'From the Auth tab']);
  return out;
}
