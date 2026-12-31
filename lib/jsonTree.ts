const isContainer = (v: unknown): v is object => v !== null && typeof v === 'object';

export const childPath = (parent: string, key: string, inArray: boolean) => (inArray ? `${parent}[${key}]` : `${parent}.${key}`);

/** "{3}" for an object with 3 keys, "[2]" for an array of 2, "{}" / "[]" when empty. */
export function summary(v: object): string {
  const arr = Array.isArray(v);
  const n = arr ? v.length : Object.keys(v).length;
  return arr ? (n ? `[${n}]` : '[]') : n ? `{${n}}` : '{}';
}

/** Paths of the containers to show open: the first `depth` levels. The root is "$". */
export function defaultOpen(value: unknown, depth = 2): Set<string> {
  const out = new Set<string>();
  const walk = (v: unknown, path: string, d: number) => {
    if (!isContainer(v) || d >= depth) return;
    out.add(path);
    for (const [k, c] of Object.entries(v)) walk(c, childPath(path, k, Array.isArray(v)), d + 1);
  };
  walk(value, '$', 0);
  return out;
}
export const allContainers = (value: unknown) => defaultOpen(value, Infinity);

/** Containers that hold a match (an object key or a value containing the text), so a search can open exactly those. */
export function matchAncestors(value: unknown, needle: string): Set<string> {
  const n = needle.toLowerCase();
  const out = new Set<string>();
  if (!n) return out;
  const walk = (v: unknown, path: string): boolean => {
    if (!isContainer(v)) return JSON.stringify(v).toLowerCase().includes(n);
    const arr = Array.isArray(v);
    let any = false;
    for (const [k, c] of Object.entries(v)) {
      const sub = walk(c, childPath(path, k, arr));
      if (sub || (!arr && k.toLowerCase().includes(n))) any = true;
    }
    if (any) out.add(path);
    return any;
  };
  walk(value, '$');
  return out;
}
