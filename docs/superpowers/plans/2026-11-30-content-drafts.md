# Draft Content Pages Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Nine English draft pages plus a drafts index, built only on the review copy (1234.pasadenaworks.com), with VIPOK-style questions for Dr. Woo and the attorney, and a deploy guard that keeps all of it off www.1234orthok.com.

**Architecture:** Draft copy lives in one English-only JSON file read by a small typed module (`src/lib/drafts.ts`). One Astro rest route under `src/pages/en/drafts/` renders the index and each page; its `getStaticPaths` returns nothing unless `REVIEW`. Drafts stay outside `PAGES`/`PageId`, so the sitemap, hreflang and nav never see them. A post-build check in the production branch of `scripts/assemble.sh` fails the live deploy on any leak.

**Tech Stack:** Astro 7, TypeScript, `node --test` + tsx (unit), Playwright + `@axe-core/playwright` (e2e).

**Spec:** `docs/superpowers/specs/2026-11-30-content-drafts-design.md`

## Global Constraints

- Drafts build only when `SITE_MODE=review` (`REVIEW` in `src/lib/site-mode.ts`). Never in production.
- Draft URLs: `/en/drafts/` (index) and `/en/drafts/<slug>/`. English only.
- Markers: `[PRACTICE: Q<n>]` and `[ATTORNEY: Q<n>]`, exactly that spelling. None may appear in the production `dist/`.
- Copy rules (`CLAUDE.md`): "Ortho-K" never "ortho-k"; "Dr. Paul T. Woo, Optometrist", never "OD"; lenses "semi-hard"; practice name "1234 Eye Care Clinic & Optometric Center"; Walnut never "Opening soon"; no opening hours; no statistics, percentages, patient counts, success rates, "best/most/finest"; no new testimonials; American English.
- Only approved facts as fact: clinic opened 1998; over 30 years' Ortho-K experience; practiced in Taiwan first; speaks English, Mandarin and Cantonese; Alhambra 1234 S. Garfield Ave., #105, Alhambra, CA 91801; Walnut 20265 Valley Blvd., #E, Walnut, CA 91789; phone (800) 991-8881; brands VIPOK, CRT, Abiliti. Anything else is a marker.
- Myopia control is an attorney question (Q6); drafts describe only overnight reshaping for clear daytime vision and mention slowing myopia only as an `[ATTORNEY: Qn]` question.
- Do not edit `src/content/copy/*.json`, `PAGES`, the nav, or anything in `design/concepts/`.
- `STATUS.md` updated in the same commit as the change that affects it.
- `main` deploys production. Work on branch `content/drafts`, created from `docs/content-drafts-spec` (it carries the spec and this plan); the user merges.

## Review Focus

1. **A draft page linked or reachable from a live page** (e.g. a stray link in shared nav/footer) → production build must contain no `href` to `/en/drafts/`. Pinned in Task 2 (guard scans hrefs) and Task 3 (launch.spec).
2. **Marker typos** (`[Practice: Q3]`, `[PRACTICE:Q3]`, a Q number with no question) → validation rejects them instead of rendering as plain text. Pinned in Task 1.
3. **Review comment threads on draft pages** → pins must save under their own key (`en/drafts/<slug>`), not collide with live pages. Pinned in Task 3 (deploy.spec checks sidebar loads on a draft page).
4. **Phone width** → draft pages and the long question list must not scroll sideways at 390px (the notices once did). Pinned in Task 3.
5. **Marker contrast** → highlighted markers must pass WCAG AA under axe. Pinned in Task 3.

---

### Task 1: Draft data model and validation

**Files:**
- Create: `src/content/drafts/en.json`
- Create: `src/lib/drafts.ts`
- Test: `src/lib/drafts.test.mjs`

