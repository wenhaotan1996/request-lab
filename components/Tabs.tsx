'use client';
import { useState, type ReactNode } from 'react';
import { tabBtn } from '@/lib/ui';

export type TabDef = { id: string; label: string; count?: number; panel: ReactNode };

export default function Tabs({ tabs, initial }: { tabs: TabDef[]; initial: string }) {
  const [active, setActive] = useState(initial);
  return (
    <>
      <div className="flex flex-none gap-0.5 overflow-x-auto border-b border-ln px-2" role="tablist">
        {tabs.map((t) => (
          <button key={t.id} role="tab" className={tabBtn} aria-selected={active === t.id} onClick={() => setActive(t.id)}>
            {t.label}
            {t.count !== undefined && <span className="rounded-[9px] bg-hov px-1.5 text-[11px]">{t.count}</span>}
          </button>
        ))}
      </div>
      {tabs.map((t) => (
        <div key={t.id} role="tabpanel" hidden={active !== t.id} className="min-h-0 flex-1 overflow-auto px-3 py-2.5 compact:px-2.5 compact:py-2">{t.panel}</div>
      ))}
    </>
  );
}
