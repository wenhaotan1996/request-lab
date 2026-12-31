import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const css = readFileSync('app/globals.css', 'utf8');
/** Variables set by the rules with exactly this selector. */
const varsIn = (selector: string) => {
  const found = new Map<string, string>();
  for (const [, sel, body] of css.matchAll(/([^{}]*)\{([^{}]*)\}/g)) {
    if (sel.replace(/\/\*[\s\S]*?\*\//g, '').trim() !== selector) continue;
    for (const [, name, value] of body.matchAll(/--([\w-]+):([^;]+)/g)) found.set(name, value.trim());
  }
  return found;
};
const light = varsIn(':root');
const dark = varsIn(':root[data-theme="dark"]');
const systemDark = varsIn(':root:not([data-theme="light"])');

describe('theme variables', () => {
  it('gives every design token a default value', () => {
    const tokens = [...css.matchAll(/--(?:color|font)-[\w-]+:\s*var\(--([\w-]+)\)/g)].map((m) => m[1]);
    expect(tokens.length).toBeGreaterThan(20);
    expect(tokens.filter((t) => !light.has(t))).toEqual([]);
  });
  it('defines every dark color in light too', () => {
    expect(dark.size).toBeGreaterThan(20);
    expect([...dark.keys()].filter((k) => !light.has(k))).toEqual([]);
  });
  it('keeps forced dark and system dark the same', () => {
    expect([...systemDark]).toEqual([...dark]);
  });
});