**Interfaces:**
- Produces:
  ```ts
  export const DRAFT_STATUSES = ['draft', 'english-approved', 'translating'] as const;
  export type DraftStatus = (typeof DRAFT_STATUSES)[number];
  export type DraftBlock =
    | { type: 'p'; text: string }
    | { type: 'ul'; items: string[] }
    | { type: 'faq'; items: { q: string; a?: string; copyKey?: string }[] }; // copyKey reuses en.json text, e.g. 'faq.a1'
  export type DraftSection = { heading: string; blocks: DraftBlock[] };
  export type DraftPage = { slug: string; batch: 1 | 2; status: DraftStatus; title: string; metaTitle: string;
    description: string; summary: string; check: string; lead: string; sections: DraftSection[]; questions: string[] };
  export type DraftQuestion = { id: string; topic: string; text: string; for: 'practice' | 'attorney'; forNow: string };
  export type DraftData = { pages: DraftPage[]; questions: DraftQuestion[]; documents: string[] };
  export const DRAFTS: DraftData;                       // the JSON, typed
  export const MARKER: RegExp;                          // /\[(PRACTICE|ATTORNEY): (Q\d+)\]/g
  export function splitMarkers(text: string): { text: string; marker?: { kind: 'PRACTICE' | 'ATTORNEY'; id: string } }[];
  export function stripMarkers(text: string): string;
  export function pageText(p: DraftPage): string;       // every string on the page, joined with '\n'
  export function validateDrafts(d: DraftData): string[]; // [] when valid; one message per problem
  export function questionPages(d: DraftData, id: string): DraftPage[];
  export function mostImportant(d: DraftData): DraftQuestion; // asked by the most pages; tie → lowest Q number
  export function draftStaticPaths(review: boolean, d?: DraftData): { params: { draft: string | undefined } }[];
  export function draftPath(slug?: string): string;      // '/en/drafts/' or '/en/drafts/<slug>/'
  ```

- [ ] **Step 1: Seed `en.json`** with one page (`slug: "faq"`, batch 1, status `draft`, one section, one `faq` block whose second item contains `[PRACTICE: Q1]`, `questions: ["Q1"]`), one question `Q1`, and `documents: []`. Tasks 4–5 replace the seed.

- [ ] **Step 2: Write failing tests** in `src/lib/drafts.test.mjs` (`node:test`, import from `./drafts.ts`):
  - `splitMarkers('a [PRACTICE: Q3] b')` → `[{text:'a '},{text:'[PRACTICE: Q3]',marker:{kind:'PRACTICE',id:'Q3'}},{text:' b'}]`
  - `stripMarkers('x [ATTORNEY: Q2] y') === 'x  y'`
  - `validateDrafts` on fixtures returns a message containing the bad value for each of: a marker whose id has no question; a marker id not in that page's `questions`; a question used by no page; a duplicate slug; a status not in `DRAFT_STATUSES`; a near-miss marker matching `/\[(practice|attorney)\s*:/i` but not `MARKER` (e.g. `[Practice: Q3]`, `[PRACTICE:Q3]`); a `copyKey` not found in `src/content/copy/en.json`.
  - `validateDrafts(DRAFTS)` deep-equals `[]` (the real file).
  - Copy rules over every page's `stripMarkers(pageText(p))` with URL paths (`/\/[a-z0-9\/-]+\//g`) removed first: no match for `/ortho-k/` (case-sensitive, lowercase), `/\bOD\b/`, `/opening soon/i`, `/\b\d{1,2}(:\d{2})?\s?(am|pm)\b/i`, `/\d+\s*%|success rate|most \w+|\bbest\b|\bfinest\b|\d[\d,]* patients/i`, `/1234 Ortho-K Vision Care/`, `/\bcolour|centre|favour/i`.
  - `mostImportant` on a fixture where Q2 is on two pages and Q1 on one returns Q2; a tie returns the lower number.
  - `draftStaticPaths(false)` → `[]`; `draftStaticPaths(true, fixture)` → index entry `{params:{draft:undefined}}` plus one per page.
  - `draftPath()` → `'/en/drafts/'`; `draftPath('faq')` → `'/en/drafts/faq/'`.

- [ ] **Step 3: Run** `node --import tsx --test src/lib/drafts.test.mjs`. Expected: FAIL (module missing).

- [ ] **Step 4: Implement `src/lib/drafts.ts`** to the interface above. `copyKey` lookup reuses `makeT('en')` from `src/i18n/t.ts`.

- [ ] **Step 5: Run** `npm run test:unit`. Expected: all pass, including the existing i18n parity test (drafts are outside it).

