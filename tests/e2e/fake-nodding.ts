// A stand-in for Nodding (nodding.pasadenaworks.com) in the review copy's browser tests: the real script never loads
// and nothing real is read or written. Set its state before opening a page; it is read on every call.
import type { Page } from '@playwright/test';
import DRAFTS from '../../src/content/drafts/en.json' with { type: 'json' };

type Item = { state: 'needs_review' | 'changes' | 'approved' | 'posted'; by?: string; at?: string; postedAt?: string };
export type FakeNodding = {
  signedIn: boolean;
  /** Like the real Nodding with the sign-in gate on (2026-12-23): the page stays hidden under a "Sign in" cover until
      the reviewer is signed in, and under "Couldn't reach Nodding" when its calls fail. Off only for tests of the
      page's own signed-out and offline messages, which the cover normally hides. */
  gated: boolean;
  /** The script itself can't be loaded. */
  missing: boolean;
  /** Its calls fail: status 0 is offline, 401 an expired sign-in, 400 a refused answer. */
  fail: null | { status: number; message: string };
  /** Answers already sent, by registry id. */
  answers: Record<string, { text: string; at: string }[]>;
  /** Registry ids in a round that hasn't started: like the real Nodding, it doesn't mention them at all. */
  later: string[];
  /** How long its list of questions takes, in ms. */
  slow: number;
  /** Items by their English page; every other page asked for "needs review". */
  items: Record<string, Item>;
  saved: { slug: string; text: string }[];
  opened: string[];
  signIns: number;
  /** data-site on each script tag that loaded. */
  sites: (string | null)[];
  /** Requests to the old comments Worker: there must never be any. */
  old: string[];
};
export const SAVED_AT = '2026-11-30T18:00:00.000Z';
const SESSION = 'nodding:session:ortho-1234';

