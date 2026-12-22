// Approvals (2026-12-02 to 2026-12-22): Dr. Woo's "Approve for publishing" on the review copy's draft pages and
// guides, and the questions James marked answered from email or phone. Read-only since reviews moved to Nodding.
// One KV value (APPROVALS_KEY) holds everything; item titles and links come from the site's registry
// (src/content/review/registry.json), bundled at deploy.
//
//   GET  /approvals            public: every approval (with the item's title and link) and every answered mark
import { REGISTRY, parseApprovalsDoc, type ApprovalsDoc } from './approval-deps';

export const APPROVALS_KEY = 'review:approvals';

type Kv = Pick<KVNamespace, 'get'>;
type Json = (body: unknown, status: number) => Response;

async function loadDoc(kv: Kv): Promise<ApprovalsDoc> {
  try {
    const raw = await kv.get(APPROVALS_KEY);
    return parseApprovalsDoc(raw ? JSON.parse(raw) : null);
  } catch {
    return parseApprovalsDoc(null);
  }
}

export async function getApprovals(kv: Kv, json: Json): Promise<Response> {
  const doc = await loadDoc(kv);
  const approvals = Object.fromEntries(Object.entries(doc.approvals).map(([k, a]) => {
    const item = REGISTRY.items.find((i) => i.key === k);
    return [k, { ...a, ...(item ? { title: item.title, href: item.href, kind: item.kind } : {}) }];
  }));
  return json({ approvals, answered: doc.answered, events: doc.events }, 200);
}
