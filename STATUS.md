# STATUS — 1234

**Last updated:** 2026-12-08

## One-line description
Website in three languages (EN / 简体 / 繁體) for 1234 Ortho-K Vision Care (legal entity: 1234 Eye Care Clinic & Optometric Center), an optometry practice in Alhambra and Walnut, CA. Built from design Concept C ("Picture Book").

## Scope / positioning
- Replaces the old Web.com site; old URLs redirect to the new pages.
- 13 pages × 3 locales live; draft pages, eye care guides and a glossary on the review copy only.
- Client copy only and no new claims; image and patient-photo rules are enforced by tests.
- The repo is public.

## Stack & hosting
- Astro 7, Node ≥ 22.12; Playwright + axe tests, run in CI against the production build before every deploy.
- Live site: GitHub Pages, deployed by `deploy-site.yml` on every push to `main`.
- Review copy: built by the separate repo `thirstypig/1234-review`.
- Cloudflare Worker + KV (`workers/comments/`): review comments, answers and approvals; booking route off.
- DNS at Squarespace. Google Analytics 4 on the live site only.

## URLs
- Live: https://www.1234orthok.com
- Review (passphrase screen): https://1234.pasadenaworks.com

## Shipped (last 60 days)
- Concept C in three languages; launched 2026-11-04 on www; GA4; patient photos, reviews and approved claims; owner copy rounds 10-09, 10-27, 11-07.
- Practice name: public DBA "1234 Ortho-K Vision Care"; legal name only in the notices and structured data (2026-11-30).
- Alhambra opening hours on Contact, location cards, footer and structured data; Walnut call-only (N-25).
- Search basics: titles, descriptions, link previews, breadcrumbs, structured data (#45, `site/seo-meta`).
- #61–#63 (staging): pictures and 20 proposed drawings on draft pages and guides; grade-8 reading level with proposed simpler wording; new navigation, glossary and term pop-ups.
- #64: new navigation live (owner approved, N-30).
- #65: one booking style live, "Book: call (626) 282-5388", in the header, footer, sticky bar, hero, doctor card and booking band.
- #66: staging passphrase kept only as a hash; review scripts cache-busted; Review and Feedback tabs both reachable.
- #67: deploy guard widened (robots tags, `/_review/`, proposal marks, the Worker host); CI runs the full live e2e before deploys; `scripts/prod-diff.sh`; every staging page `noindex` and behind the passphrase screen.
- #68: comments Worker hardened (Origin check, page-key rules, length limits) and deployed.
- #69: approvals on staging ("Approve for publishing", unlocked when a page's questions are answered; James publishes); Worker deployed.
- #70: proposals on staging marked with a yellow PROPOSAL tag and dashed frame.
- #71 polish (2026-12-02): desktop menus also open on mouse hover (click, tap and keyboard unchanged; phone menu unchanged); phone footer's notice links one per line; the hidden booking form and its script removed from the live contact pages, and the deploy guard now fails on any mention of the Worker host; contrast audit (no failures, `docs/contrast-report.md`); reviewer how-to for Dr. Woo (`docs/reviewer-note.md`).
- #72: STATUS names #71 and records the approvals decision (passphrase only).
- #73: on phones the sticky call bar waits until the hero's call button is off screen (shows on load where that button is below the first screen); the hero's "Dr. Paul T. Woo · Over 30 years" line is plain text, not a pill.
- #74: every booking button says "Book: call (626) 282-5388" ("Book: call" where tight, until the PR below) in all three languages; booking buttons are yellow on dark sections and navy on light ones (owner); the Chinese footer button fits on one line at 1280px.
- #75 (staging): phone text clears the Feedback/Review tabs; 44px overlay and password-screen buttons (error clears as you type); "Answer N questions to approve" with 44px question links; guides-index spacing; Review tab key for the yellow proposed-link square; proposal frames inset from screen edges.
- #76 (staging): Q80 asks Dr. Woo to keep, soften or remove the live Home sentence "best option for effective control" / 最佳方案 (all three languages; attorney may want to see it); questions can now point at live pages.
- #77: booking band says "One number for both clinics" under its button.
- #78 (staging): the Review panel stops above the phone sticky call bar; the review overlay's pin layer no longer inflates page height (it had pushed the bar up since #73).
- #80: the short booking label now carries the number, "Call (626) 282-5388" / 致電 / 致电 (626) 282-5388 (sticky bar, header at 1024–1180px, footer Walnut link, now underlined); booking band's English body "Call us and we’ll find a time…" (no longer "Call either clinic" beside "One number for both clinics", which is now regular weight), band button even on phones; English Home headline 34px on phones so the hero call button is on the first screen at 390×844; the sticky bar shows unless that button is wholly on screen.
- #81 (staging): approve cards list open questions as full-width "Question 4: <topic> →" rows (six, then "+N more"), clear of the phone call bar; the Review panel opens with "Next for you: …" and shows "More below" while it scrolls; a test pins the proposed hero's trust line to the live plain-text look (it already matched).
- #82, #85: primary number (owner, 2026-12-03): every booking button, the header phone, the Contact page's first button and the location cards' Call buttons now dial the toll-free (800) 991-8881, matching the Google listing; (626) 282-5388 is listed second. Footer labels (owner, 2026-12-03, both numbers reach both clinics): 800 "Appointments, both clinics", 626 "Local number" (Chinese labels are Claude's draft for Paul).
- #83 (staging): "Start here: 12 questions" on `/en/questions/` (Q13, Q14, Q3, Q4, Q10–Q12, Q7–Q9, Q25, Q26), chosen from the Google listing's search terms; answering them clears Alhambra, cost and insurance, first visit and lens care. The Review tab's "Next for you:" points at them first.
- #84 (staging): guide schedule from November's Search Console data: "Calcium deposits" moves to March 16, 2027 and "Red eyes, pain or blur with Ortho-K" to March 2 (swapped with "Ingrown eyelashes" and "How long does Ortho-K last", now September and October).

## In progress
- Staging (2026-12-08, `review/answer-choices`): the 12 “Start here” questions are multiple choice, with a Recommended option and its reason where the choice is about what the site says (never for prices, plans or times), and a box for anything else. Choices for the other 44 practice questions are in PR `review/questions-choices-44` (all 56 now multiple choice; #89). Polish in PR `review/questions-polish`: checkboxes where several answers apply, an unsent-drafts count in the send bar, a sent summary, 680px cards on desktop.
- Staging (2026-12-08, `review/questions-phone-speed`): on phones the multiple-choice questions fold their long text behind "Read the full question", a sticky bar shows "N of 12 “Start here” answered" with Send answers, picked rows are shaded, and sent questions show "✓ Answered".
- Waiting on Dr. Woo: answers on `/en/questions/` (draft pages Q1–Q26, guides Q27–Q79, and Q80: keep, soften or remove the live Home sentence 最佳方案 / "the best option for effective control", attorney may want to see it) and approvals for the nine draft pages and 24 eye care guides; the proposed Home wording, logo options, simpler wording and drawings.
- Waiting on Dr. Woo: the "Eye care terms" glossary (N-31; atropine and hyperopic reserve especially). Until then it and the Learn menu stay review-only.
- Waiting on the attorney: Q6, Q24 and N-7 (VIPOK disclosure; the footer's VIPOK link stays review-only), plus the notices and testimonials (T-1).
- Most `docs/copy-review.md` items await practice or attorney sign-off (N-18).

## Open bugs / known issues
- No online booking until the practice names a service covered by a BAA.
- Google profile: no Walnut listing; a duplicate "Paul T. Woo, OD" listing (the old review replies were replaced 2026-11-30; (626) 282-5388 added as the second number 2026-12-03).
- Confirm the §3078 permit covers the DBA (attorney checklist).
- Abiliti logo file and a vector practice logo not yet supplied (N-13).
- Amblyopia threshold (0.8 vs 0.7) waiting on the practice (N-17).
- English Home at 1280×900: the hero call button sits just below the first screen (the header's call button is visible); not changed.

## Next phases (in order)
1. Attorney review; apply changes on the live site.
2. Launch draft pages as Dr. Woo approves them (clinic pages first), then the guides from January 2027 (needs a live guides route).
3. Early January 2027: re-check Search Console (December data; read through the Windsor.ai connector, `sc-domain:1234orthok.com`) against November’s baseline of 33 clicks and 2,787 impressions, and re-rank the guides if needed.
4. Pick a booking service covered by a BAA; re-enable the form (`BOOKING_FORM_ENABLED`) and the Worker route, restore the notices' form wording.

## Decisions changed recently
- Toll-free (800) 991-8881 is the primary number on the site and Google (owner, 2026-12-03, #82, #85): it is the appointment line for both clinics; (626) 282-5388 is second, "Local number", and also reaches both clinics. Before this, 626 was primary.
- Approvals on staging are protected by the staging passphrase only, not a per-approver key (owner, 2026-12-02): approvals are logged, and only James can undo one or mark a page posted, with the resolve token.
- Booking form code no longer ships on the live site while booking is off (2026-12-02): the form is a separate component rendered only when `BOOKING_FORM_ENABLED` is on; the guard allows no Worker URL at all.
- Alhambra hours back (owner, 2026-11-30, N-25); Walnut call-only.
- Header logo is the old-site PNG until a vector file arrives (2026-11-30).
- The gate is a courtesy screen to keep drafts out of search, not security (2026-12-02).
