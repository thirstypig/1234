// Dr. Woo's answers on /en/questions/ (review copy only). Each sent answer is one comment in the
// comments Worker's thread C-site:en/questions/answers, text "Q3 · <topic>\n<answer>" (first line
// ends " (updated)" when an edited answer is re-sent). Pure helpers; the page script is
// src/features/drafts/answers-client.ts.
export const ANSWERS_CONCEPT = 'C-site';
export const ANSWERS_PAGE = 'en/questions/answers';
// This browser's record of answers it sent (the answer form writes it; the Review tab's count reads it).
export const ANSWERS_SENT_KEY = '1234-review-answers-sent';

/** The Worker URL that lists the answers thread. */
export function answersUrl(api: string): string {
  return `${api}/comments?concept=${encodeURIComponent(ANSWERS_CONCEPT)}&page=${encodeURIComponent(ANSWERS_PAGE)}`;
}

export type WorkerComment = { text: string; createdAt: string };
/** The most recent answer sent for a question: its text and when it was sent (ISO). */
export type SentAnswer = { text: string; at: string };
export type SentAnswers = Record<string, SentAnswer>;

export function answerComment(id: string, topic: string, answer: string, updated: boolean): string {
  return `${id} · ${topic}${updated ? ' (updated)' : ''}\n${answer.trim()}`;
}

const ANSWER = /^(Q\d+) · [^\n]*\n([\s\S]*)$/;

/** The latest answer per question from the Worker's comments; other comments are ignored. */
export function parseAnswered(comments: WorkerComment[]): SentAnswers {
  const out: SentAnswers = {};
  for (const c of comments) {
    const m = typeof c?.text === 'string' ? ANSWER.exec(c.text) : null;
    if (!m || typeof c.createdAt !== 'string') continue;
    const prev = out[m[1]];
    if (!prev || c.createdAt > prev.at) out[m[1]] = { text: m[2].trim(), at: c.createdAt };
  }
  return out;
}

/** Per question, whichever sent record is newer: the Worker's, or this browser's own. */
export function mergeSent(a: SentAnswers, b: SentAnswers): SentAnswers {
  const out: SentAnswers = { ...a };
  for (const [id, s] of Object.entries(b)) if (!out[id] || s.at > out[id].at) out[id] = s;
  return out;
}

/** Questions (in `ids` order) whose draft is non-empty and differs from what was last sent. */
export function changedAnswers(ids: string[], drafts: Record<string, string>, sent: SentAnswers): string[] {
  return ids.filter((id) => {
    const d = (drafts[id] ?? '').trim();
    return d !== '' && d !== (sent[id]?.text ?? '').trim();
  });
}

export function answeredCount(ids: string[], sent: SentAnswers): number {
  return ids.filter((id) => sent[id]).length;
}

/** "November 30, 2026", in the reader's own time zone unless one is given. */
export function answeredDate(iso: string, timeZone?: string): string {
  return new Date(iso).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone });
}
