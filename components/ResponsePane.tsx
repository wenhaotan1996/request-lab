'use client';
import { badgeBase, btn, btnIcon, btnOutline, input, msgBox } from '@/lib/ui';
import { useState, type ReactNode } from 'react';
import Tabs, { type TabDef } from './Tabs';
import { fmtMs, fmtSize, type Resp, type Result } from '@/lib/request';
import { esc, highlight, markMatches } from '@/lib/highlight';
import JsonTree from './JsonTree';
import { allContainers, defaultOpen, matchAncestors } from '@/lib/jsonTree';
import { parseSetCookie } from '@/lib/cookies';
import { imageExtension } from '@/lib/binary';
import { copyText, notify } from '@/lib/notify';

const MAX_LINES = 2000;
const LONG = 120;
const TH = 'border-b border-ln px-2 py-1.5 text-left align-top text-[11px] font-medium text-mut';
const TD = 'border-b border-ln px-2 py-1.5 text-left align-top';

const Message = ({ icon, title, tone, children }: { icon: string; title: string; tone?: 'err' | 'wn'; children?: ReactNode }) => (
  <div className={`${msgBox} ${tone === 'err' ? 'border-err' : tone === 'wn' ? 'border-warn' : 'border-ln'}`}><span aria-hidden="true">{icon}</span><div><h4>{title}</h4><p className="m-0!" >{children}</p></div></div>
);

function ImagePreview({ image, size }: { image: NonNullable<Resp['image']>; size: number }) {
  const [fit, setFit] = useState(true);
  const [dim, setDim] = useState('');
  return (
    <>
      <div className="mb-2 flex flex-wrap items-center gap-2 text-xs text-mut">
        <div className="inline-flex overflow-hidden rounded-md border border-ln [&>button]:h-7 [&>button]:rounded-none [&>button[aria-pressed=true]]:bg-acc-bg [&>button[aria-pressed=true]]:text-acc">
          <button className={btn} aria-pressed={fit} onClick={() => setFit(true)}>Fit</button>
          <button className={btn} aria-pressed={!fit} onClick={() => setFit(false)}>Actual size</button>
        </div>
        <span>{image.type}{dim && ` · ${dim}`} · {fmtSize(size)}</span>
      </div>
      <div className="overflow-auto rounded-md border border-ln bg-[conic-gradient(#0000000d_25%,transparent_0_50%,#0000000d_0_75%,transparent_0)] bg-[length:16px_16px] p-2">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={image.src} alt="Response image" className={fit ? 'mx-auto max-h-[360px] max-w-full object-contain' : 'max-w-none'} onLoad={(e) => setDim(`${e.currentTarget.naturalWidth}×${e.currentTarget.naturalHeight}`)} />
      </div>
    </>
  );
}

