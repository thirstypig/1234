import { test, expect } from '@playwright/test';
import { BOOKING_FORM_ENABLED } from '../../src/lib/cta';
import en from '../../src/content/copy/en.json' with { type: 'json' };

// Old-site claims the owner approved (2026-09-29, src/content/approved-claims.json) are exempt.
// So is the hero paragraph the owner rewrote on 2026-10-27 (docs/copy-review.md, N-16), which How it works reuses.
const APPROVED = [...Object.values(en.claims).filter((v) => v !== en.claims.credentialsLabel), en.doctor.years, en.home.lead];

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('1234-review-unlocked', 'true'));
});

for (const p of ['about/', 'ortho-k/', 'testimonials/']) {
  test(`/en/${p} has one h1, real content, and no banned claims`, async ({ page }) => {
    await page.goto(`/en/${p}`);
    await expect(page.locator('h1')).toHaveCount(1);
    await expect(page.locator('main > section')).toHaveCount(await page.locator('main > section').count());
    expect(await page.locator('main > section').count()).toBeGreaterThanOrEqual(3);
    // Word-for-word patient reviews are exempt (owner decision 2026-09-28); everything else is checked.
    let text = await page.locator('main').evaluate((m) => {
      const c = m.cloneNode(true) as HTMLElement;
      c.querySelectorAll('blockquote.c-quote').forEach((q) => q.remove());
      return c.innerText;
    });
    for (const claim of APPROVED) text = text.replaceAll(claim, '');
    expect(text).not.toMatch(/\d+\s*%|success rate|most \w+|\bbest\b|\bfinest\b|\d[\d,]* patients/i);
  });
}

test('testimonials are shown as quotes', async ({ page }) => {
  await page.goto('/en/testimonials/');
  expect(await page.locator('main blockquote').count()).toBeGreaterThanOrEqual(3);
});

for (const l of ['en', 'zh-hans', 'zh-hant']) {
  test(`/${l}/testimonials/ shows all 21 old-site reviews and the results note`, async ({ page }) => {
    await page.goto(`/${l}/testimonials/`);
    await expect(page.locator('main blockquote.c-quote')).toHaveCount(21);
    await expect(page.locator('main blockquote.c-quote[lang="en"]')).toHaveCount(18);
    await expect(page.locator('main .c-disclaimer')).toHaveCount(1);
    await expect(page.locator('main blockquote.c-quote').filter({ hasText: 'saving my vision' })).toHaveCount(1);
  });
}

for (const l of ['en', 'zh-hans', 'zh-hant']) {
  test(`/${l}/community/ shows the 20 public community photos, each described and captioned`, async ({ page }) => {
    await page.goto(`/${l}/community/`);
    await expect(page.locator('h1')).toHaveCount(1);
    const imgs = page.locator('main .c-events img');
    await expect(imgs).toHaveCount(20);
    for (const alt of await imgs.evaluateAll((els) => els.map((e) => e.getAttribute('alt') ?? ''))) expect(alt.trim()).not.toBe('');
    await expect(page.locator('main .c-events figure figcaption')).toHaveCount(20);
  });

  test(`/${l}/testimonials/ shows the 19 cleared patient photos, each described`, async ({ page }) => {
    await page.goto(`/${l}/testimonials/`);
    const imgs = page.locator('main .c-gallery img');
    await expect(imgs).toHaveCount(19);
    for (const alt of await imgs.evaluateAll((els) => els.map((e) => e.getAttribute('alt') ?? ''))) expect(alt.trim()).not.toBe('');
  });

  test(`/${l}/ links to the Community page from the footer`, async ({ page }) => {
    await page.goto(`/${l}/`);
    await expect(page.locator(`footer a[href="/${l}/community/"]`)).toHaveCount(1);
  });
}

test('every review is attributed to its author, as on the old site', async ({ page }) => {
  await page.goto('/en/testimonials/');
  await expect(page.locator('main figure.c-review figcaption')).toHaveCount(21);
  const martin = page.locator('main figure.c-review').filter({ hasText: 'saving my vision' });
  await expect(martin.locator('figcaption')).toHaveText(/Martin M\./);
  const johnny = page.locator('main figure.c-review').filter({ hasText: 'Dr. Woo then explained the technology' });
  await expect(johnny.locator('figcaption')).toHaveText(/Johnny C\./);
  const colin = page.locator('main figure.c-review').filter({ hasText: 'laboratory work' });
  await expect(colin.locator('figcaption')).toHaveText(/Colin C\./);
  // Owner approved all 21 reviews (2026-09-29), including Fausto K.'s mention of VIPOK (see copy-review N-7).
  await expect(page.locator('main figure.c-review').filter({ hasText: 'VIPOK' }).locator('figcaption')).toHaveText(/Fausto K\./);
});

