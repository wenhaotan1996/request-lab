'use client';
import { useEffect, useId, useRef, type ReactNode } from 'react';
import { btnIcon } from '@/lib/ui';

type Props = { open: boolean; onClose: () => void; title: string; children: ReactNode; footer?: ReactNode; size?: 'md' | 'lg'; className?: string };

/** Modal shell: header with close button, scrolling body, optional footer. Closes on Esc and backdrop click. */
export default function Dialog({ open, onClose, title, children, footer, size = 'md', className = '' }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog ref={ref} aria-labelledby={titleId} onClose={onClose} onClick={(e) => { if (e.target === ref.current) onClose(); }}
      className={`m-auto max-h-[calc(100dvh_-_24px)] ${size === 'lg' ? 'w-[min(860px,calc(100vw_-_24px))]' : 'w-[min(560px,calc(100vw_-_24px))]'} rounded-[10px] border border-ln bg-pn p-0 text-ink shadow-[0_12px_40px_rgba(0,0,0,.28)] backdrop:bg-black/50 ${className}`}>
      <div className="flex items-center border-b border-ln py-2.5 pr-3 pl-4 font-semibold">
        <span id={titleId}>{title}</span>
        <button className={`${btnIcon} ml-auto`} onClick={onClose} aria-label="Close">✕</button>
      </div>
      <div className="max-h-[calc(100dvh_-_150px)] overflow-auto px-4 py-3.5">{children}</div>
      {footer && <div className="flex justify-end gap-2 border-t border-ln px-4 py-2.5">{footer}</div>}
    </dialog>
  );
}
