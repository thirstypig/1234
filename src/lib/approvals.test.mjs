import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  REGISTRY, APPROVERS, approvableItem, knownQuestion, approverAllowed, itemKeyFor, parseApprovalsDoc, answeredIds,
  questionsLeft, leftLabel, approvableItems, NOT_A_SIGNATURE,
  todoView, questionRowLabel, moreLabel, TODO_MAX,
} from './approvals.ts';
import { DRAFTS } from './drafts.ts';

test('approvableItem: only real draft and guide keys', () => {
  assert.equal(approvableItem('draft:faq')?.title, DRAFTS.pages.find((p) => p.slug === 'faq').title);
  assert.equal(approvableItem('guide:ortho-k-age')?.kind, 'guide');
  for (const k of ['draft:nope', 'guide:faq', 'proposal:home-hero', 'plan:seo-plan', 'note:eye-care-terms', 'DRAFT:faq', '', null, 3, `draft:${'a'.repeat(90)}`]) {
    assert.equal(approvableItem(k), null, String(k));
  }
});

test('every draft page and guide has its key in the registry', () => {
  for (const p of DRAFTS.pages) assert.ok(approvableItem(itemKeyFor(p)), p.slug);
  assert.equal(approvableItems().length, DRAFTS.pages.length);
});

test('knownQuestion and approverAllowed', () => {
  assert.equal(knownQuestion('Q30')?.id, 'Q30');
  for (const q of ['Q0', 'q30', 'Q30 ', 'Q', '', undefined]) assert.equal(knownQuestion(q), null);
  assert.deepEqual(APPROVERS, ['Dr. Woo']);
  assert.ok(approverAllowed('Dr. Woo'));
  for (const n of ['dr. woo', 'Dr. Woo ', 'James', '', null]) assert.equal(approverAllowed(n), false);
});

test('answeredIds merges the answers thread with James\'s marks; questionsLeft keeps page order', () => {
  const comments = [{ text: 'Q1 · Age\nSeven.', createdAt: '2026-12-01T00:00:00Z' }, { text: 'A note', createdAt: '2026-12-01T00:00:00Z' }];
  const set = answeredIds(comments, { Q3: { at: '2026-12-01T00:00:00Z' } });
  assert.deepEqual([...set].sort(), ['Q1', 'Q3']);
  assert.deepEqual(questionsLeft({ questions: ['Q1', 'Q2', 'Q3', 'Q4'] }, set), ['Q2', 'Q4']);
  assert.deepEqual(questionsLeft({}, set), []);
});

test('parseApprovalsDoc never throws and drops malformed entries', () => {
  for (const v of [null, 'x', [], { comments: [] }]) assert.deepEqual(parseApprovalsDoc(v), { approvals: {}, answered: {}, events: [] });
  const doc = parseApprovalsDoc({
    approvals: { 'draft:faq': { approver: 'Dr. Woo', approvedAt: '2026-12-02T10:00:00Z', title: 'x' }, 'draft:bad': { approver: 1 } },
    answered: { Q1: { at: 'x', note: 'phone' }, Q2: 'yes' },
    events: [{ type: 'approved', key: 'draft:faq', at: 'x' }, 7],
  });
  assert.deepEqual(doc.approvals, { 'draft:faq': { approver: 'Dr. Woo', approvedAt: '2026-12-02T10:00:00Z' } });
  assert.deepEqual(doc.answered, { Q1: { at: 'x', note: 'phone' } });
  assert.equal(doc.events.length, 1);
});

test('labels and counts', () => {
  assert.equal(leftLabel(1), 'Answer 1 question to approve');
  assert.equal(leftLabel(3), 'Answer 3 questions to approve');
  assert.equal(REGISTRY.items.length, 38);
});

test('the banner\'s question rows: "Question 4: <topic>", at most six, then "+N more on the questions page"', () => {
  const q4 = REGISTRY.questions.find((q) => q.id === 'Q4');
  assert.equal(questionRowLabel('Q4'), `Question 4: ${q4.topic}`);
  assert.equal(questionRowLabel('Q9999'), 'Question 9999');
  for (const q of REGISTRY.questions) assert.ok(q.topic.length > 0 && q.topic.length <= 70, `${q.id} has a short topic`);
  assert.equal(TODO_MAX, 6);
  assert.deepEqual(todoView(['Q2', 'Q3']), { shown: ['Q2', 'Q3'], more: 0 });
  const nine = ['Q1', 'Q2', 'Q3', 'Q4', 'Q5', 'Q6', 'Q7', 'Q8', 'Q9'];
  assert.deepEqual(todoView(nine), { shown: nine.slice(0, 6), more: 3 });
  assert.deepEqual(todoView(nine.slice(0, 6)), { shown: nine.slice(0, 6), more: 0 });
  assert.deepEqual(todoView([]), { shown: [], more: 0 });
  assert.equal(moreLabel(3), '+3 more on the questions page');
});
