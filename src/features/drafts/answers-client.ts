// Answer boxes on /en/questions/ (review copy only; bundled into that page by QuestionsPage.astro).
// Drafts live in this browser's localStorage; "Send answers" saves each new or edited answer to Nodding
// (src/lib/nodding.ts), which also says which questions are answered. Sending needs an email sign-in; what is typed
// stays on this device until it has been sent, and a sent answer's draft is dropped, so an old draft here can't
// replace a newer answer someone else sent.
import {
  composeAnswer, splitAnswer, answeredCount, answeredDate, changedAnswers, mergeSent, type ChoiceGroupLike, type SentAnswers,
} from '../../lib/answers';
import { errorStatus, latestAnswers, onNoddingChange, releasedIds, whenNodding, type Nodding } from '../../lib/nodding';

const DRAFTS_KEY = '1234-review-answer-drafts';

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
  const all = boxes.map((b) => b.dataset.answer!);
  let ids = all; // the ones open to answer: all of them until Nodding says which it has released
  const byId = new Map(boxes.map((b) => [b.dataset.answer!, b]));
  const drafts: Record<string, string> = readJson(DRAFTS_KEY, {});
  let sent: SentAnswers = {};
  let nodding: Nodding | null = null;
  let known = false; // whether Nodding has told us what was sent
  let sending = false;
  const count = document.querySelector<HTMLElement>('[data-answer-count]');
  const buttons = [...document.querySelectorAll<HTMLButtonElement>('[data-answer-send]')];
  const panels = [...document.querySelectorAll<HTMLElement>('[data-answer-panel]')];
  const signIns = [...document.querySelectorAll<HTMLButtonElement>('[data-answer-signin]')];
  const signInNote = document.querySelector<HTMLElement>('[data-signin-note]');
  const signedOut = () => Boolean(nodding && !nodding.signedIn());
  const panelOf = (el: Element) => el.closest<HTMLElement>('[data-answer-panel]') ?? panels[0];

  // Multiple-choice groups (2026-12-08): an answer is still one text, composeAnswer(picks, note), so drafts,
  // what is sent and the counts are unchanged. Questions without choices use the box alone.
  const sets = new Map<string, HTMLFieldSetElement[]>();
  for (const id of all) {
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

  for (const id of all) if (typeof drafts[id] === 'string') setValue(id, drafts[id]);
  syncClear();

  const bar = document.querySelector<HTMLElement>('[data-answer-bar]');
  const barCount = document.querySelector<HTMLElement>('[data-answer-bar-count]');
  const barUnsent = document.querySelector<HTMLElement>('[data-answer-bar-unsent]');
  const startIds = (bar?.dataset.start ?? '').split(',').filter((id) => byId.has(id));

  // Rounds (2026-12-27): Nodding leaves out questions in a round that hasn't started, so this page hides them too, and
  // never counts or sends them. They stay invisible until Nodding has answered (or can't be reached), so a later
  // question doesn't flash up first. What was typed in one stays on this device for when it opens.
  const items = [...document.querySelectorAll<HTMLElement>('[data-question-item]')];
  const conceal = (on: boolean) => { for (const li of items) li.style.visibility = on ? 'hidden' : ''; };
  const set = (sel: string, fn: (e: HTMLElement) => void) => document.querySelectorAll<HTMLElement>(sel).forEach(fn);
  function release(open: Set<string>) {
    const was = items.map((li) => li.hidden).join();
    for (const li of items) li.hidden = !open.has(li.dataset.questionItem!);
    if (was === items.map((li) => li.hidden).join()) return;
    ids = all.filter((id) => open.has(id));
    const later = items.some((li) => li.hidden);
    set('[data-later-note]', (e) => { e.hidden = !later; });
    const start = startIds.filter((id) => open.has(id)).length, whole = start === startIds.length;
    const words = `${start} ${start === 1 ? 'question' : 'questions'}`;
    set('[data-start-here], [data-start-note]', (e) => { e.hidden = !start; });
    set('[data-start-page]', (e) => { e.hidden = !e.querySelector('[data-question-item]:not([hidden])'); });
    set('[data-start-title]', (e) => { e.textContent = `Start here: ${words}`; });
    set('[data-start-n]', (e) => { e.textContent = `${start} “Start here” ${start === 1 ? 'question is' : 'questions are'}`; });
    // These two describe the whole Start here list, so they'd be wrong for part of it.
    set('[data-start-why], [data-start-shared]', (e) => { e.hidden = !whole; });
    // The page got shorter or longer above it: bring the question the link asked for back into view.
    const target = items.find((li) => li.id && li.id === decodeURIComponent(location.hash.slice(1)) && !li.hidden);
    if (target) requestAnimationFrame(() => { target.scrollIntoView(); revealBox(); });
  }
  const openStart = () => startIds.filter((id) => ids.includes(id));

  function render() {
    if (signInNote) signInNote.hidden = !signedOut();
    if (!signedOut()) for (const b of signIns) if (!signInNote?.contains(b)) b.hidden = true;
    if (count) count.textContent = known ? `${answeredCount(ids, sent)} of ${ids.length} answered` : `${ids.length} questions for Dr. Woo.`;
    // The send bar counts the "Start here" questions until they are all answered, then every question.
    if (barCount) {
      const start = openStart(), startDone = answeredCount(start, sent);
      barCount.textContent = signedOut() ? 'Sign in to send your answers' : !known ? '' : start.length && startDone < start.length
        ? `${startDone} of ${start.length} “Start here” answered`
        : `${answeredCount(ids, sent)} of ${ids.length} answered`;
    }
    // Drafts stay in this browser until sent, so the bar says how many are waiting.
    if (barUnsent) {
      const waiting = !known && !signedOut() ? 0 : changedAnswers(ids, Object.fromEntries(ids.map((id) => [id, valueOf(id)])), sent).length;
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
        : v ? 'Saved on this device. Not sent yet.' : known ? 'Not answered yet.' : '';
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

  const SIGN_IN = 'Please sign in with your email first, then press “Send answers” again. What you picked and typed is saved on this device.';
  const UNREACHABLE = 'We couldn’t check which answers have already been sent. Your drafts are safe on this device. Please reload the page in a minute to try again.';

  function askToSignIn(panel: HTMLElement, msg = '') {
    say(panel, msg, SIGN_IN);
    for (const b of signIns) if (panel.contains(b)) b.hidden = false;
  }

  async function load() {
    if (!nodding) return;
    if (!nodding.signedIn()) { known = false; sent = {}; conceal(false); render(); return; }
    try {
      const questions = await nodding.questions();
      sent = mergeSent(latestAnswers(questions), sent);
      release(releasedIds(questions));
      known = true;
      // Show what was already sent, from any device or person; never overwrite a draft typed here.
      for (const [id, s] of Object.entries(sent)) if (byId.has(id) && typeof drafts[id] !== 'string') setValue(id, s.text);
      syncClear();
    } catch (e) {
      if (errorStatus(e) !== 401) say(panels[0], '', UNREACHABLE); // 401: the sign-in ran out, and the note says so
    }
    conceal(false);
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
    if (signedOut()) { askToSignIn(panel); return; }
    sending = true;
    for (const b of buttons) { b.disabled = true; b.setAttribute('aria-busy', 'true'); }
    say(panel, `Sending ${todo.length} ${todo.length === 1 ? 'answer' : 'answers'}…`);
    const sentIds: string[] = [];
    let problem = null as { id: string; status: number; message: string } | null;
    for (const id of todo) {
      const text = valueOf(id).trim();
      try {
        if (!nodding) throw new Error('Nodding is not on the page');
        const { created_at } = await nodding.answer(id.toLowerCase(), text);
        sent = { ...sent, [id]: { text, at: created_at } };
        // Sent, so it is no longer a draft, unless it was edited while it was on its way.
        if (valueOf(id).trim() === text) { delete drafts[id]; writeJson(DRAFTS_KEY, drafts); }
        sentIds.push(id);
        render();
      } catch (e) {
        problem = { id, status: errorStatus(e), message: e instanceof Error ? e.message : '' };
        break;
      }
    }
    sending = false;
    for (const b of buttons) { b.disabled = false; b.removeAttribute('aria-busy'); }
    render();
    const n = (k: number) => `${k} ${k === 1 ? 'answer' : 'answers'}`;
    const done = sentIds.length ? `Sent ${n(sentIds.length)}.` : '';
    if (!problem) say(panel, `Sent ${n(sentIds.length)} (${sentIds.join(', ')}). Thank you!`);
    else if (problem.status === 401) askToSignIn(panel, done);
    // Nodding refused this one answer (for example, it is too long): say which and why.
    else if (problem.status === 400) say(panel, done, `We couldn’t send ${problem.id}: ${problem.message}. Your text is still here. Please change it and press “Send answers” again.`);
    else say(panel, done, `We couldn’t send ${n(todo.length - sentIds.length)}. Your text is still here and saved on this device. Please check your internet connection and press “Send answers” again.`);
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
  for (const b of signIns) b.addEventListener('click', () => nodding?.signIn());
  conceal(true);
  render();
  whenNodding((n) => {
    nodding = n;
    for (const p of panels) if (p.querySelector('[data-answer-error] span')?.textContent === UNREACHABLE) say(p, '');
    onNoddingChange(n, () => {
      if (sending) return;
      if (n.signedIn() && !known) say(panels[0], ''); // just signed in: clear "please sign in"
      load();
    });
    load();
  }, () => { conceal(false); say(panels[0], '', UNREACHABLE); });
}
