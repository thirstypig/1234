// Production deploy guard: finds review-only draft content in a built site.
// The draft pages live at their real addresses on the review copy (/en/<slug>/, slugs from
// src/content/drafts/en.json) plus /en/questions/, so the guard fails on any of those pages, any
// link to them (including the review copy's menu links), any sitemap entry for them, any
// "to confirm" highlight (data-draft-gap), any raw [PRACTICE:/[ATTORNEY: marker and the questions
// page's answer-form script (any file with its draft store's name, 1234-review-answer-drafts). The eye care guides
// (/en/guides/ and /en/guides/<slug>/) are covered the same way.
// It also covers the review-copy proposals (src/content/proposals/en.json): the logo options page
// (/en/logo-options/, its links and sitemap entry), any proposal art file (logo-option-*, guide-art-*), and any
// proposal string (the proposed Home hero, the logo page's wording) in any text file.
// And the review copy's Chinese font (chiron-goround-tc-review*, file or reference).
// And the review copy's chrome (2026-11-30): the footer's VIPOK link (any vipok.com reference: it waits on the
// attorney, N-7/N-28; the footer itself went live 2026-12-01) and the Review tab (data-review-tab, its title, its script or script file).
// And the review overlay (2026-12-01): any file under _review/ (assemble.sh deletes it from the live build) and
// any link to the feedback log (/_review/comments.html) or its Worker listing (/comments/all), and any link to the
// SEO plan page for Dr. Woo (/_review/seo-plan.html).
// And the review copy's glossary (2026-12-01, N-31): the "Eye care terms" page (/<lang>/eye-care-terms/, its links and sitemap entries) and the
// term pop-ups' script (glossary-client, data-glossary, c-term-pop). The redesigned header and footer (N-30) went
// live once the owner approved them; their review-only links (draft pages, guides, glossary, VIPOK) are caught above.
// And the review copy's own wiring (2026-12-02): a robots meta tag in any HTML page (the live site is indexable;
// robots.txt is fine, and the live 404 page keeps its noindex), any reference to /_review/ (e.g. the overlay's
// site-review.js), the proposed-wording marks (data-proposed, c-proposed, proposed-texts), the guides' status banner
// in all three languages, and the comments Worker's host name. And the proposal marking (PROPOSAL tag, dashed frame,
// link squares: c-proposal-tag/-frame/-area/-square/-sr, data-proposal-tag/-frame/-area/-link/-run/-member).
// And approvals (2026-12-02): the status banner and its "Approve for publishing" button (data-approval…, the banner's
// state words), the banner's script or script file (approvals-client, StatusBanner), and the Worker's /approvals route.
// `node scripts/draft-guard.mjs dist` prints each leak and exits 1, or exits 0 silently.
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const MARKER = /\[(PRACTICE|ATTORNEY):/;
const GAP = /data-draft-gap/;
// The questions page's answer-form script (src/features/drafts/answers-client.ts), by the name it stores drafts under;
// before 2026-12-21, by the comment thread it named.
const ANSWERS = /en\/questions\/answers|1234-review-answer-drafts/;
// Nodding, the review tool (src/lib/nodding.ts): its script, its panel, or any script that uses it.
const NODDING = /nodding\.pasadenaworks\.com|data-nodding|window\.nodding|nodding:(?:ready|changed|signedout)/;
const VIPOK = /vipok\.com/i;
const REVIEW_TAB = /data-review-tab|review-tab-client|ReviewTab\.astro|For Dr\. Woo to review/;
const FEEDBACK_LOG = /_review\/comments|\/comments\/all/;
const SEO_PLAN = /_review\/seo-plan/;
const GLOSSARY = /glossary-client|data-glossary|c-term-pop/;
const GLOSSARY_SLUG = 'eye-care-terms';
// The approval banner (src/features/drafts/StatusBanner.astro), its script and the Worker route it calls.
const APPROVALS = /data-approval|approvals-client|StatusBanner|Approve for publishing|Not published — needs review|Approved — OK to post|\/approvals(?:\/|\b)/;
const APPROVALS_FILE = /approvals-client|StatusBanner/;
// A robots meta tag (any attribute order; robots or a named crawler). Only the live 404 page may carry one (noindex).
const ROBOTS_META = /<meta\b[^>]*\bname\s*=\s*["']?(?:robots|googlebot|bingbot)\b/i;
const ROBOTS_ALLOWED = new Set(['404.html']);
// Any reference to the review overlay's folder. Feedback log and SEO plan links keep their own messages.
const REVIEW_REF = /\/_review\//;
// The review copy's proposed-wording marks (src/components/ProposedMarks.astro).
const PROPOSED_MARKS = /data-proposed|c-proposed|proposed-texts/;
// The proposal marking (2026-12-02; ProposedMarks.astro, ProposalTag.astro): the dashed frame, the yellow PROPOSAL tag,
// proposed areas and links, and the screen-reader labels. Not `c-proposal-logo`: the live stylesheet sizes the header
// logo with that selector (site.css), and the logo files themselves are caught as proposal art.
export const PROPOSAL_MARKING = /\bc-proposal-(?:tag|frame|area|square|sr)\b|\bdata-proposal-(?:tag|frame|area|link|run|member)\b/;
// The comments Worker (`name` in workers/comments/wrangler.toml; src/lib/review-api.ts), on any host. Nothing live
// talks to it: since 2026-12-02 the contact page's hidden booking form (and its script posting to <Worker>/booking)
// is not built while booking is off, so any mention at all (/comments, /booking, the bare host) is a leak.
export const WORKER_NAME = '1234-review-comments';
const WORKER_HOST = new RegExp(WORKER_NAME, 'i');
// The guides' status banner (GUIDE_WORDS in src/lib/drafts.ts; Chinese in src/content/drafts/guide-words.json).
export const GUIDE_STATUS_EN = 'Draft · not published yet';
export function guideStatusStrings() {
  const words = JSON.parse(readFileSync(new URL('../src/content/drafts/guide-words.json', import.meta.url), 'utf8'));
  // "草稿・尚未發布・待審閱" -> "草稿・尚未發布" (the "Draft · not published yet" part).
  const zh = ['zh-hant', 'zh-hans'].map((l) => words[l].status.split('・').slice(0, 2).join('・'));
  return [GUIDE_STATUS_EN, ...zh];
}
const TEXT_FILE = /\.(html|htm|xml|txt|json|js|mjs|css|md|webmanifest|svg)$/;
const QUESTIONS_SLUG = 'questions';
// The eye care guides (2026-12-01): the index /<lang>/guides/ and every guide under it, in all three languages.
const GUIDES_SLUG = 'guides';

export function draftSlugs() {
  const data = JSON.parse(readFileSync(new URL('../src/content/drafts/en.json', import.meta.url), 'utf8'));
  return data.pages.map((p) => p.slug);
}

// Proposal art: the logo options (2026-11-30) and the proposed guide drawings (guide-art-*, 2026-12-01).
const PROPOSAL_FILE = /logo-option-[a-z]|guide-art-[a-z]/;
// The review copy's Chinese font subset (2026-12-01): it carries the review-only drafts' characters.
const REVIEW_FONT = /chiron-goround-tc-review/;
// Shorter proposal strings ("Wordmark", "Logo options") are too generic to search for safely.
const MIN_PROPOSAL_STRING = 16;

export function proposalData() {
  const data = JSON.parse(readFileSync(new URL('../src/content/proposals/en.json', import.meta.url), 'utf8'));
  const strings = [];
  const walk = (v) => {
    if (typeof v === 'string') strings.push(v);
    else if (Array.isArray(v)) v.forEach(walk);
    else if (v && typeof v === 'object') Object.values(v).forEach(walk);
  };
  walk(data);
  // File names are caught by PROPOSAL_FILE on their own.
  return { slugs: [data.logos.slug], strings: [...new Set(strings.filter((x) => x.length >= MIN_PROPOSAL_STRING && !PROPOSAL_FILE.test(x)))] };
}

// The forms a string can take in built HTML (Astro escapes &, <, >, " and ' in text and attributes).
const htmlForms = (s) => [...new Set([s, s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;')])];

const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const ANSWER_FORM_CSS = /\.c-(?:answer-box|answer-status|choice|q-chip|q-card)\b/;

function* walk(dir) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) yield* walk(p);
    else yield p;
  }
}

// Page, link and sitemap patterns for review-only pages at /<lang>/<slug>/ (lang = 'en' unless given).
function pagePatterns(slugs, lang = 'en') {
  const alt = slugs.map(escape).join('|');
  return {
    page: new RegExp(`^${lang}/(${alt})(/|\\.html?$)`),
    // href="/en/faq/", href="https://…/en/faq", href='/en/questions/#Q3' — but not /en/ortho-k/ for slug ortho-k-vs-options.
    link: new RegExp(`href=["']?(?:https?://[^"'\\s>]*)?/${lang}/(${alt})(?=[/"'#?\\s>]|$)`),
    sitemap: new RegExp(`/${lang}/(${alt})(?=[/<?#\\s]|$)`),
  };
}

export function findDraftLeaks(distDir, slugs = draftSlugs(), proposals = proposalData()) {
  const draft = pagePatterns([...slugs, QUESTIONS_SLUG, GUIDES_SLUG]);
  // The guides' Chinese versions (/zh-hant/guides/…, /zh-hans/guides/…); no other draft has one.
  const zhGuides = pagePatterns([GUIDES_SLUG], '(?:zh-hant|zh-hans)');
  const glossary = pagePatterns([GLOSSARY_SLUG], '(?:en|zh-hant|zh-hans)');
  const proposal = pagePatterns(proposals.slugs);
  const strings = proposals.strings.map((s) => ({ s, forms: htmlForms(s) }));
  const status = guideStatusStrings().map((s) => ({ s, forms: htmlForms(s) }));
  const leaks = [];
  for (const file of walk(distDir)) {
    const rel = relative(distDir, file).split(sep).join('/');
    const isHtml = /\.html?$/.test(rel);
    const isSitemap = /(^|\/)sitemap[^/]*\.xml$/.test(rel);
    if (isHtml && (draft.page.test(rel) || zhGuides.page.test(rel))) {
      leaks.push(`${rel}: draft page`);
      continue;
    }
    if (isHtml && glossary.page.test(rel)) {
      leaks.push(`${rel}: glossary page`);
      continue;
    }
    if (GLOSSARY.test(rel.split('/').pop())) {
      leaks.push(`${rel}: glossary script`);
      continue;
    }
    if (isHtml && proposal.page.test(rel)) {
      leaks.push(`${rel}: proposal page`);
      continue;
    }
    if (rel.startsWith('_review/')) {
      leaks.push(`${rel}: review overlay file`);
      continue;
    }
    if (PROPOSAL_FILE.test(rel.split('/').pop())) {
      leaks.push(`${rel}: proposal art file`);
      continue;
    }
    if (REVIEW_FONT.test(rel.split('/').pop())) {
      leaks.push(`${rel}: review font`);
      continue;
    }
    if (REVIEW_TAB.test(rel.split('/').pop())) {
      leaks.push(`${rel}: Review tab script`);
      continue;
    }
    if (APPROVALS_FILE.test(rel.split('/').pop())) {
      leaks.push(`${rel}: approvals script`);
      continue;
    }
    if (!TEXT_FILE.test(rel)) continue;
    const text = readFileSync(file, 'utf8');
    if (MARKER.test(text)) leaks.push(`${rel}: open-question marker`);
    if (GAP.test(text)) leaks.push(`${rel}: "to confirm" highlight`);
    // The answer form's CSS (2026-12-08): a scoped <style> past Astro's 4 KB inline limit is written to _astro/ in the
    // live build even though no live page renders it. Keep it in answers-css.ts (is:inline) instead.
    if (ANSWER_FORM_CSS.test(text)) leaks.push(`${rel}: answer form CSS`);
    if (ANSWERS.test(text)) leaks.push(`${rel}: answer-form script`);
    if (VIPOK.test(text)) leaks.push(`${rel}: VIPOK link`);
    if (REVIEW_TAB.test(text)) leaks.push(`${rel}: Review tab`);
    if (FEEDBACK_LOG.test(text)) leaks.push(`${rel}: feedback log link`);
    if (SEO_PLAN.test(text)) leaks.push(`${rel}: SEO plan link`);
    if (GLOSSARY.test(text)) leaks.push(`${rel}: glossary pop-ups`);
    if (APPROVALS.test(text)) leaks.push(`${rel}: approval banner`);
    if (isHtml && !ROBOTS_ALLOWED.has(rel) && ROBOTS_META.test(text)) leaks.push(`${rel}: robots meta tag`);
    const unreported = text.replace(new RegExp(FEEDBACK_LOG.source, 'g'), '').replace(new RegExp(SEO_PLAN.source, 'g'), '');
    if (REVIEW_REF.test(unreported)) leaks.push(`${rel}: review overlay reference`);
    if (PROPOSED_MARKS.test(text)) leaks.push(`${rel}: proposed-wording marks`);
    if (PROPOSAL_MARKING.test(text)) leaks.push(`${rel}: proposal tag or frame`);
    if (WORKER_HOST.test(text)) leaks.push(`${rel}: comments Worker`);
    if (NODDING.test(text)) leaks.push(`${rel}: Nodding`);
    const statusHit = status.find(({ forms }) => forms.some((f) => text.includes(f)));
    if (statusHit) leaks.push(`${rel}: guide status banner ("${statusHit.s}")`);
    if (isHtml && glossary.link.test(text)) leaks.push(`${rel}: link to the glossary`);
    if (isSitemap && glossary.sitemap.test(text)) leaks.push(`${rel}: glossary URL in sitemap`);
    if (isHtml && (draft.link.test(text) || zhGuides.link.test(text))) leaks.push(`${rel}: link to a draft page`);
    if (isSitemap && (draft.sitemap.test(text) || zhGuides.sitemap.test(text))) leaks.push(`${rel}: draft URL in sitemap`);
    if (isHtml && proposal.link.test(text)) leaks.push(`${rel}: link to a proposal page`);
    if (isSitemap && proposal.sitemap.test(text)) leaks.push(`${rel}: proposal URL in sitemap`);
    if (PROPOSAL_FILE.test(text)) leaks.push(`${rel}: proposal art reference`);
    if (REVIEW_FONT.test(text)) leaks.push(`${rel}: review font reference`);
    const hit = strings.find(({ forms }) => forms.some((f) => text.includes(f)));
    if (hit) leaks.push(`${rel}: proposal copy ("${hit.s.slice(0, 40)}${hit.s.length > 40 ? '…' : ''}")`);
  }
  return leaks;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const leaks = findDraftLeaks(process.argv[2] || 'dist');
  if (leaks.length) {
    console.error('Draft, proposal or review-copy content leaked into the production build:');
    for (const l of leaks) console.error(`  ${l}`);
    process.exit(1);
  }
}
