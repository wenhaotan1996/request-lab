import type { Row } from './data';
import type { Draft } from './request';
import { bodyTypeOf } from './draft';

export type Variable = { on: boolean; name: string; value: string; secret: boolean; desc: string };
export type Environment = { id: string; name: string; vars: Variable[] };
export type EnvStore = { active: string; envs: Environment[] };

const v = (name: string, value: string, secret = false, desc = ''): Variable => ({ on: true, name, value, secret, desc });
const base = 'https://jsonplaceholder.typicode.com';
export const defaultEnvStore: EnvStore = {
  active: 'staging',
  envs: [
    { id: 'dev', name: 'Development', vars: [v('baseUrl', base, false, 'Public test API'), v('apiKey', 'dev-key-0001', true, 'Sent as X-Api-Key')] },
    { id: 'staging', name: 'Staging', vars: [v('baseUrl', base, false, 'Public test API'), v('apiKey', 'stg-key-4f2a', true, 'Sent as X-Api-Key')] },
    { id: 'prod', name: 'Production', vars: [v('baseUrl', base, false, 'Public test API'), v('apiKey', 'prod-key-9c1d', true, 'Sent as X-Api-Key')] },
  ],
};

const RE = /\{\{\s*([\w.-]+)\s*\}\}/g;
export type VarMap = Map<string, string>;
export const varMap = (e: Environment): VarMap => new Map(e.vars.filter((x) => x.on && x.name).map((x) => [x.name, x.value]));
export const resolveText = (s: string, m: VarMap) => s.replace(RE, (all, k: string) => m.get(k) ?? all);

export function findMissing(texts: string[], m: VarMap): string[] {
  const out = new Set<string>();
  for (const t of texts) for (const x of t.matchAll(RE)) if (!m.has(x[1])) out.add(x[1]);
  return [...out];
}

const authStrings = (d: Draft) => {
  const a = d.auth;
  return a.type === 'bearer' ? [a.token] : a.type === 'basic' ? [a.username, a.password] : a.type === 'apikey' ? [a.keyName, a.keyValue] : [];
};

/** Every string that will actually be sent, so unresolved {{variables}} can be flagged. */
export function draftTexts(d: Draft): string[] {
  const rows = (r: Row[]) => r.filter((x) => x.on && !x.auto).flatMap((x) => [x.k, x.v]);
  const t = bodyTypeOf(d);
  const body = d.method === 'GET' ? [] : t === 'json' || t === 'text' ? [d.body] : t === 'form' || t === 'urlencoded' ? rows(d.form ?? []) : [];
  return [d.url, ...rows(d.params), ...rows(d.headers), ...body, ...authStrings(d)];
}

export function resolveDraft(d: Draft, m: VarMap): Draft {
  const r = (s: string) => resolveText(s, m);
  const rows = (x: Row[]) => x.map((row) => (row.auto ? row : { ...row, k: r(row.k), v: r(row.v) }));
  const a = d.auth;
  return { ...d, url: r(d.url), body: r(d.body), params: rows(d.params), headers: rows(d.headers), form: d.form ? rows(d.form) : d.form,
    auth: { ...a, token: r(a.token), username: r(a.username), password: r(a.password), keyName: r(a.keyName), keyValue: r(a.keyValue) } };
}
