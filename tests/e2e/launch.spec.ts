import { test, expect } from '@playwright/test';
import DRAFTS from '../../src/content/drafts/en.json' with { type: 'json' };
import PROPOSALS from '../../src/content/proposals/en.json' with { type: 'json' };
import en from '../../src/content/copy/en.json' with { type: 'json' };
import zhHant from '../../src/content/copy/zh-hant.json' with { type: 'json' };
import zhHans from '../../src/content/copy/zh-hans.json' with { type: 'json' };
import NAV from '../../src/content/nav.json' with { type: 'json' };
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

// The live navigation (src/components/SiteHeader.astro, SiteFooter.astro; review copy N-30, live once the owner approved
// it): live pages only. No draft page, guide, glossary or VIPOK link (scripts/draft-guard.mjs too).
const COPY = { en, 'zh-hant': zhHant, 'zh-hans': zhHans } as const;
const REVIEW_ONLY_HREF = /\/(guides|eye-care-terms|questions|logo-options)(\/|$)|\/en\/(faq|alhambra|walnut|first-visit|cost-insurance|lens-care|myopia-in-children|ortho-k-vs-options|dr-woo)(\/|$)|vipok\.com/i;
const reviewOnlyLinks = (page) => page.locator('a[href]').evaluateAll((as, re) => as.map((a) => a.getAttribute('href')).filter((h) => new RegExp(re, 'i').test(h)), REVIEW_ONLY_HREF.source);

