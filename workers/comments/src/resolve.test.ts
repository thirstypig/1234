import { describe, it, expect, vi } from 'vitest';
import worker, { tokenMatches } from './index';

// A KV mock with list(), paged two keys at a time so the cursor loop is exercised.
function makeKv(initial: Record<string, string> = {}) {
  const store: Record<string, string> = { ...initial };
  return {
    store,
    get: vi.fn(async (key: string) => store[key] ?? null),
    put: vi.fn(async (key: string, value: string) => { store[key] = value; }),
    list: vi.fn(async ({ prefix, cursor }: { prefix: string; cursor?: string }) => {
      const names = Object.keys(store).filter((k) => k.startsWith(prefix)).sort();
      const start = cursor ? Number(cursor) : 0;
      const page = names.slice(start, start + 2);
      const done = start + 2 >= names.length;
      return { keys: page.map((name) => ({ name })), list_complete: done, cursor: done ? undefined : String(start + 2) };
    }),
  };
}
const TOKEN = 'test-token-123';
const env = (kv: ReturnType<typeof makeKv>, token: string | undefined = TOKEN) =>
  ({ COMMENTS_KV: kv as unknown as KVNamespace, ALLOWED_ORIGIN: 'https://1234.pasadenaworks.com', RESOLVE_TOKEN: token });
const ctx = {} as ExecutionContext;

const seed = () => makeKv({
  'C-site:en': JSON.stringify([{ text: 'Bigger photo', createdAt: '2026-11-01T10:00:00.000Z', xPercent: 10, yPercent: 20 }]),
  'C-site:en/about': JSON.stringify([{ text: 'Typo in bio', createdAt: '2026-11-02T10:00:00.000Z' }, { text: 'Love it', createdAt: '2026-11-03T10:00:00.000Z' }]),
  'C-site:zh-hant': JSON.stringify([{ text: '字太小', createdAt: '2026-11-04T10:00:00.000Z' }]),
  'C-site:en/questions/answers': JSON.stringify([{ text: 'Q1 · Age\nUsually 7.', createdAt: '2026-11-05T10:00:00.000Z' }]),
  'C-picture-book:home': JSON.stringify([{ text: 'Other concept', createdAt: '2026-11-06T10:00:00.000Z' }]),
  'booking:rate:1.2.3.4': '3',
});

const resolve = (kv: ReturnType<typeof makeKv>, body: object, auth: string | null = `Bearer ${TOKEN}`, token?: string) =>
  worker.fetch(new Request('https://worker/comments/resolve', {
    method: 'POST', body: JSON.stringify(body), headers: auth ? { Authorization: auth } : {},
  }), env(kv, token ?? TOKEN), ctx);

describe('GET /comments/all', () => {
  it('lists every comment in the concept across pages and pages of keys, newest first, with its page', async () => {
    const kv = seed();
    const res = await worker.fetch(new Request('https://worker/comments/all?concept=C-site'), env(kv), ctx);
    expect(res.status).toBe(200);
    const { comments } = await res.json() as { comments: { page: string; text: string }[] };
    expect(comments.map((c) => c.page)).toEqual(['en/questions/answers', 'zh-hant', 'en/about', 'en/about', 'en']);
    expect(comments.map((c) => c.text)).not.toContain('Other concept');
    expect(kv.list.mock.calls.length).toBeGreaterThan(1);
  });

  it('rejects a missing or non-comment concept', async () => {
    for (const q of ['', '?concept=booking']) {
      const res = await worker.fetch(new Request(`https://worker/comments/all${q}`), env(seed()), ctx);
      expect(res.status).toBe(400);
    }
  });
});

describe('POST /comments/resolve', () => {
  it('needs the secret token', async () => {
    const kv = seed();
    for (const auth of [null, 'Bearer wrong', TOKEN, 'Bearer ']) {
      expect((await resolve(kv, { concept: 'C-site', page: 'en', createdAt: '2026-11-01T10:00:00.000Z' }, auth)).status).toBe(401);
    }
    expect(kv.put).not.toHaveBeenCalled();
  });

  it('answers 401 when no token is configured, even to an empty Bearer', async () => {
    const kv = seed();
    const res = await worker.fetch(new Request('https://worker/comments/resolve', {
      method: 'POST', body: '{}', headers: { Authorization: 'Bearer ' },
    }), { COMMENTS_KV: kv as unknown as KVNamespace, ALLOWED_ORIGIN: 'x' }, ctx);
    expect(res.status).toBe(401);
  });

  it('marks one comment addressed with a date and note, keeping it and its neighbors', async () => {
    const kv = seed();
    const res = await resolve(kv, { concept: 'C-site', page: 'en/about', createdAt: '2026-11-02T10:00:00.000Z', note: ' Fixed the spelling. ' });
    expect(res.status).toBe(200);
    const stored = JSON.parse(kv.store['C-site:en/about']);
    expect(stored).toHaveLength(2);
    expect(stored[0].text).toBe('Typo in bio');
    expect(stored[0].resolvedAt).toMatch(/^\d{4}-\d\d-\d\dT/);
    expect(stored[0].resolvedNote).toBe('Fixed the spelling.');
    expect(stored[1].resolvedAt).toBeUndefined();
  });

  it('reopens an addressed comment', async () => {
    const kv = seed();
    await resolve(kv, { concept: 'C-site', page: 'en', createdAt: '2026-11-01T10:00:00.000Z', note: 'done' });
    await resolve(kv, { concept: 'C-site', page: 'en', createdAt: '2026-11-01T10:00:00.000Z', reopen: true });
    const [c] = JSON.parse(kv.store['C-site:en']);
    expect(c.resolvedAt).toBeUndefined();
    expect(c.resolvedNote).toBeUndefined();
    expect(c.xPercent).toBe(10);
  });

  it('404s on an unknown comment and never touches the answers thread', async () => {
    const kv = seed();
    expect((await resolve(kv, { concept: 'C-site', page: 'en', createdAt: '2020-01-01T00:00:00.000Z' })).status).toBe(404);
    expect((await resolve(kv, { concept: 'C-site', page: 'en/questions/answers', createdAt: '2026-11-05T10:00:00.000Z' })).status).toBe(400);
    expect((await resolve(kv, { concept: 'booking', page: 'x', createdAt: 'y' })).status).toBe(400);
    expect(kv.put).not.toHaveBeenCalled();
  });
});

describe('GET /comments still returns addressed comments (the site filters them)', () => {
  it('includes resolvedAt so the overlay can hide them', async () => {
    const kv = seed();
    await resolve(kv, { concept: 'C-site', page: 'en', createdAt: '2026-11-01T10:00:00.000Z' });
    const res = await worker.fetch(new Request('https://worker/comments?concept=C-site&page=en'), env(kv), ctx);
    const { comments } = await res.json() as { comments: { resolvedAt?: string }[] };
    expect(comments[0].resolvedAt).toBeTruthy();
  });
});

describe('tokenMatches', () => {
  it('compares exactly', () => {
    expect(tokenMatches('abc', 'abc')).toBe(true);
    expect(tokenMatches('abd', 'abc')).toBe(false);
    expect(tokenMatches('abcd', 'abc')).toBe(false);
    expect(tokenMatches('', 'abc')).toBe(false);
    expect(tokenMatches('abc', undefined)).toBe(false);
  });
});
