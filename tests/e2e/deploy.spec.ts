import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import DRAFTS from '../../src/content/drafts/en.json' with { type: 'json' };
import en from '../../src/content/copy/en.json' with { type: 'json' };
import NAV_LIVE from '../../src/content/nav.json' with { type: 'json' };
import NAV_REVIEW from '../../src/content/review/nav.json' with { type: 'json' };
// The review copy's menu words: the live labels plus the review-only ones (as WORDS in src/lib/nav.ts).
const NAV = Object.fromEntries((['en', 'zh-hant', 'zh-hans'] as const).map((l) => [l, {
  ...NAV_LIVE[l], ...NAV_REVIEW[l], groups: { ...NAV_LIVE[l].groups, ...NAV_REVIEW[l].groups }, items: { ...NAV_LIVE[l].items, ...NAV_REVIEW[l].items },
}])) as Record<'en' | 'zh-hant' | 'zh-hans', typeof NAV_LIVE['en'] & typeof NAV_REVIEW['en'] & { groups: typeof NAV_LIVE['en']['groups'] & typeof NAV_REVIEW['en']['groups']; items: typeof NAV_LIVE['en']['items'] & typeof NAV_REVIEW['en']['items'] }>;
import GLOSSARY_DATA from '../../src/content/review/glossary.json' with { type: 'json' };
import zhHant from '../../src/content/copy/zh-hant.json' with { type: 'json' };
import zhHans from '../../src/content/copy/zh-hans.json' with { type: 'json' };
import PROPOSALS from '../../src/content/proposals/en.json' with { type: 'json' };
import GUIDES_ZH_HANT from '../../src/content/drafts/zh-hant.json' with { type: 'json' };
import GUIDES_ZH_HANS from '../../src/content/drafts/zh-hans.json' with { type: 'json' };
import { fakeNodding, signInElsewhere, type FakeNodding } from './fake-nodding';

// Comments, answers and approvals are in Nodding (2026-12-21). Every test gets a stand-in for it, signed in, and fails if a
// page still calls the old comments Worker.
let nodding: FakeNodding;
test.beforeEach(async ({ page }) => { nodding = await fakeNodding(page); });
test.afterEach(() => { expect(nodding.old).toEqual([]); });
const noddingTab = (page: Page) => page.locator('[data-nodding] button');

test('concept homepage keeps its old URL and still loads the review script and gate', async ({ page }) => {
  await page.goto('/concepts/C-picture-book/ConceptC-PictureBook-homepage-EN.html');
  await expect(page.locator('#review-gate-overlay')).toBeVisible();
});

// Staging hiding (2026-12-02): every kind of review page is noindex, nofollow and behind the gate,
// including the pages copied from design/ (scripts/review-harden.mjs; scripts/review-dist-check.mjs checks all of them).
for (const path of [
  '/en/',
  '/zh-hant/about/',
  '/en/questions/',
  '/concepts/',
  '/concepts/C-picture-book/ConceptC-PictureBook-homepage-EN.html',
  '/concepts/C-picture-book/ConceptC-PictureBook-homepage-zh-Hant.html',
  '/concepts/C-picture-book/preview/Hero%20block/preview.html',
  '/concepts/A-friendly-notebook/project/components/Footer/preview.html',
  '/concepts/legacy-images/',
  '/_review/seo-plan.html',
  '/404.html',
]) {
  test(`${decodeURI(path)} is noindex, nofollow and gated`, async ({ page }) => {
    expect((await page.goto(path))?.status()).toBe(200);
    await expect(page.locator('meta[name="robots"]')).toHaveCount(1);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex, nofollow');
    await expect(page.locator('#review-gate-overlay')).toBeVisible();
  });
}

test('concept gallery is served under /concepts/ and its links work', async ({ page, request }) => {
  const res = await page.goto('/concepts/');
  expect(res?.status()).toBe(200);
  const hrefs = await page.$$eval('a[href]', (as) => as.map((a) => (a as HTMLAnchorElement).href).filter((h) => h.startsWith(location.origin)));
  expect(hrefs.length).toBeGreaterThan(10);
  for (const h of hrefs.slice(0, 5)) expect((await request.get(h)).status(), h).toBe(200);
});

test('legacy catalog is gated, shows images, and filters by tag', async ({ page }) => {
  await page.goto('/concepts/legacy-images/');
  await expect(page.locator('#review-gate-overlay')).toBeVisible();
  await page.evaluate(() => localStorage.setItem('1234-review-unlocked', 'true'));
  await page.reload();
  const first = page.locator('.card img').first();
  await expect(first).toBeVisible();
  expect(await first.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
  await page.click('button[data-f="practice-photo"]');
  await expect(page.locator('.card:visible')).toHaveCount(14);
});

test('site root redirects to /en/ and is gated', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveURL(/\/en\/$/);
  await expect(page.locator('#review-gate-overlay')).toBeVisible();
});

test('the gate says it is a courtesy screen, rejects a wrong password, and remembers an unlock', async ({ page }) => {
  await page.goto('/en/');
  await expect(page.locator('#review-gate-note')).toHaveText(/courtesy.*out of search engines.*not security/);
  await page.fill('#review-gate-input', 'not the password');
  await page.click('#review-gate-submit');
  await expect(page.locator('#review-gate-error')).toBeVisible();
  await expect(page.locator('#review-gate-overlay')).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('1234-review-unlocked'))).toBeNull();
  // 2026-12-02: the field and the button are at least 44px tall, and the error goes as soon as the text changes.
  for (const sel of ['#review-gate-input', '#review-gate-submit']) {
    expect((await page.locator(sel).boundingBox())!.height, sel).toBeGreaterThanOrEqual(44);
  }
  await page.locator('#review-gate-input').pressSequentially('x');
  await expect(page.locator('#review-gate-error')).toBeHidden();
  await page.click('#review-gate-submit');
  await expect(page.locator('#review-gate-error')).toBeVisible();
  // Only the SHA-256 of the passphrase ships; the script holds no plain password constant.
  const gate = await (await page.request.get('/_review/gate.js')).text();
  expect(gate).toMatch(/PASSPHRASE_SHA256 = '[0-9a-f]{64}'/);
  expect(gate).not.toMatch(/PASSPHRASE = /);
});

// 2026-12-02: Pages caches /_review/*.js for 10 minutes, so every review script URL and inner import carries
// ?v=<short commit sha> (scripts/review/stamp.mjs, run by assemble.sh in review mode).
test('every review script URL and inner import carries ?v=', async ({ page, request }) => {
  const pages = ['/en/about/', '/_review/seo-plan.html',
    '/concepts/C-picture-book/ConceptC-PictureBook-homepage-EN.html', '/concepts/legacy-images/'];
  const refs = /["'](\/_review\/[\w.-]+\.js)(\?v=[0-9a-z]+)?["']/g;
  let version = '';
  for (const p of pages) {
    const html = await (await request.get(p)).text();
    const found = [...html.matchAll(refs)];
    expect(found.length, p).toBeGreaterThan(0);
    for (const m of found) {
      expect(m[2], `${p}: ${m[1]}`).toBeTruthy();
      version ||= m[2];
      expect(m[2], `${p}: one stamp for every file`).toBe(version);
    }
  }
  for (const f of ['site-review.js', 'inject.js', 'gate-only.js']) {
    const js = await (await request.get(`/_review/${f}${version}`)).text();
    const imports = [...js.matchAll(/\bfrom\s*["']([^"']+)["']/g)].map((m) => m[1]);
    expect(imports.length, f).toBeGreaterThan(0);
    for (const i of imports) expect(i, `${f} imports ${i}`).toBe(`${i.split('?')[0]}${version}`);
  }
  // In the browser, every /_review/ script request (inner imports included) is stamped.
  const requested: string[] = [];
  page.on('request', (r) => { if (new URL(r.url()).pathname.startsWith('/_review/') && r.url().includes('.js')) requested.push(r.url()); });
  await page.goto('/en/about/');
  await expect(page.locator('#review-gate-overlay')).toBeVisible();
  await expect.poll(() => requested.length).toBeGreaterThanOrEqual(2);
  for (const u of requested) expect(u).toContain(version);
});

test('patient photos are not published', async ({ request }) => {
  const res = await request.get('/concepts/legacy-images/img/1234orthok-com-016.jpg');
  expect(res.status()).toBe(404);
});

test('Nodding loads for this site on every page and is hidden until the password is entered', async ({ page }) => {
  await page.goto('/en/about/');
  await expect(page.locator('#review-gate-overlay')).toBeVisible();
  await expect(noddingTab(page)).toHaveCount(1);
  await expect(noddingTab(page)).toBeHidden();
  await page.evaluate(() => localStorage.setItem('1234-review-unlocked', 'true'));
  for (const path of ['/en/about/', '/zh-hant/', '/en/questions/', '/en/faq/', '/zh-hans/guides/ortho-k-age/']) {
    await page.goto(path);
    await expect(noddingTab(page)).toBeVisible();
  }
  expect(new Set(nodding.sites)).toEqual(new Set(['ortho-1234']));
  // The old purple sidebar is gone.
  await expect(page.locator('#review-sidebar, #review-sidebar-toggle, #review-pin-layer')).toHaveCount(0);
});

test('the old mockups keep the password screen and have no comment boxes', async ({ page }) => {
  await page.goto('/concepts/C-picture-book/ConceptC-PictureBook-homepage-EN.html');
  await expect(page.locator('#review-gate-overlay')).toBeVisible();
  await page.evaluate(() => localStorage.setItem('1234-review-unlocked', 'true'));
  await page.reload();
  await expect(page.locator('#review-gate-overlay')).toHaveCount(0);
  await expect(page.locator('#review-sidebar, #review-comment-input, [data-nodding]')).toHaveCount(0);
});

test('the old feedback log is gone', async ({ request }) => {
  expect((await request.get('/_review/comments.html')).status()).toBe(404);
});

// The SEO plan page for Dr. Woo (2026-12-01): generated from the drafts file, behind the gate, linked from the To do tab.
test('the SEO plan page is gated, lists every guide in date order, passes axe, fits 390px and never names Elaine', async ({ page }) => {
  await page.goto('/_review/seo-plan.html');
  await expect(page.locator('#review-gate-overlay')).toBeVisible();
  await page.evaluate(() => localStorage.setItem('1234-review-unlocked', 'true'));
  await page.reload();
  await expect(page.locator('h1')).toHaveText('SEO plan and next steps');
  const guides = DRAFTS.pages.filter((p: any) => p.guide).sort((a: any, b: any) => (a.plannedDate < b.plannedDate ? -1 : 1));
  const links = page.locator('tbody tr a');
  await expect(links).toHaveCount(guides.length);
  await expect(links.first()).toHaveAttribute('href', `/en/guides/${guides[0].slug}/`);
  await expect(links.last()).toHaveAttribute('href', `/en/guides/${guides.at(-1).slug}/`);
  await expect(page.locator('body')).not.toContainText('Elaine');
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex, nofollow');
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
  expect(results.violations).toEqual([]);
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test('the To do tab links the SEO plan first, and the questions page no longer names Elaine', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('1234-review-unlocked', 'true'));
  await page.goto('/en/');
  await page.click('#review-tab');
  const first = page.locator('#review-tab-panel .c-rt-list > li').first();
  await expect(first).toHaveAttribute('data-rt-item', 'seo-plan');
  await expect(first.locator('a')).toHaveAttribute('href', '/_review/seo-plan.html');
  await expect(first.locator('a')).toHaveText('SEO plan and next steps');
  await page.goto('/en/questions/');
  await expect(page.locator('.ui-lead').first()).not.toContainText('Elaine');
});

test('the review copy does not load Google Analytics', async ({ request }) => {
  const html = await (await request.get('/en/')).text();
  expect(html).not.toContain('googletagmanager.com');
});

// src/lib/drafts.ts can't be imported here (extensionless JSON imports fail under Playwright's loader),
// so these helpers mirror draftPath, QUESTIONS_PATH and stripMarkers there.
const GUIDES_PATH = '/en/guides/';
const draftPath = (slug: string) => (DRAFTS.pages.some((p) => p.slug === slug && (p as { guide?: boolean }).guide) ? `${GUIDES_PATH}${slug}/` : `/en/${slug}/`);
const NON_GUIDES = DRAFTS.pages.filter((p) => !(p as { guide?: boolean }).guide);
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
// Mirror plannedLabel in src/lib/drafts.ts.
const plannedEn = (iso: string) => { const [y, m, d] = iso.split('-').map(Number); return `Planned for ${MONTHS[m - 1]} ${d}, ${y}`; };
const plannedZh = (iso: string, lang: string) => { const [y, m, d] = iso.split('-').map(Number); return `${lang === 'zh-hant' ? '預計發布' : '预计发布'}：${y}年${m}月${d}日`; };
const ZH = {
  hant: { title: '護眼指南', children: '兒童視力', status: '草稿・尚未發布・待審閱', gap: '待確認' },
  hans: { title: '护眼指南', children: '儿童视力', status: '草稿・尚未发布・待审阅', gap: '待确认' },
};
const QUESTIONS_PATH = '/en/questions/';
const stripMarkers = (t: string) => t.replace(/\[(PRACTICE|ATTORNEY): (Q\d+)\]/g, '');

// Review-only draft pages (src/features/drafts), shown at their real addresses as they would look live.
// The banned-claims regex is the one inner-pages.spec.ts uses.
const APPROVED = [...Object.values(en.claims).filter((v) => v !== en.claims.credentialsLabel), en.doctor.years, en.home.lead];
const BANNED = /\d+\s*%|success rate|most \w+|\bbest\b|\bfinest\b|\d[\d,]* patients/i;

test.describe('draft pages', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('1234-review-unlocked', 'true'));
  });

  for (const p of DRAFTS.pages) {
    test(`${draftPath(p.slug)} looks live apart from its review status banner: one h1, passes axe, fits 390px, no banned claims`, async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 800 });
      const res = await page.goto(draftPath(p.slug));
      expect(res?.status()).toBe(200);
      await expect(page.locator('h1')).toHaveCount(1);
      await expect(page.locator('h1')).toHaveText(p.title);
      await expect(page).toHaveTitle(p.metaTitle);
      expect(await page.locator('body').innerText()).not.toMatch(/\bDRAFT\b/);
      // Every draft page and guide has one review status banner (2026-12-02); only guides show a planned date.
      await expect(page.locator('[data-approval-banner]')).toHaveCount(1);
      await expect(page.locator('[data-approval-status]')).toHaveText('Not published — needs review');
      await expect(page.locator('[data-guide-planned]')).toHaveCount((p as { guide?: boolean }).guide ? 1 : 0);
      if (!(p as { guide?: boolean }).guide) expect(await page.locator('main').innerText()).not.toMatch(/not published yet|Planned for/);
      await expect(page.locator('main')).not.toContainText(/\[(PRACTICE|ATTORNEY):/);
      const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
      expect(r.violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
      let text = await page.locator('main').evaluate((m) => {
        const c = m.cloneNode(true) as HTMLElement;
        c.querySelectorAll('blockquote, [data-draft-gap]').forEach((q) => q.remove());
        return c.innerText;
      });
      text = stripMarkers(text);
      for (const claim of APPROVED) text = text.replaceAll(claim, '');
      expect(text).not.toMatch(BANNED);
    });
  }

  test('"to confirm" highlights link to questions that exist on /en/questions/', async ({ page }) => {
    await page.goto(QUESTIONS_PATH);
    const ids = new Set(await page.$$eval('li[id^="Q"]', (els) => els.map((e) => e.id)));
    expect(ids.size).toBe(DRAFTS.questions.length);
    let total = 0;
    for (const p of DRAFTS.pages) {
      await page.goto(draftPath(p.slug));
      const gaps = await page.$$eval('[data-draft-gap]', (els) => els.map((e) => ({
        id: e.getAttribute('data-draft-gap'), href: e.getAttribute('href'), text: e.textContent, label: e.getAttribute('aria-label'),
      })));
      total += gaps.length;
      for (const g of gaps) {
        expect(g.text).toBe('to confirm');
        expect(g.href).toBe(`${QUESTIONS_PATH}#${g.id}`);
        expect(g.label).toMatch(new RegExp(`^To confirm: [^;]+ \\(question ${g.id!.slice(1)}\\)(; To confirm: [^;]+ \\(question \\d+\\))*$`));
        expect(ids.has(g.id!), `${p.slug}: #${g.id}`).toBe(true);
      }
    }
    expect(total).toBeGreaterThan(0);
  });

  test('/en/faq/ has gaps inside FAQ answers, the Feedback tab, its own canonical and no hreflang', async ({ page }) => {
    await page.goto('/en/faq/');
    expect(await page.locator('.ui-answer [data-draft-gap]').count()).toBeGreaterThan(0);
    await expect(noddingTab(page)).toBeVisible();
    await expect(page.locator('link[rel="alternate"][hreflang]')).toHaveCount(0);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', 'https://1234.pasadenaworks.com/en/faq/');
    // The FAQ ("Parent questions", in the Learn menu) is current; no live page is.
    await expect(page.locator('.c-sn-nav a[aria-current="page"]')).toHaveCount(1);
    await expect(page.locator('.c-sn-nav a[aria-current="page"]')).toHaveAttribute('href', '/en/faq/');
    await expect(page.locator('[data-sn-group="learn"]')).toHaveAttribute('data-current', '');
  });

  test('/en/questions/ has one h1, unique ids, every page with its Google title, and passes axe', async ({ page }) => {
    await page.goto(QUESTIONS_PATH);
    await expect(page.locator('h1')).toHaveCount(1);
    await expect(page.locator('h1')).toHaveText('Questions for Dr. Woo and the attorney');
    const ids = await page.$$eval('[id]', (els) => els.map((e) => e.id));
    expect(ids.filter((id, i) => ids.indexOf(id) !== i)).toEqual([]);
    for (const p of DRAFTS.pages) {
      const item = page.locator(`[data-draft-page="${p.slug}"]`);
      await expect(item.locator(`a[href="${draftPath(p.slug)}"]`)).toBeVisible();
      await expect(item.locator('[data-draft-meta="title"]')).toHaveText(p.metaTitle);
      await expect(item.locator('[data-draft-meta="description"]')).toHaveText(p.description);
    }
    const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
    expect(r.violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([]);
  });

  test('the review copy\'s English menus and footer hold the draft pages, guides and glossary in five groups', async ({ page }) => {
    await page.goto('/en/');
    const groups = page.locator('.c-sn-nav > [data-sn-group]');
    await expect(groups).toHaveCount(5);
    await expect(page.locator('.c-sn-nav > [data-sn-group] > button')).toHaveText(['Ortho-K', 'Eye care', 'Learn', 'About us', 'Locations']);
    const items = (g) => page.locator(`[data-sn-group="${g}"] .c-sn-drop a`);
    expect(await items('orthoK').evaluateAll((as) => as.map((a) => a.getAttribute('href')))).toEqual(['/en/ortho-k/', '/en/ortho-k-vs-options/', '/en/first-visit/', '/en/cost-insurance/', '/en/lens-care/']);
    expect(await items('learn').evaluateAll((as) => as.map((a) => a.getAttribute('href')))).toEqual(['/en/faq/', GUIDES_PATH, '/en/eye-care-terms/']);
    expect(await items('locations').evaluateAll((as) => as.map((a) => a.getAttribute('href')))).toEqual(['/en/alhambra/', '/en/walnut/', '/en/contact/']);
    const care = page.locator('footer.ui-footer [data-rf-col="care"] a');
    await expect(care).toHaveCount(8);
    const learn = page.locator('footer.ui-footer [data-rf-col="learn"] a:not([data-vipok])');
    await expect(learn).toHaveText(['Parent questions', 'Eye care guides', 'Eye care terms', 'Dr. Woo', 'Stories', 'Community']);
    await expect(page.locator('footer.ui-footer [data-rf-col="visit"] h3 a[href="/en/alhambra/"]')).toContainText(en.locations.alhambra.name);
    await expect(page.locator('footer.ui-footer [data-rf-col="visit"] h3 a[href="/en/walnut/"]')).toContainText(en.locations.walnut.name);
    await expect(page.locator('footer.ui-footer [data-rf-col="visit"] a[href^="https://www.google.com/maps/dir/"]')).toHaveCount(2);
    // Dr. Woo's draft page and the questions page are not in the menus or footer (the To do tab lists them).
    await expect(page.locator(`.ui-footer a[href="${draftPath('dr-woo')}"], .ui-footer a[href="${QUESTIONS_PATH}"], .c-sn-nav a[href="${QUESTIONS_PATH}"]`)).toHaveCount(0);
  });

  test('the header menus open and close with the keyboard, one at a time, and Escape returns focus', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/en/');
    const eye = page.locator('[data-sn-group="eyeCare"] > button');
    const learn = page.locator('[data-sn-group="learn"] > button');
    await eye.focus();
    await page.keyboard.press('Enter');
    await expect(eye).toHaveAttribute('aria-expanded', 'true');
    await expect(page.locator('#sn-en-eyeCare')).toBeVisible();
    await learn.click();
    await expect(eye).toHaveAttribute('aria-expanded', 'false');
    await expect(learn).toHaveAttribute('aria-expanded', 'true');
    await page.keyboard.press('Escape');
    await expect(learn).toHaveAttribute('aria-expanded', 'false');
    await expect(learn).toBeFocused();
    await expect(page.locator('#sn-en-learn')).toBeHidden();
  });

  test('the main button says Book and dials; Contact has no button that links to itself', async ({ page }) => {
    for (const path of ['/en/', '/en/contact/', '/zh-hant/contact/']) {
      await page.goto(path);
      const lang = path.split('/')[1];
      const label = { en: 'Book: call (800) 991-8881', 'zh-hant': '預約請致電 (800) 991-8881' }[lang];
      await expect(page.locator('header [data-cta="book"]')).toHaveAttribute('href', 'tel:+18009918881');
      await expect(page.locator('header [data-cta="book"] .c-sn-num')).toHaveText(label);
      const books = page.locator('main [data-cta="book"]');
      for (const b of await books.all()) await expect(b).toHaveAttribute('href', 'tel:+18009918881');
      if (path.endsWith('contact/')) await expect(page.locator(`main a[href="/${lang}/contact/#call"], main a[href="/${lang}/contact/"], main a[href="#call"]`)).toHaveCount(0);
      await expect(page.locator('main [data-cta="message"]')).toHaveCount(0);
    }
  });

  test('the review copy\'s Chinese pages show no draft links outside the To do tab', async ({ page }) => {
    await page.goto('/zh-hant/');
    const hrefs = [...DRAFTS.pages.map((p) => draftPath(p.slug)), QUESTIONS_PATH, GUIDES_PATH];
    for (const h of hrefs) await expect(page.locator(`a[href="${h}"]:not([data-review-tab] a)`)).toHaveCount(0);
    await expect(page.locator('.ui-footer h3', { hasText: 'Learn more' })).toHaveCount(0);
  });
});