export async function fakeNodding(page: Page): Promise<FakeNodding> {
  const s: FakeNodding = { signedIn: true, gated: true, missing: false, fail: null, answers: {}, later: [], slow: 0, items: {}, saved: [], opened: [], signIns: 0, sites: [], old: [] };
  const event = (at: string, by: string, action?: string) => ({ action, created_at: at, author: { name: by, email: null } });
  await page.exposeFunction('__nodding', async (op: string, a?: string, b?: string) => {
    if (op === 'loaded') return void s.sites.push(a ?? null);
    if (op === 'gate') return { gated: s.gated, down: !!s.fail && s.fail.status === 0 };
    if (op === 'signIn') return void s.signIns++;
    if (op === 'open') return void s.opened.push(a ?? '');
    if (s.fail) return { fail: s.fail };
    if (op === 'questions' && s.slow) await new Promise((r) => setTimeout(r, s.slow));
    if (op === 'questions') return { ok: DRAFTS.questions.map((q) => q.id).filter((id) => !s.later.includes(id)).map((id) => ({ slug: id.toLowerCase(), answers: (s.answers[id] ?? []).map((x) => ({ comment: x.text, created_at: x.at })) })) };
    if (op === 'items') return { ok: Object.entries(s.items).map(([p, i]) => {
      const e = event(i.at ?? SAVED_AT, i.by ?? 'Dr. Woo', i.state);
      return { title: p, page: p, status: { state: i.state, flags: [], ...(['approved', 'posted'].includes(i.state) ? { approval: e } : {}), ...(i.postedAt ? { posted: event(i.postedAt, 'James') } : {}) }, history: [e] };
    }) };
    if (op === 'answer') {
      s.saved.push({ slug: a!, text: b! });
      (s.answers[a!.toUpperCase()] ??= []).push({ text: b!, at: SAVED_AT });
      return { ok: { created_at: SAVED_AT } };
    }
  });
  await page.route('https://nodding.pasadenaworks.com/**', (route) => s.missing ? route.abort('failed') : route.fulfill({
    contentType: 'text/javascript',
    body: `(() => {
      const KEY = ${JSON.stringify(SESSION)};
      ${s.signedIn ? `localStorage.setItem(KEY, 'x')` : 'localStorage.removeItem(KEY)'};
      const signedIn = () => localStorage.getItem(KEY) !== null;
      const tell = (what) => document.dispatchEvent(new CustomEvent('nodding:' + what));
      const call = async (...args) => {
        const r = signedIn() ? await window.__nodding(...args) : { fail: { status: 401, message: 'sign in required' } };
        if (!r.fail) return r.ok;
        if (r.fail.status === 401 && signedIn()) { localStorage.removeItem(KEY); tell('signedout'); }
        throw Object.assign(new Error(r.fail.message), { status: r.fail.status });
      };
      window.__nodding('loaded', document.currentScript.getAttribute('data-site'));
      const html = document.documentElement;
      let cover = null;
      const mountTab = () => {
        if (document.querySelector('[data-nodding]')) return;
        const host = document.createElement('div');
        host.setAttribute('data-nodding', '');
        host.attachShadow({ mode: 'open' }).innerHTML = '<style>:host{all:initial}button{position:fixed;right:0;top:40%;width:37px;height:112px;padding:0;border:0;font-size:12px;background:#ffd60a;color:#000;z-index:2147483646}</style><button>Feedback</button>';
        document.body.append(host);
      };
      const unlock = () => { cover?.remove(); cover = null; html.setAttribute('data-nodding-unlocked', ''); mountTab(); };
      const showCover = (down) => {
        html.removeAttribute('data-nodding-unlocked');
        cover?.remove();
        cover = document.createElement('div');
        cover.setAttribute('data-nodding-gate', '');
        cover.style.cssText = 'position:fixed;inset:0;visibility:visible;z-index:2147483647';
        cover.attachShadow({ mode: 'open' }).innerHTML = '<style>:host{all:initial}div{visibility:visible;position:fixed;inset:0;background:#fff;z-index:2147483647}</style><div>' +
          (down ? '<h1>Couldn’t reach Nodding</h1>' : '<h1>Sign in to view this review copy</h1><button>Sign in</button>') + '</div>';
        cover.shadowRoot.querySelector('button')?.addEventListener('click', () => window.__nodding('signIn'));
        html.append(cover);
      };
      const check = async () => {
        const g = await window.__nodding('gate');
        if (!g.gated) return unlock();
        if (!signedIn()) return showCover(false);
        if (g.down) return showCover(true);
        unlock();
      };
      window.addEventListener('focus', () => { void check(); });
      document.addEventListener('nodding:signedout', () => { void check(); });
      window.nodding = {
        signedIn, signIn: () => { window.__nodding('signIn'); }, open: (x) => { window.__nodding('open', x); },
        questions: () => call('questions'), items: () => call('items'),
        answer: async (slug, text) => { const r = await call('answer', slug, text); tell('changed'); return r; },
      };
      void check().then(() => tell('ready'));
    })();`,
  }));
  // If the script never loads, nothing unhides a gated page (as in the real review copy).
  await page.addInitScript(() => { void (window as any).__nodding('gate').then((g: { gated: boolean }) => {
    if (!g.gated) document.documentElement.setAttribute('data-nodding-unlocked', '');
  }); });
  page.on('request', (r) => { if (r.url().includes('1234-review-comments')) s.old.push(r.url()); });
  await page.route('https://1234-review-comments.jimmyc316.workers.dev/**', (route) => route.abort());
  return s;
}

/** Whether the page is showing: the hiding rule lifted and no cover over it. */
export async function pageShown(page: Page) {
  return page.evaluate(() => getComputedStyle(document.body).visibility === 'visible' && !document.querySelector('[data-nodding-gate]'));
}

/** The reviewer finished signing in from the emailed link, in another tab, and came back to this one. */
export async function signInElsewhere(page: Page, s: FakeNodding) {
  s.signedIn = true;
  await page.evaluate((k) => { localStorage.setItem(k, 'x'); window.dispatchEvent(new Event('focus')); }, SESSION);
}
