import { test, expect } from '@playwright/test';
import DRAFTS from '../../src/content/drafts/en.json' with { type: 'json' };
import PROPOSALS from '../../src/content/proposals/en.json' with { type: 'json' };
import en from '../../src/content/copy/en.json' with { type: 'json' };
import zhHant from '../../src/content/copy/zh-hant.json' with { type: 'json' };
import { LOCALES, PAGES, pathFor } from '../../src/i18n/locales';

// The default build is the live site (1234orthok.com): indexable, no review overlay.
test('live pages have no noindex, no review overlay, and a canonical on www.1234orthok.com', async ({ page }) => {
  await page.goto('/en/about/');
  await expect(page.locator('meta[name="robots"]')).toHaveCount(0);
  await expect(page.locator('script[src*="_review"]')).toHaveCount(0);
  await expect(page.locator('#review-gate-overlay')).toHaveCount(0);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', 'https://www.1234orthok.com/en/about/');
});

test('hreflang alternates point at the live domain', async ({ page }) => {
  await page.goto('/zh-hant/');
  const hrefs = await page.$$eval('link[rel="alternate"]', (ls) => ls.map((l) => (l as HTMLLinkElement).href));
  expect(hrefs).toHaveLength(4); // three languages + x-default (English)
  for (const h of hrefs) expect(h.startsWith('https://www.1234orthok.com/')).toBe(true);
});

test('live pages load Google Analytics with Google signals off', async ({ page }) => {
  await page.goto('/en/');
  await expect(page.locator('script[src="https://www.googletagmanager.com/gtag/js?id=G-ZS9T686F3W"]')).toHaveCount(1);
  const inline = await page.locator('script:not([src])').allTextContents();
  expect(inline.some((t) => t.includes('allow_google_signals: false') && t.includes('allow_ad_personalization_signals: false'))).toBe(true);
});

test('"/" forwards straight to the English home without showing a link page', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveURL(/\/en\/$/);
  await expect(page.locator('h1')).toHaveCount(1);
});

// Mirrors draftPath / QUESTIONS_PATH in src/lib/drafts.ts (see deploy.spec.ts for why it isn't imported).
const DRAFT_HREFS = [...DRAFTS.pages.map((p) => `/en/${p.slug}/`), '/en/questions/'];

test('draft pages and the questions page are not built into the live site and nothing links to them', async ({ page, request }) => {
  for (const path of ['/en/faq/', '/en/alhambra/', '/en/questions/']) expect((await request.get(path)).status(), path).toBe(404);
  for (const path of ['/en/', '/en/ortho-k/']) {
    await page.goto(path);
    const hrefs = await page.$$eval('a[href]', (as) => as.map((a) => new URL((a as HTMLAnchorElement).href).pathname));
    expect(hrefs.filter((h) => DRAFT_HREFS.includes(h) || DRAFT_HREFS.includes(`${h}/`)), path).toEqual([]);
    await expect(page.locator('[data-draft-gap]')).toHaveCount(0);
  }
});

// Structured data (JSON-LD) on Home and About only.
const ld = async (page: import('@playwright/test').Page) =>
  (await page.locator('script[type="application/ld+json"]').allTextContents()).map((t) => JSON.parse(t));

test('/en/ has one JSON-LD script with an Organization, two Optometrists and Dr. Woo', async ({ page }) => {
  await page.goto('/en/');
  const blocks = await ld(page);
  expect(blocks).toHaveLength(1);
  const graph = blocks[0]['@graph'];
  expect(graph.filter((n: any) => n['@type'] === 'Optometrist')).toHaveLength(2);
  expect(graph.filter((n: any) => n['@type'] === 'Organization')).toHaveLength(1);
  expect(graph.find((n: any) => n['@type'] === 'Person').name).toBe('Dr. Paul T. Woo, Optometrist');
  // Absolute URL to the built header logo, the old-site logo, built as webp like the header img (restored 2026-11-30).
  expect(graph.find((n: any) => n['@type'] === 'Organization').logo).toMatch(/^https:\/\/www\.1234orthok\.com\/_astro\/1234orthok-com-051\.[^/]+\.(png|webp)$/);
});

test('/zh-hant/ also carries the Home graph', async ({ page }) => {
  await page.goto('/zh-hant/');
  const blocks = await ld(page);
  expect(blocks).toHaveLength(1);
  expect(blocks[0]['@graph'].filter((n: any) => n['@type'] === 'Optometrist')).toHaveLength(2);
});

test('/en/about/ has the Person and a breadcrumb trail; /en/contact/ has the practice and the trail', async ({ page }) => {
  await page.goto('/en/about/');
  const blocks = await ld(page);
  expect(blocks.map((b) => b['@type'])).toEqual(['Person', 'BreadcrumbList']);
  expect(blocks[0].alumniOf).toHaveLength(2);
  expect(blocks[1].itemListElement.map((i) => i.name)).toEqual([en.nav.home, en.nav.about]);
  await page.goto('/en/contact/');
  const contact = await ld(page);
  expect(contact.map((b) => b['@type'] ?? '@graph')).toEqual(['@graph', 'BreadcrumbList']);
  expect(contact[0]['@graph'].filter((n: any) => n['@type'] === 'Optometrist')).toHaveLength(2);
});

// Review-copy proposals (src/content/proposals/en.json) stay off the live site: the live hero, the
// old-site header logo, no logo options page and no proposal logo anywhere (scripts/draft-guard.mjs too).
test('the live /en/ keeps the live hero and intro, with none of the proposed wording', async ({ page }) => {
  await page.goto('/en/');
  await expect(page.locator('.ui-hero .ui-eyebrow')).toHaveText(en.home.eyebrow);
  await expect(page.locator('.ui-hero h1')).toContainText(en.home.title);
  await expect(page.locator('.ui-hero h1 .ui-mark')).toHaveText(en.home.mark);
  await expect(page.locator('.ui-hero p.ui-lead')).toHaveText(en.home.lead);
  await expect(page.locator('main h2').first()).toHaveText(en.home.introTitle);
  const html = await page.content();
  for (const s of Object.values(PROPOSALS.hero)) expect(html).not.toContain(s);
});

