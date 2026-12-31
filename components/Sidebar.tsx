'use client';
import { useEffect, useRef, useState, type DragEvent, type ReactElement } from 'react';
import ConfirmDialog from './ConfirmDialog';
import { METHOD_COLOR, btn, btnIcon, btnOutline, input } from '@/lib/ui';
import { countCollections, countRequests, filterTree, findCollection, findRequest, flattenCollections, subtreeIds, type Collection, type SavedRequest, type Target } from '@/lib/collections';
import { fmtAgo, filterHistory, isFiltered, noFilter, type HistoryEntry, type HistoryFilter } from '@/lib/history';

type Props = {
  open: boolean; collapsed: boolean; onCollapse: () => void; cols: Collection[]; activeId: string | null;
  onOpen: (id: string) => void; onMove: (id: string, t: Target) => void; onDuplicate: (id: string) => void;
  onDelete: (id: string) => void; onRenameRequest: (id: string, name: string) => void;
  onNewCollection: (name: string, parentId?: string) => void; onNewRequest: (colId?: string) => string | undefined; onTransfer: (tab: 'import' | 'export') => void; onDuplicateCollection: (id: string) => void; onExportCollection: (id: string) => void; onRunCollection: (id: string) => void; onRenameCollection: (id: string, name: string) => void;
  onDeleteCollection: (id: string) => void; onMoveCollection: (id: string, t: Target) => void;
  history: HistoryEntry[]; onReopen: (h: HistoryEntry) => void; onRemoveHistory: (id: string) => void; onClearHistory: () => void;
};
type Kind = 'req' | 'col';
const MENU = 'fixed z-30 min-w-40 rounded-lg border border-ln bg-pn p-1 shadow-[0_8px_24px_rgba(0,0,0,.2)] [&_button]:w-full [&_button]:justify-start [&_hr]:my-1 [&_hr]:h-px [&_hr]:border-0 [&_hr]:bg-ln';
const SUMMARY = "flex cursor-pointer list-none items-center gap-1.5 rounded-md px-1.5 py-[5px] font-medium hover:bg-hov [&::-webkit-details-marker]:hidden [&[draggable=true]]:cursor-grab before:w-2.5 before:text-[10px] before:text-mut before:content-['▸'] group-open:before:content-['▾']";
const ROW = 'flex items-center rounded-md hover:bg-hov aria-[current=true]:bg-acc-bg! [&[draggable=true]]:cursor-grab';
type Drag = { kind: Kind; id: string };
const Badge = ({ m }: { m: string }) => <span className={`min-w-[42px] text-left font-mono text-[10px] font-semibold ${METHOD_COLOR[m]}`}>{m === 'DELETE' ? 'DEL' : m}</span>;
const short = (url: string) => { try { const u = new URL(url); return u.pathname + u.search; } catch { return url; } };

/** Text field that commits on Enter or blur and cancels on Escape. Empty or unchanged input cancels. */
function InlineName({ value, label, onDone }: { value: string; label: string; onDone: (v: string | null) => void }) {
  const [v, setV] = useState(value);
  const done = useRef(false);
  const finish = (x: string | null) => { if (done.current) return; done.current = true; onDone(x && x !== value ? x : null); };
  return (
    <input className={`${input} h-6! min-w-0 flex-1`} autoFocus maxLength={80} aria-label={label} value={v} onChange={(e) => setV(e.target.value)}
      onFocus={(e) => e.currentTarget.select()} onBlur={() => finish(v.trim() || null)}
      onClick={(e) => { e.preventDefault(); e.stopPropagation(); }} onKeyUp={(e) => e.stopPropagation()}
      onKeyDown={(e) => { e.stopPropagation(); if (e.key === 'Enter') finish(v.trim() || null); if (e.key === 'Escape') finish(null); }} />
  );
}

