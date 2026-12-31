'use client';
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import TopBar from './TopBar';
import Sidebar from './Sidebar';
import RequestPane from './RequestPane';
import ResponsePane from './ResponsePane';
import EnvDialog from './EnvDialog';
import SaveDialog from './SaveDialog';
import ConfirmDialog from './ConfirmDialog';
import TransferDialog from './TransferDialog';
import RunnerDialog from './RunnerDialog';
import ShortcutsDialog from './ShortcutsDialog';
import { tabBtn } from '@/lib/ui';
import SettingsDialog from './SettingsDialog';
import CommandPalette, { type Command } from './CommandPalette';
import Toasts, { type ToastItem } from './Toasts';
import { notify, type Tone } from '@/lib/notify';
import { addCollection, addRequest, defaultCollections, duplicateCollection, duplicateRequest, findCollection, flattenCollections, findRequest, migrate, containsRequest, moveCollection, moveRequest, newId, removeCollection, removeRequest, renameCollection, sameDraft, updateRequest, listRequests, type Collection, type Target } from '@/lib/collections';
import { headers, params, requestBody } from '@/lib/data';
import { buildUrl, defaultAuth, type Auth, type Draft } from '@/lib/request';
import type { HistoryEntry } from '@/lib/history';
import { defaultTests, runTests, type Outcome } from '@/lib/tests';
import { defaultEnvStore, draftTexts, findMissing, resolveDraft, resolveText, varMap } from '@/lib/env';
import { usePersisted } from '@/lib/usePersisted';
import { useRequest } from '@/lib/useRequest';
import { reconcile, type BodyType } from '@/lib/draft';
import { runExtracts } from '@/lib/extract';
import { useMediaQuery } from '@/lib/useMediaQuery';
import { defaultSettings, type Settings } from '@/lib/settings';

// Auth credentials are deliberately kept out of the saved draft.
const WS = 'grid min-h-0 min-w-0 flex-1 grid-rows-[minmax(0,1fr)] [grid-template-columns:minmax(0,var(--l,1fr))_6px_minmax(0,var(--r,1fr))] max-[1199px]:grid-cols-1 max-[1199px]:grid-rows-[auto_auto] max-[1199px]:content-start max-[1199px]:overflow-auto max-[699px]:flex max-[699px]:flex-col max-[699px]:overflow-hidden max-[699px]:data-[view=req]:[&>section:last-of-type]:hidden max-[699px]:data-[view=res]:[&>section:first-of-type]:hidden';
type Saved = Omit<Draft, 'auth'>;
const initial: Saved = { method: 'POST', url: '{{baseUrl}}/posts', body: requestBody, params, headers, tests: defaultTests };
const makeBlank = (method: Saved['method'], bodyType: BodyType): Saved => ({ method, url: '', body: '', ...(bodyType === 'none' ? {} : { bodyType }), params: [], headers: headers.filter((h) => h.auto || h.k === 'Accept'), tests: [] });

