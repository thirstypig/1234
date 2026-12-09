// The multiple-choice and question-card CSS for the answer form on /en/questions/ (Questions.astro with `answers`).
// An is:inline <style>, rendered only with the form: Astro inlines a component's scoped CSS only while it is under
// 4 KB, and past that it writes an _astro/*.css file into the LIVE build even though no live page renders it
// (these rules took Questions.astro to 4,693 bytes on 2026-12-08 and broke the byte-identical live build; same
// lesson as status-banner-css.ts). Not scoped, so every class here starts c-choice or c-q-.
export const ANSWERS_CSS = `
  .c-choice ~ .c-answer-box { min-height: 72px; }
  .c-choice { border: 0; padding: 0; margin: 0 0 var(--space-3); min-width: 0; }
  .c-choice legend { padding: 0; margin-bottom: var(--space-1); }
  /* Whole row is the tap target, at least 44px tall, so a choice is easy to hit on a phone. */
  .c-choice-opt { display: flex; align-items: center; gap: var(--space-2); min-height: 44px; padding: 8px var(--space-2); margin-top: 6px;
    border: var(--border-hairline) solid var(--border); border-radius: var(--radius-md); background: var(--surface); cursor: pointer; scroll-margin-bottom: 100px; }
  .c-choice-opt input { width: 20px; height: 20px; flex: none; margin: 0; accent-color: var(--text-primary); }
  /* Picked row: pale navy fill and a navy edge, readable at a glance (navy text on #E3E9F5 is far above AA). */
  .c-choice-opt:has(input:checked) { background: #E3E9F5; border-color: #1F3563; box-shadow: inset 0 0 0 1px #1F3563; font-weight: var(--w-label); }
  .c-choice-opt:has(input:focus-visible) { outline: 2px solid var(--text-primary); outline-offset: 2px; }
  .c-choice-rec { display: inline-block; margin-left: var(--space-1); padding: 1px 8px; border-radius: 999px; background: #1F3563; color: #fff; font-size: 0.8125rem; font-weight: var(--w-label); white-space: nowrap; }
  .c-choice-hint { margin: 0 0 2px; color: var(--text-secondary); }
  .c-choice-why { margin: var(--space-1) 0 0; color: var(--text-secondary); }
  .c-choice-clear { min-height: 44px; padding: 0; border: 0; background: none; color: var(--text-primary); text-decoration: underline; cursor: pointer; font: inherit; }
  /* A comfortable reading width on wide screens (about 70 characters); phones are narrower anyway. */
  .c-q-card { list-style: none; max-width: 680px; } /* the heading already says "Q3."; the list number repeated it */
  .c-q-card + .c-q-card { border-top: 2px solid var(--border); padding-top: var(--space-3); }
  .c-q-head { margin: 0 0 var(--space-1); display: flex; flex-wrap: wrap; align-items: center; gap: var(--space-1) var(--space-2); }
  .c-q-chip { display: inline-block; padding: 1px 10px; border-radius: 999px; background: #1F6B3A; color: #fff; font-size: 0.8125rem; font-weight: var(--w-label); font-style: normal; white-space: nowrap; }
  .c-q-chip[hidden] { display: none; }
  .c-q-details { margin-bottom: var(--space-2); }
  /* A fold, drawn as a button with a chevron so it doesn't look like a link that leaves the page. */
  .c-q-details summary { display: inline-flex; align-items: center; gap: 8px; min-height: 44px; padding: 0 14px; border: 1px solid var(--border-strong); border-radius: var(--radius-md); cursor: pointer; color: var(--text-primary); list-style: none; }
  .c-q-details summary::-webkit-details-marker { display: none; }
  .c-q-details summary::before { content: '▸'; transition: transform .15s; }
  .c-q-details[open] summary::before { transform: rotate(90deg); }
  .c-q-details[open] summary { margin-bottom: var(--space-1); }
  .c-q-ref { color: var(--text-secondary); font-size: 0.875rem; }
  .c-q-text { margin: 0 0 4px; }
  /* The Start here box answers its twelve questions in place: white panels, no list indent, slim padding on phones. */
  .c-start-page { padding: var(--space-3); background: var(--surface); border-radius: var(--radius-md); }
  .c-start-page h3 { margin: 0; }
  .c-start-page .c-draft-questions { padding-left: 0; }
  /* Phones: the yellow box gives up its border and side padding so the answer rows get the width. */
  @media (max-width: 640px) { .c-start-page { padding: var(--space-2); } .c-draft-callout[data-start-here] { padding: var(--space-2) 0; border: 0; background: none; } }
`;