// Eye care guides (2026-12-01): /en/guides/ groups the guides by track; each guide is a draft page at
// /en/guides/<slug>/ (its looks-live, axe and 390px checks run in the 'draft pages' loop above).
test.describe('eye care guides', () => {
  const GUIDES = DRAFTS.pages.filter((p) => (p as { guide?: boolean }).guide) as (typeof DRAFTS.pages[number] & { track: string; plannedDate: string; byline?: string })[];
  const TRACKS = [['ortho-k', 'Ortho-K'], ['children', 'Children’s vision'], ['family', 'Family eye health']];
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('1234-review-unlocked', 'true'));
  });

  test('/en/guides/ lists every guide under its track, only tracks with guides, one h1, passes axe and fits 390px', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 800 });
    const res = await page.goto(GUIDES_PATH);
    expect(res?.status()).toBe(200);
    await expect(page.locator('h1')).toHaveCount(1);
    await expect(page.locator('h1')).toHaveText('Eye care guides');
    await expect(page).toHaveTitle('Eye care guides · 1234 Ortho-K Vision Care');
    const used = TRACKS.filter(([id]) => GUIDES.some((g) => g.track === id));
    await expect(page.locator('[data-guide-track]')).toHaveCount(used.length);
    await expect(page.locator('[data-guide-track] h2')).toHaveText(used.map(([, t]) => t));
    for (const g of GUIDES) {
      const link = page.locator(`[data-guide-track="${g.track}"] [data-guide="${g.slug}"] a`);
      await expect(link).toHaveText(g.title);
      await expect(link).toHaveAttribute('href', `${GUIDES_PATH}${g.slug}/`);
    }
    await expect(page.locator('[data-guide-track="children"] [data-guide="how-often-eye-exams"]')).toHaveCount(1);
    await expect(page.locator('[data-guide]')).toHaveCount(GUIDES.length);
    expect(GUIDES.length).toBe(24);
    for (const [id] of TRACKS) expect(GUIDES.filter((g) => g.track === id).length, id).toBe(8);
    const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
    expect(r.violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', `https://1234.pasadenaworks.com${GUIDES_PATH}`);
  });

  test('a guide shows its review byline with a "to confirm" date, links to live pages, and gaps that reach the questions page', async ({ page }) => {
    const g = GUIDES.find((x) => x.slug === 'how-often-eye-exams')!;
    await page.goto(`${GUIDES_PATH}${g.slug}/`);
    const byline = page.locator('[data-draft-byline]');
    await expect(byline).toContainText('Reviewed by Dr. Paul T. Woo, Optometrist');
    await expect(byline.locator('[data-draft-gap]')).toHaveText('to confirm');
    await expect(byline.locator('[data-draft-gap]')).toHaveAttribute('href', `${QUESTIONS_PATH}#Q27`);
    await expect(page.locator('[data-draft-links] a[href="/en/ortho-k/eye-exams/"]')).toHaveText(en.oldPages['eye-exams'].title);
    await expect(page.locator('[data-draft-links] a[href="/en/contact/#call"]')).toHaveText(en.cta.book);
    const gaps = await page.$$eval('[data-draft-gap]', (els) => els.map((e) => e.getAttribute('data-draft-gap')));
    expect(new Set(gaps)).toEqual(new Set(g.questions));
    await page.goto(QUESTIONS_PATH);
    await expect(page.locator(`[data-draft-page="${g.slug}"] a[href="${GUIDES_PATH}${g.slug}/"]`)).toHaveText(g.title);
    await expect(page.locator('h2', { hasText: 'Eye care guides' })).toHaveCount(1);
  });

  test('guide pages and index entries show the review status and the planned date; each track is in planned-date order', async ({ page }) => {
    await page.goto(GUIDES_PATH);
    for (const g of GUIDES) {
      const entry = page.locator(`[data-guide="${g.slug}"]`);
      await expect(entry.locator('[data-approval-status]')).toHaveText('Not published — needs review');
      await expect(entry.locator('[data-guide-planned]')).toHaveText(plannedEn(g.plannedDate));
    }
    for (const [id] of TRACKS) {
      const listed = await page.locator(`[data-guide-track="${id}"] [data-guide]`).evaluateAll((els) => els.map((e) => e.getAttribute('data-guide')));
      const expected = GUIDES.filter((g) => g.track === id).sort((a, b) => a.plannedDate.localeCompare(b.plannedDate)).map((g) => g.slug);
      expect(listed).toEqual(expected);
    }
    const g = GUIDES[0];
    await page.goto(`${GUIDES_PATH}${g.slug}/`);
    await expect(page.locator('[data-approval-status]')).toHaveText('Not published — needs review');
    await expect(page.locator('[data-guide-planned]')).toHaveText(plannedEn(g.plannedDate));
    await expect(page.locator('h1')).toHaveText('How often should my child get an eye exam?');
  });

  // The review copy uses its own Chinese subset (chiron-goround-tc-review, the @site-font alias), which has the
  // guides' characters; the live subset doesn't. One Chinese font file per page, as chinese-font.spec.ts checks live.
  for (const lang of ['zh-hant', 'zh-hans'] as const) {
    test(`/${lang}/guides/<guide>/ loads only the review Chinese font, and it draws every character on the page`, async ({ page }) => {
      const g = GUIDES[0];
      const fonts: string[] = [];
      page.on('request', (r) => { if (r.resourceType() === 'font') fonts.push(r.url()); });
      await page.goto(`/${lang}/guides/${g.slug}/`, { waitUntil: 'networkidle' });
      await page.evaluate(() => document.fonts.ready);
      const chinese = fonts.filter((u) => /chiron-goround-tc/.test(u));
      expect(chinese).toHaveLength(1);
      expect(chinese[0]).toMatch(/chiron-goround-tc-review\.[\w-]+\.woff2$/);
      const text = await page.locator('main').innerText();
      const han = [...new Set([...text].filter((c) => /[\u3400-\u9fff]/.test(c)))].join('');
      expect(han.length).toBeGreaterThan(50);
      expect(await page.evaluate((t) => document.fonts.check('400 20px "Chiron GoRound TC"', t), han)).toBe(true);
    });
  }

  for (const [lang, words] of [['zh-hant', ZH.hant], ['zh-hans', ZH.hans]] as const) {
    test(`/${lang}/guides/ and its guides: Chinese words, review status (English, for Dr. Woo), planned date, ${words.gap} links, switcher, axe, 390px`, async ({ page }) => {
      const tr = (lang === 'zh-hant' ? GUIDES_ZH_HANT : GUIDES_ZH_HANS).guides;
      await page.setViewportSize({ width: 390, height: 800 });
      expect((await page.goto(`/${lang}/guides/`))?.status()).toBe(200);
      await expect(page.locator('html')).toHaveAttribute('lang', lang === 'zh-hant' ? 'zh-Hant' : 'zh-Hans');
      await expect(page.locator('h1')).toHaveCount(1);
      await expect(page.locator('h1')).toHaveText(words.title);
      await expect(page.locator('[data-guide-track="children"] h2')).toHaveText(words.children);
      await expect(page.locator('[data-guide-track] h2')).toHaveCount(3);
      await expect(page.locator('[data-guide]')).toHaveCount(GUIDES.length);
      for (const [id] of TRACKS) {
        const listed = await page.locator(`[data-guide-track="${id}"] [data-guide]`).evaluateAll((els) => els.map((e) => e.getAttribute('data-guide')));
        expect(listed).toEqual(GUIDES.filter((g) => g.track === id).sort((a, b) => a.plannedDate.localeCompare(b.plannedDate)).map((g) => g.slug));
      }
      for (const g of GUIDES) {
        const t = tr.find((x: { slug: string }) => x.slug === g.slug)!;
        const entry = page.locator(`[data-guide="${g.slug}"]`);
        await expect(entry.locator('a')).toHaveText(t.title);
        await expect(entry.locator('a')).toHaveAttribute('href', `/${lang}/guides/${g.slug}/`);
        await expect(entry.locator('[data-approval-status]')).toHaveText('Not published — needs review');
        await expect(entry.locator('[data-guide-planned]')).toHaveText(plannedZh(g.plannedDate, lang));
      }
      // The switcher on the index goes to the guides index in each language.
      const switcher = await page.locator('.ui-utility .ui-lang a').evaluateAll((as) => as.map((a) => a.getAttribute('href')));
      expect(switcher).toEqual(['/en/guides/', '/zh-hans/guides/', '/zh-hant/guides/']);
      let r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
      expect(r.violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
      // Spot-check one guide per track (the earliest planned) in full; the index above covers every guide.
      for (const g of TRACKS.map(([id]) => GUIDES.filter((x) => x.track === id).sort((a, b) => a.plannedDate.localeCompare(b.plannedDate))[0]).filter(Boolean)) {
        const t = tr.find((x: { slug: string }) => x.slug === g.slug)!;
        expect((await page.goto(`/${lang}/guides/${g.slug}/`))?.status()).toBe(200);
        await expect(page.locator('h1')).toHaveCount(1);
        await expect(page.locator('h1')).toHaveText(t.title);
        await expect(page).toHaveTitle(t.metaTitle);
        await expect(page.locator('[data-approval-status]')).toHaveText('Not published — needs review');
        await expect(page.locator('[data-guide-planned]')).toHaveText(plannedZh(g.plannedDate, lang));
        await expect(page.locator('main')).not.toContainText(/\[(PRACTICE|ATTORNEY):/);
        const gaps = await page.$$eval('[data-draft-gap]', (els) => els.map((e) => ({ id: e.getAttribute('data-draft-gap'), href: e.getAttribute('href'), text: e.textContent, label: e.getAttribute('aria-label') })));
        expect(gaps.length).toBeGreaterThan(0);
        for (const x of gaps) {
          expect(x.text).toBe(words.gap);
          expect(x.href).toBe(`${QUESTIONS_PATH}#${x.id}`);
          expect(x.label).toContain(words.gap);
        }
        expect(new Set(gaps.map((x) => x.id))).toEqual(new Set(g.questions));
        const sw = await page.locator('.ui-utility .ui-lang a').evaluateAll((as) => as.map((a) => a.getAttribute('href')));
        expect(sw).toEqual([`/en/guides/${g.slug}/`, `/zh-hans/guides/${g.slug}/`, `/zh-hant/guides/${g.slug}/`]);
        // Links point at that language's live pages, as the translation lists them.
        const want = (t.sections as { blocks: { type: string; items?: { href: string }[] }[] }[]).flatMap((sec) => sec.blocks.filter((b) => b.type === 'links').flatMap((b) => b.items!.map((i) => i.href)));
        const got = await page.locator('[data-draft-links] a').evaluateAll((as) => as.map((a) => a.getAttribute('href')));
        expect(got).toEqual(want);
        for (const h of got) expect(h!.startsWith(`/${lang}/`), h!).toBe(true);
        r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
        expect(r.violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([]);
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
      }
    });
  }
});

// The answer form on /en/questions/ (src/features/drafts/answers-client.ts). The Worker is always
// mocked; the thread mirrors ANSWERS_PAGE in src/lib/answers.ts.
test.describe('answer form on /en/questions/', () => {
  const practice = DRAFTS.questions.filter((q) => q.for === 'practice');
  const attorney = DRAFTS.questions.filter((q) => q.for === 'attorney');
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('1234-review-unlocked', 'true'));
  });

  const box = (page: Page, id: string) => page.locator(`#${id} textarea[data-answer="${id}"]`);
  const status = (page: Page, id: string) => page.locator(`[data-answer-status="${id}"]`);
  const panel = (page: Page, where: 'top' | 'bottom') => page.locator(`[data-answer-panel="${where}"]`);

  test('every practice question has a labelled answer box; attorney questions get a line instead', async ({ page }) => {
    await page.goto(QUESTIONS_PATH);
    await expect(page.locator('textarea[data-answer]')).toHaveCount(practice.length);
    for (const q of practice) {
      // Multiple-choice questions label the box as a note; the rest ask for the answer itself.
      const name = q.choices ? (q.notePrompt ?? 'Something else, or more detail (optional)') : `Your answer to ${q.id}`;
      await expect(box(page, q.id)).toHaveAccessibleName(name);
      await expect(box(page, q.id)).toBeVisible();
    }
    for (const q of attorney) {
      await expect(page.locator(`#${q.id} textarea`)).toHaveCount(0);
      await expect(page.locator(`#${q.id}`)).toContainText('We’ll send this one to the attorney.');
    }
    await expect(page.locator('[data-answer-count]')).toHaveText(`0 of ${practice.length} answered`);
    await expect(page.locator('main')).toContainText('Please don’t include patient names or details');
    await expect(page.locator('[data-answer-send]')).toHaveCount(3); // top, bottom and the sticky send bar
    await expect(page.locator('h1')).toHaveCount(1);
  });

  test('multiple choice: picks and the note go out as one answer, survive a reload, and come back from Nodding', async ({ page }) => {
    const q = DRAFTS.questions.find((x) => x.id === 'Q3')!;
    const [g0, g1] = q.choices!;
    const rec = g0.options.find((o) => o.recommended)!;
    await page.goto(QUESTIONS_PATH);
    const item = page.locator('#Q3');
    // The recommended option is tagged and its reason is tied to it.
    await expect(item.getByRole('radio', { name: `${rec.label} Recommended` })).toHaveAttribute('aria-describedby', 'why-Q3-0');
    await expect(item.locator('#why-Q3-0')).toContainText(g0.why!);
    await item.getByRole('radio', { name: g1.options[2].label }).check();
    await expect(item.locator('[data-choice-clear="Q3:1"]')).toBeVisible();
    await item.getByRole('radio', { name: `${rec.label} Recommended` }).check();
    await box(page, 'Q3').fill('Includes the first exam and lenses.');
    await expect(status(page, 'Q3')).toHaveText('Saved on this device. Not sent yet.');
    await page.reload();
    await expect(item.getByRole('radio', { name: `${rec.label} Recommended` })).toBeChecked();
    await expect(item.getByRole('radio', { name: g1.options[2].label })).toBeChecked();
    await expect(box(page, 'Q3')).toHaveValue('Includes the first exam and lenses.');

    // Clear undoes a mis-tap.
    await item.locator('[data-choice-clear="Q3:1"]').click();
    await expect(item.getByRole('radio', { name: g1.options[2].label })).not.toBeChecked();
    await expect(item.locator('[data-choice-clear="Q3:1"]')).toBeHidden();

    await panel(page, 'top').locator('[data-answer-send]').click();
    await expect.poll(() => nodding.saved.length).toBe(1);
    expect(nodding.saved[0]).toEqual({ slug: 'q3', text: `${g0.ask} → ${rec.label}\nIncludes the first exam and lenses.` });
    await expect(status(page, 'Q3')).toHaveText('Answered November 30, 2026.');

    // On another device (empty localStorage), the sent answer fills the choices back in.
    await page.evaluate(() => localStorage.removeItem('1234-review-answer-drafts'));
    await page.reload();
    await expect(item.getByRole('radio', { name: `${rec.label} Recommended` })).toBeChecked();
    await expect(box(page, 'Q3')).toHaveValue('Includes the first exam and lenses.');
  });

  test('phone layout: choice questions fold their text, the send bar replaces the Call bar, and sent answers get a chip', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(QUESTIONS_PATH);
    const q3 = page.locator('#Q3');
    await expect(q3.locator('.c-q-head b')).toHaveText('3. Price and what it includes');
    await expect(q3.locator('.c-q-ref')).toHaveText('Q3');
    await expect(q3.locator('.c-q-text')).toBeHidden(); // folded until he asks for it
    await q3.getByText('Read the full question').click();
    await expect(q3.locator('.c-q-text')).toBeVisible();
    // Questions without choices keep their text in view.
    await expect(page.locator('#Q1')).toContainText(DRAFTS.questions.find((x) => x.id === 'Q1')!.text);

    await expect(page.locator('[data-sticky-bar]')).toBeHidden();
    const bar = page.locator('[data-answer-bar]');
    await expect(bar).toBeVisible();
    await expect(bar.locator('[data-answer-bar-count]')).toHaveText('0 of 12 “Start here” answered');

    await expect(q3.locator('[data-answer-chip="Q3"]')).toBeHidden();
    await q3.getByRole('radio').first().check();
    await bar.locator('[data-answer-send]').click();
    await expect.poll(() => nodding.saved.length).toBe(1);
    await expect(bar.locator('[data-answer-msg]')).toHaveText('Sent 1 answer (Q3). Thank you!');
    await expect(bar.locator('[data-answer-bar-count]')).toHaveText('1 of 12 “Start here” answered');
    await expect(q3.locator('[data-answer-chip="Q3"]')).toBeVisible();
  });

  test('pick-all-that-apply: Q11’s payment methods are checkboxes, each ticked box is its own line, and the bar counts unsent drafts', async ({ page }) => {
    const q = DRAFTS.questions.find((x) => x.id === 'Q11')!;
    const gi = q.choices!.findIndex((g) => g.multi);
    const g = q.choices![gi];
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(QUESTIONS_PATH);
    const item = page.locator('#Q11');
    const set = item.locator(`[data-choice-group="Q11:${gi}"]`);
    await expect(set).toContainText('Pick all that apply.');
    await expect(set.getByRole('radio')).toHaveCount(0);
    const unsent = page.locator('[data-answer-bar-unsent]');
    await expect(unsent).toBeHidden();
    await set.getByRole('checkbox', { name: g.options[2].label }).check();
    await set.getByRole('checkbox', { name: g.options[0].label }).check();
    await expect(unsent).toHaveText('1 saved on this device, not sent yet');
    await expect(set.locator(`[data-choice-clear="Q11:${gi}"]`)).toHaveText('Clear these choices');
    await page.reload();
    await expect(set.getByRole('checkbox', { name: g.options[0].label })).toBeChecked();
    await expect(set.getByRole('checkbox', { name: g.options[2].label })).toBeChecked();
    await page.locator('[data-answer-bar] [data-answer-send]').click();
    await expect.poll(() => nodding.saved.length).toBe(1);
    // Option order, not tick order.
    expect(nodding.saved[0].text).toBe(`${g.ask} → ${g.options[0].label}\n${g.ask} → ${g.options[2].label}`);
    await expect(unsent).toBeHidden();

    // On another device the sent answer ticks the same boxes.
    await page.evaluate(() => localStorage.removeItem('1234-review-answer-drafts'));
    await page.reload();
    await expect(set.getByRole('checkbox', { name: g.options[0].label })).toBeChecked();
    await expect(set.getByRole('checkbox', { name: g.options[2].label })).toBeChecked();
    await expect(set.getByRole('checkbox', { name: g.options[1].label })).not.toBeChecked();
  });

  test('question cards stay at a reading width on a wide screen', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(QUESTIONS_PATH);
    const widths = await page.locator('.c-q-card').evaluateAll((els) => els.map((e) => e.getBoundingClientRect().width));
    expect(Math.max(...widths)).toBeLessThanOrEqual(680);
  });

  test('every choice row is at least 44px tall and nothing scrolls sideways at 390px', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(QUESTIONS_PATH);
    const heights = await page.locator('.c-choice-opt').evaluateAll((els) => els.map((e) => e.getBoundingClientRect().height));
    expect(heights.length).toBeGreaterThan(30);
    expect(Math.min(...heights)).toBeGreaterThanOrEqual(44);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  });

  test('typing is saved on this device and survives a reload', async ({ page }) => {
    await page.goto(QUESTIONS_PATH);
    await box(page, 'Q1').fill('Usually around age 7.');
    await expect(status(page, 'Q1')).toHaveText('Saved on this device. Not sent yet.');
    await page.reload();
    await expect(box(page, 'Q1')).toHaveValue('Usually around age 7.');
    expect(nodding.saved).toEqual([]);
  });

  test('Send saves each new answer, marks them answered, and re-sends only edits', async ({ page }) => {
    const [a, b] = practice;
    await page.goto(QUESTIONS_PATH);
    await box(page, a.id).fill('  First answer.  ');
    await box(page, b.id).fill('Second answer,\non two lines.');
    await panel(page, 'top').locator('[data-answer-send]').click();
    await expect.poll(() => nodding.saved.length).toBe(2);
    expect(nodding.saved).toEqual([
      { slug: a.id.toLowerCase(), text: 'First answer.' },
      { slug: b.id.toLowerCase(), text: 'Second answer,\non two lines.' },
    ]);
    await expect(panel(page, 'top').locator('[data-answer-msg]')).toHaveText(`Sent 2 answers (${a.id}, ${b.id}). Thank you!`);
    await expect(status(page, a.id)).toHaveText('Answered November 30, 2026.');
    await expect(page.locator('[data-answer-count]')).toHaveText(`2 of ${practice.length} answered`);

    // Nothing changed: nothing is sent.
    await panel(page, 'bottom').locator('[data-answer-send]').click();
    await expect(panel(page, 'bottom').locator('[data-answer-msg]')).toContainText('Nothing new to send');
    expect(nodding.saved).toHaveLength(2);

    // Edit one: only it goes again.
    await box(page, b.id).fill('A better second answer.');
    await expect(status(page, b.id)).toContainText('changed it since');
    await panel(page, 'bottom').locator('[data-answer-send]').click();
    await expect.poll(() => nodding.saved.length).toBe(3);
    expect(nodding.saved[2]).toEqual({ slug: b.id.toLowerCase(), text: 'A better second answer.' });
  });

  test('answers already sent (from any device) are marked answered when the page loads', async ({ page }) => {
    const [a, b] = practice;
    nodding.answers = {
      [b.id]: [{ text: 'Newest.', at: '2026-11-30T19:00:00.000Z' }, { text: 'Older.', at: '2026-11-29T19:00:00.000Z' }],
      [a.id]: [{ text: 'From the office computer.', at: '2026-11-28T19:00:00.000Z' }],
    };
    await page.goto(QUESTIONS_PATH);
    await expect(page.locator('[data-answer-count]')).toHaveText(`2 of ${practice.length} answered`);
    await expect(status(page, a.id)).toHaveText('Answered November 28, 2026.');
    await expect(status(page, b.id)).toHaveText('Answered November 30, 2026.');
    await expect(box(page, b.id)).toHaveValue('Newest.');
    await expect(box(page, a.id)).toHaveValue('From the office computer.');
    await expect(status(page, practice[2].id)).toHaveText('Not answered yet.');
  });

  test('a sent answer\'s draft is dropped, so an old one here never replaces a newer answer from someone else', async ({ page }) => {
    const [a, b] = practice;
    await page.goto(QUESTIONS_PATH);
    await box(page, a.id).fill('Mine.');
    await panel(page, 'top').locator('[data-answer-send]').click();
    await expect(status(page, a.id)).toHaveText('Answered November 30, 2026.');
    nodding.answers[a.id].push({ text: 'Elaine’s newer one.', at: '2026-12-05T18:00:00.000Z' });
    await box(page, b.id).fill('Unsent.');
    await page.reload();
    await expect(box(page, a.id)).toHaveValue('Elaine’s newer one.');
    await expect(status(page, a.id)).toHaveText('Answered December 5, 2026.');
    await expect(box(page, b.id)).toHaveValue('Unsent.'); // a draft not sent yet always stays
  });

  test('signed out: Send asks for the email sign-in and keeps what was typed; after signing in, Send works', async ({ page }) => {
    nodding.signedIn = false;
    await page.goto(QUESTIONS_PATH);
    await expect(page.locator('[data-signin-note]')).toBeVisible();
    await expect(page.locator('[data-answer-count]')).toHaveText(`${practice.length} questions for Dr. Woo.`);
    const bar = panel(page, 'bar');
    await expect(bar.locator('[data-answer-bar-count]')).toHaveText('Sign in to send your answers');
    await box(page, 'Q2').fill('Please keep this.');
    await expect(bar.locator('[data-answer-signin]')).toBeHidden();
    await bar.locator('[data-answer-send]').click();
    await expect(bar.locator('[data-answer-error]')).toContainText('sign in with your email first');
    expect(nodding.saved).toEqual([]);
    await bar.locator('[data-answer-signin]').click();
    await expect.poll(() => nodding.signIns).toBe(1);
    // The emailed link opens in another tab; coming back to this one picks the sign-in up.
    await signInElsewhere(page, nodding);
    await expect(page.locator('[data-signin-note]')).toBeHidden();
    await expect(bar.locator('[data-answer-error]')).toBeHidden();
    await expect(bar.locator('[data-answer-signin]')).toBeHidden();
    await expect(page.locator('[data-answer-count]')).toHaveText(`0 of ${practice.length} answered`);
    await expect(box(page, 'Q2')).toHaveValue('Please keep this.');
    await bar.locator('[data-answer-send]').click();
    await expect(bar.locator('[data-answer-msg]')).toHaveText('Sent 1 answer (Q2). Thank you!');
    expect(nodding.saved).toEqual([{ slug: 'q2', text: 'Please keep this.' }]);
  });

  test('if the sign-in runs out while sending, the page asks again and keeps every word', async ({ page }) => {
    await page.goto(QUESTIONS_PATH);
    await expect(page.locator('[data-answer-count]')).toHaveText(`0 of ${practice.length} answered`);
    await box(page, 'Q2').fill('Please keep this.');
    nodding.fail = { status: 401, message: 'sign in required' };
    await panel(page, 'top').locator('[data-answer-send]').click();
    await expect(panel(page, 'top').locator('[data-answer-error]')).toContainText('sign in with your email first');
    await expect(panel(page, 'top').locator('[data-answer-signin]')).toBeVisible();
    await expect(box(page, 'Q2')).toHaveValue('Please keep this.');
    await expect(status(page, 'Q2')).toHaveText('Saved on this device. Not sent yet.');
  });

  test('an answer Nodding refuses is named, with the reason, and stays in its box', async ({ page }) => {
    await page.goto(QUESTIONS_PATH);
    await expect(page.locator('[data-answer-count]')).toHaveText(`0 of ${practice.length} answered`);
    await box(page, 'Q2').fill('Too long.');
    nodding.fail = { status: 400, message: 'answer longer than 5000 characters' };
    await panel(page, 'top').locator('[data-answer-send]').click();
    await expect(panel(page, 'top').locator('[data-answer-error]')).toContainText('We couldn’t send Q2: answer longer than 5000 characters.');
    await expect(box(page, 'Q2')).toHaveValue('Too long.');
  });

  for (const how of ['its calls fail', 'it never loads'] as const) {
    test(`when Nodding can't be reached (${how}), the page says so and keeps every word`, async ({ page }) => {
      if (how === 'it never loads') nodding.missing = true;
      else nodding.fail = { status: 0, message: 'offline' };
      await page.goto(QUESTIONS_PATH);
      const topError = panel(page, 'top').locator('[data-answer-error]');
      await expect(topError).toBeVisible({ timeout: 10_000 });
      await expect(topError).toContainText('drafts are safe');
      await box(page, 'Q2').fill('Please keep this.');
      await panel(page, 'bottom').locator('[data-answer-send]').click();
      const bottomError = panel(page, 'bottom').locator('[data-answer-error]');
      await expect(bottomError).toContainText('We couldn’t send 1 answer');
      await expect(topError).toBeHidden();
      await expect(box(page, 'Q2')).toHaveValue('Please keep this.');
      await expect(status(page, 'Q2')).toHaveText('Saved on this device. Not sent yet.');
      await page.reload();
      await expect(box(page, 'Q2')).toHaveValue('Please keep this.');
    });
  }

  test('passes axe with answers and errors showing, and fits 390px', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 800 });
    nodding.answers = { [practice[0].id]: [{ text: 'Done.', at: '2026-11-30T18:00:00.000Z' }] };
    await page.goto(QUESTIONS_PATH);
    await expect(status(page, practice[0].id)).toContainText('Answered');
    await box(page, practice[1].id).fill('Draft');
    await panel(page, 'bottom').locator('[data-answer-send]').click();
    await expect(panel(page, 'bottom').locator('[data-answer-msg]')).toContainText('Sent 1 answer');
    const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
    expect(r.violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);

    nodding.signedIn = false;
    await page.reload();
    await box(page, practice[1].id).fill('Draft 2');
    await panel(page, 'top').locator('[data-answer-send]').click();
    await expect(panel(page, 'top').locator('[data-answer-error]')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
    const r2 = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
    expect(r2.violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([]);
  });

  test('a "to confirm" link lands with the answer box in view, even on a phone and for the longest question', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 800 });
    const inView = (id: string) => expect.poll(() => box(page, id).evaluate((el) => {
      const r = el.getBoundingClientRect();
      return r.top >= 0 && r.bottom <= window.innerHeight;
    })).toBe(true);
    const longest = [...practice].sort((x, y) => (y.text.length + y.forNow.length) - (x.text.length + x.forNow.length))[0];
    await page.goto(`${QUESTIONS_PATH}#${longest.id}`);
    await inView(longest.id);

    // Follow a real yellow link from a draft page.
    const isPractice = (id: string) => practice.some((q) => q.id === id);
    const p = DRAFTS.pages.find((d) => d.questions.some(isPractice))!;
    const id = p.questions.find(isPractice)!;
    await page.goto(draftPath(p.slug));
    const link = page.locator(`[data-draft-gap="${id}"]`).first();
    await link.scrollIntoViewIfNeeded();
    await link.click();
    await expect(page).toHaveURL(new RegExp(`${QUESTIONS_PATH}#${id}$`));
    await inView(id);
  });
});

