import { describe, expect, it } from 'vitest';
import { esc, highlight, markMatches } from './highlight';
import { parseSetCookie } from './cookies';

describe('highlight', () => {
  it('classes keys, strings, numbers and literals, and escapes HTML', () => {
    const out = highlight('  "a": 1, "b": "<x>", "c": true, "d": null');
    expect(out).toContain('<span class="text-syn-key">"a"</span>:');
    expect(out).toContain('<span class="text-syn-num">1</span>');
    expect(out).toContain('<span class="text-syn-str">"&lt;x&gt;"</span>');
    expect(out).toContain('<span class="text-syn-lit">true</span>');
    expect(out).toContain('<span class="text-syn-lit">null</span>');
  });
  it('does not treat digits inside strings as numbers', () => expect(highlight('"a1b2"')).toBe('<span class="text-syn-str">"a1b2"</span>'));
});

describe('markMatches', () => {
  it('marks matches in text but not inside tags', () => {
    const out = markMatches('<span class="hello">hello Hello</span>', 'hello');
    expect(out.startsWith('<span class="hello">')).toBe(true);
    expect(out.match(/<mark/g)).toHaveLength(2);
  });
  it('treats the search text literally and leaves HTML-escaped text matchable', () => {
    expect(markMatches('a.b axb', 'a.b').match(/<mark/g)).toHaveLength(1);
    expect(markMatches(esc('x<y'), '<')).toContain('&lt;</mark>');
  });
  it('returns the input for an empty needle', () => expect(markMatches('abc', '')).toBe('abc'));
});

describe('parseSetCookie', () => {
  it('reads the name, value (which may contain =) and attributes', () => {
    expect(parseSetCookie('sid=abc=1; Path=/; Domain=a.example; Expires=Wed, 21 Oct 2026 07:28:00 GMT; Secure; HttpOnly; SameSite=Lax'))
      .toEqual({ name: 'sid', value: 'abc=1', domain: 'a.example', path: '/', expires: 'Wed, 21 Oct 2026 07:28:00 GMT', flags: ['Secure', 'HttpOnly', 'SameSite=Lax'] });
  });
  it('handles Max-Age and bare names', () => {
    expect(parseSetCookie('t=1; Max-Age=60').expires).toBe('in 60 s');
    expect(parseSetCookie('flag').name).toBe('flag');
  });
});