- [ ] **Step 6: Commit** `Drafts: data model and validation for review-only draft pages`.

### Task 2: Production deploy guard

**Files:**
- Create: `scripts/draft-guard.mjs`
- Test: `scripts/draft-guard.test.mjs`
- Modify: `scripts/assemble.sh` (production branch, before `exit 0`)

**Interfaces:**
- Produces: `export function findDraftLeaks(distDir: string): string[]`. Run as CLI `node scripts/draft-guard.mjs dist`: prints each leak and exits 1, or exits 0 silently.

- [ ] **Step 1: Write failing tests** (temp dirs via `fs.mkdtempSync`): a clean dist (an `en/index.html` with normal text, `sitemap.xml` with `/en/about/`) → `[]`. Each of these gives exactly one leak naming the file: `en/drafts/index.html` exists; any `.html` containing `[PRACTICE: Q1]`; any `.html` containing `[ATTORNEY: Q4]`; any `.html` with `href="/en/drafts/faq/"`; `sitemap.xml` containing `/drafts/`.

- [ ] **Step 2: Run** `node --test scripts/draft-guard.test.mjs`. Expected: FAIL.

- [ ] **Step 3: Implement** `findDraftLeaks` (recursive walk of `.html` and `sitemap.xml`; regexes `/\[(PRACTICE|ATTORNEY):/` and `/\/en\/drafts\//`) and the CLI entry.

- [ ] **Step 4: Hook into `assemble.sh`**: in the `production` branch, after `rm -rf dist/_review`, add `node scripts/draft-guard.mjs dist`. `set -e` already fails the deploy on exit 1. Add one line to the header comment saying so.

- [ ] **Step 5: Verify**: `npm run test:unit` passes. Then `bash scripts/assemble.sh` (production) exits 0. Then temporarily `mkdir -p dist/en/drafts && touch dist/en/drafts/index.html && node scripts/draft-guard.mjs dist; echo $?`. Expected: `1`, with the file named. Remove it.

- [ ] **Step 6: Commit** `Deploy guard: fail the live deploy if any draft page or marker leaks`.

### Task 3: Draft pages, banner, questions and drafts index

**Files:**
- Modify: `src/layouts/BaseLayout.astro`: add optional prop `draftPath?: string`. When set, canonical = `site + draftPath`, and the hreflang `<link>`s are omitted. Otherwise behavior is unchanged.
- Create: `src/pages/en/drafts/[...draft].astro`: `getStaticPaths = () => draftStaticPaths(REVIEW)`. `draft` undefined → index; otherwise the page.
- Create: `src/features/drafts/DraftBanner.astro`: fixed copy: "DRAFT — written by our web team for Dr. Woo's review. Not approved. Not on the live site."
- Create: `src/features/drafts/Marked.astro`: `Props { text: string }`. Renders `splitMarkers` output, markers as `<mark class="c-draft-marker" data-kind=…>`.
- Create: `src/features/drafts/DraftPageView.astro`: `Props { page: DraftPage }`. Short `Hero` (eyebrow "Draft", title, lead), sections (`p`/`ul` via `Marked`; `faq` via the existing `FaqAccordion` with `copyKey` resolved), then `Questions` filtered to this page, then a link back to the index. Passes `lang="en" page="home" draftPath=…` to `BaseLayout`.
- Create: `src/features/drafts/Questions.astro`: `Props { questions: DraftQuestion[] }`. VIPOK format per item: `<li><b>Q3. Cost.</b> {text} <em>For Dr. Woo.</em> | <em>For the attorney.</em><span class="c-until">For now: {forNow}</span></li>` in an `<ol>`.
- Create: `src/features/drafts/DraftIndex.astro`: banner; intro paragraph (fixed copy, in Task 4); a "Most important" callout (`mostImportant(DRAFTS)`, with the pages it blocks); pages grouped by batch (title linked, `summary`, "Please check:" `check`, status); the full question list (`Questions`, all, each followed by "Asked on:" page links); "Documents that would help" (`documents`). One `h1`.
- Modify: `tests/e2e/deploy.spec.ts` (review mode)
- Modify: `tests/e2e/launch.spec.ts` (production)

