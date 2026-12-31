import type { Resp } from './request';
import { getPath } from './tests';

/** A value to pull out of a response and keep as a {{variable}}. */
export type Capture = { on: boolean; name: string; source: 'json' | 'header' | 'status'; path: string };
export const CAPTURE_NAME = /^[\w.-]+$/;

/** Reads each enabled capture from the response. Values that can't be found are reported, not guessed. */
export function runExtracts(captures: Capture[], res: Resp): { values: Record<string, string>; problems: string[] } {
  const values: Record<string, string> = {};
  const problems: string[] = [];
  let json: unknown;
  let isJson = true;
  try { json = JSON.parse(res.body); } catch { isJson = false; }
  for (const c of captures) {
    if (!c.on || !c.name.trim()) continue;
    if (!CAPTURE_NAME.test(c.name)) { problems.push(`“${c.name}” isn’t a valid variable name`); continue; }
    let v: unknown;
    if (c.source === 'status') v = res.status;
    else if (c.source === 'header') v = res.headers.find(([k]) => k.toLowerCase() === c.path.trim().toLowerCase())?.[1];
    else if (!isJson) { problems.push(`Couldn’t save {{${c.name}}}: the response isn’t JSON`); continue; }
    else v = getPath(json, c.path);
    if (v === undefined || v === null) { problems.push(`Couldn’t save {{${c.name}}}: ${c.source === 'header' ? `no “${c.path}” header` : `nothing at ${c.path}`}`); continue; }
    values[c.name] = typeof v === 'string' ? v : typeof v === 'object' ? JSON.stringify(v) : String(v);
  }
  return { values, problems };
}
