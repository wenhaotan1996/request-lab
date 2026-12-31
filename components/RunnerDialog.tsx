'use client';
import { useEffect, useRef, useState } from 'react';
import Dialog from './ui/Dialog';
import { btnOutline, btnPrimary, input, METHOD_COLOR } from '@/lib/ui';
import { collectRunItems, runItems, runReport, summarize, type RunItem, type RunResult, type RunStatus } from '@/lib/runner';
import type { Collection } from '@/lib/collections';
import type { VarMap } from '@/lib/env';
import { downloadText } from '@/lib/transfer';
import { fmtMs } from '@/lib/request';
import { notify } from '@/lib/notify';

type Props = { open: boolean; onClose: () => void; collection: Collection | null; envName: string; vars: VarMap; timeoutMs: number };
const MARK: Record<RunStatus, [string, string]> = { passed: ['✓', 'text-ok'], failed: ['✕', 'text-err'], error: ['!', 'text-err'], skipped: ['–', 'text-mut'], cancelled: ['–', 'text-warn'] };
const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`;

export default function RunnerDialog({ open, onClose, collection, envName, vars, timeoutMs }: Props) {
  const [all, setAll] = useState<RunItem[]>([]);
  const [items, setItems] = useState<RunItem[]>([]);
  const [results, setResults] = useState<(RunResult | null)[]>([]);
  const [running, setRunning] = useState(false);
  const [ran, setRan] = useState(false);
  const [current, setCurrent] = useState<number | null>(null);
  const [stopOnFail, setStopOnFail] = useState(false);
  const [delayMs, setDelayMs] = useState(0);
  const abort = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!open || !collection) return;
    const list = collectRunItems(collection);
    setAll(list); setItems(list); setResults([]); setRan(false); setRunning(false); setCurrent(null);
  }, [open]);

  const run = async (list: RunItem[]) => {
    const ac = new AbortController();
    abort.current = ac;
    setItems(list); setResults(list.map(() => null)); setRunning(true); setRan(true);
    const out = await runItems(list, { vars, timeoutMs, delayMs, stopOnFail, signal: ac.signal }, {
      onStart: setCurrent,
      onResult: (i, r) => setResults((rs) => rs.map((x, j) => (j === i ? r : x))),
    });
    setRunning(false); setCurrent(null);
    const s = summarize(out);
    const bad = s.failed + s.errored;
    notify(`Run finished: ${s.passed} passed, ${bad} failed${s.skipped ? `, ${s.skipped} skipped` : ''}`, bad ? 'warning' : 'success');
  };
  const close = () => { abort.current?.abort(); onClose(); };

  const finished = results.filter((r): r is RunResult => r !== null);
  const s = summarize(finished);
  const failedItems = items.filter((_, i) => results[i]?.status === 'failed' || results[i]?.status === 'error');
  const exportResults = () => downloadText(`run-${(collection?.name ?? 'collection').replace(/[^\w.-]+/g, '-').toLowerCase()}.json`, JSON.stringify(runReport(collection?.name ?? '', envName, finished), null, 2));

  const footer = running
    ? <button className={btnOutline} onClick={() => abort.current?.abort()}>Cancel run</button>
    : ran
      ? <><button className={btnOutline} onClick={exportResults}>Export results</button>
          {failedItems.length > 0 && <button className={btnOutline} onClick={() => run(failedItems)}>Re-run {failedItems.length} failed</button>}
          <button className={btnOutline} onClick={() => run(all)}>Re-run all</button><button className={btnPrimary} onClick={close}>Done</button></>
      : <><button className={btnOutline} onClick={close}>Close</button><button className={btnPrimary} disabled={!all.length} onClick={() => run(all)}>Run {plural(all.length, 'request')}</button></>;

  return (
    <Dialog open={open} onClose={close} size="lg" title={`Run “${collection?.name ?? ''}”`} footer={footer}>
      {!ran && (
        <div className="mb-3 grid gap-2">
          <p className="m-0 text-mut">{all.length ? `Runs ${plural(all.length, 'request')} in order using the “${envName}” environment, directly from the browser, with a ${timeoutMs / 1000} s timeout.` : 'This collection has no requests to run.'}</p>
          <label className="flex items-center gap-2"><input className="accent-acc" type="checkbox" checked={stopOnFail} onChange={(e) => setStopOnFail(e.target.checked)} /> Stop at the first failure</label>
          <label className="flex items-center gap-2">Delay between requests
            <select className={input} value={delayMs} onChange={(e) => setDelayMs(Number(e.target.value))}>{[[0, 'None'], [250, '250 ms'], [500, '500 ms'], [1000, '1 s'], [2000, '2 s']].map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></label>
          <p className="m-0 text-xs text-mut">Credentials from the Auth tab aren’t used in runs, because they aren’t saved. Keep keys in environment variables and reference them in a header, such as X-Api-Key: {'{{apiKey}}'}.</p>
        </div>
      )}
      {ran && (
        <div className="mb-3">
          <progress className="h-1.5 w-full accent-acc" value={finished.length} max={items.length} aria-label="Run progress" />
          <p className="m-0 mt-1.5 text-xs" role="status" aria-live="polite">
            <span className="text-ok">{s.passed} passed</span> · <span className={s.failed + s.errored ? 'text-err' : 'text-mut'}>{s.failed + s.errored} failed</span> · <span className="text-mut">{s.skipped + s.cancelled} not run</span>
            <span className="text-mut"> · {s.assertionsPassed}/{s.assertionsPassed + s.assertionsFailed} assertions passed · {fmtMs(s.ms)}</span>
          </p>
        </div>
      )}
      <ul className="m-0 list-none p-0">
        {items.map((it, i) => {
          const r = results[i];
          const [mark, tone] = r ? MARK[r.status] : i === current ? ['●', 'text-acc'] : ['○', 'text-mut'];
          const bad = r?.outcomes.filter((o) => o.status === 'fail') ?? [];
          const total = r?.outcomes.filter((o) => o.status !== 'skip').length ?? 0;
          return (
            <li key={`${it.id}-${i}`} className="border-b border-ln py-1.5">
              <div className="flex items-center gap-2">
                <span className={`w-4 flex-none text-center font-semibold ${tone}`} aria-label={r?.status ?? (i === current ? 'running' : 'waiting')}>{mark}</span>
                <span className={`min-w-[42px] font-mono text-[10px] font-semibold ${METHOD_COLOR[it.draft.method]}`}>{it.draft.method}</span>
                <span className="min-w-0 flex-1 truncate">{it.name} <span className="text-xs text-mut">{it.path}</span></span>
                {r?.code !== undefined && <span className="font-mono text-xs">{r.code}</span>}
                {r?.ms !== undefined && <span className="text-xs text-mut">{fmtMs(r.ms)}</span>}
                {r && total > 0 && <span className="text-xs text-mut">{total - bad.length}/{total}</span>}
              </div>
              {r?.note && <p className="m-0 ml-6 text-xs text-mut">{r.note}</p>}
              {r?.extracted && r.extracted.length > 0 && <p className="m-0 ml-6 text-xs text-mut">Saved {r.extracted.map((n) => `{{${n}}}`).join(', ')}</p>}
              {bad.length > 0 && (
                <details className="ml-6 text-xs">
                  <summary className="cursor-pointer text-err">{plural(bad.length, 'failed assertion')}</summary>
                  {bad.map((o, k) => <p key={k} className="m-0 mt-0.5 font-mono">{o.name}: expected {o.expected}, got {o.actual}</p>)}
                </details>
              )}
            </li>
          );
        })}
      </ul>
    </Dialog>
  );
}
