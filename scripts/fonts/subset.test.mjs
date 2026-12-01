import { test } from 'node:test';
import assert from 'node:assert';
import { readFileSync, statSync } from 'node:fs';
import * as fontkit from 'fontkit';
import { isChinese, siteChars } from './chars.mjs';

const FONT = 'src/assets/fonts/chiron-goround-tc.woff2';
const font = fontkit.create(readFileSync(FONT));
// The review copy's subset (2026-12-01): every character, including the review-only drafts and Chinese guides.
const REVIEW_FONT = 'src/assets/fonts/chiron-goround-tc-review.woff2';
const reviewFont = fontkit.create(readFileSync(REVIEW_FONT));

test('the Chinese font subset has every Chinese character the site uses (run `npm run fonts` if not)', () => {
  const missing = [...siteChars()].filter((c) => isChinese(c) && !font.hasGlyphForCodePoint(c.codePointAt(0)));
  assert.deepStrictEqual(missing, [], `missing from ${FONT}: ${missing.join('')}`);
});

test('the review subset has every Chinese character the review copy uses, drafts and guides included (run `npm run fonts` if not)', () => {
  const missing = [...siteChars('.', { review: true })].filter((c) => isChinese(c) && !reviewFont.hasGlyphForCodePoint(c.codePointAt(0)));
  assert.deepStrictEqual(missing, [], `missing from ${REVIEW_FONT}: ${missing.join('')}`);
});

test('the live subset leaves out review-only text: the Chinese guides are in the review subset only', () => {
  const live = siteChars();
  const review = siteChars('.', { review: true });
  const reviewOnly = [...review].filter((c) => isChinese(c) && !live.has(c));
  assert.ok(reviewOnly.length > 0, 'expected the Chinese guides to add characters the live site does not use');
  const inLive = reviewOnly.filter((c) => font.hasGlyphForCodePoint(c.codePointAt(0)));
  assert.deepStrictEqual(inLive, [], `the live font carries review-only characters: ${inLive.join('')}`);
});

// The live font stays under 1 MB (the next test). The review font carries 24 guides' worth of extra characters
// and only reviewers load it, so it gets a looser ceiling (1,029 KB with 24 guides, 2026-12-01).
test('both subsets keep the weight axis; the review subset stays under 1.5 MB', () => {
  for (const [name, f] of [[FONT, font], [REVIEW_FONT, reviewFont]]) {
    assert.ok(f.variationAxes.wght && 'gvar' in f.directory.tables, name);
  }
  assert.ok(statSync(REVIEW_FONT).size < 1.5 * 1024 * 1024, `${REVIEW_FONT}: ${statSync(REVIEW_FONT).size} bytes`);
});

test('the subset keeps the weight axis and its glyph variations (else bold renders as regular)', () => {
  const w = font.variationAxes.wght;
  assert.ok(w && w.min <= 400 && w.max >= 700, JSON.stringify(font.variationAxes));
  assert.ok('gvar' in font.directory.tables, 'gvar table missing: every weight would draw the same outlines');
});

test('the subset stays small (it replaced 2.4–5.5 MB of Google Fonts slices per Chinese page)', () => {
  assert.ok(statSync(FONT).size < 1024 * 1024, `${statSync(FONT).size} bytes`);
});

test('no page loads Chiron GoRound TC from Google Fonts any more', () => {
  for (const f of ['src/layouts/BaseLayout.astro', 'src/pages/404.astro']) {
    assert.doesNotMatch(readFileSync(f, 'utf8'), /Chiron\+GoRound/, f);
  }
});
