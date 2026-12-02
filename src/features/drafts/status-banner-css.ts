// The status banner's CSS (StatusBanner.astro). An is:inline <style>, rendered only on the review copy's draft pages,
// guides and guides index: a scoped <style> on a component with a <script> is emitted into the live build's
// _astro/ folder even though no live page renders it (it broke the byte-identical live build on 2026-12-02).
export const STATUS_BANNER_CSS = `
  .c-approval { margin: 0; display: grid; gap: var(--space-2); }
  .c-approval [hidden] { display: none !important; }
  .c-approval:focus { outline: none; }
  .c-approval:focus-visible { outline: 3px solid #1F3563; outline-offset: 2px; }
  .c-approval:not(.c-approval-compact) { padding: var(--space-3); border: 2px solid #E8D27A; border-radius: var(--radius-md, 12px); background: #FFFBEA; }
  .c-approval[data-approval-state='approved']:not(.c-approval-compact), .c-approval[data-approval-state='posted']:not(.c-approval-compact) { border-color: #8CCBA4; background: #EEF8F1; }
  .c-approval-line { display: flex; flex-wrap: wrap; align-items: center; gap: var(--space-1) var(--space-2); margin: 0; }
  /* #22304A on #FCEBA8 (about 11:1) while it needs review; #14532D on #DDF2E4 (about 8:1) once approved. */
  .c-approval-state { background: var(--butter); color: var(--text-primary); border-radius: var(--radius-sm); padding: 2px 8px; font-weight: var(--w-label, 600); font-size: 0.9375rem; }
  .c-approval[data-approval-state='approved'] .c-approval-state, .c-approval[data-approval-state='posted'] .c-approval-state { background: #DDF2E4; color: #14532D; }
  .c-approval-detail, .c-approval-planned { color: var(--text-primary); font-weight: var(--w-label, 600); font-size: 0.9375rem; }
  .c-approval-body { display: grid; gap: var(--space-2); }
  .c-approval-actions { display: flex; flex-wrap: wrap; gap: var(--space-2); }
  .c-approval-btn { display: inline-flex; flex-direction: column; align-items: flex-start; min-height: 44px; padding: 8px 16px; border: 2px solid #1F3563; border-radius: 12px; background: #1F3563; color: #fff; font: inherit; font-weight: 700; cursor: pointer; text-align: left; }
  .c-approval-btn:hover:not(:disabled) { background: #172849; }
  .c-approval-btn:focus-visible { outline: 3px solid #1F3563; outline-offset: 3px; }
  .c-approval-btn:disabled { background: #EDEDED; border-color: #C9C9C9; color: #3F4A5E; cursor: not-allowed; }
  .c-approval-secondary { background: #fff; color: #1F3563; }
  .c-approval-left { font-weight: 600; font-size: 0.9375rem; }
  /* The questions still open, as 44px tap targets (2026-12-02). */
  .c-approval-todo { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin: 0; font-size: 1rem; }
  .c-approval-todo a { display: inline-flex; align-items: center; justify-content: center; box-sizing: border-box; min-width: 56px; min-height: 44px; padding: 0 12px; border: 2px solid #1F3563; border-radius: 10px; background: #fff; color: #1F3563; font-weight: 700; text-decoration: underline; text-underline-offset: 3px; }
  .c-approval-todo a:hover { background: #F2F5FB; }
  .c-approval-todo a:focus-visible { outline: 3px solid #1F3563; outline-offset: 2px; }
  /* Guides index: room between each guide's title and its status (.c-approval's margin: 0 cancels the list's spacing),
     and between a track's intro line and its first guide. */
  .c-guides > li > .c-approval-compact { margin-top: 12px; }
  ul.c-guides.ui-stack-lg { margin-top: var(--space-4); }
  .c-approval-confirm { display: grid; gap: var(--space-2); padding: var(--space-2) var(--space-3); border-left: 4px solid #1F3563; background: #fff; }
  .c-approval-confirm p, .c-approval-msg, .c-approval-note { margin: 0; }
  .c-approval-msg { color: #8A1C1C; font-weight: 600; }
  .c-approval-note { color: #3F4A5E; font-size: 0.875rem; }
`;
