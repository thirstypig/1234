import { handleBooking } from './booking';
import { getApprovals } from './approvals';

export interface Env {
  COMMENTS_KV: KVNamespace;
  ALLOWED_ORIGIN: string;
  // "true" turns booking requests on. Off while the site books by phone only (N-24).
  BOOKING_ENABLED?: string;
}

interface Comment {
  text: string;
  createdAt: string;
  xPercent?: number;
  yPercent?: number;
  // Set once the comment was addressed (before 2026-12-22). Kept in KV.
  resolvedAt?: string;
  resolvedNote?: string;
}

function json(body: unknown, status: number, headers: Record<string, string>) {
  return new Response(JSON.stringify(body), { status, headers: { ...headers, 'Content-Type': 'application/json' } });
}

// Comment keys are `<concept folder>:<page>`; concept folders start with A–E. Anything else
// (e.g. the booking and rate-limit keys, which share this KV namespace) is off-limits here.
const CONCEPT = /^[A-E][^:/]*$/;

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

    // Read-only since 2026-12-22: reviews moved to Nodding (nodding.pasadenaworks.com). Every write is refused,
    // whatever its Origin or token; /booking keeps its own answer (closed unless BOOKING_ENABLED).
    if (request.method === 'POST' && url.pathname !== '/booking') {
      return json({ error: 'This review service is read-only: reviews moved to Nodding.' }, 410, headers);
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

    // Approvals (2026-12-02 to 2026-12-22; ./approvals.ts): still readable.
    if (request.method === 'GET' && url.pathname === '/approvals') return getApprovals(env.COMMENTS_KV, (body, status) => json(body, status, headers));

    if (request.method === 'POST' && url.pathname === '/booking') {
      return handleBooking(request, env, headers);
    }

    return new Response('Not found', { status: 404, headers });
  },
};
