'use client';
import Dialog from './ui/Dialog';
import { btnDanger, btnIcon, btnOutline, input } from '@/lib/ui';
import { useState, type Dispatch, type SetStateAction } from 'react';
import { notify } from '@/lib/notify';
import type { EnvStore, Environment, Variable } from '@/lib/env';

type Props = { open: boolean; onClose: () => void; store: EnvStore; setStore: Dispatch<SetStateAction<EnvStore>>; missing: string[]; url: string; resolvedUrl: string };
const uid = () => Math.random().toString(36).slice(2, 9);

export default function EnvDialog({ open, onClose, store, setStore, missing, url, resolvedUrl }: Props) {
  const [shown, setShown] = useState<Set<number>>(new Set());
  const [confirm, setConfirm] = useState(false);
  
  const env = store.envs.find((e) => e.id === store.active) ?? store.envs[0];
  const upd = (fn: (e: Environment) => Environment) => setStore((s) => ({ ...s, envs: s.envs.map((e) => (e.id === env.id ? fn(e) : e)) }));
  const setVar = (i: number, p: Partial<Variable>) => upd((e) => ({ ...e, vars: e.vars.map((x, j) => (j === i ? { ...x, ...p } : x)) }));
  const create = (e: Environment) => { setStore((s) => ({ active: e.id, envs: [...s.envs, e] })); setConfirm(false); setShown(new Set()); notify(`Created “${e.name}”`, 'success'); };
  const remove = () => { setStore((s) => { const envs = s.envs.filter((e) => e.id !== env.id); return { active: envs[0].id, envs }; }); setConfirm(false); notify(`Deleted “${env.name}”`, 'success'); };

  return (
    <Dialog open={open} onClose={onClose} title="Environments" size="lg">
      <div>
        <div className="mb-2 flex flex-wrap items-center gap-2">
          <select className={input} aria-label="Active environment" value={env.id} onChange={(e) => { setStore((s) => ({ ...s, active: e.target.value })); setConfirm(false); setShown(new Set()); }}>
            {store.envs.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
          </select>
          <input className={`${input} flex-1 min-w-[120px]`} aria-label="Environment name" value={env.name} onChange={(e) => upd((x) => ({ ...x, name: e.target.value }))}  />
          <span className="rounded-[5px] px-2 py-0.5 font-mono text-xs font-semibold bg-ok/15 text-ok">Active</span>
        </div>
        <div className="mb-2 flex flex-wrap items-center gap-2">
          <button className={btnOutline} onClick={() => create({ id: uid(), name: 'New environment', vars: [{ on: true, name: 'baseUrl', value: '', secret: false, desc: '' }] })}>＋ New</button>
          <button className={btnOutline} onClick={() => create({ ...env, id: uid(), name: `${env.name} copy`, vars: env.vars.map((x) => ({ ...x })) })}>Duplicate</button>
          {!confirm
            ? <button className={`${btnOutline} text-err`} disabled={store.envs.length < 2} onClick={() => setConfirm(true)} >Delete</button>
            : <><span className="text-mut">Delete “{env.name}” and its variables?</span><button className={btnDanger} onClick={remove}>Delete</button><button className={btnOutline} onClick={() => setConfirm(false)}>Cancel</button></>}
        </div>

        <div className="grid grid-cols-[24px_minmax(80px,1fr)_minmax(110px,1.4fr)_92px_minmax(80px,1fr)_30px] items-center gap-1.5 max-sm:grid-cols-[24px_1fr_36px] max-sm:[grid-template-areas:'c_n_x'_'._v_v'_'._t_d'] max-sm:[&>:nth-child(1)]:[grid-area:c] max-sm:[&>:nth-child(2)]:[grid-area:n] max-sm:[&>:nth-child(3)]:[grid-area:v] max-sm:[&>:nth-child(4)]:[grid-area:t] max-sm:[&>:nth-child(5)]:[grid-area:d] max-sm:[&>:nth-child(6)]:[grid-area:x] max-sm:hidden text-[11px] text-mut mb-1"><span /><span>Name</span><span>Value</span><span>Type</span><span>Description</span><span /></div>
        {env.vars.map((x, i) => (
          <div className="mb-1.5 grid grid-cols-[24px_minmax(80px,1fr)_minmax(110px,1.4fr)_92px_minmax(80px,1fr)_30px] items-center gap-1.5 max-sm:grid-cols-[24px_1fr_36px] max-sm:[grid-template-areas:'c_n_x'_'._v_v'_'._t_d'] max-sm:[&>:nth-child(1)]:[grid-area:c] max-sm:[&>:nth-child(2)]:[grid-area:n] max-sm:[&>:nth-child(3)]:[grid-area:v] max-sm:[&>:nth-child(4)]:[grid-area:t] max-sm:[&>:nth-child(5)]:[grid-area:d] max-sm:[&>:nth-child(6)]:[grid-area:x]" key={i}>
            <input className="accent-acc" type="checkbox" checked={x.on} onChange={(e) => setVar(i, { on: e.target.checked })} aria-label="Enabled" />
            <input className={`${input} font-mono text-xs`} value={x.name} onChange={(e) => setVar(i, { name: e.target.value.replace(/\s/g, '') })} placeholder="name" aria-label="Variable name" />
            <span className="flex gap-[4px] min-w-[0px]" >
              <input className={`${input} font-mono text-xs flex-1 min-w-[0px]`}  type={x.secret && !shown.has(i) ? 'password' : 'text'} value={x.value} onChange={(e) => setVar(i, { value: e.target.value })} placeholder="value" aria-label="Variable value" autoComplete="off" />
              {x.secret && <button className={btnOutline} aria-pressed={shown.has(i)} onClick={() => setShown((s) => { const n = new Set(s); if (n.has(i)) n.delete(i); else n.add(i); return n; })}>{shown.has(i) ? 'Hide' : 'Show'}</button>}
            </span>
            <select className={input} value={x.secret ? 'secret' : 'default'} onChange={(e) => setVar(i, { secret: e.target.value === 'secret' })} aria-label="Variable type"><option value="default">Default</option><option value="secret">Secret</option></select>
            <input className={input} value={x.desc} onChange={(e) => setVar(i, { desc: e.target.value })} placeholder="Description" aria-label="Description" />
            <button className={btnIcon} onClick={() => upd((e) => ({ ...e, vars: e.vars.filter((_, j) => j !== i) }))} aria-label={`Remove ${x.name || 'variable'}`}>✕</button>
          </div>
        ))}
        <button className={btnOutline} onClick={() => upd((e) => ({ ...e, vars: [...e.vars, { on: true, name: '', value: '', secret: false, desc: '' }] }))}>＋ Add variable</button>

        {missing.length > 0 && <div className="my-1 flex items-start gap-2.5 rounded-lg border p-3.5 [&_h4]:m-0 [&_h4]:mb-0.5 [&_p]:mt-0 [&_p]:mb-2 [&_p]:text-mut border-warn mt-[12px]" ><span aria-hidden="true">⚠</span><div><h4>Missing in {env.name}</h4><p className="m-0!" >The current request uses {missing.map((m) => `{{${m}}}`).join(', ')}, which {missing.length > 1 ? 'aren’t' : 'isn’t'} defined or enabled. Sending is blocked until they are.</p></div></div>}
        <p className="font-mono text-xs text-mut break-all" >{url} → {resolvedUrl}</p>
        <p className="text-mut">Changes save automatically in this browser. Values are stored unencrypted, so keep real production secrets out of here on a shared computer.</p>
      </div>
    </Dialog>
  );
}
