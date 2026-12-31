'use client';
import Dialog from './ui/Dialog';
import { btn, btnOutline, input, kbd } from '@/lib/ui';
import { useEffect, useState } from 'react';
import ConfirmDialog from './ConfirmDialog';
import { ACCENTS, type Settings } from '@/lib/settings';
import { notify } from '@/lib/notify';
import { clearData, exportData, usageLabel } from '@/lib/storage';

const SWATCH: Record<Settings['accent'], string> = { teal: 'bg-[#0b7a70]', indigo: 'bg-[#4a45c9]', rose: 'bg-[#be185d]', amber: 'bg-[#a35c00]' };

const BODY_LABEL = { none: 'None', json: 'JSON', text: 'Text', form: 'Form Data', urlencoded: 'URL-Encoded' } as const;

type Props = { open: boolean; onClose: () => void; settings: Settings; onChange: (p: Partial<Settings>) => void };

function Seg({ label, value, options, onPick }: { label: string; value: string; options: [string, string][]; onPick: (v: string) => void }) {
  return (
    <div className="inline-flex overflow-hidden rounded-md border border-ln [&>button]:h-7 [&>button]:rounded-none [&>button[aria-pressed=true]]:bg-acc-bg [&>button[aria-pressed=true]]:text-acc" role="group" aria-label={label}>
      {options.map(([v, t]) => <button className={btn} key={v} type="button" aria-pressed={value === v} onClick={() => onPick(v)}>{t}</button>)}
    </div>
  );
}

