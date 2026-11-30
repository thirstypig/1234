import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import DRAFTS from '../../src/content/drafts/en.json' with { type: 'json' };
import en from '../../src/content/copy/en.json' with { type: 'json' };

test('concept homepage keeps its old URL and still loads the review script and gate', async ({ page }) => {
  await page.goto('/concepts/C-picture-book/ConceptC-PictureBook-homepage-EN.html');
  await expect(page.locator('#review-gate-overlay')).toBeVisible();
});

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

test('patient photos are not published', async ({ request }) => {
  const res = await request.get('/concepts/legacy-images/img/1234orthok-com-016.jpg');
  expect(res.status()).toBe(404);
});

test('site pages stay gated and, once unlocked, have the feedback sidebar with pins', async ({ page }) => {
  // Never touch the real comments Worker from tests.
  const posted: any[] = [];
  await page.route('https://1234-review-comments.jimmyc316.workers.dev/**', async (route) => {
    const req = route.request();
    if (req.method() === 'POST') posted.push(req.postDataJSON());
    await route.fulfill({ json: req.method() === 'POST' ? {} : { comments: [] } });
  });

  await page.goto('/en/about/');
  await expect(page.locator('#review-gate-overlay')).toBeVisible();
  await page.evaluate(() => localStorage.setItem('1234-review-unlocked', 'true'));
  await page.reload();
  await expect(page.locator('#review-gate-overlay')).toHaveCount(0);

  await page.click('#review-sidebar-toggle');
  await expect(page.locator('#review-sidebar')).toBeVisible();
  await page.fill('#review-comment-input', 'General note');
  await page.click('#review-comment-submit');
  await expect.poll(() => posted.length).toBe(1);
  expect(posted[0]).toMatchObject({ concept: 'C-site', text: 'General note' });

  // Placing a pin on a link must not follow the link.
  await page.click('#review-pin-button');
  await page.locator('header a').first().click();
  await expect(page).toHaveURL(/\/en\/about\/$/);
  await expect(page.locator('.review-pin-composer')).toBeVisible();
});

test('the review copy does not load Google Analytics', async ({ request }) => {
  const html = await (await request.get('/en/')).text();
  expect(html).not.toContain('googletagmanager.com');
});

// src/lib/drafts.ts can't be imported here (extensionless JSON imports fail under Playwright's loader),
// so these helpers mirror draftPath, QUESTIONS_PATH and stripMarkers there.
const draftPath = (slug: string) => `/en/${slug}/`;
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
    test(`${draftPath(p.slug)} looks live: one h1, no draft banner, passes axe, fits 390px, no banned claims`, async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 800 });
      const res = await page.goto(draftPath(p.slug));
      expect(res?.status()).toBe(200);
      await expect(page.locator('h1')).toHaveCount(1);
      await expect(page.locator('h1')).toHaveText(p.title);
      await expect(page).toHaveTitle(p.metaTitle);
      expect(await page.locator('body').innerText()).not.toMatch(/\bDRAFT\b/);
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

  test('/en/faq/ has gaps inside FAQ answers, the feedback sidebar, its own canonical and no hreflang', async ({ page }) => {
    await page.goto('/en/faq/');
    expect(await page.locator('.ui-answer [data-draft-gap]').count()).toBeGreaterThan(0);
    await expect(page.locator('#review-sidebar-toggle')).toBeVisible();
    await expect(page.locator('link[rel="alternate"][hreflang]')).toHaveCount(0);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', 'https://1234.pasadenaworks.com/en/faq/');
    // The FAQ link is current; no live page is.
    await expect(page.locator('.ui-nav a[aria-current="page"]')).toHaveText(['FAQ']);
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

  test('the review copy\'s English header and footer link every draft page', async ({ page }) => {
    await page.goto('/en/');
    await expect(page.locator('.ui-nav a[href="/en/faq/"]')).toHaveText('FAQ');
    const learn = page.locator('.ui-footer h3', { hasText: 'Learn more' }).locator('..');
    await expect(learn).toBeVisible();
    for (const p of DRAFTS.pages) {
      await expect(learn.locator(`a[href="${draftPath(p.slug)}"]`)).toHaveText(p.title);
      await expect(page.locator(`.ui-sheet a[href="${draftPath(p.slug)}"]`)).toHaveCount(1);
    }
    await expect(learn.locator(`a[href="${QUESTIONS_PATH}"]`)).toHaveText('Questions for the practice');
    await expect(page.locator(`.ui-sheet a[href="${QUESTIONS_PATH}"]`)).toHaveCount(1);
  });

  test('the review copy\'s Chinese pages show no draft links', async ({ page }) => {
    await page.goto('/zh-hant/');
    const hrefs = [...DRAFTS.pages.map((p) => draftPath(p.slug)), QUESTIONS_PATH];
    for (const h of hrefs) await expect(page.locator(`a[href="${h}"]`)).toHaveCount(0);
    await expect(page.locator('.ui-footer h3', { hasText: 'Learn more' })).toHaveCount(0);
  });
});
