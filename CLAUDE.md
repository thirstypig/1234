# 1234 Ortho-K Vision Care — project notes

## Design concepts

Design concepts live in `design/concepts/`; each concept's source of
truth is `concepts/<X>/project/` (`tokens.json`, `README.md`,
`components/bundle.css`, component READMEs).

Rules:
- EN / 简体 / 繁體 as separate pages with the switcher always visible.
- Chinese body >= 17px, line height >= 1.7.
- Header logo (2026-11-30): the old-site PNG (`1234orthok-com-051.png`, via `legacyImage()`),
  about 200px wide on desktop and 150px below 1024px, until the client supplies a vector
  file; the footer keeps the plain-text name. A circular badge cut from the sign photo
  (`assets/client/logo-sign.webp`) was tried for one day (#49) and the owner disliked it:
  the file stays in `assets/client/` and the inventory for rework on the review copy, but
  nothing in production may load it. Three replacement options are proposals on the review copy
  (`/en/logo-options/`, option B in the review header; see "Review-copy proposals" below). The logo is not on About; structured data `logo` is the
  header PNG. The nav links keep #49's larger size; location cards stay text only.
- Use only client-provided copy. Exception (owner direction,
  2026-09-28): Claude drafted the Chinese translations of all site copy,
  the English and Simplified versions of the two eye-care pages, the
  safety FAQ answer and the five required notices (`src/content/legal/`).
  All are drafts for the practice (and its attorney, for the notices)
  to approve; see `docs/copy-review.md`.
- Never add statistics, success rates, patient counts, or
  "best/most effective" claims. Exceptions (owner decisions,
  2026-09-28), kept word for word from the old site, claims included:
  all 21 patient reviews with their names on the Stories page
  (`src/content/reviews.json`; the owner approved the 9 once held back,
  2026-09-29), and the statistics on the Eye Surface
  Therapy page. That page and Children's Eye Exams
  (`src/content/old-pages.json`) sit under How it works
  (`/<lang>/ortho-k/...`); their Traditional Chinese was cleaned up and
  the English and Simplified versions are drafts for the practice to check.
  Also (owner, 2026-09-29): the old-site claims listed in
  `src/content/approved-claims.json`, shown on the Home doctor card and
  About. The clinic opened in 1998; Dr. Woo has over 30 years of
  experience (he practiced in Taiwan before that). Also (owner's review
  comments, 2026-10-27; `docs/copy-review.md`, N-16): the Home hero
  ("30 years", "prescription does not increase", "highly effective",
  "best option", ages 5–45) and About's "over 40,000 patients" (owner,
  2026-11-07, N-23; it was 41,879, and 9,000 before that). Add no new claims. The two age ranges are deliberate (owner,
  2026-10-28): Home says 5–45 (children and adults), and How it works
  keeps "Ortho-K for children, ages 7–18" (`ortho.title`); don't align them.
- Every image is accounted for in `docs/photo-inventory.md` (a test
  enforces it). Only patient photos P-01 to P-27 may be published
  (owner confirmed permission 2026-09-29, and 2026-10-10 for
  P-27): prepared, metadata-free copies
  in `assets/patients/`, on Stories (P-01 to P-23, P-27) and Community (P-24 to
  P-26) via `patientPhoto()`. The owner took P-09, P-11, P-14, P-21 and
  P-22 off Stories on 2026-10-27; their files were deleted. All
  other patient photos stay on the private patient-photos page.
  Drawings from the practice's amblyopia poster (owner, 2026-10-28:
  the practice owns its poster and flyer artwork) live in
  `assets/client/`, listed in `art.json`, used via `clientArt()`.
- Wording the owner set on 2026-10-09 (`docs/copy-review.md`, N-11 to
  N-15): write "Ortho-K", never "ortho-k", except inside patient
  reviews, which stay word for word. Dr. Woo is "Dr. Paul T. Woo,
  Optometrist", never "OD", including in the notices. He speaks English,
  Mandarin and Cantonese. The English Eye Surface Therapy page says
  "calcium deposits", not "eye stones"; the Chinese pages keep 眼結石.
- Parent questions (the FAQ) are on How it works only, not Home.
- Lens brands named: VIPOK, CRT, Abiliti. The VIPOK and Paragon CRT
  logos are approved in the catalog and shown; the Abiliti logo waits
  on a file from the practice. The owner removed the sentence "Dr. Woo is
  an owner of VIPOK Inc." from How it works on 2026-10-10 (`docs/copy-review.md`,
  N-7, still open for the attorney): don't put it back unasked.
