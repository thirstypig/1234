# STATUS — 1234

**Last updated:** 2026-12-02

## One-line description
Website in three languages (EN / 简体 / 繁體) for 1234 Ortho-K Vision Care (legal entity: 1234 Eye Care Clinic & Optometric Center), an optometry practice in Alhambra and Walnut, CA. Built from design Concept C ("Picture Book").

## Scope / positioning
- Replaces the old Web.com site; old URLs redirect to the new pages.
- 13 pages × 3 locales.
- Client copy only and no new claims; image and patient-photo rules are enforced by tests.
- The repo is public.

## Stack & hosting
- Astro 7, Node ≥ 22.12; Playwright + axe tests.
- Live site: GitHub Pages, deployed by `deploy-site.yml` on every push to `main`.
- Review copy: built by the separate repo `thirstypig/1234-review`.
- Cloudflare Worker + KV (`workers/comments/`): review comments; booking route off.
- DNS at Squarespace. Google Analytics 4 on the live site only.

## URLs
- Live: https://www.1234orthok.com
- Review (password-gated): https://1234.pasadenaworks.com

## Shipped (last 60 days)
- Concept C built in three languages; old-site images behind build-time publish guards.
- Patient photos, old-site reviews and approved claims published; owner copy rounds 10-09, 10-27, 11-07.
- Amblyopia poster, treatment steps, aftercare flyer, 404 page.
- Launched 2026-11-04; www became the main address; GA4 added.
- Language audit; self-hosted Chinese font subset; Walnut call-only; booking form hidden; notices rewritten for phone-only booking; booking endpoint off (N-24, #37–#40).
- Attorney PDFs rebuilt with the new name and uploaded to R2; private Worker redeployed, its checklist quoting the live Home wording (2026-11-30).
- New practice name on all pages and notices (#42).
- Structured data (JSON-LD, #45): Home gets an Organization, two Optometrist locations and Dr. Woo; About gets Dr. Woo. Only facts already on the site; no ratings or price range (Alhambra's hours added 2026-11-30).
- Public name back to the DBA "1234 Ortho-K Vision Care"; notices and structured data `legalName` carry the legal name (2026-11-30).
- Header logo is the old-site PNG again (about 200px wide, 150px on phones) after a one-day trial of a circular badge cut from the sign photo (#49, dropped); nav links keep #49's larger size; location cards stay text only; structured-data `logo` is the PNG again; `assets/client/logo-sign.webp` kept in the repo for rework on the review copy (2026-11-30, N-26 withdrawn).
- Alhambra opening hours on Contact, the location cards, every footer and the structured data, in all three languages; Walnut shows none (2026-11-30, N-25).
- Search basics (2026-12-01, PR `site/seo-meta`): every page has a search-friendly title and a description in all three languages (the notices keep plain titles), link-preview tags with a share image (`public/og/share.png`, the header logo on white), and breadcrumbs in the structured data on inner pages. A test fails if a live page loses its title, description or preview tags. Round 2: descriptions and Chinese-name titles on the five notices, an x-default language link, and the practice's structured data on Contact too.
- New navigation live (2026-12-01, PR `site/new-nav-live`; owner approved it on the review copy, N-30): every live page in all three languages has the new header (phone in the top bar; Ortho-K, Eye care ▾ (Children's eye exams, Eye surface therapy), About us ▾ (Dr. Woo, Stories, Community), Contact; one "Book: call (626) 282-5388" button), the phone menu in sections, the new footer (brand with labeled phones, both locations with directions, "Ortho-K and eye care" and "About us" link columns, the five notices) and a phone sticky bar of "Book: call" plus Locations. The hero, booking band and doctor card keep "Book a consultation" (their call-to-book version stays on the review copy). Learn (parent questions, guides, eye care terms), the draft pages and the VIPOK link stay review-only; the production deploy fails if any leaks.
- One booking style (2026-12-02, PR `site/call-to-book-buttons`): the Home hero, the doctor card and the booking band at the bottom of every page now use the same "Book: call (626) 282-5388" button as the header, footer and sticky bar, dialing the Alhambra office, in all three languages (it was "Book a consultation" → the contact page, plus a "Call to book" button for the toll-free number). The Contact page's title and the booking band's heading still say "Book a consultation".

## In progress
- Review copy: the "Eye care terms" glossary with tap-to-define underlines (36 terms, three languages; N-31) waits on Dr. Woo (he must approve the terms, atropine and hyperopic reserve especially); until then it, the Learn menu and its links stay review-only. The new navigation itself is live (see Shipped).
- Most `docs/copy-review.md` items await practice or attorney sign-off; the site launched with Claude-drafted notices, Chinese copy and FAQ answer (N-18).
- Nine draft pages (parent questions, first visit, cost and insurance, both clinics, Dr. Woo, nearsightedness, Ortho-K options, lens care) are on the review copy at their real URLs (`/en/faq/`, `/en/alhambra/`, …) and in its menu, looking as they would live, with yellow "to confirm" highlights linking to `/en/questions/`. They await practice and attorney answers to Q1–Q26 (`docs/copy-review.md`). Not on the live site. Answer form (PR `review/answer-form`, awaiting merge): Dr. Woo answers his questions (55 with the eye care guides) in boxes on `/en/questions/`; drafts save in his browser and "Send answers" posts them to the comments Worker (thread `C-site:en/questions/answers`), with an "N of 24 answered" count. No Worker change.

- Review-copy proposals (PR #51, merged; nothing changes on the live site): on the review copy's `/en/` only, a plainer Home hero and intro for Dr. Woo to approve (no "slows/stops the prescription", "30 years" or "best option" wording in them; N-27); three logo options built from the practice's own sign and logo on `/en/logo-options/` (light badge, horizontal lockup, wordmark), with option B in the review copy's header. Copy in `src/content/proposals/en.json`; the production deploy fails if any proposal string, logo file or the logo page leaks.
- Review-copy footer and Review tab (PR `review/footer-and-review-tab`, awaiting merge; the live site is unchanged, its build output byte-identical): a calmer four-column footer (brand with phones, Book and language; Visit; For parents; Practice) on every review page in all three languages, without the old "Learn more" row, for Dr. Woo to approve (N-28; Chinese headings N-29). Its "VIPOK lenses ↗" link stays review-only until the attorney answers N-7. The review copy's menus now look like production plus "FAQ"; a green "Review" tab next to "Feedback" lists what Dr. Woo has to review (questions with an answered count, logo options, the new Home wording, the nine new pages). The production deploy fails if the new footer, the VIPOK link or the tab leaks.

- Eye care guides (PR #57, `review/parent-guides`; review copy only, live site unchanged: the review copy has its own Chinese font subset): 24 guides drafted, two a month from January 5 to December 21, 2027, eight per track (Ortho-K, Children's vision, Family eye health), each in English, Traditional and Simplified Chinese, at `/<lang>/guides/<slug>/`, listed on `/<lang>/guides/` by track in planned-date order, each marked "Draft · not published yet · up for review" with its planned date and "to confirm" highlights. Questions for Dr. Woo: Q27–Q29, Q30–Q40, Q50–Q57, Q70–Q79 (Q58 and Q72 merged into Q38). The green Review and purple Feedback tabs are larger (karmart size). The production deploy fails if any guide, index or the review font leaks. Copy and SEO pass (2026-12-01, PR `review/copy-ready-seo`): every draft page and guide reads as final public copy, with notes for Dr. Woo moved to each page's check line; search-first Google titles and descriptions; links from the nine draft pages to related live pages.

- Review copy upkeep (2026-12-02, PR `review/gate-cache-tabs`; live site unchanged): same staging password, but the repo now keeps only its hash and the gate says it is a courtesy screen to keep drafts out of search, not security; review scripts carry a `?v=<commit>` stamp so reviewers always get the latest after a deploy; the green Review tab moves beside the open Feedback sidebar so both tabs stay reachable.
- SEO plan page for Dr. Woo on the review copy (PR `review/seo-plan-page`): "SEO plan and next steps" at `/_review/seo-plan.html`, first in the Review tab: what's live, the content gaps, why eye care guides, the four phases, the 2027 guide calendar (generated from the drafts file), and what we need from Dr. Woo. The questions page no longer names Elaine.

- Pictures on the review copy's draft pages and guides (2026-12-01): Dr. Woo's portrait beside every guide's review line; the practice's poster drawings, aftercare flyer, exam-room, team and front-desk photos where they fit; and 20 new drawings in the poster's style, marked "Proposed drawing" for Dr. Woo to approve. None of it is on the live site.

- Approvals on the review copy (2026-12-02, PR `review/approvals`, awaiting merge and the owner's go-ahead to deploy the comments Worker; live site byte-identical): every draft page and guide has a status banner ("Not published — needs review" → "✓ Approved — OK to post, by Dr. Woo, date" → "✓ Posted (date)"; guides keep their planned date) and an "Approve for publishing" button for each approver in `src/content/review/approvers.json` (just "Dr. Woo"), disabled with "N questions left" until every question on that page is answered, then an inline confirmation that says an approval is not a signature. One approval covers a guide's English and both Chinese versions. The ✓ also shows in the Review tab ("X of 33 approved"), on the guides index and in the feedback log's new Approvals section. Saved by the comments Worker's new `/approvals` route (Origin-checked; it refuses pages with unanswered questions); only James, with the token, can undo an approval, mark a page posted, or mark a question answered from an email or phone answer (`node scripts/review-comments.mjs unapprove|posted|answered`). One review registry (`src/content/review/registry.json`, generated from the drafts, proposals and glossary) lists every item and its key. Not working on staging until `npx wrangler deploy` is run from `workers/comments/`.

- Reading level pass (2026-12-01, PR `review/grade8-copy`): drafts and guides at grade 8 or lower with their hardest sentences simplified; proposed simpler wording for How it works, Dr. Woo and the two eye-care pages on the review copy only (39 passages, marked with a purple line, for Dr. Woo to approve); the Parent questions draft adds "What do these eye care terms mean?".

## Open bugs / known issues
- No online booking until the practice names a service covered by a BAA.
- Google profile (2026-11-18): two old review replies to replace (one discusses a patient's payment); no Walnut listing; a duplicate "Paul T. Woo, OD" listing.
- Confirm the §3078 permit covers the DBA "1234 Ortho-K Vision Care" (attorney checklist).
- Abiliti logo file not yet supplied (N-13); no vector file of the practice logo yet (header uses the old-site PNG).
- Amblyopia threshold (0.8 vs 0.7) waiting on the practice to confirm (N-17).
- Attorney questions: VIPOK disclosure (N-7), testimonials (T-1).

## Next phases (in order)
  1. Attorney review; apply changes on the live site.
  2. Pick a booking service covered by a BAA; re-enable the form and Worker, restore the notices' form wording and name the service.
  3. SEO plan (2026-12-01): launch the nine draft pages once Q1–Q26 are answered (clinic pages first), then their Chinese versions; then a monthly "Parent guides" library (undated, reviewed by Dr. Woo, English and Chinese), starting January; news goes in Google Business Profile posts, not a blog.

## Decisions changed recently
- Chinese font self-hosted as a subset; English still loads Quicksand from Google Fonts (2026-11-07).
- Opening hours, placeholder copy and unanswered FAQs removed (2026-11-07).
- Alhambra opening hours are back (owner, 2026-11-30, N-25; replaces the 2026-11-07 "no hours" decision): Mon, Tue, Wed, Fri 12–6 pm; Sat 12–4 pm; closed Thu and Sun. Walnut stays call-only with no hours. Chinese hours wording is Claude's draft for the practice to check.
- Practice name: "1234 Ortho-K Vision Care" (registered DBA, on the office sign; the Google profile is to use it too) is the public name again; the legal name "1234 Eye Care Clinic & Optometric Center" appears only in the notices ("…, doing business as 1234 Ortho-K Vision Care") and structured data `legalName`. Replaces the 2026-11-18 switch to the legal name; Chinese name unchanged (2026-11-30).
- Walnut no longer "Opening soon"; booking form disabled (2026-11-07); notices rewritten for phone-only booking rather than waiting for a booking service (2026-11-18).
- Header logo is the old-site PNG (`1234orthok-com-051.png`), restored 2026-11-30 after a one-day trial of a circular badge from the sign photo (`assets/client/logo-sign.webp`, kept in the repo for rework, not loaded in production). Location cards are text only; structured-data `logo` is the PNG. Still waiting on a vector logo file from the practice.
- The production deploy now runs a draft-leak guard (`scripts/draft-guard.mjs`, from `assemble.sh`): it fails the build if any draft page, the questions page, a link to either, a "to confirm" highlight or draft text reaches the live output (2026-11-30).
- Comments Worker hardening (2026-12-02, PR `worker/harden-comments`, awaiting merge and the owner's approval to deploy the Worker): new comments are accepted only from the review copy's address, only for page names the review copy actually uses, up to 2,000 characters (20,000 for Dr. Woo's answers), with pins inside the page; bad requests get a 400 instead of a crash. The Feedback box now stops at 2,000 characters with a counter, and if a comment can't be saved it stays in the box with a red message saying why. Reading comments, marking them addressed and the booking route are unchanged. Not live until `npx wrangler deploy` is run from `workers/comments/`.
- Deploy safety (2026-12-02, PR `site/guard-ci-hide-staging`; live output byte-identical): the guard also fails on a robots meta tag, any `/_review/` reference, the proposed-wording marks, the guides' status banner and the comments Worker host; every PR and push runs the full live Playwright suite against the production build before a deploy; `scripts/prod-diff.sh` proves a branch leaves the live output unchanged. The review copy's pages, including the concept gallery, concept homepages and component previews, are all `noindex, nofollow` and behind the password, and its build fails if one is not.
- Proposal marking (2026-12-02, PR `review/proposal-tags`, review copy only; live output byte-identical): the purple line beside proposed wording and the "Proposed drawing" chip are replaced by one standard. Each proposed area looks exactly as it would after launch, with a dashed frame and one yellow "PROPOSAL" tag (提案 on Chinese pages): the header logo, the proposed Home hero and intro, the 39 proposed passages (neighbours grouped into one area), the guide and draft-page proposed drawings, and each option on the logo options page. The review-only footer links (draft location pages, VIPOK) end in a small yellow square. "To confirm" highlights keep their pale wash with a dotted dark-gold underline. The deploy guard fails on any of the new marking.
