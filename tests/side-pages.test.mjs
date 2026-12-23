// node --test tests/side-pages.test.mjs — the pages around the desk (9 Nov 2026 quality pass): /macro, /veteran/, the Edge lab's
// one-file summary, the shared side-page assets and the gold terminal's placeholder fixes
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { execFileSync } from 'node:child_process';
import { slimStudy, slimCandidate, equityOf, EQ_POINTS } from '../research/edge/lab-summary.mjs';

const src = (p) => fs.readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

test('ChronosTrade on a phone: the switch has no outer ring to scroll; one <h1> once signed in (6 Dec 2026)', () => {
  const css = src('assets/soft.css');
  const phone = css.slice(css.indexOf('@media (max-width: 760px) {\n  html:root body:not(:has(.top-actions)) header.top .hdr-sw {'));
  const block = phone.slice(0, phone.indexOf('\n}\n'));
  assert.match(block, /header\.top \.hdr-sw::before \{ inset: 0 !important; \}/, 'the ring of a switch that scrolls sits on its edge');
  assert.match(src('backtest.html'), /\.hdr-sw::before \{[^}]*inset: -1\.5px/, 'ChronosTrade still draws the ring the rule answers');
  assert.match(css, /html:root body \.mx-vh \{ position: absolute !important; width: 1px; height: 1px;[^}]*clip: rect\(0 0 0 0\)/);
  for (const f of ['backtest.html', 'out/backtest.html']) {
    const html = src(f), app = html.indexOf('<main class="wrap" id="app" hidden>');
    assert.ok(app > 0, f);
    assert.match(html.slice(app, app + 120), /^<main class="wrap" id="app" hidden>\n  <h1 class="mx-vh">ChronosTrade: the replay lab<\/h1>/, f);
    assert.equal((html.match(/<h1[\s>]/g) || []).length, 2, f + ': the app\'s and the sign-in gate\'s, never both shown');
  }
});

test('side pages 481-760 px: the header keeps the mark, so the named switch shows every place (6 Dec 2026)', () => {
  const css = src('assets/soft.css'), at = css.indexOf('/* 6 Dec 2026: from 481 to 760 px');
  assert.ok(at > 0);
  const block = css.slice(at, css.indexOf('\n}\n', at) + 3);
  assert.match(block, /@media \(max-width: 760px\)/);
  assert.match(block, /body:not\(:has\(\.top-actions\)\) header\.top \.brand :is\(\.wm-a, \.wm-d\) \{ position: absolute; width: 1px;/, 'the wordmark is visually hidden; the link keeps its name');
  assert.match(block, /header\.top :is\(\.crumb, \.brand\.here, \.crumb \+ \.brand\) \{ display: none; \}/);
  assert.match(src('edge-lab.html'), /@media \(max-width: 600px\) \{ \.top \.check \.when, \.btn-t \{ display: none; \} \}/);
  assert.match(src('edge-lab.html'), /<button class="btn" id="refresh" type="button" aria-label="Check for new results">/, 'the icon-only button keeps its name');
});
const scripts = (html) => [...html.matchAll(/<script(\s[^>]*)?>([\s\S]*?)<\/script>/gi)].filter((m) => !/\bsrc=/.test(m[1] || '') && m[2].trim()).map((m) => m[2]);

test('Edge lab summary keeps exactly what the page reads', () => {
  const d = { system: 'NQ', variantsTried: 12, verdict: { verdict: 'FAILS', P1: false, big: [1, 2, 3] }, prereg: 'x'.repeat(5000), trades: [{ a: 1 }],
    baseline: { A: { is: { exp: 0.1, n: 10, extra: 1 }, oos: { exp: -0.1, n: 5, wr: 0.4, maxDD: 3, t: -1, junk: [1] } }, note: 'skip' },
    candidates: [{ rule: 'r1', verdict: 'PASS', is: { exp: 0.2, n: 9 }, oos: { exp: 0.1, n: 4, wr: 55, maxDD: 2, t: 2.1, sharpe: 9 }, years: { 2020: { exp: 0.1, n: 3, list: [1] }, 2021: 0.2 }, grid: [1, 2] }],
    best: 0, years: [{ year: 2020, R: 1.5, n: 2, x: 1 }], notes: ['a', 'b'] };
  const s = slimStudy(d);
  assert.deepEqual(s.verdict, { verdict: 'FAILS' });
  assert.equal(s.prereg, undefined); assert.equal(s.trades, undefined);
  assert.deepEqual(s.baseline, { A: { is: { exp: 0.1, n: 10 }, oos: { exp: -0.1, n: 5, wr: 0.4, maxDD: 3, t: -1 } } });
  assert.deepEqual(s.candidates[0], { rule: 'r1', verdict: 'PASS', is: { exp: 0.2, n: 9 }, oos: { exp: 0.1, n: 4, wr: 55, maxDD: 2, t: 2.1 }, years: { 2020: { exp: 0.1, n: 3 }, 2021: 0.2 } });
  assert.equal(s.best, 0); assert.deepEqual(s.years, [{ year: 2020, R: 1.5, n: 2 }]); assert.deepEqual(s.notes, ['a', 'b']);
  assert.deepEqual(slimStudy({ verdict: { ranking: [1] } }).verdict, {}, 'an object verdict without a known key stays empty (the page reads it as no verdict)');
  assert.deepEqual(slimCandidate({ rule: 'x', verdict: { primary: 'FAIL', more: 1 } }).verdict, { primary: 'FAIL' });
});

test('the build writes lab.json for every published study, far smaller than the result files', () => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'edge-'));
  execFileSync(process.execPath, ['research/edge/build.mjs', out], { stdio: 'pipe' });
  const dir = path.join(out, 'research', 'edge'), ix = JSON.parse(fs.readFileSync(path.join(dir, 'index.json'), 'utf8')), lab = JSON.parse(fs.readFileSync(path.join(dir, 'lab.json'), 'utf8'));
  assert.deepEqual(lab.topics.map((t) => t.topic), ix.topics.map((t) => t.topic)); assert.equal(lab.generated, ix.generated);
  let full = 0; for (const t of ix.topics) if (t.result) full += fs.statSync(path.join(dir, t.topic, 'result.json')).size;
  const size = fs.statSync(path.join(dir, 'lab.json')).size;
  assert.ok(size < full / 10 && size < 700000, `lab.json ${size} B vs ${full} B of result.json`);   // 700 KB since 6 Dec 2026: each study's title from its report (about 50 KB)
  assert.ok(lab.topics.filter((t) => t.valid).every((t) => t.data && typeof t.data === 'object'));
  const eq = lab.topics.filter((t) => t.data && t.data.equity);
  assert.ok(eq.length >= 1 && eq.every((t) => t.data.equity.pts.length <= EQ_POINTS && !t.data.trades), 'equity curves only where a study lists its trades, sampled, never the raw list');
  fs.rmSync(out, { recursive: true, force: true });
});