- Practice name (2026-11-30, replaces the 2026-11-18 decision): the legal entity is
  "1234 Eye Care Clinic & Optometric Center"; "1234 Ortho-K Vision Care" is its
  registered DBA and the name families see (site, Google profile, office sign). Use
  the DBA everywhere the site shows the name in English: logo alt, footer, meta titles
  (" · " separator), page copy, draft pages, structured data `name`. The legal name
  appears only (a) in the five notices, as "1234 Eye Care Clinic & Optometric Center,
  doing business as 1234 Ortho-K Vision Care" at the first mention and wherever a
  notice names the entity for a legal purpose (NPP covered entity, nondiscrimination
  statement, terms party; later mentions use the DBA, "we" or "the practice"), with the
  same English legal name + DBA in parentheses after the Chinese name at the Chinese
  notices' first mention; and (b) as structured data `legalName` (`LEGAL_NAME` in
  `src/lib/structured-data.ts`). Reviews stay word for word (two say "1234 Eye Care
  Clinic"); sign alt text (`p20`) already matches the DBA. The Chinese name
  (`site.nameZh`, 1234兒童視力矯正中心) and the domain (1234orthok.com) are unchanged.
  `&amp;` in raw HTML. Still to confirm (attorney checklist): the §3078 fictitious-name
  permit for the DBA.
- Walnut: 20265 Valley Blvd., #E, Walnut, CA 91789; a plain location with the office numbers and a
  Call button, never "Opening soon" (owner, 2026-11-07, N-24).
- Opening hours: Alhambra only (owner, 2026-11-30, N-25; replaces the 2026-11-07
  "no hours" rule, N-23): Mon, Tue, Wed, Fri 12–6 pm; Sat 12–4 pm; closed Thu and Sun.
  Shown on the Alhambra location card on Contact and Home (`LocationCard.astro`; the
  cards are text only, no photo, since 2026-11-30: name, address, hours, phones, buttons), in the footer under
  the Alhambra address (`SiteFooter.astro`), and as `openingHoursSpecification` on the
  Alhambra Optometrist node in `src/lib/structured-data.ts`. Copy keys
  `locations.hoursTitle` and `locations.alhambra.hours*`; the Chinese is Claude's draft.
  Walnut gets no hours anywhere. Change the copy, card, footer, structured data and tests together.
- When the owner changes or removes wording, grep `src/content/legal/` too:
  the five notices repeat site facts (Walnut "opening soon" survived there
  after the cards were fixed, 2026-11-07).
- After any change to `src/content/legal/`, rebuild the attorney PDFs: in
  `../patient-photos/`, `npm run docs`, then upload only `upload/docs/*.pdf` to
  R2 (the docs loop in `scripts/upload.sh`). Nothing does it automatically: the
  packet went unrebuilt from 2026-09-28 to 2026-11-18 and missed three owner
  rounds. The checklist (`src/checklist.json`) is on the private page too, so a
  checklist change also needs that Worker redeployed (ask first).
- No placeholder copy and no unanswered questions on the site (owner,
  2026-11-07): the FAQ shows only answered questions. A separate FAQ page
  for SEO is planned later. Ortho-K lenses are "semi-hard" (半硬式).
  The insurance/payment-plan sentence was removed; don't put it back unasked.
- All text WCAG AA.
- A booking button in the first screen and at the bottom: the call-to-book button, "Book: call (800) 991-8881"
  (`callToBook`, `tel:+18009918881`) in the hero and the booking band, live and review (2026-12-02; it was
  "Book a consultation" → the contact page). The booking band's heading and the Contact page title still say
  "Book a consultation". Under the band's button, "One number for both clinics" (兩間診所共用同一支電話 / 两家诊所共用同一个电话号码; `band.oneNumber`, regular weight so it doesn't compete with the button, navy on butter 11.06:1, 2026-12-02); the band's English body says "Call us and we’ll find a time that works for your family." (`band.bodyCall`; it said "Call either clinic", which contradicted that line); no hours there. On phones the band button keeps equal side gaps (slimmer padding; it may wrap, the number never splits).
  One label (#74, 2026-12-02): every booking button says "Book: call (800) 991-8881"
  (預約請致電 / 预约请致电 (800) 991-8881); where space is tight (sticky bar, header at 1024–1180px) the short form
  carries the number: "Call (800) 991-8881" (`ctaShort`, 致電 / 致电 (800) 991-8881; it was "Book: call" / 預約請致電,
  which read unfinished), and so does the footer's Walnut link (`cta.message`, underlined like Directions; the full label
  would repeat the brand column's button, which `launch.spec.ts` forbids). All fit on one line at 360/390 (sticky bar)
  and 1024/1180 (header) in all three languages (`launch.spec.ts` checks it). The Contact section heading "Call to book"
  (`contact.callTitle`) is a heading, not a button, and stays. Booking button colours (owner, 2026-12-02): yellow on dark, navy on
  light. In dark-navy sections (the heroes, the footer) the butter fill #FCEBA8 with navy text (10.06:1); in the header and
  on light sections navy #1F3563 with white text (12.02:1). No outlines.
  Primary number (owner, 2026-12-03): the toll-free (800) 991-8881, as on the Google listing. Every booking button, the
  header phone ("· Toll-free"), the Contact page's first button and the location cards' Call buttons dial it; the footer
  lists it first as "Appointments, both clinics" (`phoneBoth`), then (626) 282-5388 "Local number" (`phoneMain`); the owner
  confirmed 2026-12-03 that both numbers reach both clinics and 800 is the appointment line. The numbers live in `src/lib/phones.ts` (`PHONE_PRIMARY`,
  `PHONE_TOLL_FREE`, `PHONE_LOCAL`; no imports, so `cta.ts` and the specs can load it). Before this, 626 was primary.
- Mobile sticky bar: "Book: call (800) 991-8881" plus Locations (since the new navigation went live, 2026-12-01; it was Book/Message).
  It stays hidden while the hero's call button is on screen and slides in once it is not (#73,
  2026-12-02; inline script in `SiteFooter.astro` arms it with `.c-sn-bar--armed`, `site.css`): without JavaScript or
  without a hero call button it shows as before. The bar shows unless the hero button is wholly on screen
  (`intersectionRatio < 0.99`), so where it sits below or across a phone's first screen the bar shows on load and the
  first screen keeps a booking button. English Home's headline is 34px on phones (`.c-hero-home`, the bundle's 40px
  elsewhere; Chinese unchanged), so at 390×844 its hero button is on the first screen and the bar waits; at 360×844
  only 3px of it shows and the bar shows on load (`rules.spec.ts`). The hero trust line under the button
  is plain text, not a pill (same rule).

The client chose **Concept C (Picture Book)** on 2026-09-25. The other
concepts stay as reference. Never edit anything in `design/concepts/`:
the site imports Concept C's `tokens.local.css` and `bundle.css` from
there unmodified.

## The site (`src/`)

Astro, 13 pages × 3 locales from `src/pages/[lang]/` (the two eye-care pages nest under `ortho-k/`; the five notices come from `src/content/legal/`). All text lives in
`src/content/copy/{en,zh-hans,zh-hant}.json`; pages hold no literal
copy, and a key missing from any locale fails the build. The Chinese
copy is Claude's draft translation awaiting the client's approval
(`docs/copy-review.md`, N-2).

