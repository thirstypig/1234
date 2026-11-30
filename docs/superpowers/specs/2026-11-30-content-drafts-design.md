# Draft content pages for practice review — design

**Date:** 2026-11-30 · **Status:** draft, awaiting approval

## Intent

Add new pages to the site to (1) grow organic Google traffic, (2) answer the questions
parents now phone in about, and (3) build trust in the doctor and the practice. Claude
writes full drafts. Dr. Paul Woo and Elaine review them on the review copy
(https://1234.pasadenaworks.com) with the existing feedback sidebar and comment pins,
and edit or cut. Approved pages then go live.

## Goals

- Nine full English draft pages, each a real site page (the same layout, header,
  footer and components as the live pages), so the practice judges them as they would look live.
- Every draft is visibly marked as unapproved and lives only on the review copy.
- Going live follows the three-language rule (user, 2026-11-30): the practice approves the English;
  Claude translates it into 简体 and 繁體; the practice checks the Chinese; then all three go live
  together and the page joins the site navigation.

## Non-goals

- Chinese translations (they follow approval, page by page).
- Structured data (`Optometrist` schema): a separate, small PR that ships live on its own.
- Google Business Profile changes and Search Console setup (the user does these).
- A blog.

## Anti-goals (a failure even if it works)

- **A draft reaches the live site** (www.1234orthok.com) or its sitemap before approval.
- **Invented facts.** Prices, insurance accepted, credentials, years, patient counts, outcomes
  or percentages that aren't already on the site or approved are never written as fact.
  Where a fact is needed, the draft shows a visible placeholder, e.g.
  `[PRACTICE: price range for a first ortho-k fitting]`.
- Approved copy and unapproved copy mixed on one existing page.
- Weakening the existing banned-claims test (`tests/e2e/inner-pages.spec.ts`) to let drafts pass.

## Constraints

- Copy rules in `CLAUDE.md` still apply to drafts: no "best/most effective", no success
  rates or percentages, no new claims written as fact. Medical statements are phrased
  cautiously and flagged for the attorney where needed.
- The review gate is browser-side and its password is in the public `gate.js`. **Drafts
  on the review copy are effectively public**: write nothing that would be harmful if read
  before approval.
- The live/review split is the build-time `REVIEW` flag (`src/lib/site-mode.ts`, `SITE_MODE`).
- No new patient stories or testimonials (attorney question T-1 is open).
- The amblyopia page is not in this round (threshold N-17 unconfirmed).
- American English (`writing-american-english-copy` skill).
- Owner wording rules from `CLAUDE.md` apply: "Ortho-K" (never "ortho-k"); "Dr. Paul T. Woo,
  Optometrist" (never "OD"); lenses are "semi-hard"; he speaks English, Mandarin and Cantonese;
  practice name "1234 Eye Care Clinic & Optometric Center"; Walnut is a plain call-only location,
  never "Opening soon"; **no opening hours** for either clinic; **no statistics** (this rules out
  myopia-prevalence figures on page 7); the two age ranges (5–45 on Home, 7–18 for children) stay
  as they are.
- **Placeholders vs. the owner's 11-07 rule** ("no placeholder copy and no unanswered questions on
  the site"): that rule covers the live site. Placeholders appear only on review-only draft pages
  and must be filled or removed before a page is approved; a test fails any `[PRACTICE:` text in
  the production build.
- **Cost & insurance:** the owner removed the insurance/payment-plan sentence ("don't put it back
  unasked"). This page is the user's explicit request (2026-11-30) for the practice to reconsider;
  the drafts index says so plainly.
- **Locale parity:** `src/content/copy/{en,zh-hans,zh-hant}.json` must have identical keys or the
  build fails. Draft copy therefore lives in its own English-only file (e.g.
  `src/content/drafts/en.json`), outside the parity check. On approval, a page's copy moves into
  the three copy files with translations (and `npm run fonts` for new Chinese characters).
- `STATUS.md` is updated in the same commit as the change.

## Pages (all English, `/en/…`)

Batch 1 — mostly facts the practice already knows:
1. **FAQ** — age to start, putting lenses in, cost, how long the effect lasts, lost or
   damaged lens, stopping treatment, plus the existing safety answer (N-3) reused.
2. **Your first visit** — what happens, how long it takes, what to bring.
3. **Cost & insurance** — structure with placeholders for every number and plan.
4. **Alhambra location** — address, phone, directions, parking, what's offered there.
5. **Walnut location** — the same, call-only booking as today.
6. **Dr. Paul T. Woo, Optometrist** — bio from existing approved facts (clinic opened 1998,
   over 30 years' experience, practiced in Taiwan first, languages); placeholders for
   anything new (education, licenses, memberships).

Batch 2 — educational, more medical content, attorney likely:
7. **Myopia in children** — what it is, why it matters, signs parents notice.
8. **Ortho-K vs. other options** — glasses, daytime myopia-control lenses, atropine
   drops; neutral comparison, no superiority claims.
9. **Lens care at home** — built from the existing aftercare flyer.

URL slugs are the builder's call; keep them short and descriptive (e.g. `/en/faq/`).

## Approaches considered

- **A. Real pages, review-only (chosen by the user).** Each draft is an actual Astro page
  built only when `REVIEW` is true, with a draft banner, plus a review-only `/en/drafts/`
  index linking all nine. Pins and the sidebar work with no changes. Approval = remove the
  page's draft flag. Most faithful preview; a bit more build work.
- B. One long drafts page. Fast, but doesn't show real layouts and puts every comment in
  one thread.
- C. Draft sections inside existing pages. Shows context, but mixes approved and
  unapproved copy and is harder to keep off the live site.

## Design (as decided)

- **One draft registry** (e.g. `src/content/drafts.json` or a small TS module): slug,
  title, batch, status. Pages and the drafts index read it.
- **Build gating:** draft routes are a separate English-only route family, outside `PAGES` /
  `PageId` in `src/i18n/locales.ts`, so they never reach the sitemap, hreflang or nav. Their
  `getStaticPaths` returns no paths unless `REVIEW` is true. Status in the registry is
  `draft` | `english-approved` | `translating` (for the drafts index only).
- **Going live is a normal page addition, not a flag:** the page joins `PAGES`/`PageId`, its copy
  moves from `src/content/drafts/en.json` into the three copy files with translations, `npm run fonts`
  runs, and the draft entry is deleted. One PR per page or batch; the user merges.
- **Draft banner:** a prominent, accessible banner at the top of each draft page: "DRAFT —
  written by our web team for Dr. Woo's review. Not approved. Not on the live site."
  Placeholders `[PRACTICE: …]` styled so they stand out.
- **Drafts index** `/en/drafts/` (review only): list of the nine pages, grouped by batch,
  each with a one-line summary and what the practice should check.
- **Not in navigation** on either copy until approved; the index is the way in. (Shared
  by the user with Paul and Elaine directly.)
- **Deploy guard (Claude's call, 2026-11-30):** CI on merge runs only `npm run test:unit` and
  `assemble.sh` (`.github/workflows/deploy-site.yml`); Playwright never runs. So the production
  branch of `scripts/assemble.sh` gets a post-build check that exits non-zero if `dist/` contains
  any draft route, `/en/drafts/`, any `[PRACTICE:` or `[ATTORNEY:` text, or a draft URL in
  `sitemap.xml`. A unit test covers the registry gating. This changes the production deploy
  step; the user was told.
- **Tests (must hold):**
  - The production build contains none of the draft routes, nor `/en/drafts/`, and the
    sitemap lists none of them; no production page contains `[PRACTICE:`.
  - The review build contains all of them, each with the banner and one `h1`, passing axe.
  - The existing banned-claims regex runs on draft pages too, with `[PRACTICE: …]`
    placeholders stripped first.
- **Docs:** add a `docs/copy-review.md` section listing the nine drafts as items for the
  practice; update `STATUS.md`.

## Questions for the practice and the attorney (format from the VIPOK project)

Each draft page ends with a **Questions** section, and the drafts index collects them all,
numbered across the round (Q1, Q2, …), in the format of `~/Projects/vipok/scripts/build_legal_email.py`:

> **Q3. Cost.** What is the price range for a first Ortho-K fitting, and what does it include
> (exam, lenses, follow-ups)? *For Dr. Woo.*
> *For now: the page shows "[PRACTICE: Q3]" where the price would go.*

- Each question: bold number and topic → the question, with the specifics needed and why it
  matters → who answers it (**For Dr. Woo** or **For the attorney**) → a "For now:" line
  saying what the draft does until it's answered.
- Inline markers point at the question: `[PRACTICE: Q3]`, `[ATTORNEY: Q7]`, styled to stand out
  and stripped before the banned-claims test.
- The index opens with a "Most important" callout (the question that blocks the most pages)
  and ends with **Documents that would help** (e.g. fee schedule, insurance plans accepted,
  Dr. Woo's CV, the aftercare flyer source).
- Questions are also added to `docs/copy-review.md` as new ids so answers are tracked.

## Medical copy in Batch 2 (user, 2026-11-30)

Pages 7 and 8 may use cautious, general medical explanations from standard knowledge, flagged
for the attorney. Rules:
- No statistics; no superiority claims; no product endorsements beyond the brands already named.
- **Myopia control:** myopia control is an attorney question (VIPOK question 6 / Q6); the drafts
  describe only temporary overnight reshaping for clear daytime vision.
- Whether the practice offers atropine drops or daytime myopia-control lenses is a
  "For Dr. Woo" question; page 8 says "[PRACTICE: Qn]" until answered.

## Left to the builder

Page components and layout reuse, slugs, registry format, banner styling within the
design system, exact copy within the rules above.

## Delivery

Main → review copy rebuild (thirstypig/1234-review). Merging to `main` also deploys
the live site; the gating test is what keeps drafts off it. The user runs the merge.

## Revision (user, 2026-11-30): show the pages as they would look live

The review copy is already password-gated and noindex, so the draft framing comes off. The
gating stays: the review copy is built from the same `main` as the live site, so the pages
must still be left out of the production build until approved.

- **Real URLs:** `/en/<slug>/` (e.g. `/en/faq/`, `/en/alhambra/`) instead of `/en/drafts/<slug>/`.
- **In the menu, review copy only:** desktop header nav gains "FAQ"; the mobile Menu sheet and a
  footer "Learn more" column list all nine pages plus "Questions for the practice". Live pages
  on the review copy show these links too; the production build shows none.
- **No banner, no draft eyebrow, no per-page question lists, no Google box on the pages.**
- **Gaps:** each `[PRACTICE: Qn]` / `[ATTORNEY: Qn]` marker renders as a small yellow
  "to confirm" highlight linking to that question; no codes are shown. Markers stay in the data.
- **One questions page** `/en/questions/` (review only) replaces the drafts index: intro,
  "Most important", the nine pages (link, summary, what to check, how each appears in Google:
  metaTitle and description), all questions Q1–Q26 in the VIPOK format with the pages that ask
  them, and "Documents that would help".
- **Deploy guard:** fails the live build if `dist/` contains any draft slug page or
  `/en/questions/`, any link to them, any draft highlight markup, or any raw marker.