function BodyPanel({ res, view, indent }: { res: Resp; view: 'pretty' | 'raw'; indent: number }) {
  const [mode, setMode] = useState<'pretty' | 'raw' | 'preview' | 'tree'>(view === 'raw' ? 'raw' : 'pretty');
  const [expanded, setExpanded] = useState<Set<string> | null>(null);
  const [q, setQ] = useState('');
  if (res.image) return <ImagePreview image={res.image} size={res.size} />;
  if (res.binary) return <Message icon="▦" title="Unsupported binary response">This response ({fmtSize(res.size)}) can’t be shown as text.</Message>;
  if (!res.body) return <Message icon="∅" title="Empty body">The server returned {res.status} with no content.</Message>;
  const ct = res.headers.find(([k]) => k.toLowerCase() === 'content-type')?.[1] ?? '';
  const isHtml = /text\/html/i.test(ct);
  let json: unknown;
  let isJson = true;
  try { json = JSON.parse(res.body); } catch { isJson = false; }
  const text = isJson ? JSON.stringify(json, null, mode === 'raw' ? 0 : indent) : res.body;
  const all = text.split('\n');
  const lines = all.slice(0, MAX_LINES);
  const needle = q.trim();
  const matches = needle ? text.toLowerCase().split(needle.toLowerCase()).length - 1 : 0;
  // The tree opens two levels by default; searching also opens every branch that holds a match.
  const openSet = isJson && mode === 'tree' ? new Set([...(expanded ?? defaultOpen(json)), ...matchAncestors(json, needle)]) : new Set<string>();
  const toggle = (p: string) => setExpanded((s) => { const n = new Set(s ?? defaultOpen(json)); if (n.has(p)) n.delete(p); else n.add(p); return n; });
  const options: [typeof mode, string][] | null = isJson ? [['pretty', 'Pretty'], ['raw', 'Raw'], ['tree', 'Tree']] : isHtml ? [['pretty', 'Source'], ['preview', 'Preview']] : null;
  return (
    <>
      <div className="mb-2 flex flex-wrap items-center gap-1.5 [&_input]:min-w-[120px] [&_input]:flex-1">
        {options && <div className="inline-flex overflow-hidden rounded-md border border-ln [&>button]:h-7 [&>button]:rounded-none [&>button[aria-pressed=true]]:bg-acc-bg [&>button[aria-pressed=true]]:text-acc">
          {options.map(([m, label]) => <button key={m} className={btn} aria-pressed={mode === m} onClick={() => setMode(m)}>{label}</button>)}
        </div>}
        <span className="text-mut">{isJson ? 'JSON' : isHtml ? 'HTML' : 'Text'}</span>
        <input className={input} type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search response" aria-label="Search response" />
        {needle && <span className="text-xs text-mut" role="status">{matches ? `${matches} match${matches === 1 ? '' : 'es'}` : 'No matches'}</span>}
        <button className={btnOutline} onClick={() => copyText(res.body)}>Copy</button>
        <button className={btnOutline} onClick={() => { const s = getSelection()?.toString(); if (s) copyText(s, 'Selection copied'); else notify('Select some text in the response first', 'warning'); }}>Copy selection</button>
      </div>
      {mode === 'tree' && isJson
        ? <JsonTree value={json} open={openSet} needle={needle} onToggle={toggle} onExpandAll={() => setExpanded(allContainers(json))} onCollapseAll={() => setExpanded(new Set(['$']))} />
        : mode === 'preview' && isHtml
        ? <iframe sandbox="" srcDoc={res.body} title="HTML preview" className="h-[360px] w-full rounded-md border border-ln bg-white" />
        : <div className="max-h-full overflow-auto rounded-md border border-ln bg-pn2 py-1.5 font-mono text-[length:var(--ed-size,12px)] leading-5 plain:[&_span]:text-inherit">
          {lines.map((l, i) => (
            <div className="flex min-w-max whitespace-pre wrap:min-w-0 wrap:whitespace-pre-wrap wrap:[&>span]:[overflow-wrap:anywhere]" key={i}><i className="w-9 flex-none pr-2.5 text-right text-gt not-italic select-none no-ln:hidden">{i + 1}</i><span dangerouslySetInnerHTML={{ __html: markMatches(isJson ? highlight(l) : esc(l), needle) }} /></div>
          ))}
        </div>}
      {(mode === 'pretty' || mode === 'raw') && all.length > MAX_LINES && <p className="text-mut">Showing the first {MAX_LINES.toLocaleString()} of {all.length.toLocaleString()} lines. Use Download for the full response.</p>}
    </>
  );
}

