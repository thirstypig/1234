// scripts/review/signin-gate.js: served as /_review/gate.js on the review copy (scripts/sync-review.mjs copies it over the
// old password screen). It only hides the page; Nodding's script unhides it once a reviewer is signed in.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Window } from 'happy-dom';
import { installGate, HIDE_RULE } from './signin-gate.js';
import { HIDE_STYLE } from '../review-harden.mjs';

test('hides the page until Nodding marks it unlocked, once however often it runs', () => {
  const { document } = new Window();
  installGate(document);
  installGate(document);
  const styles = document.querySelectorAll('style#nodding-signin-gate');
  assert.equal(styles.length, 1);
  assert.equal(styles[0].textContent, HIDE_RULE);
  assert.equal(HIDE_RULE, 'html:not([data-nodding-unlocked]) body{visibility:hidden!important}');
});

test('the rule the build puts in each page head is the same one', () => {
  assert.ok(HIDE_STYLE.includes(HIDE_RULE));
});

test('no password, hash or unlock key is left in the served screen', () => {
  const src = readFileSync(new URL('./signin-gate.js', import.meta.url), 'utf8');
  assert.doesNotMatch(src, /[0-9a-f]{64}|PASSPHRASE|password|1234-review-unlocked|crypto/i);
});

test('the build serves it as /_review/gate.js, in place of the old password screen', () => {
  const sync = readFileSync(new URL('../sync-review.mjs', import.meta.url), 'utf8');
  const copyOld = sync.indexOf('design/concepts/_review');
  const copyNew = sync.indexOf("'scripts/review/signin-gate.js', 'public/_review/gate.js'");
  assert.ok(copyNew > copyOld && copyOld >= 0, 'signin-gate.js must be copied after the old files');
});

test('the review assemble puts it back over the old screen after copying design/concepts/_review', () => {
  const sh = readFileSync(new URL('../assemble.sh', import.meta.url), 'utf8');
  const copyOld = sh.indexOf('cp design/concepts/_review/*.js dist/_review/');
  const copyNew = sh.indexOf('cp scripts/review/signin-gate.js dist/_review/gate.js');
  assert.ok(copyOld >= 0 && copyNew > copyOld, 'assemble.sh must copy signin-gate.js after the old files');
});
