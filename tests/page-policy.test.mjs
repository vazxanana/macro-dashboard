import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { build, scriptPolicy } from '../cloudflare/build-page-scripts.mjs';
import { pagePolicy } from '../cloudflare/src/page-policy.mjs';
import { rewrite, headersFor } from '../cloudflare/src/routes.mjs';

const site = JSON.parse(readFileSync(new URL('../vercel.json', import.meta.url)));
const base = headersFor(site.headers, new URL('https://example.org/'))['Content-Security-Policy'];
const pages = build();
const policy = (path, status = 200) => pagePolicy(base, pages, rewrite(site.rewrites, new URL(path, 'https://example.org/')).pathname, status);

test('built pages have bounded per-page script policies, including friendly addresses and revalidation', () => {
  for (const [path, scripts] of Object.entries(pages)) {
    assert.doesNotMatch(scripts, /unsafe-inline|(?<!wasm-)unsafe-eval/);
    assert.ok(policy(path).includes(scripts), path);
    assert.ok(policy(path).length < 8000, path);
    assert.match(policy(path), /object-src 'none'/);
    assert.deepEqual(scripts.match(/https:\/\/[^ ;]*cloudflare[^ ;]*/g), ['https://static.cloudflareinsights.com/beacon.min.js/'], path + ': the visitor counter alone, not its whole host');
  }
  for (const [route, file] of [['/', '/index.html'], ['/pro', '/charts-pro.html'], ['/markets', '/markets.html'], ['/backtest', '/backtest.html']]) {
    assert.ok(pages[file].includes("'sha256-"), file);
    assert.equal(policy(route, 304), policy(file));
  }
  assert.equal(policy('/missing', 404), policy('/404.html'));
  assert.match(policy('/markets'), /script-src-attr 'none'/);
  assert.match(policy('/'), /script-src-attr 'unsafe-hashes' 'sha256-/);
  assert.match(policy('/backtest'), /script-src-attr 'unsafe-hashes' 'sha256-/);
  assert.doesNotMatch(policy('/markets'), /jsdelivr/);
});

test('exact source text is hashed after HTML line normalization, and arbitrary handlers are excluded', () => {
  const block = '  run();\n';
  const hash = createHash('sha256').update(block).digest('base64');
  const markup = '<script src="/app.js"></script><script>  run();\r\n</script><button onclick="other()">Go</button>';
  assert.equal(scriptPolicy('index.html', markup), "script-src 'self' https://static.cloudflareinsights.com/beacon.min.js/ 'sha256-" + hash + "'; script-src-attr 'none'");
  assert.notEqual(scriptPolicy('index.html', markup), scriptPolicy('index.html', markup.replace('run()', 'changed()')));
});