test('Edge lab: reads lab.json first, revalidates instead of re-downloading, report-only studies are not "Running"', () => {
  const h = src('edge-lab.html');
  assert.match(h, /getJSON\(BASE \+ 'lab\.json'\)\.then\(fromLab\)\.catch\(function \(e\) \{ if \(absent\(e\)\) return loadEach\(\); throw e; \}\)/);   // one file at a time only where lab.json does not exist
  assert.ok(!/cache: 'no-store'/.test(h)); assert.match(h, /cache: 'no-cache'/);
  assert.match(h, /status: e\.report \? 'report' : 'missing'/); assert.match(h, /Written report only/);
  assert.match(h, /href="assets\/mx-page\.css"/); assert.match(h, /src="assets\/mx-nav\.js" defer/);
  assert.match(h, /class="hdr-sw" data-mx-members hidden/);
});

test('/macro: the landing page is gone (17 Nov 2026); /macro goes to the Macro desk, and the build makes no out/macro/', () => {
  assert.ok(!fs.existsSync(new URL('../index.html', import.meta.url)), 'index.html (the /macro landing) removed');
  assert.ok(!fs.existsSync(new URL('../assets/index-C0AwpGdj.js', import.meta.url)));
  assert.doesNotMatch(src('scripts/build.sh'), /out\/macro|cp index\.html/);
});

