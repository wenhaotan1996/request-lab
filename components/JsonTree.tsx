'use client';
import { childPath, summary } from '@/lib/jsonTree';
import { esc, markMatches } from '@/lib/highlight';
import { btnOutline, focusRing } from '@/lib/ui';

type Ctx = { open: Set<string>; needle: string; onToggle: (path: string) => void };
const MAX_CHILDREN = 500;
const html = (s: string, needle: string) => ({ __html: markMatches(esc(s), needle) });
const tone = (v: unknown) => (typeof v === 'string' ? 'text-syn-str' : typeof v === 'number' ? 'text-syn-num' : 'text-syn-lit');

function Node({ k, value, path, ctx }: { k: string | null; value: unknown; path: string; ctx: Ctx }) {
  const container = value !== null && typeof value === 'object';
  const isOpen = container && ctx.open.has(path);
  const entries = container ? Object.entries(value as object) : [];
  const inArray = Array.isArray(value);
  return (
    <div>
      <div className="flex items-baseline gap-1 whitespace-pre">
        {container
          ? <button className={`w-4 flex-none cursor-pointer text-mut ${focusRing}`} aria-expanded={isOpen} aria-label={`${isOpen ? 'Collapse' : 'Expand'} ${k ?? 'root'}`} onClick={() => ctx.onToggle(path)}>{isOpen ? '▾' : '▸'}</button>
          : <span className="w-4 flex-none" />}
        {k !== null && <><span className="text-syn-key" dangerouslySetInnerHTML={html(k, ctx.needle)} /><span>:</span></>}
        {container ? <span className="text-mut">{summary(value as object)}</span> : <span className={`break-all whitespace-pre-wrap ${tone(value)}`} dangerouslySetInnerHTML={html(JSON.stringify(value), ctx.needle)} />}
      </div>
      {isOpen && (
        <div className="ml-2 border-l border-ln pl-3">
          {entries.slice(0, MAX_CHILDREN).map(([ck, cv]) => <Node key={ck} k={ck} value={cv} path={childPath(path, ck, inArray)} ctx={ctx} />)}
          {entries.length > MAX_CHILDREN && <p className="text-mut">…and {entries.length - MAX_CHILDREN} more. Switch to Pretty to see everything.</p>}
        </div>
      )}
    </div>
  );
}

export default function JsonTree({ value, open, needle, onToggle, onExpandAll, onCollapseAll }: Ctx & { value: unknown; onExpandAll: () => void; onCollapseAll: () => void }) {
  return (
    <div>
      <div className="mb-1.5 flex gap-1.5"><button className={btnOutline} onClick={onExpandAll}>Expand all</button><button className={btnOutline} onClick={onCollapseAll}>Collapse all</button></div>
      <div className="overflow-auto rounded-md border border-ln bg-pn2 p-2 font-mono text-[length:var(--ed-size,12px)] leading-5 plain:[&_span]:text-inherit">
        <Node k={null} value={value} path="$" ctx={{ open, needle, onToggle }} />
      </div>
    </div>
  );
}
