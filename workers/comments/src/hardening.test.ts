import { describe, it, expect, vi } from 'vitest';
import worker from './index';
import { pageAllowed, maxTextFor, MAX_TEXT, MAX_ANSWER_TEXT } from './rules';
// The overlay's own key function, so these tests follow it if it changes.
import { commentKeyFor } from '../../../public/_review/site-key.js';

const ORIGIN = 'https://1234.pasadenaworks.com';
const TOKEN = 'test-token-123';
const ctx = {} as ExecutionContext;

function makeKv(initial: Record<string, string> = {}) {
  const store: Record<string, string> = { ...initial };
  return {
    store,
    get: vi.fn(async (key: string) => store[key] ?? null),
    put: vi.fn(async (key: string, value: string) => { store[key] = value; }),
  };
}
type Kv = ReturnType<typeof makeKv>;
const env = (kv: Kv, extra: Record<string, string> = {}) =>
  ({ COMMENTS_KV: kv as unknown as KVNamespace, ALLOWED_ORIGIN: ORIGIN, RESOLVE_TOKEN: TOKEN, ...extra });

const post = (kv: Kv, body: unknown, origin: string | null = ORIGIN, path = '/comments', extraHeaders: Record<string, string> = {}) =>
  worker.fetch(new Request(`https://worker${path}`, {
    method: 'POST',
    headers: { ...(origin === null ? {} : { Origin: origin }), ...extraHeaders },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  }), env(kv), ctx);

const site = (page: string, text = 'A note', more: object = {}) => ({ concept: 'C-site', page, text, ...more });

describe('POST /comments: Origin', () => {
  it('accepts the staging origin', async () => {
    const kv = makeKv();
    expect((await post(kv, site('en'))).status).toBe(201);
    expect(kv.put).toHaveBeenCalledOnce();
  });

  for (const origin of [null, 'https://evil.example', 'https://1234.pasadenaworks.com.evil.example', 'http://1234.pasadenaworks.com', 'https://www.1234orthok.com', 'null', 'https://1234.pasadenaworks.com/']) {
    it(`rejects ${origin === null ? 'no Origin header' : `Origin ${origin}`} with 403 and stores nothing`, async () => {
      const kv = makeKv();
      const res = await post(kv, site('en'), origin);
      expect(res.status).toBe(403);
      expect(kv.put).not.toHaveBeenCalled();
    });
  }

  it('keeps reads public: GET /comments without an Origin header works', async () => {
    const kv = makeKv({ 'C-site:en': JSON.stringify([{ text: 'x', createdAt: '2026-11-01T00:00:00.000Z' }]) });
    const res = await worker.fetch(new Request('https://worker/comments?concept=C-site&page=en'), env(kv), ctx);
    expect(res.status).toBe(200);
    expect(res.headers.get('Access-Control-Allow-Origin')).toBe(ORIGIN);
  });

  it('keeps the CORS preflight as it was', async () => {
    const res = await worker.fetch(new Request('https://worker/comments', { method: 'OPTIONS' }), env(makeKv()), ctx);
    expect(res.status).toBe(200);
    expect(res.headers.get('Access-Control-Allow-Origin')).toBe(ORIGIN);
    expect(res.headers.get('Access-Control-Allow-Methods')).toBe('GET, POST, OPTIONS');
  });

  it('lets the token-authenticated resolve route through without an Origin (the CLI sends none)', async () => {
    const kv = makeKv({ 'C-site:en': JSON.stringify([{ text: 'x', createdAt: '2026-11-01T00:00:00.000Z' }]) });
    const res = await post(kv, { concept: 'C-site', page: 'en', createdAt: '2026-11-01T00:00:00.000Z' }, null, '/comments/resolve', { Authorization: `Bearer ${TOKEN}` });
    expect(res.status).toBe(200);
  });

  it('does not let the staging Origin stand in for the resolve token', async () => {
    const kv = makeKv({ 'C-site:en': JSON.stringify([{ text: 'x', createdAt: '2026-11-01T00:00:00.000Z' }]) });
    const res = await post(kv, { concept: 'C-site', page: 'en', createdAt: '2026-11-01T00:00:00.000Z' }, ORIGIN, '/comments/resolve');
    expect(res.status).toBe(401);
    expect(kv.put).not.toHaveBeenCalled();
  });

  it('leaves /booking as it was: no Origin check (it is still off unless BOOKING_ENABLED)', async () => {
    const good = { parentName: 'A', phone: '6262825388', location: 'alhambra' };
    expect((await post(makeKv(), good, null, '/booking')).status).toBe(410);
    expect((await post(makeKv(), good, 'https://www.1234orthok.com', '/booking')).status).toBe(410);
    const on = (origin: string | null) => worker.fetch(new Request('https://worker/booking', {
      method: 'POST', headers: origin ? { Origin: origin } : {}, body: JSON.stringify(good),
    }), env(makeKv(), { BOOKING_ENABLED: 'true' }), ctx);
    expect((await on('https://www.1234orthok.com')).status).toBe(201);
    expect((await on(null)).status).toBe(201);
  });
});

