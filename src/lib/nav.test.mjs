import { test } from 'node:test';
import assert from 'node:assert';
import { navGroups, footerColumns, directionsHref, soloLabel, WORDS } from './nav.ts';
import LIVE from '../content/nav.json' with { type: 'json' };
import REVIEW from '../content/review/nav.json' with { type: 'json' };

const keys = (gs) => gs.map((g) => [g.key, g.items.map((i) => i.key)]);

test('live menus hold only live pages', () => {
  assert.deepStrictEqual(keys(navGroups('en', false)), [
    ['orthoK', ['howItWorks']], ['eyeCare', ['eyeExams', 'eyeSurface']], ['about', ['drWoo', 'stories', 'community']], ['locations', ['contact']],
  ]);
});

test('the live menus in every language: Ortho-K and Locations are plain links ("Ortho-K", "Contact"), Learn is gone', () => {
  for (const lang of ['en', 'zh-hant', 'zh-hans']) {
    const gs = navGroups(lang, false);
    assert.deepStrictEqual(gs.map((g) => g.key), ['orthoK', 'eyeCare', 'about', 'locations']);
    const solo = gs.filter((g) => g.items.length === 1);
    assert.deepStrictEqual(solo.map((g) => [soloLabel(g), g.items[0].href]), [
      [WORDS[lang].groups.orthoK, `/${lang}/ortho-k/`], [WORDS[lang].items.contact, `/${lang}/contact/`],
    ]);
    for (const g of gs) for (const i of g.items) assert.doesNotMatch(i.href, /guides|eye-care-terms|faq|alhambra|walnut|first-visit|cost-insurance|lens-care|myopia|options/);
  }
});

test('live menu words hold no review-only label; every label exists in all three languages', () => {
  // Every word the live menus can show is in src/content/nav.json (in the live font subset); the draft, guide and
  // glossary labels are only in src/content/review/nav.json (outside it).
  const liveItems = new Set(navGroups('en', false).flatMap((g) => g.items.map((i) => i.key)));
  assert.deepStrictEqual(Object.keys(LIVE.en.items).sort(), [...liveItems].sort());
  for (const k of Object.keys(REVIEW.en.items)) assert.ok(!liveItems.has(k), k);
  assert.deepStrictEqual(Object.keys(REVIEW.en.groups), ['learn']);
  for (const words of [LIVE, REVIEW]) for (const lang of ['zh-hant', 'zh-hans']) {
    const shape = (o) => JSON.stringify(o, (k, v) => (typeof v === 'string' ? '' : v));
    assert.strictEqual(shape(words[lang]), shape(words.en), lang);
  }
});

test('the review copy adds the draft pages (English only), the guides and the glossary', () => {
  assert.deepStrictEqual(keys(navGroups('en', true)), [
    ['orthoK', ['howItWorks', 'options', 'firstVisit', 'cost', 'lensCare']],
    ['eyeCare', ['eyeExams', 'myopia', 'eyeSurface']],
    ['learn', ['faq', 'guides', 'terms']],
    ['about', ['drWoo', 'stories', 'community']],
    ['locations', ['alhambra', 'walnut', 'contact']],
  ]);
  assert.deepStrictEqual(keys(navGroups('zh-hant', true)), [
    ['orthoK', ['howItWorks']], ['eyeCare', ['eyeExams', 'eyeSurface']], ['learn', ['guides', 'terms']],
    ['about', ['drWoo', 'stories', 'community']], ['locations', ['contact']],
  ]);
  const learn = navGroups('zh-hans', true).find((g) => g.key === 'learn');
  assert.deepStrictEqual(learn.items.map((i) => i.href), ['/zh-hans/guides/', '/zh-hans/eye-care-terms/']);
});

test('footer columns split by what a parent is doing', () => {
  const f = footerColumns('en', true);
  assert.strictEqual(f.care.length, 8);
  assert.deepStrictEqual(f.learn.map((i) => i.key), ['faq', 'guides', 'terms', 'drWoo', 'stories', 'community']);
  assert.deepStrictEqual(footerColumns('en', false).learn.map((i) => i.key), ['drWoo', 'stories', 'community']);
  // The live column has no Learn items, so it is titled "About us"; the review copy keeps "Learn and about us".
  assert.strictEqual(footerColumns('en', false).learnTitle, 'About us');
  assert.strictEqual(footerColumns('zh-hant', false).learnTitle, WORDS['zh-hant'].groups.about);
  assert.strictEqual(f.learnTitle, 'Learn and about us');
});

test('directions links point at Google Maps with the address', () => {
  assert.match(directionsHref('1234 S. Garfield Ave., #105', 'Alhambra, CA 91801'), /^https:\/\/www\.google\.com\/maps\/dir\/\?api=1&destination=1234%20S\.%20Garfield/);
});
