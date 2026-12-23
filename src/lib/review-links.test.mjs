import { test } from 'node:test';
import assert from 'node:assert/strict';
import { vipokLink, VIPOK_URL } from './review-links.ts';

test('the VIPOK link exists only on the review copy (attorney review, N-7/N-28)', () => {
  assert.equal(vipokLink(false), null);
  assert.deepEqual(vipokLink(true), { href: 'https://www.vipok.com', label: 'VIPOK lenses' });
  assert.equal(VIPOK_URL, 'https://www.vipok.com');
});
