import { describe, it, expect, vi } from 'vitest';
import worker from './index';
import { APPROVALS_KEY, MAX_BODY } from './approvals';
import registry from '../../../src/content/review/registry.json';
import approvers from '../../../src/content/review/approvers.json';
import drafts from '../../../src/content/drafts/en.json';

const ORIGIN = 'https://1234.pasadenaworks.com';
const TOKEN = 'test-token-123';
const ANSWERS = 'C-site:en/questions/answers';
const ctx = {} as ExecutionContext;

function makeKv(initial: Record<string, string> = {}) {
  const store: Record<string, string> = { ...initial };
  return {
    store,
    get: vi.fn(async (key: string) => store[key] ?? null),
    put: vi.fn(async (key: string, value: string) => { store[key] = value; }),
    list: vi.fn(async () => ({ keys: [], list_complete: true })),
  };
}
type Kv = ReturnType<typeof makeKv>;
const env = (kv: Kv, token: string | undefined) => ({ COMMENTS_KV: kv as unknown as KVNamespace, ALLOWED_ORIGIN: ORIGIN, RESOLVE_TOKEN: token });

const call = (kv: Kv, path: string, body: unknown, headers: Record<string, string> = {}, method = 'POST', ...rest: [token?: string]) =>
  worker.fetch(new Request(`https://worker${path}`, {
    method, headers, ...(method === 'GET' ? {} : { body: typeof body === 'string' ? body : JSON.stringify(body) }),
  }), env(kv, rest.length ? rest[0] : TOKEN), ctx);
const approve = (kv: Kv, body: unknown, origin: string | null = ORIGIN) => call(kv, '/approvals', body, origin === null ? {} : { Origin: origin });
const withToken = (kv: Kv, path: string, body: unknown, auth: string | null = `Bearer ${TOKEN}`, origin?: string) =>
  call(kv, path, body, { ...(auth ? { Authorization: auth } : {}), ...(origin ? { Origin: origin } : {}) });
const stored = (kv: Kv) => JSON.parse(kv.store[APPROVALS_KEY] ?? '{}');

// Answers in the questions page's thread, one comment each, as the answer form posts them.
const answered = (ids: string[]) => JSON.stringify(ids.map((id, i) => ({ text: `${id} · Topic\nAn answer.`, createdAt: `2026-12-01T10:00:0${i % 10}.000Z` })));
const item = (key: string) => registry.items.find((i) => i.key === key)!;
const FAQ = item('draft:faq');
const AGE = item('guide:ortho-k-age');
const DR = approvers[0];

describe('the registry the Worker bundles', () => {
  it('has every draft page and guide as an approvable item with its questions, and the approver list is ["Dr. Woo"]', () => {
    for (const p of drafts.pages as { slug: string; guide?: boolean; questions: string[] }[]) {
      const key = `${p.guide ? 'guide' : 'draft'}:${p.slug}`;
      expect(item(key)?.questions, key).toEqual(p.questions);
    }
    expect(approvers).toEqual(['Dr. Woo']);
  });

  it('accepts every real draft and guide key (with all its questions answered) and nothing else', async () => {
    const keys = registry.items.filter((i) => i.kind === 'draft' || i.kind === 'guide').map((i) => i.key);
    expect(keys.length).toBe(33);
    const all = registry.questions.map((q) => q.id);
    for (const key of keys) {
      const kv = makeKv({ [ANSWERS]: answered(all) });
      expect((await approve(kv, { item: key, approver: DR })).status, key).toBe(201);
    }
    for (const key of registry.items.filter((i) => !(i.kind === 'draft' || i.kind === 'guide')).map((i) => i.key)) {
      expect((await approve(makeKv(), { item: key, approver: DR })).status, key).toBe(400);
    }
  });
});

describe('GET /approvals', () => {
  it('is public (no Origin, no token) and empty to start', async () => {
    const res = await call(makeKv(), '/approvals', null, {}, 'GET');
    expect(res.status).toBe(200);
    expect(res.headers.get('Access-Control-Allow-Origin')).toBe(ORIGIN);
    expect(await res.json()).toEqual({ approvals: {}, answered: {}, events: [] });
  });

  it('lists approvals with the item title and link, and answered marks', async () => {
    const kv = makeKv({ [APPROVALS_KEY]: JSON.stringify({ approvals: { 'draft:faq': { approver: DR, approvedAt: '2026-12-02T10:00:00.000Z' } }, answered: { Q30: { at: '2026-12-02T09:00:00.000Z', note: 'by phone' } }, events: [] }) });
    const body = await (await call(kv, '/approvals', null, {}, 'GET')).json() as { approvals: Record<string, { title: string; href: string; kind: string; approver: string }>; answered: object };
    expect(body.approvals['draft:faq']).toMatchObject({ approver: DR, title: FAQ.title, href: '/en/faq/', kind: 'draft' });
    expect(body.answered).toEqual({ Q30: { at: '2026-12-02T09:00:00.000Z', note: 'by phone' } });
  });

  it('answers 200 with an empty list, not 500, when the stored value is damaged', async () => {
    const res = await call(makeKv({ [APPROVALS_KEY]: '{not json' }), '/approvals', null, {}, 'GET');
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ approvals: {}, answered: {}, events: [] });
  });
});