**Interfaces:**
- Consumes: everything in Task 1's Produces.
- Produces: `BaseLayout` prop `draftPath?: string`.

- [ ] **Step 1: Write failing e2e tests.**
  - `deploy.spec.ts`: unlock the gate the way the existing "site pages stay gated…" test does. Then:
    - `/en/drafts/` has one `h1` and a link to every `draftPath(p.slug)` in `DRAFTS.pages`.
    - For every page: the banner text is visible; one `h1`; the page passes AxeBuilder with tags `wcag2a, wcag2aa`; `document.documentElement.scrollWidth <= 390` at a 390px viewport; `main` text with markers stripped and `blockquote` removed does not match the banned-claims regex from `inner-pages.spec.ts`.
    - Page `/en/drafts/faq/` has the feedback sidebar (same selector as the existing sidebar test) and no hreflang links.
  - `launch.spec.ts`: `request.get('/en/drafts/')` and `/en/drafts/faq/` return 404. No live page in `PAGES` contains `href` to `/en/drafts/` (check `/en/` and `/en/ortho-k/`).

- [ ] **Step 2: Run** `npx playwright test -c playwright.deploy.config.ts` and `npx playwright test launch`. Expected: new tests FAIL (404 on drafts in review). The launch tests may already pass; that's fine.

- [ ] **Step 3: Implement** the files above. Marker style: a background that passes AA against the text (e.g. Concept C token yellow, with dark text) and a dashed outline. Use tokens from `design/concepts/concepts/C*/project/tokens.json` via existing CSS variables. Never edit `design/concepts/`. Put scoped `<style>` in the components.

- [ ] **Step 4: Run** both commands again (stop any `astro dev` first). Expected: PASS. Then `npx playwright test home inner-pages`. Expected: PASS (BaseLayout change is unchanged for live pages).

- [ ] **Step 5: Commit** `Drafts: review-only draft pages, questions, and the drafts index`.

### Task 4: Batch 1 copy (six pages) and index intro

**Files:**
- Modify: `src/content/drafts/en.json` (replace the seed)
- Modify: `src/features/drafts/DraftIndex.astro` (intro copy)

Use the `writing-american-english-copy` skill. Every fact not in Global Constraints is a marker with a question. Tone: the site's existing English (short sentences, warm, parent-facing).

Pages (`slug`, then content and the questions they must ask at minimum):
1. `faq`: age to start; is putting lenses in hard for kids; cost (refer to the cost page); how long clear vision lasts after removing lenses; lost or damaged lens; stopping treatment; safety (reuse `copyKey: "faq.a1"`, question text from `faq.q1`). Questions: starting age; lens handling and who trains the child; replacement-lens cost and policy; what happens when treatment stops.
2. `first-visit`: what happens, roughly how long, what to bring, follow-up schedule after fitting. Questions: visit length; documents and what to bring; follow-up schedule.
3. `cost-insurance`: what's included in a fitting, follow-ups, replacements, insurance, payment. The page opens with a visible note (in `lead`) that the practice previously removed insurance wording, and that this page asks them to reconsider. Questions: price range and what it includes; insurance plans accepted or out-of-network receipts; payment plans; FSA/HSA.
4. `alhambra`: address, phone, directions and parking, what's offered there. No hours. Questions: parking and transit notes; services offered at this location.
5. `walnut`: address, phone, call-only booking as today, what's offered. Never "Opening soon". No hours. Questions: services offered here vs. Alhambra; parking.
6. `dr-woo`: title "Dr. Paul T. Woo, Optometrist"; approved facts only (see Global Constraints). Questions: education and degree; California license number for display; professional memberships; anything he wants said about why he focuses on Ortho-K.

Each page: `summary` (one line, for the index), `check` (one line: what Paul and Elaine should look at), `metaTitle` ending " | 1234 Eye Care Clinic & Optometric Center", `description` (≤ 155 characters, includes "Alhambra" or "Walnut" where natural), at least three sections. `documents`: fee schedule; list of insurance plans; Dr. Woo's CV; the aftercare flyer's print file (already asked in N-19, list it once).

