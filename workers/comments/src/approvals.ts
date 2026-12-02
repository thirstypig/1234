// Approvals (2026-12-02): Dr. Woo's "Approve for publishing" on the review copy's draft pages and guides, and the
// questions James marks answered from email or phone. One KV value (APPROVALS_KEY) holds everything; the item list,
// each item's questions and the approver list are bundled from the site's registry (src/content/review/
// registry.json) and approvers.json at deploy, through the same pure helpers the review copy uses.
//
//   GET  /approvals            public: every approval (with the item's title and link) and every answered mark
//   POST /approvals            {item, approver}: Origin must be the review copy; refused while questions are open
//   POST /approvals/undo       {item}: token only (RESOLVE_TOKEN); Origin ignored
//   POST /approvals/posted     {item, date?}: token only; date YYYY-MM-DD, today (UTC) if left out
//   POST /answered             {question, note?, undo?}: token only
import {
  ANSWERS_PAGE, MAX_EVENTS, MAX_NOTE, REGISTRY, approvableItem, approverAllowed, answeredIds, knownQuestion,
  parseApprovalsDoc, questionsLeft, type ApprovalEvent, type ApprovalsDoc,
} from './approval-deps';

export const APPROVALS_KEY = 'review:approvals';
// Far more than any real body ({"item":"guide:ortho-k-winter-break","approver":"Dr. Woo"} is 55 bytes).
export const MAX_BODY = 2_000;

type Kv = Pick<KVNamespace, 'get' | 'put'>;
type Json = (body: unknown, status: number) => Response;

async function readBody(request: Request): Promise<Record<string, unknown> | null> {
  try {
    const text = await request.text();
    if (text.length > MAX_BODY) return null;
    const body: unknown = JSON.parse(text);
    return body && typeof body === 'object' && !Array.isArray(body) ? (body as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

async function loadDoc(kv: Kv): Promise<ApprovalsDoc> {
  try {
    const raw = await kv.get(APPROVALS_KEY);
    return parseApprovalsDoc(raw ? JSON.parse(raw) : null);
  } catch {
    return parseApprovalsDoc(null);
  }
}

async function saveDoc(kv: Kv, doc: ApprovalsDoc, event: ApprovalEvent) {
  doc.events.push(event);
  if (doc.events.length > MAX_EVENTS) doc.events = doc.events.slice(-MAX_EVENTS);
  await kv.put(APPROVALS_KEY, JSON.stringify(doc));
}

async function answersThread(kv: Kv): Promise<{ text: string; createdAt: string }[]> {
  try {
    const raw = await kv.get(`C-site:${ANSWERS_PAGE}`);
    const v: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}

const str = (v: unknown) => (typeof v === 'string' ? v.trim() : undefined);
const YMD = /^\d{4}-\d{2}-\d{2}$/;
const validYmd = (s: string) => YMD.test(s) && new Date(`${s}T00:00:00Z`).toISOString().slice(0, 10) === s;

export async function getApprovals(kv: Kv, json: Json): Promise<Response> {
  const doc = await loadDoc(kv);
  const approvals = Object.fromEntries(Object.entries(doc.approvals).map(([k, a]) => {
    const item = REGISTRY.items.find((i) => i.key === k);
    return [k, { ...a, ...(item ? { title: item.title, href: item.href, kind: item.kind } : {}) }];
  }));
  return json({ approvals, answered: doc.answered, events: doc.events }, 200);
}

/** Dr. Woo's approval, from the review copy's button. The caller has already checked the Origin. */
export async function postApproval(request: Request, kv: Kv, json: Json): Promise<Response> {
  const body = await readBody(request);
  if (!body) return json({ error: 'body must be a JSON object' }, 400);
  const item = approvableItem(body.item);
  if (!item) return json({ error: 'unknown item' }, 400);
  if (!approverAllowed(body.approver)) return json({ error: 'approver not on the list' }, 403);
  const doc = await loadDoc(kv);
  const existing = doc.approvals[item.key];
  if (existing) return json({ item: item.key, ...existing, already: true }, 200);
  const left = questionsLeft(item, answeredIds(await answersThread(kv), doc.answered));
  if (left.length) return json({ error: `${left.length} question${left.length === 1 ? '' : 's'} still unanswered`, left }, 409);
  const approval = { approver: body.approver, approvedAt: new Date().toISOString() };
  doc.approvals[item.key] = approval;
  await saveDoc(kv, doc, { type: 'approved', key: item.key, at: approval.approvedAt, by: approval.approver });
  return json({ item: item.key, ...approval }, 201);
}

/** Token routes (the caller has already checked the token): undo, posted, answered. */
export async function postTokenRoute(path: string, request: Request, kv: Kv, json: Json): Promise<Response> {
  const body = await readBody(request);
  if (!body) return json({ error: 'body must be a JSON object' }, 400);
  const now = new Date().toISOString();

  if (path === '/answered') {
    const q = knownQuestion(body.question);
    if (!q) return json({ error: 'unknown question' }, 400);
    const doc = await loadDoc(kv);
    if (body.undo === true) {
      if (!doc.answered[q.id]) return json({ error: 'not marked answered' }, 404);
      delete doc.answered[q.id];
      await saveDoc(kv, doc, { type: 'unanswered', key: q.id, at: now });
      return json({ question: q.id, answered: false }, 200);
    }
    const note = str(body.note);
    if (note && note.length > MAX_NOTE) return json({ error: `note can be at most ${MAX_NOTE} characters` }, 400);
    doc.answered[q.id] = { at: now, ...(note ? { note } : {}) };
    await saveDoc(kv, doc, { type: 'answered', key: q.id, at: now, ...(note ? { note } : {}) });
    return json({ question: q.id, ...doc.answered[q.id] }, 200);
  }

  const item = approvableItem(body.item);
  if (!item) return json({ error: 'unknown item' }, 400);
  const doc = await loadDoc(kv);
  const existing = doc.approvals[item.key];

  if (path === '/approvals/undo') {
    if (!existing) return json({ error: 'not approved' }, 404);
    delete doc.approvals[item.key];
    await saveDoc(kv, doc, { type: 'unapproved', key: item.key, at: now });
    return json({ item: item.key, approved: false }, 200);
  }

  // /approvals/posted
  if (!existing) return json({ error: 'not approved yet' }, 409);
  const date = body.date === undefined ? now.slice(0, 10) : str(body.date);
  if (!date || !validYmd(date)) return json({ error: 'date must be YYYY-MM-DD' }, 400);
  existing.postedOn = date;
  await saveDoc(kv, doc, { type: 'posted', key: item.key, at: now, note: date });
  return json({ item: item.key, ...existing }, 200);
}
