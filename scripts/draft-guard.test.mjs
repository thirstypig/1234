import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { findDraftLeaks, draftSlugs, proposalData, guideStatusStrings, GUIDE_STATUS_EN, WORKER_NAME } from './draft-guard.mjs';
import { GUIDE_WORDS } from '../src/lib/drafts.ts';
import { COMMENTS_API } from '../src/lib/review-api.ts';
import { readFileSync } from 'node:fs';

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

// Eye care guides (2026-12-01): the index, each guide, links to them and sitemap entries.
test('the guides index, a guide, a link to either and a sitemap entry are leaks', () => {
  assert.deepEqual(findDraftLeaks(dist({ 'en/guides/index.html': '<p>x</p>' })), ['en/guides/index.html: draft page']);
  assert.deepEqual(findDraftLeaks(dist({ 'en/guides/how-often-eye-exams/index.html': '<p>x</p>' })), ['en/guides/how-often-eye-exams/index.html: draft page']);
  assert.deepEqual(findDraftLeaks(dist({ 'en/about/index.html': '<a href="/en/guides/">Eye care guides</a>' })), ['en/about/index.html: link to a draft page']);
  assert.deepEqual(findDraftLeaks(dist({ 'en/about/index.html': '<a href="/en/guides/how-often-eye-exams/">x</a>' })), ['en/about/index.html: link to a draft page']);
  assert.deepEqual(findDraftLeaks(dist({ 'sitemap.xml': '<loc>https://www.1234orthok.com/en/guides/how-often-eye-exams/</loc>' })), ['sitemap.xml: draft URL in sitemap']);
});

test('the Chinese guides, links to them and sitemap entries are leaks; live Chinese pages are not', () => {
  for (const l of ['zh-hant', 'zh-hans']) {
    assert.deepEqual(findDraftLeaks(dist({ [`${l}/guides/index.html`]: '<p>x</p>' })), [`${l}/guides/index.html: draft page`]);
    assert.deepEqual(findDraftLeaks(dist({ [`${l}/guides/how-often-eye-exams/index.html`]: '<p>x</p>' })), [`${l}/guides/how-often-eye-exams/index.html: draft page`]);
    assert.deepEqual(findDraftLeaks(dist({ [`${l}/about/index.html`]: `<a href="/${l}/guides/">x</a>` })), [`${l}/about/index.html: link to a draft page`]);
    assert.deepEqual(findDraftLeaks(dist({ 'sitemap.xml': `<loc>https://www.1234orthok.com/${l}/guides/how-often-eye-exams/</loc>` })), ['sitemap.xml: draft URL in sitemap']);
    assert.deepEqual(findDraftLeaks(dist({ [`${l}/about/index.html`]: `<a href="/${l}/ortho-k/eye-exams/">x</a>` })), []);
  }
  // The nine draft pages have no Chinese versions, so /zh-hant/faq/ is not a draft URL.
  assert.deepEqual(findDraftLeaks(dist({ 'zh-hant/about/index.html': '<a href="/zh-hant/contact/">x</a>' })), []);
});