export default function AppShell() {
  const [drawer, setDrawer] = useState(false);
  const [view, setView] = useState<'req' | 'res'>('req');
  const [envOpen, setEnvOpen] = useState(false);
  const [saved, setSaved] = usePersisted<Saved>('rl:draft', initial);
  useEffect(() => { const r = reconcile(saved); if (r !== saved) setSaved(r); }, [saved]);
  const [auth, setAuth] = useState<Auth>(defaultAuth);
  const [store, setStore] = usePersisted('rl:envs', defaultEnvStore, { sync: true, onRemote: () => notify('Environments updated in another tab') });
  const [report, setReport] = useState<Outcome[] | null>(null);
  const [rawCols, setRawCols] = usePersisted<Collection[]>('rl:collections', defaultCollections, { sync: true, onRemote: () => notify('Collections updated in another tab') });
  const cols = useMemo(() => migrate(rawCols), [rawCols]); // upgrades data saved before collections could nest
  const setCols = (fn: (c: Collection[]) => Collection[]) => setRawCols((c) => fn(migrate(c)));
  useEffect(() => { if (cols !== rawCols) setRawCols(cols); }, [cols, rawCols]);
  const [activeId, setActiveId] = usePersisted<string | null>('rl:active', null);
  const [saveOpen, setSaveOpen] = useState(false);
  const [saveMode, setSaveMode] = useState<'new' | 'as'>('new');
  const { result, send, cancel, clear, fail } = useRequest();

  const [stored, setSettings] = usePersisted<Partial<Settings>>('rl:settings', {}, { sync: true });
  const settings = useMemo<Settings>(() => ({ ...defaultSettings, ...stored }), [stored]);
  const [collapsed, setCollapsed] = usePersisted('rl:sidebar', false);
  const [split, setSplit] = usePersisted('rl:split', 0.5);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [discardOpen, setDiscardOpen] = useState(false);
  const [transfer, setTransfer] = useState<{ open: boolean; tab: 'import' | 'export'; scope?: string }>({ open: false, tab: 'import' });
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [runId, setRunId] = useState<string | null>(null);
  const [session, setSession] = useState<Record<string, string>>({}); // values saved from responses; memory only
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [history, setHistory] = usePersisted<HistoryEntry[]>('rl:history', [], { sync: true });
  const sentRef = useRef<{ draft: Saved; url: string; method: Saved['method'] } | null>(null);
  const desktop = useMediaQuery('(min-width: 1024px)');
  const prefersDark = useMediaQuery('(prefers-color-scheme: dark)');
  const dark = settings.theme === 'system' ? prefersDark : settings.theme === 'dark';
  const blankDraft = makeBlank(settings.defaultMethod, settings.defaultBody);
  const sidebarOpen = desktop ? !collapsed : drawer;
  const onMenu = () => (desktop ? setCollapsed((c) => !c) : setDrawer((d) => !d));
  const ws = useRef<HTMLElement>(null);
  const dragging = useRef(false);
  const clamp = (n: number) => Math.min(0.75, Math.max(0.25, n));
  const f = clamp(Number(split) || 0.5);

  useEffect(() => {
    const r = document.documentElement;
    if (settings.theme === 'system') delete r.dataset.theme; else r.dataset.theme = settings.theme;
    r.dataset.accent = settings.accent;
    r.dataset.density = settings.density;
    r.dataset.wrap = settings.wrap ? 'on' : 'off';
    r.dataset.ln = settings.lineNumbers ? 'on' : 'off';
    r.dataset.syntax = settings.syntax ? 'on' : 'off';
    r.style.setProperty('--ed-size', `${settings.fontSize}px`);
  }, [settings]);

  const env = store.envs.find((e) => e.id === store.active) ?? store.envs[0] ?? defaultEnvStore.envs[0];
  const draft: Draft = { ...saved, auth };
  const vars = new Map([...varMap(env), ...Object.entries(session)]); // saved response values win over environment variables
  const testsResolved = draft.tests.map((t) => ({ ...t, expected: resolveText(t.expected, vars) }));
  const missing = findMissing(draftTexts(draft), vars);
  const resolved = resolveDraft(draft, vars);
  const active = activeId ? findRequest(cols, activeId) : null;
  const dirty = !active || !sameDraft(active.req.draft, saved);

  const onChange = (p: Partial<Draft>) => {
    const { auth: a, ...rest } = p;
    if (a) setAuth(a);
    if (Object.keys(rest).length) setSaved((s) => ({ ...s, ...rest }));
  };

  // Tests run automatically on every response; Run tests re-runs them against the last one.
  useEffect(() => { setReport(result.kind === 'done' ? runTests(testsResolved, result.res) : null); }, [result]);
  const onRunTests = () => { if (result.kind === 'done') setReport(runTests(testsResolved, result.res)); };

  const openRequest = (id: string) => {
    const f = findRequest(cols, id);
    if (f) { setSaved(f.req.draft); setActiveId(id); setDrawer(false); }
  };
  const onSave = () => {
    if (active) { setCols((c) => updateRequest(c, active.req.id, (r) => ({ ...r, draft: saved }))); notify(`Saved “${active.req.name}”`, 'success'); }
    else { setSaveMode('new'); setSaveOpen(true); }
  };
  const onSaveAs = () => { setSaveMode('as'); setSaveOpen(true); };
  const saveNew = (name: string, colId: string) => {
    const id = newId();
    setCols((c) => addRequest(c, colId, { id, name, draft: saved }));
    setActiveId(id);
    setSaveOpen(false);
    notify(`Saved “${name}” to “${findCollection(cols, colId)?.name ?? 'collection'}”`, 'success');
  };

  // Record each completed request (including network failures, excluding cancelled ones).
  useEffect(() => {
    const s = sentRef.current;
    if (!s || (result.kind !== 'done' && result.kind !== 'error')) return;
    sentRef.current = null;
    if (result.kind === 'error' && result.title === 'Request cancelled') return;
    const ok = result.kind === 'done';
    const entry: HistoryEntry = { id: newId(), at: Date.now(), method: s.method, url: s.url, draft: s.draft, status: ok ? result.res.status : 0, ms: ok ? Math.round(result.res.ms) : 0 };
    setHistory((h) => [entry, ...h].slice(0, settings.historyLimit));
  }, [result]);
  useEffect(() => { setHistory((h) => (h.length > settings.historyLimit ? h.slice(0, settings.historyLimit) : h)); }, [settings.historyLimit]);

  useEffect(() => {
    const on = (e: Event) => {
      const { message, tone } = (e as CustomEvent<{ message: string; tone: Tone }>).detail;
      const id = Date.now() + Math.random();
      setToasts((t) => [...t.slice(-3), { id, message, tone }]);
      setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), tone === 'error' ? 7000 : 4000);
    };
    addEventListener('rl:toast', on);
    return () => removeEventListener('rl:toast', on);
  }, []);

  // Collection and request actions, each confirmed with a toast.
  const where = (t: Target) => t.kind === 'root' ? 'to the top level'
    : t.kind === 'col' ? (t.pos === 'before' ? `next to “${findCollection(cols, t.id)?.name}”` : `to “${findCollection(cols, t.id)?.name}”`)
    : `to “${findRequest(cols, t.id)?.col.name}”`;
  const moveReq = (id: string, t: Target) => {
    const next = moveRequest(cols, id, t);
    if (next === cols) return;
    setCols(() => next); notify(`Moved “${findRequest(cols, id)?.req.name}” ${where(t)}`, 'success');
  };
  const moveCol = (id: string, t: Target) => {
    const next = moveCollection(cols, id, t);
    if (next === cols) return;
    setCols(() => next); notify(`Moved “${findCollection(cols, id)?.name}” ${where(t)}`, 'success');
  };
  const duplicateCol = (id: string) => { const name = findCollection(cols, id)?.name; setCols((c) => duplicateCollection(c, id)); notify(`Duplicated “${name}”`, 'success'); };
  const duplicateReq = (id: string) => { setCols((c) => duplicateRequest(c, id)); notify(`Duplicated “${findRequest(cols, id)?.req.name}”`, 'success'); };
  const deleteReq = (id: string) => {
    const name = findRequest(cols, id)?.req.name;
    setCols((c) => removeRequest(c, id)); if (id === activeId) setActiveId(null);
    notify(`Deleted “${name}”`, 'success');
  };
  const deleteCol = (id: string) => {
    const dead = findCollection(cols, id);
    if (dead && activeId && containsRequest(dead, activeId)) setActiveId(null);
    setCols((c) => removeCollection(c, id)); notify(`Deleted “${dead?.name}”`, 'success');
  };
  const renameReq = (id: string, name: string) => { setCols((c) => updateRequest(c, id, (r) => ({ ...r, name }))); notify(`Renamed to “${name}”`, 'success'); };
  const renameCol = (id: string, name: string) => { setCols((c) => renameCollection(c, id, name)); notify(`Renamed to “${name}”`, 'success'); };
  const createCol = (name: string, parentId?: string) => { setCols((c) => addCollection(c, name, parentId)); notify(`Created “${name}”`, 'success'); };
  // A new request starts blank. If the editor holds unsaved work, ask before replacing it.
  const untouched = !active && (sameDraft(saved, blankDraft) || sameDraft(saved, initial));
  const startNew = () => { setSaved(blankDraft); setAuth(defaultAuth); setActiveId(null); setView('req'); setDrawer(false); notify('Started a new request'); };
  const newRequest = () => (dirty && !untouched ? setDiscardOpen(true) : startNew());
  // Creates a saved request inside a collection. Unsaved edits already in the editor are left open rather than replaced.
  const createRequestIn = (colId: string): string => {
    const id = newId();
    const colName = findCollection(cols, colId)?.name ?? 'collection';
    const keep = dirty && !untouched;
    setCols((c) => addRequest(c, colId, { id, name: 'New request', draft: blankDraft }));
    if (!keep) { setSaved(blankDraft); setAuth(defaultAuth); setActiveId(id); setView('req'); }
    notify(keep ? `Created a request in “${colName}”. Your unsaved edits are still open.` : `Created a request in “${colName}”`, 'success');
    return id;
  };
  const onNewRequest = (colId?: string) => { if (colId) return createRequestIn(colId); newRequest(); return undefined; };

  // Values this request is set to save become variables for the next ones.
  useEffect(() => {
    if (result.kind !== 'done') return;
    const { values, problems } = runExtracts(draft.captures ?? [], result.res);
    const names = Object.keys(values);
    if (names.length) { setSession((s) => ({ ...s, ...values })); notify(`Saved ${names.map((n) => `{{${n}}}`).join(', ')}`, 'success'); }
    if (problems.length) notify(problems[0], 'warning');
  }, [result]);

  const onSend = () => {
    if (missing.length) fail('Missing variables', `Not defined in ${env.name}: ${missing.map((m) => `{{${m}}}`).join(', ')}. Add them in the environment manager.`);
    else {
      const target = buildUrl(resolved.url, resolved.params);
      if (target) sentRef.current = { draft: saved, url: target.href, method: saved.method };
      void send(resolved, { timeoutMs: settings.timeoutMs });
    }
    if (matchMedia('(max-width:699px)').matches) setView('res');
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') { e.preventDefault(); onSend(); }
      if ((e.metaKey || e.ctrlKey) && e.key === 's') { e.preventDefault(); if (dirty) onSave(); }
      if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key.toLowerCase() === 's') { e.preventDefault(); onSaveAs(); }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setPaletteOpen((o) => !o); }
      if ((e.metaKey || e.ctrlKey) && e.key === '/') { e.preventDefault(); setShortcutsOpen((o) => !o); }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'b') { e.preventDefault(); onMenu(); }
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  });

  const showSidebar = () => { if (desktop) setCollapsed(false); else setDrawer(true); };
  const commands: Command[] = [
    { id: 'send', group: 'Request', title: 'Send request', hint: '⌘↵', run: onSend },
    { id: 'save', group: 'Request', title: active ? 'Save changes' : 'Save request…', hint: '⌘S', run: () => (dirty ? onSave() : notify('Nothing to save')) },
    { id: 'saveas', group: 'Request', title: 'Save request as…', hint: '⇧⌘S', run: onSaveAs },
    { id: 'new', group: 'Request', title: 'New request', run: newRequest },
    { id: 'newcol', group: 'Collections', title: 'New collection', run: () => { showSidebar(); setTimeout(() => dispatchEvent(new Event('rl:new-collection')), 60); } },
    { id: 'import', group: 'Collections', title: 'Import collections…', run: () => setTransfer({ open: true, tab: 'import' }) },
    { id: 'export', group: 'Collections', title: 'Export collections…', run: () => setTransfer({ open: true, tab: 'export' }) },
    ...flattenCollections(cols).map((c) => ({ id: `run-${c.id}`, group: 'Collections', title: `Run collection: ${c.label}`, keywords: 'run tests', run: () => setRunId(c.id) })),
    { id: 'hist', group: 'Navigate', title: 'Open history', run: () => { showSidebar(); setTimeout(() => { const el = document.getElementById('history-q'); if (el) el.focus(); else document.querySelector('.hist')?.scrollIntoView(); }, 60); } },
    { id: 'filter', group: 'Navigate', title: 'Filter collections', run: () => { showSidebar(); setTimeout(() => document.getElementById('sidebar-filter')?.focus(), 60); } },
    { id: 'sidebar', group: 'Navigate', title: 'Toggle sidebar', run: onMenu },
    ...store.envs.map((e) => ({ id: `env-${e.id}`, group: 'Environment', title: `Switch to ${e.name}`, keywords: 'environment', run: () => { setStore((s) => ({ ...s, active: e.id })); notify(`Environment: ${e.name}`); } })),
    { id: 'envs', group: 'Environment', title: 'Manage environments…', run: () => setEnvOpen(true) },
    { id: 'clear-session', group: 'Environment', title: 'Clear values saved from responses', run: () => { setSession({}); notify('Cleared saved response values'); } },
    { id: 'theme', group: 'Appearance', title: 'Toggle light/dark theme', keywords: 'theme', run: () => setSettings((s) => ({ ...s, theme: dark ? 'light' : 'dark' })) },
    { id: 'system', group: 'Appearance', title: 'Use system theme', keywords: 'theme', run: () => setSettings((s) => ({ ...s, theme: 'system' })) },
    { id: 'shortcuts', group: 'Settings', title: 'Keyboard shortcuts', hint: '⌘/', run: () => setShortcutsOpen(true) },
    { id: 'settings', group: 'Settings', title: 'Open settings', run: () => setSettingsOpen(true) },
    ...listRequests(cols).map(({ req, path }) => ({ id: `open-${req.id}`, group: 'Saved requests', title: `${req.draft.method} ${req.name} · ${path}`, keywords: 'open request', run: () => openRequest(req.id) })),
  ];

  return (
    <>
      <TopBar onMenu={onMenu} sidebarOpen={sidebarOpen} dark={dark} onTheme={() => setSettings((s) => ({ ...s, theme: dark ? 'light' : 'dark' }))} onSettings={() => setSettingsOpen(true)} onPalette={() => setPaletteOpen(true)} onShortcuts={() => setShortcutsOpen(true)} envs={store.envs} active={env.id} onEnv={(id) => { setStore((s) => ({ ...s, active: id })); notify(`Environment: ${store.envs.find((e) => e.id === id)?.name ?? ''}`); }} onManage={() => setEnvOpen(true)} missing={missing.length} />
      <div className="relative flex min-h-0 flex-1">
        <Sidebar open={drawer} collapsed={collapsed && desktop} onCollapse={() => setCollapsed(true)} cols={cols} activeId={activeId} onOpen={openRequest}
          onMove={moveReq} onDuplicate={duplicateReq} onDuplicateCollection={duplicateCol} onExportCollection={(id) => setTransfer({ open: true, tab: 'export', scope: id })} onRunCollection={setRunId}
          onDelete={deleteReq}
          onNewCollection={createCol} onNewRequest={onNewRequest} onTransfer={(tab) => setTransfer({ open: true, tab })}
          onRenameRequest={renameReq}
          onRenameCollection={renameCol}
          onDeleteCollection={deleteCol}
          onMoveCollection={moveCol}
          history={history} onRemoveHistory={(id) => setHistory((l) => l.filter((x) => x.id !== id))} onClearHistory={() => { setHistory([]); notify('History cleared', 'success'); }}
          onReopen={(h) => { setSaved(h.draft); setActiveId(null); setView('req'); setDrawer(false); }} />
        <main className={WS} data-view={view} ref={ws} style={{ '--l': `${Math.round(f * 1000)}fr`, '--r': `${Math.round((1 - f) * 1000)}fr` } as CSSProperties}>
          <div className="hidden flex-none border-b border-ln bg-pn max-[699px]:flex" role="tablist">
            {(['req', 'res'] as const).map((v) => (
              <button key={v} role="tab" className={`${tabBtn} h-10! flex-1 justify-center aria-selected:font-semibold!`} aria-selected={view === v} onClick={() => setView(v)}>{v === 'req' ? 'Request' : 'Response'}</button>
            ))}
          </div>
          <RequestPane draft={draft} onChange={onChange} onSend={onSend} sending={result.kind === 'loading'} report={report} canRun={result.kind === 'done'} onRunTests={onRunTests} resolved={resolved} missing={missing} dirty={dirty} onSave={onSave} onNew={newRequest} onSaveAs={onSaveAs} canRename={!!active} onRename={(n) => { if (active) renameReq(active.req.id, n); }} session={session} onClearSession={() => setSession({})}
            name={active?.req.name ?? 'Untitled request'} where={active ? active.path : 'Not saved to a collection'} />
          <div className="relative cursor-col-resize touch-none bg-ln opacity-50 before:absolute before:-inset-x-1 before:inset-y-0 before:content-[''] hover:bg-acc hover:opacity-100 focus-visible:bg-acc focus-visible:opacity-100 max-[1199px]:hidden" role="separator" aria-orientation="vertical" aria-label="Resize request and response panes" aria-valuenow={Math.round(f * 100)} aria-valuemin={25} aria-valuemax={75} tabIndex={0}
            onPointerDown={(e) => { dragging.current = true; e.currentTarget.setPointerCapture(e.pointerId); }}
            onPointerMove={(e) => { if (!dragging.current || !ws.current) return; const r = ws.current.getBoundingClientRect(); setSplit(clamp((e.clientX - r.left) / r.width)); }}
            onPointerUp={() => { dragging.current = false; }}
            onDoubleClick={() => setSplit(0.5)}
            onKeyDown={(e) => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); setSplit(clamp(f + (e.key === 'ArrowLeft' ? -0.02 : 0.02))); } }} />
          <ResponsePane result={result} onCancel={cancel} onClear={clear} view={settings.view} indent={settings.indent} />
        </main>
      </div>
      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} commands={commands} />
      <Toasts items={toasts} onDismiss={(id) => setToasts((t) => t.filter((x) => x.id !== id))} />
      <SettingsDialog open={settingsOpen} onClose={() => setSettingsOpen(false)} settings={settings} onChange={(p) => setSettings((s) => ({ ...s, ...p }))} />
      <ShortcutsDialog open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />
      <RunnerDialog open={runId !== null} onClose={() => setRunId(null)} collection={runId ? findCollection(cols, runId) ?? null : null} envName={env.name} vars={vars} timeoutMs={settings.timeoutMs} />
      <TransferDialog open={transfer.open} tab={transfer.tab} scope={transfer.scope} onClose={() => setTransfer((t) => ({ ...t, open: false }))} cols={cols} onApply={setCols} />
      <ConfirmDialog open={discardOpen} title="Discard unsaved changes?" confirmLabel="Discard and start new" onClose={() => setDiscardOpen(false)} onConfirm={() => { setDiscardOpen(false); startNew(); }}>
        The request in the editor has changes that haven’t been saved. Starting a new request replaces them.
      </ConfirmDialog>
      <SaveDialog open={saveOpen} onClose={() => setSaveOpen(false)} cols={cols} onSave={saveNew} title={saveMode === 'as' ? 'Save a copy' : 'Save request'} defaultName={saveMode === 'as' && active ? `${active.req.name} copy` : ''} defaultColId={saveMode === 'as' ? active?.col.id : undefined} />
      <EnvDialog open={envOpen} onClose={() => setEnvOpen(false)} store={store} setStore={setStore} missing={missing} url={draft.url} resolvedUrl={resolveText(draft.url, vars)} />
    </>
  );
}
