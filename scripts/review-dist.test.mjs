// scripts/review-harden.mjs and scripts/review-dist-check.mjs: the review copy's pages are all noindex, nofollow and gated.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { hardenHtml, hardenDir, ROBOTS_TAG, GATE_TAG } from './review-harden.mjs';
import { checkReviewDist, pageProblems, robotsOk } from './review-dist-check.mjs';

function dir(files) {
  const d = mkdtempSync(join(tmpdir(), 'review-dist-'));
  for (const [f, body] of Object.entries(files)) {
    mkdirSync(join(d, f, '..'), { recursive: true });
    writeFileSync(join(d, f), body);
  }
  return d;
}

const GATED = '<!doctype html><html><head><meta name="robots" content="noindex, nofollow"><script type="module" src="/_review/site-review.js"></script></head><body>x</body></html>';

test('robots tag must say both noindex and nofollow', () => {
  assert.ok(robotsOk('<meta name="robots" content="noindex, nofollow">'));
  assert.ok(robotsOk("<meta content='nofollow,noindex' name='robots'>"));
  assert.ok(!robotsOk('<meta name="robots" content="noindex">'));
  assert.ok(!robotsOk('<meta name="description" content="noindex, nofollow">'));
  assert.ok(!robotsOk('<p>noindex, nofollow</p>'));
});

test('a page needs the gate loaded, not just mentioned; redirect pages need only the robots tag', () => {
  assert.deepEqual(pageProblems(GATED), []);
  assert.deepEqual(pageProblems('<meta name="robots" content="noindex, nofollow"><script type="module" src="/_review/gate-only.js"></script>'), []);
  assert.deepEqual(pageProblems('<meta name="robots" content="noindex, nofollow"><script type="module">import { installGate } from \'/_review/gate.js\'; installGate(document);</script>'), []);
  assert.deepEqual(pageProblems('<meta name="robots" content="noindex, nofollow"><p>see /_review/gate.js</p>'), ['no review gate']);
  assert.deepEqual(pageProblems('<meta name="robots" content="noindex"><script type="module" src="/_review/inject.js"></script>'), ['no noindex, nofollow robots tag']);
  assert.deepEqual(pageProblems('<p>bare</p>'), ['no noindex, nofollow robots tag', 'no review gate']);
  assert.deepEqual(pageProblems('<meta name="robots" content="noindex, nofollow"><meta http-equiv="refresh" content="0; url=/en/">'), []);
  assert.deepEqual(pageProblems('<meta http-equiv="refresh" content="0; url=/en/">'), ['no noindex, nofollow robots tag']);
});

test('hardening adds the robots tag and gate to a bare preview page', () => {
  const src = '<!-- @dsCard height=300 -->\n<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8"><title>x</title></head><body><header class="ui-header">h</header></body></html>';
  const out = hardenHtml(src);
  assert.ok(out.includes(`<head>${ROBOTS_TAG}`), out);
  assert.ok(out.includes(`${GATE_TAG}</body>`), out);
  assert.equal(out.match(/name="robots"/g).length, 1);
  assert.deepEqual(pageProblems(out), []);
});

test('hardening replaces an existing noindex tag and keeps an existing gate', () => {
  const src = '<html><head><meta name="viewport" content="x"><meta name="robots" content="noindex"></head><body><script type="module" src="/_review/inject.js"></script></body></html>';
  const out = hardenHtml(src);
  assert.equal(out, src.replace('<meta name="robots" content="noindex">', ROBOTS_TAG));
  assert.ok(!out.includes('gate-only'));
});

test('hardening is idempotent and copes with pages without head or body', () => {
  const once = hardenHtml('<p>fragment</p>');
  assert.deepEqual(pageProblems(once), []);
  assert.equal(hardenHtml(once), once);
  assert.deepEqual(pageProblems(hardenHtml('<html><p>x</p></html>')), []);
});

test('hardenDir rewrites every HTML file, including paths with spaces', () => {
  const d = dir({ 'A/preview/Hero block/preview.html': '<html><head></head><body>x</body></html>', 'index.html': '<html><head></head><body></body></html>', 'A/tokens.css': 'a{}' });
  assert.equal(hardenDir(d), 2);
  assert.deepEqual(checkReviewDist(d), { pages: 2, problems: [] });
  assert.equal(readFileSync(join(d, 'A/tokens.css'), 'utf8'), 'a{}');
});

test('checkReviewDist names each page that is not hidden', () => {
  const d = dir({ 'en/index.html': GATED, 'concepts/index.html': '<html><head></head><body></body></html>', '_review/comments.html': '<meta name="robots" content="noindex"><script type="module" src="/_review/comments-log.js"></script>' });
  const { pages, problems } = checkReviewDist(d);
  assert.equal(pages, 3);
  assert.deepEqual(problems.sort(), ['_review/comments.html: no noindex, nofollow robots tag', 'concepts/index.html: no noindex, nofollow robots tag', 'concepts/index.html: no review gate']);
});

test('CLI exits 1 on an unhidden page and 0 on a hidden dist', () => {
  const bad = spawnSync(process.execPath, ['scripts/review-dist-check.mjs', dir({ 'x.html': '<p>x</p>' })], { encoding: 'utf8' });
  assert.equal(bad.status, 1);
  assert.match(bad.stderr, /x\.html: no noindex, nofollow robots tag/);
  const good = spawnSync(process.execPath, ['scripts/review-dist-check.mjs', dir({ 'x.html': GATED })], { encoding: 'utf8' });
  assert.equal(good.status, 0, good.stderr);
  const empty = spawnSync(process.execPath, ['scripts/review-dist-check.mjs', dir({ 'a.css': 'x' })], { encoding: 'utf8' });
  assert.equal(empty.status, 1);
});
