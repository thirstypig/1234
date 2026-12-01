import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import DRAFTS from '../../src/content/drafts/en.json' with { type: 'json' };
import en from '../../src/content/copy/en.json' with { type: 'json' };
import zhHant from '../../src/content/copy/zh-hant.json' with { type: 'json' };
import zhHans from '../../src/content/copy/zh-hans.json' with { type: 'json' };
import PROPOSALS from '../../src/content/proposals/en.json' with { type: 'json' };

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
    // Never touch the real comments Worker (the sidebar and the questions page's answer form both read it).
    await page.route('https://1234-review-comments.jimmyc316.workers.dev/**', (route) =>
      route.fulfill({ headers: { 'Access-Control-Allow-Origin': '*' }, json: { comments: [] } }));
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

// The answer form on /en/questions/ (src/features/drafts/answers-client.ts). The Worker is always
// mocked; the thread mirrors ANSWERS_PAGE in src/lib/answers.ts.
test.describe('answer form on /en/questions/', () => {
  const WORKER = 'https://1234-review-comments.jimmyc316.workers.dev';
  const ANSWERS_PAGE = 'en/questions/answers';
  const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type' };
  const practice = DRAFTS.questions.filter((q) => q.for === 'practice');
  const attorney = DRAFTS.questions.filter((q) => q.for === 'attorney');
  type Worker = { answers: { text: string; createdAt: string }[]; fail: boolean; posted: any[] };
  let worker: Worker;

  test.beforeEach(async ({ page }) => {
    worker = { answers: [], fail: false, posted: [] };
    await page.addInitScript(() => localStorage.setItem('1234-review-unlocked', 'true'));
    await page.route(`${WORKER}/**`, async (route) => {
      const req = route.request();
      if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS });
      const body = req.method() === 'POST' ? req.postDataJSON() : null;
      const isAnswers = (body?.page ?? new URL(req.url()).searchParams.get('page')) === ANSWERS_PAGE;
      // The feedback sidebar's own thread (en/questions): always empty.
      if (!isAnswers) return route.fulfill({ headers: CORS, json: body ? {} : { comments: [] } });
      if (worker.fail) return route.abort('failed');
      if (body) {
        worker.posted.push(body);
        return route.fulfill({ status: 201, headers: CORS, json: { text: body.text, createdAt: '2026-11-30T18:00:00.000Z' } });
      }
      return route.fulfill({ headers: CORS, json: { comments: worker.answers } });
    });
  });

  const box = (page: Page, id: string) => page.locator(`#${id} textarea[data-answer="${id}"]`);
  const status = (page: Page, id: string) => page.locator(`[data-answer-status="${id}"]`);
  const panel = (page: Page, where: 'top' | 'bottom') => page.locator(`[data-answer-panel="${where}"]`);

  test('every practice question has a labelled answer box; attorney questions get a line instead', async ({ page }) => {
    await page.goto(QUESTIONS_PATH);
    await expect(page.locator('textarea[data-answer]')).toHaveCount(practice.length);
    for (const q of practice) {
      await expect(page.getByLabel(`Your answer to ${q.id}`, { exact: true })).toHaveCount(1);
      await expect(box(page, q.id)).toBeVisible();
    }
    for (const q of attorney) {
      await expect(page.locator(`#${q.id} textarea`)).toHaveCount(0);
      await expect(page.locator(`#${q.id}`)).toContainText('We’ll send this one to the attorney.');
    }
    await expect(page.locator('[data-answer-count]')).toHaveText(`0 of ${practice.length} answered`);
    await expect(page.locator('[data-answer-send]')).toHaveCount(2);
    await expect(page.locator('h1')).toHaveCount(1);
  });

  test('typing is saved on this device and survives a reload', async ({ page }) => {
    await page.goto(QUESTIONS_PATH);
    await box(page, 'Q1').fill('Usually around age 7.');
    await expect(status(page, 'Q1')).toHaveText('Saved on this device. Not sent yet.');
    await page.reload();
    await expect(box(page, 'Q1')).toHaveValue('Usually around age 7.');
    expect(worker.posted).toEqual([]);
  });

  test('Send posts one comment per new answer, marks them answered, and re-sends only edits as "(updated)"', async ({ page }) => {
    const [a, b] = practice;
    await page.goto(QUESTIONS_PATH);
    await box(page, a.id).fill('  First answer.  ');
    await box(page, b.id).fill('Second answer,\non two lines.');
    await panel(page, 'top').locator('[data-answer-send]').click();
    await expect.poll(() => worker.posted.length).toBe(2);
    expect(worker.posted).toEqual([
      { concept: 'C-site', page: ANSWERS_PAGE, text: `${a.id} · ${a.topic}\nFirst answer.` },
      { concept: 'C-site', page: ANSWERS_PAGE, text: `${b.id} · ${b.topic}\nSecond answer,\non two lines.` },
    ]);
    await expect(panel(page, 'top').locator('[data-answer-msg]')).toHaveText('Sent 2 answers. Thank you!');
    await expect(status(page, a.id)).toHaveText('Answered November 30, 2026.');
    await expect(page.locator('[data-answer-count]')).toHaveText(`2 of ${practice.length} answered`);

    // Nothing changed: nothing is sent.
    await panel(page, 'bottom').locator('[data-answer-send]').click();
    await expect(panel(page, 'bottom').locator('[data-answer-msg]')).toContainText('Nothing new to send');
    expect(worker.posted).toHaveLength(2);

    // Edit one: only it goes again, marked (updated).
    await box(page, b.id).fill('A better second answer.');
    await expect(status(page, b.id)).toContainText('changed it since');
    await panel(page, 'bottom').locator('[data-answer-send]').click();
    await expect.poll(() => worker.posted.length).toBe(3);
    expect(worker.posted[2]).toEqual({ concept: 'C-site', page: ANSWERS_PAGE, text: `${b.id} · ${b.topic} (updated)\nA better second answer.` });
  });

  test('answers already sent (from any device) are marked answered when the page loads', async ({ page }) => {
    const [a, b] = practice;
    worker.answers = [
      { text: `${b.id} · ${b.topic} (updated)\nNewest.`, createdAt: '2026-11-30T19:00:00.000Z' },
      { text: `${b.id} · ${b.topic}\nOlder.`, createdAt: '2026-11-29T19:00:00.000Z' },
      { text: `${a.id} · ${a.topic}\nFrom the office computer.`, createdAt: '2026-11-28T19:00:00.000Z' },
    ];
    await page.goto(QUESTIONS_PATH);
    await expect(page.locator('[data-answer-count]')).toHaveText(`2 of ${practice.length} answered`);
    await expect(status(page, a.id)).toHaveText('Answered November 28, 2026.');
    await expect(status(page, b.id)).toHaveText('Answered November 30, 2026.');
    await expect(box(page, b.id)).toHaveValue('Newest.');
    await expect(box(page, a.id)).toHaveValue('From the office computer.');
    await expect(status(page, practice[2].id)).toHaveText('Not answered yet.');
  });

  test('when the Worker can\'t be reached, the page says so and keeps every word', async ({ page }) => {
    worker.fail = true;
    await page.goto(QUESTIONS_PATH);
    const topError = panel(page, 'top').locator('[data-answer-error]');
    await expect(topError).toBeVisible();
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

  test('passes axe with answers and errors showing, and fits 390px', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 800 });
    worker.answers = [{ text: `${practice[0].id} · ${practice[0].topic}\nDone.`, createdAt: '2026-11-30T18:00:00.000Z' }];
    await page.goto(QUESTIONS_PATH);
    await expect(status(page, practice[0].id)).toContainText('Answered');
    await box(page, practice[1].id).fill('Draft');
    await panel(page, 'bottom').locator('[data-answer-send]').click();
    await expect(panel(page, 'bottom').locator('[data-answer-msg]')).toContainText('Sent 1 answer');
    const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
    expect(r.violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);

    worker.fail = true;
    await page.reload();
    await expect(panel(page, 'top').locator('[data-answer-error]')).toBeVisible();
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
    await page.route('https://1234-review-comments.jimmyc316.workers.dev/**', (route) =>
      route.fulfill({ headers: { 'Access-Control-Allow-Origin': '*' }, json: { comments: [] } }));
  });

  test('/en/ shows the proposed hero and intro, and none of the live hero and intro', async ({ page }) => {
    await page.goto('/en/');
    const hero = page.locator('.ui-hero');
    await expect(hero.locator('.ui-eyebrow')).toHaveText(PROPOSALS.hero.eyebrow);
    await expect(hero.locator('h1')).toContainText(PROPOSALS.hero.title);
    await expect(hero.locator('h1 .ui-mark')).toHaveText(PROPOSALS.hero.mark);
    await expect(hero.locator('p.ui-lead')).toHaveText(PROPOSALS.hero.lead);
    await expect(page.locator('main h2').first()).toHaveText(PROPOSALS.hero.introTitle);
    await expect(page.locator('main')).toContainText(PROPOSALS.hero.introLead);
    // Buttons and trust line stay as live.
    await expect(hero.locator('[data-cta="book"]')).toHaveText(en.cta.book);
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

  test('the "Learn more" rows link the logo options page on English pages only, and it is not in the sitemap', async ({ page, request }) => {
    await page.goto('/en/');
    await expect(page.locator(`.ui-sheet ul[aria-label="Learn more"] a[href="${LOGO_PAGE}"]`)).toHaveText(PROPOSALS.logos.navLabel);
    const learn = page.locator('.ui-footer h3', { hasText: 'Learn more' }).locator('..');
    await expect(learn.locator(`a[href="${LOGO_PAGE}"]`)).toHaveText(PROPOSALS.logos.navLabel);
    await page.goto(LOGO_PAGE);
    await expect(page.locator(`.ui-footer a[href="${LOGO_PAGE}"]`)).toHaveAttribute('aria-current', 'page');
    await page.goto('/zh-hant/');
    await expect(page.locator(`a[href="${LOGO_PAGE}"]`)).toHaveCount(0);
    const sitemap = await request.get('/sitemap.xml');
    if (sitemap.ok()) expect(await sitemap.text()).not.toContain(PROPOSALS.logos.slug);
  });
});
