import { test } from 'node:test';
import assert from 'node:assert';
import { createHash } from 'node:crypto';
import { isUnlocked, tryUnlock, normalize, sha256Hex, installGate, PASSPHRASE_SHA256 } from './gate.js';

// The real passphrase is never written in the repo (2026-12-02): the gate keeps only its SHA-256, so these
// tests check the mechanism with a stand-in word and its hash.
const sha = (s) => createHash('sha256').update(s).digest('hex');
const STAND_IN = sha('testvalue');

test('the gate stores a SHA-256 hex digest, not a word', () => {
  assert.match(PASSPHRASE_SHA256, /^[0-9a-f]{64}$/);
});

test('sha256Hex matches Node\'s SHA-256', async () => {
  assert.strictEqual(await sha256Hex('test value'), sha('test value'));
});

test('tryUnlock returns false for a wrong phrase and stays locked', async () => {
  localStorage.clear();
  assert.strictEqual(await tryUnlock('wrong phrase'), false);
  assert.strictEqual(await tryUnlock('wrong phrase', STAND_IN), false);
  assert.strictEqual(isUnlocked(), false);
});

test('tryUnlock returns true when the phrase hashes to the stored value, and remembers it', async () => {
  localStorage.clear();
  assert.strictEqual(await tryUnlock('testvalue', STAND_IN), true);
  assert.strictEqual(isUnlocked(), true);
});

test('tryUnlock is case-insensitive and ignores spaces', async () => {
  assert.strictEqual(normalize('  Test Value  '), 'testvalue');
  localStorage.clear();
  assert.strictEqual(await tryUnlock('  TEST value  ', STAND_IN), true);
});

test('the old passphrase no longer unlocks', async () => {
  localStorage.clear();
  assert.strictEqual(await tryUnlock('purplelantern'), false);
  assert.strictEqual(isUnlocked(), false);
});

test('the password screen has 44px controls and clears "Incorrect password." as soon as the text changes', async () => {
  localStorage.clear();
  document.body.innerHTML = '';
  installGate(document);
  const input = document.getElementById('review-gate-input');
  const error = document.getElementById('review-gate-error');
  assert.strictEqual(input.style.minHeight, '44px');
  assert.strictEqual(document.getElementById('review-gate-submit').style.minHeight, '44px');
  input.value = 'wrong phrase';
  document.getElementById('review-gate-submit').dispatchEvent(new Event('click', { bubbles: true }));
  for (let i = 0; i < 50 && error.style.display !== 'block'; i++) await new Promise((r) => setTimeout(r, 5));
  assert.strictEqual(error.style.display, 'block');
  input.value = 'wrong phras';
  input.dispatchEvent(new Event('input', { bubbles: true }));
  assert.strictEqual(error.style.display, 'none');
  document.body.innerHTML = '';
});

test('while locked, Nodding is hidden too (it draws itself above everything); unlocked, it shows', async () => {
  localStorage.clear();
  document.body.innerHTML = '';
  installGate(document);
  assert.ok(document.documentElement.classList.contains('review-locked'));
  assert.match(document.getElementById('review-gate-style').textContent, /html\.review-locked \[data-nodding\]\{display:none!important\}/);
  document.body.innerHTML = '';
  document.documentElement.classList.remove('review-locked');
  localStorage.setItem('1234-review-unlocked', 'true');
  installGate(document);
  assert.ok(!document.documentElement.classList.contains('review-locked'));
  localStorage.clear();
});