test('the logo options page is not built, nothing links to it, and no page loads a proposal logo', async ({ page, request }) => {
  expect((await request.get(`/en/${PROPOSALS.logos.slug}/`)).status()).toBe(404);
  for (const path of ['/en/', '/zh-hant/', '/en/about/']) {
    await page.goto(path);
    const logo = page.locator('.ui-header .c-brand-logo img');
    expect(await logo.getAttribute('src')).toMatch(/1234orthok-com-051/);
    await expect(page.locator('[data-proposal-logo]')).toHaveCount(0);
    const html = await page.content();
    expect(html, path).not.toContain('logo-option-');
    expect(html, path).not.toContain(`/en/${PROPOSALS.logos.slug}`);
  }
});

// The live footer (src/components/SiteFooter.astro, live 2026-12-01): four columns by purpose and the legal row,
// with no draft links and no VIPOK link (that waits on the attorney; scripts/draft-guard.mjs too).
test('the live footer: four columns by purpose, no draft or location-page links, no VIPOK link', async ({ page }) => {
  for (const [path, copy] of [['/en/', en], ['/zh-hant/about/', zhHant]] as const) {
    await page.goto(path);
    const f = page.locator('footer.ui-footer');
    await expect(f).toHaveCount(1);
    await expect(f.locator('[data-rf-col]')).toHaveCount(4);
    await expect(f.locator('h2')).toHaveText([copy.footer.visit, copy.footer.parents, copy.footer.practice]);
    await expect(f.locator('[data-rf-col="parents"] a')).toHaveText([copy.oldPages['eye-exams'].title, copy.oldPages['eye-surface'].title]);
    await expect(f.locator('[data-rf-col="practice"] a')).toHaveText([copy.nav.about, copy.nav['ortho-k'], copy.nav.testimonials, copy.nav.community]);
    await expect(f.locator('[data-rf-col="visit"] h3 a')).toHaveCount(0);
    await expect(f.locator('a[data-vipok]')).toHaveCount(0);
    await expect(f.locator('[data-rf-col="brand"] a[href="tel:18009918881"]')).toHaveCount(1);
    await expect(f.locator('.ui-footer-legal a')).toHaveCount(5);
  }
});

test('no live page has a VIPOK link or the Review tab', async ({ page }) => {
  for (const path of ['/en/', '/en/ortho-k/', '/zh-hans/', '/zh-hant/about/']) {
    await page.goto(path);
    await expect(page.locator('a[href*="vipok.com" i]')).toHaveCount(0);
    await expect(page.locator('#review-tab, [data-review-tab]')).toHaveCount(0);
    const html = await page.content();
    expect(html, path).not.toContain('For Dr. Woo to review');
    expect(html, path).not.toMatch(/ReviewTab|review-tab-client/);
  }
});

test('the live mobile menu has Home and the four main pages only', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/en/');
  await page.click('[data-ui-menu]');
  await expect(page.locator('.ui-sheet-links a')).toHaveText([en.nav.home, en.nav.about, en.nav['ortho-k'], en.nav.testimonials, en.nav.contact]);
});

// Search and link-preview basics (2026-12-01): every live page (PAGES × LOCALES, as in the sitemap) has a unique title, a description
// (the five notices too, since 2026-12-01), an x-default language link, link-preview tags and the share image; inner pages have a breadcrumb trail.
test('every live page has a unique title, a description, link-preview tags and the share image', async ({ page, request }) => {
  const paths = LOCALES.flatMap((l) => PAGES.map((p) => pathFor(l, p)));
  expect(paths).toHaveLength(39);
  const titles = new Set<string>();
  for (const path of paths) {
    await page.goto(path);
    const title = await page.title();
    expect(title, path).toBeTruthy();
    expect(titles.has(title), `${path} duplicate title: ${title}`).toBe(false);
    titles.add(title);
    const desc = page.locator('meta[name="description"]');
    await expect(page.locator('link[rel="alternate"][hreflang="x-default"]'), path).toHaveAttribute('href', `https://www.1234orthok.com/en/${path.split('/').slice(2).join('/')}`);
    const content = await desc.getAttribute('content');
    expect(content, path).toBeTruthy();
    expect(content!.length, `${path} description length`).toBeGreaterThanOrEqual(path.startsWith('/en/') ? 70 : 25);
    expect(content!.length, `${path} description length`).toBeLessThanOrEqual(170);
    await expect(page.locator('meta[property="og:title"]'), path).toHaveAttribute('content', title);
    await expect(page.locator('meta[property="og:description"]'), path).toHaveAttribute('content', content!);
    await expect(page.locator('meta[property="og:url"]'), path).toHaveAttribute('content', `https://www.1234orthok.com${path}`);
    await expect(page.locator('meta[property="og:image"]'), path).toHaveAttribute('content', 'https://www.1234orthok.com/og/share.png');
    const ld = await page.locator('script[type="application/ld+json"]').allTextContents();
    const noTrail = /^\/[a-z-]+\/$/.test(path) || /\/(privacy|notice-of-privacy-practices|accessibility|terms|nondiscrimination)\/$/.test(path);
    expect(ld.some((s) => s.includes('"BreadcrumbList"')), `${path} breadcrumbs`).toBe(!noTrail);
  }
  expect((await request.get('/og/share.png')).ok()).toBe(true);
});