test('the About gallery includes the two remaining practice photos', async ({ page }) => {
  await page.goto('/en/about/');
  await expect(page.locator('main .c-gallery img')).toHaveCount(9);
});

const OLD_PAGES = {
  'eye-exams': { en: 'Why does my child need dilating eye drops?', 'zh-hans': '为什么要做散瞳检查？', 'zh-hant': '為什麼要做散瞳檢查？' },
  'eye-surface': { en: 'Calcium deposits are a very common eye condition', 'zh-hans': '眼结石也称为结膜结石', 'zh-hant': '眼結石也稱為結膜結石' },
} as const;
const HTML_LANG = { en: 'en', 'zh-hans': 'zh-Hans', 'zh-hant': 'zh-Hant' } as const;
for (const l of ['en', 'zh-hans', 'zh-hant'] as const) {
  for (const slug of ['eye-exams', 'eye-surface'] as const) {
    // The URL sits under How it works; the header lists the page in the Eye care menu (new navigation, N-30).
    test(`/${l}/ortho-k/${slug}/ is translated and is current in the header's Eye care menu`, async ({ page }) => {
      await page.goto(`/${l}/ortho-k/${slug}/`);
      await expect(page.locator('h1')).toHaveCount(1);
      await expect(page.locator(`main [lang="${HTML_LANG[l]}"]`).filter({ hasText: OLD_PAGES[slug][l] }).first()).toBeVisible();
      await expect(page.locator(`header nav [data-sn-group="eyeCare"] a[href="/${l}/ortho-k/${slug}/"]`)).toHaveAttribute('aria-current', 'page');
      await expect(page.locator('header nav [data-sn-group="eyeCare"]')).toHaveAttribute('data-current', '');
      await expect(page.locator(`header nav a[href="/${l}/ortho-k/"]`)).not.toHaveAttribute('aria-current', 'page');
    });
  }
  test(`/${l}/ortho-k/ links to both other-eye-care pages`, async ({ page }) => {
    await page.goto(`/${l}/ortho-k/`);
    for (const slug of ['eye-exams', 'eye-surface']) await expect(page.locator(`main a[href="/${l}/ortho-k/${slug}/"]`)).toHaveCount(1);
  });
}

for (const w of [1024, 1100, 1200, 1280]) {
  for (const l of ['en', 'zh-hant']) {
    test(`/${l}/ header fits at ${w}px with no sideways scroll`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: 800 });
      await page.goto(`/${l}/`);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    });
  }
}

for (const l of ['en', 'zh-hans', 'zh-hant']) {
  test(`/${l}/contact/ offers Call to book`, async ({ page }) => {
    await page.goto(`/${l}/contact/`);
    await expect(page.locator('#call a[data-call][href="tel:+18009918881"]')).toBeVisible();
    await expect(page.locator('#book form[data-booking]')).toHaveCount(BOOKING_FORM_ENABLED ? 1 : 0);
  });

  test(`/${l}/ footer links to all five required notices`, async ({ page }) => {
    await page.goto(`/${l}/`);
    for (const slug of ['privacy', 'notice-of-privacy-practices', 'accessibility', 'terms', 'nondiscrimination']) {
      await expect(page.locator(`footer a[href="/${l}/${slug}/"]`)).toHaveCount(1);
    }
    await expect(page.locator('footer [aria-disabled="true"]')).toHaveCount(0);
  });

  // The old-site logo is the header logo again (2026-11-30); About does not carry it.
  test(`/${l}/about/ has no logo image in the page body`, async ({ page }) => {
    await page.goto(`/${l}/about/`);
    await expect(page.locator('main img[src*="1234orthok-com-051"]')).toHaveCount(0);
  });

  // Alhambra hours (owner, 2026-11-30, replacing N-23); Walnut stays call-only with no hours.
  const HOURS = {
    en: ['Mon, Tue, Wed, Fri: 12–6 pm', 'Sat: 12–4 pm', 'Closed Thu and Sun'],
    'zh-hans': ['周一、二、三、五 中午12时至下午6时', '周六 中午12时至下午4时', '周四、周日休诊'],
    'zh-hant': ['週一、二、三、五 中午12時至下午6時', '週六 中午12時至下午4時', '週四、週日休診'],
  }[l];
  const NO_HOURS = /12[–-]|12时|12時|休诊|休診|Closed/;

  for (const p of ['contact/', '']) {
    test(`/${l}/${p} shows Alhambra's hours on its card and none on Walnut's`, async ({ page }) => {
      await page.goto(`/${l}/${p}`);
      const cards = page.locator('#locations .ui-loc');
      await expect(cards).toHaveCount(2);
      // The sign photo came off the cards on 2026-11-30 (it is the header logo now).
      await expect(cards.locator('img')).toHaveCount(0);
      for (const h of HOURS) await expect(cards.nth(0).locator('[data-hours]')).toContainText(h);
      await expect(cards.nth(1).locator('[data-hours]')).toHaveCount(0);
      expect(await cards.nth(1).innerText()).not.toMatch(NO_HOURS);
    });
  }

  for (const p of ['', 'terms/']) {
    test(`/${l}/${p} footer shows Alhambra's hours under its address, none for Walnut`, async ({ page }) => {
      await page.goto(`/${l}/${p}`);
      const cols = page.locator('footer [data-rf-col]');
      await expect(page.locator('footer [data-hours]')).toHaveCount(1);
      for (const h of HOURS) await expect(cols.nth(1).locator('[data-hours]')).toContainText(h);
      expect(await cols.nth(1).locator('.c-rf-place').nth(1).innerText()).not.toMatch(NO_HOURS);
    });
  }

  test(`/${l}/ footer hours fit at 390px with no sideways scroll`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`/${l}/`);
    const hours = page.locator('footer [data-hours]');
    await expect(hours).toBeVisible();
    const box = await hours.boundingBox();
    expect(box!.x + box!.width).toBeLessThanOrEqual(390);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  });

  for (const slug of ['privacy', 'notice-of-privacy-practices', 'accessibility', 'terms', 'nondiscrimination']) {
    test(`/${l}/${slug}/ has real content`, async ({ page }) => {
      await page.goto(`/${l}/${slug}/`);
      await expect(page.locator('h1')).toHaveCount(1);
      expect((await page.locator('main article').innerText()).length).toBeGreaterThan(800);
      expect(await page.locator('main').innerText()).not.toMatch(/待提供|placeholder/i);
    });
  }
}

