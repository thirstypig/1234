# STATUS — 1234

**Last updated:** 2026-11-30

## One-line description
Website in three languages (EN / 简体 / 繁體) for 1234 Eye Care Clinic & Optometric Center, an optometry practice in Alhambra and Walnut, CA. Built from design Concept C ("Picture Book").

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
The whole project falls in this window (first commit 2026-09-24).
- Five design concepts on a review site; Concept C built in three languages.
- Old-site image harvest, with build-time guards on what can be published.
- Patient photos, old-site reviews and approved claims published; owner copy rounds 10-09, 10-27, 11-07.
- Amblyopia poster, treatment steps, aftercare flyer, 404 page.
- Launched 2026-11-04; www became the main address; GA4 added.
- Language audit; self-hosted Chinese font subset.
- Walnut call-only; booking form hidden; notices rewritten for phone-only booking; booking endpoint off (N-24, #37–#40).
- Attorney PDFs rebuilt (stale since 2026-09-28).

## In progress
- Structured data (JSON-LD, PR `seo/structured-data`, awaiting merge): Home gets an Organization, two Optometrist locations and Dr. Woo; About gets Dr. Woo. Only facts already on the site; no hours, ratings or price range.
- Most `docs/copy-review.md` items await practice or attorney sign-off; the site launched with Claude-drafted notices, Chinese copy and FAQ answer (N-18).

- Nine draft pages (parent questions, first visit, cost and insurance, both clinics, Dr. Woo, nearsightedness, Ortho-K options, lens care) are on the review copy at their real URLs (`/en/faq/`, `/en/alhambra/`, …) and in its menu, looking as they would live, with yellow "to confirm" highlights linking to `/en/questions/`. They await practice and attorney answers to Q1–Q26 (`docs/copy-review.md`). Not on the live site.

## Open bugs / known issues
- No online booking until the practice names a service covered by a BAA.
- Google profile (2026-11-18): two old review replies to replace (one discusses a patient's payment); its name differs from the site's; no Walnut listing; a duplicate "Paul T. Woo, OD" listing.
- Abiliti logo file not yet supplied (N-13).
- Amblyopia threshold (0.8 vs 0.7) waiting on the practice to confirm (N-17).
- Attorney questions: VIPOK disclosure (N-7), testimonials (T-1).

## Next phases (in order)
- No roadmap documented. Recorded items:
  1. Attorney review; apply changes on the live site.
  2. Pick a booking service covered by a BAA; re-enable the form and Worker, restore the notices' form wording and name the service.
  3. A separate FAQ page for SEO ("planned later").

## Decisions changed recently
- www became the main address after the bare-domain certificate stuck (2026-11-05).
- Privacy notice changed from "no analytics" to GA4 (2026-11-05).
- Chinese font self-hosted as a subset; English still loads Quicksand from Google Fonts (2026-11-07).
- Opening hours, placeholder copy and unanswered FAQs removed (2026-11-07).
- `main` is now the only long-lived branch, and it is production (2026-11-06).
- Practice name changed from "1234 Ortho-K Vision Care" to "1234 Eye Care Clinic & Optometric Center" (matches Google) across the site and notices; Chinese name unchanged (2026-11-18).
- Walnut no longer "Opening soon"; booking form disabled (2026-11-07); notices rewritten for phone-only booking rather than waiting for a booking service (2026-11-18).
- The production deploy now runs a draft-leak guard (`scripts/draft-guard.mjs`, from `assemble.sh`): it fails the build if any draft page, the questions page, a link to either, a "to confirm" highlight or draft text reaches the live output (2026-11-30).
