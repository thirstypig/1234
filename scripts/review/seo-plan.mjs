// The review copy's "SEO plan and next steps" page for Dr. Woo (/_review/seo-plan.html, 2026-12-01).
// Generated on every build by scripts/sync-review.mjs, so its guide calendar always matches
// src/content/drafts/en.json. Lives under public/_review/ (git-ignored, generated): scripts/assemble.sh deletes
// dist/_review from the live build, and scripts/draft-guard.mjs fails the deploy on the file or a link to it.

export const SEO_PLAN_FILE = 'public/_review/seo-plan.html';

const TRACK = { 'ortho-k': 'Ortho-K', children: 'Children’s vision', family: 'Family eye health' };
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
/** "2027-01-05" → "Jan 5, 2027" (string slicing: no time zone can shift the day). */
export const shortDate = (iso) => `${MONTHS[Number(iso.slice(5, 7)) - 1]} ${Number(iso.slice(8, 10))}, ${iso.slice(0, 4)}`;

/** The guides in calendar order: [{ date, track, title, href }]. */
export function guideCalendar(drafts) {
  return drafts.pages
    .filter((p) => p.guide)
    .slice()
    .sort((a, b) => (a.plannedDate < b.plannedDate ? -1 : a.plannedDate > b.plannedDate ? 1 : 0))
    .map((p) => ({ date: p.plannedDate, track: TRACK[p.track] ?? p.track, title: p.title, href: `/en/guides/${p.slug}/` }));
}

