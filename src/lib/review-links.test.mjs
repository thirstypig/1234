import { test } from 'node:test';
import assert from 'node:assert/strict';
import { vipokLink, practiceQuestionIds, reviewTabItems, VIPOK_URL } from './review-links.ts';
import { DRAFTS } from './drafts.ts';

test('the VIPOK link exists only on the review copy (attorney review, N-7/N-28)', () => {
  assert.equal(vipokLink(false), null);
  assert.deepEqual(vipokLink(true), { href: 'https://www.vipok.com', label: 'VIPOK lenses' });
  assert.equal(VIPOK_URL, 'https://www.vipok.com');
});

test('practiceQuestionIds: the 55 questions with an answer box', () => {
  const ids = practiceQuestionIds();
  assert.equal(ids.length, 55);
  assert.deepEqual(ids, DRAFTS.questions.filter((q) => q.for === 'practice').map((q) => q.id));
});

test('reviewTabItems: null in production; questions, logos, home wording, the nine draft pages and the guides on the review copy', () => {
  assert.equal(reviewTabItems(false), null);
  const r = reviewTabItems(true);
  assert.equal(r.questions.href, '/en/questions/');
  assert.equal(r.questions.label, 'Questions for the practice');
  assert.equal(r.questions.ids.length, 55);
  assert.deepEqual(r.logos, { href: '/en/logo-options/', label: 'Logo options' });
  assert.equal(r.home.href, '/en/');
  assert.equal(r.home.label, 'Proposed simpler wording');
  assert.match(r.home.note, /^\d+ passages on Home/);
  assert.equal(r.pages.length, 9);
  assert.deepEqual(r.pages.map((p) => p.href), DRAFTS.pages.filter((p) => !p.guide).map((p) => `/en/${p.slug}/`));
  assert.deepEqual(r.guides, { href: '/en/guides/', label: 'Eye care guides', note: '24 drafted so far; two a month, each reviewed by Dr. Woo.' });
  assert.equal(r.log.href, '/_review/comments.html');
  assert.equal(r.log.label, 'Feedback log');
  assert.deepEqual([r.seoPlan.href, r.seoPlan.label], ['/_review/seo-plan.html', 'SEO plan and next steps']);
});
