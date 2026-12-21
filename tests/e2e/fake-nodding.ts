// A stand-in for Nodding (nodding.pasadenaworks.com) in the review copy's browser tests: the real script never loads
// and nothing real is read or written. Set its state before opening a page; it is read on every call.
import type { Page } from '@playwright/test';

type Item = { state: 'needs_review' | 'changes' | 'approved' | 'posted'; by?: string; at?: string; postedAt?: string };
export type FakeNodding = {
  signedIn: boolean;
  /** The script itself can't be loaded. */
  missing: boolean;
  /** Its calls fail: status 0 is offline, 401 an expired sign-in, 400 a refused answer. */
  fail: null | { status: number; message: string };
  /** Answers already sent, by registry id. */
  answers: Record<string, { text: string; at: string }[]>;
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
  const s: FakeNodding = { signedIn: true, missing: false, fail: null, answers: {}, items: {}, saved: [], opened: [], signIns: 0, sites: [], old: [] };
  const event = (at: string, by: string, action?: string) => ({ action, created_at: at, author: { name: by, email: null } });
  await page.exposeFunction('__nodding', (op: string, a?: string, b?: string) => {
    if (op === 'loaded') return void s.sites.push(a ?? null);
    if (op === 'signIn') return void s.signIns++;
    if (op === 'open') return void s.opened.push(a ?? '');
    if (s.fail) return { fail: s.fail };
    if (op === 'questions') return { ok: Object.entries(s.answers).map(([id, list]) => ({ slug: id.toLowerCase(), answers: list.map((x) => ({ comment: x.text, created_at: x.at })) })) };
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
      const host = document.createElement('div');
      host.setAttribute('data-nodding', '');
      host.attachShadow({ mode: 'open' }).innerHTML = '<style>:host{all:initial}button{position:fixed;right:0;top:40%;width:37px;height:112px;padding:0;border:0;font-size:12px;background:#ffd60a;color:#000;z-index:2147483646}</style><button>Feedback</button>';
      document.body.append(host);
      window.nodding = {
        signedIn, signIn: () => { window.__nodding('signIn'); }, open: (x) => { window.__nodding('open', x); },
        questions: () => call('questions'), items: () => call('items'),
        answer: async (slug, text) => { const r = await call('answer', slug, text); tell('changed'); return r; },
      };
      tell('ready');
    })();`,
  }));
  page.on('request', (r) => { if (r.url().includes('1234-review-comments')) s.old.push(r.url()); });
  await page.route('https://1234-review-comments.jimmyc316.workers.dev/**', (route) => route.abort());
  return s;
}

/** The reviewer finished signing in from the emailed link, in another tab, and came back to this one. */
export async function signInElsewhere(page: Page, s: FakeNodding) {
  s.signedIn = true;
  await page.evaluate((k) => { localStorage.setItem(k, 'x'); window.dispatchEvent(new Event('focus')); }, SESSION);
}
