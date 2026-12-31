'use client';
import { useEffect, useState } from 'react';
import Dialog from './ui/Dialog';
import { flattenCollections, type Collection } from '@/lib/collections';
import { btnOutline, btnPrimary, input } from '@/lib/ui';

type Props = { open: boolean; onClose: () => void; cols: Collection[]; onSave: (name: string, colId: string) => void; defaultName?: string; defaultColId?: string; title?: string };

export default function SaveDialog({ open, onClose, cols, onSave, defaultName, defaultColId, title }: Props) {
  const [name, setName] = useState('');
  const [colId, setColId] = useState('');
  const [touched, setTouched] = useState(false);
  const flat = flattenCollections(cols);
  useEffect(() => {
    if (open) { setName(defaultName ?? ''); setTouched(false); setColId((c) => { const want = defaultColId ?? c; return flat.some((x) => x.id === want) ? want : flat[0]?.id ?? ''; }); }
  }, [open]);
  const bad = touched && !name.trim();
  return (
    <Dialog open={open} onClose={onClose} title={title ?? 'Save request'}
      footer={<><button type="button" className={btnOutline} onClick={onClose}>Cancel</button><button type="submit" form="save-form" className={btnPrimary} disabled={!colId}>Save</button></>}>
      <form id="save-form" noValidate onSubmit={(e) => { e.preventDefault(); setTouched(true); if (name.trim() && colId) onSave(name.trim(), colId); }}>
        <div className="mb-3 grid gap-1">
          <label htmlFor="sv-name" className="font-medium">Request name</label>
          <input id="sv-name" className={input} value={name} onChange={(e) => setName(e.target.value)} onBlur={() => setTouched(true)} aria-invalid={bad} aria-describedby={bad ? 'sv-err' : undefined} placeholder="e.g. Create order" autoComplete="off" />
          {bad && <small id="sv-err" className="text-err">Enter a name for this request.</small>}
        </div>
        <div className="grid gap-1">
          <label htmlFor="sv-col" className="font-medium">Collection</label>
          <select id="sv-col" className={input} value={colId} onChange={(e) => setColId(e.target.value)}>{flat.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}</select>
          {!flat.length && <small className="text-mut">Create a collection in the sidebar first.</small>}
        </div>
      </form>
    </Dialog>
  );
}