test('the review font, or a reference to it, is a leak; the live font is not', () => {
  assert.deepEqual(findDraftLeaks(dist({ '_astro/chiron-goround-tc-review.Ab12.woff2': 'x' })), ['_astro/chiron-goround-tc-review.Ab12.woff2: review font']);
  assert.deepEqual(findDraftLeaks(dist({ '_astro/t.css': "@font-face{src:url(/_astro/chiron-goround-tc-review.Ab12.woff2)}" })), ['_astro/t.css: review font reference']);
  assert.deepEqual(findDraftLeaks(dist({ '_astro/chiron-goround-tc.Ab12.woff2': 'x', '_astro/t.css': "@font-face{src:url(/_astro/chiron-goround-tc.Ab12.woff2)}" })), []);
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

// Review-copy proposals (src/content/proposals/en.json): the proposed Home hero and the logo options.
const PROPOSALS = JSON.parse(readFileSync(new URL('../src/content/proposals/en.json', import.meta.url), 'utf8'));
const LIVE = JSON.parse(readFileSync(new URL('../src/content/copy/en.json', import.meta.url), 'utf8'));

test('proposal strings and the logo page slug come from src/content/proposals/en.json', () => {
  const p = proposalData();
  assert.deepEqual(p.slugs, ['logo-options']);
  for (const s of Object.values(PROPOSALS.hero)) assert.ok(p.strings.includes(s), s);
  assert.ok(p.strings.includes(PROPOSALS.logos.lead));
  // Generic short labels and file names are not searched for as copy.
  assert.ok(!p.strings.includes('Wordmark') && !p.strings.some((s) => s.endsWith('.svg')));
});

test('the live Home copy is not mistaken for proposal copy', () => {
  const html = Object.values(LIVE.home).map((s) => `<p>${s}</p>`).join('');
  assert.deepEqual(findDraftLeaks(dist({ 'en/index.html': html })), []);
});

test('each proposed hero line in a live page is a leak', () => {
  for (const s of Object.values(PROPOSALS.hero)) {
    const leaks = findDraftLeaks(dist({ 'en/index.html': `<h1>${s}</h1>` }));
    assert.equal(leaks.length, 1, s);
    assert.match(leaks[0], /en\/index\.html: proposal copy/);
  }
});

test('proposal copy is caught HTML-escaped and in scripts', () => {
  const p = { slugs: ['logo-options'], strings: ['Kids’ glasses & "play" <time>'] };
  const leaks = findDraftLeaks(dist({ 'en/index.html': '<p>Kids’ glasses &amp; &quot;play&quot; &lt;time&gt;</p>', '_astro/x.js': 'x=`Kids’ glasses & "play" <time>`' }), undefined, p);
  assert.deepEqual(leaks.map((l) => l.split(':')[0]).sort(), ['_astro/x.js', 'en/index.html'], leaks.join('\n'));
});

test('the logo options page, links to it and its sitemap entry are leaks', () => {
  const page = findDraftLeaks(dist({ 'en/logo-options/index.html': '<p>x</p>' }));
  assert.deepEqual(page, ['en/logo-options/index.html: proposal page']);
  const link = findDraftLeaks(dist({ 'en/about/index.html': '<ul><li><a href="/en/logo-options/">Logo options</a></li></ul>' }));
  assert.deepEqual(link, ['en/about/index.html: link to a proposal page']);
  const map = findDraftLeaks(dist({ 'sitemap.xml': '<loc>https://www.1234orthok.com/en/logo-options/</loc>' }));
  assert.deepEqual(map, ['sitemap.xml: proposal URL in sitemap']);
});

test('a proposal art file, or a page that loads one, is a leak', () => {
  const file = findDraftLeaks(dist({ '_astro/logo-option-b.BMnUqVUL.svg': '<svg/>' }));
  assert.deepEqual(file, ['_astro/logo-option-b.BMnUqVUL.svg: proposal art file']);
  const ref = findDraftLeaks(dist({ 'en/index.html': '<img src="/_astro/logo-option-a.x1.svg" alt="">' }));
  assert.deepEqual(ref, ['en/index.html: proposal art reference']);
  // The live header logo and the sign-photo badge are not proposals.
  assert.deepEqual(findDraftLeaks(dist({ '_astro/1234orthok-com-051.abc.webp': 'x', '_astro/logo-sign.C_dQTbJb.webp': 'x' })), []);
});

// The footer's VIPOK link and the Review tab (2026-11-30). The footer itself is live (2026-12-01).
test('the live footer\'s markup is not a leak', () => {
  assert.deepEqual(findDraftLeaks(dist({ 'en/about/index.html': '<footer class="ui-footer c-rf"><div data-rf-col="practice"><a href="/en/about/">About</a></div></footer>' })), []);
});

test('a VIPOK link, in any form, is a leak', () => {
  for (const html of ['<a href="https://www.vipok.com" target="_blank" rel="noopener">VIPOK lenses</a>', "<a href='http://vipok.com/lenses'>x</a>", '<a href="https://WWW.VIPOK.COM">x</a>']) {
    assert.deepEqual(findDraftLeaks(dist({ 'en/index.html': html })), ['en/index.html: VIPOK link'], html);
  }
  // The VIPOK name and logo on How it works are live and fine.
  assert.deepEqual(findDraftLeaks(dist({ 'en/ortho-k/index.html': '<img src="/_astro/vipok.abc.webp" alt="VIPOK">' })), []);
});

test('the Review tab, its title, its script or its script file is a leak', () => {
  for (const html of ['<div class="c-rt" data-review-tab lang="en"></div>', '<h2>For Dr. Woo to review</h2>', '<script type="module" src="/_astro/ReviewTab.astro_astro_type_script_index_0_lang.x.js"></script>']) {
    assert.deepEqual(findDraftLeaks(dist({ 'en/index.html': html })), ['en/index.html: Review tab'], html);
  }
  assert.deepEqual(findDraftLeaks(dist({ '_astro/review-tab-client.CGWPExEn.js': 'x' })), ['_astro/review-tab-client.CGWPExEn.js: Review tab script']);
  assert.deepEqual(findDraftLeaks(dist({ '_astro/ReviewTab.astro_astro_type_script_index_0_lang.DIMDwi7r.js': 'x' })), ['_astro/ReviewTab.astro_astro_type_script_index_0_lang.DIMDwi7r.js: Review tab script']);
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

// The review overlay's files and the feedback log (2026-12-01).
test('any review overlay file, including the feedback log page, is a leak', () => {
  const leaks = findDraftLeaks(dist({ '_review/comments.html': '<h1>Feedback log</h1>', '_review/site-review.js': 'x', 'en/index.html': '<p>ok</p>' }));
  assert.deepEqual(leaks.sort(), ['_review/comments.html: review overlay file', '_review/site-review.js: review overlay file']);
});

test('a link to the feedback log or the Worker listing is a leak', () => {
  for (const html of ['<a href="/_review/comments.html">Feedback log</a>', '<script>fetch("https://w.dev/comments/all?concept=C-site")</script>']) {
    assert.deepEqual(findDraftLeaks(dist({ 'en/index.html': html })), ['en/index.html: feedback log link'], html);
  }
});

// The SEO plan page for Dr. Woo (2026-12-01): its file is under _review/ (caught above); a link to it is a leak too.
test('the SEO plan page and any link to it are leaks', () => {
  assert.deepEqual(findDraftLeaks(dist({ '_review/seo-plan.html': '<h1>SEO plan and next steps</h1>' })), ['_review/seo-plan.html: review overlay file']);
  assert.deepEqual(findDraftLeaks(dist({ 'en/index.html': '<a href="/_review/seo-plan.html">SEO plan</a>' })), ['en/index.html: SEO plan link']);
});

// Proposed guide drawings (2026-12-01) are proposal art too: the file or any reference to it is a leak.
test('a proposed guide drawing file or reference is a leak', () => {
  assert.deepEqual(findDraftLeaks(dist({ '_astro/guide-art-eye-rubbing.Ab12.svg': '<svg/>' })), ['_astro/guide-art-eye-rubbing.Ab12.svg: proposal art file']);
  assert.deepEqual(findDraftLeaks(dist({ 'en/index.html': '<img src="/_astro/guide-art-faq.Cd34.svg">' })), ['en/index.html: proposal art reference']);
});

// The review copy's navigation and glossary (2026-12-01, N-30/N-31).
test('the glossary page, links to it and its sitemap entries are leaks, in every language', () => {
  for (const lang of ['en', 'zh-hant', 'zh-hans']) {
    assert.deepStrictEqual(findDraftLeaks(dist({ [`${lang}/eye-care-terms/index.html`]: '<p>x</p>' })), [`${lang}/eye-care-terms/index.html: glossary page`]);
    assert.deepStrictEqual(findDraftLeaks(dist({ [`${lang}/index.html`]: `<a href="/${lang}/eye-care-terms/#glaucoma">x</a>` })), [`${lang}/index.html: link to the glossary`]);
  }
  assert.deepStrictEqual(findDraftLeaks(dist({ 'sitemap.xml': '<loc>https://www.1234orthok.com/zh-hans/eye-care-terms/</loc>' })), ['sitemap.xml: glossary URL in sitemap']);
});

test('the term pop-up script is a leak; the live header and footer (approved 2026-12-01) are not', () => {
  assert.deepStrictEqual(findDraftLeaks(dist({ '_astro/glossary-client.abc.js': 'x' })), ['_astro/glossary-client.abc.js: glossary script']);
  assert.deepStrictEqual(findDraftLeaks(dist({ '_astro/x.js': 'document.querySelector("[data-glossary]")' })), ['_astro/x.js: glossary pop-ups']);
  assert.deepStrictEqual(findDraftLeaks(dist({ 'en/index.html': '<div class="c-term-pop">x</div>' })), ['en/index.html: glossary pop-ups']);
  // The live header (five groups, live pages only) and a page that merely mentions "eye care" are fine.
  const live = '<header class="ui-header"><nav class="ui-nav c-sn-nav"><a href="/en/ortho-k/" data-sn-group="orthoK">Ortho-K</a>'
    + '<div class="c-sn-g" data-sn-group="eyeCare"><ul class="c-sn-drop"><li><a href="/en/ortho-k/eye-exams/">Children’s eye exams</a></li></ul></div>'
    + '<a href="/en/contact/" data-sn-group="locations">Contact</a></nav><a data-cta="book" href="tel:+16262825388">Book</a></header><p>eye care terms</p>';
  assert.deepStrictEqual(findDraftLeaks(dist({ 'en/index.html': live })), []);
  // The same header with any review-only item (Learn: guides, glossary; a draft page) is a leak.
  assert.deepStrictEqual(findDraftLeaks(dist({ 'en/index.html': live.replace('</nav>', '<a href="/en/guides/">Eye care guides</a></nav>') })), ['en/index.html: link to a draft page']);
  assert.deepStrictEqual(findDraftLeaks(dist({ 'zh-hant/index.html': '<nav><a href="/zh-hant/guides/">護眼指南</a></nav>' })), ['zh-hant/index.html: link to a draft page']);
  assert.deepStrictEqual(findDraftLeaks(dist({ 'en/index.html': live.replace('</nav>', '<a href="/en/eye-care-terms/">Eye care terms</a></nav>') })), ['en/index.html: link to the glossary']);
  assert.deepStrictEqual(findDraftLeaks(dist({ 'en/index.html': live.replace('</nav>', '<a href="/en/first-visit/">Your first visit</a></nav>') })), ['en/index.html: link to a draft page']);
});

// The review copy's own wiring (2026-12-02): robots meta, /_review/ references, proposed-wording marks,
// the guides' status banner and the comments Worker's host.
test('a robots meta tag in a live page is a leak, in any form', () => {
  for (const html of [
    '<meta name="robots" content="noindex">',
    '<meta name="robots" content="noindex, nofollow" />',
    "<meta content='noindex' name='robots'>",
    '<META NAME=ROBOTS CONTENT=NOINDEX>',
    '<meta name="googlebot" content="noindex">',
  ]) {
    assert.deepEqual(findDraftLeaks(dist({ 'en/index.html': `<head>${html}</head>` })), ['en/index.html: robots meta tag'], html);
  }
  assert.deepEqual(findDraftLeaks(dist({ 'about.html': '<meta name="robots" content="noindex">' })), ['about.html: robots meta tag']);
});

test('robots.txt, the live 404 page\'s noindex and other meta tags are not leaks', () => {
  assert.deepEqual(findDraftLeaks(dist({
    'robots.txt': 'User-agent: *\nAllow: /\n\nSitemap: https://www.1234orthok.com/sitemap.xml\n',
    '404.html': '<meta name="robots" content="noindex">',
    'en/about/index.html': '<meta name="description" content="Robots and noindex are words."><meta property="og:title" content="x">',
  })), []);
  // Only the top-level 404 page is allowed.
  assert.deepEqual(findDraftLeaks(dist({ 'en/404.html': '<meta name="robots" content="noindex">' })), ['en/404.html: robots meta tag']);
});

test('any reference to /_review/ is a leak', () => {
  for (const html of ['<script type="module" src="/_review/site-review.js"></script>', '<script type="module" src="/_review/gate-only.js"></script>', '<script>import("/_review/gate.js")</script>']) {
    assert.deepEqual(findDraftLeaks(dist({ 'en/index.html': html })), ['en/index.html: review overlay reference'], html);
  }
  assert.deepEqual(findDraftLeaks(dist({ '_astro/x.js': 'const s="https://1234.pasadenaworks.com/_review/inject.js"' })), ['_astro/x.js: review overlay reference']);
  // A feedback log or SEO plan link is reported once, under its own name; anything else alongside it still counts.
  assert.deepEqual(findDraftLeaks(dist({ 'en/index.html': '<a href="/_review/comments.html">x</a>' })), ['en/index.html: feedback log link']);
  assert.deepEqual(findDraftLeaks(dist({ 'en/index.html': '<a href="/_review/seo-plan.html">x</a><script src="/_review/site-review.js"></script>' })), ['en/index.html: SEO plan link', 'en/index.html: review overlay reference']);
  // The word "review" alone, or a path that merely ends in _review, is fine.
  assert.deepEqual(findDraftLeaks(dist({ 'en/index.html': '<p>Our review process</p><img src="/_astro/peer_review.png">' })), []);
});

test('the proposed-wording marks are leaks', () => {
  for (const html of ['<p class="c-proposed">x</p>', '<p data-proposed>x</p>', '<script type="application/json" id="proposed-texts">[]</script>']) {
    assert.deepEqual(findDraftLeaks(dist({ 'en/index.html': html })), ['en/index.html: proposed-wording marks'], html);
  }
  assert.deepEqual(findDraftLeaks(dist({ '_astro/s.css': '.c-proposed{box-shadow:inset 3px 0 0 #6B46C1}' })), ['_astro/s.css: proposed-wording marks']);
  // The review header's proposal logo class is a different name (caught by its art file and reference rules).
  assert.deepEqual(findDraftLeaks(dist({ 'en/index.html': '<p class="c-proposal-intro">x</p>' })), []);
});

// The proposal marking (2026-12-02, ProposedMarks.astro / ProposalTag.astro): planted leaks of every class and attribute.
test('the PROPOSAL tag, dashed frame, proposed areas and link squares are leaks', () => {
  const planted = [
    '<a class="ui-brand c-brand-logo c-proposal-area" data-proposal-area="logo" href="/en/"><img alt="x"></a>',
    '<span class="c-proposal-frame" aria-hidden="true"></span>',
    '<span data-proposal-frame></span>',
    '<span class="c-proposal-tag">PROPOSAL</span>',
    '<span data-proposal-tag>提案</span>',
    '<figure data-proposal-area="drawing"></figure>',
    '<span class="c-proposal-sr"> (proposed logo)</span>',
    '<a href="/en/contact/" data-proposal-link>Alhambra</a>',
    '<a href="#" data-proposal-link="large">x</a>',
    '<span class="c-proposal-square" aria-hidden="true"></span>',
    '<li data-proposal-run="2">x</li>',
    '<li data-proposal-member>x</li>',
  ];
  for (const html of planted) {
    assert.deepEqual(findDraftLeaks(dist({ 'en/index.html': html })), ['en/index.html: proposal tag or frame'], html);
  }
  // In a stylesheet or script too (the CSS is inline on the review copy; a bundled copy would be a leak).
  assert.deepEqual(findDraftLeaks(dist({ '_astro/s.css': '.c-proposal-tag{background:#FFD60A}' })), ['_astro/s.css: proposal tag or frame']);
  assert.deepEqual(findDraftLeaks(dist({ '_astro/p.js': 'e.className="c-proposal-frame"' })), ['_astro/p.js: proposal tag or frame']);
  // The live header logo rule (site.css) and similar names stay allowed.
  for (const ok of ['.c-brand-logo img.c-proposal-logo{width:224px}', '<p class="c-proposal-tagline">x</p>', '<p data-proposal-areas>x</p>']) {
    assert.deepEqual(findDraftLeaks(dist({ '_astro/t.css': ok })), [], ok);
  }
});

test('guide status strings come from the guide words, in all three languages', () => {
  assert.ok(GUIDE_WORDS.en.status.startsWith(GUIDE_STATUS_EN), GUIDE_WORDS.en.status);
  assert.deepEqual(guideStatusStrings(), [GUIDE_STATUS_EN, '草稿・尚未發布', '草稿・尚未发布']);
  for (const s of guideStatusStrings().slice(1)) assert.ok([GUIDE_WORDS['zh-hant'].status, GUIDE_WORDS['zh-hans'].status].some((w) => w.startsWith(s)), s);
});

test('the guide status banner, in any language, is a leak', () => {
  for (const [lang, s] of [['en', GUIDE_WORDS.en.status], ['zh-hant', GUIDE_WORDS['zh-hant'].status], ['zh-hans', GUIDE_WORDS['zh-hans'].status]]) {
    const leaks = findDraftLeaks(dist({ [`${lang}/about/index.html`]: `<p class="c-guide-status">${s}</p>` }));
    assert.equal(leaks.length, 1, s);
    assert.match(leaks[0], new RegExp(`^${lang}/about/index\\.html: guide status banner`));
  }
  assert.deepEqual(findDraftLeaks(dist({ '_astro/x.js': 'x="Draft · not published yet"' })), ['_astro/x.js: guide status banner ("Draft · not published yet")']);
  // "Draft" or "published" on their own are fine.
  assert.deepEqual(findDraftLeaks(dist({ 'en/about/index.html': '<p>Draft notices were published.</p>' })), []);
});

test('the comments Worker host is a leak anywhere, /booking included (the booking form is not built while it is off)', () => {
  assert.ok(new URL(COMMENTS_API).hostname.startsWith(`${WORKER_NAME}.`), COMMENTS_API);
  assert.match(readFileSync(new URL('../workers/comments/wrangler.toml', import.meta.url), 'utf8'), new RegExp(`name = "${WORKER_NAME}"`));
  assert.deepEqual(findDraftLeaks(dist({ '_astro/answers.js': `fetch("${COMMENTS_API}/comments")` })), ['_astro/answers.js: comments Worker']);
  assert.deepEqual(findDraftLeaks(dist({ 'en/index.html': '<link rel="preconnect" href="https://1234-review-comments.example.workers.dev">' })), ['en/index.html: comments Worker']);
  // The old live exception is gone: the booking script's <Worker>/booking URL fails too, in a page or a bundle.
  const booking = `<script>fetch(\`${COMMENTS_API}/booking\`,{method:\`POST\`})</script>`;
  assert.deepEqual(findDraftLeaks(dist({ 'en/contact/index.html': booking })), ['en/contact/index.html: comments Worker']);
  assert.deepEqual(findDraftLeaks(dist({ '_astro/Page.astro_astro_type_script_index_0_lang.abc.js': `const A="${COMMENTS_API}";fetch(\`\${A}/booking\`)` })), ['_astro/Page.astro_astro_type_script_index_0_lang.abc.js: comments Worker']);
  assert.deepEqual(findDraftLeaks(dist({ 'en/contact/index.html': `<script>fetch("${COMMENTS_API}/bookings-admin")</script>` })), ['en/contact/index.html: comments Worker']);
  // A page that merely says "booking" is fine.
  assert.deepEqual(findDraftLeaks(dist({ 'en/contact/index.html': '<p>Call for booking.</p>' })), []);
});

// Approvals (2026-12-02): the status banner, its button, its script and the Worker's /approvals route.
test('the approval banner, its button and its words are leaks, in HTML and in scripts', () => {
  for (const html of [
    '<div class="c-approval" data-approval-banner data-approval-item="draft:faq"></div>',
    '<span data-approval-status>x</span>',
    '<button type="button">Approve for publishing</button>',
    '<p>Not published — needs review</p>',
    '<p>✓ Approved — OK to post</p>',
  ]) {
    assert.deepEqual(findDraftLeaks(dist({ 'en/about/index.html': html })), ['en/about/index.html: approval banner'], html);
  }
  assert.deepEqual(findDraftLeaks(dist({ '_astro/page.js': 'const u="https://example.test/approvals";' })), ['_astro/page.js: approval banner']);
  assert.deepEqual(findDraftLeaks(dist({ '_astro/page.js': 'fetch(x+"/approvals/undo")' })), ['_astro/page.js: approval banner']);
  assert.deepEqual(findDraftLeaks(dist({ '_astro/page.js': 'import("./approvals-client.Bx1.js")' })), ['_astro/page.js: approval banner']);
});

test('the approval banner\'s script file is a leak', () => {
  for (const f of ['_astro/approvals-client.Bx12abc.js', '_astro/StatusBanner.astro_astro_type_script_index_0_lang.D3x.js']) {
    assert.deepEqual(findDraftLeaks(dist({ [f]: 'x' })), [`${f}: approvals script`]);
  }
});

test('ordinary live words near "approval" are not leaks', () => {
  assert.deepEqual(findDraftLeaks(dist({ 'en/about/index.html': '<p>FDA approved lenses. Insurance approvals vary. Published 2026.</p><a href="/en/approvalsfaq">x</a>' })), []);
});

test('the answer form\'s CSS in the live build is a leak (a scoped style past the 4 KB inline limit)', () => {
  const leaks = findDraftLeaks(dist({ 'en/index.html': '<p>ok</p>', '_astro/_draft_.abc.css': '.c-answer-box[data-astro-cid-x]{display:block}' }));
  assert.ok(leaks.some((l) => l.includes('_astro/_draft_.abc.css: answer form CSS')), leaks.join('; '));
  assert.deepEqual(findDraftLeaks(dist({ 'en/index.html': '<p class="c-answer">ok</p>' })), []);
});

// 2026-12-21: comments, answers and approvals moved to Nodding (nodding.pasadenaworks.com), on the review copy only.
test('Nodding is a leak anywhere in the live build: its script, its panel, or a script that uses it', () => {
  for (const html of ['<script src="https://nodding.pasadenaworks.com/v1/nodding.js" data-site="ortho-1234" defer></script>',
    '<style>html.x [data-nodding]{display:none}</style>']) {
    assert.deepEqual(findDraftLeaks(dist({ 'en/index.html': html })), ['en/index.html: Nodding']);
  }
  assert.deepEqual(findDraftLeaks(dist({ '_astro/a.js': 'window.nodding.questions()' })), ['_astro/a.js: Nodding']);
  assert.deepEqual(findDraftLeaks(dist({ '_astro/a.js': 'document.addEventListener("nodding:ready",f)' })), ['_astro/a.js: Nodding']);
  assert.deepEqual(findDraftLeaks(dist({ 'en/index.html': '<p>A nodding smile.</p>' })), []);
});

test('the answer form\'s script is a leak by the name it stores drafts under (it no longer names the old thread)', () => {
  const src = readFileSync(new URL('../src/features/drafts/answers-client.ts', import.meta.url), 'utf8');
  assert.match(src, /'1234-review-answer-drafts'/);
  assert.deepEqual(findDraftLeaks(dist({ '_astro/x.js': "const k='1234-review-answer-drafts'" })), ['_astro/x.js: answer-form script']);
});
