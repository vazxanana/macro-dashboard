// Meridian markup: the market cycle (msCycle in market-structure.html). A higher timeframe's move, the lower timeframe's ChoCh
// against it (the pullback starts), the lower timeframe breaking back (the pullback is over), and the targets of each.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const html = fs.readFileSync(new URL('../market-structure.html', import.meta.url), 'utf8');
const src = html.slice(html.indexOf('function msCycle'), html.indexOf('function msNextSetup'));
const msCycle = new Function(`${src}; return msCycle;`)();
const H4 = { id: '4h', label: 'H4', dir: -1, ext: 4000, move: { level: 4100, top: 4150, bot: 4100, t: 100 }, events: [] };
const H1 = (events) => ({ id: '1h', label: 'H1', dir: 1, events });

test('H4 move down, H1 agrees: the move runs', () => {
  const [r] = msCycle([H4, H1([{ dir: -1, level: 4120, t: 100, structure: true }])]);
  assert.equal(r.phase, 'move'); assert.deepEqual(r.target, { p50: 4075, origin: 4100, far: 4150, ext: 4000 });
});
test('H1 ChoCh up after the H4 break: the H4 pullback started, targets 50% then the origin', () => {
  const [r] = msCycle([H4, H1([{ dir: -1, level: 4120, t: 100 }, { dir: 1, level: 4030, t: 200, fromT: 150, structure: true }])]);
  assert.equal(r.phase, 'pullback'); assert.equal(r.choch.level, 4030); assert.equal(r.target.p50, 4075);
});
test('H1 breaks back down after its ChoCh: the pullback is over, target the H4 low', () => {
  const [r] = msCycle([H4, H1([{ dir: 1, level: 4030, t: 200, structure: true }, { dir: -1, level: 4010, t: 300, fromT: 250, structure: true }])]);
  assert.equal(r.phase, 'resumed'); assert.equal(r.resume.level, 4010); assert.equal(r.target.ext, 4000);
});
test('a break before the H4 move does not count; every pair down the chain is read', () => {
  const M15 = { id: '15m', label: 'M15', dir: 1, events: [] };
  const out = msCycle([H4, H1([{ dir: 1, level: 4300, t: 50, structure: true }]), M15]);
  assert.equal(out[0].phase, 'move'); assert.equal(out.length, 2); assert.equal(out[1].phase, 'none', 'H1 has no move of its own here');
});
test('wired into the Meridian markup, with its own layer switch, hidden for guests and the other markups', () => {
  assert.match(html, /data-show="cycle" checked/); assert.match(html, /show: \{[^}]*cycle: true/);
  assert.match(html, /id="ms-cycle"/); assert.match(html, /html\[data-role="public"\] #ms-cycle/);
  assert.match(html, /G\.show\.cycle !== false/); assert.match(html, /not a tested rule/);
});

// 12 Nov 2026, owner: "price must close below, if it doesn't close it is not a BO". The forming candle is left out.
const fn = (name) => { const i = html.indexOf(`function ${name}(`); let d = 0; for (let k = html.indexOf('{', i); ; k++) { if (html[k] === '{') d++; else if (html[k] === '}' && !--d) return html.slice(i, k + 1); } };
const msClosedN = new Function(`${fn('msClosedN')}; return msClosedN;`)();
const msAnalyze = new Function(`${fn('msAnalyze')}; return msAnalyze;`)();
test('closed candles only: a forming candle is never counted, whatever the display shift', () => {
  const bars = [0, 3600, 7200].map((time) => ({ time }));
  assert.equal(msClosedN(bars, 3600, 10799), 2, 'the 2h candle closes at 10800');
  assert.equal(msClosedN(bars, 3600, 10800), 3);
  assert.equal(msClosedN(bars.map((b) => ({ time: b.time + 7200 })), 3600, 10799, 7200), 2, 'shifted display times');
  assert.equal(msClosedN([], 3600, 1), 0);
});
test('a body that has not closed through the protected low is not a BO; once it closes below, it is', () => {
  // a rising zigzag (swings every 10 candles), so the engine has an up trend and a protected low
  const B = []; for (let i = 0; i < 120; i++) { const c = 100 + i * 0.6 + 8 * Math.sin(i * Math.PI / 10); B.push({ time: i * 3600, open: c, high: c + 1, low: c - 1, close: c }); }
  const base = msAnalyze(B, 6); assert.equal(base.trend, 1, 'still up'); const prot = base.prot.p;
  const live = { time: 120 * 3600, open: B.at(-1).close, high: B.at(-1).close, low: prot - 10, close: prot - 5 };
  const all = B.concat(live), now = 120 * 3600 + 1800;   // half way through the last candle
  const k = msClosedN(all, 3600, now); assert.equal(k, B.length);
  const A = msAnalyze(all.slice(0, k), 6); assert.equal(A.trend, 1, 'no BO while the candle is forming');
  assert.ok(!A.events.some((e) => e.dir < 0 && e.structure && e.breakIdx === B.length));
  const after = msAnalyze(all.slice(0, msClosedN(all, 3600, 121 * 3600)), 6);
  assert.equal(after.trend, -1, 'the closed candle below the protected low is the BO'); assert.equal(after.last.level, prot);
});
test('every live structure reading on the Desk uses closed candles only', () => {
  assert.match(html, /P\.A = msAnalyze\(k < bars\.length \? bars\.slice\(0, k\) : bars, PIVOT\)/);
  assert.match(html, /k = msClosedN\(bars, tf\.sec, Date\.now\(\) \/ 1000, TZ\)/);
  assert.match(html, /const kc = msClosedN\(B, tf\.sec, Date\.now\(\) \/ 1000, TZ\), A = msAnalyze\(kc < B\.length/, 'split chart');
  assert.match(html, /const kc = msClosedN\(bars, TFS\[k\]\.sec, Date\.now\(\) \/ 1000\);/, 'scanner');
});
test('the cycle line joins the BO line of the same break, and a target already traded through says so', () => {
  assert.match(html, /same = items\.lines\.find\(\(x\) => x\.bo && x\.p === r\.resume\.level\)/);
  assert.match(html, /reached, no close beyond/);
});

// 12 Nov 2026, owner: "a low that failed to break a low becomes the new low"
test('a wick through the protected low with no close below moves the protected low to that wick', () => {
  const B = []; for (let i = 0; i < 120; i++) { const c = 100 + i * 0.6 + 8 * Math.sin(i * Math.PI / 10); B.push({ time: i * 3600, open: c, high: c + 1, low: c - 1, close: c }); }
  const base = msAnalyze(B, 6), prot = base.prot.p, last = B.at(-1).close; assert.equal(base.trend, 1);
  const sweep = { time: 120 * 3600, open: last, high: last + 0.5, low: prot - 4, close: prot + 0.5 };   // wick 4 below, closes above
  const A = msAnalyze(B.concat(sweep), 6);
  assert.equal(A.trend, 1, 'no BO without a close below'); assert.equal(A.prot.p, prot - 4, 'the swept low is the new protected low');
  assert.equal(A.last.bot, prot - 4, 'the Origin edge follows it');
  const between = { time: 121 * 3600, open: prot, high: prot + 0.5, low: prot - 2, close: prot - 1 };   // closes below the OLD low only
  assert.equal(msAnalyze(B.concat(sweep, between), 6).trend, 1, 'a close between the old and the new low is not a BO');
  const below = { time: 122 * 3600, open: prot - 1, high: prot - 0.5, low: prot - 6, close: prot - 5 };
  const C = msAnalyze(B.concat(sweep, between, below), 6);
  assert.equal(C.trend, -1, 'the close below the new low is the BO'); assert.equal(C.last.level, prot - 4);
});
test('chart type: candles, a line of closes, or both, kept per device', () => {
  assert.match(html, /<select id="ms-cs"[^>]*><option value="candles">Candles<\/option><option value="line">Line \(closes\)<\/option><option value="both">Candles \+ line<\/option><option value="range">Line \+ ranges<\/option><\/select>/);
  assert.match(html, /localStorage\.setItem\('ms-cs', G\.cs\)/);
  assert.match(html, /P\.setLine = \(B\) =>/); assert.match(html, /series\.setData\(P\.view\(P\.bars\)\); P\.setLine\(P\.bars\); P\.setStyle\(\);/);
  assert.match(html, /if \(p\.setStyle\) p\.setStyle\(\)/, 'a theme change keeps the chart type');
});

// 12 Nov 2026, owner: "it needs to show more previous data"
test('more history: 1,500 candles at load, older ones on scroll back, a refresh keeps them, every earlier break marked', () => {
  assert.match(html, /const BARS = 1500, PIVOT = 6, CAP = 6000;/);
  const line = html.split('\n').find((l) => l.includes('const mergeBars = '));
  const mergeBars = new Function('CAP', `${line.trim()} return mergeBars;`)(6000);
  const bar = (t) => ({ time: t, close: t });
  assert.deepEqual(mergeBars([1, 2, 3, 4].map(bar), [3, 4, 5].map(bar)).map((b) => b.time), [1, 2, 3, 4, 5], 'old kept, fresh wins from its first candle');
  assert.deepEqual(mergeBars(null, [5].map(bar)).map((b) => b.time), [5]);
  assert.match(html, /nx = same \? mergeBars\(P\.raw, r\.bars\) : r\.bars;/);
  assert.match(html, /P\.loadOlder = async function/); assert.match(html, /from=\$\{first - 2000 \* tf\.sec\}&to=\$\{first - 1\}/);
  assert.match(html, /r\.from < 25 && P\.fitted && P\.vis !== false\) P\.loadOlder\(\)/);
  assert.match(html, /data-show="hist" checked/); assert.match(html, /text: e\.structure \? 'ChoCh' : 'BOS'/);
});

// 12 Nov 2026, owner: internal BO lines ("I mean iBO"); after a pullback the first ChoCh back = the continuation starts
test('the first ChoCh back after the pullback is labelled the start of the continuation', () => {
  assert.match(html, /\$\{r\.pl\} continuation starts/); assert.match(html, /the H4 continuation has started/);
});
test('internal breaks: every close beyond a labelled swing, closed candles only, iChoCh flips the internal trend', () => {
  const msInternal = new Function(`${fn('msInternal')}; return msInternal;`)();
  // swing high 10 at 3, swing low 5 at 8, a close above 10 (iBO up), then a swing low 7 at 14 and a close under it (iChoCh down)
  const P = [6, 7, 8, 10, 8, 7, 6, 5.5, 5, 6, 7, 8, 9, 11, 7, 8, 9, 10, 9, 8, 6, 6, 6];
  const B = P.map((c, i) => ({ time: i, open: c, high: c, low: c, close: c }));
  const ev = msInternal(B, B.length, 2);
  assert.deepEqual(ev.map((e) => [e.dir, e.level, e.structure]), [[1, 10, false], [-1, 7, true]]);
  assert.equal(ev[0].fromIdx, 3); assert.equal(ev[0].breakIdx, 13);
  assert.equal(msInternal(B, 20, 2).length, 1, 'a candle past the closed count is never read');
  assert.match(html, /data-show="ibos" checked/); assert.match(html, /show: \{ bo: true, hist: true, ibos: true,/);
  assert.match(html, /text: `iBO \$\{sell \? '▼' : '▲'\}`/); assert.doesNotMatch(html, /'iChoCh'/, 'an internal break is an i.BO, never a ChoCh (Mosha)'); assert.match(html, /!major\.has\(e\.level\)/);
});

// The Mosha layer (12 Nov 2026, owner: "build the mosha layer"; 20 Nov 2026 put back on the method's own SOP from the owner's
// two course documents: BO -> VR (the first break against the BO, one timeframe lower) -> CF (the next break back WITH the
// BO), entry on the pullback into the CF, target the VR's extreme). Buy side drawn here; the sell side is the mirror.
const msMosha = new Function(`${fn('msMosha')}; return msMosha;`)();
const bar = (time, high, low, open = high, close = low) => ({ time, high, low, open, close });
const HB = { dir: 1, level: 4000, t: 100, ext: 4100, far: 3960 };   // BO buy on the timeframe above, broken level 4000, origin down to 3960
const run = [bar(110, 4060, 4010, 4010, 4055), bar(120, 4100, 4050, 4055, 4090), bar(130, 4095, 4070, 4090, 4072), bar(140, 4085, 4060, 4072, 4062)];
const VRb = { dir: -1, level: 4070, t: 140, fromT: 120, top: 4100, bot: 4070 };          // first break against the BO: VR 4070-4100
const CF1 = { dir: 1, level: 4060, t: 180, fromT: 160, top: 4060, bot: 4040 };           // next break back with the BO: CF zone 4040-4060
const cf1 = run.concat([bar(150, 4065, 4045, 4062, 4048), bar(160, 4055, 4040, 4048, 4044), bar(170, 4058, 4042, 4044, 4055), bar(180, 4066, 4050, 4052, 4064)]);
test('Mosha: BO only, waiting for the VR; the trade side is the BO\'s side', () => {
  const M = msMosha(HB, { events: [], bars: run });
  assert.equal(M.state, 'wait-vr'); assert.equal(M.barrier, 4000); assert.equal(M.side, 1, 'the CF trades with the BO');
});
test('Mosha clean setup: VR at the extreme, CF back with the BO, expected move to the VR; EG entry after the pullback', () => {
  let M = msMosha(HB, { events: [VRb], bars: run });
  assert.deepEqual([M.vr.lo, M.vr.hi, M.vr.ext, M.state], [4070, 4100, 4100, 'wait-cf']);
  assert.equal(M.p50, 4030); assert.equal(M.deep, false, 'the pullback has not reached 50% of the range yet');
  M = msMosha(HB, { events: [VRb, CF1], bars: cf1 }, 0.3);
  assert.equal(M.case, 1); assert.equal(M.state, 'wait-pullback');
  assert.deepEqual(M.expect, { side: 1, from: 4060, fromT: 180, to: 4100 });
  const pb = bar(190, 4063, 4055, 4063, 4056), eg = bar(200, 4070, 4056, 4057, 4068);
  M = msMosha(HB, { events: [VRb, CF1], bars: cf1.concat([pb]) }, 0.3); assert.equal(M.state, 'wait-eg');
  // a wick through the base candle is not an EG
  assert.equal(msMosha(HB, { events: [VRb, CF1], bars: cf1.concat([pb, bar(200, 4070, 4056, 4057, 4060)]) }, 0.3).state, 'wait-eg');
  M = msMosha(HB, { events: [VRb, CF1], bars: cf1.concat([pb, eg]) }, 0.3);
  assert.equal(M.state, 'eg'); assert.deepEqual([M.trade.side, M.trade.entry, M.trade.stop, M.trade.target], [1, 4068, 4054.7, 4100]);
  assert.ok(M.trade.stop < M.trade.entry, 'a buy has its stop below the entry');
  M = msMosha(HB, { events: [VRb, CF1], bars: cf1.concat([pb, eg, bar(210, 4105, 4066, 4068, 4102)]) }, 0.3);
  assert.equal(M.trade.status, 'target', 'the VR\'s extreme was reached');
  M = msMosha(HB, { events: [VRb, CF1], bars: cf1.concat([pb, eg, bar(210, 4069, 4030, 4068, 4032)]) }, 0.3);
  assert.equal(M.trade.status, 'stopped', 'a stop after the entry is the trade stopped, not a failed CF');
});
test('Mosha case 2: a CF zone inside the VR is flagged (likely to fail)', () => {
  const C2 = { dir: 1, level: 4090, t: 160, fromT: 150, top: 4090, bot: 4065 };
  const M = msMosha(HB, { events: [VRb, C2], bars: run.concat([bar(150, 4088, 4064, 4066, 4085), bar(160, 4094, 4082, 4085, 4092)]) });
  assert.equal(M.case, 2); assert.equal(M.expect.to, 4100);
});
test('Mosha: a close through the CF zone before any entry = CF failed, no trade; a later break with the BO is the new CF', () => {
  const fail = bar(190, 4062, 4030, 4060, 4035);
  let M = msMosha(HB, { events: [VRb, CF1], bars: cf1.concat([fail]) });
  assert.equal(M.state, 'cf-failed'); assert.deepEqual([M.expect.side, M.expect.to, M.expect.failed], [-1, 4000, true]);
  assert.equal(M.trade, undefined);
  const CF2 = { dir: 1, level: 4050, t: 220, fromT: 200, top: 4050, bot: 4020 };
  M = msMosha(HB, { events: [VRb, CF1, CF2], bars: cf1.concat([fail, bar(200, 4040, 4020, 4035, 4025), bar(210, 4045, 4022, 4025, 4042), bar(220, 4056, 4040, 4042, 4054)]) });
  assert.equal(M.state, 'wait-pullback'); assert.equal(M.cf.again, true); assert.deepEqual([M.cf.lo, M.cf.hi], [4020, 4050]);
});
test('Mosha: a close beyond the VR\'s extreme with no CF means the BO goes on', () => {
  const up = { dir: 1, level: 4105, t: 150, fromT: 145, top: 4105, bot: 4080 };
  assert.equal(msMosha(HB, { events: [VRb, up], bars: cf1 }).state, 'bo-on');
});
test('Mosha: the sell side mirrors it (BO sell, VR at the low, CF back down, expected move down to the VR)', () => {
  const HS = { dir: -1, level: 4100, t: 100, ext: 4000, far: 4140 };
  const path = [bar(110, 4090, 4040, 4090, 4045), bar(120, 4050, 4000, 4045, 4010), bar(130, 4030, 4005, 4010, 4028), bar(140, 4040, 4015, 4028, 4038)];
  const V = { dir: 1, level: 4030, t: 140, fromT: 120, top: 4030, bot: 4000 }, C = { dir: -1, level: 4040, t: 180, fromT: 160, top: 4060, bot: 4040 };
  const b2 = path.concat([bar(150, 4055, 4035, 4038, 4052), bar(160, 4060, 4045, 4052, 4056), bar(170, 4058, 4042, 4056, 4045), bar(180, 4050, 4034, 4048, 4036)]);
  let M = msMosha(HS, { events: [V, C], bars: b2 }, 0.3);
  assert.deepEqual([M.side, M.case, M.expect.side, M.expect.to, M.vr.lo, M.vr.hi], [-1, 1, -1, 4000, 4000, 4030]);
  M = msMosha(HS, { events: [V, C], bars: b2.concat([bar(190, 4045, 4037, 4037, 4044), bar(200, 4044, 4030, 4043, 4032)]) }, 0.3);
  assert.deepEqual([M.trade.side, M.trade.entry, M.trade.stop, M.trade.target], [-1, 4032, 4045.3, 4000]);
  assert.ok(M.trade.stop > M.trade.entry, 'a sell has its stop above the entry');
});
test('Mosha layer wired: its own switch, Meridian markup only, said to be display only', () => {
  assert.match(html, /data-show="mosha" checked/); assert.match(html, /mosha: true/); assert.match(html, /G\.show\.mosha !== false/);
  assert.match(html, /function moshaNow\(/); assert.match(html, /i want eg as entry/); assert.match(html, /an EG needs a closed candle/); assert.match(html, /not a tested rule \(the\s+\/\/ mechanical Mosha studies failed\)|not a tested rule \(the mechanical Mosha studies failed\)/);
  assert.match(html, /back WITH the BO/); assert.match(html, /Expected \$\{ex \? '▼' : '▲'\}/); assert.match(html, /likely to fail/);
});

// 12 Nov 2026, owner: "make the chart cleaner, let me choose colour background and candle, I can't find the line chart option"
test('Style button on the charts toolbar: chart type, colours saved per device, a reversible clean look', () => {
  assert.match(html, /id="ms-sty-btn"[^>]*aria-controls="ms-sty-pop"/);
  for (const v of ['candles', 'line', 'both']) assert.match(html, new RegExp(`data-cs="${v}"`));
  for (const id of ['ms-sty-bg', 'ms-sty-up', 'ms-sty-dn', 'ms-sty-ln']) assert.match(html, new RegExp(`id="${id}" value="#`));
  assert.match(html, /localStorage\.setItem\('ms-colors'/); assert.match(html, /function setCs\(m\)/);
  assert.match(html, /const BUSY = \['ms-show-hist', 'ms-show-vol', 'ms-show-shade', 'ms-show-kl', 'ms-show-news', 'ms-show-zones', 'ms-show-mosha', 'ms-show-cycle', 'ms-show-htf', 'ms-show-sess', 'ms-show-ct', 'ms-show-replica', 'ms-show-detail', 'ms-show-origin', 'ms-show-next', 'ms-show-plan'\]/);
  // 13 Nov 2026, owner: "make the charts more cleaner": the clean look keeps BO, VR and CF only ("just keep bo vr and cf") and is on the first time a device opens the charts
  for (const keep of ['ms-show-bo', 'ms-show-cf', 'ms-show-vr', 'ms-show-ibos']) assert.doesNotMatch(html.match(/const BUSY = \[[^\]]*\]/)[0], new RegExp(keep));
  assert.match(html, /localStorage\.getItem\('ms-clean-v2'\); localStorage\.setItem\('ms-clean-v2', '1'\)/);
  // "too much labels": while clean, one BO word and one CF word per chart, and the strips and readouts around the charts are hidden
  assert.match(html, /text: CL \? \(k === evs\.length - 1 \? 'BO' : ''\)/);
  assert.match(html, /html\[data-clean="1"\] #v-charts :is\(#ms-cycle, #ms-adr, #ms-mtf, #ms-cx-tog, \.ms-ro, \.ms-role\)/);
  assert.match(html, /const candleCols = \(\) => \{ const K = themeCols\(\); (if \(CUS\.mono && CUS\.up === PAPER\.up && CUS\.dn === PAPER\.dn\) return MONO; )?if \(!hexOk\(CUS\.up\) && !hexOk\(CUS\.dn\)\) return K;/);
});

// 12 Nov 2026, owner: "after iBOs and BO mark zone for entry, barrier / EG unmitigated, fresh supply or demand OB"
const msZones = new Function(`${fn('msZones')}; return msZones;`)();
const C = (time, open, high, low, close) => ({ time, open, high, low, close });
test('fresh zones: the last opposite candle before a break up is the demand OB; a touch mitigates it, a close through breaks it', () => {
  const B = [C(0, 105, 106, 100, 101), C(1, 101, 102, 98, 99), C(2, 99, 103, 98.5, 102.5), C(3, 102.5, 108, 102, 107.5), C(4, 107.5, 110, 106, 109)];
  let [z] = msZones(B, [{ dir: 1, fromIdx: 0, breakIdx: 3, kind: 'ibo' }]);
  assert.equal(z.i, 1, 'the red candle at the leg low'); assert.deepEqual([z.lo, z.hi, z.fresh, z.kind], [98, 102, true, 'ibo']);
  [z] = msZones(B.concat([C(5, 109, 109.5, 101.5, 104)]), [{ dir: 1, fromIdx: 0, breakIdx: 3 }]);
  assert.equal(z.fresh, false); assert.equal(z.touchIdx, 5); assert.equal(z.brokenIdx, null);
  [z] = msZones(B.concat([C(5, 109, 109.5, 96, 97)]), [{ dir: 1, fromIdx: 0, breakIdx: 3 }]);
  assert.equal(z.brokenIdx, 5);
  [z] = msZones(B.concat([C(5, 109, 109.5, 101.5, 104)]), [{ dir: 1, fromIdx: 0, breakIdx: 3 }], 5);
  assert.equal(z.fresh, true, 'a forming candle never mitigates');
});
test('fresh zones: a break down takes the last green candle as the supply OB; one zone per candle', () => {
  const B = [C(0, 100, 101, 99, 100.5), C(1, 100.5, 104, 100, 103.5), C(2, 103.5, 104.5, 101, 101.5), C(3, 101.5, 102, 95, 95.5)];
  const Z2 = msZones(B, [{ dir: -1, fromIdx: 0, breakIdx: 3 }, { dir: -1, fromIdx: 1, breakIdx: 3 }]);
  assert.equal(Z2.length, 1); assert.equal(Z2[0].i, 1); assert.deepEqual([Z2[0].lo, Z2[0].hi], [100, 104.5]);
});
test('fresh zones wired: own layer, BO and iBO breaks, the three nearest to price a side', () => {
  assert.match(html, /data-show="zones" checked/); assert.match(html, /zones: true/); assert.match(html, /G\.show\.zones !== false/);
  assert.match(html, /msZones\(bars, brk, nc\)\.filter\(\(z\) => z\.fresh\)/); assert.match(html, /\.slice\(0, 3\)\.forEach\(\(z\) => \{ const dem = d > 0;/);
});

// 13 Nov 2026, owner: an arrow of the expected move and the cycle in each timeframe; then "better arrows showing where it might
// retrace, and be more specific on market cycle"
const pathSrc = html.slice(html.indexOf('function msPath'), html.indexOf('function msCycle'));
const { msPath, msStage } = new Function(`${pathSrc}; return { msPath, msStage };`)();
test('retrace path: retrace leg first, then the leg back with the move; never a level already passed', () => {
  const T = { p50: 4050, origin: 4100, far: 4150, ext: 4000 };
  assert.deepEqual(msPath({ dir: -1, phase: 'pullback', target: T }, 4020), [
    { from: 4020, to: 4050, dir: 1, kind: 'retrace', word: 'Retrace to 50%' }, { from: 4050, to: 4000, dir: -1, kind: 'with', word: 'then' }]);
  assert.equal(msPath({ dir: -1, phase: 'pullback', target: T }, 4070)[0].to, 4100);
  assert.equal(msPath({ dir: -1, phase: 'pullback', target: T }, 4120), null);
  const mv = msPath({ dir: -1, phase: 'move', target: T }, 4030);
  assert.equal(mv[0].word, 'Possible retrace to 50%'); assert.equal(mv[1].to, 4000);
  assert.deepEqual(msPath({ dir: -1, phase: 'move', target: T }, 4060), [{ from: 4060, to: 4000, dir: -1, kind: 'with', word: 'Move to' }]);
  const rs = msPath({ dir: -1, phase: 'resumed', target: T, resume: { level: 4035 } }, 4020);
  assert.equal(rs[0].word, 'Possible retest'); assert.equal(rs[0].to, 4035); assert.equal(rs[1].to, 4000);
  assert.equal(msPath({ dir: -1, phase: 'move', target: T }, 3990)[0].to, 4050);
  assert.equal(msPath({ dir: -1, phase: 'none', target: T }, 4030), null);
});
test('cycle stage: step, levels and a tooltip in words', () => {
  const T = { p50: 4050, origin: 4100, far: 4150, ext: 4000 }, base = { dir: -1, pl: 'H4', cl: 'H1', target: T };
  assert.equal(msStage({ ...base, phase: 'move' }, 4030).text, '1 Move ▼ · no pullback yet');
  assert.equal(msStage({ ...base, phase: 'pullback', choch: { level: 4020 } }, 4030).text, '2 Pullback ▲ · 50% at 4050');
  assert.equal(msStage({ ...base, phase: 'pullback', choch: { level: 4020 } }, 4070).text, '2 Pullback ▲ · past 50%, origin 4100');
  assert.equal(msStage({ ...base, phase: 'resumed', resume: { level: 4035 } }, 4030).step, 3);
  assert.equal(msStage({ ...base, phase: 'none' }, 4030), null);
});
test('retrace path and cycle stage are wired: arrows on the chart, a stage in every pane header', () => {
  assert.match(html, /let path = msPath\(row, px, iv\)/); assert.match(html, /const iv = msInternalLeg\(bars, nc,/);
  assert.match(html, /color: g\.kind === 'retrace' \? RTR : CYC, w: 2, arrow: true, dash: g\.kind === 'retrace'/);
  assert.match(html, /if \(sg\.arrow\)/); assert.match(html, /function cycleTags\(CY\)/); assert.match(html, /msStage\(r, px, fmt\)/); assert.match(html, /\.ms-ph \.ms-cy \{/);
});

// 13 Nov 2026, the owner's shared lesson on the 50% rule and internal structure
const legSrc = html.slice(html.indexOf('function msInternalLeg'), html.indexOf('function msAnalyze'));
const msInternalLeg = new Function(`${legSrc}; return msInternalLeg;`)();
const K = (h, l) => ({ high: h, low: l });
test('internal leg: every internal break starts its own range, no 50% pullback needed first', () => {
  // drop from 100 to 80, a small pullback to 86 (under 50%), then a new internal break down: the range is 86 -> new low
  const bars = [K(100, 98), K(99, 95), K(96, 90), K(92, 85), K(86, 80), K(86, 82), K(84, 81), K(82, 76), K(79, 75), K(78, 76)];
  const a = msInternalLeg(bars, 7, -1, [{ dir: -1, fromIdx: 0, breakIdx: 2 }]);
  assert.equal(a.from, 100); assert.equal(a.to, 80); assert.equal(a.p50, 90); assert.equal(a.reached, false);
  const c = msInternalLeg(bars, 10, -1, [{ dir: -1, fromIdx: 0, breakIdx: 2 }, { dir: -1, fromIdx: 4, breakIdx: 7 }]);
  assert.equal(c.from, 86); assert.equal(c.to, 75); assert.equal(c.p50, 80.5); assert.equal(c.reached, false);
  const r = msInternalLeg(bars.concat([K(81, 78)]), 11, -1, [{ dir: -1, fromIdx: 4, breakIdx: 7 }]);
  assert.equal(r.reached, true);
  assert.equal(msInternalLeg(bars, 10, 1, [{ dir: -1, fromIdx: 0, breakIdx: 2 }]), null);
});
test('retrace path prefers the internal 50% while the move runs, and none once it is reached', () => {
  const T = { p50: 4050, origin: 4100, far: 4150, ext: 4000 };
  const iv = { dir: -1, from: 4040, to: 4000, p50: 4020, reached: false };
  const p = msPath({ dir: -1, phase: 'move', target: T }, 4010, iv);
  assert.equal(p[0].word, 'Retrace to internal 50%'); assert.equal(p[0].to, 4020); assert.equal(p[1].to, 4000);
  const q = msPath({ dir: -1, phase: 'move', target: T }, 4025, { ...iv, reached: true });
  assert.equal(q.length, 1); assert.equal(q[0].to, 4000);
  assert.equal(msPath({ dir: -1, phase: 'pullback', target: T, choch: { level: 4020 } }, 4020, iv)[0].word, 'Retrace to 50%');
});

// 13 Nov 2026, the owner's marked H1 chart: "Show me the entry zones on the internal 50%" and "check the marking"
const ezSrc = html.slice(html.indexOf('function msEntryZones'), html.indexOf('function msAnalyze'));
const msEntryZones = new Function(`${ezSrc}; return msEntryZones;`)();
const OC = (o, h, l, c) => ({ open: o, high: h, low: l, close: c });
test('internal leg: the internal high is the pullback since the previous break, never a major origin far back', () => {
  // 0-2 drop from 120, break at 3; pullback to 104 (5); a major break at 8 whose origin is candle 0 (120)
  const bars = [K(120, 110), K(112, 100), K(102, 95), K(99, 90), K(98, 92), K(104, 96), K(101, 94), K(96, 88), K(90, 80), K(86, 81)];
  const iv = msInternalLeg(bars, 10, -1, [{ dir: -1, fromIdx: 1, breakIdx: 3 }, { dir: -1, fromIdx: 0, breakIdx: 8 }]);
  assert.equal(iv.from, 104, 'the lower high after the previous break, not 120'); assert.equal(iv.to, 80); assert.equal(iv.p50, 92); assert.equal(iv.startIdx, 4);
});
test('entry zones on the internal 50%: the leg\'s order block in the premium half, cut at the 50%, gone once traded into', () => {
  const bars = [OC(100, 101, 99, 100), OC(100, 104, 99, 103), OC(103, 104, 97, 98), OC(98, 99, 90, 91), OC(91, 92, 80, 81), OC(81, 86, 80, 85)];
  const iv = { dir: -1, from: 104, to: 80, p50: 92, fromIdx: 1, toIdx: 4, startIdx: 0, reached: false };
  assert.deepEqual(msEntryZones(bars, 6, iv, []), [{ dir: -1, lo: 99, hi: 104, i: 1, kind: 'origin' }]);
  assert.deepEqual(msEntryZones(bars.concat([OC(85, 99.5, 84, 90)]), 7, iv, []), [], 'mitigated once a candle trades into it');
  assert.deepEqual(msEntryZones(bars, 6, { ...iv, reached: true }, []), []);
  const z = msEntryZones(bars, 6, iv, [{ dir: -1, lo: 88, hi: 95, i: 3, breakIdx: 4, kind: 'ibo', fresh: true }]);
  assert.deepEqual(z.map((x) => [x.lo, x.hi]), [[92, 95], [99, 104]], 'a zone across the 50% is cut at it, nearest first');
  const up = [OC(100, 101, 99, 100), OC(100, 101, 96, 97), OC(97, 104, 96, 103), OC(103, 120, 102, 119), OC(119, 121, 115, 116)];
  assert.deepEqual(msEntryZones(up, 5, { dir: 1, from: 96, to: 121, p50: 108.5, fromIdx: 1, toIdx: 4, startIdx: 0, reached: false }, []), [{ dir: 1, lo: 96, hi: 101, i: 1, kind: 'origin' }]);
});
test('entry zones are wired: drawn in the clean look too, with the internal 50% line', () => {
  assert.match(html, /msEntryZones\(bars, nc, iv, zs\)/); assert.match(html, /text: `\$\{sell \? 'Sell' : 'Buy'\} zone`/);
  assert.doesNotMatch(html, /if \(iv && !CL\) items\.lines\.push/, 'the internal 50% line shows in the clean look');
});

// 14 Nov 2026, owner: "Less labels and simpler but easy to understand"
test('chart labels are short: one word and a price, the detail in the pane tooltip', () => {
  assert.match(html, /text: `\$\{g\.kind === 'retrace' \? 'Pullback' : 'Target'\} \$\{fmt\(g\.to\)\}`/);
  assert.match(html, /text: `\$\{dem \? 'Demand' : 'Supply'\} OB`/);
  assert.match(html, /w = st\.text\.split\(' · '\)\[0\]\.replace\(\/\^\\d \/, ''\)/);
  assert.match(html, /tip = `\$\{st\.text\}\. \$\{st\.tip\}`/);
  assert.doesNotMatch(html, /Sell' : 'Buy'\} zone · /); assert.doesNotMatch(html, /OB · fresh · /);
});

// 14 Nov 2026, the owner's marked M15 chart of 13 Nov ("many wrong markups"): two internal lows, both broken by a close
test('internal breaks on the owner\'s M15 chart: the low the leg came from, and the lowest low of the fall', () => {
  const msInternal = new Function(`${fn('msInternal')}; return msInternal;`)();
  const F = JSON.parse(fs.readFileSync(new URL('./fixtures/xau-m15-oanda-2026-11-13.json', import.meta.url), 'utf8'));
  const B = F.rows.map(([time, open, high, low, close]) => ({ time, open, high, low, close }));
  const at = (i) => new Date(B[i].time * 1000).toISOString().slice(5, 16);
  const ev = msInternal(B, B.length, 6).filter((e) => e.dir < 0 && at(e.breakIdx) >= '11-13T00').map((e) => [e.level, at(e.fromIdx), at(e.breakIdx)]);
  assert.deepEqual(ev, [[3904.735, '11-13T02:15', '11-13T05:45'], [3888.47, '11-13T06:45', '11-13T11:15']],
    '3,904.7: the low between the broken high and its break (the candle before had a lower wick); 3,888.5: the lowest low, not the newer higher low 3,889.5');
});

// 14 Nov 2026, the owner on M21's lesson: "if we had cf to buy we could but only had vr, while m1 sell had vr and cf, that's why
// he should [sell], market will tell us what he wants us to do"
test('M1 reads both sides inside the H1 candle: the side with a VR and a CF is the trade, a VR alone is not', () => {
  const msSides = new Function(`${fn('msSides')}; return msSides;`)();
  // closes: rally to 112 (a swing low at 104 before it), a drop that closes under 104 (sell CF), a pullback to 110 (into the CF zone)
  const C = [100, 101, 103, 105, 104, 106, 108, 110, 112, 110, 108, 106, 103, 101, 99, 100, 102, 104, 106, 108, 110, 107, 103];
  const B = C.map((c, i) => { const o = i ? C[i - 1] : c; return { time: 1000 * 3600 + i * 60, open: o, high: Math.max(o, c) + 0.2, low: Math.min(o, c) - 0.2, close: c }; });
  const X = msSides(B, B.length, 1000 * 3600, 1);
  assert.equal(X.sell.state, 'cf'); assert.equal(X.sell.vr.hi, 112.2); assert.equal(X.sell.vr.edge, 103.8);
  assert.equal(X.sell.cf.i, 12, 'the first close under the VR (103 < 103.8)');
  assert.equal(X.sell.cf.touched, true, 'the pullback came back into the CF zone');
  assert.equal(X.buy.state, 'vr', 'the buy side has a VR but no close above it: no buy');
  assert.equal(X.pick, -1);
  assert.equal(msSides(B.slice(0, 10), 10, 1000 * 3600, 1).pick, 0, 'before the drop no side has a CF');
  assert.match(html, /tf\.id === '1m' && G\.show\.vr !== false/); assert.match(html, /: VR \+ CF` : `\$\{nm\}: VR only`/); assert.match(html, /X\.pick > 0 \? \[w\(X\.buy, 'Buy'\)/);
});

test('internal leg: a break whose origin lies past the loaded candles gives no leg instead of throwing', () => {
  const bars = Array.from({ length: 6 }, (_, i) => ({ time: i, open: 10 - i, close: 9.5 - i, high: 10.2 - i, low: 9.2 - i }));
  assert.equal(msInternalLeg(bars, 6, -1, [{ dir: -1, fromIdx: 9, breakIdx: 4 }]), null);
});
