# Color contrast report

Run 2026-12-02 on branch `site/polish` (based on `main` at #69/#70), against the production build (live site) and the
review build (staging), both served locally. Target: WCAG 2.1 AA, at least 4.5:1 for normal text and 3:1 for large
text (24px and up, or 18.66px bold) and for non-text marks.

**Result: no failures, nothing to fix.** No color changed in this PR, so nothing on the live site changes because of
this report.

## What was checked

| | Live build | Review build |
|---|---|---|
| Pages, English and 繁體 | Home, How it works (Ortho-K), Children's eye exams, Contact | the same four, plus a draft page (`/en/faq/`), a guide (`/en/guides/ortho-k-age/` and `/zh-hant/…`), the guides index, the questions page (`/en/questions/`), the glossary (`/en/eye-care-terms/`, `/zh-hant/…`) |
| Widths | 1280 and 390 | 1280 and 390 |
| States | menus closed; at 1280 the Eye care dropdown open; at 390 the Menu sheet open with its first section expanded | the same, with the review overlay unlocked (Feedback and Review tabs showing) |
| Header, footer, buttons | included on every page | included on every page |

Two independent checks:

1. **axe-core `color-contrast`** (`@axe-core/playwright` 4.13, as in the e2e suite): live 32 page states, **0 violations**
   (1,684 text nodes passed); review 60 page states, **0 violations**. axe marks many nodes "incomplete" rather than
   pass/fail when it can't be sure of the background (a background gradient or image, such as the footer's two small
   painted dots, or an element it considers overlapped). Those are covered by check 2.
2. **Computed-color sweep**: every visible element holding text, its computed text color blended over the first
   opaque background behind it (opacity included), measured against the AA threshold for its size and weight. Live:
   1,632 elements over 16 page states, **0 below threshold**. Review: 5,691 elements over 30 page states, **0 below
   threshold**.

## Key pairs (measured)

The same CSS serves both builds, so the live pairs are identical on the review copy.

| Pair | Text | Background | Ratio | Needs |
|---|---|---|---|---|
| Body text on paper sections | #22304A | #FFF8EE | 12.53:1 | 4.5 |
| Secondary text (utility bar "· Alhambra and Walnut", hints) | #4F5B72 | #FFF8EE | 6.48:1 | 4.5 |
| Body text on white cards | #22304A | #FFFFFF | 13.21:1 | 4.5 |
| Hero lead on navy | #FFF8EE | #1F3563 | 11.39:1 | 4.5 |
| Hero eyebrow on navy | #C9D5EC | #1F3563 | 8.13:1 | 4.5 |
| Links in body text | #22304A (underlined) | #FFFFFF / #FFF8EE | 13.21:1 / 12.53:1 | 4.5 |
| Header nav links and menu buttons | #22304A | #FFF8EE | 12.53:1 | 4.5 |
| Dropdown menu links (open) | #22304A | #FFFFFF | 13.21:1 | 4.5 |
| Phone Menu sheet links and section titles | #22304A | #FFFFFF | 13.21:1 | 4.5 |
| Header CTA "Book: call (626) 282-5388" | #FFFFFF | #1F3563 | 12.02:1 | 4.5 |
| Booking buttons on light backgrounds and in the header (booking band, doctor card, sticky bar; navy on light, owner 2026-12-02) | #FFFFFF | #1F3563 | 12.02:1 | 4.5 |
| Same, hover | #FFFFFF | #2B4680 | 9.17:1 | 4.5 |
| Same, navy button against the cream page (non-text) | #1F3563 | #FFF8EE | 11.39:1 | 3 |
| Booking buttons on dark backgrounds (hero, footer; yellow on dark, owner 2026-12-02) | #1F3563 | #FCEBA8 | 10.06:1 | 4.5 |
| Same, hover / pressed | #1F3563 | #FFF4C9 / #F3DD86 | 10.89:1 / 8.87:1 | 4.5 |
| Same, yellow button against the navy background (non-text) | #FCEBA8 | #1F3563 | 10.06:1 | 3 |
| Footer text (addresses, hours) | #C9D5EC | #1F3563 | 8.13:1 | 4.5 |
| Footer links | #FFF8EE | #1F3563 | 11.39:1 | 4.5 |
| Footer column headings | #FCEBA8 | #1F3563 | 10.06:1 | 4.5 |
| Footer notice links (legal row) | #C9D5EC | #1F3563 | 8.13:1 | 4.5 |
| Review only: yellow PROPOSAL tag | #000000 | #FFD60A | 14.88:1 | 4.5 |
| Review only: proposal dashed frame (non-text) | #1F1F1F | #FFF8EE | 15.63:1 | 3 |
| Review only: "to confirm" highlight text | #22304A | #FCEBA8 | 11.06:1 | 4.5 |
| Review only: "to confirm" dotted underline (non-text) | #8B6508 | #FCEBA8 | 4.44:1 | 3 |
| Review only: status banner "Not published — needs review" | #22304A | #FCEBA8 | 11.06:1 | 4.5 |
| Review only: status banner planned date | #22304A | #FFFBEA | 12.73:1 | 4.5 |
| Review only: status banner note ("An approval … is not a signature") | #3F4A5E | #FFFBEA | 8.60:1 | 4.5 |
| Review only: "Approve for publishing" while locked (disabled) | #3F4A5E | #EDEDED | 7.62:1 | 4.5 (not required for disabled controls; met anyway) |
| Review only: "✓ Approved" banner (from the CSS; no page is approved yet) | #14532D | #DDF2E4 | about 8:1 | 4.5 |
| Review only: green Review tab | #FFFFFF | #1F5C4A | 7.81:1 | 4.5 |
| Review only: purple Feedback tab | #FFFFFF | #5B2A86 | 9.90:1 | 4.5 |

The lowest ratio anywhere is the "to confirm" underline at 4.44:1, a non-text mark that needs 3:1.

## How to re-run

The audit scripts were one-off (not committed). To repeat: build each copy (`SITE_MODE=production|review bash
scripts/assemble.sh`), serve `dist/` with `node scripts/serve-dist.mjs <port>`, set `localStorage['1234-review-unlocked']
= 'true'` for the review copy, and run `new AxeBuilder({ page }).withRules(['color-contrast']).analyze()` on each page
and state above. The e2e suite already runs the full WCAG 2 A/AA axe rules on every live page (`tests/e2e/`).
