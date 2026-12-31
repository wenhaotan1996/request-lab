'use client';
import Dialog from './ui/Dialog';
import { btnOutline, btnPrimary, input } from '@/lib/ui';
import { useEffect, useRef, useState, type DragEvent } from 'react';
import { countCollections, countRequests, findCollection, flattenCollections, type Collection } from '@/lib/collections';
import { applyImport, countDuplicates, downloadText, nameConflicts, parseImport, toNative, toPostman, type Format, type ParseOutcome, type Strategy } from '@/lib/transfer';
import { tabBtn } from '@/lib/ui';
import { fmtSize } from '@/lib/request';
import { notify } from '@/lib/notify';

type Tab = 'import' | 'export';
type Props = { open: boolean; tab: Tab; onClose: () => void; cols: Collection[]; scope?: string; onApply: (next: (c: Collection[]) => Collection[]) => void };
const MAX_BYTES = 5 * 1024 * 1024;
const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`;
const stats = (cs: Collection[]) => ({ cols: cs.length + cs.reduce((n, c) => n + countCollections(c), 0), reqs: cs.reduce((n, c) => n + countRequests(c), 0) });

export default function TransferDialog({ open, tab: initialTab, onClose, cols, scope: initialScope, onApply }: Props) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [tab, setTab] = useState<Tab>('import');
  const [over, setOver] = useState(false);
  const [file, setFile] = useState<{ name: string; size: number } | null>(null);
  const [parsed, setParsed] = useState<ParseOutcome | null>(null);
  const [reading, setReading] = useState(false);
  const [strategy, setStrategy] = useState<Strategy>('keep');
  const [done, setDone] = useState<string | null>(null);
  const [format, setFormat] = useState<Format>('request-lab');
  const [scope, setScope] = useState('all');
  const [exported, setExported] = useState<string | null>(null);

  useEffect(() => {
    if (open) { setTab(initialTab); setFile(null); setParsed(null); setDone(null); setExported(null); setStrategy('keep'); setScope(initialScope ?? 'all'); }
  }, [open]);

  const load = async (f: File) => {
    setDone(null); setFile({ name: f.name, size: f.size }); setParsed(null);
    if (f.size > MAX_BYTES) { setParsed({ ok: false, error: `This file is ${fmtSize(f.size)}. The limit is 5 MB.` }); return; }
    setReading(true);
    try { setParsed(parseImport(await f.text())); } catch { setParsed({ ok: false, error: 'The file couldn’t be read.' }); }
    setReading(false);
  };
  const onDrop = (e: DragEvent) => { e.preventDefault(); setOver(false); const f = e.dataTransfer.files[0]; if (f) void load(f); };

  const value = parsed?.ok ? parsed.value : null;
  const conflicts = value ? nameConflicts(cols, value.collections) : [];
  const dupes = value ? countDuplicates(cols, value.collections) : 0;
  const doImport = () => {
    if (!value) return;
    onApply((c) => applyImport(c, value.collections, strategy));
    const msg = `Imported ${plural(value.requests, 'request')} in ${plural(stats(value.collections).cols, 'collection')}.`;
    setDone(msg); notify(msg, 'success');
  };

  const flat = flattenCollections(cols);
  const single = scope !== 'all';
  const sel = single ? [findCollection(cols, scope)].filter((c): c is Collection => !!c) : cols;
  const sStats = stats(sel);
  const doExport = () => {
    const base = single ? sel[0].name.replace(/[^\w.-]+/g, '-').toLowerCase() : 'request-lab-collections';
    const filename = format === 'postman' ? `${base}.postman_collection.json` : `${base}.json`;
    downloadText(filename, format === 'postman' ? toPostman(sel, single) : toNative(sel));
    const msg = `Exported ${plural(sStats.reqs, 'request')} to ${filename}.`;
    setExported(msg); notify(msg, 'success');
  };

  return (
    <Dialog open={open} onClose={onClose} title="Import and export" footer={<>{tab === 'import' && !done && <><button className={btnOutline} onClick={onClose}>Cancel</button><button className={btnPrimary} disabled={!value || reading} onClick={doImport}>{value ? `Import ${plural(value.requests, 'request')}` : 'Import'}</button></>}
        {tab === 'export' && !exported && <><button className={btnOutline} onClick={onClose}>Cancel</button><button className={btnPrimary} disabled={!sel.length} onClick={doExport}>Export</button></>}
        {((tab === 'import' && done) || (tab === 'export' && exported)) && <button className={btnPrimary} onClick={onClose}>Done</button>}</>}>
      <div>
      <div className="-mx-4 -mt-3.5 mb-3.5 flex gap-0.5 overflow-x-auto border-b border-ln px-3" role="tablist">
        {(['import', 'export'] as const).map((t) => <button key={t} role="tab" className={tabBtn} aria-selected={tab === t} onClick={() => setTab(t)}>{t === 'import' ? 'Import' : 'Export'}</button>)}
      </div>
        {tab === 'import' && (done ? (
          <div className="my-1 flex items-start gap-2.5 rounded-lg border border-ln p-3.5 [&_h4]:m-0 [&_h4]:mb-0.5 [&_p]:mt-0 [&_p]:mb-2 [&_p]:text-mut"><span aria-hidden="true">✓</span><div><h4>Import complete</h4><p className="m-0!" >{done}</p></div></div>
        ) : <>
          <div className={`rounded-lg border border-dashed px-4 py-[22px] text-center ${over ? 'border-acc bg-acc-bg' : 'border-sb'}`} onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={onDrop}>
            <p className="m-0 mb-0.5"><b>Drop a file here</b></p>
            <p className="m-0 mb-2.5 text-mut">Request Lab export or Postman Collection v2.1 · .json, up to 5 MB</p>
            <button type="button" className={btnOutline} onClick={() => fileRef.current?.click()}>Browse files</button>
            <input ref={fileRef} type="file" accept=".json,application/json" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) void load(f); e.target.value = ''; }} />
          </div>
          {reading && <p className="text-mut" role="status" aria-busy="true">Reading {file?.name}…</p>}
          {parsed && !parsed.ok && <div className="my-1 flex items-start gap-2.5 rounded-lg border p-3.5 [&_h4]:m-0 [&_h4]:mb-0.5 [&_p]:mt-0 [&_p]:mb-2 [&_p]:text-mut border-err mt-[12px]" role="alert" ><span aria-hidden="true">✕</span><div><h4>Can’t import {file?.name}</h4><p className="m-0!" >{parsed.error}</p></div></div>}
          {value && file && <div className="mt-[12px]" >
            <table className="w-full border-collapse"><tbody>
              <tr><th className="border-b border-ln px-2 py-1.5 text-left align-top text-[11px] font-medium text-mut">File</th><td className="border-b border-ln px-2 py-1.5 text-left align-top">{file.name} · {fmtSize(file.size)}</td></tr>
              <tr><th className="border-b border-ln px-2 py-1.5 text-left align-top text-[11px] font-medium text-mut">Format</th><td className="border-b border-ln px-2 py-1.5 text-left align-top">{value.format === 'postman' ? 'Postman Collection v2.1' : 'Request Lab export'}</td></tr>
              <tr><th className="border-b border-ln px-2 py-1.5 text-left align-top text-[11px] font-medium text-mut">Contents</th><td className="border-b border-ln px-2 py-1.5 text-left align-top">{plural(stats(value.collections).cols, 'collection')} · {plural(value.requests, 'request')}</td></tr>
            </tbody></table>
            {conflicts.length > 0 && <div className="my-1 flex items-start gap-2.5 rounded-lg border p-3.5 [&_h4]:m-0 [&_h4]:mb-0.5 [&_p]:mt-0 [&_p]:mb-2 [&_p]:text-mut border-warn mt-[12px]" ><span aria-hidden="true">⚠</span><div>
              <h4>{plural(conflicts.length, 'collection')} already exist{conflicts.length === 1 ? 's' : ''}</h4>
              <p>{conflicts.map((n) => `“${n}”`).join(', ')}</p>
              <select className={input} aria-label="When a collection already exists" value={strategy} onChange={(e) => setStrategy(e.target.value as Strategy)}>
                <option value="keep">Keep both (rename the imported one)</option><option value="replace">Replace the existing collection</option>
              </select>
              {strategy === 'replace' && <p className="mt-2 text-err" >The existing collections and their requests will be removed.</p>}
            </div></div>}
            {dupes > 0 && <div className="my-1 flex items-start gap-2.5 rounded-lg border p-3.5 [&_h4]:m-0 [&_h4]:mb-0.5 [&_p]:mt-0 [&_p]:mb-2 [&_p]:text-mut border-warn mt-[12px]" ><span aria-hidden="true">⚠</span><div><h4>Possible duplicates</h4><p className="m-0!" >{plural(dupes, 'imported request')} {dupes === 1 ? 'has' : 'have'} the same method and URL as a saved request.</p></div></div>}
            {value.warnings.length > 0 && <div className="my-1 flex items-start gap-2.5 rounded-lg border p-3.5 [&_h4]:m-0 [&_h4]:mb-0.5 [&_p]:mt-0 [&_p]:mb-2 [&_p]:text-mut border-warn mt-[12px]" ><span aria-hidden="true">⚠</span><div>
              <h4>{plural(value.warnings.length, 'problem')} found</h4>
              <ul className="m-0 list-disc pl-[18px]">{value.warnings.slice(0, 5).map((w, i) => <li key={i}>{w}</li>)}{value.warnings.length > 5 && <li>…and {value.warnings.length - 5} more</li>}</ul>
            </div></div>}
          </div>}
        </>)}

        {tab === 'export' && (exported ? (
          <div className="my-1 flex items-start gap-2.5 rounded-lg border border-ln p-3.5 [&_h4]:m-0 [&_h4]:mb-0.5 [&_p]:mt-0 [&_p]:mb-2 [&_p]:text-mut"><span aria-hidden="true">✓</span><div><h4>Export complete</h4><p className="m-0!" >{exported}</p></div></div>
        ) : <>
          <div className="mb-3 grid gap-1 [&>label]:font-medium [&_small]:text-mut"><label htmlFor="ex-format">Format</label>
            <select className={input} id="ex-format" value={format} onChange={(e) => setFormat(e.target.value as Format)}><option value="request-lab">Request Lab JSON (keeps assertions)</option><option value="postman">Postman Collection v2.1</option></select>
            {format === 'postman' && <small>Postman files keep method, URL, headers and raw bodies. Assertions and auth aren’t included.</small>}</div>
          <div className="mb-3 grid gap-1 [&>label]:font-medium [&_small]:text-mut"><label htmlFor="ex-scope">Scope</label>
            <select className={input} id="ex-scope" value={scope} onChange={(e) => setScope(e.target.value)}><option value="all">All collections</option>{flat.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}</select></div>
          <p className="text-mut">{sel.length ? `${plural(sStats.reqs, 'request')} in ${plural(sStats.cols, 'collection')} will be exported.` : 'There’s nothing to export yet.'} Environments aren’t included.</p>
        </>)}
      </div>
      </Dialog>
  );
}
