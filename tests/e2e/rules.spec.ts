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
    test('mobile sticky bar: call to book and Locations', async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto(path);
      await page.mouse.wheel(0, 3000);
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
