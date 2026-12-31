import { describe, expect, it } from 'vitest';
import { draftTexts, findMissing, resolveDraft, resolveText, varMap, type Environment } from './env';
import { defaultAuth, type Draft } from './request';

const env: Environment = { id: 'e', name: 'E', vars: [
  { on: true, name: 'baseUrl', value: 'https://h', secret: false, desc: '' },
  { on: true, name: 'key', value: 'k1', secret: true, desc: '' },
  { on: false, name: 'off', value: 'x', secret: false, desc: '' },
] };
const row = (k: string, v: string, on = true) => ({ on, k, v, d: '' });
const draft = (p: Partial<Draft> = {}): Draft => ({ method: 'POST', url: '{{baseUrl}}/x', body: '', params: [], headers: [], auth: defaultAuth, tests: [], ...p });

describe('variables', () => {
  const m = varMap(env);
  it('only includes enabled, named variables', () => { expect(m.get('baseUrl')).toBe('https://h'); expect(m.has('off')).toBe(false); });
  it('replaces known variables, tolerating spaces, and leaves unknown ones', () => expect(resolveText('{{baseUrl}}/{{ key }}/{{nope}}', m)).toBe('https://h/k1/{{nope}}'));
  it('lists each missing variable once', () => expect(findMissing(['{{a}} {{a}}', '{{baseUrl}} {{off}}'], m)).toEqual(['a', 'off']));
});

describe('draftTexts', () => {
  it('includes only enabled rows and ignores the body on GET', () => {
    const d = draft({ method: 'GET', body: '{{ignored}}', params: [row('a', '{{p1}}'), row('b', '{{p2}}', false)], headers: [row('H', '{{h1}}')] });
    expect(draftTexts(d)).toEqual(['{{baseUrl}}/x', 'a', '{{p1}}', 'H', '{{h1}}']);
  });
  it('reads the body that matches the body type', () => {
    expect(draftTexts(draft({ body: '{{j}}' }))).toContain('{{j}}');
    const form = draftTexts(draft({ bodyType: 'form', body: '{{j}}', form: [row('f', '{{fv}}')] }));
    expect(form).toContain('{{fv}}');
    expect(form).not.toContain('{{j}}');
  });
  it('reads only the credentials in use', () => {
    const d = draft({ auth: { ...defaultAuth, type: 'bearer', token: '{{key}}', password: '{{unused}}' } });
    expect(draftTexts(d)).toContain('{{key}}');
    expect(draftTexts(d)).not.toContain('{{unused}}');
  });
});

describe('resolveDraft', () => {
  it('resolves every part of the request', () => {
    const d = draft({ body: '{"k":"{{key}}"}', params: [row('a', '{{key}}')], headers: [row('H', '{{key}}')], bodyType: 'urlencoded', form: [row('f', '{{key}}')], auth: { ...defaultAuth, type: 'apikey', keyName: 'X', keyValue: '{{key}}' } });
    const r = resolveDraft(d, varMap(env));
    expect(r.url).toBe('https://h/x');
    expect(r.body).toBe('{"k":"k1"}');
    expect(r.params[0].v).toBe('k1');
    expect(r.headers[0].v).toBe('k1');
    expect(r.form?.[0].v).toBe('k1');
    expect(r.auth.keyValue).toBe('k1');
  });
});