// Review-copy proposals (src/content/proposals/en.json, src/lib/proposals.ts): the proposed Home hero on
// /en/ only, the logo options page and option B in the review header. The live build is checked in launch.spec.ts.
test.describe('review-copy proposals', () => {
  const LOGO_PAGE = `/en/${PROPOSALS.logos.slug}/`;
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('1234-review-unlocked', 'true'));
  });

  test('/en/ shows the proposed hero and intro, and none of the live hero and intro', async ({ page }) => {
    await page.goto('/en/');
    const hero = page.locator('.ui-hero');
    // Each proposed area's first passage starts with a visually hidden "Proposed wording:" label (ProposedMarks.astro).
    await expect(hero.locator('.ui-eyebrow')).toHaveText(`Proposed wording: ${PROPOSALS.hero.eyebrow}`);
    await expect(hero.locator('h1')).toContainText(PROPOSALS.hero.title);
    await expect(hero.locator('h1 .ui-mark')).toHaveText(PROPOSALS.hero.mark);
    await expect(hero.locator('p.ui-lead')).toHaveText(PROPOSALS.hero.lead);
    await expect(page.locator('main h2').first()).toHaveText(`Proposed wording: ${PROPOSALS.hero.introTitle}`);
    await expect(page.locator('main')).toContainText(PROPOSALS.hero.introLead);
    // The review copy's one call-to-book button (N-30); the trust line stays as live.
    await expect(hero.locator('[data-cta="book"]')).toHaveText('Book: call (800) 991-8881');
    // The proposed hero's trust chip is the name only: no "30 years" anywhere in the hero (N-27).
    await expect(hero.locator('.c-trust-chip')).toHaveText(en.home.trust);
    expect(await hero.innerText()).not.toMatch(/30 years/i);
    const text = await page.locator('main').innerText();
    for (const k of ['eyebrow', 'title', 'mark', 'lead', 'introTitle', 'introLead'] as const) expect(text, k).not.toContain(en.home[k]);
  });

  test('the Chinese home pages keep the live hero and intro', async ({ page }) => {
    for (const [path, copy] of [['/zh-hant/', zhHant], ['/zh-hans/', zhHans]] as const) {
      await page.goto(path);
      await expect(page.locator('.ui-hero h1')).toContainText(copy.home.title);
      await expect(page.locator('.ui-hero h1 .ui-mark')).toHaveText(copy.home.mark);
      await expect(page.locator('.ui-hero p.ui-lead')).toHaveText(copy.home.lead);
      await expect(page.locator('main h2').first()).toHaveText(copy.home.introTitle);
      expect(await page.locator('main').innerText()).not.toContain(PROPOSALS.hero.title);
    }
  });

  // #73 made the live hero's trust line plain text; the proposed hero must show it the same way, so what Dr. Woo
  // approves is what would ship (2026-12-02). Compared with the Chinese home page, which keeps the live hero.
  test('the proposed hero\'s trust line is plain text like the live one: no pill border, fill, rounding or padding', async ({ page }) => {
    const look = () => page.locator('.ui-hero .c-trust-chip').evaluate((el) => {
      const c = getComputedStyle(el);
      return { border: c.borderTopWidth, bg: c.backgroundColor, radius: c.borderTopLeftRadius, padding: c.paddingLeft, shadow: c.boxShadow };
    });
    const plain = { border: '0px', bg: 'rgba(0, 0, 0, 0)', radius: '0px', padding: '0px', shadow: 'none' };
    for (const w of [1280, 390]) {
      await page.setViewportSize({ width: w, height: 900 });
      await page.goto('/en/');
      await expect(page.locator('.ui-hero .c-trust-chip')).toHaveText(en.home.trust);
      expect(await look(), `/en/ at ${w}px`).toEqual(plain);
      await page.goto('/zh-hant/');
      expect(await look(), `/zh-hant/ at ${w}px`).toEqual(plain);
    }
  });

  test('/en/ with the proposed hero passes axe and fits 390px', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 800 });
    await page.goto('/en/');
    const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
    expect(r.violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  });

  test('the review header shows logo option B, in English and Chinese', async ({ page }) => {
    for (const path of ['/en/', '/zh-hant/', '/en/about/']) {
      await page.goto(path);
      const logo = page.locator('.ui-header .c-brand-logo img');
      await expect(logo).toHaveCount(1);
      await expect(logo).toHaveAttribute('data-proposal-logo', 'logo-option-b.svg');
      expect(await logo.getAttribute('src')).toMatch(/\/_astro\/logo-option-b\.[^/]+\.svg$/);
      expect(await logo.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
      const box = await logo.boundingBox();
      expect(box!.height).toBeGreaterThanOrEqual(56);
      expect(box!.height).toBeLessThanOrEqual(64);
    }
  });

  test('/en/logo-options/ shows three labelled options, each large, in the header, on a phone and in the footer', async ({ page }) => {
    const res = await page.goto(LOGO_PAGE);
    expect(res?.status()).toBe(200);
    await expect(page).toHaveTitle(PROPOSALS.logos.metaTitle);
    await expect(page.locator('h1')).toHaveCount(1);
    await expect(page.locator('h1')).toHaveText(PROPOSALS.logos.title);
    const sections = page.locator('[data-logo-option]');
    await expect(sections).toHaveCount(3);
    for (const [i, o] of PROPOSALS.logos.options.entries()) {
      const s = sections.nth(i);
      await expect(s.locator('h2')).toHaveText(`Option ${o.id.toUpperCase()}: ${o.name}`);
      await expect(s).toContainText(o.line);
      await expect(s.locator('figcaption')).toHaveText(Object.values(PROPOSALS.logos.views));
      const imgs = s.locator('img');
      await expect(imgs).toHaveCount(4);
      for (const img of await imgs.all()) {
        await img.scrollIntoViewIfNeeded();
        await expect(img).toHaveAttribute('alt', o.alt);
        expect(await img.getAttribute('src')).toContain(`logo-option-${o.id}.`);
        expect(await img.evaluate((el: HTMLImageElement) => el.naturalWidth)).toBeGreaterThan(0);
      }
    }
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', `https://1234.pasadenaworks.com${LOGO_PAGE}`);
    await expect(page.locator('link[rel="alternate"][hreflang]')).toHaveCount(0);
  });

  test('/en/logo-options/ passes axe and fits 390px', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 800 });
    await page.goto(LOGO_PAGE);
    const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
    expect(r.violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  });

  test('the logo options page is linked from the To do tab only, and it is not in the sitemap', async ({ page, request }) => {
    await page.goto('/en/');
    await expect(page.locator(`[data-review-tab] a[href="${LOGO_PAGE}"]`)).toHaveText(PROPOSALS.logos.navLabel);
    await expect(page.locator(`a[href="${LOGO_PAGE}"]:not([data-review-tab] a)`)).toHaveCount(0);
    const sitemap = await request.get('/sitemap.xml');
    if (sitemap.ok()) expect(await sitemap.text()).not.toContain(PROPOSALS.logos.slug);
  });
});

