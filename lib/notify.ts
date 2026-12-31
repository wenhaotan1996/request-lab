export type Tone = 'success' | 'error' | 'warning' | 'info';

/** Shows a toast. AppShell listens for this event, so any client code can call it without prop drilling. */
export const notify = (message: string, tone: Tone = 'info') =>
  window.dispatchEvent(new CustomEvent('rl:toast', { detail: { message, tone } }));

export async function copyText(text: string, what = 'Copied to clipboard') {
  try { await navigator.clipboard.writeText(text); notify(what, 'success'); }
  catch { notify('Couldn’t copy to clipboard', 'error'); }
}
