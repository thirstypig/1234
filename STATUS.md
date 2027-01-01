# STATUS — 1234

**Last updated:** 2026-12-31

## One-line description
Website in three languages (EN / 简体 / 繁體) for 1234 Ortho-K Vision Care (legal entity 1234 Eye Care Clinic & Optometric Center), an optometry practice in Alhambra and Walnut, CA. Design Concept C ("Picture Book").

## Scope / positioning
- Replaces the old Web.com site (old URLs redirect). 13 pages × 3 languages live.
- Draft pages, 24 guides and a glossary stay on the review copy until Dr. Woo approves them.
- Client copy only, no new claims. The repo is public.

## Stack & hosting
- Astro 7, Node ≥ 22.12; Playwright + axe in CI before every deploy.
- Live: GitHub Pages from `main` (`deploy-site.yml`). Review copy: separate repo `thirstypig/1234-review`.
- Nodding (nodding.pasadenaworks.com, Cloudflare free tier): review comments, Dr. Woo's answers, approvals, email sign-in. The old comments Worker + KV is read-only (2026-12-22): old data stays readable, nothing new is saved; booking route off.
- DNS at Squarespace. GA4 on the live site only.

## URLs
- Live: https://www.1234orthok.com
- Review (Nodding sign-in): https://1234.pasadenaworks.com

## Shipped (last 60 days)
- 2026-12-31: the build in Nodding's version line is now a number, the last merged pull request ("Build 102"), not a commit code. Review copy only.
- 2026-12-30: Nodding's panel shows this site's version, build and last update.
- Launch 2026-11-04; DBA as public name; Alhambra hours, Walnut call-only; search basics. Favicon is the logo's color mark (2026-12-24; was the Astro default).
- New navigation live (#64); one booking button style (#65, #74, #80); toll-free (800) 991-8881 primary, 626 second (#82, #85).
- Staging safety: hashed passphrase, `noindex`, deploy guard, hardened Worker (#66–#68).
- Review passphrase changed 2026-12-22 to the one kept in the Nodding admin for 1234; retired 2026-12-23 for Nodding's sign-in (below).
- Staging review tools: approvals (#69), proposal marking (#70), Review tab "Next for you" (#81), "Start here: 12 questions" (#83), guide schedule from Search Console (#84).
- Dr. Woo's questions page (2026-12-08): all 56 practice questions multiple choice, with a Recommended option and reason only for what the site should say, plus a fill-in box (#87, #89); phone layout with folded text, a sticky "N of 12 answered · Send" bar and Answered chips (#88); checkboxes where several answers apply, unsent-drafts count, sent summary (#90). "Start here" questions answered in place, numbered 1–12 (#92, #94).
- Review copy behind Nodding's sign-in (2026-12-23): the shared password is gone; every review page, the mockups and previews included, stays hidden until a reviewer added in Nodding signs in, and the mockups now show Nodding's tabs too.
- Review moved to Nodding (2026-12-21): yellow Feedback tab for comments and pins, answers and approvals with email sign-in. The purple sidebar, the feedback log and the mockups' comment boxes are gone.
- To do tab now comes from Nodding (2026-12-23): same size as Feedback, with the blue dot; lists open questions and the draft pages and guides to approve. The site's own green To do tab is removed. The logo options and SEO plan pages are no longer linked from the review copy; add them in Nodding's admin if Dr. Woo should see them in To do.

## In progress
- After the Nodding change is live: add Dr. Woo and Elaine as approvers in Nodding's admin and tell them to expect a sign-in email; publish the read-only comments Worker (James's OK).
- Waiting on Dr. Woo: answers on `/en/questions/` (start with the 12 "Start here"), then approvals for 9 draft pages and 24 guides; proposals and glossary (N-31). Q80: keep, soften or remove the live Home sentence "best option for effective control".
- Waiting on the attorney: Q6, Q24, N-7 (VIPOK disclosure; VIPOK link stays review-only), notices, testimonials.

## Open bugs / known issues
- No online booking until the practice names a service covered by a BAA.
- Google profile: no Walnut listing; duplicate "Paul T. Woo, OD" listing.
- §3078 permit for the DBA unconfirmed; Abiliti and vector logos not supplied; N-17 open.

## Next phases (in order)
1. Collect Dr. Woo's answers; turn them into page copy.
2. Attorney review; apply changes live.
3. Launch draft pages as approved (clinic pages first), then guides from January 2027 (needs a live guides route).
4. Early January 2027: compare Search Console December data with November's 33 clicks / 2,787 impressions; re-rank guides.
5. BAA-covered booking service; re-enable the form and Worker route.

## Decisions changed recently
- Dr. Woo answers by multiple choice; never recommend facts only the practice knows (owner, 2026-12-08).
- Toll-free number primary (owner, 2026-12-03).
- Answering and approving need an email sign-in; Dr. Woo and Elaine can both approve (owner, 2026-12-21). Replaces "passphrase only" (2026-12-02).