export function renderSeoPlan(drafts) {
  const guides = guideCalendar(drafts);
  const draftPages = drafts.pages.filter((p) => !p.guide).length;
  const rows = guides
    .map((g) => `        <tr><td data-label="Planned">${esc(shortDate(g.date))}</td><td data-label="Track">${esc(g.track)}</td><td data-label="Guide"><a href="${esc(g.href)}">${esc(g.title)}</a></td></tr>`)
    .join('\n');
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta name="robots" content="noindex, nofollow" />
  <title>SEO plan and next steps</title>
  <style>
    body{margin:0;background:#fafafa;color:#222;font:17px/1.6 system-ui,-apple-system,"Segoe UI",sans-serif}
    main{max-width:860px;margin:0 auto;padding:32px 20px 64px}
    h1{margin:0 0 6px;font-size:28px;line-height:1.25}
    h2{margin:36px 0 8px;font-size:21px;color:#1f3563}
    p{margin:0 0 12px}
    .lead{font-size:18px;color:#333}
    .back{font-size:15px}
    ul,ol{margin:0 0 12px;padding-left:22px}
    li{margin:0 0 6px}
    table{width:100%;border-collapse:collapse;background:#fff;border:1px solid #ddd;font-size:16px}
    th,td{padding:9px 12px;border-bottom:1px solid #e5e5e5;text-align:left;vertical-align:top}
    th{font-size:14px;background:#eef2f9;color:#1f3563}
    td:first-child{white-space:nowrap}
    .phases{list-style:none;padding:0;display:grid;gap:10px}
    .phases li{margin:0;padding:12px 14px;background:#fff;border:1px solid #ddd;border-radius:8px}
    .phases b{display:block}
    .done{border-color:#1d6b3c!important;background:#f1f9f4!important}
    .tag{display:inline-block;padding:1px 8px;border-radius:999px;font-size:13px;font-weight:600;background:#e3f4ea;color:#1d6b3c}
    a{color:#1f3563}
    @media (max-width:640px){
      table,thead,tbody,tr,th,td{display:block}
      thead{position:absolute;left:-9999px}
      tr{border-bottom:1px solid #ddd;padding:8px 0}
      td{border:0;padding:3px 12px}
      td::before{content:attr(data-label) ": ";font-weight:600;color:#1f3563}
    }
  </style>
</head>
<body>
  <main>
    <p class="back"><a href="/en/">Back to the site</a></p>
    <h1>SEO plan and next steps</h1>
    <p class="lead">How we’re helping more families find 1234 Ortho-K Vision Care on Google, what’s already done, and what we need from Dr. Woo. Updated December 1, 2026.</p>

    <h2>What’s fixed and live</h2>
    <p>Most pages were missing the short text Google shows in search results. That’s fixed on every page, in all three languages, since December 1, 2026.</p>
    <ul>
      <li><b>Page titles</b> now say what each page is and where, for example “Ortho-K for children in Alhambra and Walnut.”</li>
      <li><b>Search descriptions</b> on every page, including the five notices, so Google shows our words instead of guessing.</li>
      <li><b>Link previews:</b> a link shared on WeChat, LINE or Facebook now shows the logo and a short summary.</li>
      <li><b>Background details for Google:</b> the clinics’ addresses, phones and Alhambra hours on Home and Contact, and a page trail (Home › How it works › …) on inner pages.</li>
      <li><b>Language settings</b> that tell Google which page is English, Traditional or Simplified Chinese.</li>
      <li>A check now stops any update that would remove these from a page.</li>
    </ul>

    <h2>What parents search for that the site doesn’t answer yet</h2>
    <p>Parents look up cost, insurance, what happens at the first visit, and whether Ortho-K is right for their child before they call. They also search by town, like “ortho-k Alhambra.” We drafted ${draftPages} new pages that answer these. They’re in the Review tab under “New pages,” and they go live once Dr. Woo answers the questions they need (Q1–Q26 on the questions page).</p>
    <p>The clinic pages for Alhambra and Walnut matter most: they’re how Google matches the practice to searches near each clinic.</p>

    <h2>Why “Eye care guides” instead of a blog</h2>
    <ul>
      <li><b>Three topics:</b> Ortho-K, children’s vision, and family eye health. Family topics cover only what the practice treats.</li>
      <li><b>Two guides a month,</b> each reviewed by Dr. Woo, in English and both Chinese scripts.</li>
      <li><b>No dates on the guides.</b> A blog whose last post is old makes a practice look closed. Each guide shows “Reviewed by Dr. Woo” with the date he read it, and gets a yearly check.</li>
      <li><b>No general eye topics</b> like glaucoma or cataracts. National health sites own those searches, and readers far away don’t book.</li>
      <li><b>News goes on Google:</b> holidays, events and reminders work best as short Google Business Profile posts.</li>
    </ul>

    <h2>The plan, step by step</h2>
    <ol class="phases">
      <li class="done"><b>1. Search basics <span class="tag">Done</span></b>Titles, descriptions, link previews and background details on every page. Live since December 1, 2026.</li>
      <li><b>2. The new pages</b>Clinic pages first, then cost and insurance, parent questions and the first visit. Starts when Dr. Woo answers Q1–Q26.</li>
      <li><b>3. Chinese versions of the new pages</b>Each page follows in Traditional and Simplified Chinese after James approves its English.</li>
      <li><b>4. Eye care guides</b>All ${guides.length} guides for 2027 are drafted in all three languages. Each goes live after Dr. Woo reads it and answers its questions (Q27–Q79).</li>
    </ol>

    <h2>The ${guides.length} eye care guides for 2027</h2>
    <p>Each is on this review site now, marked “not published yet.” The dates are when we plan to publish them, two a month.</p>
    <table>
      <thead><tr><th scope="col">Planned</th><th scope="col">Track</th><th scope="col">Guide</th></tr></thead>
      <tbody>
${rows}
      </tbody>
    </table>

    <h2>What we need from Dr. Woo</h2>
    <ul>
      <li><b>Answer the questions page</b> (the To do tab lists the open questions). Two answers unlock the most: <b>Q30</b>, which Ortho-K age range is right (the site says 5–45 in one place and 7–18 in another), and <b>Q38</b>, same-day and after-hours care.</li>
      <li><b>Read the guides,</b> two at a time, starting with January’s. Leave notes with the yellow Feedback tab.</li>
      <li><b>Pick a logo</b> (the logo options page, /en/logo-options/).</li>
      <li><b>Approve the new homepage wording</b> (marked PROPOSAL on the Home page).</li>
      <li><b>Confirm the current Chinese name:</b> 兒童近視防治中心 (on the logo) or 1234兒童視力矯正中心 (on the site).</li>
      <li><b>Ask happy families for a Google review.</b> Reviews help the practice show up on the map.</li>
    </ul>

    <h2>Alongside, every month</h2>
    <ul>
      <li>New Google reviews from families.</li>
      <li>A Google Business Profile post every week or two.</li>
      <li>The same name, address and phone on Google, Yelp, Apple Maps and Bing.</li>
    </ul>
  </main>
  <script type="module">import { installGate } from '/_review/gate.js'; installGate(document);</script>
</body>
</html>
`;
}
