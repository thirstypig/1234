import { test } from 'node:test';
import assert from 'node:assert';
import {
  formatDate, renderSidebar, positionFromClick, renderPins, createPinComposer, createPinViewer,
  attachCounter, postError, createErrorLine, showError, MAX_COMMENT, NEAR_LIMIT, POST_FAILED,
  BUTTON_PRIMARY, BUTTON_SECONDARY, BUTTON_ICON, styleButton,
} from './sidebar.js';

test('formatDate renders a readable date', () => {
  assert.strictEqual(formatDate('2026-09-24T10:00:00.000Z'), new Date('2026-09-24T10:00:00.000Z').toLocaleString());
});

test('renderSidebar shows each comment with its date', () => {
  const container = document.createElement('div');
  renderSidebar(container, [
    { text: 'Love this one', createdAt: '2026-09-24T10:00:00.000Z' },
  ]);
  assert.ok(container.textContent.includes('Love this one'));
  assert.ok(container.textContent.includes(formatDate('2026-09-24T10:00:00.000Z')));
});

test('renderSidebar shows a placeholder when there are no comments', () => {
  const container = document.createElement('div');
  renderSidebar(container, []);
  assert.ok(container.textContent.includes('No comments yet'));
});

test('renderSidebar marks pinned comments distinctly from general ones', () => {
  const container = document.createElement('div');
  renderSidebar(container, [
    { text: 'Pinned one', createdAt: '2026-09-24T10:00:00.000Z', xPercent: 10, yPercent: 10 },
    { text: 'General one', createdAt: '2026-09-24T11:00:00.000Z' },
  ]);
  const items = container.querySelectorAll('.review-comment');
  assert.strictEqual(items.length, 2);
  assert.ok(items[0].querySelector('.review-comment-pin-badge'));
  assert.strictEqual(items[1].querySelector('.review-comment-pin-badge'), null);
});

test('renderPins wires a click handler that receives the comment', () => {
  const container = document.createElement('div');
  let clicked = null;
  renderPins(container, [
    { text: 'Move this down', createdAt: '2026-09-24T10:00:00.000Z', xPercent: 50, yPercent: 20 },
  ], (comment) => { clicked = comment; });
  container.querySelector('.review-pin').dispatchEvent(new Event('click', { bubbles: true }));
  assert.strictEqual(clicked.text, 'Move this down');
});

test('positionFromClick converts a click point to page-relative percentages', () => {
  const pos = positionFromClick({
    pageX: 300,
    pageY: 900,
    fullWidth: 1200,
    fullHeight: 3000,
  });
  assert.strictEqual(pos.xPercent, 25);
  assert.strictEqual(pos.yPercent, 30);
});

test('positionFromClick clamps to 0-100 even with a click at the very edge', () => {
  const pos = positionFromClick({ pageX: 1200, pageY: 0, fullWidth: 1200, fullHeight: 3000 });
  assert.strictEqual(pos.xPercent, 100);
  assert.strictEqual(pos.yPercent, 0);
});

test('renderPins places one pin element per comment that has a position', () => {
  const container = document.createElement('div');
  renderPins(container, [
    { text: 'Move this down', createdAt: '2026-09-24T10:00:00.000Z', xPercent: 50, yPercent: 20 },
    { text: 'No position on this one', createdAt: '2026-09-24T11:00:00.000Z' },
  ]);
  const pins = container.querySelectorAll('.review-pin');
  assert.strictEqual(pins.length, 1);
  assert.strictEqual(pins[0].style.left, '50%');
  assert.strictEqual(pins[0].style.top, '20%');
});

test('createPinComposer positions itself at the given point and submits typed text', () => {
  let submitted = null;
  const composer = createPinComposer({ xPercent: 40, yPercent: 60 }, {
    onSubmit: (text) => { submitted = text; },
    onCancel: () => {},
  });
  assert.strictEqual(composer.style.left, '40%');
  assert.strictEqual(composer.style.top, '60%');

  const textarea = composer.querySelector('textarea');
  textarea.value = 'Needs more contrast here';
  composer.querySelector('.review-pin-composer-save').dispatchEvent(new Event('click', { bubbles: true }));
  assert.strictEqual(submitted, 'Needs more contrast here');
});

test('createPinComposer does not submit blank text', () => {
  let submitted = 'unchanged';
  const composer = createPinComposer({ xPercent: 10, yPercent: 10 }, {
    onSubmit: (text) => { submitted = text; },
    onCancel: () => {},
  });
  composer.querySelector('.review-pin-composer-save').dispatchEvent(new Event('click', { bubbles: true }));
  assert.strictEqual(submitted, 'unchanged');
});

test('createPinComposer calls onCancel from the cancel button', () => {
  let cancelled = false;
  const composer = createPinComposer({ xPercent: 10, yPercent: 10 }, {
    onSubmit: () => {},
    onCancel: () => { cancelled = true; },
  });
  composer.querySelector('.review-pin-composer-cancel').dispatchEvent(new Event('click', { bubbles: true }));
  assert.strictEqual(cancelled, true);
});

