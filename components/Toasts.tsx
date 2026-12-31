'use client';
import type { Tone } from '@/lib/notify';
import { btnIcon } from '@/lib/ui';

export type ToastItem = { id: number; message: string; tone: Tone };
const ICON: Record<Tone, string> = { success: '✓', error: '✕', warning: '⚠', info: 'ℹ' };
const BORDER: Record<Tone, string> = { success: 'border-l-ok', error: 'border-l-err', warning: 'border-l-warn', info: 'border-l-info' };

export default function Toasts({ items, onDismiss }: { items: ToastItem[]; onDismiss: (id: number) => void }) {
  return (
    <div role="region" aria-label="Notifications" aria-live="polite"
      className="fixed right-3 bottom-[calc(12px_+_env(safe-area-inset-bottom,0px))] z-40 grid w-[min(340px,calc(100vw_-_24px))] gap-2">
      {items.map((t) => (
        <div key={t.id} role={t.tone === 'error' ? 'alert' : 'status'}
          className={`flex items-start justify-between gap-2 rounded-lg border border-l-[3px] border-ln bg-pn px-3 py-2 shadow-[0_6px_20px_rgba(0,0,0,.2)] ${BORDER[t.tone]}`}>
          <span><span aria-hidden="true">{ICON[t.tone]} </span>{t.message}</span>
          <button className={`${btnIcon} h-[22px]! w-[22px]! flex-none`} onClick={() => onDismiss(t.id)} aria-label="Dismiss notification">✕</button>
        </div>
      ))}
    </div>
  );
}
