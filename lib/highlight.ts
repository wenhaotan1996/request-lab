export const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Returns HTML with .k/.s/.n/.b spans for JSON keys, strings, numbers and literals. */
export function highlight(src: string): string {
  return esc(src).replace(
    /("(?:[^"\\]|\\.)*")(\s*:)?|\b(true|false|null)\b|(-?\d+(?:\.\d+)?)/g,
    (_m, str?: string, colon?: string, lit?: string, num?: string) =>
      str ? `<span class="${colon ? 'text-syn-key' : 'text-syn-str'}">${str}</span>${colon ?? ''}` : lit ? `<span class="text-syn-lit">${lit}</span>` : `<span class="text-syn-num">${num}</span>`,
  );
}

/** Wraps case-insensitive matches of `needle` in <mark>, touching only text between tags so highlighting markup stays intact. */
export function markMatches(html: string, needle: string): string {
  if (!needle) return html;
  const re = new RegExp(esc(needle).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi');
  return html.replace(/(<[^>]*>)|([^<]+)/g, (_m, tag: string | undefined, text: string | undefined) =>
    tag ?? (text as string).replace(re, (x) => `<mark class="rounded-sm bg-warn/40 text-inherit">${x}</mark>`));
}
