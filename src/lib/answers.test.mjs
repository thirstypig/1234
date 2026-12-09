import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  answerComment, parseAnswered, mergeSent, changedAnswers, answeredCount, answeredDate, ANSWERS_CONCEPT, ANSWERS_PAGE,
  composeAnswer, splitAnswer,
} from './answers.ts';

test('the thread is C-site:en/questions/answers (the Worker only accepts concepts starting A–E)', () => {
  assert.equal(ANSWERS_CONCEPT, 'C-site');
  assert.equal(ANSWERS_PAGE, 'en/questions/answers');
});

test('answerComment puts the id and topic on the first line and the trimmed answer below', () => {
  assert.equal(answerComment('Q3', 'Lens cost', '  About $1,000.\nPer eye.  ', false), 'Q3 · Lens cost\nAbout $1,000.\nPer eye.');
  assert.equal(answerComment('Q3', 'Lens cost', 'New', true), 'Q3 · Lens cost (updated)\nNew');
});

test('parseAnswered keeps the latest answer per question and ignores other comments', () => {
  const sent = parseAnswered([
    { text: 'Q3 · Lens cost (updated)\nNew answer', createdAt: '2026-11-30T10:00:00.000Z' },
    { text: 'Q3 · Lens cost\nOld answer', createdAt: '2026-11-29T10:00:00.000Z' },
    { text: 'Q12 · Insurance\nLine one\nLine two', createdAt: '2026-11-28T10:00:00.000Z' },
    { text: 'Just a general note', createdAt: '2026-11-30T11:00:00.000Z' },
    { text: 'Q4 no separator\nx', createdAt: '2026-11-30T11:00:00.000Z' },
    { text: 'Q5 · Missing answer line', createdAt: '2026-11-30T11:00:00.000Z' },
    { createdAt: '2026-11-30T11:00:00.000Z' },
  ]);
  assert.deepEqual(sent, {
    Q3: { text: 'New answer', at: '2026-11-30T10:00:00.000Z' },
    Q12: { text: 'Line one\nLine two', at: '2026-11-28T10:00:00.000Z' },
  });
});

test('parseAnswered reads back what answerComment writes, whatever the order', () => {
  const comments = [
    { text: answerComment('Q1', 'Starting age', 'Usually 7.', false), createdAt: '2026-11-01T00:00:00Z' },
    { text: answerComment('Q1', 'Starting age', 'Usually 6.', true), createdAt: '2026-11-02T00:00:00Z' },
  ];
  assert.equal(parseAnswered(comments).Q1.text, 'Usually 6.');
  assert.equal(parseAnswered(comments.reverse()).Q1.text, 'Usually 6.');
});

test('mergeSent keeps the newer record for each question', () => {
  const server = { Q1: { text: 'server', at: '2026-11-02' }, Q2: { text: 'server', at: '2026-11-01' } };
  const local = { Q1: { text: 'local', at: '2026-11-01' }, Q2: { text: 'local', at: '2026-11-03' }, Q3: { text: 'local', at: '2026-11-01' } };
  assert.deepEqual(mergeSent(server, local), {
    Q1: { text: 'server', at: '2026-11-02' }, Q2: { text: 'local', at: '2026-11-03' }, Q3: { text: 'local', at: '2026-11-01' },
  });
});

test('changedAnswers returns non-empty drafts that differ from what was sent, in page order', () => {
  const ids = ['Q1', 'Q2', 'Q3', 'Q4', 'Q5'];
  const drafts = { Q5: 'new', Q1: 'same ', Q2: 'edited', Q3: '   ', Q4: '' };
  const sent = { Q1: { text: 'same', at: 'x' }, Q2: { text: 'original', at: 'x' }, Q4: { text: 'kept', at: 'x' } };
  assert.deepEqual(changedAnswers(ids, drafts, sent), ['Q2', 'Q5']);
  assert.deepEqual(changedAnswers(ids, {}, {}), []);
});

test('answeredCount counts questions with a sent answer', () => {
  assert.equal(answeredCount(['Q1', 'Q2', 'Q3'], { Q1: { text: 'a', at: 'x' }, Q9: { text: 'b', at: 'x' } }), 1);
});

test('answeredDate is a plain American date', () => {
  assert.equal(answeredDate('2026-11-30T10:00:00.000Z', 'America/Los_Angeles'), 'November 30, 2026');
});

const GROUPS = [
  { ask: 'Prices on the site?', options: [{ label: 'Keep “call the office”' }, { label: 'Show a range' }] },
  { ask: 'Consultation fee?', options: [{ label: 'No separate fee' }, { label: 'Separate fee' }] },
];

test('composeAnswer: one "<ask> → <label>" line per picked group, then the note', () => {
  assert.equal(composeAnswer(GROUPS, ['Show a range', null], ' $3,000 to $4,500 \n'),
    'Prices on the site? → Show a range\n$3,000 to $4,500');
  assert.equal(composeAnswer(GROUPS, [null, null], ''), '');
  assert.equal(composeAnswer(GROUPS, [null, 'No separate fee'], ''), 'Consultation fee? → No separate fee');
});

test('splitAnswer reverses composeAnswer, and keeps unknown lines (older typed answers) in the note', () => {
  const text = composeAnswer(GROUPS, ['Keep “call the office”', 'Separate fee'], 'Fee is credited\ntoward lenses');
  assert.deepEqual(splitAnswer(GROUPS, text), { picks: ['Keep “call the office”', 'Separate fee'], note: 'Fee is credited\ntoward lenses' });
  assert.deepEqual(splitAnswer(GROUPS, 'Just typed text → with an arrow'), { picks: [null, null], note: 'Just typed text → with an arrow' });
  // A label that is no longer offered goes back to the note instead of vanishing.
  assert.deepEqual(splitAnswer(GROUPS, 'Prices on the site? → Old label'), { picks: [null, null], note: 'Prices on the site? → Old label' });
});

test('a multi (pick-all-that-apply) group writes one line per ticked label and reads them back in option order', () => {
  const groups = [...GROUPS, { ask: 'Payment methods?', multi: true, options: [{ label: 'Cash' }, { label: 'Check' }, { label: 'Credit cards' }] }];
  const text = composeAnswer(groups, [null, 'Separate fee', ['Credit cards', 'Cash']], 'Also Zelle');
  assert.equal(text, 'Consultation fee? → Separate fee\nPayment methods? → Credit cards\nPayment methods? → Cash\nAlso Zelle');
  assert.deepEqual(splitAnswer(groups, text), { picks: [null, 'Separate fee', ['Cash', 'Credit cards']], note: 'Also Zelle' });
  assert.deepEqual(splitAnswer(groups, ''), { picks: [null, null, []], note: '' });
  // A second line for a single-choice group is not a pick; it stays in the note.
  assert.deepEqual(splitAnswer(GROUPS, 'Consultation fee? → Separate fee\nConsultation fee? → No separate fee').note, 'Consultation fee? → No separate fee');
});
