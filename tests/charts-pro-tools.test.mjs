// node --test tests/charts-pro-tools.test.mjs: the Desk's chart tools on X Charts (4 Dec 2026, step 1c of "the charts and chart pro
// should be one"): the Desk's indicator library copied in at build (one source), members' own Pine / MetaTrader scripts (the Desk's
// interpreter and store), the volume profile.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const rd = (f) => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const bars = (n = 400) => { const B = []; let p = 100; for (let i = 0; i < n; i++) { const o = p; p += Math.sin(i / 7) * 2 + 0.1; B.push({ time: 1.79e9 + i * 3600, open: o, high: Math.max(o, p) + 1, low: Math.min(o, p) - 1, close: p, volume: 100 + (i % 13) }); } return B; };
function proCore(extra) {
  const h = rd('out/charts-pro.html'), m = /<script id="ms-ind">([\s\S]*?)<\/script>/.exec(h); assert.ok(m, 'the library is in the built page');
  const ctx = { Math, Array, Number, Object, JSON, isFinite, Infinity, NaN, Intl, Date, String, Map, Set }; ctx.window = ctx; Object.assign(ctx, extra || {});
  vm.createContext(ctx); vm.runInContext(m[1], ctx); vm.runInContext(rd('assets/cp-core.js'), ctx); return ctx;
}

