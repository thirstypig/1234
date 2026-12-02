// Lists the review copy's feedback comments and marks them addressed (workers/comments/).
//
//   node scripts/review-comments.mjs list            open comments: page, time, text
//   node scripts/review-comments.mjs list --all      every comment, addressed ones too
//   node scripts/review-comments.mjs resolve <page> <createdAt> [--note "What we changed"]
//   node scripts/review-comments.mjs reopen <page> <createdAt>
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

async function main(argv, env = process.env, fetchImpl = fetch) {
  const { cmd, pos, flags } = parseArgs(argv);
  if (cmd === 'list') {
    const res = await fetchImpl(`${API}/comments/all?concept=${CONCEPT}`);
    if (!res.ok) throw new Error(`Worker answered ${res.status}`);
    const { comments } = await res.json();
    console.log(formatList(comments, flags.all) || 'No open comments.');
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
    console.log(cmd === 'resolve' ? `Addressed ${body.resolvedAt}: ${body.text}` : `Reopened: ${body.text}`);
    return;
  }
  throw new Error('usage: list [--all] | resolve <page> <createdAt> [--note "…"] | reopen <page> <createdAt>');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2)).catch((e) => { console.error(e.message); process.exit(1); });
}