// The footer as the review copy shows it (src/components/SiteFooter.astro with review items: draft, guide and glossary links and the VIPOK link)
// and the "Review" tab (src/components/ReviewTab.astro). The live build has neither extra (launch.spec.ts).
test.describe('review footer and To do tab', () => {
  const PRACTICE_COUNT = DRAFTS.questions.filter((q) => q.for === 'practice').length;
  const sent = (...ids: string[]) => Object.fromEntries(ids.map((id) => [id, [{ text: 'A.', at: '2026-11-30T18:00:00.000Z' }]]));
  test.beforeEach(async ({ page }) => {
    nodding.answers = sent('Q1', 'Q2');
    await page.addInitScript(() => localStorage.setItem('1234-review-unlocked', 'true'));
  });

  for (const [path, copy, lang] of [['/en/about/', en, 'en'], ['/zh-hant/about/', zhHant, 'zh-hant'], ['/zh-hans/about/', zhHans, 'zh-hans']] as const) {
    test(`${path} footer: brand, locations, two link columns, the legal row; Walnut without hours`, async ({ page }) => {
      const w = NAV[lang];
      await page.goto(path);
      const f = page.locator('footer.ui-footer');
      await expect(f).toHaveCount(1);
      await expect(f.locator('[data-rf-col]')).toHaveCount(4);
      await expect(f.locator('h2')).toHaveText([w.groups.locations, w.careCol, w.learnCol]);
      await expect(page.locator('text=Learn more')).toHaveCount(0);
      const brand = f.locator('[data-rf-col="brand"]');
      await expect(brand).toContainText(copy.site.name);
      await expect(brand).toContainText(copy.site.nameZh);
      await expect(brand.locator('a[href="tel:+18009918881"]').first()).toContainText(w.phoneBoth);
      await expect(brand.locator('a[href="tel:+16262825388"]')).toContainText(w.phoneMain);
      await expect(brand.locator('[data-cta="book"]')).toHaveText(w.cta);
      await expect(brand.locator('[data-cta="book"]')).toHaveAttribute('href', 'tel:+18009918881');
      await expect(brand.locator('.ui-lang a')).toHaveCount(3);
      await expect(brand.locator('.c-rf-label')).toHaveCount(0);
      const visit = f.locator('[data-rf-col="visit"]');
      await expect(f.locator('[data-hours]')).toHaveCount(1);
      await expect(visit.locator('.c-rf-place').nth(0).locator('[data-hours]')).toContainText(copy.locations.alhambra.hoursSat);
      await expect(visit.locator('.c-rf-place').nth(1).locator('[data-hours]')).toHaveCount(0);
      await expect(visit.locator('.c-rf-place').nth(1).locator('a[href="tel:+18009918881"]')).toHaveText(copy.cta.message);
      const learn = f.locator('[data-rf-col="learn"] a:not([data-vipok])');
      await expect(learn.filter({ hasText: w.items.drWoo })).toHaveAttribute('href', `/${lang}/about/`);
      const vipok = f.locator('a[data-vipok]');
      await expect(vipok).toHaveAttribute('href', 'https://www.vipok.com');
      await expect(vipok).toHaveAttribute('rel', /noopener/);
      await expect(vipok).toHaveAttribute('target', '_blank');
      await expect(f.locator('.ui-footer-legal a')).toHaveCount(5);
      await expect(f.locator('.ui-footer-legal')).toContainText(copy.footer.copyright);
    });
  }

  test('the Chinese menus and footer hold the Chinese guides and glossary and the live pages, no English draft links', async ({ page }) => {
    for (const lang of ['zh-hant', 'zh-hans'] as const) {
      const w = NAV[lang];
      await page.goto(`/${lang}/`);
      await expect(page.locator('.c-sn-nav > [data-sn-group]')).toHaveCount(5);
      // Ortho-K and Locations have one live page each in Chinese, so they are plain links.
      await expect(page.locator('.c-sn-nav > a[data-sn-group="orthoK"]')).toHaveAttribute('href', `/${lang}/ortho-k/`);
      await expect(page.locator('.c-sn-nav > a[data-sn-group="locations"]')).toHaveAttribute('href', `/${lang}/contact/`);
      await expect(page.locator('.c-sn-nav > a[data-sn-group="locations"]')).toHaveText(w.items.contact);
      expect(await page.locator('[data-sn-group="learn"] .c-sn-drop a').evaluateAll((as) => as.map((a) => a.getAttribute('href')))).toEqual([`/${lang}/guides/`, `/${lang}/eye-care-terms/`]);
      await expect(page.locator('footer.ui-footer [data-rf-col="learn"] a:not([data-vipok])')).toHaveText([w.items.guides, w.items.terms, w.items.drWoo, w.items.stories, w.items.community]);
      for (const h of [...DRAFTS.pages.map((p) => draftPath(p.slug)), QUESTIONS_PATH]) await expect(page.locator(`header a[href="${h}"], footer a[href="${h}"]`)).toHaveCount(0);
      await expect(page.locator('footer.ui-footer [data-rf-col="visit"] h3 a')).toHaveCount(0);
    }
  });

  test('the phone menu shows the five groups as sections that open in place', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/en/');
    await expect(page.locator('header [data-cta="book"]')).toBeHidden();
    await page.click('[data-sn-menu]');
    await expect(page.locator('[data-sn-menu]')).toHaveAttribute('aria-expanded', 'true');
    const sections = page.locator('.c-sn-sheet details summary');
    await expect(sections).toHaveText(['Ortho-K', 'Eye care', 'Learn', 'About us', 'Locations']);
    await sections.nth(2).click();
    await expect(page.locator('.c-sn-sheet details').nth(2).locator('a')).toHaveText(['Parent questions', 'Eye care guides', 'Eye care terms']);
    for (const h of [QUESTIONS_PATH, `/en/${PROPOSALS.logos.slug}/`, draftPath('dr-woo')]) await expect(page.locator(`.c-sn-sheet a[href="${h}"]`)).toHaveCount(0);
    for (const s of await sections.all()) expect((await s.boundingBox())!.height).toBeGreaterThanOrEqual(48);
    await page.keyboard.press('Escape');
    await expect(page.locator('[data-sn-menu]')).toHaveAttribute('aria-expanded', 'false');
    // The sticky bar: one call-to-book button plus Locations.
    const bar = page.locator('[data-sticky-bar]');
    await expect(bar.locator('a')).toHaveCount(2);
    await expect(bar.locator('[data-cta="book"]')).toHaveAttribute('href', 'tel:+18009918881');
    await expect(bar.locator('[data-cta="locations"]')).toHaveAttribute('href', '/en/contact/#locations');
  });

  test('the To do tab opens and closes from the keyboard and lists what Dr. Woo has to review', async ({ page }) => {
    await page.goto('/en/about/');
    const tab = page.locator('#review-tab');
    const panel = page.locator('#review-tab-panel');
    await expect(tab).toHaveText('To do');
    await expect(tab).toHaveAttribute('aria-expanded', 'false');
    await expect(panel).toBeHidden();
    await tab.focus();
    await page.keyboard.press('Enter');
    await expect(tab).toHaveAttribute('aria-expanded', 'true');
    await expect(panel).toBeVisible();
    await expect(panel).toHaveAttribute('role', 'dialog');
    await expect(page.getByRole('dialog', { name: 'For Dr. Woo to review' })).toBeVisible();
    await expect(page.getByRole('dialog', { name: 'For Dr. Woo to review' }).locator('.c-rt-brand')).toHaveText('Nodding');
    await expect(page.locator('#review-tab-title')).toBeFocused();
    // A key to the proposed-link marker, with a sample square (2026-12-02).
    await expect(panel.locator('[data-review-tab-key]')).toHaveText('A small yellow square after a link means the link itself is proposed.');
    const sq = await panel.locator('[data-review-tab-key] .c-rt-sq').evaluate((el) => { const c = getComputedStyle(el); return [c.width, c.height, c.backgroundColor]; });
    expect(sq).toEqual(['8px', '8px', 'rgb(255, 214, 10)']);
    await expect(panel.locator('[data-rt-item="questions"] a')).toHaveAttribute('href', QUESTIONS_PATH);
    await expect(panel.locator('[data-review-tab-count]')).toHaveText(`2 of ${PRACTICE_COUNT} answered`);
    await expect(panel.locator('[data-rt-item="logos"] a')).toHaveAttribute('href', `/en/${PROPOSALS.logos.slug}/`);
    await expect(panel.locator('[data-rt-item="home"] a')).toHaveAttribute('href', '/en/');
    await expect(panel.locator('[data-rt-item="home"]')).toContainText('Proposed simpler wording');
    await expect(panel.locator('[data-rt-item="home"]')).toContainText(/\d+ passages on Home/);
    await expect(panel.locator('[data-rt-item="log"]')).toHaveCount(0);
    // The nine new pages, behind a keyboard-operable disclosure.
    const summary = panel.locator('[data-rt-item="pages"] summary');
    await expect(summary).toHaveText(`New pages (${NON_GUIDES.length})`);
    await expect(panel.locator('[data-rt-item="guides"] > a')).toHaveAttribute('href', GUIDES_PATH);
    await expect(panel.locator('[data-rt-item="guides"] > a')).toHaveText('Eye care guides');
    await summary.focus();
    await page.keyboard.press('Enter');
    const pages = panel.locator('[data-rt-item="pages"] li a');
    await expect(pages).toHaveText(NON_GUIDES.map((p) => p.title));
    for (const [i, p] of NON_GUIDES.entries()) await expect(pages.nth(i)).toHaveAttribute('href', draftPath(p.slug));
    // Esc closes and returns focus to the tab.
    await page.keyboard.press('Escape');
    await expect(panel).toBeHidden();
    await expect(tab).toHaveAttribute('aria-expanded', 'false');
    await expect(tab).toBeFocused();
    // Space reopens; a click outside closes.
    await page.keyboard.press(' ');
    await expect(panel).toBeVisible();
    await page.mouse.click(200, 400);
    await expect(panel).toBeHidden();
    // The close button closes too.
    await tab.click();
    await panel.locator('[data-review-tab-close]').click();
    await expect(panel).toBeHidden();
    await expect(tab).toBeFocused();
  });

  // 2026-12-03: "Start here" on the questions page: the twelve questions to answer first, grouped by the four pages
  // they clear. Since 2026-12-08 they are answered in the box itself (choices and all), and the full list leaves them out.
  test('the questions page starts Dr. Woo with twelve multiple-choice questions that clear four pages', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(QUESTIONS_PATH);
    const box = page.locator('[data-start-here]');
    await expect(box.locator('h2')).toHaveText('Start here: 12 questions');
    await expect(page.locator('text=Most important')).toHaveCount(0);
    await expect(box.locator('[data-start-page]')).toHaveCount(4);
    await expect(box.locator('[data-start-page] h3')).toHaveText(['For the page “Our Alhambra clinic”', 'For the page “Cost and insurance”', 'For the page “Your first visit”', 'For the page “Caring for Ortho-K lenses”']);
    // Panel titles are plain text, so a tap can't leave a half-filled form (design review, 2026-12-08).
    await expect(box.locator('[data-start-page] h3 a')).toHaveCount(0);
    const cards = box.locator('.c-q-card');
    await expect(cards).toHaveCount(12);
    // Numbered 1–12 in the order he sees them, the registry id small after.
    await expect(box.locator('.c-q-head b')).toHaveText(Array.from({ length: 12 }, (_, i) => new RegExp(`^${i + 1}\\. `)));
    await expect(cards.first().locator('.c-q-head b')).toHaveText('1. Alhambra parking and transit');
    await expect(cards.first().locator('.c-q-ref')).toHaveText('Q13');
    await expect(box).toContainText('You can send a few now and the rest later.');
    // On phones the yellow box gives up its border and side padding.
    expect(await box.evaluate((el) => { const cs = getComputedStyle(el); return [cs.borderTopStyle, cs.paddingLeft]; })).toEqual(['none', '0px']);
    await expect(box.locator('[data-start-page="first-visit"] .c-start-shared')).toHaveText('Also needs question 3, above.');
    // Every card has its choices and box right there; each answer box exists once on the page.
    for (let i = 0; i < 12; i++) await expect(cards.nth(i).locator('fieldset.c-choice').first()).toBeVisible();
    await expect(box.locator('#Q13 [data-answer="Q13"]')).toBeVisible();
    await expect(page.locator('[data-answer="Q13"]')).toHaveCount(1);
    await expect(page.locator('textarea[data-answer]')).toHaveCount(56);
    await expect(page.locator('[data-start-note]')).toContainText('12 “Start here” questions');
    // The answer form's style is rendered once.
    expect(await page.locator('style').evaluateAll((ss) => ss.filter((s) => s.textContent!.includes('.c-q-card')).length)).toBe(1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  });

  // 2026-12-02: one "Next for you:" line at the top of the panel, from live data: answer questions first, then approve
  // pages, then nothing waiting. Each state from a fake Worker (never the real one).
  test('the To do panel starts with "Next for you:" from live data: answer, then approve, then nothing waiting', async ({ page }) => {
    const practice = DRAFTS.questions.filter((q) => q.for === 'practice').map((q) => q.id);
    const approvable = DRAFTS.pages.map((p) => draftPath(p.slug));
    const approve = (pages: string[]) => { nodding.items = Object.fromEntries(approvable.map((p) => [p, { state: pages.includes(p) ? 'approved' : 'needs_review' }])); };
    approve([]);
    const next = page.locator('#review-tab-panel [data-review-tab-next]');
    const openPanel = async () => { await page.goto('/en/about/'); await page.click('#review-tab'); await expect(page.locator('#review-tab-panel')).toBeVisible(); };

    // The "Start here" questions come first (2026-12-03), linking to that list on the questions page.
    const start = (DRAFTS as { startHere?: string[] }).startHere ?? [];
    expect(start.length).toBe(12);
    await openPanel();
    await expect(next).toHaveText('Next for you: answer the 12 “Start here” questions');
    await expect(next.getByRole('link', { name: 'answer the 12 “Start here” questions' })).toHaveAttribute('href', `${QUESTIONS_PATH}#start-here`);
    // It is the first thing under the title.
    const order = await page.locator('#review-tab-panel').evaluate((p) => [...p.children].map((c) => c.className));
    expect(order.slice(0, 2)).toEqual(['c-rt-head', 'c-rt-next']);
    await expect(page.locator('[data-review-tab-count]')).toHaveText(`2 of ${practice.length} answered`);

    // With every "Start here" question answered, the line counts all the rest.
    nodding.answers = sent(...start);
    await openPanel();
    await expect(next).toHaveText(`Next for you: answer ${practice.length - 12} questions`);
    await expect(next.getByRole('link', { name: `answer ${practice.length - 12} questions` })).toHaveAttribute('href', QUESTIONS_PATH);

    nodding.answers = sent(...practice);
    approve(approvable.slice(0, 3));
    await openPanel();
    await expect(next).toHaveText(`Next for you: approve ${approvable.length - 3} pages`);
    await expect(next.locator('a')).toHaveCount(0);

    approve(approvable);
    await openPanel();
    await expect(next).toHaveText('Nothing waiting — thank you.');

    // Saving something in Nodding while the panel is open brings it up to date.
    approve(approvable.slice(1));
    await page.evaluate(() => document.dispatchEvent(new CustomEvent('nodding:changed')));
    await expect(next).toHaveText('Next for you: approve 1 page');
  });

  test('signed out, the To do panel asks for the email sign-in and shows no counts; signed in, it shows them', async ({ page }) => {
    nodding.signedIn = false;
    await page.goto('/en/about/');
    await page.click('#review-tab');
    const ask = page.locator('[data-review-tab-signin]');
    await expect(ask).toContainText('sign in with your email');
    for (const sel of ['[data-review-tab-count]', '[data-review-tab-approved]', '[data-review-tab-next]']) await expect(page.locator(sel)).toBeHidden();
    await ask.getByRole('button', { name: 'Sign in' }).click();
    await expect.poll(() => nodding.signIns).toBe(1);
    await signInElsewhere(page, nodding);
    await expect(ask).toBeHidden();
    await expect(page.locator('[data-review-tab-count]')).toHaveText(`2 of ${PRACTICE_COUNT} answered`);
  });

  test('the To do tab hides the answered count when Nodding can\'t be reached', async ({ page }) => {
    nodding.fail = { status: 0, message: 'offline' };
    await page.goto('/zh-hant/');
    await page.click('#review-tab');
    await expect(page.locator('#review-tab-panel')).toBeVisible();
    await expect(page.locator('[data-rt-item="questions"] a')).toBeVisible();
    await page.waitForTimeout(300);
    await expect(page.locator('[data-review-tab-count]')).toBeHidden();
    await expect(page.locator('[data-review-tab-next]')).toBeHidden();
  });

  // 2026-12-02: the panel scrolls, and nothing said so. A fade with "More below ↓" sits on its bottom edge while the list
  // runs past it and goes at the end. It is decorative (aria-hidden): everything it hints at is in the list itself.
  for (const [w, h] of [[1280, 900], [390, 844]] as const) {
    test(`at ${w}px the To do panel shows "More below" while its list runs past the bottom, and not at the end`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: h });
      await page.goto('/en/about/');
      await page.click('#review-tab');
      const panel = page.locator('#review-tab-panel');
      const more = panel.locator('[data-review-tab-more]');
      await expect(more).toHaveAttribute('aria-hidden', 'true');
      await expect(more).toHaveText('More below ↓');
      for (const s of await panel.locator('summary').all()) await s.click();
      const scroll = () => panel.evaluate((p) => ({ over: p.scrollHeight > p.clientHeight + 4, top: p.scrollTop }));
      expect((await scroll()).over).toBe(true);
      const shown = () => more.evaluate((el) => getComputedStyle(el).visibility === 'visible' && getComputedStyle(el).opacity === '1');
      await expect.poll(shown).toBe(true);
      // Pinned to the panel's bottom edge, inside it.
      const pb = (await panel.boundingBox())!;
      const mb = (await more.boundingBox())!;
      expect(Math.abs(mb.y + mb.height - (pb.y + pb.height))).toBeLessThanOrEqual(2);
      expect(mb.x).toBeGreaterThanOrEqual(pb.x - 1);
      expect(mb.x + mb.width).toBeLessThanOrEqual(pb.x + pb.width + 1);
      await panel.evaluate((p) => { p.scrollTop = p.scrollHeight; });
      await expect.poll(shown).toBe(false);
      await expect(panel).not.toHaveAttribute('data-rt-more', /.*/);
      // The last link is fully visible at the end, not under the fade.
      const last = (await panel.locator('.c-rt-list a').last().boundingBox())!;
      expect(last.y + last.height).toBeLessThanOrEqual(pb.y + pb.height);
      await panel.evaluate((p) => { p.scrollTop = 0; });
      await expect.poll(shown).toBe(true);
      if (w < 768) {
        const barH = await page.locator('[data-sticky-bar]').evaluate((el) => (el as HTMLElement).offsetHeight);
        expect(pb.y + pb.height).toBeLessThanOrEqual(h - 12 - barH);
      }
      const r = await new AxeBuilder({ page }).include('#review-tab-panel').withTags(['wcag2a', 'wcag2aa']).analyze();
      expect(r.violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([]);
    });
  }

  for (const [w, h] of [[1280, 900], [390, 844]] as const) {
    test(`at ${w}px the To do tab sits clear of the Feedback tab and the sticky bar; footer and panel pass axe and fit`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: h });
      await page.goto('/en/about/');
      const review = await page.locator('#review-tab').boundingBox();
      const feedback = await noddingTab(page).boundingBox();
      expect(review && feedback).toBeTruthy();
      const overlap = (a: NonNullable<typeof review>, b: NonNullable<typeof review>) =>
        a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
      expect(overlap(review!, feedback!)).toBe(false);
      expect(review!.y).toBeGreaterThan(feedback!.y + feedback!.height);
      // 19px bold; on phones (≤640px) a slim 12px tab that covers less text (UX review D9).
      const st = await page.locator('#review-tab').evaluate((e) => { const c = getComputedStyle(e); return { size: c.fontSize, weight: c.fontWeight }; });
      expect(st).toEqual({ size: w <= 640 ? '12px' : '19px', weight: '700' });
      expect(review!.height).toBeGreaterThanOrEqual(44);
      if (w <= 640) {
        // The text column stops short of the tabs (2026-12-02): no text in main runs under them.
        const tabLeft = Math.min(review!.x, feedback!.x);
        const rights = await page.locator('main .ui-wrap').evaluateAll((wraps) => wraps.map((el) => {
          const r = el.getBoundingClientRect();
          return r.right - parseFloat(getComputedStyle(el).paddingRight);
        }));
        expect(rights.length).toBeGreaterThan(0);
        for (const r of rights) expect(r).toBeLessThanOrEqual(tabLeft);
      }
      expect(review!.x + review!.width).toBeLessThanOrEqual(w);
      if (w < 768) {
        const bar = await page.locator('[data-sticky-bar]').boundingBox();
        expect(overlap(review!, bar!)).toBe(false);
      }
      // Footer: no sideways scroll, nothing under the sticky bar once scrolled to the end.
      await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(w);
      if (w < 768) {
        // The bar slides in (0.25s) once the hero's call button is off screen; measure it at rest. It rests 12px above
        // the bottom of the screen at the page's end too: the review overlay's pin layer once froze the hidden bar's
        // slide-away overflow into the page height, so the bar parked 68px up, over the To do panel.
        const barBottom = async () => { const b = await page.locator('[data-sticky-bar]').boundingBox(); return Math.round(b!.y + b!.height); };
        await expect.poll(barBottom).toBe(h - 12);
        const bar = await page.locator('[data-sticky-bar]').boundingBox();
        const last = await page.locator('.ui-footer-legal a').last().boundingBox();
        expect(last!.y + last!.height).toBeLessThanOrEqual(bar!.y);
        for (const a of await page.locator('footer.ui-footer .c-rf-links a').all()) {
          expect((await a.boundingBox())!.height, await a.innerText()).toBeGreaterThanOrEqual(44);
        }
      }
      const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
      expect(r.violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([]);
      // Open, with the page list expanded: still clear of the sticky bar, and still passes axe.
      await page.click('#review-tab');
      await page.locator('#review-tab-panel [data-rt-item="pages"] summary').click();
      const panel = await page.locator('#review-tab-panel').boundingBox();
      expect(panel!.x + panel!.width).toBeLessThanOrEqual(review!.x);
      expect(panel!.x).toBeGreaterThanOrEqual(0);
      if (w < 768) {
        const bar = await page.locator('[data-sticky-bar]').boundingBox();
        expect(panel!.y + panel!.height).toBeLessThanOrEqual(bar!.y);
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(w);
      if (w < 768) {
        // Back at the top the bar is slid away (the hero's call button is on screen); the panel still stops above the
        // place the bar slides back into, so it never ends up under it.
        await page.evaluate(() => window.scrollTo(0, 0));
        await expect(page.locator('[data-sticky-bar]')).toBeHidden();
        const barH = await page.locator('[data-sticky-bar]').evaluate((el) => (el as HTMLElement).offsetHeight);
        const top = (await page.locator('#review-tab-panel').boundingBox())!;
        expect(top.y + top.height).toBeLessThanOrEqual(h - 12 - barH);
      }
      const r2 = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
      expect(r2.violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([]);
    });
  }

  // Nodding draws its tab and panel above everything, so they step aside while the To do panel is open.
  for (const [w, h] of [[1280, 900], [390, 844]] as const) {
    test(`at ${w}px opening To do hides Nodding, and closing it any way brings Nodding back`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: h });
      await page.goto('/en/about/');
      const panel = page.locator('#review-tab-panel');
      for (const close of [() => page.keyboard.press('Escape'), () => page.click('[data-review-tab-close]'), () => page.click('#review-tab'), () => page.mouse.click(5, 300)]) {
        await page.click('#review-tab');
        await expect(panel).toBeVisible();
        await expect(noddingTab(page)).toBeHidden();
        await close();
        await expect(panel).toBeHidden();
        await expect(noddingTab(page)).toBeVisible();
      }
    });
  }

  test('the Chinese review footer passes axe and fits 390px', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/zh-hant/');
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
    const r = await new AxeBuilder({ page }).include('footer').withTags(['wcag2a', 'wcag2aa']).analyze();
    expect(r.violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([]);
  });
});

