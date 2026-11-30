import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { findDraftLeaks } from './draft-guard.mjs';

function dist(files) {
  const dir = mkdtempSync(join(tmpdir(), 'draft-guard-'));
  const all = { 'en/index.html': '<p>Welcome to the clinic.</p>', 'sitemap.xml': '<loc>https://www.1234orthok.com/en/about/</loc>', ...files };
  for (const [f, body] of Object.entries(all)) {
    mkdirSync(join(dir, f, '..'), { recursive: true });
    writeFileSync(join(dir, f), body);
  }
  return dir;
}

test('a clean dist has no leaks', () => {
  assert.deepEqual(findDraftLeaks(dist({})), []);
});

test('a draft page is a leak', () => {
  const leaks = findDraftLeaks(dist({ 'en/drafts/index.html': '<p>x</p>' }));
  assert.equal(leaks.length, 1);
  assert.match(leaks[0], /en\/drafts\/index\.html/);
});

test('a practice question marker is a leak', () => {
  const leaks = findDraftLeaks(dist({ 'en/about/index.html': '<p>[PRACTICE: Q1]</p>' }));
  assert.equal(leaks.length, 1);
  assert.match(leaks[0], /en\/about\/index\.html/);
});

test('an attorney question marker is a leak', () => {
  const leaks = findDraftLeaks(dist({ 'en/about/index.html': '<p>[ATTORNEY: Q4]</p>' }));
  assert.equal(leaks.length, 1);
  assert.match(leaks[0], /en\/about\/index\.html/);
});

test('a link to a draft page is a leak', () => {
  const leaks = findDraftLeaks(dist({ 'en/index.html': '<a href="/en/drafts/faq/">FAQ</a>' }));
  assert.equal(leaks.length, 1);
  assert.match(leaks[0], /en\/index\.html/);
});

test('a draft URL in the sitemap is a leak', () => {
  const leaks = findDraftLeaks(dist({ 'sitemap.xml': '<loc>https://www.1234orthok.com/en/drafts/faq/</loc>' }));
  assert.equal(leaks.length, 1);
  assert.match(leaks[0], /sitemap\.xml/);
});

test('markers are caught in non-HTML text files too', () => {
  for (const [file, body] of [['assets/app.js', 'var q="[ATTORNEY: Q4]";'], ['data/x.json', '{"a":"[PRACTICE: Q1]"}']]) {
    const leaks = findDraftLeaks(dist({ [file]: body }));
    assert.equal(leaks.length, 1, file);
    assert.ok(leaks[0].includes(file), leaks[0]);
  }
});

test('CLI exits 1 and names the file on a leaky dist', () => {
  const r = spawnSync(process.execPath, ['scripts/draft-guard.mjs', dist({ 'en/drafts/index.html': '<p>x</p>' })], { encoding: 'utf8' });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /en\/drafts\/index\.html/);
});

test('CLI exits 0 with no output on a clean dist', () => {
  const r = spawnSync(process.execPath, ['scripts/draft-guard.mjs', dist({})], { encoding: 'utf8' });
  assert.equal(r.status, 0);
  assert.equal(r.stdout + r.stderr, '');
});
