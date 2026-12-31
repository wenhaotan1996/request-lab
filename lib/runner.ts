import type { Collection, SavedDraft } from './collections';
import { reconcile } from './draft';
import { draftTexts, findMissing, resolveDraft, resolveText, type VarMap } from './env';
import { executeRequest, type ExecOptions, type ExecResult } from './execute';
import { defaultAuth, type Draft } from './request';
import { runTests, type Outcome } from './tests';
import { runExtracts } from './extract';

export type RunStatus = 'passed' | 'failed' | 'error' | 'skipped' | 'cancelled';
export type RunItem = { id: string; name: string; path: string; draft: SavedDraft };
export type RunResult = { item: RunItem; status: RunStatus; code?: number; statusText?: string; ms?: number; note?: string; outcomes: Outcome[]; extracted?: string[] };
export type RunOptions = {
  vars: VarMap; timeoutMs: number; delayMs: number; stopOnFail: boolean; signal?: AbortSignal;
  send?: (d: Draft, o: ExecOptions) => Promise<ExecResult>;
  sleep?: (ms: number, signal?: AbortSignal) => Promise<void>;
};
export type RunHooks = { onStart?: (i: number) => void; onResult?: (i: number, r: RunResult) => void };

/** Requests in sidebar order: subcollections first, then the collection's own requests. */
export function collectRunItems(col: Collection, trail: string[] = [col.name]): RunItem[] {
  return [
    ...col.collections.flatMap((c) => collectRunItems(c, [...trail, c.name])),
    ...col.requests.map((r) => ({ id: r.id, name: r.name, path: trail.join(' / '), draft: r.draft })),
  ];
}

const defaultSleep = (ms: number, signal?: AbortSignal) => new Promise<void>((resolve) => {
  if (signal?.aborted) return resolve();
  const t = setTimeout(done, ms);
  function done() { clearTimeout(t); signal?.removeEventListener('abort', done); resolve(); }
  signal?.addEventListener('abort', done);
});

async function runOne(item: RunItem, o: RunOptions, vars: VarMap): Promise<RunResult> {
  const send = o.send ?? executeRequest;
  const base = reconcile(item.draft);
  const draft: Draft = { ...base, auth: defaultAuth }; // Auth tab credentials aren't saved, so runs use environment variables instead
  const missing = findMissing(draftTexts(draft), vars);
  if (missing.length) return { item, status: 'skipped', note: `Missing variable${missing.length > 1 ? 's' : ''}: ${missing.map((m) => `{{${m}}}`).join(', ')}`, outcomes: [] };

  const resolved = resolveDraft(draft, vars);
  const out = await send(resolved, { timeoutMs: o.timeoutMs, signal: o.signal });
  if (out.kind === 'error') return { item, status: out.title === 'Request cancelled' ? 'cancelled' : 'error', note: `${out.title}. ${out.detail}`, outcomes: [] };

  const tests = base.tests.map((t) => ({ ...t, expected: resolveText(t.expected, vars) }));
  const outcomes = runTests(tests, out.res);
  const hasTests = tests.some((t) => t.on);
  const status: RunStatus = hasTests ? (outcomes.some((x) => x.status === 'fail') ? 'failed' : 'passed') : out.res.status < 400 ? 'passed' : 'failed';
  // Values saved from this response become variables for the requests that follow.
  const { values, problems } = runExtracts(base.captures ?? [], out.res);
  for (const [k, v] of Object.entries(values)) vars.set(k, v);
  const notes = [hasTests ? '' : 'No assertions, so judged by status code', ...problems].filter(Boolean);
  return { item, status, code: out.res.status, statusText: out.res.statusText, ms: out.res.ms, outcomes, extracted: Object.keys(values), note: notes.join('. ') || undefined };
}

/** Runs the requests one after another. Every item gets a result, even ones not run. */
export async function runItems(items: RunItem[], o: RunOptions, hooks: RunHooks = {}): Promise<RunResult[]> {
  const sleep = o.sleep ?? defaultSleep;
  const results: RunResult[] = [];
  const vars: VarMap = new Map(o.vars); // run-scoped copy: saved values never leak back into the environment
  let halted: string | null = null;
  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    let r: RunResult;
    if (halted) r = { item, status: 'skipped', note: halted, outcomes: [] };
    else if (o.signal?.aborted) r = { item, status: 'cancelled', note: 'Run cancelled', outcomes: [] };
    else {
      hooks.onStart?.(i);
      r = await runOne(item, o, vars);
      if (o.stopOnFail && (r.status === 'failed' || r.status === 'error')) halted = `Not run: stopped after “${item.name}” failed`;
      if (i < items.length - 1 && o.delayMs > 0 && !halted && !o.signal?.aborted) await sleep(o.delayMs, o.signal);
    }
    results.push(r);
    hooks.onResult?.(i, r);
  }
  return results;
}

export function summarize(results: RunResult[]) {
  const count = (s: RunStatus) => results.filter((r) => r.status === s).length;
  const outs = results.flatMap((r) => r.outcomes);
  const n = (s: Outcome['status']) => outs.filter((o) => o.status === s).length;
  return { requests: results.length, passed: count('passed'), failed: count('failed'), errored: count('error'), skipped: count('skipped'), cancelled: count('cancelled'),
    assertionsPassed: n('pass'), assertionsFailed: n('fail'), assertionsSkipped: n('skip'), ms: Math.round(results.reduce((t, r) => t + (r.ms ?? 0), 0)) };
}

export const runReport = (collection: string, environment: string, results: RunResult[]) => ({
  collection, environment, ranAt: new Date().toISOString(), summary: summarize(results),
  results: results.map((r) => ({ request: r.item.name, path: r.item.path, method: r.item.draft.method, url: r.item.draft.url, status: r.status, httpStatus: r.code, ms: r.ms === undefined ? undefined : Math.round(r.ms), note: r.note, saved: r.extracted,
    assertions: r.outcomes.map((o) => ({ name: o.name, result: o.status, expected: o.expected, actual: o.actual })) })),
});