// Pictures on draft pages and guides (2026-12-01): Dr. Woo's portrait beside every guide's review line, approved
// photos and poster art where they fit, and proposed drawings (new art for Dr. Woo to approve) with a PROPOSAL tag.
test.describe('draft and guide pictures', () => {
  type Img = { src: string; langs?: string[] };
  const PAGES = DRAFTS.pages as (typeof DRAFTS.pages[number] & { guide?: boolean; images?: Img[] })[];
  const pathOf = (slug: string, guide: boolean, lang = 'en') => guide ? `/${lang}/guides/${slug}/` : `/en/${slug}/`;
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('1234-review-unlocked', 'true'));
  });

  test('every guide shows Dr. Woo’s portrait beside its review line, in all three languages', async ({ page }) => {
    for (const g of PAGES.filter((p) => p.guide)) {
      for (const [lang, alt] of [['en', en.doctor.photoAlt], ['zh-hant', zhHant.doctor.photoAlt], ['zh-hans', zhHans.doctor.photoAlt]] as const) {
        await page.goto(pathOf(g.slug, true, lang));
        const photo = page.locator('[data-draft-byline] [data-byline-photo]');
        await expect(photo, `${g.slug} ${lang}`).toHaveCount(1);
        await expect(photo).toHaveAttribute('alt', alt);
        expect(await photo.evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth > 0), `${g.slug} ${lang} loaded`).toBe(true);
      }
    }
  });

  test('each page shows its pictures with alt text; only proposed drawings carry the PROPOSAL tag', async ({ page }) => {
    for (const p of PAGES.filter((x) => x.images?.length)) {
      for (const lang of p.guide ? ['en', 'zh-hant', 'zh-hans'] : ['en']) {
        const imgs = p.images!.filter((i) => !i.langs || i.langs.includes(lang));
        await page.goto(pathOf(p.slug, Boolean(p.guide), lang));
        const figs = page.locator('[data-draft-figure]');
        await expect(figs, `${p.slug} ${lang}`).toHaveCount(imgs.length);
        for (let i = 0; i < imgs.length; i++) {
          const fig = figs.nth(i);
          await fig.scrollIntoViewIfNeeded();
          const img = fig.locator('img');
          expect((await img.getAttribute('alt'))?.trim(), `${p.slug} ${lang} #${i} alt`).toBeTruthy();
          await expect.poll(() => img.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0), { message: `${p.slug} ${lang} #${i} loads` }).toBe(true);
          const proposal = imgs[i].src.startsWith('proposal:');
          await expect(fig.locator('[data-proposal-tag]')).toHaveCount(proposal ? 1 : 0);
          if (proposal) {
            await expect(fig).toHaveAttribute('data-proposal-area', 'drawing');
            // One tag per drawing (PROPOSAL / 提案), in its dashed frame; the caption is for screen readers only.
            await expect(fig.locator('[data-proposal-tag]')).toHaveText(lang === 'en' ? 'PROPOSAL' : '提案');
            await expect(fig.locator('[data-proposal-frame]')).toHaveCount(1);
            await expect(fig.locator('figcaption.c-proposal-sr')).toHaveText(lang === 'en' ? 'Proposed drawing' : lang === 'zh-hant' ? '插圖提案' : '插图提案');
          } else {
            expect(await fig.getAttribute('data-proposal-area')).toBeNull();
          }
        }
      }
    }
  });

  test('pages with pictures pass axe and fit 390px (one per kind, both scripts)', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 800 });
    for (const path of ['/en/dr-woo/', '/en/walnut/', '/en/guides/lazy-eye/', '/zh-hant/guides/ortho-k-warning-signs/', '/zh-hans/guides/eye-rubbing/']) {
      await page.goto(path);
      const results = await new AxeBuilder({ page }).include('main').analyze();
      expect(results.violations.map((v) => v.id), path).toEqual([]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth), path).toBeLessThanOrEqual(390);
    }
  });
});

