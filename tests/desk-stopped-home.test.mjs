// node --test tests/desk-stopped-home.test.mjs — the forward card, the robustness audit's list and Home say what stopped (6 Dec 2026,
// docs/notes/desk.md "Stopped systems on Home and the forward card"). Display only: config.systemsOff, shadowCut and councilObsidian
// are read, never written. Offline, page source only.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const html = fs.readFileSync(new URL('../market-structure.html', import.meta.url), 'utf8');
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const dTxt = (s) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s || ''); return m ? (+m[3]) + ' ' + MON[+m[2] - 1] + ' ' + m[1] : ''; };
const CFG = { systemsOff: ['mcycle', 'gtl', 'nq-open', 'mosha-bo'], shadowCut: { all: 1796370224 }, councilObsidian: { on: true, from: '2026-12-04T22:43:42Z' } };

test('forward card: no "a paper shadow since" for the Mosha cycle; the foot says it stopped on 3 Dec and the book on 4 Dec', () => {
  const foot = html.slice(html.indexOf('id="ms-fwd-foot"'), html.indexOf('</p>', html.indexOf('id="ms-fwd-foot"')));
  assert.doesNotMatch(foot, /a paper shadow since/);
  assert.match(foot, /<span id="ms-fwd-mc">[^<]+<\/span><span id="ms-fwd-cob"><\/span>$/);
  const a = html.indexOf('  function stopNote(cfg)'), src = html.slice(a, html.indexOf('  // Home\'s one line (18 Nov 2026)', a));
  const els = { 'ms-fwd-mc': { textContent: '' }, 'ms-fwd-cob': { textContent: '' } };
  const foot2 = new Function('dTxt', '$', src + '; return foot;')(dTxt, (id) => els[id]);
  foot2(CFG);
  assert.equal(els['ms-fwd-mc'].textContent, "The Mosha cycle (live on paper 11-14 Nov by your choice, then a paper shadow until it stopped on 3 Dec 2026) is not part of the protocol's book and is not counted here.");
  assert.match(els['ms-fwd-cob'].textContent, /^ Since 4 Dec 2026 the council trades the Obsidian desk: Gold trend and Gold daily engulf record no new trade/);
  foot2({});
  assert.equal(els['ms-fwd-cob'].textContent, '', 'nothing claimed without the switch');
  assert.doesNotMatch(els['ms-fwd-mc'].textContent, /stopped/);
  assert.match(html, /render\(\) \{[^]*?chart\(F\); foot\(C && C\.config\);/);
});

test("This week's robustness list: a stopped council system's live claim says when it stopped; ICT stays live", () => {
  const a = html.indexOf('function stopTxt(cfg, s)'), src = html.slice(a, html.indexOf('function renderDecay(D, B)'));
  const dmU = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
  const robStat = new Function('arr', 'num', 'dmU', src + '; return robStat;')((v) => Array.isArray(v) ? v : [], (v) => typeof v === 'number' && isFinite(v), dmU);
  assert.equal(robStat(CFG, { name: 'NQ New York open run (council replay)', status: 'live (paper)' }), 'stopped 3 Dec 2026 (was live on paper)');
  assert.equal(robStat(CFG, { name: 'Gold replica (council replay)', status: 'live (paper)' }), 'stopped 4 Dec 2026 (was live on paper)');
  assert.equal(robStat(CFG, { name: 'ICT A-setups (desk replay)', status: 'live (paper desk + cTrader demo mirror)' }), 'live (paper desk + cTrader demo mirror)');
  assert.equal(robStat(CFG, { name: 'Gold replica', status: 'research' }), 'research');
  assert.equal(robStat({}, { name: 'Gold replica', status: 'live (paper)' }), 'live (paper)', 'running systems unchanged');
  assert.match(html, /nStop \? 'Systems the audit lists as live \(' \+ live\.length \+ ', ' \+ nStop \+ ' since stopped\)' : 'Live systems \(' \+ live\.length \+ '\)'/);
});

test('Home: the headline, Open now and the shadow list say the council and its shadows stopped, redrawn when config arrives', () => {
  const a = html.indexOf('  function stopped() {'), src = html.slice(a, html.indexOf('  function drawToday() {', a));
  const run = (cfg) => new Function('window', src + '; return stopped();')({ MS_COUNCIL: { config: cfg } });
  assert.deepEqual(run(CFG), { sh: true, cob: '4 Dec 2026' });
  assert.deepEqual(run({}), { sh: false, cob: '' });
  assert.match(html, /no new trade since ' \+ S\.cob \+ ', when the council moved to the Obsidian desk\./);
  assert.match(html, /sh \? \(S\.sh \? 'only shadows from before 3 Dec' : 'none of our own'\)/);
  assert.match(html, /\(S\.sh \? 'run to their exit' : 'followed on paper'\)/);
  assert.match(html, /stp \? 'Shadow, from before the 3 Dec stop' : 'Shadow, followed on paper'/);
  assert.match(html, /addEventListener\('ms:council', function \(\) \{ drawNeed\(\); sums\(\); drawReview\(\); drawToday\(\); drawOpen\(\); drawTrades\(\); \}\)/);
  assert.match(html, /document\.addEventListener\('ms:council', open\);/);
  assert.match(html, /scan ' \+ new Date\(at\)\.toLocaleTimeString\('en-GB', \{ hour: '2-digit', minute: '2-digit', timeZone: 'UTC' \}\) \+ ' UTC'/, 'one clock: UTC, 24 hours');
});

test('Systems: the engine setups line has no "yet" while the shadow cut is on', () => {
  assert.match(html, /cfg\.shadowCut && \+cfg\.shadowCut\.all > 0 \? 'no engine setup trades live: they record no new trade since 3 Dec 2026' : 'no engine setup trades live yet'/);
});
