import { test } from 'node:test';
import assert from 'node:assert';
import {
  DRAFTS, splitMarkers, stripMarkers, pageText, validateDrafts, mostImportant,
  draftStaticPaths, draftPath,
} from './drafts.ts';

const page = (over = {}) => ({
  slug: 'a', batch: 1, status: 'draft', title: 't', metaTitle: 'm', description: 'd', summary: 's',
  check: 'c', lead: 'l', sections: [{ heading: 'h', blocks: [{ type: 'p', text: 'x' }] }], questions: [], ...over,
});
const q = (id) => ({ id, topic: 't', text: 'q', for: 'practice', forNow: 'n' });
const withText = (text, questions = ['Q1']) =>
  page({ sections: [{ heading: 'h', blocks: [{ type: 'p', text }] }], questions });
const data = (pages, questions = [q('Q1')]) => ({ pages, questions, documents: [] });
const has = (d, s) => validateDrafts(d).some((m) => m.includes(s));

test('splitMarkers splits text around markers', () => {
  assert.deepStrictEqual(splitMarkers('a [PRACTICE: Q3] b'), [
    { text: 'a ' },
    { text: '[PRACTICE: Q3]', marker: { kind: 'PRACTICE', id: 'Q3' } },
    { text: ' b' },
  ]);
});
test('stripMarkers removes markers', () => {
  assert.strictEqual(stripMarkers('x [ATTORNEY: Q2] y'), 'x  y');
});
test('pageText joins every string', () => {
  const t = pageText(page({
    title: 'Title', lead: 'Lead',
    sections: [{ heading: 'Head', blocks: [{ type: 'ul', items: ['Item'] }, { type: 'faq', items: [{ q: 'Ask', a: 'Answer' }] }] }],
  }));
  for (const s of ['Title', 'Lead', 'Head', 'Item', 'Ask', 'Answer']) assert.ok(t.includes(s), s);
});
test('validate: marker id with no question', () => {
  const errs = validateDrafts(data([withText('see [PRACTICE: Q9]', ['Q1'])]));
  assert.strictEqual(errs.length, 1);
  assert.match(errs[0], /marker "\[PRACTICE: Q9\]" has no question Q9/);
});
test('validate: marker id not in page questions', () => {
  const d = data(
    [withText('see [PRACTICE: Q2]', ['Q1']), page({ slug: 'b', questions: ['Q2'] })],
    [q('Q1'), q('Q2')],
  );
  const errs = validateDrafts(d);
  assert.strictEqual(errs.length, 1);
  assert.match(errs[0], /marker "\[PRACTICE: Q2\]" is not in the page's questions/);
});
test('validate: question used by no page', () => {
  assert.ok(has(data([page()], [q('Q7')]), 'Q7'));
});
test('validate: duplicate slug', () => {
  assert.ok(has(data([page({ slug: 'dup', questions: ['Q1'] }), page({ slug: 'dup' })]), 'dup'));
});
test('validate: bad status', () => {
  assert.ok(has(data([page({ status: 'bogus', questions: ['Q1'] })]), 'bogus'));
});
test('validate: near-miss markers', () => {
  assert.ok(has(data([withText('a [Practice: Q3] b')]), '[Practice: Q3]'));
  assert.ok(has(data([withText('a [PRACTICE:Q3] b')]), '[PRACTICE:Q3]'));
});
test('validate: marker in lead is rejected', () => {
  const errs = validateDrafts(data([page({ lead: 'hi [PRACTICE: Q1]', questions: ['Q1'] })]));
  assert.strictEqual(errs.length, 1);
  assert.match(errs[0], /^a: marker "\[PRACTICE: Q1\]" is not allowed in lead/);
});
test('validate: marker in a section heading is rejected', () => {
  const errs = validateDrafts(data([page({ sections: [{ heading: 'h [ATTORNEY: Q1]', blocks: [{ type: 'p', text: 'x' }] }], questions: ['Q1'] })]));
  assert.strictEqual(errs.length, 1);
  assert.match(errs[0], /^a: marker "\[ATTORNEY: Q1\]" is not allowed in sections\[0\]\.heading/);
});
test('validate: unknown copyKey', () => {
  const p = page({ questions: ['Q1'], sections: [{ heading: 'h', blocks: [{ type: 'faq', items: [{ q: 'x', copyKey: 'faq.nope' }] }] }] });
  assert.ok(has(data([p]), 'faq.nope'));
});
test('validate: unknown key in a copyKeys list', () => {
  const p = page({ questions: ['Q1'], sections: [{ heading: 'h', blocks: [{ type: 'ul', copyKeys: ['aftercare.i1', 'aftercare.nope'] }] }] });
  const errs = validateDrafts(data([p]));
  assert.strictEqual(errs.length, 1);
  assert.match(errs[0], /copyKey "aftercare\.nope" not found/);
});
test('validate: unknown tip key, and a tip under a key not in the list', () => {
  const p = page({ questions: ['Q1'], sections: [{ heading: 'h', blocks: [{ type: 'ul', copyKeys: ['aftercare.a3'], tips: { 'aftercare.a3': ['aftercare.a3nope'], 'aftercare.a5': ['aftercare.a5tip'] } }] }] });
  const errs = validateDrafts(data([p]));
  assert.strictEqual(errs.length, 2);
  assert.ok(errs.some((e) => e.includes('aftercare.a3nope')));
  assert.ok(errs.some((e) => e.includes('tips key "aftercare.a5" is not in the list')));
});
test('validate: known copyKeys list is clean', () => {
  const p = page({ questions: ['Q1'], sections: [{ heading: 'h', blocks: [{ type: 'ul', copyKeys: ['aftercare.a3'], tips: { 'aftercare.a3': ['aftercare.a3tip'] } }] }] });
  assert.deepStrictEqual(validateDrafts(data([p])), []);
});
test('validateDrafts(DRAFTS) is clean', () => {
  assert.deepStrictEqual(validateDrafts(DRAFTS), []);
});

const RULES = [
  /ortho-k/, /\bOD\b/, /opening soon/i, /\b\d{1,2}(:\d{2})?\s?(am|pm)\b/i,
  /\d+\s*%|success rate|most \w+|\bbest\b|\bfinest\b|\d[\d,]* patients/i,
  /1234 Ortho-K Vision Care/, /\bcolour|centre|favour/i,
];
test('copy rules hold over every draft page', () => {
  for (const p of DRAFTS.pages) {
    // The slug is a URL segment (lowercase, like /en/ortho-k/), not copy, so it is left out.
    const text = stripMarkers(pageText({ ...p, slug: '' })).replace(/\/[a-z0-9/-]+\//g, '');
    for (const r of RULES) assert.doesNotMatch(text, r, `${p.slug}: ${r}`);
  }
});
test('copy rules hold over every question', () => {
  // Questions render on their pages and on the index, so they follow the same rules.
  for (const qn of DRAFTS.questions) {
    for (const [field, value] of [['text', qn.text], ['forNow', qn.forNow]]) {
      const text = stripMarkers(value).replace(/\/[a-z0-9/-]+\//g, '');
      for (const r of RULES) assert.doesNotMatch(text, r, `${qn.id}.${field}: ${r}`);
    }
  }
});
test('copy rules catch banned phrases (positive control)', () => {
  for (const s of ['the best lens', 'most children', '90% of kids', 'ortho-k', 'Opening soon', 'open 9 am', 'colour']) {
    assert.ok(RULES.some((r) => r.test(s)), s);
  }
});

test('mostImportant picks the question on most pages; ties go to lowest', () => {
  const d = data([page({ slug: 'a', questions: ['Q1', 'Q2'] }), page({ slug: 'b', questions: ['Q2'] })], [q('Q1'), q('Q2')]);
  assert.strictEqual(mostImportant(d).id, 'Q2');
  const tie = data([page({ slug: 'a', questions: ['Q2'] }), page({ slug: 'b', questions: ['Q10'] })], [q('Q10'), q('Q2')]);
  assert.strictEqual(mostImportant(tie).id, 'Q2');
});

test('draftStaticPaths', () => {
  assert.deepStrictEqual(draftStaticPaths(false), []);
  const d = data([page({ slug: 'a' }), page({ slug: 'b' })]);
  assert.deepStrictEqual(draftStaticPaths(true, d), [
    { params: { draft: undefined } }, { params: { draft: 'a' } }, { params: { draft: 'b' } },
  ]);
});
test('draftPath', () => {
  assert.strictEqual(draftPath(), '/en/drafts/');
  assert.strictEqual(draftPath('faq'), '/en/drafts/faq/');
});
