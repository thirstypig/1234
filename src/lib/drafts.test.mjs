import { test } from 'node:test';
import assert from 'node:assert';
import {
  DRAFTS, splitMarkers, stripMarkers, pageText, validateDrafts, mostImportant,
  draftStaticPaths, draftPath, QUESTIONS_PATH, draftPathCollisions, draftNav, draftHeaderNav, parentDraftNav, draftLocationHref, PARENT_DRAFTS, gapLabel,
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
  /1234 Eye Care Clinic/, /\bcolour|centre|favour/i,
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

test('draftStaticPaths: one route per page plus the questions page, none in production', () => {
  assert.deepStrictEqual(draftStaticPaths(false), []);
  const d = data([page({ slug: 'a' }), page({ slug: 'b' })]);
  assert.deepStrictEqual(draftStaticPaths(true, d), [
    { params: { draft: 'a' } }, { params: { draft: 'b' } }, { params: { draft: 'questions' } },
  ]);
  assert.strictEqual(draftStaticPaths(true).length, DRAFTS.pages.length + 1);
});
test('draftPath and QUESTIONS_PATH are real English URLs', () => {
  assert.strictEqual(draftPath('faq'), '/en/faq/');
  assert.strictEqual(QUESTIONS_PATH, '/en/questions/');
});
test('no draft slug (or the questions page) lands on a live page URL', () => {
  assert.deepStrictEqual(draftPathCollisions(DRAFTS), []);
});
test('draftPathCollisions catches a live page and the reserved questions slug (positive control)', () => {
  const errs = draftPathCollisions(data([page({ slug: 'about' }), page({ slug: 'privacy' }), page({ slug: 'questions' })]));
  assert.ok(errs.some((e) => e.startsWith('about: /en/about/')), errs.join('; '));
  assert.ok(errs.some((e) => e.startsWith('privacy: /en/privacy/')), errs.join('; '));
  assert.ok(errs.some((e) => e.includes('reserved for the questions page')), errs.join('; '));
  assert.ok(has(data([page({ slug: 'contact', questions: ['Q1'] })]), '/en/contact/ is already a live page'));
});
test('validate: marker in an FAQ question is rejected', () => {
  const p = page({ questions: ['Q1'], sections: [{ heading: 'h', blocks: [{ type: 'faq', items: [{ q: 'Ask [PRACTICE: Q1]', a: 'x' }] }] }] });
  const errs = validateDrafts(data([p]));
  assert.strictEqual(errs.length, 1);
  assert.match(errs[0], /is not allowed in sections\[0\]\.blocks\[0\]\.items\[0\]\.q/);
});
test('draftNav: every draft page in en.json order (the Review tab), empty in production', () => {
  assert.deepStrictEqual(draftNav(false), []);
  const nav = draftNav(true);
  assert.deepStrictEqual(nav.map((l) => l.href), DRAFTS.pages.map((p) => `/en/${p.slug}/`));
  assert.deepStrictEqual(nav.map((l) => l.label), DRAFTS.pages.map((p) => p.title));
  assert.ok(!nav.some((l) => l.href === QUESTIONS_PATH), 'the questions page has its own Review tab row');
});
test('parentDraftNav: the footer\'s "For parents" drafts in the agreed order, no location or Dr. Woo pages', () => {
  assert.deepStrictEqual(parentDraftNav(false), []);
  assert.deepStrictEqual(parentDraftNav(true).map((l) => l.label), [
    'Parent questions', 'Your first visit', 'Cost and insurance', 'Caring for Ortho-K lenses', 'Nearsightedness in children', 'Ortho-K and other options',
  ]);
  assert.deepStrictEqual(parentDraftNav(true).map((l) => l.href), PARENT_DRAFTS.map((s) => `/en/${s}/`));
  for (const s of PARENT_DRAFTS) assert.ok(DRAFTS.pages.some((p) => p.slug === s), `${s} is a draft page`);
  // A page that went live (its draft deleted) drops out instead of linking to a 404.
  assert.deepStrictEqual(parentDraftNav(true, data([page({ slug: 'faq', title: 'FAQ' })])), [{ href: '/en/faq/', label: 'FAQ' }]);
});
test('draftLocationHref: the Visit headings link the draft location pages on the review copy only', () => {
  assert.strictEqual(draftLocationHref(false, 'alhambra'), undefined);
  assert.strictEqual(draftLocationHref(true, 'alhambra'), '/en/alhambra/');
  assert.strictEqual(draftLocationHref(true, 'walnut'), '/en/walnut/');
  assert.strictEqual(draftLocationHref(true, 'walnut', data([page({ slug: 'faq' })])), undefined);
});
test('draftHeaderNav: FAQ link on the review copy only', () => {
  assert.deepStrictEqual(draftHeaderNav(false), []);
  assert.deepStrictEqual(draftHeaderNav(true), [{ href: '/en/faq/', label: 'FAQ' }]);
  assert.deepStrictEqual(draftHeaderNav(true, data([page({ slug: 'x' })])), []);
});
test('gapLabel names the question topic and number', () => {
  const d = data([page()], [{ ...q('Q3'), topic: 'Cost' }]);
  assert.strictEqual(gapLabel('Q3', d), 'To confirm: Cost (question 3)');
  assert.strictEqual(gapLabel('Q1'), `To confirm: ${DRAFTS.questions[0].topic} (question 1)`);
});
