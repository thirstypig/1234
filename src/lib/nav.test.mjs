import { test } from 'node:test';
import assert from 'node:assert';
import { navGroups, footerColumns, directionsHref } from './nav.ts';

const keys = (gs) => gs.map((g) => [g.key, g.items.map((i) => i.key)]);

test('live menus hold only live pages', () => {
  assert.deepStrictEqual(keys(navGroups('en', false)), [
    ['orthoK', ['howItWorks']], ['eyeCare', ['eyeExams', 'eyeSurface']], ['about', ['drWoo', 'stories', 'community']], ['locations', ['contact']],
  ]);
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
});

test('directions links point at Google Maps with the address', () => {
  assert.match(directionsHref('1234 S. Garfield Ave., #105', 'Alhambra, CA 91801'), /^https:\/\/www\.google\.com\/maps\/dir\/\?api=1&destination=1234%20S\.%20Garfield/);
});
