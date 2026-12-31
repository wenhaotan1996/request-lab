'use client';
import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { kbd } from '@/lib/ui';

export type Command = { id: string; group: string; title: string; hint?: string; keywords?: string; run: () => void };
type Props = { open: boolean; onClose: () => void; commands: Command[] };

export default function CommandPalette({ open, onClose, commands }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const [q, setQ] = useState('');
  const [sel, setSel] = useState(0);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) { setQ(''); setSel(0); d.showModal(); }
    if (!open && d.open) d.close();
  }, [open]);

  const list = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    return commands.filter((c) => { const hay = `${c.group} ${c.title} ${c.keywords ?? ''}`.toLowerCase(); return words.every((w) => hay.includes(w)); });
  }, [q, commands]);
  useEffect(() => { setSel(0); }, [q]);
  useEffect(() => { listRef.current?.querySelector('[aria-selected=true]')?.scrollIntoView({ block: 'nearest' }); }, [sel, list]);

  // Run after the dialog has closed so commands that move focus aren't overridden by focus restoration.
  const run = (c?: Command) => { if (!c) return; onClose(); setTimeout(c.run, 0); };

  return (
    <dialog ref={ref} aria-label="Command palette" onClose={onClose} onClick={(e) => { if (e.target === ref.current) onClose(); }}
      className="mx-auto mt-[12vh] w-[min(600px,calc(100vw_-_24px))] rounded-[10px] border border-ln bg-pn p-0 text-ink shadow-[0_12px_40px_rgba(0,0,0,.28)] backdrop:bg-black/50">
      <input role="combobox" aria-expanded="true" aria-controls="palette-list" aria-activedescendant={list[sel] ? `cmd-${list[sel].id}` : undefined}
        aria-label="Search commands" placeholder="Type a command or search saved requests…" autoComplete="off" spellCheck={false} value={q} onChange={(e) => setQ(e.target.value)}
        className="h-[42px] w-full border-0 border-b border-ln bg-transparent px-4 text-sm outline-none"
        onKeyDown={(e) => {
          if (e.nativeEvent.isComposing) return;
          if (e.key === 'ArrowDown') { e.preventDefault(); setSel((s) => (list.length ? (s + 1) % list.length : 0)); }
          else if (e.key === 'ArrowUp') { e.preventDefault(); setSel((s) => (list.length ? (s - 1 + list.length) % list.length : 0)); }
          else if (e.key === 'Enter') { e.preventDefault(); run(list[sel]); }
        }} />
      <ul id="palette-list" role="listbox" aria-label="Commands" ref={listRef} className="m-0 max-h-[50vh] list-none overflow-auto p-1.5">
        {list.map((c, i) => (
          <Fragment key={c.id}>
            {(i === 0 || list[i - 1].group !== c.group) && <li role="presentation" className="px-2 pt-1.5 pb-0.5 text-[11px] text-mut">{c.group}</li>}
            <li role="presentation">
              <button role="option" id={`cmd-${c.id}`} aria-selected={i === sel} tabIndex={-1} onMouseMove={() => setSel(i)} onClick={() => run(c)}
                className="flex h-[34px] w-full cursor-pointer items-center justify-between gap-3 rounded-md border-0 bg-transparent px-2 text-left aria-selected:bg-acc-bg">
                <span className="min-w-0 truncate">{c.title}</span>{c.hint && <kbd className={kbd}>{c.hint}</kbd>}
              </button>
            </li>
          </Fragment>
        ))}
        {!list.length && <li role="presentation" className="px-2.5 py-3 text-center text-mut">No matching commands.</li>}
      </ul>
    </dialog>
  );
}