test('every overlay button style is at least 44px tall; styleButton keeps the caller\'s margins', () => {
  for (const look of [BUTTON_PRIMARY, BUTTON_SECONDARY, BUTTON_ICON]) assert.match(look, /min-height:44px/);
  assert.match(BUTTON_ICON, /min-width:44px/);
  const b = styleButton(document.createElement('button'), BUTTON_PRIMARY, 'margin-top:8px;');
  assert.strictEqual(b.style.minHeight, '44px');
  assert.strictEqual(b.style.marginTop, '8px');
});

test('the pin composer and viewer buttons use the 44px styles', () => {
  const composer = createPinComposer({ xPercent: 10, yPercent: 10 }, { onSubmit: () => {}, onCancel: () => {} });
  const viewer = createPinViewer({ text: 'x', createdAt: '2026-09-24T10:00:00.000Z', xPercent: 1, yPercent: 1 }, { onClose: () => {} });
  for (const b of [composer.querySelector('.review-pin-composer-save'), composer.querySelector('.review-pin-composer-cancel'), viewer.querySelector('.review-pin-viewer-close')]) {
    assert.strictEqual(b.style.minHeight, '44px');
  }
});

test('createPinViewer shows the comment text and date, and calls onClose', () => {
  let closed = false;
  const viewer = createPinViewer(
    { text: 'Love the color', createdAt: '2026-09-24T10:00:00.000Z', xPercent: 30, yPercent: 40 },
    { onClose: () => { closed = true; } },
  );
  assert.ok(viewer.textContent.includes('Love the color'));
  assert.ok(viewer.textContent.includes(formatDate('2026-09-24T10:00:00.000Z')));
  assert.strictEqual(viewer.style.left, '30%');
  viewer.querySelector('.review-pin-viewer-close').dispatchEvent(new Event('click', { bubbles: true }));
  assert.strictEqual(closed, true);
});

test('attachCounter caps the box at 2,000 and counts, turning to the warning colour near the limit', () => {
  const box = document.createElement('textarea');
  const counter = document.createElement('p');
  const update = attachCounter(box, counter);
  assert.strictEqual(box.maxLength, MAX_COMMENT);
  assert.strictEqual(MAX_COMMENT, 2000);
  assert.strictEqual(counter.textContent, '0 / 2,000');
  assert.ok(!counter.hasAttribute('data-near-limit'));
  box.value = 'x'.repeat(NEAR_LIMIT - 1);
  box.dispatchEvent(new Event('input'));
  assert.strictEqual(counter.textContent, '1,799 / 2,000');
  assert.ok(!counter.hasAttribute('data-near-limit'));
  box.value = 'x'.repeat(1840);
  update();
  assert.strictEqual(counter.textContent, '1,840 / 2,000');
  assert.ok(counter.hasAttribute('data-near-limit'));
});

test('postError: null on OK, the Worker message on an error reply, else the generic message', async () => {
  const reply = (ok, body) => ({ ok, json: async () => { if (body === undefined) throw new Error('no json'); return body; } });
  assert.strictEqual(await postError(reply(true, {})), null);
  assert.strictEqual(await postError(reply(false, { error: 'Comments can be at most 2,000 characters.' })), 'Comments can be at most 2,000 characters.');
  assert.strictEqual(await postError(reply(false, { error: 'origin not allowed' })), 'origin not allowed');
  assert.strictEqual(await postError(reply(false, { error: '  ' })), POST_FAILED);
  assert.strictEqual(await postError(reply(false, undefined)), POST_FAILED);
  assert.strictEqual(await postError(null), POST_FAILED);
  assert.strictEqual(POST_FAILED, 'Couldn’t send your comment. Please try again.');
});

test('createPinComposer keeps the text and shows the error when onSubmit returns one; has the counter and maxlength', async () => {
  const composer = createPinComposer({ xPercent: 10, yPercent: 10 }, {
    onSubmit: async () => '<b>Too long</b>',
    onCancel: () => {},
  });
  const box = composer.querySelector('textarea');
  assert.strictEqual(box.maxLength, 2000);
  assert.strictEqual(composer.querySelector('.review-comment-count').textContent, '0 / 2,000');
  const error = composer.querySelector('.review-comment-error');
  assert.strictEqual(error.hidden, true);
  box.value = 'My note';
  composer.querySelector('.review-pin-composer-save').dispatchEvent(new Event('click', { bubbles: true }));
  await new Promise((r) => setTimeout(r, 0));
  assert.strictEqual(error.hidden, false);
  assert.strictEqual(error.textContent, '<b>Too long</b>', 'set as text, never parsed as HTML');
  assert.strictEqual(error.querySelector('b'), null);
  assert.strictEqual(box.value, 'My note');
});

test('showError sets text only and hides the line when cleared', () => {
  const line = createErrorLine('x');
  assert.strictEqual(line.getAttribute('role'), 'alert');
  showError(line, 'Nope');
  assert.strictEqual(line.hidden, false);
  assert.strictEqual(line.textContent, 'Nope');
  showError(line, null);
  assert.strictEqual(line.hidden, true);
});