// Proposed simpler wording for live English copy (2026-12-01, grade-8 target; src/content/proposals/en.json).
test.describe('proposed simpler wording', () => {
  test.beforeEach(async ({ page }) => { await page.addInitScript(() => localStorage.setItem('1234-review-unlocked', 'true')); });

  test('/en/ortho-k/ shows the proposed safety answer and steps, each inside a PROPOSAL area', async ({ page }) => {
    await page.goto('/en/ortho-k/');
    for (const key of ['faq.a1', 'steps.s1', 'aftercare.i1'] as const) {
      const text = (PROPOSALS.copy as Record<string, string>)[key];
      const el = page.locator('[data-proposed]', { hasText: text.slice(0, 40) });
      await expect(el, key).toHaveCount(1);
      await expect(el).toHaveClass(/c-proposed/);
      expect(await el.evaluate((e) => Boolean(e.closest('[data-proposal-area], [data-proposal-member]'))), key).toBe(true);
    }
    await expect(page.locator('main')).not.toContainText(en.faq.a1);
  });

  test('the eye-care pages show their proposals; Chinese pages keep the live wording', async ({ page }) => {
    for (const slug of ['eye-exams', 'eye-surface'] as const) {
      await page.goto(`/en/ortho-k/${slug}/`);
      const proposed = Object.values((PROPOSALS.oldPages as Record<string, Record<string, string>>)[slug]);
      await expect(page.locator('[data-proposed]')).toHaveCount(proposed.length);
    }
    await page.goto('/zh-hant/ortho-k/');
    await expect(page.locator('[data-proposed]')).toHaveCount(0);
    await expect(page.locator('main')).toContainText(zhHant.faq.a1.slice(0, 20));
  });

  test('About shows the proposed bio lines but keeps the bio line about myopia word for word', async ({ page }) => {
    await page.goto('/en/about/');
    await expect(page.locator('main')).toContainText((PROPOSALS.copy as Record<string, string>)['about.bio1']);
    await expect(page.locator('main')).toContainText(en.about.bio2);
    await expect(page.locator('[data-proposed]')).toHaveCount(3);
  });
});