function HeadersPanel({ headers }: { headers: [string, string][] }) {
  const [q, setQ] = useState('');
  const [open, setOpen] = useState<Set<number>>(new Set());
  const rows = headers.map((h, i) => [h, i] as const).filter(([h]) => h.join(' ').toLowerCase().includes(q.toLowerCase()));
  const toggle = (i: number) => setOpen((s) => { const n = new Set(s); if (n.has(i)) n.delete(i); else n.add(i); return n; });
  return (
    <>
      <div className="mb-2 flex flex-wrap items-center gap-1.5 [&_input]:min-w-[120px] [&_input]:flex-1"><input className={input} type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search headers" aria-label="Search headers" /></div>
      <div className="overflow-x-auto"><table className="w-full border-collapse">
        <thead><tr><th className={TH}>Name</th><th className={TH}>Value</th><th className={TH} /></tr></thead>
        <tbody>
          {rows.map(([[k, v], i]) => (
            <tr key={i}>
              <td className={`${TD} font-mono text-xs font-medium whitespace-nowrap`}>{k}</td>
              <td className={`${TD} font-mono text-xs break-all`}>
                {v.length > LONG && !open.has(i) ? `${v.slice(0, LONG)}…` : v}
                {v.length > LONG && <button className={`${btn} ml-1 h-5! px-1! text-[11px] text-acc`} aria-expanded={open.has(i)} onClick={() => toggle(i)}>{open.has(i) ? 'Show less' : 'Show more'}</button>}
              </td>
              <td className={TD}><button className={`${btnIcon} tip`} data-tip="Copy value" aria-label={`Copy ${k}`} onClick={() => copyText(v)}>⧉</button></td>
            </tr>
          ))}
          {!rows.length && <tr><td colSpan={3} className={`${TD} text-mut`}>No headers match.</td></tr>}
        </tbody>
      </table></div>
    </>
  );
}

function CookiesPanel({ headers }: { headers: [string, string][] }) {
  const cookies = headers.filter(([k]) => k.toLowerCase() === 'set-cookie').map(([, v]) => parseSetCookie(v));
  const [shown, setShown] = useState<Set<number>>(new Set());
  if (!cookies.length) return <Message icon="∅" title="No cookies">This response sets no cookies, or the browser hid them: pages can’t see Set-Cookie headers on cross-origin responses.</Message>;
  const toggle = (i: number) => setShown((s) => { const n = new Set(s); if (n.has(i)) n.delete(i); else n.add(i); return n; });
  return (
    <div className="overflow-x-auto"><table className="w-full border-collapse">
      <thead><tr>{['Name', 'Value', 'Domain', 'Path', 'Expires', 'Flags'].map((h) => <th key={h} className={TH}>{h}</th>)}</tr></thead>
      <tbody>
        {cookies.map((c, i) => (
          <tr key={i}>
            <td className={`${TD} font-mono text-xs font-medium whitespace-nowrap`}>{c.name}</td>
            <td className={`${TD} font-mono text-xs break-all`}>{shown.has(i) ? c.value : '••••••••'}<button className={`${btn} ml-1 h-5! px-1! text-[11px] text-acc`} aria-pressed={shown.has(i)} onClick={() => toggle(i)}>{shown.has(i) ? 'Hide' : 'Show'}</button></td>
            <td className={TD}>{c.domain || '—'}</td><td className={TD}>{c.path || '—'}</td><td className={TD}>{c.expires || 'Session'}</td><td className={TD}>{c.flags.join(' · ') || '—'}</td>
          </tr>
        ))}
      </tbody>
    </table></div>
  );
}

function download(res: Resp) {
  if (res.image) {
    const name = `response.${imageExtension(res.image.type)}`;
    Object.assign(document.createElement('a'), { href: res.image.src, download: name }).click();
    notify(`Downloaded ${name}`, 'success');
    return;
  }
  const ct = res.headers.find(([k]) => k.toLowerCase() === 'content-type')?.[1] ?? 'text/plain';
  const ext = /json/i.test(ct) ? 'json' : /html/i.test(ct) ? 'html' : /xml/i.test(ct) ? 'xml' : /csv/i.test(ct) ? 'csv' : 'txt';
  const url = URL.createObjectURL(new Blob([res.body], { type: ct.split(';')[0] }));
  const name = `response.${ext}`;
  Object.assign(document.createElement('a'), { href: url, download: name }).click();
  URL.revokeObjectURL(url);
  notify(`Downloaded ${name}`, 'success');
}

