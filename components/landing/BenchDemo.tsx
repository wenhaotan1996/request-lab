'use client';
import { useEffect, useRef, useState } from 'react';
import { headers, requestBody } from '@/lib/data';
import { executeRequest, type ExecResult } from '@/lib/execute';
import { highlight } from '@/lib/highlight';
import { defaultAuth, fmtMs, fmtSize } from '@/lib/request';
import { defaultTests, runTests } from '@/lib/tests';

const ENDPOINT = 'https://jsonplaceholder.typicode.com/posts';
const SCALE = 800; // ms across the full ruler; matches the "under 800 ms" assertion
const pct = (ms: number) => Math.min(100, (ms / SCALE) * 100);
const pretty = (s: string) => { try { return JSON.stringify(JSON.parse(s), null, 2); } catch { return s; } };

function Ruler({ ms, state }: { ms: number; state: 'idle' | 'loading' | 'done' }) {
  return (
    <div className="border-y border-ln bg-pn2 px-4 pt-2 pb-1 sm:px-6">
      <div className="relative h-7">
        {state === 'idle'
          ? <p className="text-sm leading-7 text-mut">Response time is measured here</p>
          : <div className="flex h-full min-w-[74px] items-center justify-end rounded-r-sm bg-(--tape) px-2 font-mono text-sm font-medium text-(--tape-ink)" style={{ width: `${pct(ms)}%` }}>{fmtMs(ms)}</div>}
      </div>
      {/* Minor tick every 20 ms, major every 100 ms */}
      <div aria-hidden="true" className="h-3 bg-[linear-gradient(90deg,var(--ink)_1px,transparent_1px),linear-gradient(90deg,var(--sb)_1px,transparent_1px)] bg-[size:12.5%_100%,2.5%_50%] bg-repeat-x" />
      <div aria-hidden="true" className="relative flex font-mono text-[11px] text-mut">
        {[0, 100, 200, 300, 400, 500, 600, 700].map((n) => <span key={n} className="w-[12.5%] max-sm:even:invisible">{n}</span>)}
        <span className="absolute right-0">800 ms</span>
      </div>
    </div>
  );
}

/** A working request: same send, assertion and formatting code as the app itself. */
export default function BenchDemo() {
  const [body, setBody] = useState(requestBody);
  const [out, setOut] = useState<ExecResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const abort = useRef<AbortController | null>(null);

  useEffect(() => () => abort.current?.abort(), []);
  useEffect(() => {
    if (!loading) return;
    const t0 = performance.now();
    let id = requestAnimationFrame(function tick() { setElapsed(performance.now() - t0); id = requestAnimationFrame(tick); });
    return () => cancelAnimationFrame(id);
  }, [loading]);

  const send = async () => {
    if (loading) return;
    const ac = new AbortController();
    abort.current = ac;
    setElapsed(0); setOut(null); setLoading(true);
    const r = await executeRequest({ method: 'POST', url: ENDPOINT, body, bodyType: 'json', params: [], headers, auth: defaultAuth, tests: defaultTests }, { signal: ac.signal });
    if (ac.signal.aborted) return;
    setOut(r); setLoading(false);
  };

  const res = out?.kind === 'done' ? out.res : null;
  const outcomes = res ? runTests(defaultTests, res) : null;

  return (
    <div className="overflow-hidden rounded-xl bg-pn text-ink shadow-[0_24px_60px_-20px_#02221f99]">
      <form className="flex items-center gap-3 p-3 sm:px-6 sm:py-4" onSubmit={(e) => { e.preventDefault(); void send(); }}>
        <span className="font-mono text-sm font-medium text-(--POST)">POST</span>
        <span className="min-w-0 flex-1 truncate font-mono text-sm sm:text-base">{ENDPOINT}</span>
        <button aria-disabled={loading} className="h-11 cursor-pointer rounded-lg bg-acc px-6 font-semibold text-acc-fg hover:brightness-110 aria-disabled:cursor-wait aria-disabled:opacity-60">{loading ? 'Sending' : 'Send'}</button>
      </form>

      <Ruler ms={res ? res.ms : elapsed} state={loading ? 'loading' : res ? 'done' : 'idle'} />

      <div className="grid md:grid-cols-[1fr_1fr_1fr]">
        <div className="flex flex-col p-4 sm:px-6 md:border-r md:border-ln">
          <label htmlFor="bench-body" className="mb-2 text-sm font-medium">Body you send</label>
          <textarea id="bench-body" spellCheck={false} value={body} onChange={(e) => setBody(e.target.value)} className="min-h-[150px] flex-1 resize-none rounded-md border border-ln bg-pn2 p-3 font-mono text-[13px] leading-6" />
        </div>

        <div className="flex flex-col p-4 max-md:border-t max-md:border-ln sm:px-6 md:border-r md:border-ln" aria-live="polite">
          <p className="mb-2 flex justify-between gap-3 text-sm font-medium">What came back
            {res && <span className="font-mono font-medium"><span className={res.status < 400 ? 'text-ok' : 'text-err'}>{res.status} {res.statusText}</span> <span className="text-mut">{fmtSize(res.size)}</span></span>}
          </p>
          {res && <pre className="m-0 min-h-[150px] flex-1 overflow-auto rounded-md bg-pn2 p-3 font-mono text-[13px] leading-6" dangerouslySetInnerHTML={{ __html: highlight(pretty(res.body)) }} />}
          {out?.kind === 'error' && <p className="min-h-[150px] flex-1 rounded-md border border-err p-3 text-sm"><b className="text-err">{out.title}.</b> {out.detail}</p>}
          {!out && <p className="min-h-[150px] flex-1 rounded-md bg-pn2 p-3 text-sm text-mut">{loading ? 'Waiting for the server.' : 'Press Send. This is a real request, sent from your browser to a public test API.'}</p>}
        </div>

        <div className="p-4 max-md:border-t max-md:border-ln sm:px-6">
          <p className="mb-2 text-sm font-medium">Checks</p>
          <ul className="grid gap-1.5 text-sm">
            {defaultTests.map((t, i) => {
              const o = outcomes?.[i];
              return (
                <li key={t.name} className="flex gap-2">
                  <span aria-label={o?.status ?? 'not run'} className={`w-4 flex-none font-mono ${!o ? 'text-mut' : o.status === 'pass' ? 'text-ok' : 'text-err'}`}>{!o ? '○' : o.status === 'pass' ? '✓' : '✕'}</span>
                  <span>{t.name}{o?.status === 'fail' && <span className="block font-mono text-xs text-err">Expected: {o.expected}<br />Got: {o.actual}</span>}</span>
                </li>
              );
            })}
          </ul>
          {res && !body.includes('invoice') && <p className="mt-3 border-t border-ln pt-3 text-sm text-mut">To pass the last check, put the word “invoice” in the body and send again.</p>}
        </div>
      </div>
    </div>
  );
}