**Chinese font**: Chiron GoRound TC (OFL) is self-hosted, cut down to the
characters the site uses (`src/assets/fonts/chiron-goround-tc.woff2`, about
820 KB, all weights in one variable file). Google Fonts' ~100 slices made phones
mix it with the system font mid-sentence (2026-11-07). **After adding Chinese
copy, run `npm run fonts`**: a unit test (`scripts/fonts/subset.test.mjs`, also
run before every deploy) fails on any character missing from the subset. Don't
pass `variationAxes` to subset-font: it drops `gvar` and every weight renders as
regular (the tests check this). English pages don't load the font.
Two subsets (2026-12-01): the live one has only live text (`siteChars()` in `scripts/fonts/chars.mjs`
skips `src/content/drafts/` and `src/features/drafts/`); `src/assets/fonts/chiron-goround-tc-review.woff2`
has every character, Chinese guides included. `npm run fonts` writes both. Pages load the font only
through the `@site-font` alias (`site.css` `url('@site-font')`, `BaseLayout`'s `@site-font?url` preload),
which `astro.config.mjs` points at the review subset in the review build and the live subset in the live
build, so adding Chinese guide text never changes the live font file and the live dist stays identical.
`draft-guard.mjs` fails the production deploy on any `chiron-goround-tc-review` file or reference. Keep
review-only Chinese out of other folders (e.g. the guides' Chinese UI words are in
`src/content/drafts/guide-words.json`, not in `src/lib/drafts.ts`), or it lands in the live subset.

Copy from the old site that makes a claim is held in
`docs/copy-review.md` (ids `F-…`, mockup changes `M-…`). It renders
only once its id is in `src/content/approved-claims.json`
(`isApproved()` in `src/lib/claims.ts`). Don't re-run
`scripts/copy/extract.mjs` after the client has signed items off: it
resets both files.

## Images — the repo is PUBLIC

`thirstypig/1234` is public. Old-site originals, including photos of
child patients, stay git-ignored in `assets/legacy/originals/`. Only
images tagged `practice-photo` or marked `approved: true` in
`assets/legacy/catalog.json` may be committed. They live in
`assets/legacy/site/`, regenerated by
`node scripts/harvest/review-page.mjs`. Pages use them only through
`legacyImage()` (`src/lib/images.ts`), which fails the build for
anything else. A unit test fails if any other image is tracked.
Never commit any other patient photo; git history is permanent once
pushed. Patient photos P-01 to P-27 are the exception: they live in
`assets/patients/`, listed in `photos.json` (a unit test enforces it),
with the P-01 record card blurred and P-07/P-08 cropped.

## Live site, review copy and deploy

One build, two copies (`scripts/assemble.sh`, `SITE_MODE`; `src/lib/site-mode.ts`):
- **Live: `https://www.1234orthok.com`** (launched 2026-11-04; default `SITE_MODE=production`; `1234orthok.com` redirects to www).
  This repo's GitHub Pages, `.github/workflows/deploy-site.yml` on push to `main`.
  Indexable, no review overlay, canonical/hreflang on 1234orthok.com, `robots.txt` +
  `sitemap.xml`, and redirect pages for the old Web.com URLs (`/about.html`, `/ortho/`, …;
  `scripts/site-files.mjs`). DNS is Squarespace (nameservers stay there): four `@` A
  records to GitHub, `www` CNAME `thirstypig.github.io`; `mail`, `webmail`, MX and SPF
  are the practice's email: never touch them. The Pages custom domain is set in repo
  settings (a workflow deploy ignores the CNAME file). It is `www.1234orthok.com`, not the bare domain: GitHub's HTTPS certificate for the bare domain stuck in `authorized` for a day (Let's Encrypt had issued it; resets and recreating the Pages site didn't help), and switching to www (2026-11-05) started a fresh request. Don't switch back.
- **Review: `https://1234.pasadenaworks.com`** (`SITE_MODE=review`), for Dr. Woo and
  Elaine's comments: the same pages behind the review password, `noindex`, with:
  - `/concepts/<X>/…` — the five concepts, at their original URLs
  - `/concepts/` — concept gallery; `/concepts/legacy-images/` — image catalog
  - `/_review/` — gate + comments scripts, copied from `design/concepts/_review/`
  It is built from `main` by the separate repo `thirstypig/1234-review` (GitHub allows
  one Pages site per repo).

The old site is archived in the private repo `thirstypig/1234orthok-old-site`
(not cloned locally; patient photos inside: keep it private).

Local layout (2026-11-15): `~/Projects/1234-orthok/site/` (this repo) and
`~/Projects/1234-orthok/patient-photos/` (the private Worker, which reads
`../site/src/content/legal`). Never nest them: this repo is public. Clone
`1234-review` or the old site only when you need them.

The review overlay (password gate + comments/pins) runs on the five
homepage mockups (`Concept*-homepage-EN.html`, via `inject.js`) and on
every page of the Concept C site (`public/_review/site-review.js`, loaded
by `BaseLayout.astro`; threads use concept `C-site`, keyed by
`site-key.js`), never on the component preview pages, and only in the
review copy: the live build leaves out `site-review.js`, the `noindex` tag and
`dist/_review/` (`tests/e2e/launch.spec.ts`). Staging hiding (2026-12-02): every review HTML page carries
`<meta name="robots" content="noindex, nofollow">` and loads the gate. Astro pages get both from `BaseLayout`
(`index.astro`, `404.astro`); the pages copied from `design/` (gallery, concept homepages, every component preview,
legacy catalog) get them in `dist/` only from `scripts/review-harden.mjs` (adds `/_review/gate-only.js` where no
gate script loads; sources untouched), and `scripts/review-dist-check.mjs` fails the review assemble if any HTML page
lacks either (redirect-only pages need just the robots tag).
Google Analytics 4 (`G-ZS9T686F3W`, `src/components/Analytics.astro`) runs on the live site only, with Google signals and ad personalization off; the privacy notice describes it (N-21), so change both together. The gate is a browser-side courtesy screen (it says so) that keeps the drafts out of search, not
security: anything deployed is effectively public. Since 2026-12-02 `gate.js` holds only the SHA-256
of the staging passphrase (ask James), compared via `crypto.subtle` after lowercasing and removing
spaces; never write the word itself in the repo, docs or tests (`gate.test.mjs` uses a stand-in hash;
run it with `node --import ./design/concepts/_review/test-setup.mjs --test design/concepts/_review/*.test.mjs`).
The review branch of `scripts/assemble.sh` ends with `scripts/review/stamp.mjs`, which appends
`?v=<short commit sha>` (a timestamp without git) to every `/_review/*.js` URL in the HTML and every
import between review scripts, because Pages caches them for 10 minutes; `deploy.spec.ts` checks it.
`.gitignore` lists only the files `scripts/sync-review.mjs` generates in `public/_review/` (copies of
`design/concepts/_review/*.js` and `seo-plan.html`); everything else there is tracked normally, and a
new `.js` file in `design/concepts/_review/` needs its own `.gitignore` line.
`gate-only.js` stays: the legacy image catalog still loads it. Comments
don't load on localhost: the Worker's CORS allows only the preview
origin.

`workers/comments/` (Cloudflare Worker + KV) serves `/comments` (keys
`<concept>:<page>`, concept must start A–E) and `/booking` (booking
requests, 30-day TTL; name, phone, location and preferred time only).
Write rules for `POST /comments` (2026-12-02, `workers/comments/src/rules.ts`, PR `worker/harden-comments`): the
`Origin` header must be exactly `ALLOWED_ORIGIN` (403 otherwise; CORS alone never stopped curl); `page` must match
the overlay's keys (`C-site`: `root` or `en|zh-hans|zh-hant` plus up to three lowercase-hyphen segments, as
`site-key.js` makes them; other concepts: `homepage-<lang>` from `inject.js`; at most 120 characters), else 400;
text at most 2,000 characters (20,000 in the answers thread `C-site:en/questions/answers`); `xPercent`/`yPercent`
both or neither, numbers 0–100; bad JSON is 400. GET reads stay public; `/comments/resolve` keeps its token and
ignores Origin; `/booking` is unchanged. A new page shape (a deeper path, a new language) needs `SITE_PAGE`
widened first: `deploy.spec.ts` checks every key the assembled review copy produces against these rules.
The overlay's comment boxes (sidebar, pin composer, and the mockups' `inject.js`) have `maxlength` 2,000 and a
"1,840 / 2,000" counter that turns red from 1,800 (`attachCounter` in `design/concepts/_review/sidebar.js`); a
refused post keeps the text and shows the Worker's `error` (else "Couldn't send your comment. Please try again.")
in a `role="alert"` line (`postError`, `showError`; textContent only). Every overlay button (panel, pin composer and viewer, the mockups' `inject.js`) uses `BUTTON_PRIMARY`/`BUTTON_SECONDARY`/`BUTTON_ICON` from `sidebar.js` (44px tall, purple); the password screen has its own 44px field and button and hides "Incorrect password." on the next keystroke (2026-12-02). The answers form has no maxlength (20,000).
The booking form is hidden on the site (`BOOKING_FORM_ENABLED = false` in
`src/lib/cta.ts`, owner 2026-11-07, N-24): "Book" links go to the contact page's
Call section and the form's tests skip. Since 2026-12-02 the form and its script live in
`src/features/contact/BookingForm.astro` (script `booking.js`), rendered by the contact page only when the flag
is on, so the live build carries no form, no booking script and no Worker URL (`launch.spec.ts` checks it;
`draft-guard.mjs` fails on any mention of the Worker host). Turning booking on also means re-allowing
`<Worker>/booking` in `draft-guard.mjs`. Turn it back on only once requests reach
the office. `/booking` is also off in the Worker: unless `BOOKING_ENABLED = "true"`
(a `[vars]` entry in `wrangler.toml`) it returns 410 and stores nothing (2026-11-18).
When it was on, nothing read `/booking` back: requests sat in KV, the office never saw
them, and no alert went out. Before launch they must reach the office
through a service covered by a BAA (the practice has to name it; question 2
in the private page's `src/email.ts`), and the notices must describe the
form again: they were rewritten for call-only booking (N-24, 2026-11-18), the
form wording is in git history, and the privacy notice must name that service.
Deploying it (`npx wrangler deploy`) and pushing to a deploy branch are
production actions: ask first.

Working through the owner's feedback: read each thread with
`curl -G <Worker>/comments --data-urlencode concept=C-site --data-urlencode page=<lang>[/<path>]`
(39 pages; curl is not subject to the CORS limit). The Worker has no
delete route, so a thread is cleared by deleting its KV key from
`workers/comments/`: `npx wrangler kv key delete "C-site:<page>"
--namespace-id <id in wrangler.toml> --remote`. A pin left on one
language usually means all three.

Draft pages (2026-11-30): nine review-only pages live on the review copy at their real URLs, `/en/<slug>/` (`src/pages/en/[draft].astro`), English only, laid out as they would be live, plus `/en/questions/` (the questions page: every page with its Google title and description, questions Q1–Q26, documents; since 2026-12-02 also Q80, a question about live wording: a question may carry `live` (`[{href, label}]`, live pages only, checked by `validateDrafts`) instead of being on a draft page, and the list shows "About the live site: …" links; the live page itself gets no highlight and the live build stays identical). Copy is in `src/content/drafts/en.json`; questions are tracked in `docs/copy-review.md`. Each `[PRACTICE: Qn]`/`[ATTORNEY: Qn]` marker renders as a "to confirm" link (pale butter wash, 2px dotted #8B6508 underline since 2026-12-02; `Marked.astro`) to `/en/questions/#Qn` (`data-draft-gap`). Dr. Woo answers on `/en/questions/` itself: each practice question has an answer box (drafts in his browser's localStorage), and "Send answers" posts each new or edited answer to the comments Worker as its own comment in the thread `C-site:en/questions/answers`, text `Qn · <topic>` (plus ` (updated)` on a re-send), a newline, then the answer; the newest per question wins. Read them with `curl -G <Worker>/comments --data-urlencode concept=C-site --data-urlencode page=en/questions/answers`. The form's script (`src/features/drafts/answers-client.ts`, pure helpers in `src/lib/answers.ts`, Worker origin in `src/lib/review-api.ts`) sits behind `import.meta.env.REVIEW_COPY` (`astro.config.mjs`), because Astro bundles a page's script even when the page has no production routes; `draft-guard.mjs` fails the deploy if `en/questions/answers` appears anywhere in `dist/`. The pages are not in `PAGES`; `validateDrafts` fails if a slug (or `questions`) would land on a live page's URL. On the review copy the header and footer menus add the draft pages (English only; see "Site navigation" below). `draftNav` (all nine pages, for the Review tab) and `draftLocationHref` (footer location headings) in `src/lib/drafts.ts` are empty unless `REVIEW`. `scripts/draft-guard.mjs`, run from the production branch of `scripts/assemble.sh`, fails the deploy if `dist/` has any draft slug page (slugs read from `en.json`) or `/en/questions/`, a link or sitemap entry for them, any `data-draft-gap`, or a raw `[PRACTICE:`/`[ATTORNEY:` marker. Going live is a normal page addition: add it to `PAGES`, write the copy in all three `src/content/copy/*.json` files (replacing any `copyKey`/`copyKeys` references with the live strings and removing the page's `[PRACTICE: Qn]`/`[ATTORNEY: Qn]` markers), run `npm run fonts`, delete the draft entry from `en.json`, delete from `en.json` every question no remaining draft page uses (otherwise `validateDrafts` fails with "used by no page"), and tick the page's Q items in `docs/copy-review.md`. Draft validation runs in `npm run test:unit`, which CI runs before every deploy, so a broken draft edit blocks live deploys until it is fixed.

Multiple-choice answers (2026-12-08, review copy only, PR `review/answer-choices`): owner direction, "make it much easier: multiple choice and recommended, and why, plus a fill-in". A question in `src/content/drafts/en.json` may carry `choices` (groups `{ask, options: [{label, recommended?}], why?}`) and `notePrompt`; `Questions.astro` renders each group as a fieldset of 44px radio rows above the answer box, the recommended option tagged "Recommended" with "Why we recommend it: …" (`aria-describedby`), a "Clear this choice" button, and the box relabelled "Something else, or more detail (optional)" (or `notePrompt`). The answer is still ONE text, `composeAnswer` in `src/lib/answers.ts`: one `<ask> → <label>` line per picked group, then the note; `splitAnswer` restores it (unknown lines go to the note, so older typed answers survive), so the Worker, `parseAnswered`, counts and approvals are unchanged. `validateChoices` (in `validateDrafts`): practice questions only, 2–6 options, at most one recommended per group and then a `why`, no "→" or line breaks in asks/labels. A group with `"multi": true` is pick-all-that-apply (checkboxes, "Pick all that apply.", no recommended option; Q11's payment methods and Q23's options): each ticked label is its own `<ask> → <label>` line, read back in option order. The send bar adds "N saved on this device, not sent yet" (`data-answer-bar-unsent`), a send says which questions went ("Sent 2 answers (Q3, Q11)."), and question cards are at most 680px wide (2026-12-08, PR `review/questions-polish`). Rule: recommend only what the site should SAY (wording, whether to publish something); never recommend a fact only the practice knows (a price, a plan, a time): those groups list options with no recommendation. All 56 practice questions have choices (the 12 "Start here" in #87, the other 44 in PR `review/questions-choices-44`); when a group asks him to confirm text we wrote, its ask ends "(the text is under “Read the full question”)", and a choice between wordings puts both wordings in the labels, since the long text is folded. Phone speed-ups (2026-12-08, PR `review/questions-phone-speed`): on a question with choices the long text, "For now" and "Asked on" fold into a `<details>` "Read the full question" under a bold `Qn. Topic` heading; every practice question is a card (`.c-q-card`, divider, no list number) with a green "✓ Answered" chip (`data-answer-chip`) once sent; a picked row gets a pale navy fill (#E3E9F5); and the page replaces the site's sticky Call bar (`[data-sticky-bar]` hidden by an `is:inline` style on this page only) with a fixed send bar (`data-answer-bar`, a third `data-answer-panel`): "N of 12 “Start here” answered" until those are done, then "N of 56 answered", plus "Send answers". The answer form's choice and card CSS is an `is:inline` string (`src/features/drafts/answers-css.ts`) rendered only with the form, not a scoped `<style>`: once a scoped style passes Astro's 4 KB inline limit it is written to `_astro/` in the live build although no live page renders it (it reached 4,693 bytes on 2026-12-08 and broke the byte-identical live build; CI did not notice). `draft-guard.mjs` now fails the deploy on `.c-answer-box`, `.c-answer-status`, `.c-choice*`, `.c-q-chip` or `.c-q-card` anywhere in `dist/`.

"Start here" (2026-12-03, review copy only): `startHere` in `src/content/drafts/en.json` lists the practice questions Dr. Woo should answer first, in order (Q13, Q14, Q3, Q4, Q10–Q12, Q7–Q9, Q25, Q26, picked from the Google listing's search terms: optometrist / eye doctor in Alhambra, Ortho-K lenses, cost and insurance). `startHere()` in `src/lib/drafts.ts` returns them and the draft pages (not guides) whose questions are all listed: Alhambra, cost and insurance, first visit, lens care, in the order they are cleared, each page's questions shown once ("Also needs Q3, above."). `/en/questions/` shows them as a "Start here: 12 questions" callout (`#start-here`) in place of "Most important"; since 2026-12-08 (PR `review/start-here-choices`) the twelve are answered in the callout itself, each page a white panel "For the page “<title>”" (plain text, no link, so a tap can't leave a half-filled form) with its question cards and choices, numbered 1–12 in the order shown with the registry id small after (`numbers` prop, `.c-q-ref`; "Also needs question 3, above."), the reassurance ("send a few now… change it and press Send again") in the callout's intro, and on phones (≤640px) no yellow border or side padding (design review, PR `review/start-here-polish`); "Read the full question" is drawn as a chevron button on every card, and "All questions" leaves them out (each answer box exists once on the page; the form's inline style renders once, `css` prop on `Questions.astro`) (`mostImportant`, now the fallback when `startHere` is empty). The Review tab's "Next for you:" line says "answer the 12 “Start here” questions" (→ `/en/questions/#start-here`) until they are answered, then counts the rest (`nextForYou(unanswered, unapproved, startLeft)`). `validateDrafts` fails on an unknown, attorney or repeated id, or a list that clears no page. To change the order, edit `startHere`.

Eye care guides (2026-12-01): two short guides a month (24 drafted, eight per track, planned January to December 2027), each reviewed by Dr. Woo, on the review copy only until approved, built on the draft-pages system, in English, Traditional and Simplified Chinese (the only drafts with Chinese). A guide is a draft entry in `src/content/drafts/en.json` with `"batch": 3`, `"guide": true`, a `"track"` (`ortho-k`, `children` or `family`) and a `"plannedDate"` (ISO). `src/content/drafts/zh-hant.json` and `zh-hans.json` (`{"guides": [...]}`) hold one entry per guide, same slug, with only the words readers see (title, metaTitle, description, lead, byline, sections); track, plannedDate, questions, summary and check come from the English (`guideIn`). `validateDrafts` checks that every guide has both translations with the same sections, block kinds, item counts and markers in the same order, links only to that language's live pages (`/<lang>/...`, `/<lang>/contact/#call`), and no markers in title/metaTitle/description/lead. Family eye health covers only what the practice treats (eye-surface problems such as dry eye, adult eye exams, Ortho-K at the live site's ages), not general optometry. Routes: `src/pages/[lang]/guides/[...guide].astro` (`guideStaticPaths`) serves `/<lang>/guides/` (`GuidesIndex.astro`: "Eye care guides" / 護眼指南 / 护眼指南, grouped by track in `GUIDE_TRACKS` order, each track in plannedDate order, tracks with no guide left out: no placeholder copy) and `/<lang>/guides/<slug>/` (`DraftPageView` with `lang`). Every guide page and index entry shows the approval status banner (`StatusBanner.astro`, see "Approvals" below; it replaced `GuideStatus.astro` on 2026-12-02) with the planned date, "Planned for January 5, 2027" (zh-hant 預計發布：2027年1月5日; zh-hans 预计发布：2027年1月5日; `plannedLabel`); the banner's state words are English in every language (they are for Dr. Woo). `GUIDE_WORDS.status` (the old Chinese label) stays only for `draft-guard.mjs`. On Chinese guides the "to confirm" highlight reads 待確認 / 待确认 and links to the English questions page. The language switcher on guide pages links the same guide in each language (`langPaths` prop through `BaseLayout`, `SiteHeader`, `SiteFooter` to `LanguageSwitcher`; unset on every live page). A guide's `byline` ("Reviewed by Dr. Paul T. Woo, Optometrist, on [PRACTICE: Q27]"; Chinese 由胡醫師（Dr. Paul T. Woo, Optometrist）審閱，審閱日期：[PRACTICE: Q27] / 由胡医生（…）审阅，审阅日期：[PRACTICE: Q27], the same in every guide) may hold markers, and every guide's `questions` includes Q27; a `links` block links live pages only. The Review tab has an "Eye care guides" row; the review footer's For parents column links the index on English pages and the Chinese index on Chinese pages; guides are not in "New pages". The questions page shows them under "Eye care guides". `scripts/draft-guard.mjs` reserves `guides` under `/en/`, `/zh-hant/` and `/zh-hans/`, so the production deploy fails on any guide page, index, link or sitemap entry. Chinese guide text goes only into the review font subset (see "Chinese font"); the guides' Chinese UI words are in `src/content/drafts/guide-words.json`. To add a guide: append the English entry and both translations, turn every fact not already on the live site into a `[PRACTICE: Qn]` question (also in `docs/copy-review.md`), no new claims and no "most"/"best" (the copy-rule test fails on them), `npm run fonts`, then `npm run test:unit` and `npm run test:deploy`. Going live needs a live guides route and index first (not built yet).

Site navigation (review copy 2026-12-01, `docs/copy-review.md` N-30; live on every page since the owner approved it on the review copy, PR `site/new-nav-live`): `src/components/SiteHeader.astro` and `SiteFooter.astro` (CSS: the `.c-sn` header block, `.c-sn-bar` sticky bar and `.c-rf` footer block in `src/styles/site.css`). Menu contents come from `navGroups`/`footerColumns` in `src/lib/nav.ts` (pure; unit-tested), called with `review = REVIEW`: five groups (Ortho-K, Eye care, Learn, About us, Locations); draft pages join the English menus only, the guides and the glossary every language, all on the review copy only; a group with no items disappears and a group with one item renders as a plain link (`soloLabel`: the group name, except Locations, which says "Contact"). Live result, every language: Ortho-K (plain link to How it works), Eye care ▾ (Children's eye exams, Eye surface therapy), About us ▾ (Dr. Woo, Stories, Community), Contact (plain link); the footer's second column is titled "About us" live and "Learn and about us" on the review copy (`learnTitle`). Labels: live ones in `src/content/nav.json`, review-only ones (Learn, draft/guide/glossary items, glossary pop-up words) in `src/content/review/nav.json`, merged by `WORDS` in `nav.ts`; keep review-only words out of `src/content/nav.json` or they land in the live font subset (`nav.test.mjs` checks the split). Desktop groups are disclosure buttons (`aria-expanded`, one open at a time, Escape closes and returns focus, focus-out closes, ArrowDown/ArrowUp open and move through the links; on a mouse, `(hover: hover) and (pointer: fine)`, hovering opens a group and leaving closes it after 150ms, a click on a hover-opened group keeps it open, and a `.c-sn-drop::before` bridge covers the gap; 2026-12-02); phones get the groups as `<details>` sections in the Menu sheet. The header, footer and sticky bar button is "Book: call (626) 282-5388" (`callToBook` in `src/lib/cta.ts`, `tel:+16262825388`); the sticky bar is that button plus Locations → `/<lang>/contact/#locations`. The hero, booking band and doctor card use `callToBook` too, live and on the review copy (2026-12-02, `launch.spec.ts` checks that body booking buttons dial and none says "Book a consultation"). The header logo: the old-site PNG live (200px, 150px below 1024px), option B on the review copy (`.c-proposal-logo`, 224px/168px). `launch.spec.ts` checks the live header, phone menu and footer in all three languages.

Eye care terms (2026-12-01, N-31): `src/content/review/glossary.json` (36 terms, Claude's draft; `meta.matchRules.exclude`, per-term `matches` per language, `note` for Dr. Woo) and `src/lib/glossary.ts` (`validateGlossary`, `termMatcher`: one regex per language, longest string first, English whole words ignoring case, Chinese substrings, exclude strings consume their text so 角膜 never fires inside 角膜塑型, first occurrence per term per page). Page: `src/pages/[lang]/eye-care-terms.astro` (review only) → `src/features/glossary/GlossaryPage.astro` (sorted A–Z / stroke / pinyin, an anchor per term, `data-no-terms`). Pop-ups: `GlossaryTerms.astro` (rendered by `BaseLayout` only when `REVIEW`) imports `glossary-client.ts` behind `import.meta.env.REVIEW_COPY`; it wraps the first use of each term in `main` in a `button.c-term` (dotted underline) that opens a floating definition with a "More" link to `/<lang>/eye-care-terms/#<id>`; it skips headings, nav, header, footer, links, buttons, patient reviews (`.c-review`), the guide byline, the notices (`.c-legal`) and the glossary page. Notes for Dr. Woo show only on the questions page ("Eye care terms: notes for Dr. Woo", with atropine and hyperopic reserve marked as needing his approval, `NEEDS_APPROVAL`) and the Review tab links the glossary. `draft-guard.mjs` fails the production deploy on `/<lang>/eye-care-terms/` (page, link, sitemap), `data-glossary`, `c-term-pop` or a `glossary-client` file. Going live waits on Dr. Woo approving the terms.

Review-copy proposals (2026-11-30): changes the owner should see in place before they go live, on the review copy only. Copy is in `src/content/proposals/en.json` (English only, so it sits outside the locale-parity copy files): the proposed Home hero and intro, shown on the review copy's `/en/` only (`heroProposal(REVIEW && lang === 'en')` in `src/lib/proposals.ts`; the Chinese pages and production keep `home.*`), with the trust chip reduced to "Dr. Paul T. Woo, Optometrist" (no "Over 30 years", which the owner's side objected to in the hero) and drawn as plain text like the live one (#73's `.c-trust-chip` rule in `site.css` covers both; `deploy.spec.ts` checks it), and the logo options page `/en/logo-options/` (`src/pages/en/logo-options/[...view].astro`, no production route, not in `PAGES` or the sitemap, linked from the Review tab via `proposalNav`). The three logos (`assets/client/logo-option-{a,b,c}.svg`, in `art.json` with `"proposal": true`) are SVG built from the practice's own artwork: the eye mark and 1234 traced from `1234orthok-com-051.png`, the Chinese line traced from the sign badge, ORTHO/-K/VISION CARE as live text in embedded font subsets. Pages reach them only through `proposalLogo()` imported as `@proposal-art`, which `astro.config.mjs` points at `src/lib/proposal-art.ts` in the review build and at the empty `proposal-art.off.ts` in the live build, because Vite emits every file an eager glob matches even if nothing renders it (that is why `logo-sign.webp` is in the live `dist/_astro/` while no page loads it). `SiteHeader` shows option B in place of the 051 logo when `REVIEW` (`.c-proposal-logo` in `site.css` sizes it; the live build has no proposal logo). `scripts/draft-guard.mjs` also fails the production deploy on the logo page, a link or sitemap entry for it, any `logo-option-*` file or reference, or any proposal string of 16+ characters (raw or HTML-escaped). Check a proposal change by diffing the production `dist/` against `main`'s: it must be identical.
Proposal marking (2026-12-02, replaces the purple line and the drawing chip): a proposed area is drawn exactly as it would look live, plus a 2px dashed frame (#1F1F1F; white on `.c-night`) and one yellow tag, "PROPOSAL" (#FFD60A, black text, 1px black border, square corners, 12px bold; "提案" on Chinese pages: the header logo and guide drawings), one per area, never one per piece: the header logo (option B), the proposed hero and the proposed intro on `/en/`, every proposed passage (neighbouring passages and lists share one area), each guide/draft proposed drawing, and each option's large view on `/en/logo-options/`. Proposed links (the review-only footer links: the English Locations headings and the VIPOK link) end in an 8px yellow square instead, left out in display text of 20px or more. Proposed-wording frames are pulled in to stay at least 8px inside the screen (`--c-proposal-l/-r`, set by the `ProposedMarks.astro` script; 2026-12-02). The Review tab has a one-line key for the square. Each area or link carries a visually hidden label ("Proposed wording:", "(proposed logo)", "Proposed drawing", "(proposed link)"). Markup: `ProposalTag.astro` (server-rendered areas) and the script in `ProposedMarks.astro` (passages); the CSS is an `is:inline` style in `ProposedMarks.astro`, rendered by `BaseLayout` on every review page, never bundled. Keep the marking distinct from the site's rounded buttons, the purple Feedback tab, the green Review tab and the "to confirm" highlight. `draft-guard.mjs` fails the production deploy on `c-proposal-tag|frame|area|square|sr` and `data-proposal-tag|frame|area|link|run|member` (`c-proposal-logo` stays allowed: the live stylesheet sizes the header logo with it). Going live: hero — move the approved wording into `home.*` in all three `src/content/copy/*.json` (Chinese drafted after approval; `npm run fonts`), delete `hero` from `proposals/en.json` and the `heroProposal` call; logo — copy the chosen SVG's use into `SiteHeader` for everyone (through a non-proposal catalog entry, drop `"proposal"`), update the structured-data `logo`, the header CLAUDE.md rule and `launch.spec.ts`, then delete the logo page, the other options and their guard entries.

Footer (`SiteFooter.astro`, the new navigation's footer, live since the owner approved it; see "Site navigation"). Four columns (`[data-rf-col]` brand/visit/care/learn), then the legal row: brand (name, Chinese name, both phones labeled, the call-to-book button, language switcher); Locations (Alhambra address and hours, the one `[data-hours]`, directions; Walnut address, "Call (800) 991-8881" (underlined) and directions, never hours); "Ortho-K and eye care"; "About us" ("Learn and about us" on the review copy). On phones (≤767px) the columns stack in that order (contact first), nothing collapses, every link is at least 44px tall and the legal row lists one notice per line (2026-12-02; `launch.spec.ts` checks it at 390). On the review copy only: English pages link the Locations headings to `/en/alhambra/` and `/en/walnut/` (`draftLocationHref`), and the second column adds `vipokLink(REVIEW)`, "VIPOK lenses ↗" to vipok.com. The VIPOK link must stay review-only: it waits on the attorney (N-7, N-28), and `draft-guard.mjs` fails the production deploy on any `vipok.com`. `ReviewTab.astro` (rendered by `BaseLayout` only when `REVIEW`) is a green vertical "Review" tab on the right edge ending 120px above the centre line (both tabs sized like the karmart review tab since 2026-12-01: 19px bold, 26px × 15px padding, 15px and 16px × 9px at ≤640px; the Feedback tab's size is a stylesheet `site-review.js` injects; at ≤640px the review copy pads `main` and footer `.ui-wrap` 36px on the right so no text runs under the tabs, 2026-12-02), so it clears the overlay's purple "Feedback" tab (centred, `site-review.js`) and the mobile sticky bar; it opens a non-modal dialog "For Dr. Woo to review" (questions page with "N of 56 answered", logo options, the Home hero proposal, the nine draft pages in a `<details>`), items from `reviewTabItems()` in `src/lib/review-links.ts`. Its first line under the title is "Next for you:" from live data (`nextForYou` in `src/lib/review-next.ts`, 2026-12-02): "answer N questions" (a link to the questions page) while any of Dr. Woo's questions is open, else "approve N pages" (draft pages and guides not yet approved), else "Nothing waiting — thank you."; hidden if the Worker can't be read. The answered count and that line both count James's answered marks (`GET /approvals`). While the list runs past the panel's bottom a fade with "More below ↓" (`.c-rt-more`, `aria-hidden`, decorative) is pinned to its bottom edge; the script drops `data-rt-more` at the end. On phones the panel still stops above the sticky bar (`--rt-bar-space`, #78). Its script (`src/features/review/review-tab-client.ts`) is imported behind `import.meta.env.REVIEW_COPY`. Its CSS is an `is:inline` `<style>` rendered only on the review copy, because a scoped `<style>` is bundled into the live stylesheet whether or not the component renders. `draft-guard.mjs` also fails on `data-review-tab`, the panel title or the tab's script. While the Feedback sidebar is open, `site-review.js` sets `data-review-feedback-open` on `<html>` and the Review tab moves to the sidebar's left edge (raised above it); opening the Review panel dispatches `review-tab:open`, which closes the sidebar, and the panel's click-outside close handles the other direction (2026-12-02; `deploy.spec.ts` checks both at 1280 and 390).

`main` is production: a merge deploys 1234orthok.com, so new work goes on a
branch and a PR into `main`.

A separate private Worker (private repo `thirstypig/1234-patient-photos`,
server-side password) holds what stays off this repo: the Admin section
with the pre-launch email to the practice (`src/email.ts`, Copy buttons),
the attorney-review packet and checklist, the release forms, and the
unlicensed stock images and other organizations' logos. Since 2026-09-30
every patient and event photo and every review is on the public site, so
the private page no longer lists them. Deploying it is a production
action: ask first.

Moving patient photos or reviews into this repo, or publishing them,
trips Claude Code's auto-mode classifier even with the owner's go-ahead.
Settle how that step will be approved (`/permissions`, or the user runs
it) before starting, not halfway through. On 2026-10-10 (P-27) it
blocked `git commit` and `gh pr create` but not `git push`: give the user
those two commands to run with `!`.

The only long-lived branch is `main` (`site/concept-c` was deleted
2026-11-06). The auto-mode classifier blocks `git push --delete`: the user
runs it with `!`. Since 2026-10-28 it also blocks `gh pr merge` into `main`
("Production Deploy"), even when the user said to merge: open the PR, then
give the user `! gh pr merge <n> --merge --delete-branch`, and check the
deploy run after.
Stacked PRs: merging the bottom one with `--delete-branch` closes the PR
stacked on it, and a closed PR can't be retargeted; open a new PR from
the same branch.

Search basics (2026-12-01): every live page passes `title` and `description` (`meta.*`, `metaDesc.*` in all three copy files, the five notices included; notice titles end in `BRAND[lang]` from `src/lib/brand.ts`) to `BaseLayout`, which also writes an `x-default` hreflang (the English page), which also writes Open Graph and Twitter tags (`og:image` is `public/og/share.png`, the 051 logo on white, 1200×630). The practice graph (Organization, both Optometrist locations, Dr. Woo) is on Home and Contact; About has Dr. Woo. `StructuredData` adds a `BreadcrumbList` (`buildBreadcrumbs` in `src/lib/structured-data.ts`) on every live page except Home and the notices, not on draft pages. Titles lead with what parents search for, then " · " and the name; English descriptions stay 70–170 characters. `launch.spec.ts` checks every page (`PAGES` × `LOCALES`) for a unique title, a description, the preview tags and breadcrumbs: a new page needs its `meta.*` and `metaDesc.*` keys.

SEO plan page (2026-12-01, review copy only): `/_review/seo-plan.html`, "SEO plan and next steps" for Dr. Woo, first item in the Review tab (`SEO_PLAN_PATH` in `src/lib/review-links.ts`). `scripts/sync-review.mjs` (prebuild/predev) writes it from `scripts/review/seo-plan.mjs` on every build, so its 2027 guide calendar always matches the guides in `src/content/drafts/en.json`; the file is git-ignored like the rest of `public/_review/`. It loads the review gate, is `noindex`, names Dr. Woo and James only (never Elaine) and carries no attorney notes. Edit its wording in `seo-plan.mjs`. The live build deletes `dist/_review`, and `draft-guard.mjs` fails on the file or any link to `/_review/seo-plan`.

Draft and guide pictures (2026-12-01, review copy only). Every guide's "Reviewed by" line shows Dr. Woo's portrait (`1234orthok-com-003.jpg`, 56px round) in all three languages (`DraftPageView`). A draft entry's optional `images` (in `src/content/drafts/en.json`) are shown after the lead by `DraftFigures.astro`: `src` is `legacy:<file>` (approved old-site photo, `legacyImage()`), `art:<file>` (the practice's poster or flyer art, `clientArt()`) or `proposal:<file>` (a proposed drawing, `assets/client/guide-art-*.svg`, `"proposal": true` in `art.json`, reached only through `@proposal-art`'s `proposalArt()`, marked as a proposal: dashed frame and a PROPOSAL / 提案 tag, with a visually hidden "Proposed drawing" / 插圖提案 / 插图提案 caption); alt is `altKey` (a live copy key, read per language) or `alt` per language; `langs` limits a picture to some languages. `validateDrafts` rejects patient photos, unapproved legacy images, wrong source kinds, missing alt in any shown language, and a proposed drawing whose page's `check` line doesn't ask Dr. Woo to approve it ("Proposed drawing: …"). The 20 drawings were drawn by Claude in the amblyopia poster's style (generator kept outside the repo); `draft-guard.mjs` fails the production deploy on any `guide-art-*` file or reference (same rule as `logo-option-*`). Going live: a drawing Dr. Woo approves loses `"proposal": true`, moves to a normal art loader, and its guard entry goes; one he rejects is deleted with its `images` entry.

Reading level (2026-12-01, owner target grade 8): `node scripts/readability.mjs` prints a Flesch-Kincaid grade per live page, draft page and guide (heuristic syllables, ±1). Drafts and guides are written at grade 8 or lower. Live English copy above that gets proposed rewrites on the review copy only: `src/content/proposals/en.json` `copy` (copy key → proposed text, applied by `makeT` when `REVIEW` and English) and `oldPages` (an Eye Exams / Eye Surface block's live text → proposed text, applied by `oldPageText` in `src/features/old-page/Page.astro`). `ProposedMarks.astro` (review copy, English) marks each proposed passage as a proposal (see "Proposal marking" below; neighbouring passages share one area), and the Review tab's "Proposed simpler wording" item counts them. Never propose changes to `claims.*`, the Home hero (it has its own proposal), Dr. Woo's bio line about myopia, the Eye Surface statistics, the notices or patient reviews; `src/lib/proposals.test.mjs` also requires each rewrite to score lower than its original. `draft-guard.mjs` already fails production on any proposal string of 16+ characters. Going live: move the approved text into the copy files (and old-pages.json), translate if the Chinese should follow, delete the entry.

Approvals (2026-12-02, review copy only, PR `review/approvals`). Every draft page and guide shows `src/features/drafts/StatusBanner.astro` under its title: "Not published — needs review" → "✓ Approved — OK to post" + "by Dr. Woo, <date>" → "✓ Posted (<date>)" (`bannerText` in `src/lib/approvals.ts`), the guide's planned date, one "Approve for publishing" button per name in `src/content/review/approvers.json` (`["Dr. Woo"]`, exact spelling), disabled with "Answer N questions to approve" (`leftLabel`) until every question in the page's `questions` is answered, with a "Still to answer" list of full-width rows at least 44px tall, "Question 4: <topic> →" (topic from the registry, `questionRowLabel`) linking to `/en/questions/#Q4`, at most six, then "+N more on the questions page" (`todoView`, `moreLabel`; 2026-12-02, they were "Q4" boxes that wrapped under the phone call bar); on phones the banner CSS sets `scroll-padding-bottom`/`scroll-margin-bottom` 104px so rows scrolled or focused into view stop above the sticky bar, and it must contain no percent sign (the style sits in `main`, which the draft pages' banned-claims test reads), then an inline confirm step (Yes, approve / Cancel; no alert/confirm/prompt; textContent only) that says an approval is not a signature. Answered = an answer in the thread `C-site:en/questions/answers` (`parseAnswered`) or a mark James adds for email/phone answers. One approval covers a guide's English and both Chinese versions (key `guide:<slug>`). The guides index shows a compact banner per guide (state + date, no button); the Review tab shows "X of 33 approved" and a ✓ beside each approved page in "New pages" and "Each guide"; the feedback log (`comments.html`, `approvalRows` in `log-model.js`) has an Approvals section. Script: `src/features/drafts/approvals-client.ts` (behind `import.meta.env.REVIEW_COPY`); the banner CSS is an `is:inline` string (`status-banner-css.ts`) because a scoped `<style>` on a component with a `<script>` is emitted into the live `_astro/` even though no live page renders it (that broke the byte-identical live build once). If the Worker can't be reached the banner says so and the button stays disabled. Registry: `src/content/review/registry.json` is generated by `node scripts/review/registry.mjs` (also run by `sync-review.mjs` before every build) from `drafts/en.json`, `proposals/en.json` and `review/glossary.json`; it lists the questions and every item with a strict key (`draft:<slug>`, `guide:<slug>`, `proposal:…`, `plan:seo-plan`, `note:eye-care-terms`; only `draft:` and `guide:` are approvable); it is committed because the Worker bundles it, and `scripts/review/registry.test.mjs` fails if it is stale. Worker (`workers/comments/src/approvals.ts`, rules shared from `src/lib/approvals.ts` via `approval-deps.ts`; one KV value `review:approvals` with approvals, answered marks and the last 500 events): `GET /approvals` public; `POST /approvals {item, approver}` needs `Origin` = `ALLOWED_ORIGIN` (403), a known approvable key (400), a listed approver (403), and no unanswered questions (409 with `left`), idempotent (200 `already`); `POST /approvals/undo {item}`, `/approvals/posted {item, date?}` (needs an approval, 409 otherwise) and `/answered {question, note?, undo?}` take the `RESOLVE_TOKEN` Bearer token and ignore Origin; bodies over 2,000 bytes or bad JSON are 400. CLI (token from `REVIEW_RESOLVE_TOKEN` or `~/.config/1234/resolve-token`; never print it): `node scripts/review-comments.mjs approvals | answered Q30 [note] | unanswered Q30 | unapprove draft:faq | posted guide:ortho-k-age [YYYY-MM-DD]`. There is no approve command: only an approver's click approves, and Claude never marks anything approved. `draft-guard.mjs` fails the production deploy on `data-approval`, the banner's state words, "Approve for publishing", `approvals-client`/`StatusBanner` files and any `/approvals` route reference. The approvals only work on staging once the Worker is deployed (`cd workers/comments && npx wrangler deploy`; ask first).

## Tests

- `npm run test:unit`: scripts, i18n parity, image guards
- `npm run test:e2e`: Playwright + axe over all 39 pages. Stop any
  `astro dev` first (`npx astro dev stop`): Playwright reuses whatever is
  on port 4321, and the dev toolbar's shadow DOM adds extra `h1`s that
  fail the one-h1 tests. (serves `dist/`
  via `scripts/serve-dist.mjs`; `astro preview` detaches in Astro 7).
  A rare `page.goto` timeout is Google Fonts, not the site: rerun.
  The full run takes about 11 minutes (`npx playwright test --workers=4`),
  longer than a foreground command may run: start it in the background
  and write the output to a file rather than piping it to `tail`.
  `npx playwright test home inner-pages` (66 tests, about a minute)
  covers page content.
  Includes a no-sideways-scroll check at 390px on every page (long URLs
  in the notices once made them 295px too wide).
  Images lazy-load: a Playwright element screenshot of a long gallery
  shows blank tiles unless you scroll through the page first.
- CI (`deploy-site.yml`, every PR into `main` and every push to it): unit tests, the production assemble (draft
  guard), then the full live Playwright suite (one retry) against that exact `dist/` (`E2E_PREBUILT=1` serves it
  without rebuilding; `E2E_PORT` picks a port); only a push to `main` then deploys that `dist/`. Guard rules added 2026-12-02: any robots meta tag (only the live `404.html` keeps `noindex`),
  any `/_review/` reference, `data-proposed`/`c-proposed`/`proposed-texts`, the proposal marking's classes and attributes (see "Proposal marking"), the guides' status banner (all three
  languages) and the comments Worker host, anywhere (since 2026-12-02 no exception: the hidden booking form's script, which posted to `<Worker>/booking`, is no longer built).
- `bash scripts/prod-diff.sh [ref]`: builds production from `origin/main` (or `ref`) in a clean temp clone and from the working tree, and prints IDENTICAL or the differing files (run it for any review-only change).
- `npm run test:deploy`: the assembled review copy (old concept URLs,
  gate, patient photos 404); the live build is covered by
  `tests/e2e/launch.spec.ts` and `scripts/site-files.test.mjs`
  CI on `main` does not run it, so a live change can break staging unnoticed (#73 broke the phone
  Review panel; #78 fixed it): run it for any change to shared components (header, footer, sticky bar).
- `cd workers/comments && npx vitest run`: Worker

## Status file

STATUS.md is read by Jimmy's claude.ai assistant as the source of truth. Whenever a change affects scope, stack, hosting, URLs, shipped features, open bugs, or next phases, update STATUS.md and its Last updated date in the SAME commit.

Feedback instructions, addressed comments and the feedback log (2026-12-01, review copy only). The purple Feedback sidebar (`public/_review/site-review.js`) opens with a "How to leave feedback" section (a `<details>`, open until the reviewer closes it once; `1234-review-help-closed` in localStorage) that ends with a link to the feedback log, `/_review/comments.html` (`comments-log.js`), which the Review tab also lists ("Feedback log", `FEEDBACK_LOG_PATH` in `src/lib/review-links.ts`). The log reads the Worker's `GET /comments/all?concept=C-site` (every thread, each comment with its `page`) and shows page, comment, date made and status, open first; addressed ones say "Addressed <date>" plus our note. It leaves out Dr. Woo's answers thread (`en/questions/answers`). A comment is addressed when it has `resolvedAt` (and optional `resolvedNote`): the sidebar list, the pins and the tab count hide it (`openComments` in `public/_review/log-model.js`), and the log keeps it. Nothing is ever deleted. To mark one addressed: `node scripts/review-comments.mjs list` to get its page and time, then `node scripts/review-comments.mjs resolve <page> <createdAt> --note "What we changed"` (the token comes from `REVIEW_RESOLVE_TOKEN` if set, else from `~/.config/1234/resolve-token`, outside the repo; never print or commit it) (`reopen` undoes it). That calls `POST /comments/resolve`, which needs the Worker's `RESOLVE_TOKEN` secret as a Bearer token (401 without it, or if the secret is unset) and refuses the answers thread. `scripts/assemble.sh` deletes `dist/_review` from the live build, and `draft-guard.mjs` fails the production deploy on any `_review/` file or any link to `/_review/comments` or `/comments/all`.