export default function ResponsePane({ result, onCancel, onClear, view, indent }: { result: Result; onCancel: () => void; onClear: () => void; view: 'pretty' | 'raw'; indent: number }) {
  if (result.kind !== 'done') {
    const loading = result.kind === 'loading';
    return (
      <section className="flex min-h-0 min-w-0 flex-col bg-pn max-[1199px]:min-h-[380px] max-[1199px]:last-of-type:border-t max-[1199px]:last-of-type:border-ln max-[699px]:min-h-0 max-[699px]:flex-1" aria-label="Response">
        <div className="flex flex-wrap items-center gap-2.5 border-b border-ln px-3 py-2">
          <span className={`${badgeBase} ${result.kind === 'error' ? 'bg-err/15 text-err' : 'bg-hov text-mut'}`}>{loading ? 'Sending…' : result.kind === 'error' ? 'Failed' : 'No response'}</span>
          <span className="flex-1" />{loading && <button className={btnOutline} onClick={onCancel}>Cancel</button>}
        </div>
        <div className="min-h-0 flex-1 overflow-auto px-3 py-2.5 compact:px-2.5 compact:py-2" aria-busy={loading}>
          {loading && <div><i className="my-2.5 block h-3 animate-pulse rounded bg-hov motion-reduce:animate-none" /><i className="my-2.5 block h-3 animate-pulse rounded bg-hov motion-reduce:animate-none" /><i className="my-2.5 block h-3 animate-pulse rounded bg-hov motion-reduce:animate-none" /><i className="my-2.5 block h-3 animate-pulse rounded bg-hov motion-reduce:animate-none" /></div>}
          {result.kind === 'error' && <Message icon="✕" tone="err" title={result.title}>{result.detail}</Message>}
          {result.kind === 'idle' && <Message icon="↗" title="No response yet">Enter a URL and press Send (⌘↵ / Ctrl+↵).</Message>}
        </div>
      </section>
    );
  }
  const { res } = result;
  const tabs: TabDef[] = [
    { id: 'body', label: 'Body', panel: <BodyPanel res={res} view={view} indent={indent} /> },
    { id: 'headers', label: 'Headers', count: res.headers.length, panel: <HeadersPanel headers={res.headers} /> },
    { id: 'cookies', label: 'Cookies', count: res.headers.filter(([k]) => k.toLowerCase() === 'set-cookie').length || undefined, panel: <CookiesPanel headers={res.headers} /> },
  ];
  return (
    <section className="flex min-h-0 min-w-0 flex-col bg-pn max-[1199px]:min-h-[380px] max-[1199px]:last-of-type:border-t max-[1199px]:last-of-type:border-ln max-[699px]:min-h-0 max-[699px]:flex-1" aria-label="Response">
      <div className="flex flex-wrap items-center gap-2.5 border-b border-ln px-3 py-2">
        <span className={`${badgeBase} ${res.status < 400 ? 'bg-ok/15 text-ok' : 'bg-err/15 text-err'}`}>{res.status} {res.statusText}</span>
        <span className="text-xs text-mut [&_b]:font-medium [&_b]:text-ink"><b>{fmtMs(res.ms)}</b></span><span className="text-xs text-mut [&_b]:font-medium [&_b]:text-ink"><b>{fmtSize(res.size)}</b></span>
        <span className="text-xs text-mut [&_b]:font-medium [&_b]:text-ink max-[699px]:hidden">{new Date(res.at).toLocaleTimeString()}</span><span className="flex-1" />
        <button className={`${btnIcon} tip`} data-tip="Copy response" aria-label="Copy response" onClick={() => (res.image ? notify('Images can’t be copied as text. Use Download.') : copyText(res.body))}>⧉</button>
        <button className={`${btnIcon} tip`} data-tip="Download" aria-label="Download response" disabled={(res.binary && !res.image) || (!res.body && !res.image)} onClick={() => download(res)}>⤓</button>
        <button className={`${btnIcon} tip`} data-tip="Clear" aria-label="Clear response" onClick={onClear}>⌫</button>
      </div>
      <Tabs key={res.at} tabs={tabs} initial="body" />
    </section>
  );
}
