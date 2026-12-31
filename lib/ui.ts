// Shared Tailwind class strings. Reuse these instead of re-typing long utility lists.
// Rule: a class string sets each property once. To override size or color, use the `!` suffix (h-[22px]!) rather than adding a second value.
export const focusRing = 'focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-acc';
const core = `inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap border enabled:active:translate-y-px disabled:cursor-not-allowed disabled:opacity-45 max-[699px]:min-h-9 ${focusRing}`;
const size = 'h-[30px] compact:h-[26px] rounded-md px-2';
export const btn = `${core} ${size} border-transparent hover:bg-hov`;
export const btnOutline = `${core} ${size} border-ln hover:bg-hov`;
export const btnPrimary = `${core} ${size} border-transparent bg-acc font-semibold text-acc-fg hover:brightness-110`;
export const btnDanger = `${core} ${size} border-transparent bg-err text-white hover:brightness-110`;
export const btnIcon = `${core} h-[30px] compact:h-[26px] w-[30px] max-[699px]:w-9 justify-center rounded-md border-transparent px-0 hover:bg-hov`;
export const tabBtn = `${core} h-[34px] px-2 compact:h-[30px] rounded-none border-transparent text-mut hover:bg-hov border-b-2 aria-selected:border-b-acc aria-selected:font-medium aria-selected:text-ink`;
export const input = `h-[30px] compact:h-[26px] max-[699px]:min-h-9 min-w-0 rounded-md border border-ln bg-pn px-2 hover:border-sb aria-invalid:border-err ${focusRing}`;
export const kbd = 'rounded border border-b-2 border-ln bg-pn2 px-[5px] font-mono text-[11px] text-mut';
export const badgeBase = 'rounded-[5px] px-2 py-0.5 font-mono text-xs font-semibold';
export const msgBox = 'my-1 flex items-start gap-2.5 rounded-lg border p-3.5 [&_h4]:m-0 [&_h4]:mb-0.5 [&_p]:mt-0 [&_p]:mb-2 [&_p]:text-mut';
export const METHOD_COLOR: Record<string, string> = { GET: 'text-[var(--GET)]', POST: 'text-[var(--POST)]', PUT: 'text-[var(--PUT)]', PATCH: 'text-[var(--PATCH)]', DELETE: 'text-[var(--DELETE)]' };
