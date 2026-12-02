import { handleBooking } from './booking';
import { getApprovals, postApproval, postTokenRoute } from './approvals';
import { ANSWERS_PAGE, maxTextFor, pageAllowed, pinProblem } from './rules';

export interface Env {
  COMMENTS_KV: KVNamespace;
  ALLOWED_ORIGIN: string;
  // "true" turns booking requests on. Off while the site books by phone only (N-24).
  BOOKING_ENABLED?: string;
  // Secret (wrangler secret put RESOLVE_TOKEN): lets us, not reviewers, mark a comment addressed.
  // Unset means POST /comments/resolve always answers 401.
  RESOLVE_TOKEN?: string;
}

interface Comment {
  text: string;
  createdAt: string;
  xPercent?: number;
  yPercent?: number;
  // Set once the comment has been addressed (POST /comments/resolve). Never removed; the comment stays in KV.
  resolvedAt?: string;
  resolvedNote?: string;
}

// The questions page's answers thread (ANSWERS_PAGE) holds Dr. Woo's answers, not feedback: never marked addressed.
const MAX_NOTE = 500;

function json(body: unknown, status: number, headers: Record<string, string>) {
  return new Response(JSON.stringify(body), { status, headers: { ...headers, 'Content-Type': 'application/json' } });
}

// Constant-time comparison, so the token can't be guessed a character at a time from response timings.
export function tokenMatches(given: string | null, expected: string | undefined): boolean {
  if (!given || !expected) return false;
  const a = new TextEncoder().encode(given);
  const b = new TextEncoder().encode(expected);
  let diff = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++) diff |= (a[i] ?? 0) ^ (b[i] ?? 0);
  return diff === 0;
}

// Comment keys are `<concept folder>:<page>`; concept folders start with A–E. Anything else
// (e.g. the booking and rate-limit keys, which share this KV namespace) is off-limits here.
const CONCEPT = /^[A-E][^:/]*$/;

