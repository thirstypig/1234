import { test } from 'node:test';
import assert from 'node:assert/strict';
import { vipokLink, practiceQuestionIds, reviewTabItems, VIPOK_URL } from './review-links.ts';
import { DRAFTS } from './drafts.ts';

test('the VIPOK link exists only on the review copy (attorney review, N-7/N-28)', () => {
  assert.equal(vipokLink(false), null);
  assert.deepEqual(vipokLink(true), { href: 'https://www.vipok.com', label: 'VIPOK lenses' });
  assert.equal(VIPOK_URL, 'https://www.vipok.com');
});

test('practiceQuestionIds: the 24 questions with an answer box', () => {
  const ids = practiceQuestionIds();
  assert.equal(ids.length, 24);
  assert.deepEqual(ids, DRAFTS.questions.filter((q) => q.for === 'practice').map((q) => q.id));
});

test('reviewTabItems: null in production; questions, logos, home wording and the nine draft pages on the review copy', () => {
  assert.equal(reviewTabItems(false), null);
  const r = reviewTabItems(true);
  assert.equal(r.questions.href, '/en/questions/');
  assert.equal(r.questions.label, 'Questions for the practice');
  assert.equal(r.questions.ids.length, 24);
  assert.deepEqual(r.logos, { href: '/en/logo-options/', label: 'Logo options' });
  assert.deepEqual(r.home, { href: '/en/', label: 'New homepage wording', note: 'The hero at the top of the home page is a proposed rewrite.' });
  assert.equal(r.pages.length, 9);
  assert.deepEqual(r.pages.map((p) => p.href), DRAFTS.pages.map((p) => `/en/${p.slug}/`));
  assert.equal(r.log.href, '/_review/comments.html');
  assert.equal(r.log.label, 'Feedback log');
});