for (const lang of ['en', 'zh-hant', 'zh-hans'] as const) {
  const w = NAV[lang];
  test(`/${lang}/ live header: four groups (Ortho-K and Contact as plain links), one call-to-book button, no review-only links`, async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(`/${lang}/`);
    const nav = page.locator('.c-sn-nav');
    await expect(nav.locator('> [data-sn-group]')).toHaveCount(4);
    await expect(nav.locator('> a[data-sn-group="orthoK"]')).toHaveText(w.groups.orthoK);
    await expect(nav.locator('> a[data-sn-group="orthoK"]')).toHaveAttribute('href', `/${lang}/ortho-k/`);
    await expect(nav.locator('> a[data-sn-group="locations"]')).toHaveText(w.items.contact);
    await expect(nav.locator('> a[data-sn-group="locations"]')).toHaveAttribute('href', `/${lang}/contact/`);
    await expect(nav.locator('[data-sn-group="learn"]')).toHaveCount(0);
    await expect(nav.locator('> [data-sn-group] > button')).toHaveText([w.groups.eyeCare, w.groups.about]);
    const hrefs = (g: string) => nav.locator(`[data-sn-group="${g}"] .c-sn-drop a`).evaluateAll((as) => as.map((a) => a.getAttribute('href')));
    expect(await hrefs('eyeCare')).toEqual([`/${lang}/ortho-k/eye-exams/`, `/${lang}/ortho-k/eye-surface/`]);
    expect(await hrefs('about')).toEqual([`/${lang}/about/`, `/${lang}/testimonials/`, `/${lang}/community/`]);
    await expect(nav.locator('[data-sn-group="eyeCare"] .c-sn-drop a')).toHaveText([w.items.eyeExams, w.items.eyeSurface]);
    await expect(nav.locator('[data-sn-group="about"] .c-sn-drop a')).toHaveText([w.items.drWoo, w.items.stories, w.items.community]);
    // The dropdown opens and closes.
    const eye = nav.locator('[data-sn-group="eyeCare"] > button');
    await eye.click();
    await expect(eye).toHaveAttribute('aria-expanded', 'true');
    await expect(nav.locator('[data-sn-group="eyeCare"] .c-sn-drop')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(eye).toHaveAttribute('aria-expanded', 'false');
    // One visible call-to-book button in the desktop viewport (the header), dialing the primary (toll-free) number.
    const cta = page.locator('a[href="tel:+18009918881"][data-cta="book"]');
    await expect(page.locator('header [data-cta="book"]')).toHaveAttribute('href', 'tel:+18009918881');
    await expect(page.locator('header [data-cta="book"]')).toBeVisible();
    expect(await cta.evaluateAll((as) => as.filter((a) => a.closest('header') && (a as HTMLElement).offsetParent !== null).length)).toBe(1);
    await expect(page.locator('.ui-utility a[href="tel:+18009918881"]')).toBeVisible();
    expect(await reviewOnlyLinks(page)).toEqual([]);
    await expect(page.locator('[data-glossary], .c-term, .c-term-pop, [data-review-nav]')).toHaveCount(0);
  });

  // The short label carries the number (2026-12-02): "Call (800) 991-8881" / 致電 / 致电 (800) 991-8881 in the sticky
  // bar, the header at 1024–1180px and the footer's Walnut link, on one line with no overflow; the Walnut link is
  // underlined like Directions under it.
  test(`/${lang}/ short call label: carries the number, one line in the sticky bar and narrow header; Walnut link underlined`, async ({ page }) => {
    expect(w.ctaShort).toContain('(800) 991-8881');
    expect(COPY[lang].cta.message).toBe(w.ctaShort);
    const oneLine = (sel: string) => page.locator(sel).evaluate((el) => {
      const span = [...el.querySelectorAll('span')].find((s) => getComputedStyle(s).display !== 'none')!;
      const a = el.getBoundingClientRect(), s = span.getBoundingClientRect();
      return { text: span.textContent, fits: s.left >= a.left && s.right <= a.right && el.scrollWidth <= el.clientWidth + 1, lines: Math.round(s.height / parseFloat(getComputedStyle(span).lineHeight)) };
    });
    for (const width of [360, 390]) {
      await page.setViewportSize({ width, height: 844 });
      await page.goto(`/${lang}/contact/`);
      await page.mouse.wheel(0, 1500);
      await expect(page.locator('[data-sticky-bar] [data-cta="book"]')).toBeInViewport();
      expect(await oneLine('[data-sticky-bar] [data-cta="book"]'), `bar at ${width}`).toEqual({ text: w.ctaShort, fits: true, lines: 1 });
    }
    for (const width of [1024, 1180]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(`/${lang}/`);
      expect(await oneLine('header .c-sn-cta'), `header at ${width}`).toEqual({ text: w.ctaShort, fits: true, lines: 1 });
      const nav = (await page.locator('.c-sn-nav').boundingBox())!;
      const cta = (await page.locator('header .c-sn-cta').boundingBox())!;
      expect(nav.x + nav.width, `header at ${width}`).toBeLessThanOrEqual(cta.x);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    }
    const walnut = page.locator('footer [data-rf-col="visit"] .c-rf-place').nth(1);
    await expect(walnut.locator('a.c-rf-call')).toHaveText(w.ctaShort);
    await expect(walnut.locator('a.c-rf-call')).toHaveCSS('text-decoration-line', 'underline');
    await expect(walnut.locator('a.c-rf-dir')).toHaveCSS('text-decoration-line', 'underline');
  });

  test(`/${lang}/ live phone menu: the live groups as sections, one call-to-book button in the sticky bar`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`/${lang}/`);
    await expect(page.locator('header [data-cta="book"]')).toBeHidden();
    await page.click('[data-sn-menu]');
    await expect(page.locator('[data-sn-menu]')).toHaveAttribute('aria-expanded', 'true');
    const sheet = page.locator('.c-sn-sheet');
    await expect(sheet).toBeVisible();
    await expect(sheet.locator('a.c-sn-solo')).toHaveText([w.groups.orthoK, w.items.contact]);
    await expect(sheet.locator('details summary')).toHaveText([w.groups.eyeCare, w.groups.about]);
    await sheet.locator('details summary').first().click();
    await expect(sheet.locator('details').first().locator('a')).toHaveText([w.items.eyeExams, w.items.eyeSurface]);
    await expect(sheet.locator('details').first().locator('a').first()).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('[data-sn-menu]')).toHaveAttribute('aria-expanded', 'false');
    await page.mouse.wheel(0, 3000);
    const bar = page.locator('[data-sticky-bar]');
    await expect(bar.locator('[data-cta="book"]')).toHaveAttribute('href', 'tel:+18009918881');
    await expect(bar.locator('[data-cta="book"]')).toBeVisible();
    expect(await page.locator('[data-cta="book"][href="tel:+18009918881"]').evaluateAll((as) => as.filter((a) => (a as HTMLElement).offsetParent !== null && a.closest('header, [data-sticky-bar]')).length)).toBe(1);
    expect(await reviewOnlyLinks(page)).toEqual([]);
  });

  test(`/${lang}/about/ live footer: brand, locations, two link columns of live pages, five notices, no VIPOK`, async ({ page }) => {
    const copy = COPY[lang];
    await page.goto(`/${lang}/about/`);
    const f = page.locator('footer.ui-footer');
    await expect(f).toHaveCount(1);
    await expect(f.locator('[data-rf-col]')).toHaveCount(4);
    await expect(f.locator('h2')).toHaveText([w.groups.locations, w.careCol, w.groups.about]);
    await expect(f.locator('[data-rf-col="care"] a')).toHaveText([w.items.howItWorks, w.items.eyeExams, w.items.eyeSurface]);
    await expect(f.locator('[data-rf-col="learn"] a')).toHaveText([w.items.drWoo, w.items.stories, w.items.community]);
    await expect(f.locator('[data-rf-col="learn"] a[aria-current="page"]')).toHaveAttribute('href', `/${lang}/about/`);
    const brand = f.locator('[data-rf-col="brand"]');
    await expect(brand).toContainText(copy.site.name);
    await expect(brand.locator('a[href="tel:+18009918881"]').first()).toContainText(w.phoneTollFree);
    await expect(brand.locator('[data-cta="book"]')).toHaveAttribute('href', 'tel:+18009918881');
    await expect(brand.locator('[data-cta="book"]')).toHaveText(w.cta);
    await expect(f.locator('[data-rf-col="visit"] h3 a')).toHaveCount(0);
    await expect(f.locator('[data-hours]')).toHaveCount(1);
    await expect(f.locator('[data-rf-col="visit"] a[href^="https://www.google.com/maps/dir/"]')).toHaveCount(2);
    await expect(f.locator('a[data-vipok]')).toHaveCount(0);
    await expect(f.locator('.ui-footer-legal a')).toHaveCount(5);
    expect(await reviewOnlyLinks(page)).toEqual([]);
  });

  // Hover-open desktop menus (2026-12-02): on a mouse, hovering a group opens it and leaving closes it after ~150ms
  // (so the pointer can cross to the menu); Escape closes; aria-expanded always matches the menu's visibility.
  test(`/${lang}/ desktop menus open on hover, close after a short delay, and close on Escape`, async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(`/${lang}/`);
    const eyeG = page.locator('.c-sn-nav [data-sn-group="eyeCare"]');
    const eye = eyeG.locator('> button');
    const eyeDrop = eyeG.locator('.c-sn-drop');
    const about = page.locator('.c-sn-nav [data-sn-group="about"] > button');
    await expect(eye).toHaveAttribute('aria-expanded', 'false');
    await eye.hover();
    await expect(eye).toHaveAttribute('aria-expanded', 'true');
    await expect(eyeDrop).toBeVisible();
    // Crossing the gap into the menu keeps it open; the last link is reachable.
    await eyeDrop.locator('a').last().hover();
    await page.waitForTimeout(300);
    await expect(eye).toHaveAttribute('aria-expanded', 'true');
    // Hovering the other group swaps to it (one open at a time).
    await about.hover();
    await expect(about).toHaveAttribute('aria-expanded', 'true');
    await expect(eye).toHaveAttribute('aria-expanded', 'false');
    await expect(eyeDrop).toBeHidden();
    // Leaving closes it, but not instantly.
    await page.mouse.move(640, 600);
    await page.waitForTimeout(40);
    await expect(about).toHaveAttribute('aria-expanded', 'true');
    await expect(about).toHaveAttribute('aria-expanded', 'false', { timeout: 1000 });
    await expect(page.locator('.c-sn-nav [data-sn-group="about"] .c-sn-drop')).toBeHidden();
    // Escape closes a hover-opened menu even though focus is elsewhere.
    await eye.hover();
    await expect(eye).toHaveAttribute('aria-expanded', 'true');
    await page.keyboard.press('Escape');
    await expect(eye).toHaveAttribute('aria-expanded', 'false');
    await expect(eyeDrop).toBeHidden();
    // A click on a hover-opened menu keeps it open after the mouse leaves; a second click closes it.
    await page.mouse.move(640, 600);
    await eye.click();
    await expect(eye).toHaveAttribute('aria-expanded', 'true');
    await page.mouse.move(640, 600);
    await page.waitForTimeout(300);
    await expect(eye).toHaveAttribute('aria-expanded', 'true');
    await eye.click();
    await expect(eye).toHaveAttribute('aria-expanded', 'false');
    // Keyboard: ArrowDown opens and focuses the first link, Escape closes and returns focus to the button.
    await page.mouse.move(640, 600);
    await eye.focus();
    await page.keyboard.press('ArrowDown');
    await expect(eye).toHaveAttribute('aria-expanded', 'true');
    await expect(eyeDrop.locator('a').first()).toBeFocused();
    await page.keyboard.press('ArrowDown');
    await expect(eyeDrop.locator('a').nth(1)).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(eye).toHaveAttribute('aria-expanded', 'false');
    await expect(eye).toBeFocused();
  });

  // Phones keep tap behaviour: no hover-open, the desktop groups are hidden, the Menu sheet opens on tap.
  test(`/${lang}/ phone (390, touch) taps the menu sheet open; nothing opens on hover`, async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    const page = await ctx.newPage();
    await page.goto(`/${lang}/`);
    expect(await page.evaluate(() => matchMedia('(hover: hover) and (pointer: fine)').matches)).toBe(false);
    await expect(page.locator('.c-sn-nav')).toBeHidden();
    const menu = page.locator('[data-sn-menu]');
    await menu.tap();
    await expect(menu).toHaveAttribute('aria-expanded', 'true');
    const first = page.locator('.c-sn-sheet details').first();
    await first.locator('summary').tap();
    await expect(first).toHaveAttribute('open', '');
    await expect(first.locator('a').first()).toBeVisible();
    await menu.tap();
    await expect(menu).toHaveAttribute('aria-expanded', 'false');
    await expect(page.locator('.c-sn-g > button[aria-expanded="true"]')).toHaveCount(0);
    await ctx.close();
  });

  // Phone footer (2026-12-02): contact first, every link or button at least 44px tall, no collapsible groups,
  // the legal row stacked one link per line, and no link repeated in the footer.
  test(`/${lang}/ phone footer at 390: contact first, 44px rows, legal links stacked, nothing duplicated`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`/${lang}/about/`);
    const f = page.locator('footer.ui-footer');
    await f.scrollIntoViewIfNeeded();
    // Not collapsible: every group's links are visible without a tap.
    await expect(f.locator('details, summary, [aria-expanded]')).toHaveCount(0);
    for (const col of ['brand', 'visit', 'care', 'learn']) await expect(f.locator(`[data-rf-col="${col}"] a`).first()).toBeVisible();
    // Contact first: the columns stack brand (phones and booking) above Locations above the link columns.
    const tops = await f.locator('[data-rf-col]').evaluateAll((cols) => cols.map((c) => [c.getAttribute('data-rf-col'), Math.round(c.getBoundingClientRect().top)]));
    expect(tops.map((t) => t[0])).toEqual(['brand', 'visit', 'care', 'learn']);
    expect(tops.every((t, i) => i === 0 || t[1] > tops[i - 1][1])).toBe(true);
    const firstLink = f.locator('a').first();
    await expect(firstLink).toHaveAttribute('href', 'tel:+18009918881');
    // Tap targets.
    const heights = await f.locator('a, button').evaluateAll((els) => els.filter((e) => (e as HTMLElement).offsetParent !== null).map((e) => [e.textContent!.trim().slice(0, 30), e.getBoundingClientRect().height]));
    expect(heights.length).toBeGreaterThan(15);
    expect(heights.filter(([, h]) => (h as number) < 44)).toEqual([]);
    // Legal row stacked: each notice link starts on its own line, at the same left edge.
    const legal = await f.locator('.ui-footer-legal a').evaluateAll((as) => as.map((a) => { const r = a.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top)]; }));
    expect(legal).toHaveLength(5);
    expect(new Set(legal.map((l) => l[0])).size).toBe(1);
    expect(legal.every((l, i) => i === 0 || l[1] >= legal[i - 1][1] + 40)).toBe(true);
    // Nothing duplicated: no (link, text) pair twice, no page link twice.
    const links = await f.locator('a').evaluateAll((as) => as.map((a) => `${a.getAttribute('href')} ${a.textContent!.trim()}`));
    expect(links.filter((l, i) => links.indexOf(l) !== i)).toEqual([]);
    // (The language switcher's link to this page is not a menu link, so it is left out.)
    const pageHrefs = await f.locator(`a[href^="/${lang}/"]`).evaluateAll((as) => as.filter((a) => !a.closest('.ui-lang')).map((a) => a.getAttribute('href')));
    expect(pageHrefs.filter((h, i) => pageHrefs.indexOf(h) !== i)).toEqual([]);
    // No sideways scroll.
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  });

  // Page bodies use the same call-to-book button as the header (2026-12-02): the hero, the doctor card and the
  // booking band dial the primary (toll-free) number; no body button says "Book a consultation" or links to Contact to book.
  test(`/${lang}/ body booking buttons dial (800) 991-8881; none says "Book a consultation"`, async ({ page }) => {
    const copy = COPY[lang];
    for (const slug of ['home', 'about', 'contact', 'ortho-k', 'testimonials'] as const) {
      const path = pathFor(lang, slug);
      await page.goto(path);
      const books = page.locator('main [data-cta="book"]');
      const n = await books.count();
      expect(n, path).toBeGreaterThan(0);
      for (const b of await books.all()) {
        await expect(b, path).toHaveAttribute('href', 'tel:+18009918881');
        await expect(b, path).toHaveText(w.cta);
      }
      await expect(page.locator('section.ui-hero [data-cta="book"]'), path).toHaveCount(1);
      await expect(page.locator('[data-cta-bottom] [data-cta="book"]'), path).toHaveCount(1);
      if (slug === 'home') await expect(page.locator('#doctor [data-cta="book"]'), path).toHaveCount(1);
      await expect(page.locator('main [data-cta="message"]'), path).toHaveCount(0);
      const bodyLinks = await page.locator('main a, main button').allInnerTexts();
      expect(bodyLinks.filter((t) => t.trim() === copy.cta.book), path).toEqual([]);
      const contactBooks = await page.locator(`main a[href^="/${lang}/contact/"]`).allInnerTexts();
      expect(contactBooks.filter((t) => /book|預約|预约/i.test(t)), path).toEqual([]);
    }
  });

  // One number serves both clinics, so a line under the button says it rings both (2026-12-02, PR
  // polish/one-number-both-clinics; the English body said "Call either clinic" beside it until PR
  // polish/short-label-band-headline made it "Call us …"). No hours in the band: Walnut has none anywhere.
  test(`/${lang}/ booking band says one number serves both clinics, readable at 1280 and 390, no hours`, async ({ page }) => {
    for (const width of [1280, 390]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(pathFor(lang, 'home'));
      const band = page.locator('[data-cta-bottom]');
      const line = band.locator('[data-band-number]');
      await expect(line).toHaveCount(1);
      await expect(line).toHaveText(COPY[lang].band.oneNumber);
      await expect(line).toBeVisible();
      // Under the call button, not beside it.
      const btn = (await band.locator('[data-cta="book"]').boundingBox())!;
      const box = (await line.boundingBox())!;
      expect(box.y).toBeGreaterThanOrEqual(btn.y + btn.height);
      // Navy on the butter band: at least 4.5:1 (it is 11.06:1).
      const [fg, bg] = await line.evaluate((el) => {
        let n: Element | null = el;
        let bgc = 'rgba(0, 0, 0, 0)';
        while (n && /rgba\(0, 0, 0, 0\)|transparent/.test(bgc)) { bgc = getComputedStyle(n).backgroundColor; n = n.parentElement; }
        return [getComputedStyle(el).color, bgc];
      });
      const lum = (c: string) => {
        const [r, g, b] = c.match(/\d+/g)!.slice(0, 3).map((v) => Number(v) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
        return 0.2126 * r + 0.7152 * g + 0.0722 * b;
      };
      const [a, b] = [lum(fg), lum(bg)].sort((x, y) => y - x);
      expect((a + 0.05) / (b + 0.05)).toBeGreaterThanOrEqual(4.5);
      await expect(band.locator('[data-hours]')).toHaveCount(0);
      await expect(band).not.toContainText(/\d\s*(am|pm)|週|周[一二三四五六日]|營業|营业|門診時間|门诊时间/i);
      // Regular weight, so it doesn't compete with the button (2026-12-02).
      await expect(line).toHaveCSS('font-weight', '400');
      // On phones the button sits with equal gaps inside the band (the Chinese label once ran 13px into the right one).
      if (width < 768) {
        const inner = (await band.locator('.ui-band').boundingBox())!;
        expect(Math.abs((btn.x - inner.x) - (inner.x + inner.width - btn.x - btn.width)), 'band button gaps').toBeLessThanOrEqual(1);
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    }
  });
}

// Booking is off (BOOKING_FORM_ENABLED = false): since 2026-12-02 the contact pages carry no hidden form, no booking
// script and no reference to the comments Worker (which used to ship for its /booking route).
test('live contact pages have no booking form, no booking script and no Worker URL', async ({ page, request }) => {
  for (const lang of LOCALES) {
    const path = pathFor(lang, 'contact');
    const html = await (await request.get(path)).text();
    expect(html, path).not.toMatch(/workers\.dev|1234-review-comments|\/booking\b|data-booking/);
    const scripts = [...html.matchAll(/<script[^>]*\bsrc="([^"]+)"/g)].map((m) => m[1]).filter((s) => s.startsWith('/'));
    for (const src of scripts) expect(await (await request.get(src)).text(), src).not.toMatch(/workers\.dev|\/booking\b/);
    await page.goto(path);
    await expect(page.locator('form, #book'), path).toHaveCount(0);
    await expect(page.locator('#call [data-call]'), path).toHaveCount(2);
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