Index intro (fixed copy in `DraftIndex.astro`): who wrote these and why (more visitors from Google; fewer repeated phone questions); how to comment (the feedback panel and pins, as on the rest of the review site); that nothing here is on the live site; that each page goes live only after approval and translation into 简体 and 繁體.

- [ ] **Step 1: Write the copy** into `en.json`.
- [ ] **Step 2: Run** `npm run test:unit`. Expected: PASS (validation and copy rules over the real file).
- [ ] **Step 3: Run** `npx playwright test -c playwright.deploy.config.ts`. Expected: PASS.
- [ ] **Step 4: Commit** `Drafts: Batch 1 copy (FAQ, first visit, cost, locations, Dr. Woo)`.

### Task 5: Batch 2 copy (three pages)

**Files:**
- Modify: `src/content/drafts/en.json`

Cautious general explanations, flagged for the attorney: no statistics, no superiority, no new brands.
7. `myopia-in-children`: what nearsightedness is; signs parents notice; why regular children's eye exams matter (link to the existing `/en/ortho-k/eye-exams/`). Questions: (attorney) may the site say anything about slowing myopia progression, and in what words; (practice) recommended exam ages.
8. `ortho-k-vs-options`: glasses, daytime soft contacts, daytime myopia-control lenses, atropine drops, Ortho-K. A neutral description of each and of who each tends to suit, with no ranking. Questions: (practice) which of these the practice offers or prescribes; (attorney) whether naming specific products or describing myopia-control indications is allowed.
9. `lens-care`: builds on the aftercare tips already on How it works (N-19). Reuse those exact strings through `copyKey: "aftercare.*"` items or `p` blocks quoting them; don't paraphrase the flyer. Add the routine (night, morning, weekly, case replacement) and when to call. Warning signs reuse `faq.a1` wording. Questions: (practice) cleaning solutions and replacement schedules they prescribe; (practice) when the page goes live, should the How it works section stay, shrink to a link, or move here.

Note: `copyKey` is only supported in `faq` blocks (Task 1). For `lens-care`, either use `faq` blocks or extend `DraftBlock` with `{ type: 'ul'; copyKeys: string[] }`. If extending, add a validation test for unknown keys in the same commit.

- [ ] **Step 1: Write the copy.**
- [ ] **Step 2: Run** `npm run test:unit` and `npx playwright test -c playwright.deploy.config.ts`. Expected: PASS.
- [ ] **Step 3: Commit** `Drafts: Batch 2 copy (myopia, options compared, lens care)`.

### Task 6: Tracking docs, full verification, PR

**Files:**
- Modify: `docs/copy-review.md`: new section "Draft pages for review (2026-11-30)". One checkbox per page (link, batch, status), then every question as `- [ ] **Q<n> <topic>** (For Dr. Woo / For the attorney) …`.
- Modify: `STATUS.md`: Last updated 2026-11-30. In progress: nine draft pages on the review copy at `/en/drafts/`, awaiting practice and attorney answers. Decisions changed: the production deploy now runs a draft-leak guard.
- Modify: `CLAUDE.md`: one paragraph under "Live site, review copy and deploy". Drafts live at `/en/drafts/` (review only), copy in `src/content/drafts/en.json`, and the guard runs in `assemble.sh`. Going live is a normal page addition (`PAGES`, the three copy files, `npm run fonts`, delete the draft entry).

- [ ] **Step 1: Write the docs.**
- [ ] **Step 2: Full verification.** Run `npm run test:unit`. Then `npx playwright test --workers=4` in the background with output to a file (about 11 min). Then `npx playwright test -c playwright.deploy.config.ts`. Then `bash scripts/assemble.sh` and `node scripts/draft-guard.mjs dist`. Expected: all pass; the guard exits 0.
- [ ] **Step 3: Commit, push, open PR** `Draft content pages for practice review (review copy only)` into `main`. Give the user `! gh pr merge <n> --merge --delete-branch`. After the merge, the review copy rebuilds within about 15 minutes (`thirstypig/1234-review` cron). Check that `https://1234.pasadenaworks.com/en/drafts/` loads, and that `https://www.1234orthok.com/en/drafts/` returns 404.
