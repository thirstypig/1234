// Lists the review copy's feedback comments and marks them addressed (workers/comments/).
//
//   node scripts/review-comments.mjs list            open comments: page, time, text
//   node scripts/review-comments.mjs list --all      every comment, addressed ones too
//   node scripts/review-comments.mjs resolve <page> <createdAt> [--note "What we changed"]
//   node scripts/review-comments.mjs reopen <page> <createdAt>
//
// Approvals (2026-12-02; Dr. Woo approves with the button on each draft page and guide, never this script):
//   node scripts/review-comments.mjs approvals                 every approval and every question marked answered
//   node scripts/review-comments.mjs answered Q30 [note…]      mark a question answered (an answer by email or phone)
//   node scripts/review-comments.mjs unanswered Q30            take that mark back
//   node scripts/review-comments.mjs unapprove <item>          undo an approval, e.g. draft:faq or guide:ortho-k-age
//   node scripts/review-comments.mjs posted <item> [YYYY-MM-DD] mark an approved page posted (today if no date)
//
// <page> and <createdAt> are copied from `list`. Addressing a comment hides it (and its pin) from the page and
// marks it "Addressed" with today's date in the feedback log (/_review/comments.html). Nothing is ever deleted.
// The token is the Worker's RESOLVE_TOKEN secret: from REVIEW_RESOLVE_TOKEN if set, otherwise from the file
// ~/.config/1234/resolve-token (outside the repo). Never commit it or print it.
import { fileURLToPath } from 'node:url';
import { readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

export const API = 'https://1234-review-comments.jimmyc316.workers.dev';
export const CONCEPT = 'C-site';

export const TOKEN_FILE = join(homedir(), '.config', '1234', 'resolve-token');

// The resolve token: the env var wins; otherwise the token file's contents, trimmed. undefined if neither has one.
export function resolveToken(env = process.env, readFile = (f) => readFileSync(f, 'utf8'), file = TOKEN_FILE) {
  const fromEnv = env.REVIEW_RESOLVE_TOKEN?.trim();
  if (fromEnv) return fromEnv;
  try {
    return readFile(file).trim() || undefined;
  } catch {
    return undefined;
  }
}

export function parseArgs(argv) {
  const [cmd, ...rest] = argv;
  const flags = {};
  const pos = [];
  for (let i = 0; i < rest.length; i++) {
    if (rest[i] === '--all') flags.all = true;
    else if (rest[i] === '--note') flags.note = rest[++i];
    else pos.push(rest[i]);
  }
  return { cmd, pos, flags };
}

export function formatList(comments, all = false) {
  return comments
    .filter((c) => c.page !== 'en/questions/answers' && (all || !c.resolvedAt))
    .map((c) => `${c.resolvedAt ? `[addressed ${c.resolvedAt.slice(0, 10)}] ` : ''}${c.page}  ${c.createdAt}\n    ${c.text.replace(/\n/g, '\n    ')}`)
    .join('\n');
}

/** The approvals listing, one line each. */
export function formatApprovals(data) {
  const lines = [];
  for (const [key, a] of Object.entries(data?.approvals ?? {})) {
    lines.push(`${key}  approved by ${a.approver} ${String(a.approvedAt).slice(0, 10)}${a.postedOn ? `, posted ${a.postedOn}` : ''}`);
  }
  for (const [q, m] of Object.entries(data?.answered ?? {})) lines.push(`${q}  marked answered ${String(m.at).slice(0, 10)}${m.note ? ` (${m.note})` : ''}`);
  return lines.join('\n');
}

/** The token route and body for answered / unanswered / unapprove / posted, or an error message. */
export function tokenRequest(cmd, pos, flags = {}) {
  const [target, ...rest] = pos;
  if (cmd === 'answered' || cmd === 'unanswered') {
    if (!/^Q\d+$/.test(target ?? '')) return { error: `usage: ${cmd} Q<number>${cmd === 'answered' ? ' [note]' : ''}` };
    const note = (flags.note ?? rest.join(' ')).trim();
    return { path: '/answered', body: { question: target, ...(cmd === 'unanswered' ? { undo: true } : note ? { note } : {}) } };
  }
  if (cmd === 'unapprove' || cmd === 'posted') {
    if (!/^(draft|guide):[a-z0-9-]+$/.test(target ?? '')) return { error: `usage: ${cmd} <draft:slug|guide:slug>${cmd === 'posted' ? ' [YYYY-MM-DD]' : ''}` };
    if (cmd === 'unapprove') return { path: '/approvals/undo', body: { item: target } };
    return { path: '/approvals/posted', body: { item: target, ...(rest[0] ? { date: rest[0] } : {}) } };
  }
  return null;
}

export async function main(argv, env = process.env, fetchImpl = fetch, log = console.log) {
  const { cmd, pos, flags } = parseArgs(argv);
  if (cmd === 'approvals') {
    const res = await fetchImpl(`${API}/approvals`);
    if (!res.ok) throw new Error(`Worker answered ${res.status}`);
    log(formatApprovals(await res.json()) || 'Nothing approved or marked answered yet.');
    return;
  }
  const tr = tokenRequest(cmd, pos, flags);
  if (tr?.error) throw new Error(tr.error);
  if (tr) {
    const token = resolveToken(env);
    if (!token) throw new Error(`No resolve token: set REVIEW_RESOLVE_TOKEN or put the Worker's RESOLVE_TOKEN secret in ${TOKEN_FILE}.`);
    const res = await fetchImpl(`${API}${tr.path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(tr.body),
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(`Worker answered ${res.status}: ${body.error ?? ''}`);
    log(cmd === 'answered' ? `${body.question} marked answered${body.note ? ` (${body.note})` : ''}`
      : cmd === 'unanswered' ? `${body.question} no longer marked answered`
      : cmd === 'unapprove' ? `${body.item}: approval undone`
      : `${body.item}: posted ${body.postedOn}`);
    return;
  }
  if (cmd === 'list') {
    const res = await fetchImpl(`${API}/comments/all?concept=${CONCEPT}`);
    if (!res.ok) throw new Error(`Worker answered ${res.status}`);
    const { comments } = await res.json();
    log(formatList(comments, flags.all) || 'No open comments.');
    return;
  }
  if (cmd === 'resolve' || cmd === 'reopen') {
    const [page, createdAt] = pos;
    if (!page || !createdAt) throw new Error(`usage: ${cmd} <page> <createdAt>${cmd === 'resolve' ? ' [--note "…"]' : ''}`);
    const token = resolveToken(env);
    if (!token) throw new Error(`No resolve token: set REVIEW_RESOLVE_TOKEN or put the Worker's RESOLVE_TOKEN secret in ${TOKEN_FILE}.`);
    const res = await fetchImpl(`${API}/comments/resolve`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ concept: CONCEPT, page, createdAt, ...(flags.note ? { note: flags.note } : {}), ...(cmd === 'reopen' ? { reopen: true } : {}) }),
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(`Worker answered ${res.status}: ${body.error ?? ''}`);
    log(cmd === 'resolve' ? `Addressed ${body.resolvedAt}: ${body.text}` : `Reopened: ${body.text}`);
    return;
  }
  throw new Error('usage: list [--all] | resolve <page> <createdAt> [--note "…"] | reopen <page> <createdAt> | approvals | answered Q<n> [note] | unanswered Q<n> | unapprove <item> | posted <item> [YYYY-MM-DD]');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2)).catch((e) => { console.error(e.message); process.exit(1); });
}
