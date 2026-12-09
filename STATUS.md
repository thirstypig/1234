# STATUS — 1234

**Last updated:** 2026-12-08

## One-line description
Website in three languages (EN / 简体 / 繁體) for 1234 Ortho-K Vision Care (legal entity 1234 Eye Care Clinic & Optometric Center), an optometry practice in Alhambra and Walnut, CA. Design Concept C ("Picture Book").

## Scope / positioning
- Replaces the old Web.com site (old URLs redirect). 13 pages × 3 languages live.
- Draft pages, 24 eye care guides and a glossary live on the review copy only, until Dr. Woo approves them.
- Client copy only and no new claims; image and patient-photo rules enforced by tests. The repo is public.

## Stack & hosting
- Astro 7, Node ≥ 22.12; Playwright + axe in CI against the production build before every deploy.
- Live: GitHub Pages from `main` (`deploy-site.yml`). Review copy: separate repo `thirstypig/1234-review`.
- Cloudflare Worker + KV: review comments, Dr. Woo's answers, approvals; booking route off.
- DNS at Squarespace. GA4 on the live site only.

## URLs
- Live: https://www.1234orthok.com
- Review (passphrase screen): https://1234.pasadenaworks.com

## Shipped (last 60 days)
- Launch 2026-11-04 on www; owner copy rounds; patient photos, reviews, approved claims; GA4.
- Public name is the DBA; Alhambra hours shown, Walnut call-only.
- Search basics (titles, descriptions, previews, breadcrumbs, structured data).
- New navigation live (#64); one booking button style (#65, #74, #80); toll-free (800) 991-8881 primary, 626 second (#82, #85).
- Staging safety: passphrase stored as a hash, `noindex`, deploy guard, byte-identical live build check, hardened Worker (#66–#68).
- Staging review tools: approvals (#69), proposal marking (#70), Review tab "Next for you" (#81), "Start here: 12 questions" (#83), guide schedule from Search Console (#84).
- Dr. Woo's questions page (2026-12-08): all 56 practice questions multiple choice, with a Recommended option and reason only for what the site should say, plus a fill-in box (#87, #89); phone layout with folded text, a sticky "N of 12 answered · Send" bar and Answered chips (#88); checkboxes where several answers apply, unsent-drafts count, sent summary (#90).

## In progress
- Waiting on Dr. Woo: answers on `/en/questions/` (start with the 12 "Start here"), then approvals for 9 draft pages and 24 guides; proposed Home wording, logo options, simpler wording, drawings, glossary (N-31). Q80: keep, soften or remove the live Home sentence "best option for effective control".
- Waiting on the attorney: Q6, Q24, N-7 (VIPOK disclosure; VIPOK link stays review-only), notices, testimonials.

## Open bugs / known issues
- No online booking until the practice names a service covered by a BAA.
- Google profile: no Walnut listing; duplicate "Paul T. Woo, OD" listing.
- §3078 permit for the DBA unconfirmed; Abiliti logo and vector logo not supplied; amblyopia threshold (N-17) open.
- English Home at 1280×900: hero call button just below the first screen.

## Next phases (in order)
1. Collect Dr. Woo's answers; turn them into page copy.
2. Attorney review; apply changes live.
3. Launch draft pages as approved (clinic pages first), then guides from January 2027 (needs a live guides route).
4. Early January 2027: compare Search Console December data with November's 33 clicks / 2,787 impressions; re-rank guides.
5. BAA-covered booking service; re-enable the form and Worker route.

## Decisions changed recently
- Dr. Woo answers by multiple choice; never recommend facts only the practice knows (owner, 2026-12-08).
- Toll-free number primary (owner, 2026-12-03).
- Approvals protected by the staging passphrase only (owner, 2026-12-02).
