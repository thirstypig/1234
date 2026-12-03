import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nextForYou } from './review-next.ts';

test('nextForYou: answer questions first, then approve pages, then nothing waiting', () => {
  assert.deepEqual(nextForYou(54, 33), { kind: 'answer', lead: 'Next for you:', action: 'answer 54 questions' });
  assert.deepEqual(nextForYou(1, null), { kind: 'answer', lead: 'Next for you:', action: 'answer 1 question' });
  assert.deepEqual(nextForYou(0, 33), { kind: 'approve', lead: 'Next for you:', action: 'approve 33 pages' });
  assert.deepEqual(nextForYou(0, 1), { kind: 'approve', lead: 'Next for you:', action: 'approve 1 page' });
  assert.deepEqual(nextForYou(0, 0), { kind: 'done', text: 'Nothing waiting — thank you.' });
});

test('nextForYou: no line when the data could not be read', () => {
  assert.equal(nextForYou(null, 3), null);
  assert.equal(nextForYou(null, null), null);
  assert.equal(nextForYou(0, null), null);
});