test('the Desk indicator library is copied into /pro unchanged and stays pure', () => {
  const ms = rd('market-structure.html'), a = ms.indexOf('// @ms-ind:start'), b = ms.indexOf('// @ms-ind:end'); assert.ok(a > 0 && b > a);
  const src = ms.slice(a, b); assert.ok(rd('out/charts-pro.html').includes(src.trim()), 'built copy matches');
  assert.doesNotMatch(src, /document\.|localStorage|fetch\(|window\./, 'pure');
});

test('every Desk study Pro lacked is a Pro indicator now, and computes on candles', () => {
  const C = proCore().CPC, B = bars();
  for (const k of C.DESK_ADD) { const d = C.IND[k]; assert.ok(d && d.desk, k);
    const x = C.cleanInd([{ t: k, p: {} }])[0]; const o = d.out(B, x.p, x); assert.ok(o.length >= 1, k + ' has lines');
    assert.ok(o.some((l) => l.v.filter((v) => v != null && Number.isFinite(v)).length > B.length / 2), k + ' has values'); }
  assert.equal(C.cleanInd([{ t: 'psar', p: { step: 0.035, max: 0.3 } }])[0].p.step, 0.035, 'decimal inputs kept');
  assert.equal(C.cleanInd([{ t: 'psar', p: { step: 99 } }])[0].p.step, 0.02, 'out of range: the default');
  assert.equal(C.IND.cvd.cum, true, 'a running total recomputes whole');
});

test('members\' scripts: kept with their id, the Desk store and interpreter, no network during evaluation', () => {
  const C = proCore().CPC;
  assert.equal(JSON.stringify(C.cleanInd([{ t: 'custom', sid: 'stest1', p: {} }, { t: 'custom', p: {} }, { t: 'customosc', sid: '<x>', p: {} }]).map((x) => x.sid)), '["stest1"]');
  const src = rd('assets/cp-scripts.js');
  // Only private account save and the explicit publication or repair actions use network transport.
  const explicitSave = /fetch\('\/api\/tester',\{method:'POST',credentials:'same-origin',headers:\{'Content-Type':'application\/json'\},body:JSON\.stringify\(\{action:'pineSave',name,source:code\}\)\}\)/g;
  assert.equal((src.match(explicitSave)||[]).length,1,'one explicit account save endpoint');
  const publicationTransport = /fetch\('\/api\/tester',\{method:'POST',credentials:'same-origin',headers:\{'Content-Type':'application\/json'\},body:JSON\.stringify\(body\),signal\}\)/g;
  assert.equal((src.match(publicationTransport)||[]).length,1,'one shared explicit-action transport for publication and repair');
  assert.match(src,/!revoke&&!consent\.checked/,'publishing requires explicit consent');
  assert.match(src,/if\(!accepted\)\{status\.textContent='Cancelled\. Your source was not sent\.'/,'repair requires an explicit yes before passing source');
  assert.doesNotMatch(src.replace(explicitSave,'').replace(publicationTransport,''), /fetch\(|XMLHttpRequest|\beval\(|new Function/, 'no other network, no eval');
  assert.match(src,/if\(!confirm\('Save a new private account script named '/,'explicit save confirmation');
  assert.match(src, /'ms-scripts-' \+ who/, 'the Desk\'s own store');
  const store = {}, ctx = { localStorage: { getItem: (k) => store[k] || null, setItem: (k, v) => { store[k] = v; } }, setTimeout, fetch: () => { throw Error('indicator evaluation must not make network requests'); } };
  ctx.window = ctx; vm.createContext(ctx); vm.runInContext(rd('assets/ms-script.js'), ctx); vm.runInContext(rd('assets/astraea-htf.js'), ctx); vm.runInContext(rd('assets/cp-core.js'), ctx); vm.runInContext(src, ctx);
  store['ms-scripts-owner'] = JSON.stringify([{ id: 'stest1', name: 'Two EMAs', lang: 'pine', code: '//@version=5\nindicator("Two EMAs", overlay=true)\nplot(ta.ema(close, 9))\nhline(100)', osc: false, at: 1 }]);
  ctx.CPS.setWho('owner'); const out = ctx.CPS.calc(bars(), 'stest1');
  assert.equal(out.length, 2); assert.equal(out[1].dash, 1, 'a level as a dashed line');
  assert.equal(ctx.CPS.calc(bars(), 'nope').length, 0);
  const html = rd('charts-pro.html'); for (const f of ['ms-script.js', 'cp-scripts.js', 'ms-vprof.js']) assert.ok(html.includes('/assets/' + f), f);
});

test('the volume profile reads Pro\'s list through window.msInd', () => {
  const js = rd('assets/charts-pro.js');
  assert.match(js, /window\.msInd = \{ list: \(\) => S\.ind\.filter\(\(x\) => x\.t === 'vprof'/);
  const C = proCore().CPC; assert.equal(JSON.stringify(C.cleanInd([{ t: 'vprof', p: { rows: 500, va: 70 } }])[0].p), '{"rows":60,"va":70}');
});

test('the paper trading account on /pro is the Desk script, fed by Pro, with the Desk instrument table copied in', () => {
  const h = rd('out/charts-pro.html'), ms = rd('market-structure.html'), js = rd('assets/charts-pro.js');
  const a = ms.indexOf('// @ms-inst:start'), b = ms.indexOf('// @ms-inst:end'); assert.ok(a > 0 && b > a, 'marks');
  assert.ok(h.includes(ms.slice(a, b).trim()), 'the instrument table is the Desk copy');
  assert.match(h, /window\.MS_INST\s*=/); assert.match(h, /<style id="ms-pp-css">/, 'the panel styles are the Desk copy');
  assert.match(h, /<section id="ms-pp"[^>]*hidden><\/section>/); assert.match(h, /src="\/assets\/xc-canvas\.js[^"]*" defer/);
  const source = rd('charts-pro.html');
  assert.match(source, /src="\/assets\/ms-paper\.js[^"]*" defer/);
  assert.match(h, /window\.msPaperOn = function/, 'the same switch as the Desk (ms-pp-on), set before paint');
  assert.ok(source.indexOf('ms-paper.js') > source.indexOf('charts-pro.js'), 'the host is set before the account starts (or it waits for ms:paperhost)');
  assert.match(js, /window\.msPaperHost = \{/); assert.match(js, /dispatchEvent\(new Event\('ms:paperhost'\)\)/);
  assert.match(js, /data-t="pp"/, 'the switch is in Tools');
  // every order keeps a stop: the engine refuses an order without one, and Pro never builds an order itself
  assert.doesNotMatch(js, /MS_PAPER\.order|BT\.(open|order)\(/);
  const m = { exports: {} }; vm.runInNewContext(rd('assets/ms-paper.js'), { module: m, window: {}, Math, Number, JSON, Date, Object, Array, String, Infinity, NaN, isFinite, Error });
  const P = m.exports, acct = { risk: 1 };
  assert.throws(() => P.order(acct, 'xau', { side: 'buy', price: 3800, stop: null }, 1.79e9), /needs a stop/);
  assert.throws(() => P.order(acct, 'xau', { side: 'buy', price: 3800, stop: 3810 }, 1.79e9), /stop must be below/);
});

test('the structure assistant and the market phase on /pro: the Desk files, fed from closed candles of the active market', () => {
  const h = rd('out/charts-pro.html'), js = rd('assets/charts-pro.js'), mk = rd('assets/cp-markup.js');
  assert.match(h, /<style id="ms-sa-css">/, 'the panel styles are the Desk copy'); assert.match(h, /data-sa-slot/); assert.match(rd('charts-pro.html'), /ms-phase\.js/); assert.match(h, /xc-canvas\.js/);
  assert.match(js, /window\.msStructFacts = \(\) =>/); assert.match(js, /MK\.facts\(S\.cells\[S\.act\]\.k/);
  const f = mk.slice(mk.indexOf('async function facts('), mk.indexOf('window.CPM ='));
  assert.match(f, /A\.n/, 'closed candles only: the slice analysed'); assert.match(f, /cycleNow\(\)/); assert.match(f, /msInternalLeg\(/); assert.match(f, /msStage\(/); assert.match(f, /msPath\(/);
  assert.match(f, /finally \{ panes = P0;/, 'the painted chart keeps its own analysis');
  assert.doesNotMatch(f, /fetch\(|localStorage/);
  assert.match(js, /P\.fromChart\(await bars\(k, tf, q\(tf\)\), SEC\[tf\], 0, now\)/, 'the phase reads closed candles in UTC');
});

test('yearly candles from monthly ones, the percent scale, bid / ask lines and a compare line are kept in the saved layout', () => {
  const C = proCore().CPC, mo = []; for (let y = 2019; y <= 2021; y++) for (let m = 0; m < 12; m++) mo.push({ time: Date.UTC(y, m, 1) / 1000, open: 100 + m, high: 110 + m + y - 2019, low: 90 - m, close: 101 + m, volume: 1 });
  const Y = C.yearOf(mo); assert.equal(Y.length, 3); assert.equal(Y[0].time, Date.UTC(2019, 0, 1) / 1000); assert.equal(Y[0].open, 100); assert.equal(Y[0].close, 112); assert.equal(Y[0].high, 121); assert.equal(Y[0].low, 79); assert.equal(Y[0].volume, 12);
  assert.equal(C.yearOf(mo.slice(5)).length, 2, 'a first year read from mid-year is left out (never merged over the whole one)');
  assert.equal(C.parseTf('y'), '1Y'); assert.ok(C.TF['1Y']);
  const s = C.normState({ pct: true, ba: true, cells: [{ k: 'xau', tf: '1Y', cmp: 'xag' }, { k: 'eurusd', tf: '1h', cmp: 'eurusd' }, { k: 'xau', tf: '1h', cmp: 'nope' }] });
  assert.equal(s.pct, true); assert.equal(s.ba, true); assert.equal(s.cells[0].tf, '1Y'); assert.equal(s.cells[0].cmp, 'xag');
  assert.equal(s.cells[1].cmp, undefined, 'not against itself'); assert.equal(s.cells[2].cmp, undefined, 'a known market only');
  assert.equal(C.normState({ log: true, pct: true }).pct, false, 'one price-scale mode');
  const js = rd('assets/charts-pro.js'); assert.match(js, /cmpS\.applyOptions\(\{ visible: !c\.replay \}\)/, 'the replay never shows the other market ahead');
  assert.match(js, /const modeOf = \(c\) => \(S\.cells\[c\.i\]\.cmp \? 2 :/, 'a compare line reads in percent');
});

test('crypto on /pro: Kraken candles through the site candle service, its own timeframes only, no stream', () => {
  const C = proCore().CPC; for (const k of ['btc', 'eth', 'sol', 'xrp']) { assert.equal(C.BY[k].group, 'crypto', k); assert.ok(C.CRYPTO.has(k)); }
  assert.equal(C.tfOk('btc', '1h'), true); assert.equal(C.tfOk('btc', '30s'), false); assert.equal(C.tfOk('xau', '30s'), true);
  assert.equal(C.normState({ cells: [{ k: 'eth', tf: '1w' }] }).cells[0].tf, '1h', 'a saved crypto chart on a timeframe Kraken lacks opens on 1h');
  for (const tf of C.CRYPTO_TF) assert.ok(C.TF[tf], tf);
  const src = rd('api/bars.js'), m = /KI = Object\.assign\(Object\.create\(null\), (\{[^}]*\})\)/.exec(src); assert.ok(m); const KI = new Function('return ' + m[1])();
  assert.equal(JSON.stringify(Object.keys(KI).filter((t) => t !== '1w').sort()), JSON.stringify(C.CRYPTO_TF.slice().sort()), 'the timeframes the service has for Kraken (1w: the Markets page\'s monthly history)'); assert.match(src, /btc: 'XBTUSD', eth: 'ETHUSD', sol: 'SOLUSD', xrp: 'XRPUSD'/);
  const js = rd('assets/charts-pro.js'); assert.match(js, /const src = C\.CRYPTO\.has\(k\) \? 'src=kraken&' : ''/); assert.match(js, /filter\(\(k\) => !C\.noStream\(k\)\)/, 'no stream for crypto (or gold in yuan)'); assert.match(rd('assets/cp-core.js'), /const noStream = \(k\) => FUTURES\.has\(k\) \|\| CRYPTO\.has\(k\) \|\| NOSTREAM_X\.has\(k\);/);
});

test('guests on /pro: candles, indicators and drawings; the markup on gold; paper, phase and the assistant behind a sign-in', () => {
  const js = rd('assets/charts-pro.js'), h = rd('out/charts-pro.html'), ms = rd('market-structure.html');
  assert.match(js, /if \(j && !j\.account\) \{ GUEST = true; document\.documentElement\.dataset\.role = 'public';/, 'a guest is the public role');
  // 22 Dec 2026: a guest has the markup on gold alone, and never the council's trades, the Mosha layer, the next setup, the ICT markup or the news file
  assert.match(js, /const GUEST_MK = 'xau', GUEST_OFF = \{ ct: false, mosha: false, next: false, ict: false, news: false \};/);
  assert.match(js, /mkShow = \(\) => \(GUEST \? \{ clean: true, \.\.\.S\.mk\.show, \.\.\.GUEST_OFF \} : S\.mk\.show\)/, 'the caps win over what the browser kept');
  assert.match(js, /on = !!S\.mk\.on && mkFree\(k\) && c\.i < S\.n && !built\(c\);/); assert.ok(!/MK\.(want|paint)\([^;]*S\.mk\.show/.test(js), 'the reader is never handed the raw switches');
  assert.match(js, /function openMk\(anchor\) \{\n\s*if \(!mkFree\(S\.cells\[S\.act\]\.k\)\) \{/, 'another market: gold or a sign-in');
  assert.match(js, /<h4>Analysis<\/h4>\$\{GUEST \? '<button type="button" data-t="similar">.*data-t="lock" class="lk">Structure assistant/, 'Tools: the assistant, the phase and the paper account are locked');   // 22 Dec 2026: guests keep the similar-moves search, so one heading for both
  assert.match(js, /GUEST \? '' : `<button type="button" data-t="pp"/, 'a guest has no live paper switch');
  assert.match(js, /<button type="button" data-t="lock" class="lk">Structure assistant<small>Sign in to use it/, 'and the locked lines say to sign in');
  assert.match(js, /href="\/\?signin=pro"/); assert.match(h, /id="cp-b-in" href="\/\?signin=pro" hidden/);
  assert.match(rd('assets/ms-paper.js'), /document\.documentElement\.dataset\.role === 'public'\) return; load\(\);/, 'the paper account never starts for the public role');
  assert.match(h, /html\[data-role="public"\] :is\(#ms-sa-btn, #ms-sa\) \{ display: none !important; \}/, 'the assistant is hidden for the public role');
  assert.match(ms, /var toPro = \/\[\?&\]signin=pro\\b\/\.test\(location\.search\); if \(toPro && \(owner \|\| R\)\) \{ location\.replace\('\/pro'\); return; \} if \(toPro\) guest = null;/, 'the Desk opens its sign-in card and returns to Pro');
});