export default function SettingsDialog({ open, onClose, settings: s, onChange }: Props) {
  const [usage, setUsage] = useState('');
  const [confirm, setConfirm] = useState(false);
  useEffect(() => {
    if (open) { setUsage(usageLabel()); }
  }, [open]);

  return (
    <>
      <Dialog open={open} onClose={onClose} title="Settings" footer={<><button className={btnOutline} onClick={onClose}>Close</button></>}>
      <div>
          <h3 className="mt-4 mb-2 text-[11px] font-semibold uppercase tracking-[.05em] text-mut first:mt-0">Appearance</h3>
          <div className="mb-3 grid gap-1 [&>label]:font-medium [&_small]:text-mut"><span className="font-medium">Theme</span>
            <Seg label="Theme" value={s.theme} options={[['system', 'System'], ['light', 'Light'], ['dark', 'Dark']]} onPick={(v) => onChange({ theme: v as Settings['theme'] })} /></div>
          <div className="mb-3 grid gap-1 [&>label]:font-medium [&_small]:text-mut"><span className="font-medium">Accent color</span>
            <div className="mb-2 flex flex-wrap items-center gap-2 m-0!" >
              {(Object.entries(ACCENTS) as [Settings["accent"], [string, string]][]).map(([k, [name]]) => (
                <button key={k} type="button" className={`${SWATCH[k]} size-[26px] cursor-pointer rounded-full border-2 border-pn p-0 shadow-[0_0_0_1px_var(--ln)] aria-pressed:shadow-[0_0_0_2px_var(--ink)]`} aria-label={name} title={name} aria-pressed={s.accent === k} onClick={() => onChange({ accent: k })} />
              ))}
            </div></div>
          <div className="mb-3 grid gap-1 [&>label]:font-medium [&_small]:text-mut"><span className="font-medium">Interface density</span>
            <Seg label="Density" value={s.density} options={[['comfortable', 'Comfortable'], ['compact', 'Compact']]} onPick={(v) => onChange({ density: v as Settings['density'] })} /></div>

          <h3 className="mt-4 mb-2 text-[11px] font-semibold uppercase tracking-[.05em] text-mut first:mt-0">Editor and viewer</h3>
          <div className="mb-3 grid gap-1 [&>label]:font-medium [&_small]:text-mut"><label htmlFor="set-font" className="font-medium">Code font size</label>
            <select className={`${input} w-[100px]`} id="set-font" value={s.fontSize}  onChange={(e) => onChange({ fontSize: Number(e.target.value) })}>{[11, 12, 13, 14, 16].map((n) => <option key={n} value={n}>{n} px</option>)}</select></div>
          <div className="mb-3 grid gap-1 [&>label]:font-medium [&_small]:text-mut"><label className="mb-2 flex flex-wrap items-center gap-2 m-0!" ><input className="accent-acc" type="checkbox" checked={s.lineNumbers} onChange={(e) => onChange({ lineNumbers: e.target.checked })} /> Show line numbers</label>
            <label className="mb-2 flex flex-wrap items-center gap-2 m-0!" ><input className="accent-acc" type="checkbox" checked={s.wrap} onChange={(e) => onChange({ wrap: e.target.checked })} /> Wrap long lines in the response viewer</label></div>

          <div className="mb-3 grid gap-1 [&>label]:font-medium [&_small]:text-mut"><label className="mb-2 flex flex-wrap items-center gap-2 m-0!"><input className="accent-acc" type="checkbox" checked={s.syntax} onChange={(e) => onChange({ syntax: e.target.checked })} /> Syntax highlighting in editors and responses</label></div>

          <h3 className="mt-4 mb-2 text-[11px] font-semibold uppercase tracking-[.05em] text-mut first:mt-0">Requests</h3>
          <div className="mb-3 grid gap-1 [&>label]:font-medium [&_small]:text-mut"><label htmlFor="set-timeout" className="font-medium">Timeout (seconds)</label>
            <input className={`${input} w-[100px]`} id="set-timeout" type="number" min={1} max={120} key={s.timeoutMs} defaultValue={s.timeoutMs / 1000} 
              onBlur={(e) => onChange({ timeoutMs: Math.round(Math.min(120, Math.max(1, Number(e.target.value) || 30)) * 1000) })} />
            <small>Between 1 and 120. Applies to the next request you send.</small></div>

          <div className="mb-3 grid gap-1 [&>label]:font-medium [&_small]:text-mut"><label htmlFor="set-method">Default method for new requests</label>
            <select id="set-method" className={`${input} w-[120px]`} value={s.defaultMethod} onChange={(e) => onChange({ defaultMethod: e.target.value as Settings['defaultMethod'] })}>{['GET', 'POST', 'PUT', 'PATCH', 'DELETE'].map((m) => <option key={m}>{m}</option>)}</select></div>
          <div className="mb-3 grid gap-1 [&>label]:font-medium [&_small]:text-mut"><label htmlFor="set-body">Default body type</label>
            <select id="set-body" className={`${input} w-[160px]`} value={s.defaultBody} onChange={(e) => onChange({ defaultBody: e.target.value as Settings['defaultBody'] })}>{(['none', 'json', 'text', 'form', 'urlencoded'] as const).map((t) => <option key={t} value={t}>{BODY_LABEL[t]}</option>)}</select></div>

          <h3 className="mt-4 mb-2 text-[11px] font-semibold uppercase tracking-[.05em] text-mut first:mt-0">Responses</h3>
          <div className="mb-3 grid gap-1 [&>label]:font-medium [&_small]:text-mut"><span className="font-medium">Default JSON view</span>
            <Seg label="Default view" value={s.view} options={[['pretty', 'Pretty'], ['raw', 'Raw']]} onPick={(v) => onChange({ view: v as Settings['view'] })} /></div>
          <div className="mb-3 grid gap-1 [&>label]:font-medium [&_small]:text-mut"><span className="font-medium">JSON indentation</span>
            <Seg label="Indentation" value={String(s.indent)} options={[['2', '2 spaces'], ['4', '4 spaces']]} onPick={(v) => onChange({ indent: Number(v) as Settings['indent'] })} /></div>

          <h3 className="mt-4 mb-2 text-[11px] font-semibold uppercase tracking-[.05em] text-mut first:mt-0">History</h3>
          <div className="mb-3 grid gap-1 [&>label]:font-medium [&_small]:text-mut"><label htmlFor="set-hist" className="font-medium">Keep the last</label>
            <select className={`${input} w-[140px]`} id="set-hist" value={s.historyLimit}  onChange={(e) => onChange({ historyLimit: Number(e.target.value) })}>{[25, 50, 100, 200].map((n) => <option key={n} value={n}>{n} requests</option>)}</select>
            <small>Older entries are dropped automatically. Clear history from the sidebar.</small></div>

          <h3 className="mt-4 mb-2 text-[11px] font-semibold uppercase tracking-[.05em] text-mut first:mt-0">Local data</h3>
          <div className="mb-3 grid gap-1 [&>label]:font-medium [&_small]:text-mut"><small>{usage ? `${usage} stored in this browser.` : ''} The export includes environment secrets.</small>
            <div className="mb-2 flex flex-wrap items-center gap-2 m-0!" >
              <button type="button" className={btnOutline} onClick={() => { exportData(); notify('Backup exported', 'success'); }}>Export data</button>
              <button type="button" className={`${btnOutline} text-err`}  onClick={() => setConfirm(true)}>Clear local data</button>
            </div></div>

          <h3 className="mt-4 mb-2 text-[11px] font-semibold uppercase tracking-[.05em] text-mut first:mt-0">Keyboard shortcuts</h3>
          <table className="w-full border-collapse"><tbody>
            <tr><td className="border-b border-ln px-2 py-1.5 text-left align-top">Send request</td><td className="border-b border-ln px-2 py-1.5 text-left align-top"><kbd className={kbd}>⌘</kbd> <kbd className={kbd}>↵</kbd> or <kbd className={kbd}>Ctrl</kbd> <kbd className={kbd}>↵</kbd></td></tr>
            <tr><td className="border-b border-ln px-2 py-1.5 text-left align-top">Save request</td><td className="border-b border-ln px-2 py-1.5 text-left align-top"><kbd className={kbd}>⌘</kbd> <kbd className={kbd}>S</kbd> or <kbd className={kbd}>Ctrl</kbd> <kbd className={kbd}>S</kbd></td></tr>
          </tbody></table>
        </div>
        </Dialog>
      <ConfirmDialog open={confirm} title="Clear all local data?" confirmLabel="Clear data" onClose={() => setConfirm(false)} onConfirm={clearData}>
        This removes every collection, saved request, environment and setting from this browser, then reloads the page. Export a backup first if you need one. This can’t be undone.
      </ConfirmDialog>
    </>
  );
}
