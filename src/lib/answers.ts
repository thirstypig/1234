// Dr. Woo's answers on /en/questions/ (review copy only). Pure helpers; the page script is
// src/features/drafts/answers-client.ts, and Nodding keeps the answers (src/lib/nodding.ts). The old comments Worker
// (workers/comments/) still uses the thread names and parseAnswered: each answer was one comment, text
// "Q3 · <topic>\n<answer>".
export const ANSWERS_CONCEPT = 'C-site';
export const ANSWERS_PAGE = 'en/questions/answers';
export type WorkerComment = { text: string; createdAt: string };
/** The most recent answer sent for a question: its text and when it was sent (ISO). */
export type SentAnswer = { text: string; at: string };
export type SentAnswers = Record<string, SentAnswer>;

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

/** Per question, whichever sent record is newer: what Nodding listed, or what this page just sent. */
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

/* Multiple-choice answers (2026-12-08). A question can carry choice groups (`choices` in drafts/en.json); the
 * answer stays one text:
 *   "<ask> → <picked label>" per answered group, in group order, then the free-text note on the lines after.
 * splitAnswer reverses it; a line that isn't "<known ask> → <known label>" belongs to the note, so answers
 * typed before the choices existed come back whole in the text box. */
export const CHOICE_ARROW = ' → ';
export type ChoiceGroupLike = { ask: string; options: { label: string }[]; multi?: boolean };
export type ChoicePick = string | string[] | null | undefined;

/** One "<ask> → <label>" line per pick (a multi group gives one line per ticked label), then the note. */
export function composeAnswer(groups: ChoiceGroupLike[], picks: ChoicePick[], note: string): string {
  const lines = groups.flatMap((g, i) => {
    const p = picks[i];
    const labels = Array.isArray(p) ? p : p ? [p] : [];
    return labels.map((l) => `${g.ask}${CHOICE_ARROW}${l}`);
  });
  const n = note.trim();
  return [...lines, ...(n ? [n] : [])].join('\n');
}

/** Reverses composeAnswer: a multi group's pick is the list of its labels (in option order), any other group's a
 *  label or null. Lines that don't name a known ask and label (older typed answers) go back to the note. */
export function splitAnswer(groups: ChoiceGroupLike[], text: string): { picks: (string | string[] | null)[]; note: string } {
  const picks: (string | string[] | null)[] = groups.map((g) => (g.multi ? [] : null));
  const rest: string[] = [];
  for (const line of text.split('\n')) {
    const at = line.indexOf(CHOICE_ARROW);
    const gi = at < 0 ? -1 : groups.findIndex((g) => g.ask === line.slice(0, at));
    const label = at < 0 ? '' : line.slice(at + CHOICE_ARROW.length).trim();
    const known = gi >= 0 && groups[gi].options.some((o) => o.label === label);
    const cur = gi >= 0 ? picks[gi] : null;
    if (known && Array.isArray(cur) && !cur.includes(label)) cur.push(label);
    else if (known && cur === null) picks[gi] = label;
    else rest.push(line);
  }
  groups.forEach((g, i) => {
    const cur = picks[i];
    if (Array.isArray(cur)) cur.sort((a, b) => g.options.findIndex((o) => o.label === a) - g.options.findIndex((o) => o.label === b));
  });
  return { picks, note: rest.join('\n').trim() };
}

export function answeredCount(ids: string[], sent: SentAnswers): number {
  return ids.filter((id) => sent[id]).length;
}

/** "November 30, 2026", in the reader's own time zone unless one is given. */
export function answeredDate(iso: string, timeZone?: string): string {
  return new Date(iso).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone });
}