export default function Sidebar(p: Props) {
  const [drag, setDrag] = useState<Drag | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const [menu, setMenu] = useState<{ kind: Kind; id: string; x: number; y: number } | null>(null);
  const [editing, setEditing] = useState<{ kind: Kind; id: string } | null>(null);
  const [confirm, setConfirm] = useState<{ kind: Kind | 'history'; id: string; name: string; count: number; subs: number } | null>(null);
  const [adding, setAdding] = useState(false);
  const [newSub, setNewSub] = useState<string | null>(null);
  const [filter, setFilter] = useState<HistoryFilter>(noFilter);
  const [query, setQuery] = useState('');
  const [plus, setPlus] = useState<{ x: number; y: number } | null>(null);
  useEffect(() => {
    const on = () => setAdding(true);
    addEventListener('rl:new-collection', on);
    return () => removeEventListener('rl:new-collection', on);
  }, []);

  useEffect(() => {
    if (!menu && !plus) return;
    const close = () => { setMenu(null); setPlus(null); };
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
    addEventListener('click', close);
    addEventListener('keydown', key);
    return () => { removeEventListener('click', close); removeEventListener('keydown', key); };
  }, [menu, plus]);

  const openMenu = (kind: Kind, id: string, el: HTMLElement) => { const b = el.getBoundingClientRect(); setPlus(null); setMenu({ kind, id, x: b.left, y: b.bottom }); };
  const isEditing = (kind: Kind, id: string) => editing?.kind === kind && editing.id === id;
  // Requests can go into a collection or before another request. Collections can go into a collection, before a sibling, or to the top level.
  const accepts = (t: Target) => !!drag && (drag.kind === 'req' ? t.kind !== 'root' : t.kind !== 'req');
  const commit = (t: Target) => {
    if (!drag) return;
    if (drag.kind === 'req') p.onMove(drag.id, t); else p.onMoveCollection(drag.id, t);
    setDrag(null); setOver(null);
  };
  const dnd = (key: string, t: Target) => ({
    onDragOver: (e: DragEvent) => { if (!accepts(t)) return; e.preventDefault(); e.stopPropagation(); e.dataTransfer.dropEffect = 'move'; setOver(key); },
    onDragLeave: () => setOver((o) => (o === key ? null : o)),
    onDrop: (e: DragEvent) => { if (!accepts(t)) return; e.preventDefault(); e.stopPropagation(); commit(t); },
  });
  // On a collection header, the top third of the row means "place before this one"; the rest means "put inside".
  const pos = (e: DragEvent<HTMLElement>, id: string): 'in' | 'before' => {
    if (drag?.kind !== 'col' || drag.id === id) return 'in';
    const r = e.currentTarget.getBoundingClientRect();
    return e.clientY - r.top < r.height * 0.3 ? 'before' : 'in';
  };
  const headDnd = (c: Collection) => ({
    onDragOver: (e: DragEvent<HTMLElement>) => { if (!accepts({ kind: 'col', id: c.id })) return; e.preventDefault(); e.stopPropagation(); e.dataTransfer.dropEffect = 'move'; setOver(`${pos(e, c.id) === 'before' ? 'cb' : 'c'}:${c.id}`); },
    onDragLeave: () => setOver((o) => (o === `c:${c.id}` || o === `cb:${c.id}` ? null : o)),
    onDrop: (e: DragEvent<HTMLElement>) => { if (!accepts({ kind: 'col', id: c.id })) return; e.preventDefault(); e.stopPropagation(); commit({ kind: 'col', id: c.id, pos: pos(e, c.id) }); },
  });
  const start = (e: DragEvent, d: Drag) => { e.stopPropagation(); e.dataTransfer.setData('text/plain', `${d.kind}:${d.id}`); e.dataTransfer.effectAllowed = 'move'; setTimeout(() => setDrag(d), 0); };
  const end = () => { setDrag(null); setOver(null); };
  const moreBtn = (kind: Kind, id: string, name: string, inSummary: boolean) => (
    <button className={`${btn} ${inSummary ? 'h-6! w-6! ml-0.5 flex-none' : 'h-7! w-[26px]! compact:h-6!'} justify-center px-0! text-mut`} aria-label={`Actions for ${name}`} aria-haspopup="menu"
      onClick={(e) => { if (inSummary) e.preventDefault(); e.stopPropagation(); openMenu(kind, id, e.currentTarget); }}>⋯</button>
  );

  const row = (r: SavedRequest) => (
    <div key={r.id} className={`${ROW}${drag?.kind === 'req' && drag.id === r.id ? ' opacity-40' : ''}${drag?.kind === 'req' && over === `req:${r.id}` && drag.id !== r.id ? ' shadow-[0_-2px_0_var(--acc)]' : ''}`}
      aria-current={p.activeId === r.id ? 'true' : undefined} draggable={!isEditing('req', r.id)}
      onDragStart={(e) => start(e, { kind: 'req', id: r.id })} onDragEnd={end} {...dnd(`req:${r.id}`, { kind: 'req', id: r.id })}>
      {isEditing('req', r.id)
        ? <div className="flex h-7 min-w-0 flex-1 items-center justify-start gap-1.5 overflow-hidden rounded-md px-2 whitespace-nowrap compact:h-6 [&>span:last-child]:truncate"><Badge m={r.draft.method} /><InlineName label="Request name" value={r.name} onDone={(n) => { if (n) p.onRenameRequest(r.id, n); setEditing(null); }} /></div>
        : <div className="flex h-7 min-w-0 flex-1 items-center justify-start gap-1.5 overflow-hidden rounded-md px-2 whitespace-nowrap compact:h-6 [&>span:last-child]:truncate" role="button" tabIndex={0} onClick={() => p.onOpen(r.id)}
            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); p.onOpen(r.id); } }}>
            <Badge m={r.draft.method} /><span>{r.name}</span>
          </div>}
      {moreBtn('req', r.id, r.name, false)}
    </div>
  );

  const colEl = (c: Collection): ReactElement => {
    const total = countRequests(c);
    const cls = over === `cb:${c.id}` ? 'shadow-[0_-2px_0_var(--acc)]' : over === `c:${c.id}` ? 'bg-acc-bg outline-1 outline-dashed outline-acc' : '';
    return (
      <details key={filtering ? `${c.id}:f` : c.id} open className="group">
        <summary className={`${SUMMARY} ${cls}`} draggable={!isEditing('col', c.id)} onDragStart={(e) => start(e, { kind: 'col', id: c.id })} onDragEnd={end} {...headDnd(c)}>
          {isEditing('col', c.id)
            ? <InlineName label="Collection name" value={c.name} onDone={(n) => { if (n) p.onRenameCollection(c.id, n); setEditing(null); }} />
            : <>{c.name} <span className="ml-auto text-[11px] text-mut">{total}</span></>}
          {moreBtn('col', c.id, c.name, true)}
        </summary>
        <div className="ml-2.5 min-h-2 border-l border-ln pl-1" {...dnd(`c:${c.id}`, { kind: 'col', id: c.id, pos: 'in' })}>
          {newSub === c.id && <div className="flex items-center rounded-md hover:bg-hov"><div className="flex h-7 min-w-0 flex-1 items-center justify-start gap-1.5 overflow-hidden rounded-md px-2 whitespace-nowrap compact:h-6 [&>span:last-child]:truncate"><InlineName label="Collection name" value="" onDone={(n) => { if (n) p.onNewCollection(n, c.id); setNewSub(null); }} /></div></div>}
          {c.collections.map(colEl)}
          {c.requests.map(row)}
          {total === 0 && !c.collections.length && newSub !== c.id && <div className={`m-1 rounded-lg border border-dashed p-2.5 text-center text-xs text-mut ${over === `c:${c.id}` ? 'border-acc bg-acc-bg outline-1 outline-dashed outline-acc' : 'border-ln'}`}>Empty. Drag a request here.<br /><button className={`${btnOutline} mt-[6px]!`}  onClick={() => { setQuery(''); const id = p.onNewRequest(c.id); if (id) setEditing({ kind: 'req', id }); }}>New request</button></div>}
        </div>
      </details>
    );
  };

  const filtering = query.trim() !== '';
  const visible = filterTree(p.cols, query);
  const flat = flattenCollections(p.cols);
  const menuCol = menu?.kind === 'col' ? findCollection(p.cols, menu.id) : undefined;
  const banned = new Set(menuCol ? subtreeIds(menuCol) : []);
  const moveTargets = menu?.kind === 'col'
    ? [{ label: 'Top level', t: { kind: 'root', id: '' } as Target }, ...flat.filter((d) => !banned.has(d.id)).map((d) => ({ label: d.label, t: { kind: 'col', id: d.id, pos: 'in' } as Target }))]
    : flat.map((d) => ({ label: d.label, t: { kind: 'col', id: d.id } as Target }));
  const menuName = menu ? (menu.kind === 'req' ? findRequest(p.cols, menu.id)?.req.name : menuCol?.name) : undefined;
  const shown = filterHistory(p.history, filter);
  const set = (k: keyof HistoryFilter, v: string) => setFilter((f) => ({ ...f, [k]: v }));
  const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`;

  const confirmText = !confirm ? '' : confirm.kind === 'history'
    ? `All ${confirm.count} history entries will be removed. Saved requests aren’t affected.`
    : confirm.kind === 'req' ? `“${confirm.name}” will be permanently removed.`
    : `“${confirm.name}”, its ${plural(confirm.count, 'request')}${confirm.subs ? ` and ${plural(confirm.subs, 'subcollection')}` : ''} will be permanently removed.`;
  const confirmTitle = !confirm ? '' : { req: 'Delete request?', col: 'Delete collection?', history: 'Clear request history?' }[confirm.kind];

  return (
    <>
      <aside className={`flex min-h-0 w-[272px] flex-none flex-col border-r border-ln bg-pn transition-[margin,transform] duration-200 max-[1023px]:absolute max-[1023px]:inset-y-0 max-[1023px]:left-0 max-[1023px]:z-20 max-[1023px]:max-w-[86vw] max-[1023px]:shadow-[6px_0_24px_rgba(0,0,0,.25)] ${p.open ? 'max-[1023px]:translate-x-0' : 'max-[1023px]:-translate-x-full'} ${p.collapsed ? '-ml-[272px]' : ''}`} aria-label="Collections" inert={p.collapsed}>
        <div className="flex items-center gap-1 px-2.5 pt-2.5 pb-1.5 font-semibold">
          Collections<span className="flex-1" />
          <button className={`${btnIcon} tip`} data-tip="New…" aria-label="New request or collection" aria-haspopup="menu" id="new-btn" onClick={(e) => { e.stopPropagation(); const b = e.currentTarget.getBoundingClientRect(); setMenu(null); setPlus({ x: b.left, y: b.bottom }); }}>＋</button>
          <button className={`${btnIcon} max-[1023px]:hidden tip`} data-tip="Collapse sidebar" aria-label="Collapse sidebar" onClick={p.onCollapse}>«</button>
        </div>
        <div className="relative px-2.5 pb-2 [&_input]:w-full [&_input]:pr-7 [&>button]:absolute [&>button]:top-0.5 [&>button]:right-3 [&>button]:h-[26px] [&>button]:w-6 [&>button]:justify-center [&>button]:px-0">
          <input className={input} id="sidebar-filter" type="text" role="searchbox" value={query} onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Escape' && query) { e.preventDefault(); setQuery(''); } }}
            placeholder="Filter collections and requests" aria-label="Filter collections and requests" autoComplete="off" />
          {query && <button className={btn} type="button" aria-label="Clear filter" onClick={() => { setQuery(''); document.getElementById('sidebar-filter')?.focus(); }}>✕</button>}
        </div>
        {adding && (
          <form className="relative px-2.5 pb-2 [&_input]:w-full [&_input]:pr-7 [&>button]:absolute [&>button]:top-0.5 [&>button]:right-3 [&>button]:h-[26px] [&>button]:w-6 [&>button]:justify-center [&>button]:px-0" onSubmit={(e) => { e.preventDefault(); const n = String(new FormData(e.currentTarget).get('n') ?? '').trim(); if (n) { p.onNewCollection(n); setAdding(false); } }}>
            <input className={input} name="n" autoFocus maxLength={80} aria-label="Collection name" placeholder="Collection name, then Enter" onBlur={() => setAdding(false)} onKeyDown={(e) => { if (e.key === 'Escape') setAdding(false); }} />
          </form>
        )}
        <div className="flex-1 overflow-auto px-1.5 pb-2">
          {!p.cols.length && <div className="m-1 rounded-lg border border-dashed border-ln p-2.5 text-center text-xs text-mut">No collections yet. Use ＋ to create one.</div>}
          {p.cols.length > 0 && !visible.length && <div className="m-1 rounded-lg border border-dashed border-ln p-2.5 text-center text-xs text-mut" role="status">No collections or requests match “{query.trim()}”.<br /><button className={`${btnOutline} mt-[6px]!`}  onClick={() => setQuery('')}>Clear filter</button></div>}
          {visible.map(colEl)}
          {drag?.kind === 'col' && <div className={`m-1 rounded-lg border border-dashed p-2.5 text-center text-xs text-mut ${over === 'root' ? 'border-acc bg-acc-bg outline-1 outline-dashed outline-acc' : 'border-ln'}`} {...dnd('root', { kind: 'root', id: '' })}>Drop here to move to the top level</div>}
        </div>

        <div className="max-h-[42%] overflow-auto border-t border-ln pb-1.5">
          <div className="flex items-center gap-1 px-2.5 pt-2.5 pb-1.5 font-semibold pt-[8px]!" >History<span className="flex-1" /><button className={`${btn} text-mut`} disabled={!p.history.length} onClick={() => setConfirm({ kind: 'history', id: '', name: '', count: p.history.length, subs: 0 })}>Clear</button></div>
          {p.history.length > 0 && (
            <div className="flex flex-wrap gap-1 px-2.5 pb-1.5 [&_input]:flex-[1_1_100%] [&_select]:h-[26px] [&_select]:min-w-0 [&_select]:flex-1 [&_select]:px-1 [&_select]:text-xs">
              <input className={input} type="search" value={filter.q} onChange={(e) => set('q', e.target.value)} id="history-q" placeholder="Search URL" aria-label="Search history by URL" />
              <select className={input} value={filter.method} onChange={(e) => set('method', e.target.value)} aria-label="Filter by method"><option value="all">Any method</option>{['GET', 'POST', 'PUT', 'PATCH', 'DELETE'].map((m) => <option key={m}>{m}</option>)}</select>
              <select className={input} value={filter.status} onChange={(e) => set('status', e.target.value)} aria-label="Filter by status"><option value="all">Any status</option><option value="2xx">2xx</option><option value="3xx">3xx</option><option value="4xx">4xx</option><option value="5xx">5xx</option><option value="fail">Failed</option></select>
              <select className={input} value={filter.range} onChange={(e) => set('range', e.target.value)} aria-label="Filter by time"><option value="all">Any time</option><option value="hour">Last hour</option><option value="day">Last 24 h</option><option value="week">Last 7 days</option></select>
            </div>
          )}
          {!p.history.length && <div className="m-1 rounded-lg border border-dashed border-ln p-2.5 text-center text-xs text-mut">No history yet. Sent requests appear here.</div>}
          {p.history.length > 0 && !shown.length && <div className="m-1 rounded-lg border border-dashed border-ln p-2.5 text-center text-xs text-mut">No matching requests.{isFiltered(filter) && <><br /><button className={`${btnOutline} mt-[6px]!`}  onClick={() => setFilter(noFilter)}>Clear filters</button></>}</div>}
          {shown.map((h) => (
            <div className="flex items-center gap-1.5 py-[3px] pr-1.5 pl-2.5 text-xs" key={h.id}>
              <Badge m={h.method} />
              <button className={`${btn} h-[26px]! min-w-0 flex-1 justify-start truncate font-mono text-[11.5px]`} title={`${h.url}\n${new Date(h.at).toLocaleString()}${h.status ? ` · ${h.ms} ms` : ''}`} onClick={() => p.onReopen(h)}>{short(h.url)}</button>
              <span className={`font-mono text-[11px] font-medium ${h.status > 0 && h.status < 400 ? 'text-ok' : 'text-err'}`}>{h.status || 'ERR'}</span>
              <span className="text-mut text-[11px]!" >{fmtAgo(h.at)}</span>
              <button className={`${btnIcon} text-mut w-[24px]! h-[24px]!`}  aria-label="Remove from history" onClick={() => p.onRemoveHistory(h.id)}>✕</button>
            </div>
          ))}
        </div>

        {menu && menuName !== undefined && (
          <div role="menu" className={`${MENU} max-h-[min(60vh,360px)] overflow-auto`} style={{ left: Math.min(menu.x, innerWidth - 230), top: Math.min(menu.y, innerHeight - 320) }} onClick={(e) => e.stopPropagation()}>
            {menu.kind === 'col' && <>
              <button className={btn} role="menuitem" onClick={() => { const colId = menu.id; setMenu(null); setQuery(''); const id = p.onNewRequest(colId); if (id) setEditing({ kind: 'req', id }); }}>New request</button>
              <button className={btn} role="menuitem" onClick={() => { setNewSub(menu.id); setMenu(null); }}>New subcollection</button>
            </>}
            <button className={btn} role="menuitem" onClick={() => { setEditing({ kind: menu.kind, id: menu.id }); setMenu(null); }}>Rename</button>
            <button className={btn} role="menuitem" onClick={() => { if (menu.kind === 'req') p.onDuplicate(menu.id); else p.onDuplicateCollection(menu.id); setMenu(null); }}>Duplicate</button>
            {menu.kind === 'col' && <><button className={btn} role="menuitem" onClick={() => { p.onRunCollection(menu.id); setMenu(null); }}>Run collection…</button><button className={btn} role="menuitem" onClick={() => { p.onExportCollection(menu.id); setMenu(null); }}>Export…</button></>}
            <div className="text-mut px-2.5! pt-1.5! pb-0.5! text-[11px]!" >Move to</div>
            {moveTargets.map((d) => (
              <button className={btn} key={d.label} role="menuitem" onClick={() => { if (menu.kind === 'req') p.onMove(menu.id, d.t); else p.onMoveCollection(menu.id, d.t); setMenu(null); }}>{d.label}</button>
            ))}
            <hr />
            <button className={`${btn} text-err!`} role="menuitem"  onClick={() => {
              setConfirm({ kind: menu.kind, id: menu.id, name: menuName, count: menuCol ? countRequests(menuCol) : 0, subs: menuCol ? countCollections(menuCol) : 0 }); setMenu(null);
            }}>Delete</button>
          </div>
        )}
        {plus && (
          <div role="menu" className={MENU} style={{ left: Math.min(plus.x, innerWidth - 190), top: plus.y }} onClick={(e) => e.stopPropagation()}>
            <button className={btn} role="menuitem" onClick={() => { setPlus(null); p.onNewRequest(); }}>New request</button>
            <button className={btn} role="menuitem" onClick={() => { setPlus(null); setAdding(true); }}>New collection</button>
            <hr />
            <button className={btn} role="menuitem" onClick={() => { setPlus(null); p.onTransfer('import'); }}>Import…</button>
            <button className={btn} role="menuitem" onClick={() => { setPlus(null); p.onTransfer('export'); }}>Export…</button>
          </div>
        )}
      </aside>
      <ConfirmDialog open={!!confirm} title={confirmTitle} confirmLabel={confirm?.kind === 'history' ? 'Clear history' : 'Delete'} onClose={() => setConfirm(null)}
        onConfirm={() => {
          if (confirm) {
            if (confirm.kind === 'col') p.onDeleteCollection(confirm.id);
            else if (confirm.kind === 'req') p.onDelete(confirm.id);
            else p.onClearHistory();
          }
          setConfirm(null);
        }}>
        {confirmText} This can’t be undone.
      </ConfirmDialog>
    </>
  );
}
