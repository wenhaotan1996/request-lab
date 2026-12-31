import type { Method, Row } from './data';
import type { Assertion } from './tests';
import type { BodyType } from './draft';
import type { Capture } from './extract';

export type Auth = { type: 'none' | 'bearer' | 'basic' | 'apikey'; token: string; username: string; password: string; keyName: string; keyValue: string; keyIn: 'header' | 'query' };
export const defaultAuth: Auth = { type: 'none', token: '', username: '', password: '', keyName: 'X-Api-Key', keyValue: '', keyIn: 'header' };
export type Draft = { method: Method; url: string; body: string; bodyType?: BodyType; form?: Row[]; captures?: Capture[]; params: Row[]; headers: Row[]; auth: Auth; tests: Assertion[] };

/** Adds credentials to the outgoing headers or URL. Throws if the browser rejects a header name or value. */
export function applyAuth(h: Headers, u: URL, a: Auth) {
  if (a.type === 'bearer' && a.token) h.set('Authorization', `Bearer ${a.token}`);
  if (a.type === 'basic' && (a.username || a.password)) {
    const bytes = new TextEncoder().encode(`${a.username}:${a.password}`);
    h.set('Authorization', `Basic ${btoa(String.fromCharCode(...bytes))}`);
  }
  if (a.type === 'apikey' && a.keyName && a.keyValue) {
    if (a.keyIn === 'header') h.set(a.keyName, a.keyValue);
    else u.searchParams.set(a.keyName, a.keyValue);
  }
}
export type Resp = { status: number; statusText: string; ms: number; size: number; headers: [string, string][]; body: string; binary: boolean; at: number; image?: { src: string; type: string } };
export type Result =
  | { kind: 'idle' }
  | { kind: 'loading' }
  | { kind: 'done'; res: Resp }
  | { kind: 'error'; title: string; detail: string };

/** Parses the URL and applies enabled query params. Returns null when it isn't a valid http(s) URL. */
export function buildUrl(url: string, params: Row[]): URL | null {
  try {
    const u = new URL(url.trim());
    if (!/^https?:$/.test(u.protocol)) return null;
    // Params are normally already in the URL. Only add the ones that aren't, so existing query text isn't re-encoded.
    const have = new URLSearchParams(u.search);
    params.filter((p) => p.on && p.k && have.get(p.k) !== p.v).forEach((p) => u.searchParams.set(p.k, p.v));
    return u;
  } catch {
    return null;
  }
}

export const fmtSize = (n: number) => (n < 1024 ? `${n} B` : n < 1048576 ? `${(n / 1024).toFixed(1)} KB` : `${(n / 1048576).toFixed(1)} MB`);
export const fmtMs = (n: number) => (n > 999 ? `${(n / 1000).toFixed(1)} s` : `${Math.round(n)} ms`);