// How proposals are marked (2026-12-02, src/components/ProposedMarks.astro, ProposalTag.astro): each proposed area is
// drawn as it would look live, plus a 2px dashed frame and one yellow PROPOSAL tag (提案 on Chinese pages); proposed
// links end in a small yellow square. No purple marking remains, and "to confirm" highlights use a dotted underline.
test.describe('proposal marking', () => {
  const OLD = PROPOSALS.oldPages as Record<string, Record<string, string>>;
  const PASSAGE_PAGES = ['/en/ortho-k/', '/en/about/', '/en/ortho-k/eye-exams/', '/en/ortho-k/eye-surface/'];
  const PASSAGES = Object.keys(PROPOSALS.copy).length + Object.values(OLD).reduce((n, m) => n + Object.keys(m).length, 0);
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('1234-review-unlocked', 'true'));
  });

  // Every [data-proposed] passage sits in exactly one area; every area has one frame with one tag.
  const areaReport = (page: Page) => page.evaluate(() => {
    const areas = [...document.querySelectorAll('main [data-proposal-area="wording"]')];
    const passages = [...document.querySelectorAll('main [data-proposed]')];
    const areaOf = (el: Element) => {
      const a = el.closest('[data-proposal-area="wording"]');
      if (a) return a;
      let m: Element | null = el.closest('[data-proposal-member]');
      while (m && !m.hasAttribute('data-proposal-area')) m = m.previousElementSibling;
      return m;
    };
    return {
      passages: passages.length,
      orphans: passages.filter((p) => !areaOf(p)).map((p) => p.textContent!.slice(0, 40)),
      areas: areas.length,
      tagsPerArea: areas.map((a) => a.querySelectorAll(':scope > [data-proposal-frame] > [data-proposal-tag]').length),
      tagsInMain: document.querySelectorAll('main [data-proposal-tag]').length,
      labels: areas.map((a) => a.querySelectorAll('.c-proposal-sr').length),
    };
  });

  test(`the ${PASSAGES} proposed passages each sit in an area with one PROPOSAL tag; neighbours share one`, async ({ page }) => {
    let total = 0;
    for (const path of PASSAGE_PAGES) {
      await page.goto(path);
      const r = await areaReport(page);
      total += r.passages;
      expect(r.orphans, path).toEqual([]);
      expect(r.areas, path).toBeGreaterThan(0);
      expect(r.areas, `${path}: no more areas than passages`).toBeLessThanOrEqual(r.passages);
      expect(r.tagsPerArea.every((n) => n === 1), path).toBe(true);
      expect(r.tagsInMain, path).toBe(r.areas);
      expect(r.labels.every((n) => n >= 1), `${path}: screen-reader label`).toBe(true);
    }
    expect(total).toBe(PASSAGES);
    // Neighbouring passages form one area with one tag (e.g. consecutive paragraphs and list items on Eye Exams).
    await page.goto('/en/ortho-k/eye-exams/');
    expect(await page.locator('main [data-proposal-run]').count()).toBeGreaterThan(0);
    expect(await page.locator('main [data-proposal-member] [data-proposal-tag]').count()).toBe(0);
  });

  test('at 390px every proposal frame and tag stays inside the screen, at least 4px from each edge', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    for (const path of ['/en/', ...PASSAGE_PAGES, '/en/logo-options/', `/en/guides/${(DRAFTS.pages.find((p) => (p as { guide?: boolean }).guide)!).slug}/`]) {
      await page.goto(path);
      await page.evaluate(() => document.fonts.ready);
      const out = await page.evaluate(() => [...document.querySelectorAll('[data-proposal-frame], [data-proposal-tag]')].map((el) => {
        const r = el.getBoundingClientRect();
        return { cls: (el as HTMLElement).className, left: Math.round(r.left), right: Math.round(r.right), w: r.width };
      }).filter((x) => x.w > 0 && (x.left < 4 || x.right > 386)));
      expect(out, path).toEqual([]);
    }
  });

  test('/en/ shows one tag for the proposed hero and one for the proposed intro', async ({ page }) => {
    await page.goto('/en/');
    await expect(page.locator('.ui-hero-text[data-proposal-area="wording"] > [data-proposal-frame] > [data-proposal-tag]')).toHaveCount(1);
    await expect(page.locator('main [data-proposal-tag]')).toHaveCount(2);
    expect((await areaReport(page)).orphans).toEqual([]);
  });

  test('the PROPOSAL tag and frame look as specified', async ({ page }) => {
    await page.goto('/en/ortho-k/eye-surface/');
    const tag = page.locator('main [data-proposal-tag]').first();
    await expect(tag).toHaveText('PROPOSAL');
    const s = await tag.evaluate((el) => { const c = getComputedStyle(el); return [c.backgroundColor, c.color, c.borderTopWidth, c.borderTopStyle, c.borderTopColor, c.borderTopLeftRadius, c.fontSize, c.fontWeight]; });
    expect(s).toEqual(['rgb(255, 214, 10)', 'rgb(0, 0, 0)', '1px', 'solid', 'rgb(0, 0, 0)', '0px', '12px', '700']);
    const frame = page.locator('main [data-proposal-frame]').first();
    const f = await frame.evaluate((el) => { const c = getComputedStyle(el); return [c.borderTopWidth, c.borderTopStyle, c.borderTopLeftRadius, c.pointerEvents]; });
    expect(f).toEqual(['2px', 'dashed', '0px', 'none']);
    // The frame is hidden from screen readers; the area's first passage starts with a visually hidden label.
    await expect(frame).toHaveAttribute('aria-hidden', 'true');
    await expect(page.locator('main .c-proposal-sr').first()).toHaveText('Proposed wording:');
  });

  test('the header logo is one proposed area with one tag, in all three languages', async ({ page }) => {
    for (const [path, word, label] of [['/en/', 'PROPOSAL', 'proposed logo'], ['/zh-hant/', '提案', '標誌提案'], ['/zh-hans/', '提案', '标志提案']] as const) {
      await page.goto(path);
      const brand = page.locator('.ui-header a.c-brand-logo');
      await expect(brand).toHaveAttribute('data-proposal-area', 'logo');
      await expect(brand.locator('[data-proposal-tag]')).toHaveText(word);
      await expect(brand.locator('[data-proposal-tag]')).toBeVisible();
      await expect(page.locator('.ui-header [data-proposal-tag]')).toHaveCount(1);
      expect(await brand.evaluate((a) => a.textContent), path).toContain(label);
    }
  });

  test('/en/logo-options/ tags each option once', async ({ page }) => {
    await page.goto(`/en/${PROPOSALS.logos.slug}/`);
    for (const id of ['a', 'b', 'c']) {
      await expect(page.locator(`[data-logo-option="${id}"] [data-proposal-tag]`)).toHaveCount(1);
      await expect(page.locator(`[data-proposal-area="logo-${id}"] [data-proposal-tag]`)).toHaveText('PROPOSAL');
    }
  });

  test('proposed links end in a small yellow square (none in 20px+ display text)', async ({ page }) => {
    for (const [path, n] of [['/en/', 3], ['/zh-hant/', 1]] as const) {
      await page.goto(path);
      const links = page.locator('[data-proposal-link]');
      await expect(links, path).toHaveCount(n);
      for (const a of await links.all()) {
        const r = await a.evaluate((el) => {
          const sq = el.querySelector('.c-proposal-square')!;
          const c = getComputedStyle(sq);
          const box = sq.getBoundingClientRect();
          return { fs: parseFloat(getComputedStyle(el).fontSize), state: el.getAttribute('data-proposal-link'), display: c.display, w: box.width, h: box.height, bg: c.backgroundColor, border: `${c.borderTopWidth} ${c.borderTopStyle} ${c.borderTopColor}`, hidden: sq.getAttribute('aria-hidden') };
        });
        expect(r.hidden).toBe('true');
        if (r.fs >= 20) { expect(r.state).toBe('large'); expect(r.display).toBe('none'); continue; }
        // (A flex link blockifies the square; it is still an 8px box after the text.)
        expect(r.display).not.toBe('none');
        expect(r).toMatchObject({ w: 8, h: 8, bg: 'rgb(255, 214, 10)', border: '1px solid rgb(0, 0, 0)' });
      }
    }
  });

  test('no purple proposal marking remains', async ({ page }) => {
    for (const path of ['/en/', ...PASSAGE_PAGES]) {
      await page.goto(path);
      expect(await page.content(), path).not.toMatch(/6B46C1/i);
      const purple = await page.evaluate(() => [...document.querySelectorAll('main *')].filter((el) => /107, 70, 193/.test(getComputedStyle(el).boxShadow + getComputedStyle(el).borderLeftColor)).length);
      expect(purple, path).toBe(0);
    }
  });

  test('"to confirm" highlights keep the pale wash with a dotted dark-gold underline', async ({ page }) => {
    await page.goto(draftPath('dr-woo'));
    const gap = page.locator('[data-draft-gap]').first();
    const s = await gap.evaluate((el) => { const c = getComputedStyle(el); return [c.backgroundColor, c.textDecorationLine, c.textDecorationStyle, c.textDecorationColor, c.textDecorationThickness]; });
    expect(s).toEqual(['rgb(252, 235, 168)', 'underline', 'dotted', 'rgb(139, 101, 8)', '2px']);
  });

  test('marked pages pass axe and fit 390px', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    for (const path of ['/en/ortho-k/', '/en/ortho-k/eye-exams/', '/zh-hant/', '/en/guides/lazy-eye/']) {
      await page.goto(path);
      const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
      expect(r.violations.map((v) => `${v.id}: ${v.nodes.length}`), path).toEqual([]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth), path).toBeLessThanOrEqual(390);
    }
  });
});

// The review copy's "Eye care terms" glossary and term pop-ups (2026-12-01, N-31; src/lib/glossary.ts,
// src/features/glossary/). The live build has neither (scripts/draft-guard.mjs, launch.spec.ts).
test.describe('glossary and term pop-ups', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('1234-review-unlocked', 'true'));
  });

  for (const [lang, title] of [['en', 'Eye care terms'], ['zh-hant', '護眼名詞解釋'], ['zh-hans', '护眼名词解释']] as const) {
    test(`/${lang}/eye-care-terms/ lists every term with an anchor, no notes, passes axe and fits 390px`, async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto(`/${lang}/eye-care-terms/`);
      await expect(page.locator('h1')).toHaveText(title);
      await expect(page.locator('[data-term-entry]')).toHaveCount(GLOSSARY_DATA.terms.length);
      await expect(page.locator('#glaucoma dt')).toBeVisible();
      for (const t of GLOSSARY_DATA.terms.filter((x) => x.note)) expect(await page.locator('main').innerText()).not.toContain(t.note!.slice(0, 40));
      await expect(page.locator('main .c-term')).toHaveCount(0);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
      const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
      expect(r.violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([]);
    });
  }

  test('terms are underlined once per page, never in headings, links or patient reviews', async ({ page }) => {
    await page.goto('/en/ortho-k/eye-exams/');
    const terms = page.locator('main .c-term');
    expect(await terms.count()).toBeGreaterThan(0);
    const ids = await terms.evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.term));
    expect(new Set(ids).size).toBe(ids.length);
    expect(await page.locator('h1 .c-term, h2 .c-term, h3 .c-term, a .c-term, nav .c-term, footer .c-term').count()).toBe(0);
    await page.goto('/en/testimonials/');
    expect(await page.locator('.c-review .c-term, blockquote .c-term').count()).toBe(0);
    await page.goto('/zh-hant/ortho-k/');
    // 角膜 (cornea) never fires inside 角膜塑型 (Ortho-K).
    for (const t of await page.locator('main .c-term').allTextContents()) expect(t).not.toMatch(/^角膜塑型/);
  });

  test('a term opens a definition with a link to the glossary, by keyboard and by tap; Escape closes it', async ({ page }) => {
    await page.goto('/en/ortho-k/eye-exams/');
    const term = page.locator('main .c-term').first();
    await term.scrollIntoViewIfNeeded();
    await term.focus();
    await page.keyboard.press('Enter');
    const pop = page.locator('.c-term-pop');
    await expect(pop).toBeVisible();
    await expect(term).toHaveAttribute('aria-expanded', 'true');
    const id = await term.getAttribute('data-term');
    await expect(pop.locator('a')).toHaveAttribute('href', `/en/eye-care-terms/#${id}`);
    await expect(pop.locator('.c-term-pop-text')).toHaveText(GLOSSARY_DATA.terms.find((t) => t.id === id)!.en.short);
    await page.keyboard.press('Escape');
    await expect(pop).toBeHidden();
    await expect(term).toBeFocused();
    const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
    expect(r.violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([]);
  });

  test('on a phone a tap opens the definition, it fits the screen, and a second tap outside closes it', async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    await ctx.addInitScript(() => localStorage.setItem('1234-review-unlocked', 'true'));
    const page = await ctx.newPage();
    await fakeNodding(page);
    await page.goto('/zh-hant/ortho-k/eye-exams/');
    const term = page.locator('main .c-term').first();
    await term.scrollIntoViewIfNeeded();
    await term.tap();
    const pop = page.locator('.c-term-pop');
    await expect(pop).toBeVisible();
    const box = (await pop.boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(390);
    await page.locator('main h1').tap();
    await expect(pop).toBeHidden();
    await ctx.close();
  });
});

