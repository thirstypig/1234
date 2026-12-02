import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openComments, logRows, pageHref, formatDay, summary, isAddressed } from '../public/_review/log-model.js';

const C = [
  { page: 'en', text: 'Bigger photo', createdAt: '2026-11-01T18:00:00.000Z', xPercent: 10, yPercent: 20 },
  { page: 'en/about', text: 'Typo', createdAt: '2026-11-03T18:00:00.000Z', resolvedAt: '2026-11-10T18:00:00.000Z', resolvedNote: 'Fixed.' },
  { page: 'zh-hant', text: '字太小', createdAt: '2026-11-04T18:00:00.000Z' },
  { page: 'en/questions/answers', text: 'Q1 · Age\nUsually 7.', createdAt: '2026-11-05T18:00:00.000Z' },
  { page: 'en', text: 'Old fix', createdAt: '2026-10-01T18:00:00.000Z', resolvedAt: '2026-10-02T18:00:00.000Z' },
];

test('a page shows only comments not yet addressed', () => {
  assert.deepEqual(openComments(C).map((c) => c.text), ['Bigger photo', '字太小', 'Q1 · Age\nUsually 7.']);
  assert.deepEqual(openComments(undefined), []);
  assert.equal(isAddressed({ resolvedAt: '' }), false);
});

test('the log lists feedback only, open first then addressed, each newest first', () => {
  const rows = logRows(C);
  assert.deepEqual(rows.map((r) => r.text), ['字太小', 'Bigger photo', 'Typo', 'Old fix']);
  assert.equal(rows[1].pinned, true);
  assert.equal(rows[2].addressed, true);
  assert.equal(rows[2].addressedOn, 'Nov 10, 2026');
  assert.equal(rows[2].note, 'Fixed.');
  assert.equal(rows[0].made, 'Nov 4, 2026');
  assert.deepEqual(summary(rows), { total: 4, open: 2, addressed: 2 });
});

test('thread names map to site addresses; dates are Pacific', () => {
  assert.equal(pageHref('en/about'), '/en/about/');
  assert.equal(pageHref('en'), '/en/');
  assert.equal(pageHref('root'), '/');
  // 2026-12-01 03:00 UTC is still Nov 30 in Alhambra.
  assert.equal(formatDay('2026-12-01T03:00:00.000Z'), 'Nov 30, 2026');
  assert.equal(formatDay('nope'), '');
});

test('review-comments CLI: parses flags and lists open feedback, not the answers thread', async () => {
  const { parseArgs, formatList } = await import('./review-comments.mjs');
  assert.deepEqual(parseArgs(['resolve', 'en/about', '2026-11-02T10:00:00.000Z', '--note', 'Fixed.']),
    { cmd: 'resolve', pos: ['en/about', '2026-11-02T10:00:00.000Z'], flags: { note: 'Fixed.' } });
  assert.deepEqual(parseArgs(['list', '--all']).flags, { all: true });
  const out = formatList(C);
  assert.match(out, /^en  2026-11-01T18:00:00\.000Z\n {4}Bigger photo/);
  assert.doesNotMatch(out, /Typo|Usually 7/);
  assert.match(formatList(C, true), /\[addressed 2026-11-10\] en\/about/);
});

test('review-comments CLI: takes the resolve token from REVIEW_RESOLVE_TOKEN, else from the token file', async () => {
  const { resolveToken, TOKEN_FILE } = await import('./review-comments.mjs');
  assert.match(TOKEN_FILE, /[/\\]\.config[/\\]1234[/\\]resolve-token$/);
  const reads = [];
  const fakeRead = (f) => { reads.push(f); return 'from-file\n'; };
  assert.equal(resolveToken({ REVIEW_RESOLVE_TOKEN: 'from-env' }, fakeRead, '/x/token'), 'from-env');
  assert.deepEqual(reads, [], 'the file is not read when the env var is set');
  assert.equal(resolveToken({}, fakeRead, '/x/token'), 'from-file');
  assert.equal(resolveToken({ REVIEW_RESOLVE_TOKEN: '  ' }, fakeRead, '/x/token'), 'from-file');
  assert.deepEqual(reads, ['/x/token', '/x/token']);
  const missing = () => { throw Object.assign(new Error('ENOENT'), { code: 'ENOENT' }); };
  assert.equal(resolveToken({}, missing, '/x/token'), undefined);
  assert.equal(resolveToken({}, () => '   \n', '/x/token'), undefined);
});

