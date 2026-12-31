'use client';
import { btnIcon, btnOutline, btnPrimary, input } from '@/lib/ui';
import { KINDS, type Assertion, type Kind, type Outcome } from '@/lib/tests';

type Props = { tests: Assertion[]; onChange: (t: Assertion[]) => void; report: Outcome[] | null; canRun: boolean; onRun: () => void };

export default function TestsPanel({ tests, onChange, report, canRun, onRun }: Props) {
  const set = (i: number, p: Partial<Assertion>) => onChange(tests.map((t, j) => (j === i ? { ...t, ...p } : t)));
  const n = (s: Outcome['status']) => report?.filter((o) => o.status === s).length ?? 0;
  return (
    <>
      {tests.map((t, i) => (
        <div className="mb-1.5 grid grid-cols-[24px_1.3fr_1.3fr_1fr_1fr_28px] items-center gap-1.5 compact:mb-[3px] max-[699px]:grid-cols-[24px_1fr_36px] max-[699px]:[grid-template-areas:'c_n_x'_'._t_t'_'._p_e'] max-[699px]:[&>:nth-child(1)]:[grid-area:c] max-[699px]:[&>:nth-child(2)]:[grid-area:n] max-[699px]:[&>:nth-child(3)]:[grid-area:t] max-[699px]:[&>:nth-child(4)]:[grid-area:p] max-[699px]:[&>:nth-child(5)]:[grid-area:e] max-[699px]:[&>:nth-child(6)]:[grid-area:x]" key={i}>
          <input className="accent-acc" type="checkbox" checked={t.on} onChange={(e) => set(i, { on: e.target.checked })} aria-label="Enabled" />
          <input className={input} value={t.name} onChange={(e) => set(i, { name: e.target.value })} placeholder="Test name" aria-label="Test name" />
          <select className={input} value={t.kind} onChange={(e) => set(i, { kind: e.target.value as Kind })} aria-label="Assertion type">
            {KINDS.map(([k, label]) => <option key={k} value={k}>{label}</option>)}
          </select>
          <input className={`${input} font-mono text-xs`} value={t.path} disabled={!t.kind.startsWith('json')} onChange={(e) => set(i, { path: e.target.value })} placeholder="$.property.path" aria-label="JSON property path" />
          <input className={`${input} font-mono text-xs`} value={t.expected} disabled={t.kind === 'json-exists'} onChange={(e) => set(i, { expected: e.target.value })} placeholder={t.kind === 'time' ? 'ms' : 'Expected'} aria-label="Expected value" />
          <button type="button" className={btnIcon} onClick={() => onChange(tests.filter((_, j) => j !== i))} aria-label="Remove assertion">✕</button>
        </div>
      ))}
      <div className="mb-2 flex flex-wrap items-center gap-2 [&>label]:w-[84px] [&>label]:text-mut">
        <button type="button" className={btnOutline} onClick={() => onChange([...tests, { on: true, name: '', kind: 'status', path: '', expected: '200' }])}>＋ Add assertion</button>
        <span className="flex-1" />
        <button type="button" className={btnPrimary} disabled={!canRun || !tests.length} onClick={onRun}>Run tests</button>
      </div>
      {!report && <p className="text-mut">{tests.length ? 'Send the request to run these tests against the response.' : 'No assertions yet. Add one to check the response.'}</p>}
      {report && <>
        <div className="mt-2.5 mb-1.5 flex flex-wrap gap-2.5 font-medium"><span className="text-ok">✓ {n('pass')} passed</span><span className="text-err">✕ {n('fail')} failed</span><span className="text-mut">– {n('skip')} skipped</span></div>
        {report.map((o, i) => o.status === 'fail' ? (
          <details className="my-1 rounded-md border border-err px-2 [&>summary]:px-0 [&>summary]:py-1.5 [&>summary]:text-err [&>div]:pb-2 [&>div]:pl-4 [&>div]:font-mono [&>div]:text-xs" key={i}><summary>✕ {o.name}</summary><div>Expected: {o.expected}<br />Actual: {o.actual}{o.note && <><br />{o.note}</>}</div></details>
        ) : (
          <div className="flex gap-2 py-1 text-[12.5px]" key={i}><span className={`font-mono text-[11px] font-medium ${o.status === 'pass' ? 'text-ok' : 'text-mut'}`}>{o.status === 'pass' ? '✓' : '–'}</span>{o.name}{o.status === 'skip' && <span className="text-mut"> · skipped</span>}</div>
        ))}
      </>}
    </>
  );
}
