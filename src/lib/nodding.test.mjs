import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NODDING_SCRIPT, NODDING_SITE, bannerWords, itemStates, latestAnswers, releasedIds, siteRelease } from './nodding.ts';
import { DRAFTS } from './drafts.ts';
import { itemKeyFor } from './approvals.ts';

const at = (d) => `2026-12-${d}T18:00:00.000Z`;
const by = { name: 'Dr. Woo', email: 'x@example.com' };

test('the review copy loads Nodding for this site', () => {
  assert.equal(NODDING_SCRIPT, 'https://nodding.pasadenaworks.com/v1/nodding.js');
  assert.equal(NODDING_SITE, 'ortho-1234');
});

test('latestAnswers: the newest answer per question from anyone, keyed by the registry id', () => {
  assert.deepEqual(latestAnswers([
    { slug: 'q3', answers: [{ comment: 'Old', created_at: at('01') }, { comment: ' New ', created_at: at('03') }, { comment: 'Middle', created_at: at('02') }] },
    { slug: 'q4', answers: [] },
    { slug: 'q5', answers: [{ comment: null, created_at: at('01') }] },
  ]), { Q3: { text: 'New', at: at('03') }, Q5: { text: '', at: at('01') } });
});

test('releasedIds: the questions Nodding lists, answered or not, by registry id', () => {
  assert.deepEqual(releasedIds([{ slug: 'q3' }, { slug: 'q80' }]), new Set(['Q3', 'Q80']));
});

test('itemStates: Nodding items are matched to approval keys by their English page', () => {
  const items = DRAFTS.pages.map((p) => ({ title: p.title, page: p.guide ? `/en/guides/${p.slug}/` : `/en/${p.slug}/`, status: { state: 'needs_review', flags: [] }, history: [] }));
  items[0].status = { state: 'approved', approval: { created_at: at('02'), author: by }, flags: [] };
  const states = itemStates([...items, { title: 'Other', page: '/en/nowhere/', status: { state: 'approved', flags: [] }, history: [] }]);
  assert.deepEqual(new Set(Object.keys(states)), new Set(DRAFTS.pages.map(itemKeyFor)));
  assert.equal(states[itemKeyFor(DRAFTS.pages[0])].state, 'approved');
});

test('bannerWords: each state in plain words', () => {
  const w = (status, history = []) => bannerWords({ status: { flags: [], ...status }, history }, 'UTC');
  assert.deepEqual(w({ state: 'needs_review' }), { state: 'needs-review', title: 'Not published — needs review', detail: '' });
  // This site sends no page versions, so "changed" shouldn't happen; if it does, it needs another look.
  assert.equal(w({ state: 'changed' }).state, 'needs-review');
  assert.deepEqual(w({ state: 'changes' }, [{ action: 'changes', created_at: at('04'), author: by }]), { state: 'needs-review', title: 'Changes asked for', detail: 'by Dr. Woo, December 4, 2026' });
  const approval = { created_at: at('02'), author: by };
  assert.deepEqual(w({ state: 'approved', approval }), { state: 'approved', title: '✓ Approved — OK to post', detail: 'by Dr. Woo, December 2, 2026' });
  assert.deepEqual(w({ state: 'posted', approval, posted: { created_at: at('05'), author: { name: 'James', email: null } } }), { state: 'posted', title: '✓ Posted (December 5, 2026)', detail: 'Approved by Dr. Woo, December 2, 2026' });
  // Someone added without a name is shown by email, as in Nodding's own panel.
  assert.match(w({ state: 'approved', approval: { created_at: at('02'), author: { name: null, email: 'a@example.com' } } }).detail, /^by a@example\.com,/);
});

test('the version line names the version and the last pull request, and copes without git', () => {
  const git = (subject) => (a) => (a.startsWith('rev-parse') ? 'abc1234\n' : a.endsWith('%s') ? `${subject}\n` : '2026-12-30T14:00:00-08:00\n');
  const updated = '2026-12-30T14:00:00-08:00';
  assert.deepEqual(siteRelease(git('Review: a change (#101)')), { release: 'Version 1.0 · Build 101', updated });
  assert.deepEqual(siteRelease(git('Merge pull request #100 from x/y')), { release: 'Version 1.0 · Build 100', updated });
  assert.deepEqual(siteRelease(git('Fix Q3 and #12 wording')), { release: 'Version 1.0 · Build abc1234', updated });
  assert.deepEqual(siteRelease(() => { throw new Error('no git'); }), { release: 'Version 1.0', updated: '' });
});
