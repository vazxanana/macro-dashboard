// A horizontal line's own colour and exact price in the drawing style bar (15 Dec 2026).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
const BT = createRequire(import.meta.url)('../assets/backtest-engine.js');
const src = fs.readFileSync('assets/ms-draw.js', 'utf8'), eng = fs.readFileSync('assets/backtest-engine.js', 'utf8');

test('the style bar has a free colour picker and a price box for one-price drawings', () => {
  assert.match(src, /type="color" data-cc/);
  assert.match(src, /input type="text" inputmode="decimal" data-px/);
  assert.match(src, /PRICEF = \(d\) => \(d\.type === 'h' \|\| d\.type === 'b' \? \[\['price', 'Price'\]\] : d\.type === 'hr'/);
  assert.match(src, /if \(HEX\.test\(d\.cc \|\| ''\)\) return d\.cc;/, 'colOf uses the free colour');
  assert.match(src, /delete d\.cc; if \(b\.dataset\.col === 'draw'\)/, 'a preset colour clears the free one');
});
test('a stored free colour survives drawNorm, a bad one does not', () => {
  const m = /function drawNorm\(list\)[\s\S]*?return out; \}/.exec(eng)[0];
  const f = new Function('DRAW_TYPES', 'DRAW_COLS', 'fin', 'textOf', m + '; return drawNorm;')(['h'], ['draw', 'up', 'dn', 'gold', 'ink'], (v) => typeof v === 'number' && Number.isFinite(v), (v) => v);
  assert.equal(f([{ type: 'h', price: 1.5, cc: '#AA00ff' }])[0].cc, '#aa00ff');
  assert.equal(f([{ type: 'h', price: 1.5, cc: 'red;x' }])[0].cc, undefined);
});
test('typed prices parse with commas and refuse nonsense', () => {
  const g = new Function('return ' + /const parsePrice = (\(v\) => \{[^\n]*\});/.exec(src)[1])();
  assert.equal(g('2,345.60'), 2345.6); assert.equal(g(' 1.0842 '), 1.0842); assert.equal(g('abc'), null); assert.equal(g('0'), null); assert.equal(g('-3'), null);
});
test('the long / short position tool: engine and page', async () => {
  assert.ok(BT.DRAW_TYPES.includes('lp') && BT.DRAW_TYPES.includes('sp'));
  assert.match(eng, /: d\.type === 'lp' \|\| d\.type === 'sp' \? \['t1', 'p1', 't2', 'p2', 'sl'\]/);
  assert.match(src, /KeyU: 'lp', KeyS: 'sp'/); assert.match(src, /\['p1', 'Entry'\], \['sl', 'Stop'\], \['p2', 'Target'\]/);
  assert.match(src, /bad = rk \* tp <= 0;/); assert.match(src, /KeyC' && SEL/); assert.match(src, /KeyV' && CLIP/);
  assert.ok(!/placeOrder|sendOrder|\/api\//.test(src.slice(src.indexOf("g.type === 'lp'"), src.indexOf("else if (['pr','dr','m']"))), 'a plan places no order');
});
test('position shapes: kept whole, resized by their handles, moved with their stop', () => {
  const m = /function drawNorm\(list\)[\s\S]*?return out; \}/.exec(eng)[0], r = /function drawResize\(d, part, t, p\)[\s\S]*?\n  \/\/ move the whole shape/.exec(eng)[0].replace(/\n  \/\/ move the whole shape/, '');
  const lib = new Function('DRAW_TYPES', 'DRAW_COLS', 'fin', 'textOf', 'lineAt', m + r + '; return { drawNorm, drawResize };')(['lp', 'sp'], ['draw'], (v) => typeof v === 'number' && Number.isFinite(v), (v) => v, () => 0);
  const d = { type: 'lp', t1: 100, p1: 10, t2: 200, p2: 14, sl: 9 };
  assert.deepEqual(lib.drawNorm([d])[0].sl, 9); assert.equal(lib.drawNorm([{ ...d, sl: undefined }]).length, 0);
  assert.equal(lib.drawResize(d, 'sl', 150, 8).sl, 8); assert.equal(lib.drawResize(d, 'tp', 150, 20).p2, 20); assert.equal(lib.drawResize(d, 'e', 300, 0).t2, 300); assert.equal(lib.drawResize(d, 'e', 50, 0).t2, 200);
});
test('a double-click on a level opens its price box, arrow keys nudge it', () => {
  assert.match(src, /PRICEF\(d\)\.length && !d\.lock\) \{ e\.preventDefault\(\); e\.stopPropagation\(\); SEL = \{ mk: h\.mk, i: h\.i \}/);
  assert.match(src, /f\.focus\(\{ preventScroll: true \}\); f\.select\(\)/);
  assert.match(src, /e\.key === 'ArrowUp' \|\| e\.key === 'ArrowDown'\) && SEL && !TOOL/);
  assert.match(src, /\(e\.shiftKey \? 10 : 1\)/);
});
test('the ellipse tool (Alt+O): in the engine, the rail and the painter', () => {
  assert.ok(BT.DRAW_TYPES.includes('o'));
  const oval=BT.drawGeom({type:'o',t1:0,p1:0,t2:100,p2:100},t=>t,p=>p,300,300);
  assert.equal(BT.drawHit(oval,50,50),'body');
  assert.match(src, /KeyO: 'o'/); assert.match(src, /x\.ellipse\(/); assert.match(src, /Ellipse \(Alt\+O\)/);
});
test('the style bar stands away from the drawing, and can be dragged (15 Dec 2026)', () => {
  assert.match(src, /placeBar\(el, cx, g, r\); \}/); assert.match(src, /POSK = 'ms-dsel-pos'/);
  assert.match(src, /data-grip role="button" tabindex="0"/); assert.match(src, /gr\.setPointerCapture\(e\.pointerId\)/);
  assert.match(src, /e\.target\.closest\('#ms-dsel \[data-grip\]'\)\) \{ BPOS = null;/, 'a double-click on the grip sends it home');
  assert.match(src, /\/\^Arrow\/\.test\(e\.key\)/, 'the grip moves by the arrow keys');
  assert.ok(!/Math\.min\(g\.x1, g\.x2 != null \? g\.x2 : g\.x1\) : 8\) : 16, ty = r \? r\.top/.test(src), 'the old placement on the drawing is gone');
});

