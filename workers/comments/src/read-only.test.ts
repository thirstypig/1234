import { describe, it, expect, vi } from 'vitest';
import worker from './index';
import { APPROVALS_KEY } from './approvals';

// Read-only since reviews moved to Nodding (2026-12-22): old comments, answers and approvals stay readable, and
// nothing can be saved, even from the review copy's Origin or with the old token.
const ORIGIN = 'https://1234.pasadenaworks.com';
const TOKEN = 'test-token-123';

function makeKv(initial: Record<string, string> = {}) {
  const store: Record<string, string> = { ...initial };
  return {
    store,
    get: vi.fn(async (key: string) => store[key] ?? null),
    put: vi.fn(async (key: string, value: string) => { store[key] = value; }),
    list: vi.fn(async ({ prefix }: { prefix: string }) => ({
      keys: Object.keys(store).filter((k) => k.startsWith(prefix)).sort().map((name) => ({ name })), list_complete: true,
    })),
  };
}
type Kv = ReturnType<typeof makeKv>;
const env = (kv: Kv, extra: Record<string, string> = {}) =>
  ({ COMMENTS_KV: kv as unknown as KVNamespace, ALLOWED_ORIGIN: ORIGIN, RESOLVE_TOKEN: TOKEN, ...extra });
const get = (kv: Kv, path: string) => worker.fetch(new Request(`https://worker${path}`), env(kv));

const writes: [string, object][] = [
  ['/comments', { concept: 'C-site', page: 'en', text: 'A note' }],
  ['/comments/resolve', { concept: 'C-site', page: 'en', createdAt: '2026-11-01T10:00:00.000Z' }],
  ['/approvals', { item: 'draft:faq', approver: 'Dr. Woo' }],
  ['/approvals/undo', { item: 'draft:faq' }],
  ['/approvals/posted', { item: 'draft:faq' }],
  ['/answered', { question: 'Q1' }],
];

describe('the retired Worker is read-only', () => {
  for (const [path, body] of writes) {
    it(`POST ${path} answers 410 and stores nothing, even with the review Origin and the token`, async () => {
      const kv = makeKv({ 'C-site:en': JSON.stringify([{ text: 'Old', createdAt: '2026-11-01T10:00:00.000Z' }]) });
      const res = await worker.fetch(new Request(`https://worker${path}`, {
        method: 'POST', headers: { Origin: ORIGIN, Authorization: `Bearer ${TOKEN}` }, body: JSON.stringify(body),
      }), env(kv));
      expect(res.status).toBe(410);
      expect(((await res.json()) as { error: string }).error).toMatch(/Nodding/);
      expect(kv.put).not.toHaveBeenCalled();
    });
  }

  it('still returns old comments, newest first, with addressed marks', async () => {
    const kv = makeKv({ 'C-site:en': JSON.stringify([
      { text: 'first', createdAt: '2026-11-01T10:00:00.000Z', resolvedAt: '2026-11-02T10:00:00.000Z' },
      { text: 'second', createdAt: '2026-11-03T10:00:00.000Z' },
    ]) });
    const res = await get(kv, '/comments?concept=C-site&page=en');
    expect(res.status).toBe(200);
    const { comments } = await res.json() as { comments: { text: string; resolvedAt?: string }[] };
    expect(comments.map((c) => c.text)).toEqual(['second', 'first']);
    expect(comments[1].resolvedAt).toBeTruthy();
  });

  it('still lists a whole concept for the old comments log', async () => {
    const kv = makeKv({
      'C-site:en': JSON.stringify([{ text: 'a', createdAt: '2026-11-01T10:00:00.000Z' }]),
      'C-site:en/about': JSON.stringify([{ text: 'b', createdAt: '2026-11-02T10:00:00.000Z' }]),
    });
    const { comments } = await (await get(kv, '/comments/all?concept=C-site')).json() as { comments: { page: string }[] };
    expect(comments.map((c) => c.page)).toEqual(['en/about', 'en']);
  });

  it('still returns the old approvals', async () => {
    const kv = makeKv({ [APPROVALS_KEY]: JSON.stringify({ approvals: { 'draft:faq': { approver: 'Dr. Woo', approvedAt: '2026-12-02T10:00:00.000Z' } }, answered: {}, events: [] }) });
    const body = await (await get(kv, '/approvals')).json() as { approvals: Record<string, { approver: string }> };
    expect(body.approvals['draft:faq'].approver).toBe('Dr. Woo');
  });

  it('still refuses to read keys outside the comment concepts (booking, rate limits, approvals)', async () => {
    const kv = makeKv({ 'rl:9.9.9.9': '1', 'booking:x': '{}' });
    for (const path of ['/comments?concept=rl&page=9.9.9.9', '/comments?concept=booking&page=x', '/comments/all?concept=review', '/comments/all']) {
      expect((await get(kv, path)).status, path).toBe(400);
    }
  });

  it('leaves booking closed as it was', async () => {
    const kv = makeKv();
    const res = await worker.fetch(new Request('https://worker/booking', { method: 'POST', body: '{}' }), env(kv));
    expect(res.status).toBe(410);
    expect(kv.put).not.toHaveBeenCalled();
  });
});