// Approvals: the status banner on every draft page and guide, its button (which opens Nodding, where the approver presses
// Approve), and the ✓ in the banner, the To do tab and the guides index.
test.describe('approvals', () => {
  test.use({ timezoneId: 'America/Los_Angeles' });
  const page_ = (slug: string) => DRAFTS.pages.find((p) => p.slug === slug)! as typeof DRAFTS.pages[number] & { guide?: boolean; plannedDate?: string };
  const FAQ = page_('faq');
  const AGE = page_('ortho-k-age');
  const AGE_PATH = draftPath(AGE.slug);
  const AT = '2026-12-02T18:00:00.000Z';
  const answer = (...ids: string[]) => { for (const id of ids) nodding.answers[id] = [{ text: 'An answer.', at: AT }]; };
  const banner = (page: Page) => page.locator('[data-approval-banner]');
  const approveBtn = (page: Page) => banner(page).getByRole('button', { name: /Approve for publishing/ });
  const axe = async (page: Page) => expect((await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze()).violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([]);

  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('1234-review-unlocked', 'true'));
  });

  for (const [w, h] of [[1280, 900], [390, 844]] as const) {
    test(`at ${w}px a draft page with open questions shows "needs review" and a disabled button with the count; axe and fit`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: h });
      answer(...FAQ.questions.slice(0, 3));
      await page.goto('/en/faq/');
      const banner = page.locator('[data-approval-banner]');
      await expect(banner.locator('[data-approval-left]')).toBeVisible();
      await expect(banner).toHaveAttribute('data-approval-item', 'draft:faq');
      await expect(banner.locator('[data-approval-status]')).toHaveText('Not published — needs review');
      const btn = banner.getByRole('button', { name: /Approve for publishing/ });
      await expect(btn).toHaveCount(1);
      const left = FAQ.questions.slice(3);
      await expect(btn.locator('[data-approval-left]')).toHaveText(`Answer ${left.length} questions to approve`);
      await expect(btn).toBeDisabled();
      // One full-width row per open question, "Question 4: <topic> →" (2026-12-02; they were 44px "Q4" boxes).
      const todo = banner.locator('[data-approval-q]:visible a');
      const topic = (id: string) => DRAFTS.questions.find((x) => x.id === id)!.topic;
      await expect(todo).toHaveText(left.map((q) => `Question ${q.slice(1)}: ${topic(q)}→`));
      await expect(banner.getByRole('link', { name: `Question ${left[0].slice(1)}: ${topic(left[0])}`, exact: true })).toBeVisible();
      for (const [i, q] of left.entries()) await expect(todo.nth(i)).toHaveAttribute('href', `${QUESTIONS_PATH}#${q}`);
      await expect(banner.locator('[data-approval-more]')).toBeHidden();
      const listW = (await banner.locator('[data-approval-todo] ul').boundingBox())!.width;
      for (const a of await todo.all()) {
        const box = (await a.boundingBox())!;
        expect(box.height).toBeGreaterThanOrEqual(44);
        expect(Math.abs(box.width - listW)).toBeLessThanOrEqual(1);
      }
      const xs = await Promise.all((await todo.all()).map(async (a) => (await a.boundingBox())!.x));
      expect(new Set(xs.map(Math.round)).size).toBe(1);
      if (w < 768) {
        // Brought into view (as a tap on "to confirm" or a keyboard focus does), the last row stops above the place the
        // sticky call bar rests (12px up from the bottom), whether or not the bar has slid in yet.
        await todo.last().evaluate((el) => el.scrollIntoView({ block: 'end' }));
        const barH = await page.locator('[data-sticky-bar]').evaluate((el) => (el as HTMLElement).offsetHeight);
        const last = (await todo.last().boundingBox())!;
        expect(last.y + last.height).toBeLessThanOrEqual(h - 12 - barH);
      }
      await expect(banner.locator('[data-approval-note]')).toContainText('It is not a signature.');
      await expect(banner.locator('[data-approval-note]')).toContainText('Only James can undo an approval.');
      const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
      expect(r.violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(w);
    });
  }

  for (const [w, h] of [[1280, 900], [390, 844]] as const) {
    test(`at ${w}px with every question answered the button opens Nodding at Review; once approved there, the ✓ shows`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: h });
      answer(...FAQ.questions);
      await page.goto('/en/faq/');
      await expect(approveBtn(page)).toBeEnabled();
      await expect(banner(page).locator('[data-approval-todo]')).toBeHidden();
      const how = banner(page).getByText('The button opens the Feedback panel, where you press Approve.');
      await expect(how).toBeVisible();
      await approveBtn(page).click();
      await expect.poll(() => nodding.opened).toEqual(['review']);
      await expect(banner(page)).toHaveAttribute('data-approval-state', 'needs-review'); // opening it approves nothing

      nodding.items['/en/faq/'] = { state: 'approved', at: AT };
      await page.evaluate(() => document.dispatchEvent(new CustomEvent('nodding:changed')));
      await expect(banner(page).locator('[data-approval-status]')).toHaveText('✓ Approved — OK to post');
      await expect(banner(page).locator('[data-approval-detail]')).toHaveText('by Dr. Woo, December 2, 2026');
      await expect(banner(page)).toHaveAttribute('data-approval-state', 'approved');
      await expect(approveBtn(page)).toBeHidden();
      await expect(how).toBeHidden(); // it goes with the button
      await page.click('#review-tab');
      const panel = page.locator('#review-tab-panel');
      await expect(panel.locator('[data-review-tab-approved]')).toHaveText('1 of 33 approved');
      await panel.locator('[data-rt-item="pages"] summary').click();
      await expect(panel.locator('[data-approval-key="draft:faq"] [data-approval-mark]')).toHaveText('✓ approved');
      await expect(panel.locator('[data-approval-key="draft:faq"] [data-approval-mark]')).toBeVisible();
      await expect(panel.locator('[data-approval-key="draft:first-visit"] [data-approval-mark]')).toBeHidden();
      await axe(page);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(w);
    });
  }

  test('a guide\'s Chinese pages link to the English one to approve; its one approval shows in all three languages and on the index', async ({ page }) => {
    for (const lang of ['zh-hant', 'zh-hans']) {
      await page.goto(`/${lang}/guides/${AGE.slug}/`);
      await expect(banner(page).locator('[data-approval-left]')).toHaveText(`Answer ${AGE.questions.length} questions to approve`);
      await expect(banner(page).locator('[data-approval-english]')).toBeHidden();
    }
    answer(...AGE.questions);
    await page.goto(`/zh-hant/guides/${AGE.slug}/`);
    await expect(approveBtn(page)).toHaveCount(0);
    await axe(page);
    await banner(page).getByRole('link', { name: 'Approve on the English page' }).click();
    await expect(page).toHaveURL(new RegExp(`${AGE_PATH}$`));
    await expect(approveBtn(page)).toBeEnabled();
    await expect(banner(page).locator('[data-guide-planned]')).toHaveText(plannedEn(AGE.plannedDate!));
    await expect(banner(page).locator('[data-approval-note]')).toContainText('One approval covers the English page and both Chinese versions.');

    nodding.items[AGE_PATH] = { state: 'approved', at: AT };
    for (const lang of ['zh-hant', 'zh-hans']) {
      await page.goto(`/${lang}/guides/${AGE.slug}/`);
      await expect(page.locator('[data-approval-status]')).toHaveText('✓ Approved — OK to post');
      await expect(page.locator('[data-approval-detail]')).toHaveText('by Dr. Woo, December 2, 2026');
      await expect(page.locator('[data-guide-planned]')).toHaveText(plannedZh(AGE.plannedDate!, lang));
      await expect(banner(page).locator('[data-approval-english]')).toBeHidden();
    }
    for (const [w, h] of [[1280, 900], [390, 844]] as const) {
      await page.setViewportSize({ width: w, height: h });
      await page.goto(GUIDES_PATH);
      await expect(page.locator(`[data-guide="${AGE.slug}"] [data-approval-status]`)).toHaveText('✓ Approved — OK to post');
      await expect(page.locator(`[data-guide="${AGE.slug}"] [data-approval-banner]`)).toHaveAttribute('data-approval-state', 'approved');
      await expect(page.locator('[data-guide]:not([data-guide="ortho-k-age"]) [data-approval-state="needs-review"]')).toHaveCount(23);
      // The index shows state only: no buttons there.
      await expect(page.getByRole('button', { name: /Approve for publishing/ })).toHaveCount(0);
      // Room between each guide's title and its status (they touched before 2026-12-02).
      const gap = await page.locator(`[data-guide="${AGE.slug}"]`).evaluate((li) =>
        li.querySelector('[data-approval-banner]')!.getBoundingClientRect().top - li.querySelector('h3')!.getBoundingClientRect().bottom);
      expect(gap).toBeGreaterThanOrEqual(8);
      await axe(page);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(w);
    }
    await page.click('#review-tab');
    await expect(page.locator('[data-review-tab-approved]')).toHaveText('1 of 33 approved');
    await page.locator('[data-rt-item="guides"] summary').click();
    await expect(page.locator(`[data-rt-item="guides"] [data-approval-key="guide:${AGE.slug}"] [data-approval-mark]`)).toBeVisible();
  });

  test('changes asked for: the banner says who and when, and the page can still be approved', async ({ page }) => {
    answer(...FAQ.questions);
    nodding.items['/en/faq/'] = { state: 'changes', by: 'Elaine', at: AT };
    await page.goto('/en/faq/');
    await expect(page.locator('[data-approval-status]')).toHaveText('Changes asked for');
    await expect(page.locator('[data-approval-detail]')).toHaveText('by Elaine, December 2, 2026');
    await expect(approveBtn(page)).toBeEnabled();
  });

  test('signed out: the banner asks for the email sign-in instead of guessing the status; signed in, it shows it', async ({ page }) => {
    nodding.signedIn = false;
    nodding.items['/en/faq/'] = { state: 'approved', at: AT };
    await page.goto('/en/faq/');
    await expect(page.locator('[data-approval-status]')).toHaveText('Sign in to see its status');
    await expect(approveBtn(page)).toBeHidden();
    await axe(page);
    await banner(page).getByRole('button', { name: 'Sign in with your email' }).click();
    await expect.poll(() => nodding.signIns).toBe(1);
    await signInElsewhere(page, nodding);
    await expect(page.locator('[data-approval-status]')).toHaveText('✓ Approved — OK to post');
    await expect(banner(page).getByRole('button', { name: 'Sign in with your email' })).toBeHidden();
  });

  test('with more than six open questions the banner lists six, then "+N more on the questions page"', async ({ page }) => {
    // No draft has more than six questions yet: serve /en/faq/ with three extra (real) question ids on its banner.
    const extra = DRAFTS.questions.map((x) => x.id).filter((id) => !FAQ.questions.includes(id)).slice(0, 3);
    await page.route('**/en/faq/', async (route) => {
      const res = await route.fetch();
      const all = JSON.stringify([...FAQ.questions, ...extra]).replace(/"/g, '&quot;');
      const rows = extra.map((id) => `<li data-approval-q="${id}" hidden><a href="${QUESTIONS_PATH}#${id}"><span>Question ${id.slice(1)}</span></a></li>`).join('');
      const html = (await res.text())
        .replace(/data-approval-questions="[^"]*"/, `data-approval-questions="${all}"`)
        .replace('<li data-approval-more', `${rows}<li data-approval-more`);
      await route.fulfill({ response: res, body: html });
    });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/en/faq/');
    const banner = page.locator('[data-approval-banner]');
    await expect(banner.locator('[data-approval-left]')).toHaveText(`Answer ${FAQ.questions.length + 3} questions to approve`);
    await expect(banner.locator('[data-approval-q]:visible')).toHaveCount(6);
    const more = banner.locator('[data-approval-more]');
    await expect(more).toBeVisible();
    await expect(more.locator('a')).toHaveText('+3 more on the questions page→');
    await expect(more.locator('a')).toHaveAttribute('href', QUESTIONS_PATH);
    expect((await more.locator('a').boundingBox())!.height).toBeGreaterThanOrEqual(44);
    // Answer two of the six shown: the next two move up, and the "more" count drops.
    answer(FAQ.questions[0], FAQ.questions[1]);
    await page.reload();
    await expect(banner.locator('[data-approval-q]:visible')).toHaveCount(6);
    await expect(banner.locator('[data-approval-q]:visible').first()).toHaveAttribute('data-approval-q', FAQ.questions[2]);
    await expect(more.locator('a')).toHaveText('+1 more on the questions page→');
    const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
    expect(r.violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  });

  test('a posted page says so with the date; the button never shows', async ({ page }) => {
    nodding.items['/en/faq/'] = { state: 'posted', at: AT, postedAt: '2027-01-05T18:00:00.000Z' };
    await page.goto('/en/faq/');
    await expect(page.locator('[data-approval-status]')).toHaveText('✓ Posted (January 5, 2027)');
    await expect(page.locator('[data-approval-detail]')).toHaveText('Approved by Dr. Woo, December 2, 2026');
    await expect(page.locator('[data-approval-banner]')).toHaveAttribute('data-approval-state', 'posted');
    await expect(page.getByRole('button', { name: /Approve for publishing/ })).toBeHidden();
  });

  for (const how of ['its calls fail', 'it never loads'] as const) {
    test(`when Nodding can't be reached (${how}): a quiet note, no button to press, no count in the To do tab`, async ({ page }) => {
      if (how === 'it never loads') nodding.missing = true;
      else nodding.fail = { status: 0, message: 'offline' };
      await page.goto('/en/faq/');
      await expect(page.locator('[data-approval-offline]')).toBeVisible({ timeout: 10_000 });
      await expect(page.locator('[data-approval-offline]')).toHaveText('Couldn’t check the approval status right now. Please try again later.');
      await expect(page.locator('[data-approval-status]')).toHaveText('Not published — needs review');
      await expect(approveBtn(page)).toBeHidden();
      await page.click('#review-tab');
      await page.waitForTimeout(300);
      await expect(page.locator('[data-review-tab-approved]')).toBeHidden();
    });
  }
});