describe('POST /approvals', () => {
  const ready = () => makeKv({ [ANSWERS]: answered(FAQ.questions!) });

  it('records the approval with its date once every question on the page is answered', async () => {
    const kv = ready();
    const res = await approve(kv, { item: 'draft:faq', approver: DR });
    expect(res.status).toBe(201);
    const body = await res.json() as { item: string; approver: string; approvedAt: string };
    expect(body).toMatchObject({ item: 'draft:faq', approver: DR });
    expect(Date.parse(body.approvedAt)).not.toBeNaN();
    expect(stored(kv).approvals['draft:faq']).toEqual({ approver: DR, approvedAt: body.approvedAt });
    expect(stored(kv).events).toEqual([{ type: 'approved', key: 'draft:faq', at: body.approvedAt, by: DR }]);
  });

  it('is idempotent: a second approval keeps the first date and writes nothing', async () => {
    const kv = ready();
    const first = await (await approve(kv, { item: 'draft:faq', approver: DR })).json() as { approvedAt: string };
    kv.put.mockClear();
    const res = await approve(kv, { item: 'draft:faq', approver: DR });
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ approvedAt: first.approvedAt, already: true });
    expect(kv.put).not.toHaveBeenCalled();
  });

  for (const origin of [null, 'https://evil.example', 'http://1234.pasadenaworks.com', 'https://www.1234orthok.com', 'https://1234.pasadenaworks.com/']) {
    it(`rejects ${origin === null ? 'no Origin header' : `Origin ${origin}`} with 403 and stores nothing`, async () => {
      const kv = ready();
      expect((await approve(kv, { item: 'draft:faq', approver: DR }, origin)).status).toBe(403);
      expect(kv.put).not.toHaveBeenCalled();
    });
  }

  it('refuses while questions are unanswered, naming them, and stores nothing', async () => {
    const kv = makeKv({ [ANSWERS]: answered(FAQ.questions!.slice(0, 2)) });
    const res = await approve(kv, { item: 'draft:faq', approver: DR });
    expect(res.status).toBe(409);
    const body = await res.json() as { left: string[]; error: string };
    expect(body.left).toEqual(FAQ.questions!.slice(2));
    expect(body.error).toBe(`${FAQ.questions!.length - 2} questions still unanswered`);
    expect(kv.put).not.toHaveBeenCalled();
  });

  it('counts questions marked answered with the CLI (email or phone answers) as answered', async () => {
    const kv = makeKv({
      [ANSWERS]: answered(AGE.questions!.slice(1)),
      [APPROVALS_KEY]: JSON.stringify({ approvals: {}, answered: { [AGE.questions![0]]: { at: '2026-12-01T00:00:00.000Z' } }, events: [] }),
    });
    expect((await approve(kv, { item: 'guide:ortho-k-age', approver: DR })).status).toBe(201);
  });

  it('ignores comments in the answers thread that are not answers, and a damaged thread', async () => {
    const kv = makeKv({ [ANSWERS]: JSON.stringify([{ text: 'Q1 looks fine', createdAt: '2026-12-01T00:00:00.000Z' }]) });
    expect((await approve(kv, { item: 'draft:faq', approver: DR })).status).toBe(409);
    expect((await approve(makeKv({ [ANSWERS]: 'oops' }), { item: 'draft:faq', approver: DR })).status).toBe(409);
  });

  for (const bad of ['draft:nope', 'guide:faq', 'draft:FAQ', 'draft: faq', 'faq', 'proposal:home-hero', 'plan:seo-plan', 'note:eye-care-terms', `draft:${'a'.repeat(100)}`, 7, null, ['draft:faq']]) {
    it(`rejects item ${JSON.stringify(bad)} with 400`, async () => {
      const kv = ready();
      expect((await approve(kv, { item: bad, approver: DR })).status).toBe(400);
      expect(kv.put).not.toHaveBeenCalled();
    });
  }

  for (const bad of ['dr. woo', 'Dr Woo', 'James', '', 'Dr. Woo ', 1, null]) {
    it(`rejects approver ${JSON.stringify(bad)} with 403`, async () => {
      const kv = ready();
      expect((await approve(kv, { item: 'draft:faq', approver: bad })).status).toBe(403);
      expect(kv.put).not.toHaveBeenCalled();
    });
  }

  for (const bad of ['{', 'null', '[]', '"draft:faq"', JSON.stringify({ item: 'draft:faq', approver: DR, pad: 'x'.repeat(MAX_BODY) })]) {
    it(`answers 400 for the body ${bad.slice(0, 30)}`, async () => {
      expect((await approve(ready(), bad)).status).toBe(400);
    });
  }
});

