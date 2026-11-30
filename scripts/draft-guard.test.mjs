import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { findDraftLeaks, draftSlugs } from './draft-guard.mjs';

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

test('slugs come from src/content/drafts/en.json', () => {
  const slugs = draftSlugs();
  assert.ok(slugs.includes('faq') && slugs.includes('alhambra'), slugs.join(','));
});

test('a draft page at its real address is a leak', () => {
  const leaks = findDraftLeaks(dist({ 'en/alhambra/index.html': '<p>x</p>' }));
  assert.equal(leaks.length, 1);
  assert.match(leaks[0], /en\/alhambra\/index\.html: draft page/);
});

test('the questions page is a leak', () => {
  const leaks = findDraftLeaks(dist({ 'en/questions/index.html': '<p>x</p>' }));
  assert.equal(leaks.length, 1);
  assert.match(leaks[0], /en\/questions\/index\.html: draft page/);
});

test('live pages whose path starts like a slug are not leaks', () => {
  // ortho-k-vs-options is a draft slug; /en/ortho-k/ is a live page.
  assert.deepEqual(findDraftLeaks(dist({ 'en/ortho-k/index.html': '<a href="/en/ortho-k/eye-exams/">x</a>' })), []);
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

test('a nav link to /en/faq/ is a leak', () => {
  const leaks = findDraftLeaks(dist({ 'en/index.html': '<nav><a href="/en/about/">About</a><a href="/en/faq/">FAQ</a></nav>' }));
  assert.equal(leaks.length, 1);
  assert.match(leaks[0], /en\/index\.html: link to a draft page/);
});

test('absolute and anchored links to draft pages are leaks', () => {
  for (const html of ['<a href="https://www.1234orthok.com/en/walnut/">x</a>', "<a href='/en/questions/#Q3'>x</a>", '<a href="/en/dr-woo">x</a>']) {
    const leaks = findDraftLeaks(dist({ 'en/about/index.html': html }));
    assert.equal(leaks.length, 1, html);
  }
});

test('a "to confirm" highlight is a leak', () => {
  const leaks = findDraftLeaks(dist({ 'en/about/index.html': '<p>Ask us <span data-draft-gap="Q3">to confirm</span></p>' }));
  assert.equal(leaks.length, 1);
  assert.match(leaks[0], /en\/about\/index\.html: "to confirm" highlight/);
});

test('the questions page\'s answer-form script in a shared bundle is a leak', () => {
  const leaks = findDraftLeaks(dist({ '_astro/Base.abc123.js': 'const p="en/questions/answers";fetch(p)' }));
  assert.equal(leaks.length, 1);
  assert.match(leaks[0], /_astro\/Base\.abc123\.js: answer-form script/);
});

test('a draft URL in the sitemap is a leak', () => {
  for (const loc of ['https://www.1234orthok.com/en/faq/', 'https://www.1234orthok.com/en/questions/']) {
    const leaks = findDraftLeaks(dist({ 'sitemap.xml': `<loc>${loc}</loc>` }));
    assert.equal(leaks.length, 1, loc);
    assert.match(leaks[0], /sitemap\.xml: draft URL in sitemap/);
  }
});

test('markers and highlights are caught in non-HTML text files too', () => {
  for (const [file, body] of [['assets/app.js', 'var q="[ATTORNEY: Q4]";'], ['data/x.json', '{"a":"[PRACTICE: Q1]"}'], ['_astro/x.css', '[data-draft-gap]{color:red}']]) {
    const leaks = findDraftLeaks(dist({ [file]: body }));
    assert.equal(leaks.length, 1, file);
    assert.ok(leaks[0].includes(file), leaks[0]);
  }
});

test('CLI exits 1 and names the file on a leaky dist', () => {
  const r = spawnSync(process.execPath, ['scripts/draft-guard.mjs', dist({ 'en/faq/index.html': '<p>x</p>' })], { encoding: 'utf8' });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /en\/faq\/index\.html/);
});

test('CLI exits 0 with no output on a clean dist', () => {
  const r = spawnSync(process.execPath, ['scripts/draft-guard.mjs', dist({})], { encoding: 'utf8' });
  assert.equal(r.status, 0);
  assert.equal(r.stdout + r.stderr, '');
});
