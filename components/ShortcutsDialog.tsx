'use client';
import { useEffect, useState } from 'react';
import Dialog from './ui/Dialog';
import { input, kbd } from '@/lib/ui';

type Props = { open: boolean; onClose: () => void };
const GROUPS: { group: string; items: [string, string[]][] }[] = [
  { group: 'General', items: [['Open the command palette', ['mod', 'K']], ['Show keyboard shortcuts', ['mod', '/']], ['Show or hide the sidebar', ['mod', 'B']], ['Close a dialog or menu', ['Esc']]] },
  { group: 'Request editing', items: [['Send the request', ['mod', '↵']], ['Save the request', ['mod', 'S']], ['Save as a new request', ['mod', '⇧', 'S']]] },
  { group: 'Navigation', items: [['Move through command results', ['↑', '↓']], ['Run the selected command', ['↵']], ['Move the request/response divider', ['←', '→']]] },
  { group: 'Collections', items: [['Open the focused request', ['↵']], ['Save a rename', ['↵']], ['Cancel a rename', ['Esc']], ['Clear the sidebar filter', ['Esc']]] },
];
const cell = 'border-b border-ln px-2 py-1.5';

export default function ShortcutsDialog({ open, onClose }: Props) {
  const [q, setQ] = useState('');
  const [mod, setMod] = useState('Ctrl');
  useEffect(() => { if (open) { setQ(''); setMod(/Mac|iPhone|iPad/.test(navigator.userAgent) ? '⌘' : 'Ctrl'); } }, [open]);

  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const groups = GROUPS.map((g) => ({
    ...g,
    items: g.items.filter(([label, keys]) => { const hay = `${g.group} ${label} ${keys.map((k) => (k === 'mod' ? mod : k)).join(' ')}`.toLowerCase(); return words.every((w) => hay.includes(w)); }),
  })).filter((g) => g.items.length);

  return (
    <Dialog open={open} onClose={onClose} title="Keyboard shortcuts">
      <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search shortcuts" aria-label="Search shortcuts" className={`${input} mb-2 w-full`} />
      {!groups.length && <p className="text-mut" role="status">No shortcuts match “{q}”.</p>}
      {groups.length > 0 && (
        <table className="w-full border-collapse">
          {groups.map((g) => (
            <tbody key={g.group}>
              <tr><th colSpan={2} className={`${cell} pt-3 text-left text-[11px] font-medium text-mut`}>{g.group}</th></tr>
              {g.items.map(([label, keys]) => (
                <tr key={label}>
                  <td className={cell}>{label}</td>
                  <td className={`${cell} whitespace-nowrap text-right`}>{keys.map((k, i) => <span key={i}>{i > 0 && ' '}<kbd className={kbd}>{k === 'mod' ? mod : k}</kbd></span>)}</td>
                </tr>
              ))}
            </tbody>
          ))}
        </table>
      )}
    </Dialog>
  );
}
