import { applyAuth, buildUrl, type Draft, type Resp, type Result } from './request';
import { buildPayload } from './draft';
import { imageFromBuffer } from './binary';

export type ExecOptions = { timeoutMs?: number; signal?: AbortSignal };
export type ExecResult = Exclude<Result, { kind: 'idle' } | { kind: 'loading' }>;

/** Sends one request directly from the browser and reports what happened. Never throws. `signal` cancels it. */
export async function executeRequest(d: Draft, { timeoutMs = 30_000, signal }: ExecOptions = {}): Promise<ExecResult> {
  const u = buildUrl(d.url, d.params);
  if (!u) return { kind: 'error', title: 'Invalid URL', detail: 'Enter a full URL starting with http:// or https://.' };
  const h = new Headers();
  const payload = buildPayload(d);
  try {
    d.headers.filter((r) => r.on && r.k && !r.auto).forEach((r) => h.set(r.k, r.v));
    if (payload.contentType && !h.has('Content-Type')) h.set('Content-Type', payload.contentType);
    applyAuth(h, u, d.auth);
  } catch (e) {
    return { kind: 'error', title: 'Invalid header or credential', detail: (e as Error).message };
  }

  const c = new AbortController();
  const onAbort = () => c.abort();
  if (signal?.aborted) c.abort(); else signal?.addEventListener('abort', onAbort);
  let timedOut = false;
  const timer = setTimeout(() => { timedOut = true; c.abort(); }, timeoutMs);
  const t0 = performance.now();
  try {
    const r = await fetch(u, { method: d.method, headers: h, body: payload.body, signal: c.signal });
    const binary = /^(image|audio|video)\/|octet-stream|pdf|zip/.test(r.headers.get('content-type') ?? '');
    let body = '';
    let size = 0;
    let image: Resp['image'];
    if (binary) { const buf = await r.arrayBuffer(); size = buf.byteLength; image = imageFromBuffer(buf, r.headers.get('content-type') ?? ''); }
    else { body = await r.text(); size = new Blob([body]).size; }
    const headers: [string, string][] = [];
    r.headers.forEach((v, k) => headers.push([k, v]));
    return { kind: 'done', res: { status: r.status, statusText: r.statusText, ms: performance.now() - t0, size, headers, body, binary, at: Date.now(), ...(image ? { image } : {}) } };
  } catch {
    if (c.signal.aborted) {
      return timedOut
        ? { kind: 'error', title: `Timed out after ${timeoutMs / 1000} s`, detail: 'No response arrived in time. Check the URL or try again.' }
        : { kind: 'error', title: 'Request cancelled', detail: 'You stopped this request before a response arrived.' };
    }
    return { kind: 'error', title: 'Network or CORS error', detail: `The browser couldn’t complete the request to ${u.host}. The server may be unreachable, or it doesn’t allow requests from this origin (CORS).` };
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', onAbort);
  }
}
