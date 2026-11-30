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
// so these two helpers mirror draftPath and stripMarkers there.
const draftPath = (slug?: string) => (slug ? `/en/drafts/${slug}/` : '/en/drafts/');
const stripMarkers = (t: string) => t.replace(/\[(PRACTICE|ATTORNEY): (Q\d+)\]/g, '');

// Review-only draft pages (src/features/drafts). The banned-claims regex is the one inner-pages.spec.ts uses.
const APPROVED = [...Object.values(en.claims).filter((v) => v !== en.claims.credentialsLabel), en.doctor.years, en.home.lead];
const BANNED = /\d+\s*%|success rate|most \w+|\bbest\b|\bfinest\b|\d[\d,]* patients/i;

test.describe('draft pages', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('1234-review-unlocked', 'true'));
  });

  test('/en/drafts/ has one h1 and links to every draft page', async ({ page }) => {
    await page.goto('/en/drafts/');
    await expect(page.locator('h1')).toHaveCount(1);
    for (const p of DRAFTS.pages) {
      await expect(page.locator(`main a[href="${draftPath(p.slug)}"]`).first()).toBeVisible();
    }
  });

  test('/en/drafts/ has no duplicate element ids', async ({ page }) => {
    await page.goto('/en/drafts/');
    const ids = await page.$$eval('[id]', (els) => els.map((e) => e.id));
    expect(ids.filter((id, i) => ids.indexOf(id) !== i)).toEqual([]);
  });

  for (const slug of ['', ...DRAFTS.pages.map((p) => p.slug)]) {
    test(`${draftPath(slug || undefined)} shows the banner, one h1, passes axe, fits 390px, and has no banned claims`, async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 800 });
      await page.goto(draftPath(slug || undefined));
      await expect(page.getByText("DRAFT — written by our web team for Dr. Woo's review. Not approved. Not on the live site.")).toBeVisible();
      await expect(page.locator('h1')).toHaveCount(1);
      const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
      expect(r.violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
      // The index's own "Most important" callout heading would trip /most \w+/; the claims check covers the draft pages.
      if (!slug) return;
      let text = await page.locator('main').evaluate((m) => {
        const c = m.cloneNode(true) as HTMLElement;
        c.querySelectorAll('blockquote').forEach((q) => q.remove());
        return c.innerText;
      });
      text = stripMarkers(text);
      for (const claim of APPROVED) text = text.replaceAll(claim, '');
      expect(text).not.toMatch(BANNED);
    });
  }

  for (const p of DRAFTS.pages) {
    test(`${draftPath(p.slug)} shows its own Google title and description as visible text`, async ({ page }) => {
      await page.goto(draftPath(p.slug));
      const box = page.locator('.c-draft-google');
      await expect(box.getByRole('heading', { name: 'How this page appears in Google' })).toBeVisible();
      await expect(box.locator('[data-draft-meta="title"]')).toHaveText(p.metaTitle);
      await expect(box.locator('[data-draft-meta="description"]')).toHaveText(p.description);
    });
  }

  test('/en/drafts/faq/ has the feedback sidebar and no hreflang links', async ({ page }) => {
    await page.goto('/en/drafts/faq/');
    await expect(page.locator('#review-sidebar-toggle')).toBeVisible();
    await expect(page.locator('link[rel="alternate"][hreflang]')).toHaveCount(0);
    // Markers inside FAQ answers are highlighted, not plain text.
    expect(await page.locator('.ui-answer mark.c-draft-marker').count()).toBeGreaterThan(0);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', 'https://1234.pasadenaworks.com/en/drafts/faq/');
  });
});
