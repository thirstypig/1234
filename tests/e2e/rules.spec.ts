import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const LOCALES = ['en', 'zh-hans', 'zh-hant'];
const PAGES = ['', 'about/', 'ortho-k/', 'contact/', 'testimonials/', 'community/', 'ortho-k/eye-exams/', 'ortho-k/eye-surface/', 'privacy/', 'notice-of-privacy-practices/', 'accessibility/', 'terms/', 'nondiscrimination/'];
const ALL = LOCALES.flatMap((l) => PAGES.map((p) => `/${l}/${p}`));

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('1234-review-unlocked', 'true'));
});

for (const path of ALL) {
  test.describe(path, () => {
    test('switcher links to the same page in each language', async ({ page }) => {
      await page.goto(path);
      const sub = path.split('/').slice(2).join('/');
      for (const l of LOCALES) {
        await expect(page.locator(`.ui-lang a[href="/${l}/${sub}"]`).first()).toBeVisible();
      }
    });

    test('call-to-book button in first screen and at bottom', async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 800 });
      await page.goto(path);
      await expect(page.locator('[data-cta="book"]').first()).toBeInViewport();
      await expect(page.locator('[data-cta-bottom] [data-cta="book"]').first()).toBeAttached();
      await expect(page.locator('[data-cta-bottom] [data-cta="book"]').first()).toHaveAttribute('href', 'tel:+16262825388');
    });

    test('header logo links home and names the practice', async ({ page }) => {
      await page.goto(path);
      const logo = page.locator('header .ui-brand img');
      await expect(logo).toHaveCount(1);
      await expect(logo).toHaveAttribute('alt', /1234 Ortho-K Vision Care/);
      // The old-site PNG (restored 2026-11-30), not the sign-photo badge; wide, ~200px desktop / ~150px phone.
      await expect(logo).toHaveAttribute('src', /1234orthok-com-051/);
      await expect(logo).not.toHaveAttribute('src', /logo-sign/);
      const box = (await logo.boundingBox())!;
      expect(box.width).toBeGreaterThanOrEqual(page.viewportSize()!.width < 1024 ? 140 : 190);
      await expect(page.locator('header .ui-brand')).toHaveAttribute('href', `/${path.split('/')[1]}/`);
    });

    test('WCAG AA (axe)', async ({ page }) => {
      await page.goto(path);
      const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
      expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
    });

    {
      test('Chinese body >= 17px, line-height >= 1.7', async ({ page }) => {
        await page.goto(path);
        const bad = await page.$$eval('main p:lang(zh)', (ps) =>
          ps
            .map((p) => {
              const s = getComputedStyle(p);
              const fs = parseFloat(s.fontSize);
              const lh = s.lineHeight === 'normal' ? 1.2 : parseFloat(s.lineHeight) / fs;
              return fs < 17 || lh < 1.7 ? `${p.textContent?.slice(0, 20)} ${fs}px/${lh.toFixed(2)}` : null;
            })
            .filter(Boolean),
        );
        expect(bad).toEqual([]);
      });
    }

    // Since the new navigation went live (owner approved it on the review copy): the call-to-book button plus Locations.
    // The bar waits while the hero's call button is on screen (2026-12-02), then appears once it has scrolled past.
    test('mobile sticky bar: call to book and Locations, after the hero call button', async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto(path);
      const heroCta = page.locator('.ui-hero [data-cta="book"]');
      await expect(page.locator('[data-sticky-bar].c-sn-bar--armed')).toHaveCount(1);
      // Hidden only while the whole hero button is on screen (a sliver above the fold counts as off screen).
      if (await heroCta.evaluate((a) => { const r = a.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; })) {
        await expect(page.locator('[data-sticky-bar]')).toBeHidden();
      } else {
        await expect(page.locator('[data-sticky-bar] [data-cta="book"]')).toBeInViewport();
      }
      await page.mouse.wheel(0, 3000);
      await expect(heroCta).not.toBeInViewport();
      await expect(page.locator('[data-sticky-bar] [data-cta="book"]')).toBeInViewport();
      await expect(page.locator('[data-sticky-bar] [data-cta="book"]')).toHaveAttribute('href', 'tel:+16262825388');
      await expect(page.locator('[data-sticky-bar] [data-cta="locations"]')).toBeInViewport();
      await expect(page.locator('[data-sticky-bar] [data-cta="locations"]')).toHaveAttribute('href', /\/contact\/#locations$/);
    });

    test('no sideways scrolling at phone width', async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto(path);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow).toBeLessThanOrEqual(1);
    });
  });
}

// The sticky bar hides only after its script has armed it: without JavaScript, or on a page with no hero call
// button, it shows on the first screen as before.
test.describe('mobile sticky bar fallbacks', () => {
  test('without JavaScript the bar shows on the first screen', async ({ browser }) => {
    const ctx = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 390, height: 844 } });
    const page = await ctx.newPage();
    await page.goto('/en/contact/');
    await expect(page.locator('[data-sticky-bar] [data-cta="book"]')).toBeInViewport();
    await ctx.close();
  });

  test('a page with no hero call button keeps the bar on the first screen', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.route('**/en/contact/', async (route) => {
      const res = await route.fetch();
      const html = (await res.text()).replace(/class="ui-hero /g, 'class="no-hero ');
      await route.fulfill({ response: res, body: html });
    });
    await page.goto('/en/contact/');
    await expect(page.locator('.ui-hero')).toHaveCount(0);
    await expect(page.locator('[data-sticky-bar].c-sn-bar--armed')).toHaveCount(0);
    await expect(page.locator('[data-sticky-bar] [data-cta="book"]')).toBeInViewport();
  });

  // English Home's headline is 34px on phones (2026-12-02), so at 390×844 the hero call button is wholly on the first
  // screen and the bar waits; at 360×844 only a sliver shows, which counts as off screen, so the bar shows on load.
  test('English Home: hero call button on the first screen at 390×844; bar on load at 360×844', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/en/');
    const hero = page.locator('.ui-hero [data-cta="book"]');
    expect(await hero.evaluate((a) => { const r = a.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; })).toBe(true);
    await expect(page.locator('.ui-hero h1')).toHaveCSS('font-size', '34px');
    await expect(page.locator('[data-sticky-bar]')).toBeHidden();
    await page.setViewportSize({ width: 360, height: 844 });
    await page.goto('/en/');
    expect(await hero.evaluate((a) => a.getBoundingClientRect().bottom > innerHeight)).toBe(true);
    await expect(page.locator('[data-sticky-bar] [data-cta="book"]')).toBeInViewport();
  });

  test('on the contact page the bar waits for the hero call button, then slides in', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/en/contact/');
    await expect(page.locator('.ui-hero [data-cta="book"]')).toBeInViewport();
    await expect(page.locator('[data-sticky-bar]')).toBeHidden();
    await page.mouse.wheel(0, 900);
    await expect(page.locator('[data-sticky-bar] [data-cta="book"]')).toBeInViewport();
  });
});