test('/veteran/: sends the visitor to the Macro desk\'s Library tab (one library since 4 Dec 2026); the files stay next to index.json', () => {
  assert.ok(!fs.existsSync(new URL('../scripts/veteran-library.html', import.meta.url)), 'the reader page of its own is gone');
  assert.match(src('scripts/veteran-index.mjs'), /writeFileSync\(path\.join\(OUT, 'index\.html'\), REDIRECT\)/);
  const out = src('out/veteran/index.html'); assert.match(out, /location\.replace\('\/macro-desk#tab-library'\)/); assert.match(out, /url=\/macro-desk#tab-library/);
  const md = src('macro-desk.html'); assert.match(md, /#tab-library/); assert.match(md, /\^#tab-\(library\|cot\|ledger\|source\|debate\)\$/);
  assert.ok(fs.existsSync(new URL('../out/veteran/index.json', import.meta.url)), 'the Library tab reads /veteran/index.json');
});

test('shared side-page assets: tokens for every theme, 44 px controls on touch screens, /api/me asked once', () => {
  const css = src('assets/mx-page.css'), js = src('assets/mx-nav.js');
  assert.match(css, /:root\[data-theme="light"\]/); assert.match(css, /:root\[data-theme="midnight"\]/); assert.match(css, /prefers-color-scheme: light/);
  assert.match(css, /@media \(pointer: coarse\) \{ :root \{ --tap: 44px; \} \}/);
  assert.match(js, /fetch\('\/api\/me'/); assert.match(js, /window\.MX_ME/); assert.doesNotThrow(() => new vm.Script(js));
  assert.match(src('scripts/stamp-assets.mjs'), /macro-dashboard\\\/\)\?assets/);
});


// 9 Nov 2026 design pass: equity curves in lab.json, the Edge lab's visuals, the gold terminal's hero / chart / tokens
test('equity curve: sampled cumulative R from the study\'s own trades; drawdown from the full series; none without R', () => {
  const trades = []; for (let i = 0; i < 200; i++) trades.push({ d: `2020-01-${String(1 + (i % 28)).padStart(2, '0')}`, R: i === 101 ? -40 : 0.5 });
  const e = equityOf(trades);
  assert.equal(e.n, 200); assert.equal(e.pts.length, EQ_POINTS); assert.equal(e.pts.at(-1), e.total);
  assert.equal(e.total, 199 * 0.5 - 40); assert.equal(e.maxDD, 40, 'a one-trade trough the sampling may skip still sets the drawdown');
  assert.equal(e.from, '2020-01-01');
  assert.equal(equityOf(trades.slice(0, 5)), undefined, 'too few trades');
  assert.equal(equityOf([...trades, { d: 'x' }]), undefined, 'any trade without a numeric R: no curve');
  assert.equal(equityOf([[1, 2]]), undefined);
  const s = slimStudy({ system: 'X', trades }); assert.ok(s.equity); assert.equal(s.trades, undefined);
  assert.equal(slimStudy({ system: 'X' }).equity, undefined);
  assert.ok(JSON.stringify(s).length < 800, 'a curve stays a few hundred bytes');
});

test('Edge lab visuals: verdict donut with words, IS vs OOS bars with t, equity line, tooltips on hover and tap', () => {
  const h = src('edge-lab.html');
  for (const c of scripts(h)) assert.doesNotThrow(() => new vm.Script(c));
  assert.match(h, /function summary\(counts, total, done\)/); assert.match(h, /class="donut"/); assert.match(h, /<title>/);
  assert.match(h, /\['pass', counts\.pass, 'Pass', '--buy'\], \['fail', counts\.fail, 'Fail'/, 'each arc has a word in the legend');
  assert.match(h, /function ioBars\(b, base\)/); assert.match(h, /class="iob" role="img" aria-label="/); assert.match(h, /could be noise/);
  assert.match(h, /function equityLine\(eq\)/); assert.match(h, /equityLine\(d\.equity\)/);
  assert.match(h, /addEventListener\('pointerdown'[\s\S]{0,200}closest\('\[data-tip\]'\)/, 'tap shows the tooltip too');
  assert.match(h, /#groups:has\(> \.loading\) \{ min-height: 100vh; \}/, 'the rows land without moving the footer');
  for (const m of h.matchAll(/font(?:-size)?:[^;{}]*?(\d+(?:\.\d+)?)px/g)) assert.ok(+m[1] >= 12, `text at ${m[1]}px`);
});

test('keyboard pass (6 Dec 2026): a fixed skip link on every page, and Escape in the market list hands focus back', () => {
  const rd = (f) => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
  const nav = rd('assets/mx-nav.js'), soft = rd('assets/soft.css'), desk = rd('market-structure.html');
  // pages with the shared header and no skip link of their own get one, first in the tab order, aimed at the visible <main>
  assert.match(nav, /if \(!document\.body \|\| document\.querySelector\('a\.skip'\)\) return;/);
  assert.match(nav, /document\.body\.insertBefore\(a, document\.body\.firstChild\)/);
  assert.match(nav, /ev\.preventDefault\(\); if \(!t\) return;/, 'never changes the hash');
  for (const f of ['backtest.html', 'live.html', 'macro-desk.html']) {
    const h = rd(f);
    assert.match(h, /assets\/mx-nav\.js/, f + ' loads the shared header script');
    assert.match(h, /<main\b/, f + ' has a <main> to skip to');
  }
  // fixed, so a focused skip link is on screen however far the page is scrolled
  assert.match(soft, /html:root body a\.skip \{ position: fixed;[^}]*transform: translateY\(calc\(-100% - 24px\)\);/);
  assert.match(soft, /html:root body a\.skip:focus \{ transform: none;/);
  assert.match(desk, /if \(ev\.key === 'Escape'\) \{ mkBox\.open = false; const b = document\.getElementById\('ms-mk-btn'\); if \(b\) b\.focus\(\); \}/);
});