test('favourites and the clean-chart switches (15 Dec 2026)', async () => {
  const pro = fs.readFileSync('assets/charts-pro.js', 'utf8'), core = fs.readFileSync('assets/cp-core.js', 'utf8'), css = fs.readFileSync('assets/charts-pro.css', 'utf8');
  assert.match(core, /lg: true, wm: true, inv: false, favTf: \[\]/); assert.match(core, /s\.favTf = \[\.\.\.new Set\(r\.favTf\.filter\(\(t\) => TF\[t\]\)\)\]\.slice\(0, 8\)/);
  assert.match(pro, /data-sw="lg"/); assert.match(pro, /data-sw="wm"/); assert.match(pro, /visible: w >= 480 && S\.wm !== false/);
  assert.match(pro, /data-fav="\$\{t\.id\}"/); assert.match(pro, /\(S\.favTf\.length \? S\.favTf : QUICK\)/);
  assert.match(css, /#cp-grid\[data-nolg\] \.cp-lg \{ display: none; \}/);
  assert.match(src, /FAVK = 'ms-dr-fav'/); assert.match(src, /'contextmenu', \(e\) => \{ const b = e\.target\.closest\('button\[data-dt\]'\)/);
  assert.match(src, /id = 'ms-favbar'/);
  // the stored state: bad ids are dropped, eight at most
  const { default: C } = await import('../assets/cp-core.js').catch(() => ({ default: null }));
  if (C && C.normState) { const s = C.normState({ favTf: ['5m', 'nope', '5m', '1h', '4h', '1d'], lg: false, wm: false }); assert.deepEqual(s.favTf, ['5m', '1h', '4h', '1d']); assert.equal(s.lg, false); assert.equal(s.wm, false); assert.equal(C.normState(null).lg, true); }
});
test('the Fibonacci targets switch: levels past the second point (15 Dec 2026)', () => {
  const BT = createRequire(import.meta.url)('../assets/backtest-engine.js');
  const shape = {type:'f', t1:1, p1:180, t2:2, p2:100};
  const geometry = d => BT.drawGeom(d, t => 10*t, p => p, 100, 300).lv;
  const [withTargets] = BT.drawNorm([{...shape, fx:true}]);
  const [withoutTargets] = BT.drawNorm([{...shape, fx:false}]);
  assert.equal(withTargets.fx, true, 'the switch survives persistence');
  assert.deepEqual(geometry(withTargets).filter(([ratio]) => ratio < 0).map(([ratio]) => ratio), [-1, -.618, -.272]);
  assert.ok(geometry(withTargets).filter(([ratio]) => ratio < 0).every(([,price]) => price < shape.p2));
  assert.deepEqual(geometry(withTargets).filter(([ratio]) => ratio >= 0), geometry(withoutTargets));
  assert.match(src, /data-fx title="Add the levels past the second point/);
});
test('more chart types: OHLC bars, step line, baseline; the Keys card names the new keys (15 Dec 2026)', () => {
  const pro = fs.readFileSync('assets/charts-pro.js', 'utf8'), core = fs.readFileSync('assets/cp-core.js', 'utf8');
  assert.match(core, /const TYPES = \['candles', 'hollow', 'heikin', 'bars', 'line', 'step', 'area', 'baseline'\]/);
  assert.match(pro, /const OVER = new Set\(\['line', 'area', 'bars', 'step', 'baseline'\]\)/);
  assert.match(pro, /LW\.BarSeries/); assert.match(pro, /LW\.BaselineSeries/); assert.match(pro, /lineType: LW\.LineType \? LW\.LineType\.WithSteps : 1/);
  assert.match(pro, /c\.over\.update\(overData\(b\)\)/, 'a live tick updates the bars the same way');
  assert.match(pro, /Alt \+ U S/); assert.match(pro, /Ctrl \+ C \/ V/); assert.match(pro, /Double-click a level/);
});
test('indicator settings like TradingView: source, line style, timeframes, copy, reset, from the legend (15 Dec 2026)', async () => {
  const pro = fs.readFileSync('assets/charts-pro.js', 'utf8'), core = fs.readFileSync('assets/cp-core.js', 'utf8');
  assert.match(core, /SRC_LIST = \['close', 'open', 'high', 'low', 'hl2', 'hlc3', 'ohlc4'\], SRC_OK = new Set\(\['sma', 'ema', 'wma', 'bb', 'hma', 'rsi', 'macd'\]\)/);
  assert.match(pro, /d\.out\(srcBars\(T, x\.src\), x\.p, x, tfOf\(c\)\.sec\)/); assert.match(pro, /x\.ls \? \{ lineStyle: x\.ls === 'dot' \? 1 : 2 \}/);
  assert.match(pro, /tfOf\(c\)\.sec;\n|'\|' \+ tfOf\(c\)\.sec( \+ '\|' \+ \(window\.CPS && window\.CPS\.pyStamp \? window\.CPS\.pyStamp\(\) : 0\))?;/, 'a timeframe change redraws the indicators (21 Dec 2026: and a Python answer landing)');
  assert.match(pro, /data-icopy/); assert.match(pro, /data-ireset/); assert.match(pro, /\.cp-il', el\)\.addEventListener\('click', openLg\)/); assert.match(pro, /\.cp-ol', el\)\.addEventListener\('click', openLg\)/);   // one click or tap (15 Dec 2026): a double-click was the only way before, and a touch screen has none
  const C = await import('../assets/cp-core.js').then((m) => m.default || m).catch(() => null);
  if (C && C.cleanInd) {
    const [a, b, c] = C.cleanInd([{ t: 'ema', p: { n: 20 }, src: 'hl2', ls: 'dash', tfs: 'h' }, { t: 'atr', p: { n: 14 }, src: 'hl2' }, { t: 'sma', p: { n: 5 }, src: 'bogus', ls: 'x', tfs: 'z' }]);
    assert.equal(a.src, 'hl2'); assert.equal(a.ls, 'dash'); assert.equal(a.tfs, 'h'); assert.equal(b.src, undefined, 'an indicator with no source input keeps none'); assert.equal(c.src, undefined); assert.equal(c.ls, undefined); assert.equal(c.tfs, undefined);
  }
});

test('drawings remember their last style; the favourites bar moves (15 Dec 2026)', () => {
  assert.match(src, /STYK = 'ms-dr-sty'/); assert.match(src, /applySty\(d\); L\.push\(Object\.assign\(d, \{ at \}\)\)/, 'a new drawing starts from the last style of its kind');
  assert.match(src, /remember\(d\);\n    save\(mk\); bar\(\); paintAll\(\); \}/); assert.match(src, /paintAll\(\); if \(e\.type === 'change'\) \{ remember\(d\); save\(mk\); BOPEN = null; bar\(\); \}/);
  assert.match(src, /data-fgrip role="button" tabindex="0"/); assert.match(src, /FPK = 'ms-favbar-pos'/); assert.match(src, /e\.target\.closest\('#ms-favbar \[data-fgrip\]'\)\) \{ FPOS = null;/);
});
test('undo and redo as buttons in the drawing rail (15 Dec 2026)', () => {
  assert.match(src, /data-ud title="Undo the last drawing change \(Ctrl\+Z\)" aria-label="Undo" disabled/); assert.match(src, /data-rd title="Redo \(Ctrl\+Y\)" aria-label="Redo" disabled/);
  assert.match(src, /if \(b\.hasAttribute\('data-ud'\)\) \{ back\(UNDO, REDO\); return; \}/); assert.match(src, /udState\(\); if \(typeof listDraw/, 'a save updates the buttons'); assert.match(src, /paintAll\(\); udState\(\); return true; \}/, 'an undo does too');
});
test('pitchfork and price label: three points kept whole, three handles, moved with all three, hit on its lines, the three-step placement (15 Dec 2026)', () => {
  const m = /function drawNorm\(list\)[\s\S]*?return out; \}/.exec(eng)[0], r = /function drawResize\(d, part, t, p\)[\s\S]*?\n  \/\/ move the whole shape/.exec(eng)[0].replace(/\n  \/\/ move the whole shape/, '');
  const mv = /function drawMove\(d, fT, fP\) \{[^\n]*\n/.exec(eng)[0];
  const lib = new Function('DRAW_TYPES', 'DRAW_COLS', 'fin', 'textOf', 'lineAt', m + r + mv + '; return { drawNorm, drawResize, drawMove };')(['pf', 'pl'], ['draw'], (v) => typeof v === 'number' && Number.isFinite(v), (v) => v, () => 0);
  const pf = { type: 'pf', t1: 10, p1: 5, t2: 20, p2: 9, t3: 30, p3: 6 };
  assert.deepEqual(lib.drawNorm([pf])[0].t3, 30); assert.equal(lib.drawNorm([{ ...pf, p3: undefined }]).length, 0, 'a pitchfork needs all three points'); assert.equal(lib.drawNorm([{ type: 'pl', t1: 1, p1: 2 }]).length, 1);
  assert.equal(lib.drawResize(pf, 'c', 31, 7).p3, 7); assert.equal(lib.drawResize(pf, 'b', 21, 8).t2, 21); assert.equal(lib.drawResize(pf, 'a', 11, 4).p1, 4);
  const moved = lib.drawMove(pf, (t) => t + 100, (q) => q * 2); assert.equal(moved.t3, 130); assert.equal(moved.p3, 12);
  assert.match(eng, /if \(g\.type === 'pf'\) \{ const dx = \(g\.x2 \+ g\.x3\) \/ 2 - g\.x1/); assert.match(src, /DRAFT\.stage === 1\) \{ dd\.t2 = dd\.t3 = a\.t - cx\.TZ/); assert.match(src, /KeyY: 'pf', KeyZ: 'pl', KeyK: 'cl', KeyN: 'tri'/); assert.match(src, /x\.fillText\(lab, g\.x1 \+ 12, g\.y1 - 19\)/);
});

test('the price scale\'s own menu: fit, invert (kept), percent, log, a line or an alert at the price (15 Dec 2026)', async () => {
  const pro = fs.readFileSync('assets/charts-pro.js', 'utf8'), core = fs.readFileSync('assets/cp-core.js', 'utf8');
  assert.match(pro, /rightPriceScale: \{ borderColor: LK\.line, mode: S\.log \? 1 : 0, invertScale: !!S\.inv \}/); assert.match(pro, /mode: modeOf\(c\), invertScale: !!S\.inv/);
  assert.match(pro, /e\.clientX >= r\.right - pw\) \{ e\.preventDefault\(\); e\.stopImmediatePropagation\(\); scaleMenu\(c, e\)/); assert.match(pro, /data-sm="inv">Invert the scale/); assert.match(pro, /window\.msDrawLevel\(rc, SMENU\.price, k === 'al'\)/);
  assert.match(core, /inv: false, favTf: \[\]/); assert.match(src, /window\.msDrawLevel = \(cx, price, alert\)/);
  const C = await import('../assets/cp-core.js').then((m) => m.default || m).catch(() => null); if (C && C.normState) { assert.equal(C.normState({ inv: true }).inv, true); assert.equal(C.normState(null).inv, false); }
});
test('the alerts list: every market\'s alerts, turn off, on again, delete, open the market (15 Dec 2026)', () => {
  const pro = fs.readFileSync('assets/charts-pro.js', 'utf8');
  assert.match(src, /window\.msAlerts = \(\) =>/); assert.match(src, /window\.msAlertSet = \(mk, i, on\)/); assert.match(src, /window\.msAlertRemove = \(mk, i\) => remove\(mk, i\)/);
  assert.match(pro, /data-t="alerts">Alerts…/); assert.match(pro, /function openAlerts\(anchor\)/); assert.match(pro, /if \(g\) \{ closePop\(\); setMarket\(S\.act, g\.dataset\.go\); \}/);
  assert.match(pro, /while this page is open and the market is on a chart/, 'it says what an alert can and cannot do');
});

test('an indicator can run on a higher timeframe without looking ahead', async () => {
  const C = (await import('../assets/cp-core.js')).default || (await import('../assets/cp-core.js'));
  const api = C.resample ? C : (C.api || C);
  const bars = []; for (let i = 0; i < 48; i++) bars.push({ time: i * 3600, open: i, high: i + 1, low: i - 1, close: i, volume: 1 });
  const R = api.resample(bars, 14400);   // 4-hour buckets of 1-hour candles
  assert.equal(R.bars.length, 12);
  assert.equal(R.bars[0].high, 4); assert.equal(R.bars[0].low, -1); assert.equal(R.bars[0].close, 3);
  const v = api.htfValues(R.bars.map((b) => b.close), R.up);
  assert.equal(v[0], null); assert.equal(v[3], null);      // the first bucket is not whole yet
  assert.equal(v[4], 3); assert.equal(v[7], 3); assert.equal(v[8], 7);   // later candles read the last whole bucket
  const o = api.cleanInd([{ t: 'sma', p: { n: 20 }, htf: 'h4' }, { t: 'sma', p: { n: 20 }, htf: 'x' }]);
  assert.equal(o[0].htf, 'h4'); assert.equal(o[1].htf, undefined);
});

test('the settings dialog of a drawing: every point\'s exact time and price, colour, width, dash; a gear in the style bar, a double-click (15 Dec 2026)', async () => {
  assert.match(src, /data-set title="Settings: the exact date, time and price of each point/); assert.match(src, /b\.hasAttribute\('data-set'\)\) \{ openSettings\(mk, SEL\.i\); return; \}/);
  assert.match(src, /!PRICEF\(d\)\.length\) \{ e\.preventDefault\(\); e\.stopPropagation\(\); SEL = \{ mk: h\.mk, i: h\.i \}; SELC = cx; bar\(\); paintAll\(\); openSettings\(h\.mk, h\.i\)/);
  assert.match(src, /Write the time as YYYY-MM-DD HH:MM \(UTC\)/); assert.match(src, /\['ms-dsel', 'ms-tpl', 'ms-cmenu', 'ms-ph-menu', 'ms-toasts', 'ms-dlist', 'ms-favbar', 'ms-dset'\]/);
  const m = /const parseT = \(v\) => \{[^\n]*\};/.exec(src)[0], parseT = new Function(m + '; return parseT;')();
  assert.equal(parseT('2026-12-10 08:30'), Date.UTC(2026, 11, 10, 8, 30) / 1000); assert.equal(parseT('2026-12-10T08:30'), Date.UTC(2026, 11, 10, 8, 30) / 1000);
  for (const bad of ['', 'nonsense', '2026-13-10 08:30', '2026-12-10 25:00', '2026-12-10 08:61']) assert.equal(parseT(bad), null, bad);
  const F = /const SETF = \(d\) => \{[\s\S]*?return \[\{ l: 'Start'[^\n]*\n/.exec(src)[0], setf = new Function(F + '; return SETF;')();
  assert.equal(setf({ type: 'pf' }).length, 3); assert.deepEqual(setf({ type: 'lp' }).map((f) => f.p || f.t), ['p1', 'p2', 'sl', 't2']); assert.equal(setf({ type: 'h' })[0].p, 'price'); assert.equal(setf({ type: 'v' })[0].t, 't1'); assert.equal(setf({ type: 't' }).length, 2);
});

test('the Long / Short position tool shows the size its stop allows, from an account and a risk share kept with the drawing (15 Dec 2026)', () => {
  const B = createRequire(import.meta.url)('../assets/backtest-engine.js');
  const n = B.drawNorm([{ type: 'lp', t1: 1, p1: 100, t2: 5, p2: 110, sl: 95, acc: 25000, rp: 0.5 }, { type: 'lp', t1: 1, p1: 100, t2: 5, p2: 110, sl: 95, acc: -3, rp: 400 }, { type: 't', t1: 1, p1: 1, t2: 2, p2: 2, acc: 5000 }]);
  assert.equal(n[0].acc, 25000); assert.equal(n[0].rp, 0.5); assert.equal(n[1].acc, undefined, 'a silly account is dropped'); assert.equal(n[1].rp, undefined, 'and a silly share'); assert.equal(n[2].acc, undefined, 'only the position tool keeps them');
  assert.match(src, /size \$\{nums\} units/); assert.match(src, /data-ss="acc"/); assert.match(src, /data-ss="rp"/); assert.match(src, /if \(d\.acc == null && st\.acc > 0\) d\.acc = st\.acc;/, 'the last account and share are the next drawing\'s');
  assert.match(src, /Check your broker's contract size/, 'it says what the units are, and what to check');
});