describe('token routes: /approvals/undo, /approvals/posted, /answered', () => {
  const approved = () => makeKv({ [APPROVALS_KEY]: JSON.stringify({ approvals: { 'draft:faq': { approver: DR, approvedAt: '2026-12-02T10:00:00.000Z' } }, answered: {}, events: [] }) });

  for (const path of ['/approvals/undo', '/approvals/posted', '/answered']) {
    for (const [label, auth, token] of [['no token', null, TOKEN], ['a wrong token', 'Bearer nope', TOKEN], ['a token without Bearer', TOKEN, TOKEN], ['the secret unset', `Bearer ${TOKEN}`, undefined]] as const) {
      it(`${path} answers 401 with ${label} and stores nothing`, async () => {
        const kv = approved();
        const res = await call(kv, path, { item: 'draft:faq', question: 'Q1' }, auth ? { Authorization: auth } : {}, 'POST', token);
        expect(res.status).toBe(401);
        expect(kv.put).not.toHaveBeenCalled();
      });
    }
    it(`${path} ignores the Origin header (works from the CLI with none, and with any)`, async () => {
      for (const origin of [undefined, 'https://evil.example']) {
        const kv = approved();
        const body = path === '/answered' ? { question: 'Q1' } : { item: 'draft:faq' };
        expect((await withToken(kv, path, body, `Bearer ${TOKEN}`, origin)).status).toBe(200);
      }
    });
    it(`${path} answers 400 on bad JSON`, async () => {
      expect((await withToken(approved(), path, '{')).status).toBe(400);
    });
  }

  it('undo removes the approval and logs it; undoing again is 404', async () => {
    const kv = approved();
    expect((await withToken(kv, '/approvals/undo', { item: 'draft:faq' })).status).toBe(200);
    expect(stored(kv).approvals).toEqual({});
    expect(stored(kv).events.map((e: { type: string }) => e.type)).toEqual(['unapproved']);
    expect((await withToken(kv, '/approvals/undo', { item: 'draft:faq' })).status).toBe(404);
    expect((await withToken(kv, '/approvals/undo', { item: 'draft:nope' })).status).toBe(400);
  });

  it('posted needs an approval, takes YYYY-MM-DD or today, and rejects other dates', async () => {
    expect((await withToken(makeKv(), '/approvals/posted', { item: 'draft:faq' })).status).toBe(409);
    let kv = approved();
    const res = await withToken(kv, '/approvals/posted', { item: 'draft:faq', date: '2027-01-05' });
    expect(res.status).toBe(200);
    expect(stored(kv).approvals['draft:faq']).toEqual({ approver: DR, approvedAt: '2026-12-02T10:00:00.000Z', postedOn: '2027-01-05' });
    kv = approved();
    await withToken(kv, '/approvals/posted', { item: 'draft:faq' });
    expect(stored(kv).approvals['draft:faq'].postedOn).toBe(new Date().toISOString().slice(0, 10));
    for (const date of ['2027-02-30', '01/05/2027', '2027-1-5', '', 5]) {
      expect((await withToken(approved(), '/approvals/posted', { item: 'draft:faq', date })).status, String(date)).toBe(400);
    }
  });

  it('answered marks a known question with an optional note, and undo removes the mark', async () => {
    const kv = makeKv();
    expect((await withToken(kv, '/answered', { question: 'Q30', note: 'Answered by phone, 12/2' })).status).toBe(200);
    expect(stored(kv).answered.Q30).toMatchObject({ note: 'Answered by phone, 12/2' });
    expect((await withToken(kv, '/answered', { question: 'Q30', undo: true })).status).toBe(200);
    expect(stored(kv).answered).toEqual({});
    expect((await withToken(kv, '/answered', { question: 'Q30', undo: true })).status).toBe(404);
    for (const question of ['Q999', 'q30', 'Q30 ', '30', '', null]) {
      expect((await withToken(makeKv(), '/answered', { question })).status, String(question)).toBe(400);
    }
    expect((await withToken(makeKv(), '/answered', { question: 'Q30', note: 'x'.repeat(501) })).status).toBe(400);
  });

  it('keeps at most 500 events, dropping the oldest', async () => {
    const events = Array.from({ length: 500 }, (_, i) => ({ type: 'answered', key: 'Q1', at: `2026-01-01T00:00:00.${String(i).padStart(3, '0')}Z` }));
    const kv = makeKv({ [APPROVALS_KEY]: JSON.stringify({ approvals: {}, answered: {}, events }) });
    await withToken(kv, '/answered', { question: 'Q2' });
    expect(stored(kv).events).toHaveLength(500);
    expect(stored(kv).events.at(-1).key).toBe('Q2');
    expect(stored(kv).events[0].at).toBe(events[1].at);
  });
});

describe('the approvals value never shows up as a comment thread', () => {
  it('GET /comments and /comments/all refuse or skip it', async () => {
    const kv = makeKv({ [APPROVALS_KEY]: JSON.stringify({ approvals: {}, answered: {}, events: [] }) });
    expect((await call(kv, '/comments?concept=review&page=approvals', null, {}, 'GET')).status).toBe(400);
    expect((await call(kv, '/comments/all?concept=review', null, {}, 'GET')).status).toBe(400);
  });
});
