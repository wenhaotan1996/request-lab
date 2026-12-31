'use client';
import { useState } from 'react';
import { btnIcon, btnOutline, input } from '@/lib/ui';
import { CAPTURE_NAME, type Capture } from '@/lib/extract';

type Props = { captures: Capture[]; onChange: (c: Capture[]) => void; session: Record<string, string>; onClearSession: () => void };
const SOURCES: [Capture['source'], string][] = [['json', 'JSON path'], ['header', 'Header'], ['status', 'Status code']];
const ROW = "mb-1.5 grid grid-cols-[24px_1fr_130px_1.4fr_28px] items-center gap-1.5 max-[699px]:grid-cols-[24px_1fr_28px] max-[699px]:[grid-template-areas:'c_n_x'_'._s_s'_'._p_p'] max-[699px]:[&>:nth-child(1)]:[grid-area:c] max-[699px]:[&>:nth-child(2)]:[grid-area:n] max-[699px]:[&>:nth-child(3)]:[grid-area:s] max-[699px]:[&>:nth-child(4)]:[grid-area:p] max-[699px]:[&>:nth-child(5)]:[grid-area:x]";

/** Pulls values out of this request's response and keeps them as {{variables}} for the requests that follow. */
export default function CapturePanel({ captures, onChange, session, onClearSession }: Props) {
  const [reveal, setReveal] = useState(false);
  const set = (i: number, p: Partial<Capture>) => onChange(captures.map((c, j) => (j === i ? { ...c, ...p } : c)));
  const names = Object.keys(session);
  return (
    <section className="mt-5 border-t border-ln pt-3" aria-labelledby="cap-title">
      <h3 id="cap-title" className="m-0 text-[11px] font-semibold tracking-[.05em] text-mut uppercase">Save from response</h3>
      <p className="mt-1 mb-2 text-xs text-mut">Saved values become <code className="font-mono">{'{{name}}'}</code> variables for later requests in this tab and in collection runs. They are kept in memory only.</p>
      {captures.map((c, i) => {
        const bad = c.name !== '' && !CAPTURE_NAME.test(c.name);
        return (
          <div className={ROW} key={i}>
            <input className="accent-acc" type="checkbox" checked={c.on} onChange={(e) => set(i, { on: e.target.checked })} aria-label="Enabled" />
            <input className={`${input} font-mono text-xs`} value={c.name} onChange={(e) => set(i, { name: e.target.value })} placeholder="variable name" aria-label="Variable name" aria-invalid={bad} title={bad ? 'Use letters, numbers, _ . and -' : undefined} />
            <select className={input} value={c.source} onChange={(e) => set(i, { source: e.target.value as Capture['source'] })} aria-label="Where to read it from">{SOURCES.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select>
            <input className={`${input} font-mono text-xs`} value={c.source === 'status' ? '' : c.path} disabled={c.source === 'status'} onChange={(e) => set(i, { path: e.target.value })} placeholder={c.source === 'header' ? 'Header name' : c.source === 'json' ? '$.data.token' : 'the status code'} aria-label="Path or header name" />
            <button className={btnIcon} onClick={() => onChange(captures.filter((_, j) => j !== i))} aria-label="Remove">✕</button>
          </div>
        );
      })}
      <button className={btnOutline} onClick={() => onChange([...captures, { on: true, name: '', source: 'json', path: '' }])}>＋ Add value to save</button>
      {names.length > 0 && (
        <div className="mt-3 rounded-md border border-ln bg-pn2 p-2 text-xs">
          <div className="mb-1 flex items-center gap-2"><b className="font-medium">Saved in this tab</b><span className="flex-1" />
            <button className={`${btnOutline} h-6!`} aria-pressed={reveal} onClick={() => setReveal((r) => !r)}>{reveal ? 'Hide values' : 'Show values'}</button>
            <button className={`${btnOutline} h-6!`} onClick={onClearSession}>Clear</button></div>
          <ul className="m-0 list-none p-0 font-mono">{names.map((n) => <li key={n} className="truncate">{`{{${n}}}`} = {reveal ? session[n] : '••••••'}</li>)}</ul>
        </div>
      )}
    </section>
  );
}