for (const path of ['/en/ortho-k/']) {
  test(`${path} answers "Is Ortho-K safe for kids?" with real safety guidance`, async ({ page }) => {
    await page.goto(path);
    const faq = page.locator('#faq');
    await expect(faq).toContainText('infection');
    await expect(faq).toContainText('(800) 991-8881');
  });
}

for (const l of ['en', 'zh-hans', 'zh-hant']) {
  test(`/${l}/ortho-k/ shows the VIPOK and CRT logos`, async ({ page }) => {
    await page.goto(`/${l}/ortho-k/`);
    const s = page.locator('#lenses');
    await expect(s.locator('img')).toHaveCount(2);
    await expect(s).toContainText('VIPOK');
  });
}

for (const l of ['en', 'zh-hant']) {
  test(`/${l}/ every body call-to-book button shows a phone icon`, async ({ page }) => {
    await page.goto(`/${l}/`);
    const buttons = page.locator('main [data-cta="book"]');
    expect(await buttons.count()).toBeGreaterThan(0);
    await expect(page.locator('main [data-cta="book"] svg[data-icon="phone"]')).toHaveCount(await buttons.count());
  });
}

for (const l of ['en', 'zh-hans', 'zh-hant']) {
  test(`/${l}/ortho-k/eye-exams/ covers amblyopia and links both posters`, async ({ page, request }) => {
    await page.goto(`/${l}/ortho-k/eye-exams/`);
    expect(await page.locator('main h2').count()).toBeGreaterThanOrEqual(4);
    await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', /3/);
    const links = page.locator('#poster a[download]');
    await expect(links).toHaveCount(2);
    // The poster's 13 drawings, decorative (the card text says the same thing).
    const art = page.locator('.c-card img');
    await expect(art).toHaveCount(13);
    // The poster's Causes panel itself: English on EN, 繁體 on both Chinese pages.
    await expect(page.locator('.c-poster img')).toHaveAttribute('src', new RegExp(`poster-causes-${l === 'en' ? 'en' : 'zh-hant'}`));
    expect(await art.evaluateAll((els) => els.every((e) => e.getAttribute('alt') === ''))).toBe(true);
    for (const href of await links.evaluateAll((els) => els.map((e) => e.getAttribute('href') ?? ''))) {
      expect((await request.get(href)).status()).toBe(200);
    }
  });

  test(`/${l}/ortho-k/ shows the six treatment steps and the services`, async ({ page }) => {
    await page.goto(`/${l}/ortho-k/`);
    await expect(page.locator('#visit ol > li')).toHaveCount(6);
    await expect(page.locator('#visit .ui-draft')).toHaveCount(0);
    await expect(page.locator('#services .c-service')).toHaveCount(3);
    await expect(page.locator('meta[name="description"]')).toHaveCount(1);
  });
}

