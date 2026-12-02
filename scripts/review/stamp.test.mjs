import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { stampHtml, stampModule, stampDist, reviewVersion } from './stamp.mjs';

test('stampHtml adds ?v= to every /_review/*.js reference, once', () => {
  const html = '<script type="module" src="/_review/site-review.js"></script>'
    + '<script type="module">import { installGate } from \'/_review/gate.js\'; installGate(document);</script>'
    + '<a href="/_review/comments.html">log</a><script src="/_astro/x.js"></script>';
  const out = stampHtml(html, 'abc123');
  assert.match(out, /src="\/_review\/site-review\.js\?v=abc123"/);
  assert.match(out, /from '\/_review\/gate\.js\?v=abc123'/);
  assert.match(out, /href="\/_review\/comments\.html"/);
  assert.match(out, /src="\/_astro\/x\.js"/);
  assert.equal(stampHtml(out, 'abc123'), out);
});

test('stampModule stamps relative and absolute imports, static and dynamic', () => {
  const js = "import { installGate } from './gate.js';\nimport { a } from \"/_review/sidebar.js\";\nimport './x.js';\nconst m = import('./y.js');\nconst LOG = '/_review/comments.html';";
  const out = stampModule(js, 'v1');
  assert.match(out, /from '\.\/gate\.js\?v=v1'/);
  assert.match(out, /from "\/_review\/sidebar\.js\?v=v1"/);
  assert.match(out, /import '\.\/x\.js\?v=v1'/);
  assert.match(out, /import\('\.\/y\.js\?v=v1'\)/);
  assert.match(out, /'\/_review\/comments\.html'/);
  assert.equal(stampModule(out, 'v1'), out);
});

test('reviewVersion is a short sha or a timestamp', () => {
  assert.match(reviewVersion(), /^[0-9a-z]{4,40}$/);
});

test('stampDist rewrites HTML pages and review modules only', async () => {
  const dist = await mkdtemp(join(tmpdir(), 'stamp-'));
  try {
    await mkdir(join(dist, '_review'));
    await mkdir(join(dist, 'en'));
    await mkdir(join(dist, '_astro'));
    await writeFile(join(dist, 'en/index.html'), '<script type="module" src="/_review/site-review.js"></script>');
    await writeFile(join(dist, '_review/site-review.js'), "import { installGate } from './gate.js';");
    await writeFile(join(dist, '_astro/a.js'), "import { b } from './b.js';");
    assert.equal(await stampDist(dist, 'z9'), 2);
    assert.match(await readFile(join(dist, 'en/index.html'), 'utf8'), /site-review\.js\?v=z9/);
    assert.match(await readFile(join(dist, '_review/site-review.js'), 'utf8'), /gate\.js\?v=z9/);
    assert.equal(await readFile(join(dist, '_astro/a.js'), 'utf8'), "import { b } from './b.js';");
  } finally {
    await rm(dist, { recursive: true, force: true });
  }
});
