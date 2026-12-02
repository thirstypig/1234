import { test } from 'node:test';
import assert from 'node:assert';
import { GLOSSARY, NEEDS_APPROVAL, glossaryPath, sortedTerms, termMatcher, validateGlossary } from './glossary.ts';

const mini = {
  meta: { title: {}, lead: {}, disclaimer: {}, matchRules: { exclude: { en: ['Ortho-K'], 'zh-hant': ['角膜塑型'], 'zh-hans': [] } } },
  faq: {},
  terms: [
    { id: 'cornea', matches: { en: ['cornea'], 'zh-hant': ['角膜'], 'zh-hans': [] } },
    { id: 'corneal-topography', matches: { en: ['corneal topography', 'corneal map'], 'zh-hant': ['角膜地形圖'], 'zh-hans': [] } },
    { id: 'amblyopia', matches: { en: ['amblyopia', 'lazy eye'], 'zh-hant': ['弱視'], 'zh-hans': [] } },
  ],
};

test('the glossary data is valid', () => {
  assert.deepStrictEqual(validateGlossary(), []);
  assert.ok(GLOSSARY.terms.length >= 30);
  for (const id of ['orthokeratology', 'glaucoma', 'amblyopia', 'myopia', ...NEEDS_APPROVAL]) assert.ok(GLOSSARY.terms.some((t) => t.id === id), id);
});

test('longest match wins at a position, and excludes consume their text', () => {
  const zh = termMatcher('zh-hant', mini);
  assert.deepStrictEqual(zh.find('角膜塑型會改變角膜的形狀', new Set()).map((h) => h.text), ['角膜']);
  assert.deepStrictEqual(zh.find('角膜塑型', new Set()), []);
  assert.deepStrictEqual(zh.find('先做角膜地形圖', new Set()).map((h) => h.id), ['corneal-topography']);
  const en = termMatcher('en', mini);
  assert.deepStrictEqual(en.find('A corneal topography maps the cornea.', new Set()).map((h) => h.id), ['corneal-topography', 'cornea']);
});

test('English matches whole words only, ignoring case', () => {
  const en = termMatcher('en', mini);
  assert.deepStrictEqual(en.find('Corneas and corneal stuff', new Set()), []);
  assert.deepStrictEqual(en.find('Lazy eye (Amblyopia)', new Set()).map((h) => h.text), ['Lazy eye']);
  assert.deepStrictEqual(en.find('Ortho-K reshapes the cornea', new Set()).map((h) => h.text), ['cornea']);
});

test('only the first occurrence of each term per page', () => {
  const en = termMatcher('en', mini);
  const used = new Set();
  assert.strictEqual(en.find('amblyopia, then amblyopia again', used).length, 1);
  assert.deepStrictEqual(en.find('lazy eye later on the page', used), []);
});

test('the real data: 角膜 never fires inside 角膜塑型, and Ortho-K itself is never underlined', () => {
  for (const lang of ['zh-hant', 'zh-hans']) {
    const word = lang === 'zh-hant' ? '角膜塑型' : '角膜塑形镜';
    assert.deepStrictEqual(termMatcher(lang).find(`${word}${word}`, new Set()), [], lang);
  }
  assert.deepStrictEqual(termMatcher('en').find('Ortho-K lenses', new Set()), []);
});

test('paths and order', () => {
  assert.strictEqual(glossaryPath('en'), '/en/eye-care-terms/');
  assert.strictEqual(glossaryPath('zh-hant', 'glaucoma'), '/zh-hant/eye-care-terms/#glaucoma');
  const en = sortedTerms('en').map((t) => t.en.term);
  assert.deepStrictEqual(en, [...en].sort((a, b) => a.localeCompare(b, 'en', { sensitivity: 'base' })));
});

test('validateGlossary catches duplicates and overlong pop-ups', () => {
  const bad = structuredClone(GLOSSARY);
  bad.terms.push(structuredClone(bad.terms[0]));
  bad.terms[1].en.short = 'x'.repeat(141);
  const errs = validateGlossary(bad);
  assert.ok(errs.some((e) => e.includes('duplicate id')));
  assert.ok(errs.some((e) => e.includes('over 140')));
});
