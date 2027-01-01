// The review copy's connection to Nodding (nodding.pasadenaworks.com, 2026-12-21), which keeps the comments, Dr. Woo's
// answers and the approvals. BaseLayout loads its script on the review copy only; the script puts `window.nodding` on the
// page, and the questions page and the status banners use it through this file (Nodding draws its own Feedback and
// To do tabs). Reviewers sign in
// with their email. Nothing live may import this: scripts/draft-guard.mjs fails the production deploy on any
// mention of Nodding.
import { REGISTRY, dateLabel, type Registry } from './approvals';
import type { SentAnswers } from './answers';

export const NODDING_SCRIPT = 'https://nodding.pasadenaworks.com/v1/nodding.js';
export const NODDING_SITE = 'ortho-1234';

/** The version line in Nodding's panel. Raise the version when reviewers would notice a change. The build is the
 *  number of the last pull request merged, so it goes up with every change. The review copy is rebuilt on a timer, so
 *  counting builds would mean nothing. A commit made without a pull request shows its short code instead. */
export const SITE_VERSION = '1.0';
export function siteRelease(git: (args: string) => string): { release: string; updated: string } {
  const ask = (args: string) => { try { return git(args).trim(); } catch { return ''; } };
  const build = /^Merge pull request #(\d+)|\(#(\d+)\)$/.exec(ask('log -1 --format=%s'))?.slice(1).find(Boolean) ?? ask('rev-parse --short=7 HEAD');
  return { release: `Version ${SITE_VERSION}${build ? ` · Build ${build}` : ''}`, updated: ask('log -1 --format=%cI') };
}

type Author = { name: string | null; email: string | null };
export type NoddingEvent = { action?: string; created_at: string; author: Author };
export type NoddingQuestion = { slug: string; answers: { comment: string | null; created_at: string }[] };
export type NoddingItem = {
  title: string; page: string | null;
  status: { state: 'needs_review' | 'changes' | 'approved' | 'changed' | 'posted'; approval?: NoddingEvent; posted?: NoddingEvent };
  history: NoddingEvent[];
};
/** What Nodding puts on the page. A refused call rejects with an error carrying `status` (0 offline, 401 signed out). */
export type Nodding = {
  signedIn(): boolean;
  signIn(): void;
  questions(): Promise<NoddingQuestion[]>;
  answer(slug: string, text: string): Promise<{ created_at: string }>;
  items(): Promise<NoddingItem[]>;
  open(section?: 'feedback' | 'questions' | 'review'): void;
};

/** Calls `ready` once Nodding is on the page, however late, and `missing` if it isn't there after `wait` ms. */
export function whenNodding(ready: (n: Nodding) => void, missing: () => void, wait = 5000): void {
  const get = () => (window as { nodding?: Nodding }).nodding;
  const now = get();
  if (now) { ready(now); return; }
  const timer = setTimeout(missing, wait);
  document.addEventListener('nodding:ready', () => { clearTimeout(timer); ready(get()!); }, { once: true });
}

/** Calls back when the reviewer signs in or out, or saves something. The emailed sign-in link opens in another tab,
 *  so signing in is noticed when this tab is looked at again. */
export function onNoddingChange(n: Nodding, changed: () => void): void {
  let was = n.signedIn();
  const check = () => { const now = n.signedIn(); if (now !== was) { was = now; changed(); } };
  for (const e of ['focus', 'storage'] as const) window.addEventListener(e, check);
  for (const e of ['visibilitychange', 'nodding:signedout']) document.addEventListener(e, check);
  document.addEventListener('nodding:changed', changed);
}

export const errorStatus = (e: unknown): number => (typeof (e as { status?: unknown })?.status === 'number' ? (e as { status: number }).status : 0);

/** The newest answer per question, from any reviewer. Nodding's slug "q3" is the registry's "Q3". */
export function latestAnswers(questions: NoddingQuestion[]): SentAnswers {
  const out: SentAnswers = {};
  for (const q of questions) for (const a of q.answers) {
    const id = q.slug.toUpperCase();
    if (!out[id] || a.created_at > out[id].at) out[id] = { text: (a.comment ?? '').trim(), at: a.created_at };
  }
  return out;
}

/** The registry ids of the questions Nodding has released to this reviewer. One in a round that hasn't started isn't
 *  in Nodding's list, and an answer to it would be refused, so the review copy keeps it out of sight too. */
export const releasedIds = (questions: Pick<NoddingQuestion, 'slug'>[]): Set<string> => new Set(questions.map((q) => q.slug.toUpperCase()));

export type BannerWords = { state: 'needs-review' | 'approved' | 'posted'; title: string; detail: string };

/** The status banner's words. "Changes asked for" still needs review, so the page can be approved after it. */
export function bannerWords(item: Pick<NoddingItem, 'status' | 'history'>, timeZone?: string): BannerWords {
  const { state, approval, posted } = item.status;
  const who = (e: NoddingEvent) => `by ${e.author.name ?? e.author.email ?? 'a reviewer'}, ${dateLabel(e.created_at, timeZone)}`;
  if (state === 'approved') return { state, title: '✓ Approved — OK to post', detail: approval ? who(approval) : '' };
  if (state === 'posted') return { state, title: posted ? `✓ Posted (${dateLabel(posted.created_at, timeZone)})` : '✓ Posted', detail: approval ? `Approved ${who(approval)}` : '' };
  if (state === 'changes') {
    const asked = item.history.find((e) => e.action === 'changes');
    return { state: 'needs-review', title: 'Changes asked for', detail: asked ? who(asked) : '' };
  }
  return { state: 'needs-review', title: 'Not published — needs review', detail: '' };
}

/** Each draft page's and guide's banner words, by approval key ("draft:faq"). Nodding knows them by their English page. */
export function itemStates(items: NoddingItem[], r: Registry = REGISTRY): Record<string, BannerWords> {
  const keys = new Map(r.items.map((i) => [i.href, i.key]));
  const out: Record<string, BannerWords> = {};
  for (const i of items) {
    const key = i.page ? keys.get(i.page) : undefined;
    if (key) out[key] = bannerWords(i);
  }
  return out;
}