describe('POST /comments: page', () => {
  const sitePaths = [
    '/', '/en/', '/zh-hant/', '/zh-hans/', '/en/about/', '/zh-hant/ortho-k/eye-exams/', '/zh-hans/ortho-k/eye-surface/',
    '/en/guides/', '/zh-hant/guides/ortho-k-first-weeks/', '/en/questions/', '/en/logo-options/', '/en/eye-care-terms/',
    '/en/notice-of-privacy-practices/', '/en/cost-insurance/', '/en/about/index.html',
  ];
  for (const path of sitePaths) {
    it(`accepts the overlay's key for ${path}`, () => {
      const { concept, page } = commentKeyFor(path);
      expect(pageAllowed(concept, page)).toBe(true);
    });
  }

  it("accepts the answers thread and the mockups' homepage threads", async () => {
    expect((await post(makeKv(), site('en/questions/answers', 'Q1 · Age\nUsually 7.'))).status).toBe(201);
    for (const [concept, page] of [['A-friendly-notebook', 'homepage-EN'], ['E-modern-practice', 'homepage-zh-Hant']]) {
      expect((await post(makeKv(), { concept, page, text: 'Nice' })).status).toBe(201);
    }
  });

  const badSite = [
    'EN', 'fr', 'en/', '/en', 'en//about', 'en/About', 'en/a b', 'en/a:b', 'en/../booking', 'en/a/b/c/d', 'en/x%20y',
    'zh-hant/關於', 'en/-x', 'en/x-', 'en/x--y', 'en/x_y', 'en/x.html', 'homepage-EN', 'en\nx', 'en/' + 'a'.repeat(200),
  ];
  for (const page of badSite) {
    it(`rejects C-site page ${JSON.stringify(page.slice(0, 40))} with 400 and stores nothing`, async () => {
      const kv = makeKv();
      const res = await post(kv, site(page));
      expect(res.status).toBe(400);
      expect(kv.put).not.toHaveBeenCalled();
    });
  }

  for (const page of ['home', 'Homepage desktop EN', 'homepage-', 'homepage-EN/x', 'homepage-E N', 'en']) {
    it(`rejects mockup page ${JSON.stringify(page)} with 400`, async () => {
      const kv = makeKv();
      expect((await post(kv, { concept: 'A-friendly-notebook', page, text: 'x' })).status).toBe(400);
      expect(kv.put).not.toHaveBeenCalled();
    });
  }
});

describe('POST /comments: text length', () => {
  it(`accepts ${MAX_TEXT} characters and rejects ${MAX_TEXT + 1} with a clear message`, async () => {
    expect((await post(makeKv(), site('en', 'x'.repeat(MAX_TEXT)))).status).toBe(201);
    const kv = makeKv();
    const res = await post(kv, site('en', 'x'.repeat(MAX_TEXT + 1)));
    expect(res.status).toBe(400);
    expect(((await res.json()) as { error: string }).error).toContain('at most 2,000 characters');
    expect(kv.put).not.toHaveBeenCalled();
  });

  it('counts the text after trimming surrounding spaces', async () => {
    expect((await post(makeKv(), site('en', `   ${'x'.repeat(MAX_TEXT)}\n\n`))).status).toBe(201);
  });

  it('applies the same cap to the concept mockups', async () => {
    expect((await post(makeKv(), { concept: 'A-friendly-notebook', page: 'homepage-EN', text: 'x'.repeat(MAX_TEXT + 1) })).status).toBe(400);
  });

  it(`gives the answers thread ${MAX_ANSWER_TEXT} characters`, async () => {
    expect(maxTextFor('C-site', 'en/questions/answers')).toBe(MAX_ANSWER_TEXT);
    expect(maxTextFor('C-site', 'en/questions')).toBe(MAX_TEXT);
    expect((await post(makeKv(), site('en/questions/answers', `Q1 · Age\n${'x'.repeat(5_000)}`))).status).toBe(201);
    expect((await post(makeKv(), site('en/questions/answers', 'x'.repeat(MAX_ANSWER_TEXT)))).status).toBe(201);
    const res = await post(makeKv(), site('en/questions/answers', 'x'.repeat(MAX_ANSWER_TEXT + 1)));
    expect(res.status).toBe(400);
    expect(((await res.json()) as { error: string }).error).toContain('20,000');
  });
});

describe('POST /comments: pin position (percent of the page, 0–100)', () => {
  for (const [x, y] of [[0, 0], [100, 100], [50.5, 12.25], [0, 100]]) {
    it(`accepts ${x}, ${y}`, async () => {
      const res = await post(makeKv(), site('en', 'pin', { xPercent: x, yPercent: y }));
      expect(res.status).toBe(201);
      expect(await res.json()).toMatchObject({ xPercent: x, yPercent: y });
    });
  }

  const bad: [string, object][] = [
    ['x below 0', { xPercent: -1, yPercent: 10 }],
    ['y above 100', { xPercent: 10, yPercent: 101 }],
    ['huge px-like values', { xPercent: 1280, yPercent: 4000 }],
    ['a string', { xPercent: '50', yPercent: 50 }],
    ['null (what JSON makes of Infinity/NaN)', { xPercent: null, yPercent: 50 }],
    ['only x', { xPercent: 50 }],
    ['only y', { yPercent: 50 }],
  ];
  for (const [name, pos] of bad) {
    it(`rejects ${name} with 400 and stores nothing`, async () => {
      const kv = makeKv();
      expect((await post(kv, site('en', 'pin', pos))).status).toBe(400);
      expect(kv.put).not.toHaveBeenCalled();
    });
  }
});

describe('bad JSON answers 400, not 500', () => {
  for (const [name, body] of [['broken JSON', '{"concept":'], ['null', 'null'], ['an array', '[]'], ['a string', '"hi"'], ['an empty body', '']]) {
    it(`POST /comments with ${name}`, async () => {
      expect((await post(makeKv(), body)).status).toBe(400);
    });
    it(`POST /comments/resolve (with the token) with ${name}`, async () => {
      expect((await post(makeKv(), body, null, '/comments/resolve', { Authorization: `Bearer ${TOKEN}` })).status).toBe(400);
    });
  }

  it('POST /comments with non-string fields', async () => {
    expect((await post(makeKv(), { concept: 'C-site', page: 'en', text: 5 })).status).toBe(400);
    expect((await post(makeKv(), { concept: ['C-site'], page: 'en', text: 'x' })).status).toBe(400);
  });
});