// The body as a JSON object, or null for bad JSON or anything that isn't an object (so callers answer 400, not 500).
async function readJsonObject(request: Request): Promise<Record<string, unknown> | null> {
  try {
    const body: unknown = await request.json();
    return body && typeof body === 'object' && !Array.isArray(body) ? (body as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

const str = (v: unknown) => (typeof v === 'string' ? v.trim() : undefined);

function corsHeaders(origin: string) {
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  };
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const headers = corsHeaders(env.ALLOWED_ORIGIN);

    if (request.method === 'OPTIONS') {
      return new Response(null, { headers });
    }

    const url = new URL(request.url);

    // Reviewer writes come only from the review copy's pages. CORS alone stops browsers on other sites, not curl or
    // scripts, so the Origin header is checked here too. Reads stay public; /comments/resolve uses its token instead,
    // and /booking (off unless BOOKING_ENABLED; no live page posts to it since 2026-12-02) is unchanged.
    if (request.method === 'POST' && url.pathname === '/comments') {
      if (request.headers.get('Origin') !== env.ALLOWED_ORIGIN) return json({ error: 'origin not allowed' }, 403, headers);
      const body = await readJsonObject(request);
      if (!body) return json({ error: 'body must be a JSON object' }, 400, headers);
      const concept = str(body.concept);
      const page = str(body.page);
      const text = str(body.text);

      if (!concept || !page || !text || !CONCEPT.test(concept)) {
        return json({ error: 'concept, page, and text are required' }, 400, headers);
      }
      if (!pageAllowed(concept, page)) return json({ error: 'unknown page' }, 400, headers);
      const max = maxTextFor(concept, page);
      if (text.length > max) {
        return json({ error: `Comments can be at most ${max.toLocaleString('en-US')} characters; this one has ${text.length.toLocaleString('en-US')}. Please shorten it or split it into two comments.` }, 400, headers);
      }
      const pin = pinProblem(body.xPercent, body.yPercent);
      if (pin) return json({ error: pin }, 400, headers);

      const key = `${concept}:${page}`;
      const existingRaw = await env.COMMENTS_KV.get(key);
      const existing: Comment[] = existingRaw ? JSON.parse(existingRaw) : [];
      const comment: Comment = { text, createdAt: new Date().toISOString() };
      if (typeof body.xPercent === 'number' && typeof body.yPercent === 'number') {
        comment.xPercent = body.xPercent;
        comment.yPercent = body.yPercent;
      }
      existing.push(comment);
      await env.COMMENTS_KV.put(key, JSON.stringify(existing));

      return json(comment, 201, headers);
    }

    if (request.method === 'GET' && url.pathname === '/comments') {
      const concept = url.searchParams.get('concept');
      const page = url.searchParams.get('page');
      if (!concept || !page || !CONCEPT.test(concept)) {
        return new Response(JSON.stringify({ error: 'concept and page query params are required' }), {
          status: 400,
          headers: { ...headers, 'Content-Type': 'application/json' },
        });
      }
      const key = `${concept}:${page}`;
      const raw = await env.COMMENTS_KV.get(key);
      const comments: Comment[] = raw ? JSON.parse(raw) : [];
      comments.sort((a, b) => b.createdAt.localeCompare(a.createdAt));

      return new Response(JSON.stringify({ comments }), {
        status: 200,
        headers: { ...headers, 'Content-Type': 'application/json' },
      });
    }

    // Every comment in one concept, across all its pages, newest first, each with its page:
    // the review copy's comments log (public/_review/comments.html). Read-only, like GET /comments.
    if (request.method === 'GET' && url.pathname === '/comments/all') {
      const concept = url.searchParams.get('concept');
      if (!concept || !CONCEPT.test(concept)) return json({ error: 'concept query param is required' }, 400, headers);
      const all: (Comment & { page: string })[] = [];
      let cursor: string | undefined;
      do {
        const listed = await env.COMMENTS_KV.list({ prefix: `${concept}:`, cursor });
        for (const { name } of listed.keys) {
          const raw = await env.COMMENTS_KV.get(name);
          const page = name.slice(concept.length + 1);
          for (const c of raw ? (JSON.parse(raw) as Comment[]) : []) all.push({ ...c, page });
        }
        cursor = listed.list_complete ? undefined : listed.cursor;
      } while (cursor);
      all.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      return json({ comments: all }, 200, headers);
    }

    // Marks one comment addressed (or open again, with reopen: true). Ours only: needs the RESOLVE_TOKEN secret
    // as a Bearer token (scripts/review-comments.mjs). The comment is found by its page and createdAt and kept.
    if (request.method === 'POST' && url.pathname === '/comments/resolve') {
      const auth = request.headers.get('Authorization');
      if (!tokenMatches(auth?.startsWith('Bearer ') ? auth.slice(7) : null, env.RESOLVE_TOKEN)) {
        return json({ error: 'unauthorized' }, 401, headers);
      }
      const body = await readJsonObject(request);
      if (!body) return json({ error: 'body must be a JSON object' }, 400, headers);
      const concept = str(body.concept);
      const page = str(body.page);
      const createdAt = str(body.createdAt);
      if (!concept || !page || !createdAt || !CONCEPT.test(concept)) {
        return json({ error: 'concept, page, and createdAt are required' }, 400, headers);
      }
      if (page === ANSWERS_PAGE) return json({ error: 'the answers thread is not feedback' }, 400, headers);
      const key = `${concept}:${page}`;
      const raw = await env.COMMENTS_KV.get(key);
      const comments: Comment[] = raw ? JSON.parse(raw) : [];
      const matches = comments.filter((c) => c.createdAt === createdAt);
      if (matches.length !== 1) return json({ error: matches.length ? 'more than one comment has that time' : 'comment not found' }, 404, headers);
      const target = matches[0];
      if (body.reopen) {
        delete target.resolvedAt;
        delete target.resolvedNote;
      } else {
        target.resolvedAt = new Date().toISOString();
        const note = str(body.note)?.slice(0, MAX_NOTE);
        if (note) target.resolvedNote = note;
        else delete target.resolvedNote;
      }
      await env.COMMENTS_KV.put(key, JSON.stringify(comments));
      return json(target, 200, headers);
    }

    // Approvals (2026-12-02; ./approvals.ts). Reads are public like comments; Dr. Woo's approval needs the review
    // copy's Origin; undo, posted and answered marks are ours only (the same token as /comments/resolve).
    const reply = (body: unknown, status: number) => json(body, status, headers);
    if (request.method === 'GET' && url.pathname === '/approvals') return getApprovals(env.COMMENTS_KV, reply);
    if (request.method === 'POST' && url.pathname === '/approvals') {
      if (request.headers.get('Origin') !== env.ALLOWED_ORIGIN) return reply({ error: 'origin not allowed' }, 403);
      return postApproval(request, env.COMMENTS_KV, reply);
    }
    if (request.method === 'POST' && (url.pathname === '/approvals/undo' || url.pathname === '/approvals/posted' || url.pathname === '/answered')) {
      const auth = request.headers.get('Authorization');
      if (!tokenMatches(auth?.startsWith('Bearer ') ? auth.slice(7) : null, env.RESOLVE_TOKEN)) return reply({ error: 'unauthorized' }, 401);
      return postTokenRoute(url.pathname, request, env.COMMENTS_KV, reply);
    }

    if (request.method === 'POST' && url.pathname === '/booking') {
      return handleBooking(request, env, headers);
    }

    return new Response('Not found', { status: 404, headers });
  },
};
