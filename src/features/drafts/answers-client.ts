// Answer boxes on /en/questions/ (review copy only; bundled into that page by QuestionsPage.astro).
// Drafts live in this browser's localStorage; "Send answers" posts each new or edited answer to the
// comments Worker as its own comment, and the Worker's thread says which questions are answered.
import { COMMENTS_API } from '../../lib/review-api';
import {
  ANSWERS_CONCEPT, ANSWERS_PAGE, ANSWERS_SENT_KEY, answerComment, composeAnswer, splitAnswer, answersUrl, answeredCount, answeredDate, changedAnswers, mergeSent, parseAnswered,
  type ChoiceGroupLike, type SentAnswers, type WorkerComment,
} from '../../lib/answers';

const DRAFTS_KEY = '1234-review-answer-drafts';
const SENT_KEY = ANSWERS_SENT_KEY;

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    const v = raw ? JSON.parse(raw) : null;
    return v && typeof v === 'object' ? v : fallback;
  } catch {
    return fallback;
  }
}
function writeJson(key: string, value: unknown): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

const boxes = [...document.querySelectorAll<HTMLTextAreaElement>('textarea[data-answer]')];
if (boxes.length) init();

function init() {
  const ids = boxes.map((b) => b.dataset.answer!);
  const byId = new Map(boxes.map((b) => [b.dataset.answer!, b]));
  const drafts: Record<string, string> = readJson(DRAFTS_KEY, {});
  let localSent: SentAnswers = readJson(SENT_KEY, {});
  let sent: SentAnswers = localSent;
  let sending = false;
  const count = document.querySelector<HTMLElement>('[data-answer-count]');
  const buttons = [...document.querySelectorAll<HTMLButtonElement>('[data-answer-send]')];
  const panels = [...document.querySelectorAll<HTMLElement>('[data-answer-panel]')];
  const panelOf = (el: Element) => el.closest<HTMLElement>('[data-answer-panel]') ?? panels[0];

  // Multiple-choice groups (2026-12-08): an answer is still one text, composeAnswer(picks, note), so drafts,
  // the Worker thread and the counts are unchanged. Questions without choices use the box alone.
  const sets = new Map<string, HTMLFieldSetElement[]>();
  for (const id of ids) {
    const fs = [...document.querySelectorAll<HTMLFieldSetElement>(`fieldset[data-choice-group^="${id}:"]`)];
    if (fs.length) sets.set(id, fs);
  }
  // Radios, or checkboxes in a pick-all-that-apply group (data-multi).
  const radiosOf = (f: HTMLFieldSetElement) => [...f.querySelectorAll<HTMLInputElement>('input[type="radio"], input[type="checkbox"]')];
  const isMulti = (f: HTMLFieldSetElement) => f.dataset.multi !== undefined;
  const groupsOf = (id: string): ChoiceGroupLike[] =>
    (sets.get(id) ?? []).map((f) => ({ ask: f.querySelector('legend')!.textContent!.trim(), options: radiosOf(f).map((r) => ({ label: r.value })), multi: isMulti(f) }));
  const valueOf = (id: string): string => {
    const box = byId.get(id)!;
    const fs = sets.get(id);
    if (!fs) return box.value;
    return composeAnswer(groupsOf(id), fs.map((f) => {
      const on = radiosOf(f).filter((r) => r.checked).map((r) => r.value);
      return isMulti(f) ? on : on[0] ?? null;
    }), box.value);
  };
  const setValue = (id: string, text: string) => {
    const box = byId.get(id)!;
    const fs = sets.get(id);
    if (!fs) { box.value = text; return; }
    const { picks, note } = splitAnswer(groupsOf(id), text);
    fs.forEach((f, i) => {
      const p = picks[i];
      for (const r of radiosOf(f)) r.checked = Array.isArray(p) ? p.includes(r.value) : r.value === p;
    });
    box.value = note;
  };
  const syncClear = () => {
    for (const fs of sets.values()) for (const f of fs) {
      const clear = f.querySelector<HTMLButtonElement>('[data-choice-clear]');
      if (clear) clear.hidden = !radiosOf(f).some((r) => r.checked);
    }
  };

  for (const id of ids) if (typeof drafts[id] === 'string') setValue(id, drafts[id]);
  syncClear();

  const bar = document.querySelector<HTMLElement>('[data-answer-bar]');
  const barCount = document.querySelector<HTMLElement>('[data-answer-bar-count]');
  const barUnsent = document.querySelector<HTMLElement>('[data-answer-bar-unsent]');
  const startIds = (bar?.dataset.start ?? '').split(',').filter((id) => byId.has(id));

  function render() {
    if (count) count.textContent = `${answeredCount(ids, sent)} of ${ids.length} answered`;
    // The send bar counts the "Start here" questions until they are all answered, then every question.
    if (barCount) {
      const startDone = answeredCount(startIds, sent);
      barCount.textContent = startIds.length && startDone < startIds.length
        ? `${startDone} of ${startIds.length} “Start here” answered`
        : `${answeredCount(ids, sent)} of ${ids.length} answered`;
    }
    // Drafts stay in this browser until sent, so the bar says how many are waiting.
    if (barUnsent) {
      const waiting = changedAnswers(ids, Object.fromEntries(ids.map((id) => [id, valueOf(id)])), sent).length;
      barUnsent.hidden = !waiting;
      barUnsent.textContent = waiting ? `${waiting} saved on this device, not sent yet` : '';
    }
    for (const id of ids) {
      const chip = document.querySelector<HTMLElement>(`[data-answer-chip="${id}"]`);
      if (chip) chip.hidden = !sent[id];
    }
    for (const id of ids) {
      const status = document.querySelector<HTMLElement>(`[data-answer-status="${id}"]`);
      if (!status) continue;
      const s = sent[id];
      const v = valueOf(id).trim();
      const edited = s && v !== '' && v !== s.text.trim();
      status.classList.toggle('is-answered', Boolean(s));
      status.textContent = s
        ? `Answered ${answeredDate(s.at)}.${edited ? ' You’ve changed it since; press “Send answers” to send the new version.' : ''}`
        : v ? 'Saved on this device. Not sent yet.' : 'Not answered yet.';
    }
  }

  // Messages show next to the button that was pressed (or the top one); the other panel is cleared.
  function say(panel: HTMLElement, msg: string, error = '') {
    for (const p of panels) {
      const m = p.querySelector<HTMLElement>('[data-answer-msg]');
      const e = p.querySelector<HTMLElement>('[data-answer-error]');
      if (m) m.textContent = p === panel ? msg : '';
      if (e) {
        e.hidden = !(p === panel && error);
        e.querySelector('span')!.textContent = p === panel ? error : '';
      }
    }
  }

  let storageWarned = false;
  function saveDraft(id: string) {
    drafts[id] = valueOf(id);
    if (!writeJson(DRAFTS_KEY, drafts) && !storageWarned) {
      storageWarned = true;
      say(panels[0], '', 'This browser isn’t letting the page save drafts, so please send your answers before closing it.');
    }
    syncClear();
    render();
  }
  for (const b of boxes) b.addEventListener('input', () => saveDraft(b.dataset.answer!));
  for (const [id, fs] of sets) for (const f of fs) {
    for (const r of radiosOf(f)) r.addEventListener('change', () => saveDraft(id));
    f.querySelector<HTMLButtonElement>('[data-choice-clear]')?.addEventListener('click', () => {
      for (const r of radiosOf(f)) r.checked = false;
      saveDraft(id);
      radiosOf(f)[0]?.focus();
    });
  }

  async function load() {
    const url = answersUrl(COMMENTS_API);
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(String(res.status));
      const body = await res.json();
      const server = parseAnswered(Array.isArray(body?.comments) ? (body.comments as WorkerComment[]) : []);
      sent = mergeSent(server, localSent);
      // On a new device, show what was already sent; never overwrite a draft typed here.
      for (const [id, s] of Object.entries(sent)) {
        const box = byId.get(id);
        if (box && typeof drafts[id] !== 'string' && !valueOf(id)) setValue(id, s.text);
      }
    } catch {
      say(panels[0], '', 'We couldn’t check which answers have already been sent. Your drafts are safe on this device. Please reload the page in a minute to try again.');
    }
    render();
  }

  async function send(panel: HTMLElement) {
    if (sending) return;
    const todo = changedAnswers(ids, Object.fromEntries(ids.map((id) => [id, valueOf(id)])), sent);
    if (!todo.length) {
      say(panel, ids.some((id) => valueOf(id).trim())
        ? 'Nothing new to send: every answer here has already been sent.'
        : 'There’s nothing to send yet. Pick a choice or type an answer below, then press “Send answers.”');
      return;
    }
    sending = true;
    for (const b of buttons) { b.disabled = true; b.setAttribute('aria-busy', 'true'); }
    say(panel, `Sending ${todo.length} ${todo.length === 1 ? 'answer' : 'answers'}…`);
    let done = 0;
    const sentIds: string[] = [];
    let failed = false;
    for (const id of todo) {
      const box = byId.get(id)!;
      const text = valueOf(id).trim();
      try {
        const res = await fetch(`${COMMENTS_API}/comments`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ concept: ANSWERS_CONCEPT, page: ANSWERS_PAGE, text: answerComment(id, box.dataset.topic ?? '', text, Boolean(sent[id])) }),
        });
        if (!res.ok) throw new Error(String(res.status));
        const created = await res.json().catch(() => null);
        const at = typeof created?.createdAt === 'string' ? created.createdAt : new Date().toISOString();
        localSent = { ...localSent, [id]: { text, at } };
        sent = { ...sent, [id]: { text, at } };
        writeJson(SENT_KEY, localSent);
        done++;
        sentIds.push(id);
        render();
      } catch {
        failed = true;
        break;
      }
    }
    sending = false;
    for (const b of buttons) { b.disabled = false; b.removeAttribute('aria-busy'); }
    render();
    const n = (k: number) => `${k} ${k === 1 ? 'answer' : 'answers'}`;
    if (failed) {
      const left = todo.length - done;
      say(panel, done ? `Sent ${n(done)}.` : '',
        `We couldn’t send ${n(left)}. Your text is still here and saved on this device. Please check your internet connection and press “Send answers” again.`);
    } else {
      say(panel, `Sent ${n(done)} (${sentIds.join(', ')}). Thank you!`);
    }
  }

  // A yellow "to confirm" link jumps to #Qn with the question at the top; on a phone a long question
  // can push its answer box below the fold, so bring the whole box into view.
  function revealBox() {
    const box = byId.get(decodeURIComponent(location.hash.slice(1)));
    if (!box) return;
    const r = box.getBoundingClientRect();
    if (r.top < 0 || r.bottom > window.innerHeight - 100) box.scrollIntoView({ block: 'nearest' });
  }

  for (const b of buttons) b.addEventListener('click', () => send(panelOf(b)));
  window.addEventListener('hashchange', () => requestAnimationFrame(revealBox));
  if (document.readyState === 'complete') requestAnimationFrame(revealBox);
  else window.addEventListener('load', () => requestAnimationFrame(revealBox), { once: true });
  render();
  load();
}
