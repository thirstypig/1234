import { test } from 'node:test';
import assert from 'node:assert';
import { readFileSync } from 'node:fs';
import {
  DRAFTS, validateChoices, splitMarkers, stripMarkers, pageText, validateDrafts, mostImportant, startHere,
  draftStaticPaths, draftPath, QUESTIONS_PATH, draftPathCollisions, draftNav, draftLocationHref, gapLabel,
  GUIDES_PATH, guideStaticPaths, guidesNav, guidePages, guideGroups, GUIDE_TRACKS,
  guidePath, guideLangPaths, guideIn, plannedLabel, validateGuideTranslations, TRANSLATIONS, GUIDE_WORDS,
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
// A question may quote live English copy word for word inside curly quotes (Q80 asks about the owner-approved Home
// hero, N-16): that quote is not new copy, so it is removed before the rules run. Only a quote that is a verbatim
// substring of a live copy string counts; the question's own words still follow every rule.
const liveStrings = (o) => (typeof o === 'string' ? [o] : Object.values(o ?? {}).flatMap(liveStrings));
const LIVE_EN_STRINGS = liveStrings(JSON.parse(readFileSync(new URL('../content/copy/en.json', import.meta.url), 'utf8')));
const withoutLiveQuotes = (t) => t.replace(/“([^”]+)”/g, (m, inner) => (inner.length >= 20 && LIVE_EN_STRINGS.some((s) => s.includes(inner)) ? '' : m));
test('copy rules hold over every question', () => {
  // Questions render on their pages and on the index, so they follow the same rules.
  for (const qn of DRAFTS.questions) {
    for (const [field, value] of [['text', qn.text], ['forNow', qn.forNow]]) {
      const text = withoutLiveQuotes(stripMarkers(value)).replace(/\/[a-z0-9/-]+\//g, '');
      for (const r of RULES) assert.doesNotMatch(text, r, `${qn.id}.${field}: ${r}`);
    }
  }
});
test('a quote of live copy is exempt only when it is word for word and long enough', () => {
  assert.equal(withoutLiveQuotes('says “for children with a family history of nearsightedness it is the best option for effective control.”'), 'says ');
  assert.match(withoutLiveQuotes('“the best lens on the market for every child”'), /best/);
  assert.match(withoutLiveQuotes('“best”'), /best/);
});
test('Q80 asks about the live Home hero, names the live pages and is used by no draft page', () => {
  const q80 = DRAFTS.questions.find((x) => x.id === 'Q80');
  assert.ok(q80);
  assert.equal(q80.for, 'practice');
  assert.deepEqual(q80.live.map((l) => l.href), ['/zh-hant/', '/zh-hans/', '/en/']);
  assert.ok(q80.text.includes('更是高效控制近视的最佳方案'));
  assert.ok(DRAFTS.pages.every((p) => !p.questions.includes('Q80')));
});
test('validate: a question with live pages counts as used; a bad live page is an error', () => {
  const live = (refs) => ({ ...q('Q2'), live: refs });
  assert.deepStrictEqual(validateDrafts(data([page({ questions: ['Q1'] })], [q('Q1'), live([{ href: '/zh-hant/', label: 'Home' }])])), []);
  assert.ok(has(data([page({ questions: ['Q1'] })], [q('Q1'), live([{ href: '/en/nope/', label: 'x' }])]), 'is not a live page'));
  assert.ok(has(data([page({ questions: ['Q1'] })], [q('Q1'), live([])]), 'at least one live page'));
});
test('copy rules catch banned phrases (positive control)', () => {
  for (const s of ['the best lens', 'most children', '90% of kids', 'ortho-k', 'Opening soon', 'open 9 am', 'colour']) {
    assert.ok(RULES.some((r) => r.test(s)), s);
  }
});

test('startHere: pages whose questions are all listed, in the order they are cleared; shared questions shown once', () => {
  const d = {
    ...data(
      [page({ slug: 'a', questions: ['Q3', 'Q1'] }), page({ slug: 'b', questions: ['Q1', 'Q4'] }), page({ slug: 'c', questions: ['Q2'] }), page({ slug: 'g', guide: true, questions: ['Q1'] })],
      [q('Q1'), q('Q2'), q('Q3'), q('Q4')],
    ),
    startHere: ['Q1', 'Q3', 'Q4'],
  };
  const s = startHere(d);
  assert.deepStrictEqual(s.questions.map((x) => x.id), ['Q1', 'Q3', 'Q4']);
  assert.deepStrictEqual(s.pages.map((e) => [e.page.slug, e.questions.map((x) => x.id), e.shared.map((x) => x.id)]), [['a', ['Q1', 'Q3'], []], ['b', ['Q4'], ['Q1']]]);
  assert.deepStrictEqual(startHere(data([page()])).pages, []);
});

test('the real startHere: twelve practice questions that clear Alhambra, cost, first visit and lens care', () => {
  const s = startHere(DRAFTS);
  assert.strictEqual(s.questions.length, 12);
  assert.ok(s.questions.every((x) => x.for === 'practice'));
  assert.deepStrictEqual(s.pages.map((e) => e.page.slug), ['alhambra', 'cost-insurance', 'first-visit', 'lens-care']);
});

test('validateDrafts checks startHere', () => {
  const qs = [q('Q1'), { ...q('Q2'), for: 'attorney' }];
  const base = data([page({ slug: 'a', questions: ['Q1', 'Q2'] })], qs);
  const errs = (startHere) => validateDrafts({ ...base, startHere }).filter((e) => e.startsWith('startHere'));
  assert.deepStrictEqual(errs(['Q9']), ['startHere: "Q9" is not a question', 'startHere: the questions clear no page; add the rest of a page\'s questions']);
  assert.ok(errs(['Q1', 'Q2']).includes("startHere: Q2 is for the attorney; Dr. Woo can't answer it"));
  assert.ok(errs(['Q1', 'Q1']).includes('startHere: a question is listed twice'));
  assert.deepStrictEqual(errs(undefined), []);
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
  assert.strictEqual(draftStaticPaths(true).length, DRAFTS.pages.filter((p) => !p.guide).length + 1);
  // Guides get their own route under /en/guides/.
  assert.deepStrictEqual(draftStaticPaths(true, data([page({ slug: 'a' }), page({ slug: 'g', batch: 3, guide: true, track: 'children' })])), [{ params: { draft: 'a' } }, { params: { draft: 'questions' } }]);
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
  const pages = DRAFTS.pages.filter((p) => !p.guide);
  assert.deepStrictEqual(nav.map((l) => l.href), pages.map((p) => `/en/${p.slug}/`));
  assert.deepStrictEqual(nav.map((l) => l.label), pages.map((p) => p.title));
  assert.ok(!nav.some((l) => l.href.startsWith(GUIDES_PATH)), 'guides have their own Review tab row');
  assert.ok(!nav.some((l) => l.href === QUESTIONS_PATH), 'the questions page has its own Review tab row');
});
test('draftLocationHref: the Visit headings link the draft location pages on the review copy only', () => {
  assert.strictEqual(draftLocationHref(false, 'alhambra'), undefined);
  assert.strictEqual(draftLocationHref(true, 'alhambra'), '/en/alhambra/');
  assert.strictEqual(draftLocationHref(true, 'walnut'), '/en/walnut/');
  assert.strictEqual(draftLocationHref(true, 'walnut', data([page({ slug: 'faq' })])), undefined);
});
test('gapLabel names the question topic and number', () => {
  const d = data([page()], [{ ...q('Q3'), topic: 'Cost' }]);
  assert.strictEqual(gapLabel('Q3', d), 'To confirm: Cost (question 3)');
  assert.strictEqual(gapLabel('Q1'), `To confirm: ${DRAFTS.questions[0].topic} (question 1)`);
});

// Eye care guides (2026-12-01): batch 3, at /en/guides/<slug>/, listed on /en/guides/.
test('guides: own routes, path, nav, and the batch-3 rule', () => {
  const g = page({ slug: 'g', batch: 3, guide: true, track: 'children', plannedDate: '2027-01-05', title: 'G' });
  const d = data([page({ slug: 'a' }), g]);
  assert.strictEqual(draftPath('g', d), '/en/guides/g/');
  assert.strictEqual(draftPath('a', d), '/en/a/');
  assert.deepStrictEqual(guideStaticPaths(false, d), []);
  assert.deepStrictEqual(guideStaticPaths(true, d), ['en', 'zh-hant', 'zh-hans'].flatMap((lang) => [{ params: { lang, guide: undefined } }, { params: { lang, guide: 'g' } }]));
  assert.strictEqual(guidePath('zh-hant', 'g'), '/zh-hant/guides/g/');
  assert.strictEqual(guidePath('zh-hans'), '/zh-hans/guides/');
  assert.deepStrictEqual(guideLangPaths('g'), { en: '/en/guides/g/', 'zh-hans': '/zh-hans/guides/g/', 'zh-hant': '/zh-hant/guides/g/' });
  assert.deepStrictEqual(guidesNav(true, d), { href: '/en/guides/', label: 'Eye care guides' });
  assert.strictEqual(guidesNav(false, d), null);
  assert.strictEqual(guidesNav(true, data([page({ slug: 'a' })])), null);
  assert.deepStrictEqual(guidePages(d).map((p) => p.slug), ['g']);
  // Grouped by track in GUIDE_TRACKS order; tracks with no guide are left out.
  const d2 = data([page({ slug: 'f', batch: 3, guide: true, track: 'family', plannedDate: '2027-02-01' }), page({ slug: 'g2', batch: 3, guide: true, track: 'children', plannedDate: '2026-12-20' }), g]);
  // Each track in plannedDate order, whatever the en.json order.
  assert.deepStrictEqual(guideGroups(d2).map((x) => [x.id, x.guides.map((p) => p.slug)]), [['children', ['g2', 'g']], ['family', ['f']]]);
  assert.deepStrictEqual(GUIDE_TRACKS.map((t) => t.title), ['Ortho-K', 'Children’s vision', 'Family eye health']);
  assert.ok(validateDrafts(data([page({ slug: 'x', batch: 3, guide: true })])).some((e) => e.includes('needs a track')));
  assert.ok(validateDrafts(data([page({ slug: 'x', batch: 3, guide: true, track: 'news' })])).some((e) => e.includes('needs a track')));
  assert.ok(validateDrafts(data([page({ slug: 'x', track: 'children' })])).some((e) => e.includes('only guides have a track')));
  assert.ok(validateDrafts(data([page({ slug: 'x', batch: 3 })])).some((e) => e.includes('only guides, are batch 3')));
  assert.ok(validateDrafts(data([page({ slug: 'x', guide: true })])).some((e) => e.includes('only guides, are batch 3')));
  assert.ok(validateDrafts(data([page({ slug: 'guides' })])).some((e) => e.includes('reserved for the guides index')));
  // The live January guide is a guide and validates.
  assert.ok(DRAFTS.pages.some((p) => p.guide && p.slug === 'how-often-eye-exams'));
});
test('links blocks: only live English pages or the Call section; labels take no markers', () => {
  const withLinks = (items) => data([page({ slug: 'a', sections: [{ heading: 'h', blocks: [{ type: 'links', items }] }] })], []);
  assert.deepStrictEqual(validateDrafts(withLinks([{ href: '/en/ortho-k/eye-exams/', label: 'Exams' }, { href: '/en/contact/#call', label: 'Book' }])), []);
  assert.ok(validateDrafts(withLinks([{ href: '/en/faq/', label: 'FAQ' }])).some((e) => e.includes('not a live English page')));
  assert.ok(validateDrafts(withLinks([{ href: '/en/', label: 'Home [PRACTICE: Q1]' }])).some((e) => e.includes('not allowed in')));
});
test('byline: markers allowed and checked', () => {
  const d = (byline, questions) => ({ pages: [page({ slug: 'a', byline, questions })], questions: [{ id: 'Q1', topic: 't', text: 'x', for: 'practice', forNow: 'n' }], documents: [] });
  assert.deepStrictEqual(validateDrafts(d('Reviewed on [PRACTICE: Q1]', ['Q1'])), []);
  assert.ok(validateDrafts(d('Reviewed on [PRACTICE: Q1]', [])).some((e) => e.includes('not in the page')));
});

// Chinese guides and planned dates (2026-12-01).
test('plannedLabel: localized, from the ISO date', () => {
  assert.strictEqual(plannedLabel('2027-01-05', 'en'), 'Planned for January 5, 2027');
  assert.strictEqual(plannedLabel('2027-01-05', 'zh-hant'), '預計發布：2027年1月5日');
  assert.strictEqual(plannedLabel('2027-12-20', 'zh-hans'), '预计发布：2027年12月20日');
  assert.strictEqual(GUIDE_WORDS.en.status, 'Draft · not published yet · up for review');
  assert.strictEqual(GUIDE_WORDS['zh-hant'].status, '草稿・尚未發布・待審閱');
  assert.strictEqual(GUIDE_WORDS['zh-hans'].status, '草稿・尚未发布・待审阅');
});
test('guides need an ISO plannedDate; other drafts may not have one', () => {
  assert.ok(has(data([page({ slug: 'x', batch: 3, guide: true, track: 'children' })]), 'needs a plannedDate'));
  assert.ok(has(data([page({ slug: 'x', batch: 3, guide: true, track: 'children', plannedDate: 'Jan 5' })]), 'needs a plannedDate'));
  assert.ok(has(data([page({ slug: 'x', plannedDate: '2027-01-05' })]), 'only guides have a plannedDate'));
});
test('translations: every guide in both Chinese scripts, same shape and markers, links to that language', () => {
  const g = page({ slug: 'g', batch: 3, guide: true, track: 'children', plannedDate: '2027-01-05', questions: ['Q1'],
    sections: [{ heading: 'h', blocks: [{ type: 'p', text: 'a [PRACTICE: Q1]' }, { type: 'links', items: [{ href: '/en/', label: 'Home' }] }] }] });
  const tr = (lang, over = {}) => ({ slug: 'g', title: 'T', metaTitle: 'M', description: 'D', lead: 'L',
    sections: [{ heading: 'h', blocks: [{ type: 'p', text: '甲 [PRACTICE: Q1]' }, { type: 'links', items: [{ href: `/${lang}/`, label: '首頁' }] }] }], ...over });
  const d = data([g]);
  assert.deepStrictEqual(validateGuideTranslations(d, { 'zh-hant': [tr('zh-hant')], 'zh-hans': [tr('zh-hans')] }), []);
  assert.ok(validateGuideTranslations(d, { 'zh-hant': [tr('zh-hant')], 'zh-hans': [] }).some((e) => e.includes('no zh-hans translation')));
  const noMarker = tr('zh-hans', { sections: [{ heading: 'h', blocks: [{ type: 'p', text: '甲' }, { type: 'links', items: [{ href: '/zh-hans/', label: '首页' }] }] }] });
  assert.ok(validateGuideTranslations(d, { 'zh-hant': [tr('zh-hant')], 'zh-hans': [noMarker] }).some((e) => e.includes('markers differ')));
  const extraBlock = tr('zh-hans', { sections: [{ heading: 'h', blocks: [{ type: 'p', text: '甲 [PRACTICE: Q1]' }, { type: 'p', text: '乙' }] }] });
  assert.ok(validateGuideTranslations(d, { 'zh-hant': [tr('zh-hant')], 'zh-hans': [extraBlock] }).some((e) => e.includes('differ from the English')));
  assert.ok(validateGuideTranslations(d, { 'zh-hant': [tr('zh-hant')], 'zh-hans': [tr('en')] }).some((e) => e.includes('not a live zh-hans page')));
  assert.ok(validateGuideTranslations(d, { 'zh-hant': [tr('zh-hant'), { ...tr('zh-hant'), slug: 'ghost' }], 'zh-hans': [tr('zh-hans')] }).some((e) => e.includes('has no English guide')));
  assert.ok(validateGuideTranslations(d, { 'zh-hant': [tr('zh-hant', { lead: 'L [PRACTICE: Q1]' })], 'zh-hans': [tr('zh-hans')] }).some((e) => e.includes('not allowed in lead')));
});
test('the real guides have both translations and guideIn merges them', () => {
  for (const g of DRAFTS.pages.filter((p) => p.guide)) {
    for (const lang of ['zh-hant', 'zh-hans']) {
      const t = guideIn(g.slug, lang);
      assert.ok(t && t.title !== g.title && t.track === g.track && t.plannedDate === g.plannedDate, `${g.slug} ${lang}`);
    }
  }
  assert.strictEqual(guideIn('how-often-eye-exams', 'en').title, 'How often should my child get an eye exam?');
  assert.strictEqual(guideIn('how-often-eye-exams', 'en').plannedDate, '2027-01-05');
  assert.strictEqual(TRANSLATIONS['zh-hant'].length, DRAFTS.pages.filter((p) => p.guide).length);
});

test('validateChoices: practice only, 2–6 options, one recommended with a why, no reserved characters', () => {
  const q = (choices, extra = {}) => ({ id: 'Q1', topic: 't', text: 't', for: 'practice', forNow: 'n', choices, ...extra });
  const ok = [{ ask: 'A?', options: [{ label: 'x', recommended: true }, { label: 'y' }], why: 'Because.' }];
  assert.deepEqual(validateChoices(q(ok)), []);
  assert.deepEqual(validateChoices(q(undefined)), []);
  assert.match(validateChoices(q(ok, { for: 'attorney' })).join(), /Dr. Woo's questions only/);
  assert.match(validateChoices(q([{ ask: 'A?', options: [{ label: 'x', recommended: true }, { label: 'y' }] }])).join(), /no "why"/);
  assert.match(validateChoices(q([{ ask: 'A?', options: [{ label: 'x', recommended: true }, { label: 'y', recommended: true }], why: 'w' }])).join(), /more than one/);
  assert.match(validateChoices(q([{ ask: 'A?', options: [{ label: 'x' }] }])).join(), /2 to 6/);
  assert.match(validateChoices(q([{ ask: 'A → B', options: [{ label: 'x' }, { label: 'y' }] }])).join(), /without "→"/);
  assert.match(validateChoices(q([{ ask: 'A?', options: [{ label: 'x' }, { label: 'x' }] }])).join(), /twice/);
  assert.match(validateChoices(q([{ ask: 'A?', options: [{ label: 'x' }, { label: 'y' }], why: 'w' }])).join(), /recommends nothing/);
  assert.deepEqual(validateChoices(q([{ ask: 'A?', multi: true, options: [{ label: 'x' }, { label: 'y' }] }])), []);
  assert.match(validateChoices(q([{ ask: 'A?', multi: true, options: [{ label: 'x', recommended: true }, { label: 'y' }], why: 'w' }])).join(), /pick-all-that-apply/);
  assert.match(validateChoices(q([{ ask: 'A?', multi: 'yes', options: [{ label: 'x' }, { label: 'y' }] }])).join(), /"multi" is true/);
});