test('approvalRows: approved pages newest first, with approver, date, posted date and link; junk ignored', async () => {
  const { approvalRows } = await import('../public/_review/log-model.js');
  const rows = approvalRows({ approvals: {
    'draft:faq': { approver: 'Dr. Woo', approvedAt: '2026-12-02T18:00:00.000Z', title: 'FAQ', href: '/en/faq/', postedOn: '2027-01-05' },
    'guide:ortho-k-age': { approver: 'Dr. Woo', approvedAt: '2026-12-03T18:00:00.000Z', title: 'Age', href: '/en/guides/ortho-k-age/' },
    'draft:bad': { approver: 1 },
    'draft:odd': { approver: 'Dr. Woo', approvedAt: '2026-12-01T18:00:00.000Z', href: 'https://elsewhere.example/' },
  } });
  assert.deepEqual(rows.map((r) => [r.key, r.title, r.href, r.approvedOn, r.postedOn]), [
    ['guide:ortho-k-age', 'Age', '/en/guides/ortho-k-age/', 'Dec 3, 2026', ''],
    ['draft:faq', 'FAQ', '/en/faq/', 'Dec 2, 2026', 'Jan 5, 2027'],
    ['draft:odd', 'draft:odd', '', 'Dec 1, 2026', ''],
  ]);
  for (const v of [null, {}, { approvals: [] }, { comments: [] }]) assert.deepEqual(approvalRows(v), []);
});

test('review-comments CLI: answered, unanswered, unapprove and posted call the token routes', async () => {
  const { tokenRequest } = await import('./review-comments.mjs');
  assert.deepEqual(tokenRequest('answered', ['Q30', 'Answered', 'by', 'phone']), { path: '/answered', body: { question: 'Q30', note: 'Answered by phone' } });
  assert.deepEqual(tokenRequest('answered', ['Q30']), { path: '/answered', body: { question: 'Q30' } });
  assert.deepEqual(tokenRequest('unanswered', ['Q30']), { path: '/answered', body: { question: 'Q30', undo: true } });
  assert.deepEqual(tokenRequest('unapprove', ['draft:faq']), { path: '/approvals/undo', body: { item: 'draft:faq' } });
  assert.deepEqual(tokenRequest('posted', ['guide:ortho-k-age', '2027-01-19']), { path: '/approvals/posted', body: { item: 'guide:ortho-k-age', date: '2027-01-19' } });
  assert.deepEqual(tokenRequest('posted', ['draft:faq']), { path: '/approvals/posted', body: { item: 'draft:faq' } });
  for (const [cmd, pos] of [['answered', ['30']], ['answered', []], ['unapprove', ['faq']], ['posted', ['proposal:home-hero']]]) assert.ok(tokenRequest(cmd, pos).error, `${cmd} ${pos}`);
  assert.equal(tokenRequest('list', []), null);
});

test('review-comments CLI: sends the token as a Bearer header, never prints it, and there is no approve command', async () => {
  const { main } = await import('./review-comments.mjs');
  const calls = [];
  const out = [];
  const fetchImpl = async (url, init) => { calls.push({ url, init }); return new Response(JSON.stringify({ question: 'Q30', at: 'x', note: 'phone' }), { status: 200 }); };
  await main(['answered', 'Q30', 'phone'], { REVIEW_RESOLVE_TOKEN: 'secret-xyz' }, fetchImpl, (l) => out.push(l));
  assert.equal(calls[0].url, 'https://1234-review-comments.jimmyc316.workers.dev/answered');
  assert.equal(calls[0].init.headers.Authorization, 'Bearer secret-xyz');
  assert.deepEqual(JSON.parse(calls[0].init.body), { question: 'Q30', note: 'phone' });
  assert.deepEqual(out, ['Q30 marked answered (phone)']);
  assert.ok(!out.join('').includes('secret-xyz'));
  await assert.rejects(main(['approve', 'draft:faq'], { REVIEW_RESOLVE_TOKEN: 'secret-xyz' }, fetchImpl, () => {}), /usage/);
  assert.equal(calls.length, 1);
});
