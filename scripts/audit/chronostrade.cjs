// Run: sh scripts/build.sh && (cd out && python3 -m http.server 8766 &) ; node --use-env-proxy scripts/audit/chronostrade.cjs
// Needs Playwright and network to the site's live /md/bars proxy (env MD_ORIGIN, default the Cloudflare Worker since 16 Nov 2026). Not part of node --test.
// ChronosTrade end-to-end audit: every feature against real OANDA candles (through the live /md/bars proxy).
const { chromium } = require('playwright');
const { measured, settle, fetchRetry } = require('./shared.cjs');
const fs = require('fs');
const PORT = process.env.PORT || 8766, H = 'http://127.0.0.1:' + PORT;
const OUT = process.env.AUDIT_OUT || require('os').tmpdir() + '/';
const CONTRAST = String.raw`(() => { const lum = (c) => { const m = c.match(/[\d.]+/g).map(Number); const a = m[3] == null ? 1 : m[3]; return [m.slice(0, 3).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }), a]; }; const bgOf = (e) => { for (let x = e; x; x = x.parentElement) { const b = getComputedStyle(x).backgroundColor; if (b && /^rgb/.test(b) && !/rgba\(0, 0, 0, 0\)|transparent/.test(b) && !/,\s*0\.\d+\)$/.test(b)) return b; } return getComputedStyle(document.body).backgroundColor; }; const ratio = (f, b) => { const [F] = lum(f), [Bk] = lum(b), L = (x) => 0.2126 * x[0] + 0.7152 * x[1] + 0.0722 * x[2], a = L(F), z = L(Bk); return (Math.max(a, z) + 0.05) / (Math.min(a, z) + 0.05); }; const out = []; let n = 0; for (const e of document.querySelectorAll('#tab-stats svg text, #tab-stats .bv-leg span, #kpis small, #kpis span, #kpis b, .kh2, #jf button, #tab-journal td small, #pf .pf-row, #pf .pfg span, #pf .pfg em, #pf .pf-state span')) { if (!e.getClientRects().length || !e.textContent.trim()) continue; const cs = getComputedStyle(e), fg = e instanceof SVGElement ? cs.fill : cs.color; if (!/rgb/.test(fg)) continue; n++; const r = ratio(fg, bgOf(e.closest('div,td,section,p,span') || e)); if (r < 4.5) out.push(e.textContent.trim().slice(0, 16) + ' ' + r.toFixed(2)); } return { bad: out, n }; })()`;
// onboarding pass: the first-run card, empty states and the welcome line; background from the element itself upward (so filled buttons count)
const CONTRAST_ONB = String.raw`(() => { const lum = (c) => { const m = c.match(/[\d.]+/g).map(Number); return m.slice(0, 3).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); }; const bgOf = (e) => { for (let x = e; x; x = x.parentElement) { const b = getComputedStyle(x).backgroundColor; if (b && /^rgb/.test(b) && !/rgba\(0, 0, 0, 0\)|transparent/.test(b) && !/,\s*0\.\d+\)$/.test(b)) return b; } return getComputedStyle(document.body).backgroundColor; }; const L = (x) => 0.2126 * x[0] + 0.7152 * x[1] + 0.0722 * x[2]; const out = []; let n = 0; for (const e of document.querySelectorAll('#guide h3, #guide p, #guide .gd-k, #guide label, #guide .btn, #guide .gd-skip, #guide .gd-res b, .empty.ea b, .empty.ea span, .empty.ea .btn, .pf-empty p, .pf-empty .hint, .welcome p')) { if (!e.getClientRects().length || !e.textContent.trim() || e.disabled) continue; n++; const a = L(lum(getComputedStyle(e).color)), z = L(lum(bgOf(e))), r = (Math.max(a, z) + 0.05) / (Math.min(a, z) + 0.05); if (r < 4.5) out.push(e.textContent.trim().slice(0, 18) + ' ' + r.toFixed(2)); } return { bad: out, n }; })()`;
// Colours are read through `measured` (shared.cjs): it waits for the page's own transitions to end instead of a fixed time after a
// colour-scheme change, reads once, and a reading that measured no element at all is a fault (it used to pass)
const aaBoth = async (pg) => { const out = []; for (const cs of ['dark', 'light']) { await pg.emulateMedia({ colorScheme: cs }); out.push(...(await measured(pg, CONTRAST_ONB, 'first-run or empty-state text')).map((x) => cs + ': ' + x)); } await pg.emulateMedia({ colorScheme: null }); return out; };
const aaStats = (pg) => measured(pg, CONTRAST, 'analytics or journal text');
const R = []; const check = (name, ok, info = '') => { R.push({ name, ok: !!ok, info: String(info).slice(0, 140) }); };
const MD_ORIGIN = process.env.MD_ORIGIN || 'https://aureum.meridianx-cloudflare.workers.dev';   // where live candles come from (aureumdesk.co.uk answered 402 after the Vercel project went away)
const route = async (p) => (await p.route(/\/api\/battle(-inbox)?$/, (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{"open":false,"max":4}' })), await p.route(/\/api\/chronos-coach/, (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{"enabled":false,"reason":"no language-model key configured"}' })), await p.route(/\/api\/sounds/, (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{"sl":null,"tp":null}' })), await p.route(/\/api\/mosha-lessons/, (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{"lessons":[],"book":[],"canTeach":true,"who":"owner"}' })), p.route(new RegExp('127\\.0\\.0\\.1:' + PORT + '/md/bars'), async (r) => { const x = await fetchRetry(r.request().url().replace(H, MD_ORIGIN)); if (x.status !== 200) NET.push(x.status + (x.error ? ' ' + x.error : '')); r.fulfill({ status: x.status === 503 && x.error ? 502 : x.status, contentType: 'application/json', body: x.body }); }));
const NET = [];   // candle requests that failed after three tries: named at the end, so a network failure is not read as a page fault
// sign-in (9 Nov): the page asks /api/me (the session cookie lives on the server); the audit stubs the answer
const me = (p, account) => p.route(/\/api\/me(\?|$)/, (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ account }) }));
const OWNER = { u: 'owner', name: 'Owner', role: 'owner' };
const barN = async (p) => +((await p.$eval('#now', (e) => e.textContent)).match(/bar (\d+)/) || [0, 0])[1];
const txt = (p, sel) => p.$eval(sel, (e) => e.textContent).catch(() => '');
const vis = (p, sel) => p.$eval(sel, (e) => !!(e.offsetParent || getComputedStyle(e).position === 'fixed') && !e.hidden).catch(() => false);
async function load(p, q = 'xau,15m') { await p.click(`#quick [data-q^="${q}"]`); await p.waitForFunction(() => /candles loaded|Could not/.test(document.querySelector('#toasts').textContent + document.getElementById('loadmsg').textContent), null, { timeout: 120000 }); await p.waitForTimeout(400); }
(async () => {
  const b = await chromium.launch();
  // 1. gate
  { const p = await b.newPage(); await me(p, null); await p.goto(H + '/backtest.html'); check('gate shown when signed out', await vis(p, '#gate') && !(await vis(p, '#app'))); await p.close(); }
  const ctx = await b.newContext({ viewport: { width: 1500, height: 950 }, acceptDownloads: true }); const p = await ctx.newPage();
  const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  await route(p); await me(p, OWNER); await p.addInitScript(() => { if (!sessionStorage.getItem('init')) { localStorage.clear(); sessionStorage.setItem('init', '1'); } });
  await p.goto(H + '/backtest.html', { waitUntil: 'load' }); await p.waitForTimeout(300);
  check('welcome on first visit', await vis(p, '#welcome'));
  // 1b. first-run flow (onboarding pass): a card that does not block the page, four steps (market and day, play, buy / sell, result),
  // focus inside, Back, Esc closes and is remembered for this member, it does not come back after a reload, Help reopens it, Skip closes it
  await p.waitForSelector('#guide[open]', { timeout: 3000 }).catch(() => {}); check('guide opens on the first visit', await p.$eval('#guide', (e) => e.open));
  check('the first-run card does not block the page (not modal)', await p.$eval('#guide', (e) => !e.matches(':modal')));
  check('guide has focus inside', await p.evaluate(() => document.getElementById('guide').contains(document.activeElement)));
  const gsteps = []; for (let i = 0; i < 4; i++) { gsteps.push(await txt(p, '#gd-title')); if (i < 3) await p.click('#gd-next'); }
  check('guide walks four steps (market and day, play, buy / sell, result)', gsteps.length === 4 && /market/i.test(gsteps[0]) && /play/i.test(gsteps[1]) && /buy|sell/i.test(gsteps[2]) && /result/i.test(gsteps[3]) && (await txt(p, '#gd-next')) === 'Done', gsteps.join(' / '));
  await p.click('#gd-back'); check('guide Back goes one step back', /buy|sell/i.test(await txt(p, '#gd-title')));
  await p.keyboard.press('Escape'); await p.waitForTimeout(100); check('Esc closes the guide and it is remembered for this member', !(await p.$eval('#guide', (e) => e.open)) && (await p.evaluate(() => localStorage.getItem('btLab:onb:owner'))) === 'done');
  await p.reload({ waitUntil: 'load' }); await p.waitForTimeout(1200); check('the first-run card does not come back after a reload', !(await p.$eval('#guide', (e) => e.open)) && !(await p.$('dialog[open]')));
  await p.click('#hk-btn'); await p.click('#gd-open'); check('guide reopens from Help', await p.$eval('#guide', (e) => e.open) && /market/i.test(await txt(p, '#gd-title')) && !(await p.$eval('#hk', (e) => e.open)));
  await p.click('#gd-skip'); check('Skip closes the guide', !(await p.$eval('#guide', (e) => e.open)));
  await p.click('#hk-btn'); await p.click('#how-open'); await p.waitForTimeout(150); { const hw = await txt(p, '#how');
    check('Help → How it works opens a plain-English summary of the current UI (instant orders, Shift+B/S, re-anchoring, J, toolbar groups)', await p.$eval('#how', (e) => e.open) && /opens the trade at the price now/.test(hw) && /Shift/.test(hw) && /never refused/.test(hw) && /J/.test(hw) && /Chart tools/.test(hw) && /View/.test(hw), hw.slice(0, 120)); await p.$eval('#how', (e) => { e.open = false; }); }
  // 2. load
  await load(p); check('quick start loads candles', /candles loaded/.test(await txt(p, '#toasts')), await txt(p, '#sess-sum'));
  check('session card folds to a summary', await p.$eval('#sess-body', (e) => e.hidden));
  const b0 = await barN(p); check('starts at the chosen moment', b0 > 10, b0);
  // 3. keyboard step / undo
  await p.keyboard.press('ArrowRight'); await p.keyboard.press('ArrowRight'); const b2 = await barN(p); await p.keyboard.press('ArrowLeft'); check('→ steps and ← undoes', b2 === b0 + 2 && (await barN(p)) === b0 + 1, `${b0} ${b2} ${await barN(p)}`);
  // 4. market draft, presets, confirm
  await p.keyboard.press('Shift+B'); check('Shift+B opens a buy draft (set up first)', await vis(p, '#draft') && /buy/i.test(await txt(p, '#dr-title')));
  await p.click('[data-sl="atr1.5"]'); await p.click('[data-tp="2"]');
  const dr = await p.evaluate(() => ({ e: +document.getElementById('o-price').value, s: +document.getElementById('o-stop').value, t: +document.getElementById('o-target').value }));
  check('presets place stop below and 2R target above', dr.s < dr.e && Math.abs((dr.t - dr.e) - 2 * (dr.e - dr.s)) < 0.05, JSON.stringify(dr));
  check('risk shown as 1%', /\(1\.00%\)/.test(await txt(p, '#calc')), await txt(p, '#calc'));
  await p.keyboard.press('Enter'); await p.waitForTimeout(150); check('Enter confirms; position card appears', (await p.$$('.pos-card')).length === 1 && !(await vis(p, '#draft')));
  // 5. position actions
  await p.click('#open [data-act=be]'); await p.waitForTimeout(100); const st = await p.$eval('.pos-l input[data-f=stop]', (e) => +e.value); check('break-even moves the stop to entry', Math.abs(st - dr.e) < 0.02, `${st} vs ${dr.e}`);
  await p.click('#open [data-act=half]'); await p.waitForTimeout(100); check('close half books a journal row', (await p.$$('#jbody tr[data-id]')).length === 1 && /50% out/.test(await txt(p, '.pos-card')));
  await p.click('#open [data-act=trail]'); await p.waitForTimeout(100); check('trail toggles on', await p.$eval('#open [data-act=trail]', (e) => e.classList.contains('on')));
  await p.click('#open [data-act=close]'); await p.waitForTimeout(150); check('close removes the position; the journal merges both parts into one trade row', (await p.$$('.pos-card')).length === 0 && (await p.$$('#jbody tr[data-id]')).length === 1 && /2 parts/.test(await txt(p, '#jbody tr[data-id]')), await txt(p, '#jbody tr[data-id]'));
  check('snapshot stored for closed trades', (await p.$$('#jbody img.shot')).length === 1 && (await p.evaluate(() => { const id = Object.keys(JSON.parse(localStorage.getItem('btLab:sessions')))[0]; return Object.keys(JSON.parse(localStorage.getItem('btLab:shots:' + id) || '{}')).length; })) === 2);
  // 6. limit and stop orders, cancel
  await p.keyboard.press('Shift+S'); const lp = await p.$eval('#o-price', (e) => +e.value); await p.fill('#o-price', String((lp + 3).toFixed(2))); await p.waitForTimeout(80);
  check('sell above price becomes a limit', /limit/.test(await txt(p, '#dr-type')), await txt(p, '#dr-type'));
  await p.fill('#o-stop', String((lp + 12).toFixed(2))); await p.fill('#o-target', String((lp - 15).toFixed(2))); await p.waitForTimeout(80); await p.click('#place'); await p.waitForTimeout(120);
  check('limit order rests as pending', /waiting/.test(await txt(p, '#open')), (await txt(p, '#o-err')) || 'ok');
  await p.click('#open [data-act=cancel]'); check('cancel removes the pending order', !(/waiting/.test(await txt(p, '#open'))));
  await p.keyboard.press('Shift+B'); const sp = await p.$eval('#o-price', (e) => +e.value); await p.fill('#o-price', String((sp + 2).toFixed(2))); await p.fill('#o-stop', String((sp - 6).toFixed(2))); await p.waitForTimeout(80);
  check('buy above price becomes a stop order', /stop order/.test(await txt(p, '#dr-type')), await txt(p, '#dr-type')); await p.keyboard.press('Escape'); check('Esc cancels the draft', !(await vis(p, '#draft')));
  // 7. never refused because the price moved (owner, 9 Nov): a wrong-side stop is mirrored and the trade fills at the price now
  await p.keyboard.press('Shift+B'); const wp = await p.$eval('#o-price', (e) => +e.value); await p.fill('#o-stop', String((wp + 5).toFixed(2))); await p.waitForTimeout(80); check('wrong-side stop flagged in the calc', /wrong side/.test(await txt(p, '#calc'))); await p.click('#place'); await p.waitForTimeout(120);
  { const pc = await p.$$eval('#open .pos-card', (c) => c.length); const st = await p.$eval('#open .pos-l input[data-f=stop]', (e) => +e.value).catch(() => NaN);
    check('wrong-side stop re-anchored on confirm and the buy filled (not refused)', pc === 1 && st < wp && Math.abs((wp - st) - 5) < 0.05 && !(await txt(p, '#o-err')) && /Filled at|kept/.test(await txt(p, '#toasts')), `${pc} stop ${st} entry ${wp} ${await txt(p, "#o-err")} | ${(await txt(p, "#open")).slice(0, 120)} | ${await txt(p, "#toasts")}`);
    await p.click('#open [data-act=close]'); await p.waitForTimeout(120); }
  // 7b. instant market orders: one click / one key, stop on the right side, default target, a toast with the levels
  { await p.click('#qt-buy'); await p.waitForTimeout(120); const ib = await p.evaluate(() => { const c = document.querySelector('#open .pos-card'); return c ? { side: c.querySelector('.badge').textContent, stop: +c.querySelector('input[data-f=stop]').value, tgt: +c.querySelector('input[data-f=target]').value, entry: +c.querySelector('.pos-l b').textContent.replace(/,/g, '') } : null; });
    check('one click on Buy opens a position at once with the stop below and the target above', ib && /buy/.test(ib.side) && ib.stop < ib.entry && ib.tgt > ib.entry && !(await vis(p, '#draft')) && /Bought at/.test(await txt(p, '#toasts')) && (await p.$$('#ptags .ptag')).length === 1, JSON.stringify(ib));
    await p.click('#open [data-act=close]'); await p.waitForTimeout(120);
    await p.keyboard.press('s'); await p.waitForTimeout(120); const is = await p.evaluate(() => { const c = document.querySelector('#open .pos-card'); return c ? { side: c.querySelector('.badge').textContent, stop: +c.querySelector('input[data-f=stop]').value, entry: +c.querySelector('.pos-l b').textContent.replace(/,/g, '') } : null; });
    check('S key sells at once with the stop above the entry', is && /sell/.test(is.side) && is.stop > is.entry && /Sold at .*risk \$/.test(await txt(p, '#toasts')), JSON.stringify(is));
    await p.click('#open [data-act=close]'); await p.waitForTimeout(120); }
  // 7c. flipping the side mirrors the stop and target around the entry
  { await p.keyboard.press('Shift+B'); const a = await p.evaluate(() => ({ e: +document.getElementById('o-price').value, s: +document.getElementById('o-stop').value, t: +document.getElementById('o-target').value }));
    await p.click('#dr-flip'); await p.waitForTimeout(80); const b = await p.evaluate(() => ({ side: document.getElementById('dr-title').textContent, e: +document.getElementById('o-price').value, s: +document.getElementById('o-stop').value, t: +document.getElementById('o-target').value }));
    check('flip to sell mirrors the stop and target around the entry', /sell/i.test(b.side) && Math.abs((b.s - b.e) - (a.e - a.s)) < 0.02 && Math.abs((b.e - b.t) - (a.t - a.e)) < 0.02, JSON.stringify([a, b]));
    await p.keyboard.press('Shift+B'); check('asking for the other side flips the open draft back', /buy/i.test(await txt(p, '#dr-title')) && Math.abs(await p.$eval('#o-stop', (e) => +e.value) - a.s) < 0.02); await p.keyboard.press('Escape'); }
  // 7d. a limit the price has already passed fills at market, same stop distance and R:R, whichever way the replayed candles go.
  // The quick start's day is relative to today: on 13 Nov 2026 it became a day on which gold only rose, so a buy limit under the
  // price was never reached and the check measured nothing. Now: look ahead with → (no draft open), take the same steps back with
  // ← (Undo, 60 deep), then draft a buy limit 0.3 under the price if it fell, or a sell limit 0.3 over it if it rose (the page's
  // typeOf / D.type0 treat both alike), and step forward until the price is through it. A price that moved less than 0.3 either
  // way in 60 candles, or an Undo that does not bring the replay back, is a FAILURE, never a pass.
  { const last = async () => +((await txt(p, '#px-now')).match(/[\d.]+/) || [0])[0];
    await p.evaluate(() => document.activeElement && document.activeElement.blur());
    const a0 = await last(), n0 = await barN(p); let k = 0, qa = a0; while (k < 60 && Math.abs(qa - a0) < 0.31) { await p.keyboard.press('ArrowRight'); k++; qa = await last(); }
    for (let i = 0; i < k; i++) await p.keyboard.press('ArrowLeft'); await p.waitForTimeout(60);
    const sd = qa <= a0 - 0.31 ? 1 : qa >= a0 + 0.31 ? -1 : 0, back = (await last()) === a0 && (await barN(p)) === n0;
    const name = 'a limit the price already passed fills at market, same stop distance and R:R';
    if (!sd || !back) check(name, false, !back ? `Undo did not bring the replay back to bar ${n0} at ${a0}` : `price moved less than 0.3 either way in ${k} candles (${a0} -> ${qa}): nothing to test`);
    else { const side = sd > 0 ? 'buy' : 'sell'; await p.keyboard.press(sd > 0 ? 'Shift+B' : 'Shift+S'); const q0 = await p.$eval('#o-price', (e) => +e.value), le = +(q0 - sd * 0.3).toFixed(2);
      await p.fill('#o-price', String(le)); await p.fill('#o-stop', String((le - sd * 4).toFixed(2))); await p.fill('#o-target', String((le + sd * 8).toFixed(2))); await p.waitForTimeout(60);
      const t0 = await txt(p, '#dr-type'); let q1 = await last(); const past = () => (q1 - le) * sd < -0.01;
      await p.evaluate(() => document.activeElement && document.activeElement.blur()); for (let j = 0; j < 120 && !past(); j++) { await p.keyboard.press('ArrowRight'); q1 = await last(); }
      await p.click('#place'); await p.waitForTimeout(120);
      const f = await p.evaluate(() => { const c = document.querySelector('#open .pos-card'); return c && !/waiting/.test(c.textContent) ? { side: c.querySelector('.badge').textContent, stop: +c.querySelector('input[data-f=stop]').value, tgt: +c.querySelector('input[data-f=target]').value, entry: +c.querySelector('.pos-l b').textContent.replace(/,/g, '') } : null; });
      check(`${name} (a ${side} limit; the price ${sd > 0 ? 'fell' : 'rose'})`, /limit/.test(t0) && past() && f && f.side.includes(side) && Math.abs(f.entry - q1) < 0.02 && Math.abs((f.entry - f.stop) * sd - 4) < 0.03 && Math.abs((f.tgt - f.entry) * sd - 8) < 0.03 && /passed your limit/.test(await txt(p, '#toasts')) && !(await txt(p, '#o-err')), `${side} ${t0} ${le} -> ${q1} ${JSON.stringify(f)} ${await txt(p, '#o-err')}`); }
    if (await p.$('#open [data-act=close]')) await p.click('#open [data-act=close]'); if (await p.$('#open [data-act=cancel]')) await p.click('#open [data-act=cancel]'); await p.waitForTimeout(100); }
  // 8. play / pause / speed / skip day / jump
  await p.click('.speed [data-sp="80"]'); const bp = await barN(p); await p.click('#play'); await p.waitForTimeout(1500); await p.click('#play'); const ba = await barN(p); check('play advances bars and pauses', ba > bp + 5 && !(await p.$eval('#play', (e) => e.classList.contains('playing'))), `${bp}→${ba}`);
  const day0 = (await txt(p, '#now')).slice(0, 10); await p.click('#skipday'); check('skip day lands on the next trading day', (await txt(p, '#now')).slice(0, 10) !== day0, day0 + ' -> ' + await txt(p, '#now'));
  // 8b. on-chart trade UI (pass 9): draft readout with R presets and keys, Shift+drag placement, live position tags
  { await p.keyboard.press('Shift+B'); await p.waitForTimeout(120); check('draft readout shows on the chart with risk in $ and %', await vis(p, '#dchip') && /Risk/.test(await txt(p, '#dchip')) && /\d\.\d\d%/.test(await txt(p, '#dchip')), await txt(p, '#dchip'));
    await p.keyboard.press('3'); await p.waitForTimeout(80); const d3 = await p.evaluate(() => ({ e: +document.getElementById('o-price').value, s: +document.getElementById('o-stop').value, t: +document.getElementById('o-target').value }));
    check('key 3 sets the target at 3R', Math.abs((d3.t - d3.e) - 3 * (d3.e - d3.s)) < 0.05 && /1:3\.00/.test(await txt(p, '#dchip')), JSON.stringify(d3));
    await p.click('#dchip [data-dr="1"]'); await p.waitForTimeout(80); check('1R button on the chart readout', /1:1\.00/.test(await txt(p, '#dchip')), await txt(p, '#dchip'));
    await p.click('#dchip [data-dx]'); await p.waitForTimeout(80); check('✕ on the readout cancels the draft', !(await vis(p, '#dchip')) && !(await vis(p, '#draft')));
    const cb = await p.$eval('#chart', (e) => { const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; });
    await p.keyboard.down('Shift'); await p.mouse.move(cb.x + cb.w * 0.45, cb.y + cb.h * 0.35); await p.mouse.down(); await p.mouse.move(cb.x + cb.w * 0.45, cb.y + cb.h * 0.55, { steps: 6 }); await p.waitForTimeout(80);
    check('Shift+drag shows the live risk while dragging', await vis(p, '#dchip') && /Risk/.test(await txt(p, '#dchip')), await txt(p, '#dchip'));
    await p.mouse.up(); await p.keyboard.up('Shift'); await p.waitForTimeout(120);
    const sd = await p.evaluate(() => ({ side: document.getElementById('dr-title').textContent, e: +document.getElementById('o-price').value, s: +document.getElementById('o-stop').value, t: +document.getElementById('o-target').value }));
    check('Shift+drag down places a buy with the stop below and a 2R target', /buy/i.test(sd.side) && sd.s < sd.e && Math.abs((sd.t - sd.e) - 2 * (sd.e - sd.s)) < 0.05, JSON.stringify(sd));
    await p.screenshot({ path: OUT + 'ct-drag-draft.png' }); await p.click('#dchip [data-dx]');
    await p.click('#qt-drag'); check('drag button arms placement', (await p.getAttribute('#qt-drag', 'aria-pressed')) === 'true');
    await p.mouse.move(cb.x + cb.w * 0.45, cb.y + cb.h * 0.6); await p.mouse.down(); await p.mouse.move(cb.x + cb.w * 0.45, cb.y + cb.h * 0.45, { steps: 6 }); await p.mouse.up(); await p.waitForTimeout(120);
    check('drag up places a sell draft and disarms', /sell/i.test(await txt(p, '#dr-title')) && (await p.getAttribute('#qt-drag', 'aria-pressed')) === 'false', await txt(p, '#dr-title')); await p.keyboard.press('Escape');
    await p.keyboard.press('Shift+B'); await p.click('#dchip [data-dgo]'); await p.waitForTimeout(150);
    check('Confirm on the chart opens the trade; its tag shows P&L, R and the stop', (await p.$$('#ptags .ptag')).length === 1 && /R/.test(await txt(p, '#ptags .pv')) && /SL \d/.test(await txt(p, '#ptags .sl')), await txt(p, '#ptags'));
    // chart design pass (9 Nov): live P&L pill at the price, grip handles, two-row legend, symbol watermark, tabular scales
    await p.waitForTimeout(250); const pill = await p.$eval('#pnlpill', (e) => ({ vis: !e.hidden && e.offsetParent != null, t: e.textContent, fs: parseFloat(getComputedStyle(e).fontSize) }));
    check('live P&L pill rides at the price with an icon, a sign and R (12 px+)', pill.vis && /[▲▼]/.test(pill.t) && /[+−]\$/.test(pill.t) && /\dR/.test(pill.t) && pill.fs >= 12, JSON.stringify(pill));
    const look = await p.evaluate(() => window.ctChart()); check('draggable stop / target lines carry grip handles', look.handles >= 2, JSON.stringify(look));
    const gw = await p.evaluate(() => { const o = window.ctChartOpts ? window.ctChartOpts() : null; return o; }); check('no market name behind the candles and no grid lines (owner, 17 Nov 2026); scales in Inter (18 Nov 2026)', gw && gw.wm === false && gw.v === false && gw.h === false && /Inter/.test(look.font), JSON.stringify(gw) + ' | ' + look.font);
    const lg = await p.$eval('#legend', (e) => ({ rows: e.children.length, t: e.textContent, fs: Math.min(...[...e.querySelectorAll('*')].map((x) => parseFloat(getComputedStyle(x).fontSize))) }));
    check('legend: symbol, timeframe and time in UTC, then O H L C and change % (12 px+)', lg.rows === 2 && /XAU\/USD/.test(lg.t) && /UTC/.test(lg.t) && /O \d.*H \d.*L \d.*C \d/.test(lg.t) && /%\)/.test(lg.t) && lg.fs >= 12, JSON.stringify(lg));
    await p.click('.speed [data-sp="1000"]'); await p.click('#play'); const s1 = []; for (let k = 0; k < 6; k++) { await p.waitForTimeout(140); s1.push(await txt(p, '#ptags .pv')); } await p.click('#play');
    check('position tag P&L moves with the forming candle', new Set(s1.filter(Boolean)).size > 1, s1.join(' / '));
    await p.screenshot({ path: OUT + 'ct-pos-tag.png' });
    if ((await p.$$('#ptags .ptag')).length) { await p.click('#ptags [data-pa="close"]'); await p.waitForTimeout(150); }
    check('✕ on the tag closes the trade', (await p.$$('#ptags .ptag')).length === 0 && (await p.$$('.pos-card')).length === 0);
    await p.waitForTimeout(200); const lk2 = await p.evaluate(() => window.ctChart());
    check('flat: the P&L pill goes; closed trades show entry → exit connectors with a signed R label', await p.$eval('#pnlpill', (e) => e.hidden) && lk2.conn >= 1 && lk2.lbl >= 1, JSON.stringify(lk2)); }
  // 9. layers and context
  await p.click('#laydd summary'); for (const l of ['ema20', 'ema50', 'vol', 'sess', 'pdhl', 'anim']) await p.click(`.ddp [data-l=${l}]`).catch(() => {}); await p.keyboard.press('Escape');
  check('layer toggles flip state', await p.evaluate(() => JSON.parse(localStorage.getItem('btLab:layers') || '{}').ema20 === true));
  // split view (10 Nov): Layout puts up to four charts side by side, each on its own timeframe, all at the replay's moment
  const paneWait = () => p.waitForFunction(() => [...document.querySelectorAll('.xp-t')].every((e) => !/Loading/.test(e.textContent)), null, { timeout: 60000 }).catch(() => {});
  check('session form: twelve timeframes, 15 seconds to 1 day', (await p.$$eval('#tfchips button', (e) => e.map((x) => x.textContent))).join(' ') === '15s 30s 1m 2m 5m 10m 15m 30m 1h 2h 4h D' && await p.$eval('#tfchips [aria-pressed="true"]', (e) => e.dataset.tf) === '15m');
  await p.click('#splitdd summary'); await p.click('#splitdd [data-split="2"]'); await p.waitForSelector('.xp'); await p.selectOption('.xp .xp-tf', '4h'); await paneWait();
  check('H4 chart loads beside the replay, its last candle forming', await p.$eval('#panes', (e) => e.dataset.n) === '2' && /forming/.test(await txt(p, '.xp .xp-t')), await txt(p, '.xp .xp-t'));
  await p.click('#splitdd summary'); await p.click('#splitdd [data-split="4"]'); await p.waitForFunction(() => document.querySelectorAll('.xp').length === 3); await p.selectOption('.xp:last-child .xp-tf', '5m'); await paneWait(); await p.waitForTimeout(300);
  { const sp = await p.evaluate(() => { const s = ctSplit(); return { n: s.n, panes: s.panes.map((P) => ({ tf: P.tf, rel: P.rel, n: P.n, ok: !!P.last && P.last.close === s.close && (P.rel === 'lower' ? P.last.time + P.sec <= s.now + 900 : P.last.time <= s.now) && (P.rel !== 'higher' || (Math.abs(P.last.high - P.hi) < 1e-9 && Math.abs(P.last.low - P.lo) < 1e-9)) })) }; });
    check('four charts: every pane ends at the replay moment (no candle from the future)', sp.n === 4 && sp.panes.length === 3 && sp.panes.every((x) => x.ok && x.n > 20) && sp.panes.some((x) => x.rel === 'lower') && sp.panes.some((x) => x.rel === 'higher'), JSON.stringify(sp));
    const g = await p.evaluate(() => { const r = (id) => document.getElementById(id).getBoundingClientRect(), c = r('chart'), q = r('qtr'); return q.left >= c.left - 1 && q.right <= c.right + 1 && document.documentElement.scrollWidth <= innerWidth; }); check('four charts: quick Buy / Sell stays on the first chart, no sideways scroll', g); await p.screenshot({ path: OUT + 'ct-split4.png' }); }
  await p.click('#splitdd summary'); await p.click('#splitdd [data-split="1"]'); await p.waitForTimeout(250);
  check('back to one chart: the panes are gone', (await p.$$('.xp')).length === 0 && await p.$eval('#panes', (e) => getComputedStyle(e).display) === 'contents');
  // 10. drawings
  const box = await p.$eval('#chart', (e) => { const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; });
  await p.click('#drawdd summary'); await p.click('[data-dt=h]'); await p.mouse.click(box.x + box.w * 0.5, box.y + box.h * 0.25);
  await p.click('#drawdd summary'); await p.click('[data-dt=r]'); await p.mouse.click(box.x + box.w * 0.3, box.y + box.h * 0.4); await p.mouse.click(box.x + box.w * 0.4, box.y + box.h * 0.5);
  const nd = await p.evaluate(() => Object.values(JSON.parse(localStorage.getItem('btLab:sessions')))[0].draw.length); check('drawings placed and saved', nd === 2, nd);
  await p.click('#drawdd summary'); await p.click('[data-dx=last]'); check('remove last drawing', (await p.evaluate(() => Object.values(JSON.parse(localStorage.getItem('btLab:sessions')))[0].draw.length)) === 1);
  // selection (chart design pass): click a box to select it, Delete removes it
  await p.click('#drawdd summary'); await p.click('[data-dt=r]'); await p.mouse.click(box.x + box.w * 0.3, box.y + box.h * 0.4); await p.mouse.click(box.x + box.w * 0.4, box.y + box.h * 0.5); await p.waitForTimeout(350);
  await p.mouse.move(box.x + box.w * 0.35, box.y + box.h * 0.45); await p.mouse.click(box.x + box.w * 0.35, box.y + box.h * 0.45); await p.waitForTimeout(100);
  const selA = await p.evaluate(() => window.ctChart()); await p.keyboard.press('Delete'); await p.waitForTimeout(100); const selB = await p.evaluate(() => window.ctChart());
  check('click selects a drawing and Delete removes it', selA.sel === 1 && selA.drawings === 2 && selB.drawings === 1 && selB.sel === -1, JSON.stringify([selA.sel, selA.drawings, selB.drawings]));
  // 11. prop firm challenge: fail fast with 6% risk on FTMO
  await p.selectOption('#firm', 'ftmo2'); await p.click('#pf-start'); await p.click('dialog.msd button.pri').catch(() => {});
  await p.waitForFunction(() => /live/.test(document.getElementById('pf-status').textContent), null, { timeout: 10000 }).catch(() => {});   // the challenge starts when the confirm dialog has closed, not 200 ms after the click
  check('challenge starts at the firm size', /100,000/.test(await txt(p, '#bal')) && /live/.test(await txt(p, '#pf-status')), await txt(p, '#pf-status'));
  // The side is the one the next candles go AGAINST (looked up with →, taken back with ← Undo), and the trade has NO target (a 3R target on a
  // one-candle stop was reached before the fall, +18 %, and the losses after it no longer breached the day's limit), so the check does
  // not depend on the market of the day: six blind buys won on a session that started on a weekend (30 Nov and 1 Dec 2026: the quick start's day,
  // now - 30 days, was a Saturday and a Sunday, the replay began at Friday's close and gold then rose).
  const pxNow = async () => +((await txt(p, '#px-now')).match(/[\d.]+/) || [0])[0];
  const losingSide = async () => { await p.evaluate(() => document.activeElement && document.activeElement.blur()); const a0 = await pxNow(); let k = 0; for (; k < 12; k++) await p.keyboard.press('ArrowRight'); const a1 = await pxNow(); for (let i = 0; i < k; i++) await p.keyboard.press('ArrowLeft'); await p.waitForTimeout(60); if (process.env.AUDIT_TRACE) console.log('TRACE side', a0, a1, await pxNow()); return a1 >= a0 ? 'Shift+S' : 'Shift+B'; };
  let failed = false; for (let k = 0; k < 6 && !failed; k++) { await p.keyboard.press(await losingSide()); await p.fill('#o-risk', '6'); await p.dispatchEvent('#o-risk', 'input'); await p.click('[data-sl="bar"]'); await p.click('[data-tp="0"]'); await p.click('#place'); for (let i = 0; i < 80; i++) { await p.keyboard.press('ArrowRight'); if (!(await p.$('.pos-card'))) break; } failed = /failed/.test(await txt(p, '#pf-status')); if (process.env.AUDIT_TRACE) console.log('TRACE', k, await pxNow(), await txt(p, '#bal'), await txt(p, '#pf-status'), (await p.$$('.pos-card')).length); }
  check('daily loss / max loss trips the challenge', failed, await txt(p, '#pf'));
  check('a breach flattens the account', (await p.$$('.pos-card')).length === 0, await txt(p, '#open'));
  { const v = await p.evaluate(() => { const q = (s) => document.querySelector(s); return { state: (q('#pf .pf-state') || {}).textContent || '', bad: !!q('#pf .pf-state.bad'), tb: !!q('#pf .pf-tb'), gauges: document.querySelectorAll('#pf .pfg svg').length, breached: /Breached/.test((q('#pf .pf-gs') || {}).textContent || ''), pips: document.querySelectorAll('#pf .pf-days i').length, phases: document.querySelectorAll('#pf .pf-ph li').length }; });
    check('challenge progress: failed in words, target bar, daily / max loss gauges (breached named), days as pips, phases', /Failed/.test(v.state) && v.bad && v.tb && v.gauges === 2 && v.breached && v.pips >= 4 && v.phases === 2, JSON.stringify(v)); }
  await p.click('.tabs [data-t=log]'); check('challenge log lists the days', (await p.$$('#pflog tr')).length > 1); await p.click('.tabs [data-t=journal]');
  await p.fill('#o-risk', '1'); await p.click('#pf-stop').catch(() => {}); await p.click('dialog.msd button.pri').catch(() => {});
  // 12. tabs: stats, calendar, export
  await p.click('.tabs [data-t=stats]'); check('statistics render', (await p.$$('#stats div')).length >= 16 && !/NaN|undefined/.test(await txt(p, '#stats')), (await txt(p, '#stats')).slice(0, 80));
  check('session table renders', (await p.$$('#bysess tr')).length >= 2);
  await p.click('.tabs [data-t=journal]'); await p.click('#jbody td.mist >> nth=0'); await p.check('#mist-grid input[value="FOMO"]'); await p.click('#mist-save'); await p.waitForTimeout(100);
  check('a trade can be reviewed with a mistake tag', /FOMO/.test(await txt(p, '#jbody td.mist')));
  await p.click('.tabs [data-t=stats]'); check('mistake breakdown renders', /FOMO/.test(await txt(p, '#bymist')));
  if (!(await p.$eval('#mc-run', (e) => e.disabled))) { await p.click('#mc-run'); await p.waitForTimeout(200); check('pass probability runs', /pass|fail/.test(await txt(p, '#mc-out')));
    const f = await p.evaluate(() => ({ bands: document.querySelectorAll('#mc-fan .bv-fan1, #mc-fan .bv-fan2').length, med: document.querySelectorAll('#mc-fan .bv-fanm').length, labs: [...document.querySelectorAll('#mc-fan svg text')].map((e) => e.textContent).join(' '), tg: !!document.querySelector('#mc-fan .bv-tgt'), fl: !!document.querySelector('#mc-fan .bv-flr') }));
    check('Monte Carlo fan: 5th-95th and 25th-75th bands, median, percentiles labelled, target and max loss drawn', f.bands === 2 && f.med === 1 && /5th/.test(f.labs) && /25th/.test(f.labs) && /median/.test(f.labs) && /75th/.test(f.labs) && /95th/.test(f.labs) && f.tg && f.fl && /Target/.test(f.labs), JSON.stringify(f).slice(0, 140));
    const rc = await p.evaluate(() => ({ pts: document.querySelectorAll('#mc-rc .bv-rcp').length, you: document.querySelectorAll('#mc-rc .bv-rcy').length, t: document.querySelector('#mc-rc svg') ? document.querySelector('#mc-rc svg').textContent : '' }));
    check('best risk per trade as a curve with your risk and the best marked', rc.pts === 9 && rc.you >= 1 && /Yours/.test(rc.t) && (/Best/.test(rc.t) || /also the best/.test(rc.t)), JSON.stringify(rc).slice(0, 140));
    await p.hover('#mc-fan .bv-hit >> nth=5'); await p.waitForTimeout(80); check('fan tooltip names the percentiles after N trades', await p.$eval('.bv-tip', (e) => !e.hidden && /After 6 trades/.test(e.textContent) && /median/.test(e.textContent)).catch(() => false)); } else check('pass probability waits for 5 trades', /needs at least 5/.test(await txt(p, '#mc-note')));
  await p.click('.tabs [data-t=cal]'); const t1 = await txt(p, '#cal-title'); await p.click('#cal-prev'); check('calendar navigates', (await txt(p, '#cal-title')) !== t1); await p.click('#cal-next');
  await p.click('.tabs [data-t=data]'); const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#exp-csv')]); const csv = fs.readFileSync(await dl.path(), 'utf8'); check('CSV export has the trades', csv.trim().split('\n').length >= 2 && /entry/.test(csv.split('\n')[0]), csv.split('\n')[0]);
  const [dj] = await Promise.all([p.waitForEvent('download'), p.click('#exp-json')]); const js = JSON.parse(fs.readFileSync(await dj.path(), 'utf8')); check('JSON export is a session', js.acct && js.sym === 'xau');
  // 12b. review pass: journal filters / sort / click-through / inline screenshot, analytics charts, session report
  { await p.click('.tabs [data-t=journal]'); const nAll = (await p.$$('#jbody tr[data-id]')).length;
    // the side the journal holds (3 Dec 2026: on some dates every trade so far is a sell; the filter is what is checked, not the side)
    const have = await p.$$eval('#jbody tr[data-id] .badge', (b) => b.map((x) => x.textContent)), want = have.includes('buy') ? 'buy' : 'sell';
    await p.click('#jf-side [data-v=' + want + ']'); const sides = await p.$$eval('#jbody tr[data-id] .badge', (b) => b.map((x) => x.textContent));
    check('journal filter by side shows only buys and counts them', sides.length > 0 && sides.every((x) => x === want) && /of \d+ trades/.test(await txt(p, '#jf-n')), sides.join(',') + ' ' + await txt(p, '#jf-n'));
    await p.click('#jf-res [data-v=loss]'); const nets = await p.$$eval('#jbody tr[data-id] td.net', (b) => b.map((x) => x.textContent)); check('win / loss filter keeps losses only', nets.every((x) => /−/.test(x)), nets.join(' '));
    await p.click('#jf-clear'); check('clear filters brings every trade back', (await p.$$('#jbody tr[data-id]')).length === nAll, nAll);
    await p.click('.jt th[data-k=R] button'); let rs = await p.$$eval('#jbody tr[data-id] .rchip', (b) => b.map((x) => parseFloat(x.textContent.replace('−', '-')) || 0));
    const desc = rs.every((v, i) => !i || rs[i - 1] >= v); await p.click('.jt th[data-k=R] button'); rs = await p.$$eval('#jbody tr[data-id] .rchip', (b) => b.map((x) => parseFloat(x.textContent.replace('−', '-')) || 0));
    check('R column sorts both ways', desc && rs.every((v, i) => !i || rs[i - 1] <= v) && (await p.getAttribute('.jt th[data-k=R]', 'aria-sort')) === 'ascending', rs.join(' '));
    await p.fill('#jbody tr[data-id] input[data-f=tags] >> nth=0', 'breakout'); await p.press('#jbody tr[data-id] input[data-f=tags] >> nth=0', 'Tab'); await p.waitForTimeout(100);
    check('inline tag edit feeds the setup filter', await p.$$eval('#jf-tag [data-v]', (o) => o.some((x) => x.dataset.v === 'breakout')));
    await p.click('#jf-tag [data-v=breakout]'); check('setup filter narrows the journal', (await p.$$('#jbody tr[data-id]')).length === 1); await p.click('#jf-clear');
    await p.click('#jbody tr[data-id] [data-go] >> nth=0'); await p.waitForTimeout(400);
    check('click-through frames the trade and draws its levels', /trade \d+/.test(await txt(p, '#legend')) && await p.evaluate(() => document.querySelector('#jbody tr.hl') != null), await txt(p, '#legend'));
    await p.screenshot({ path: OUT + 'ct-review-trade.png' });
    const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAFklEQVR4nGP8z8DAwMDAxMDAwMDAAAANHQEDasKb6QAAAABJRU5ErkJggg==', 'base64');
    const [fc] = await Promise.all([p.waitForEvent('filechooser'), p.click('#jbody tr[data-id] [data-up] >> nth=-1')]); await fc.setFiles({ name: 'shot.png', mimeType: 'image/png', buffer: png }); await p.waitForTimeout(400);
    check('a screenshot can be added inline', /Screenshot saved/.test(await txt(p, '#toasts')), await txt(p, '#toasts'));
    { await p.click('#jf-side [data-v=buy]'); const ch = await p.evaluate(() => ({ on: document.querySelector('#jf-side [data-v=buy]').getAttribute('aria-pressed'), all: document.querySelector('#jf-side [data-v=""]').getAttribute('aria-pressed') }));
      await p.click('#jf-side [data-v=buy]'); const off = await p.getAttribute('#jf-side [data-v=""]', 'aria-pressed');
      check('journal filters are chips: pressed state, a second tap turns a filter off', ch.on === 'true' && ch.all === 'false' && off === 'true', JSON.stringify(ch) + ' ' + off); }
    await p.waitForTimeout(200); check('journal rows carry a mini chart of the trade (price, entry, stop, exit)', await p.evaluate(() => { const m = document.querySelector('#jbody tr[data-id] .mini.ok svg'); return !!(m && m.querySelector('.m-px') && m.querySelector('.m-sl') && m.querySelector('.m-out')); }));
    await p.click('.tabs [data-t=stats]'); await p.waitForTimeout(200);
    check('KPI tiles: win rate, expectancy, profit factor', /Win rate/.test(await txt(p, '#kpis')) && /Expectancy/.test(await txt(p, '#kpis')) && /Profit factor/.test(await txt(p, '#kpis')) && !/NaN|undefined/.test(await txt(p, '#kpis')), await txt(p, '#kpis'));
    check('equity curve with drawdown shading and legend', (await p.$$('#v-eq svg .bv-line')).length === 1 && (await p.$$('#v-eq .bv-dd')).length === 1 && /Drawdown/.test(await txt(p, '#v-eq .bv-leg')));
    check('R histogram renders bars and the average', (await p.$$('#v-hist .bv-bar')).length >= 2 && /avg/.test(await txt(p, '#v-hist')));
    check('weekday × hour heatmap renders cells', (await p.$$('#v-heat .bv-cell')).length >= 1 && (await p.$$('#v-heat .bv-cell0')).length > 50);
    await p.hover('#v-heat .bv-cell >> nth=0'); await p.waitForTimeout(80); check('chart tooltip shows on hover', await p.$eval('.bv-tip', (e) => !e.hidden && /UTC/.test(e.textContent)).catch(() => false));
    { const k = await p.evaluate(() => [...document.querySelectorAll('#kpis .kh .kpi small')].map((e) => e.textContent)); check('analytics header: win rate, avg R, profit factor and expectancy in one row', k.join('|') === 'Win rate|Avg R|Profit factor|Expectancy' && /Max drawdown/.test(await txt(p, '#kpis .kh2')), k.join('|')); }
    check('by-session and by-weekday bars with signed R labels', (await p.$$('#v-sess .bv-bar')).length >= 1 && (await p.$$('#v-day .bv-bar')).length >= 1 && /R/.test(await txt(p, '#v-day .bv-val')) && (await p.$$('#bysess tr')).length >= 2);
    { const small = await p.evaluate(() => [...document.querySelectorAll('#tab-stats svg text, #tab-stats .bv-leg, #kpis small, #kpis span, #tab-journal th, #tab-journal td small, #jf button, #pf *')].filter((e) => e.getClientRects().length && e.textContent.trim() && !e.children.length).map((e) => [e.textContent.trim().slice(0, 20), parseFloat(getComputedStyle(e).fontSize)]).filter(([, f]) => f < 11.95));
      check('analytics, journal and challenge text is 12 px or more', small.length === 0, JSON.stringify(small.slice(0, 6))); }
    { await p.emulateMedia({ colorScheme: 'dark' }); const c0 = await aaStats(p), bg = await p.evaluate(() => getComputedStyle(document.body).backgroundColor); await p.emulateMedia({ colorScheme: 'light' }); check('AA contrast (4.5:1) for analytics text in the dark theme', !c0.length && bg === 'rgb(18, 19, 21)', bg + ' ' + c0.slice(0, 6).join(' | ')); }
    check('setup and rule-compliance charts render', (await p.$$('#v-tag .bv-bar')).length >= 1 && ((await p.$$('#v-rules .bv-bar')).length >= 1 || /Tick/.test(await txt(p, '#v-rules'))), await txt(p, '#v-rules'));
    await p.click('.tabs [data-t=journal]'); await p.click('#jf-side [data-v=sell]'); await p.click('.tabs [data-t=stats]'); check('analytics follow the journal filters', /journal filters/.test(await txt(p, '#afilt'))); await p.screenshot({ path: OUT + 'ct-analytics.png', fullPage: true });
    await p.click('.tabs [data-t=journal]'); await p.click('#jf-clear'); await p.click('.tabs [data-t=stats]');
    await p.click('#rep-btn'); await p.waitForTimeout(200); check('session report opens with key numbers, best / worst and mistakes', await p.$eval('#repd', (e) => e.open) && /Win rate/.test(await txt(p, '#rep')) && /Best trade/.test(await txt(p, '#rep')) && /Mistakes/.test(await txt(p, '#rep')) && (await p.$$('#rep-eq svg')).length === 1);
    await p.screenshot({ path: OUT + 'ct-report.png' });
    await ctx.grantPermissions(['clipboard-read', 'clipboard-write']).catch(() => {}); await p.click('#rep-copy'); await p.waitForTimeout(150); const clip = await p.evaluate(() => navigator.clipboard.readText()).catch(() => '');
    check('report copies as text', /session report/.test(clip) && /Net P&L/.test(clip), clip.slice(0, 80));
    const [dp] = await Promise.all([p.waitForEvent('download'), p.click('#rep-png')]); const pb = fs.readFileSync(await dp.path()); check('report downloads as a PNG image', pb.slice(1, 4).toString() === 'PNG' && pb.length > 5000, pb.length); fs.writeFileSync(OUT + 'ct-report-image.png', pb);
    const [pw] = await Promise.all([ctx.waitForEvent('page'), p.click('#rep-print')]); await pw.waitForLoadState(); check('printable page opens with the report', /Best trade/.test(await pw.textContent('body')) && (await pw.$$('svg')).length === 1); await pw.screenshot({ path: OUT + 'ct-report-print.png', fullPage: true }); await pw.close();
    await p.keyboard.press('Escape'); }
  // 13. reload resumes the session
  await p.click('.tabs [data-t=journal]'); const jn = (await p.$$('#jbody tr[data-id]')).length; await p.reload({ waitUntil: 'load' }); await p.waitForFunction(() => /Resumed/.test(document.getElementById('loadmsg').textContent), null, { timeout: 120000 }).catch(() => {}); await p.waitForTimeout(500);
  check('reload resumes the last session', (await p.$$('#jbody tr[data-id]')).length === jn && jn > 0, `${jn} vs ${(await p.$$('#jbody tr[data-id]')).length}`);
  // 14. full screen with the trade dock
  await p.keyboard.press('f'); await p.waitForTimeout(300);
  const fsI = await p.evaluate(() => { const tc = document.getElementById('tradecard').getBoundingClientRect(), ch = document.getElementById('chart').getBoundingClientRect(); return { fs: document.body.classList.contains('fs'), dock: getComputedStyle(document.getElementById('tradecard')).position, chartH: Math.round(ch.height), tbFloat: document.getElementById('tb').classList.contains('float'), tcX: Math.round(tc.left) }; });
  check('F enters full screen: chart fills, Trade dock and replay bar float', fsI.fs && fsI.dock === 'fixed' && fsI.chartH > 850 && fsI.tbFloat, JSON.stringify(fsI));
  await p.keyboard.press('Shift+S'); check('Sell draft works in full screen', await vis(p, '#draft')); await p.keyboard.press('Escape');
  const g = await p.$eval('#tc-grip', (e) => { const r = e.getBoundingClientRect(); return { x: r.left + 5, y: r.top + 5 }; }); await p.mouse.move(g.x, g.y); await p.mouse.down(); await p.mouse.move(g.x - 600, g.y + 100, { steps: 8 }); await p.mouse.up();
  check('Trade dock drags', (await p.$eval('#tradecard', (e) => e.getBoundingClientRect().left)) < fsI.tcX - 300);
  await p.screenshot({ path: OUT + 'ct-fs.png' });
  await p.click('#fs-btn'); await p.waitForTimeout(200); check('full screen exits and the Trade card returns to the side', !(await p.evaluate(() => document.body.classList.contains('fs'))) && (await p.$eval('#tradecard', (e) => !!e.closest('.side'))));
  // 15. settings: commission
  await p.$eval('#comm', (e) => { e.closest('details').open = true; }); await p.fill('#comm', '7'); await p.dispatchEvent('#comm', 'change'); await p.evaluate(() => document.activeElement.blur());
  await p.keyboard.press('Shift+B'); await p.click('#place'); await p.click('#open [data-act=close]'); await p.waitForTimeout(100); const lastNet = await p.$eval('#jbody tr[data-id] td.net', (e) => e.textContent); check('commission is charged on close', /−\$7|-\$7|−\$/.test(lastNet), lastNet);
  // 16. new session + delete
  await p.click('#sess-toggle'); await p.click('#newsess'); check('New session clears the chart', (await txt(p, '#sess-sum')).includes('New session'));
  // 17. phone layout and light theme
  const m = await ctx.newPage(); await route(m); await me(m, OWNER); await m.setViewportSize({ width: 390, height: 844 }); await m.goto(H + '/backtest.html', { waitUntil: 'load' }); await m.waitForTimeout(2500);
  await m.evaluate(() => window.openGuide()); const gw = await m.$eval('#guide', (e) => { const r = e.getBoundingClientRect(); return { l: r.left, r: r.right }; }); check('phone: guide fits at 390 px', gw.l >= 8 && gw.r <= 382, JSON.stringify(gw)); await m.screenshot({ path: OUT + 'ct-guide-phone.png' }); await m.keyboard.press('Escape');
  check('phone: no sideways scroll', !(await m.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)), await m.evaluate(() => document.documentElement.scrollWidth));
  await m.evaluate(() => localStorage.setItem('msPrefs', JSON.stringify({ theme: 'light' }))); await m.reload({ waitUntil: 'load' }); await m.waitForTimeout(1500);
  check('light theme applies', await m.evaluate(() => getComputedStyle(document.body).backgroundColor !== 'rgb(18, 19, 21)'), await m.evaluate(() => getComputedStyle(document.body).backgroundColor));
  await m.screenshot({ path: OUT + 'ct-phone-light.png' });
  await m.evaluate(() => localStorage.setItem('msPrefs', JSON.stringify({ theme: 'midnight' }))); await m.reload({ waitUntil: 'load' }); await m.waitForTimeout(1200);
  check('midnight theme applies to ChronosTrade', await m.evaluate(() => getComputedStyle(document.body).backgroundColor === 'rgb(11, 12, 14)'), await m.evaluate(() => getComputedStyle(document.body).backgroundColor));
  await m.emulateMedia({ reducedMotion: 'reduce' }); check('reduced motion: chart pills do not animate', await m.evaluate(() => parseFloat(getComputedStyle(document.getElementById('pnlpill')).transitionDuration) === 0 && getComputedStyle(document.getElementById('dchip')).animationName === 'none')); await m.emulateMedia({ reducedMotion: null });
  await m.evaluate(() => localStorage.setItem('msPrefs', JSON.stringify({ theme: 'light' }))); await m.reload({ waitUntil: 'load' }); await m.waitForTimeout(1200);
  await m.waitForFunction(() => /Resumed/.test(document.getElementById('loadmsg').textContent), null, { timeout: 120000 }).catch(() => {});
  { await m.$eval('.chartc', (e) => e.scrollIntoView()); await m.waitForTimeout(150); await m.keyboard.press('b'); await m.waitForTimeout(300);
    const tz = await m.evaluate(() => { const t = [...document.querySelectorAll('#toasts .toast')].filter((e) => e.getClientRects().length).map((e) => e.getBoundingClientRect()), c = document.getElementById('chart').getBoundingClientRect(); return { n: t.length, b: t.length ? Math.round(t[t.length - 1].bottom) : -1, h: t.length ? Math.round(t[t.length - 1].height) : 0, ct: Math.round(c.top), cb: Math.round(c.bottom) }; });
    check('phone: a toast after a trade sits above the chart, one at a time, compact', tz.n === 1 && tz.h <= 44 && (tz.b <= tz.ct || tz.b <= 52), JSON.stringify(tz)); await m.evaluate(() => { const c = document.querySelector('#open [data-act=close]'); if (c) c.click(); }); await m.waitForTimeout(150); }
  { await m.click('.tabs [data-t=stats]').catch(() => {}); await m.waitForTimeout(300); check('phone: analytics fit at 390 px', !(await m.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1))); await m.$eval('#tab-stats', (e) => e.scrollIntoView()); await m.screenshot({ path: OUT + 'ct-analytics-phone-light.png' });
    { const c1 = await aaStats(m); await m.click('.tabs [data-t=journal]'); await m.waitForTimeout(200); const c2 = await aaStats(m); await m.click('.tabs [data-t=stats]'); await m.waitForTimeout(200);
      check('AA contrast (4.5:1) for analytics and journal text in the light theme', !c1.length && !c2.length, [...c1, ...c2].slice(0, 6).join(' | ')); }
    await m.click('#rep-btn').catch(() => {}); await m.waitForTimeout(200); const rw = await m.$eval('#repd', (e) => { const r = e.getBoundingClientRect(); return { l: r.left, r: r.right }; }); check('phone: session report fits', rw.l >= 0 && rw.r <= 390, JSON.stringify(rw)); await m.screenshot({ path: OUT + 'ct-report-phone-light.png' }); await m.keyboard.press('Escape'); }
  { await m.evaluate(() => localStorage.setItem('msPrefs', JSON.stringify({ theme: 'midnight' }))); await m.reload({ waitUntil: 'load' }); await m.waitForFunction(() => /Resumed/.test(document.getElementById('loadmsg').textContent), null, { timeout: 120000 }).catch(() => {}); await m.waitForTimeout(400);
    await m.click('.tabs [data-t=stats]'); await m.waitForTimeout(300); const c3 = await aaStats(m); await m.click('.tabs [data-t=journal]'); await m.waitForTimeout(200); const c4 = await aaStats(m);
    check('AA contrast (4.5:1) for analytics and journal text in the midnight theme', !c3.length && !c4.length, [...c3, ...c4].slice(0, 6).join(' | ')); }
  // 18. toolbar (pass 11): Replay | time | Chart tools | View, one row at 1366 × 768 with nothing important below the fold;
  // phones keep replay, speed, jump and Buy / Sell in sight and put Chart tools and View behind More; J jumps; 100+ trades stay quick
  for (const [w, h] of [[1366, 768], [390, 844]]) { const q = await ctx.newPage(); q.on('pageerror', (e) => errs.push(w + ': ' + e.message)); await route(q); await me(q, OWNER); await q.setViewportSize({ width: w, height: h });
    await q.goto(H + '/backtest.html', { waitUntil: 'load' }); await q.waitForFunction(() => /Resumed/.test(document.getElementById('loadmsg').textContent), null, { timeout: 120000 }).catch(() => {}); await q.waitForTimeout(500);
    const L = await q.evaluate(() => { const r = (s) => { const e = document.querySelector(s); if (!e) return null; const b = e.getBoundingClientRect(); return { t: Math.round(b.top), b: Math.round(b.bottom), l: Math.round(b.left), r: Math.round(b.right), h: Math.round(b.height), v: b.width > 0 }; };
      return { tb: r('#tb'), play: r('#play'), sp: r('.speed [data-sp="80"]'), jump: r('#jumpdd > summary'), lay: r('#laydd > summary'), draw: r('#drawdd > summary'), fs: r('#fs-btn'), more: r('#tb-more'), buy: r('#qt-buy'), sell: r('#qt-sell'), vh: innerHeight, vw: innerWidth, sw: document.documentElement.scrollWidth }; });
    const inView = (k) => !!(L[k] && L[k].v && L[k].b <= L.vh && L[k].t >= 0 && L[k].r <= L.vw && L[k].l >= 0);
    if (w > 700) {
      check('1366×768: the toolbar is one row; replay, speed, jump, chart tools, view and Buy / Sell all in sight', L.tb.h <= 64 && Math.abs(L.fs.t - L.play.t) < 8 && ['play', 'sp', 'jump', 'lay', 'draw', 'fs', 'buy', 'sell'].every(inView) && !inView('more'), JSON.stringify(L));
      await q.screenshot({ path: OUT + 'ct-1366.png' });
      const n0 = await barN(q); await q.keyboard.press('j'); await q.waitForTimeout(120); const jo = await q.$eval('#jumpdd', (e) => e.open); await q.keyboard.press('Enter'); await q.waitForTimeout(400); const n1 = await barN(q);
      check('J opens the jump popover (a day ahead filled in) and Enter jumps forward', jo && n1 > n0 && !(await q.$eval('#jumpdd', (e) => e.open)), `${jo} ${n0} -> ${n1}`);
      // a long journal: 110 one-click trades; the table shows 100 with "Show more", and closing a trade stays quick
      await q.evaluate(async () => { const k = (key) => document.body.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true })); for (let i = 0; i < 110; i++) { k(i % 2 ? 's' : 'b'); const c = document.querySelector('#open [data-act=close]'); if (c) c.click(); if (i % 10 === 0) await new Promise((r) => setTimeout(r, 0)); } });
      await q.waitForTimeout(300); const rows = (await q.$$('#jbody tr[data-id]')).length, moreBtn = await q.$('#jbody [data-jmore]');
      // the middle of five closes: one reading also times whatever else the machine did in that instant (157 and 406 ms were read on a busy one)
      const ms = await q.evaluate(async () => { const all = []; for (let i = 0; i < 5; i++) { document.body.dispatchEvent(new KeyboardEvent('keydown', { key: i % 2 ? 's' : 'b', bubbles: true })); const t0 = performance.now(); document.querySelector('#open [data-act=close]').click(); await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0))); all.push(Math.round(performance.now() - t0)); } return all.sort((a, b) => a - b)[2]; });
      check('100+ trades: the journal shows the latest 50 with "Show more"', rows === 50 && !!moreBtn, `${rows} rows, more ${!!moreBtn}`);
      if (moreBtn) { await q.waitForTimeout(200); await q.click('#jbody [data-jmore]'); await q.waitForTimeout(150); } check('"Show more" adds the older trades', (await q.$$('#jbody tr[data-id]')).length > 50);
      await q.reload({ waitUntil: 'load' }); await q.waitForFunction(() => /Resumed/.test(document.getElementById('loadmsg').textContent), null, { timeout: 120000 }).catch(() => {}); await q.waitForTimeout(500);
      await q.$eval('.tw', (e) => e.scrollIntoView()); await q.waitForTimeout(250); const mk = await q.evaluate(() => ({ ok: document.querySelectorAll('#jbody .mini.ok').length, all: document.querySelectorAll('#jbody .mini').length }));
      check('journal mini charts are lazy: after a reload only the rows in view are drawn', mk.ok > 0 && mk.ok < mk.all, JSON.stringify(mk));
      check('closing a trade with 100+ in the journal takes under 150 ms', ms < 150, ms + ' ms');
    } else {
      check('390×844: one toolbar row; replay, speed, jump, More and Buy / Sell in sight without scrolling', L.tb.h <= 64 && Math.abs(L.more.t - L.play.t) < 8 && ['play', 'sp', 'jump', 'more', 'buy', 'sell'].every(inView) && !inView('draw') && L.sw <= L.vw + 1, JSON.stringify(L));
await q.click('#tb-more'); await q.waitForTimeout(120);
      const o = await q.evaluate(() => ['#laydd > summary', '#splitdd > summary', '#drawdd > summary', '#snd-btn', '#fs-btn', '#tb-dock'].map((s) => { const b = document.querySelector(s).getBoundingClientRect(); return b.width > 0 && b.left >= 0 && b.right <= innerWidth && b.top >= 0 && b.bottom <= innerHeight; }));
      check('phone: More shows Layers, Layout, Draw, sound, full screen and toolbar position on screen', o.every(Boolean), JSON.stringify(o)); await q.screenshot({ path: OUT + 'ct-phone-more.png' });
      await q.click('#drawdd > summary'); check('phone: the Draw menu opens from More', await q.$eval('#drawdd', (e) => e.open));
      await q.mouse.click(8, 140); await q.waitForTimeout(80); check('phone: More closes on an outside tap', !(await q.$eval('#tb', (e) => e.classList.contains('more-open'))));
    }
    await q.close(); }
  // 19. first-run flow for a new member, done by doing it (onboarding pass): defaults, empty states, Load this day, Play, one-click Buy with an
  // automatic stop, the result, Done remembered per member, no card on a repeat visit, Surprise me; calm motion; AA; 44 px touch targets at 390
  { const c2 = await b.newContext({ viewport: { width: 1366, height: 768 } }); const n = await c2.newPage(); n.on('pageerror', (e) => errs.push('onb: ' + e.message)); await route(n); await me(n, { u: 'newbie', name: 'New member', role: 'member' });
    await n.goto(H + '/backtest.html', { waitUntil: 'load' }); await n.waitForSelector('#guide[open]', { timeout: 5000 }).catch(() => {});
    const df = await n.evaluate(() => ({ sym: document.getElementById('sym').value, start: document.getElementById('start').value, sp: (document.querySelector('.speed [aria-pressed="true"]') || {}).dataset, risk: document.getElementById('o-risk').value, day: (document.getElementById('gd-date') || {}).value }));
    { const dd = new Date(df.start + 'Z'), age = (Date.now() - dd) / 864e5; check('first load defaults: gold, a recent Tuesday to Thursday at 12:00 UTC, speed 1×, risk 1%', df.sym === 'xau' && [2, 3, 4].includes(dd.getUTCDay()) && dd.getUTCHours() === 12 && age >= 7 && age <= 22 && df.sp && df.sp.sp === '1000' && df.risk === '1' && df.day === df.start.slice(0, 10), JSON.stringify(df)); }
    const ej = await n.evaluate(() => { const e = document.querySelector('#jbody .empty.ea'); return e ? { t: e.textContent, a: e.querySelector('[data-ea]').dataset.ea, jf: getComputedStyle(document.getElementById('jf')).display } : null; });
    check('journal empty state: what will appear and one action (pick a market); no filters on an empty journal', ej && /trades will be listed here/.test(ej.t) && ej.a === 'load' && ej.jf === 'none', JSON.stringify(ej));
    await n.click('.tabs [data-t=stats]'); const es = await n.evaluate(() => ({ vis: !!document.querySelector('#st-empty .empty.ea [data-ea]') && document.getElementById('st-empty').getClientRects().length > 0, t: document.getElementById('st-empty').textContent, viz: getComputedStyle(document.querySelector('#tab-stats .viz')).display, mc: getComputedStyle(document.getElementById('mc')).display }));
    check('statistics empty state: what appears after the first trade, one action, no empty charts', es.vis && /first closed trade/.test(es.t) && /five trades/.test(es.t) && es.viz === 'none' && es.mc === 'none', JSON.stringify(es).slice(0, 140));
    check('prop-firm empty state explains the challenge and names Start challenge', /Start challenge/.test(await txt(n, '#pf .pf-empty')) && /profit target/.test(await txt(n, '#pf .pf-empty')), await txt(n, '#pf'));
    await n.click('.tabs [data-t=log]'); check('challenge log empty state points to the challenge card', !!(await n.$('#pflog [data-ea=pf]')));
    await n.click('#pflog [data-ea=pf]'); await n.waitForTimeout(200); check('its action takes you to the firm picker', await n.evaluate(() => document.activeElement && document.activeElement.id === 'firm'));
    { const aa = await aaBoth(n); check('AA contrast (4.5:1): first-run card, empty states and buttons, dark and light (before loading)', !aa.length, aa.slice(0, 6).join(' | ')); }
    await n.click('.tabs [data-t=journal]'); await n.click('#jbody [data-ea=load]'); await n.waitForTimeout(200);
    check('the journal empty-state action opens the session picker at the quick starts', await n.evaluate(() => !document.getElementById('sess-body').hidden && !!document.activeElement && document.activeElement.matches('#quick [data-q]')));
    await n.click('#gd-load'); await n.waitForFunction(() => /Press Play/.test(document.getElementById('gd-title').textContent), null, { timeout: 120000 }).catch(() => {});
    check('step 1: Load this day loads the candles and the card moves on to Play (Play outlined)', /Press Play/.test(await txt(n, '#gd-title')) && (await barN(n)) > 10 && await n.$eval('#play', (e) => e.classList.contains('coach-hi')), await txt(n, '#gd-title'));
    check('loaded: the journal empty state now points at Buy / Sell', (await n.$eval('#jbody [data-ea]', (e) => e.dataset.ea).catch(() => '')) === 'trade');
    const pb0 = await barN(n); await n.click('#gd-play'); await n.waitForTimeout(2300); const pb1 = await barN(n);
    check('step 2: Play replays at 1× (about a bar a second) and the card moves on to Buy or Sell (quick bar outlined)', /Buy or Sell/.test(await txt(n, '#gd-title')) && await n.$eval('#play', (e) => e.classList.contains('playing')) && pb1 - pb0 >= 1 && pb1 - pb0 <= 3 && await n.$eval('#qtr', (e) => e.classList.contains('coach-hi')), `${await txt(n, '#gd-title')} ${pb0}→${pb1}`);
    await n.click('#play'); await n.waitForTimeout(100);
    { const aa = await aaBoth(n); check('AA contrast (4.5:1): Buy / Sell in the card, dark and light', !aa.length, aa.slice(0, 6).join(' | ')); }
    await n.click('#gd-buy'); await n.waitForTimeout(200);
    const ps = await n.evaluate(() => { const c = document.querySelector('#open .pos-card'); return c ? { side: c.querySelector('.badge').textContent, stop: +c.querySelector('input[data-f=stop]').value, entry: +c.querySelector('.pos-l b').textContent.replace(/,/g, '') } : null; });
    check('step 3: Buy in the card opens the trade at once with an automatic stop below the entry; the card moves on to the result', ps && /buy/.test(ps.side) && ps.stop > 0 && ps.stop < ps.entry && /See the result/.test(await txt(n, '#gd-title')), JSON.stringify(ps));
    await n.click('#gd-closeit'); await n.waitForSelector('#gd-res', { timeout: 5000 }).catch(() => {});
    check('step 4: the result in R and $, logged in the journal; Next becomes Done', /R/.test(await txt(n, '#gd-res')) && /\$/.test(await txt(n, '#gd-res')) && (await txt(n, '#gd-next')) === 'Done' && (await n.$$('#jbody tr[data-id]')).length === 1, await txt(n, '#gd-res'));
    { const aa = await aaBoth(n); check('AA contrast (4.5:1): the result step, dark and light', !aa.length, aa.slice(0, 6).join(' | ')); }
    await n.click('#gd-next'); await n.waitForFunction(() => !document.getElementById('guide').open && localStorage.getItem('btLab:onb:newbie') === 'done', null, { timeout: 3000 }).catch(() => {}); check('Done closes the card and remembers it for this member', !(await n.$eval('#guide', (e) => e.open)) && (await n.evaluate(() => localStorage.getItem('btLab:onb:newbie'))) === 'done');
    await n.reload({ waitUntil: 'load' }); await n.waitForFunction(() => /Resumed/.test(document.getElementById('loadmsg').textContent), null, { timeout: 120000 }).catch(() => {}); await n.waitForTimeout(800);
    check('repeat visit: no first-run card and nothing modal', !(await n.$eval('#guide', (e) => e.open)) && !(await n.$('dialog[open]')));
    const n2 = await c2.newPage(); n2.on('pageerror', (e) => errs.push('onb2: ' + e.message)); await route(n2); await me(n2, { u: 'second', name: 'Second', role: 'member' }); await n2.goto(H + '/backtest.html', { waitUntil: 'load' });
    await n2.waitForSelector('#guide[open]', { timeout: 120000 }).catch(() => {}); check('remembered per member: another member on the same browser still gets the first-run card', await n2.$eval('#guide', (e) => e.open));
    await n2.click('#gd-surprise'); await n2.waitForTimeout(300); await n2.click('dialog.msd button.pri', { timeout: 3000 }).catch(() => {});
    await n2.waitForFunction(() => /Press Play/.test(document.getElementById('gd-title').textContent), null, { timeout: 120000 }).catch(() => {});
    { const sv = await n2.evaluate(() => ({ sym: document.getElementById('sym').value, start: document.getElementById('start').value, tf: document.getElementById('tf').value })), sd = new Date(sv.start + 'Z');
      check('Surprise me loads a liquid market on a recent weekday and moves on to Play', ['xau', 'nas100', 'spx500', 'eurusd', 'gbpusd', 'us30'].includes(sv.sym) && sd.getUTCDay() >= 1 && sd.getUTCDay() <= 5 && sv.tf === '15m' && /Press Play/.test(await txt(n2, '#gd-title')), JSON.stringify(sv)); }
    check('calm: nothing on the page animates forever', await n2.evaluate(() => document.getAnimations().every((a) => a.effect.getTiming().iterations !== Infinity)));
    await n2.emulateMedia({ reducedMotion: 'reduce' }); check('reduced motion: the first-run card does not animate', await n2.$eval('#guide', (e) => getComputedStyle(e).animationName === 'none')); await n2.emulateMedia({ reducedMotion: null });
    await c2.close();
    const c3 = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }); const t = await c3.newPage(); t.on('pageerror', (e) => errs.push('touch: ' + e.message)); await route(t); await me(t, { u: 'phone', name: 'Phone', role: 'member' });
    await t.goto(H + '/backtest.html', { waitUntil: 'load' }); await t.waitForSelector('#guide[open]', { timeout: 5000 }).catch(() => {});
    await settle(t);   // the card scales in over 180 ms: measured during that, every 44 px control reads 43 px
    const tg = await t.evaluate(() => { const sm = [...document.querySelectorAll('#guide button, #guide select, #guide input, #jbody .ea .btn, #pf .pf-empty .btn, #welcome .btn, #hk-btn')].filter((e) => e.getClientRects().length).map((e) => [e.id || e.textContent.trim().slice(0, 14), Math.round(e.getBoundingClientRect().height)]).filter(([, h]) => h < 44); const r = document.getElementById('guide').getBoundingClientRect(); return { sm, l: Math.round(r.left), r: Math.round(r.right), b: Math.round(r.bottom), vh: innerHeight, sw: document.documentElement.scrollWidth }; });
    check('phone (touch, 390 px): the first-run card fits, no sideways scroll, every new control is 44 px or taller', tg.l >= 8 && tg.r <= 382 && tg.b <= tg.vh && !tg.sm.length && tg.sw <= 391, JSON.stringify(tg));
    await c3.close(); }
  // 30. the replay's own timeframe, changed in the middle of a session (11 Nov 2026). The moment stays, the account is not touched,
  // a candle that has not ended shows as forming from replayed prices only (checked against candles fetched apart from the page),
  // one step completes it with each price through the engine once, a lower timeframe shows closed candles only, Undo starts again,
  // a reload brings the forming candle back, too many candles is refused in words, and a session saved before this still loads.
  { const cx = await b.newContext({ viewport: { width: 1500, height: 950 } }); const q = await cx.newPage(); q.on('pageerror', (e) => errs.push('tf: ' + e.message)); q.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push('tf console: ' + m.text()); });
    await route(q); await me(q, OWNER); await q.addInitScript(() => { if (!sessionStorage.getItem('init')) { localStorage.clear(); localStorage.setItem('btLab:onb:owner', 'done'); sessionStorage.setItem('init', '1'); } });
    await q.goto(H + '/backtest.html', { waitUntil: 'load' }); await q.waitForTimeout(400); await load(q, 'nas100,5m');
    const st = () => q.evaluate(() => ctTf()), idle = () => q.waitForFunction(() => !ctTf().busy, null, { timeout: 120000 });
    const sw = async (tf) => { await q.evaluate(() => window.scrollTo(0, 0)); if (!(await q.$eval('#tfdd', (e) => e.open))) await q.click('#tfdd summary'); await q.click(`#tfsw [data-stf="${tf}"]`); await q.waitForTimeout(60); await idle(); await q.waitForTimeout(250); return st(); };
    // candles fetched apart from the page's own state: the proof of what could be known at a moment
    // aligned: the closed candles end at the moment, or the moment is held by a switch across a stretch with no candle (a weekend)
    const aligned = (t) => t.closedEnd === t.mom || (t.held === t.mom && t.closedEnd < t.mom && (t.next == null || t.next >= t.mom));
    const raw = (tf, from, to, sym = 'nas100') => q.evaluate(async ([tf, from, to, sym]) => { const r = await fetch(`/md/bars?sym=${sym}&tf=${tf}&from=${from}&to=${to}`); return ((await r.json()).bars || []).filter((x) => !x.live && x.time >= from && x.time < to); }, [tf, from, to, sym]);
    const ohlc = (bs) => (bs.length ? { open: bs[0].open, high: Math.max(...bs.map((x) => x.high)), low: Math.min(...bs.map((x) => x.low)), close: bs[bs.length - 1].close } : null);
    const same = (a, o) => !!a && !!o && ['open', 'high', 'low', 'close'].every((k) => Math.abs(a[k] - o[k]) < 1e-9);
    const acctKey = (t) => JSON.stringify([t.acct.balance, t.acct.positions, t.acct.orders, t.acct.closed, t.ch, t.draw]);
    check('timeframe control in the toolbar: shows the session\'s timeframe, twelve timeframes inside', await vis(q, '#tfdd') && (await txt(q, '#tf-now')) === '5m' && (await q.$$eval('#tfsw button', (e) => e.map((x) => x.textContent))).join(' ') === '15s 30s 1m 2m 5m 10m 15m 30m 1h 2h 4h D' && await q.$eval('#tfsw [aria-pressed="true"]', (e) => e.dataset.stf) === '5m');
    // a moment 5 minutes into a 15-minute candle, a position with its stop and target, a resting order, a drawing
    for (let i = 0; i < 60; i++) { await q.keyboard.press('ArrowRight'); const t = await st(); if (i > 5 && t.mom % 900 === 300) break; }
    await q.keyboard.press('b'); await q.waitForTimeout(200);
    await q.keyboard.press('Shift+S'); await q.waitForTimeout(120); { const lp = await q.$eval('#o-price', (e) => +e.value); await q.fill('#o-price', (lp + 60).toFixed(1)); await q.waitForTimeout(80); await q.fill('#o-stop', (lp + 140).toFixed(1)); await q.fill('#o-target', (lp - 100).toFixed(1)); await q.waitForTimeout(80); await q.click('#place'); await q.waitForTimeout(200); }
    { await q.evaluate(() => window.scrollTo(0, 0)); await q.click('#drawdd summary'); await q.click('[data-dt=h]'); const bx = await q.$eval('#chart', (e) => { const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; }); await q.mouse.click(bx.x + bx.w * 0.5, bx.y + bx.h * 0.3); await q.waitForTimeout(200); await q.mouse.move(4, 4); await q.waitForTimeout(100); }
    const t0 = await st(); check('before the switch: one open position with a stop, one resting order, a drawing, some Undo history', t0.acct.positions.length === 1 && t0.acct.positions[0].stop > 0 && t0.acct.orders.length === 1 && t0.acct.orders[0].stop > 0 && t0.draw === 1 && t0.undo > 0 && t0.mom % 900 === 300, JSON.stringify({ p: t0.acct.positions.length, o: t0.acct.orders.length, d: t0.draw, u: t0.undo, m: t0.mom % 900 }));
    // ---- up, mid-candle
    const t1 = await sw('15m'), f1 = t1.forming;
    check('5m → 15m mid-candle: same moment, same last price, the toolbar and the session form say 15m', t1.tf === '15m' && t1.mom === t0.mom && t1.close === t0.close && (await txt(q, '#tf-now')) === '15m' && await q.$eval('#tf', (e) => e.value) === '15m' && await q.$eval('#tfsw [aria-pressed="true"]', (e) => e.dataset.stf) === '15m', JSON.stringify([t1.tf, t1.mom, t0.mom, t1.close, t0.close]));
    check('the switch leaves the account alone: position, entry, stop, target, MFE / MAE, order, drawing identical', acctKey(t1) === acctKey(t0), acctKey(t1).slice(0, 120));
    check('Undo starts again after a switch, and the page says so', t1.undo === 0 && /Undo starts again/.test(await txt(q, '#loadmsg')), await txt(q, '#loadmsg'));
    { const seen = ohlc(await raw('5m', f1 ? f1.start : 0, t1.mom)), rest = f1 ? await raw('5m', t1.mom, f1.start + 900) : [];
      check('no look-ahead going up: the 15m candle that holds the moment is forming, built only from the 5m candles that ended by it', !!f1 && f1.start < t1.mom && t1.mom < f1.start + 900 && f1.restFrom >= t1.mom && same(f1.formed, seen) && same(t1.shownLast, seen) && t1.shownLast.time === f1.start, JSON.stringify({ f: f1 && f1.formed, seen }));
      check('every other candle on the chart ended by the moment, and the chart holds nothing after it', t1.closedEnd <= t1.mom && t1.shown === t1.idx, JSON.stringify([t1.closedEnd, t1.mom, t1.shown, t1.idx]));
      await q.mouse.move(4, 4); await q.waitForTimeout(150); check('the candle is marked "still forming" in the legend and in the toolbar\'s readout', /still forming/.test(await txt(q, '#legend')) && /forming/.test(await txt(q, '#now')), await txt(q, '#legend'));
      // one step: the engine must have processed exactly the two 5m candles after the moment, once
      const ref = await q.evaluate(([a, bars]) => { const c = JSON.parse(JSON.stringify(a)); const acc = Object.assign(BT.newAccount(100000, { commission: c.commission, spread: c.spread, slFirst: c.slFirst }), { balance: c.balance, positions: c.positions, orders: c.orders, nextId: 99 }); BT.advance(acc, null, bars); return JSON.stringify([acc.balance, acc.positions.map(({ ctx, ...x }) => x), acc.orders]); }, [t1.acct, rest]);
      await q.keyboard.press('ArrowRight'); await q.waitForTimeout(250); const t2 = await st(), full = ohlc(await raw('15m', f1.start, f1.start + 900));
      check('one step completes the forming candle: the full 15m candle, the moment at its end, nothing forming', !t2.forming && t2.idx === t1.idx && t2.mom === f1.start + 900 && same(t2.shownLast, full) && rest.length === 2, JSON.stringify({ last: t2.shownLast, full, mom: t2.mom }));
      // the page adds the trade coach's record (ctx) to a position an order filled into; the engine alone does not: compare without it
      const noCtx = (ps) => ps.map(({ ctx, ...x }) => x);
      check('the rest of the candle went through the engine exactly once (same positions, MFE / MAE, hold and orders as the two 5m candles)', JSON.stringify([t2.acct.balance, noCtx(t2.acct.positions), t2.acct.orders]) === ref, ref.slice(0, 160));
      await q.keyboard.press('ArrowLeft'); await q.waitForTimeout(250); const t3 = await st();
      check('Undo brings the forming candle and the account back', !!t3.forming && same(t3.shownLast, seen) && t3.mom === t1.mom && acctKey(t3) === acctKey(t1));
      await q.keyboard.press('ArrowRight'); await q.waitForTimeout(150); await q.keyboard.press('ArrowRight'); await q.waitForTimeout(250); }
    // ---- down
    const t4 = await st(), t5 = await sw('1m');
    { const near = await raw('1m', t4.mom - 600, t4.mom + 600), lastClosed = near.filter((x) => x.time + 60 <= t4.mom).pop();
      check('15m → 1m: same moment and price, the account untouched, nothing forming', t5.tf === '1m' && t5.mom === t4.mom && t5.close === t4.close && !t5.forming && acctKey(t5) === acctKey(t4), JSON.stringify([t5.mom, t4.mom, t5.close, t4.close]));
      check('no look-ahead going down: only 1m candles that closed by the moment are on the chart', aligned(t5) && t5.shown === t5.idx && !!lastClosed && t5.shownLast.time === lastClosed.time && same(t5.shownLast, lastClosed) && near.some((x) => x.time >= t4.mom), JSON.stringify([t5.shownLast, lastClosed])); }
    for (let i = 0; i < 3; i++) { await q.keyboard.press('ArrowRight'); } await q.waitForTimeout(200);
    // ---- up again, cut on one-minute candles; the extra charts follow
    const t6 = await st(), t7 = await sw('1h'), f7 = t7.forming;
    { const seen = ohlc(await raw('1m', f7 ? f7.start : 0, t7.mom));
      check('1m → 1h three minutes into the hour: forming from one-minute candles, same moment, account untouched', !!f7 && f7.g === 60 && t7.mom === t6.mom && t7.close === t6.close && same(t7.shownLast, seen) && acctKey(t7) === acctKey(t6) && t7.closedEnd <= t7.mom, JSON.stringify({ f: f7 && f7.formed, seen }));
      await q.click('#splitdd summary'); await q.click('#splitdd [data-split="3"]'); await q.waitForTimeout(600);
      await q.$$eval('.xp-tf', (els) => { els[0].value = '5m'; els[0].dispatchEvent(new Event('change')); els[1].value = '4h'; els[1].dispatchEvent(new Event('change')); });
      await q.waitForFunction(() => ctSplit().panes.length === 2 && ctSplit().panes.every((P) => P.n > 5 && !/Loading/.test(P.title)), null, { timeout: 60000 }).catch(() => {}); await q.waitForTimeout(300);
      const sp = await q.evaluate(() => ctSplit()), lo = sp.panes[0], hi = sp.panes[1];
      check('split view while the first chart\'s candle forms: the 5m pane ends at or before the moment, the 4h pane forms from replayed prices', sp.forming && lo && hi && lo.rel === 'lower' && lo.last.time + 300 <= sp.mom && lo.last.time + 600 > sp.mom && hi.rel === 'higher' && hi.last.close === sp.close && Math.abs(hi.last.high - hi.hi) < 1e-9 && Math.abs(hi.last.low - hi.lo) < 1e-9, JSON.stringify({ mom: sp.mom, lo: lo && lo.last, hi: hi && hi.last }));
      await q.screenshot({ path: OUT + 'ct-tf-forming-split.png' });
      await q.click('#splitdd summary'); await q.click('#splitdd [data-split="1"]'); await q.waitForTimeout(300); await q.screenshot({ path: OUT + 'ct-tf-forming.png' }); }
    // ---- a reload brings the same forming candle back
    await q.evaluate(() => window.dispatchEvent(new Event('pagehide'))); await q.reload({ waitUntil: 'load' }); await q.waitForFunction(() => /Resumed|Could not/.test(document.getElementById('loadmsg').textContent), null, { timeout: 120000 }).catch(() => {}); await q.waitForTimeout(600);
    { const t8 = await st(); check('reload: the session comes back on 1h at the same moment with the same forming candle and account', t8.tf === '1h' && t8.mom === t7.mom && !!t8.forming && same(t8.shownLast, t7.shownLast) && acctKey(t8) === acctKey(t7), JSON.stringify([t8.tf, t8.mom, t7.mom, !!t8.forming])); }
    // ---- keyboard
    await q.keyboard.press('.'); await q.waitForFunction(() => !ctTf().busy && ctTf().tf === '2h', null, { timeout: 60000 }).catch(() => {}); const t9 = await st();
    await q.keyboard.press(','); await q.waitForFunction(() => !ctTf().busy && ctTf().tf === '1h', null, { timeout: 60000 }).catch(() => {}); const t10 = await st();
    check('keys . and , step the timeframe up and down (same moment, same account); Help lists them', t9.tf === '2h' && t10.tf === '1h' && t9.mom === t7.mom && t10.mom === t7.mom && acctKey(t9) === acctKey(t7) && acctKey(t10) === acctKey(t7) && /timeframe lower \/ higher/.test(await q.$eval('#hk', (e) => e.textContent)), JSON.stringify([t9.tf, t10.tf]));
    // ---- playing through a forming candle, then a day candle cut on finer candles: stops and targets inside it are taken once
    await q.click('.speed [data-sp="80"]'); await q.keyboard.press(' '); await q.waitForFunction((i) => ctTf().idx >= i + 2, t10.idx, { timeout: 20000 }).catch(() => {}); await q.keyboard.press(' '); await q.waitForTimeout(300);
    { const t11 = await st(); check('Play runs through the forming candle and on', !t11.forming && t11.idx >= t10.idx + 2 && t11.closedEnd === t11.mom, JSON.stringify([t11.idx, t10.idx, !!t11.forming]));
      const t12 = await sw('1d'), f12 = t12.forming, n0 = t12.acct.closed + t12.acct.positions.length + t12.acct.orders.length;
      check('→ 1 day: the day shows only what has been replayed of it; every trade keeps its stop', !!f12 && same(t12.shownLast, f12.formed) && t12.mom === t11.mom && acctKey(t12) === acctKey(t11) && t12.acct.positions.every((x) => x.stop > 0) && t12.acct.orders.every((x) => x.stop > 0) && (f12.full.high > f12.formed.high || f12.full.low < f12.formed.low || f12.rest > 0), JSON.stringify(f12 && { formed: f12.formed, full: f12.full, rest: f12.rest }));
      await q.keyboard.press('ArrowRight'); await q.waitForTimeout(400); const t13 = await st();
      check('one step completes the day: its finer candles ran through the engine, no trade lost or doubled', !t13.forming && t13.mom === f12.start + 86400 && same(t13.shownLast, f12.full) && t13.acct.closed + t13.acct.positions.length + t13.acct.orders.length === n0 && new Set(t13.acct.positions.map((x) => x.id)).size === t13.acct.positions.length, JSON.stringify([t13.mom, t13.acct.closed, t13.acct.positions.length, t13.acct.orders.length, n0])); }
    // ---- back to where it started, and a session saved before this change (no moment in it) still loads
    { const t14 = await sw('5m'); check('back on 5m: aligned, nothing forming, the candles are the ones the session started with', t14.tf === '5m' && !t14.forming && aligned(t14) && t14.bars >= t0.bars && t14.from === t0.from, JSON.stringify([t14.bars, t0.bars]));
      await q.evaluate(() => { window.dispatchEvent(new Event('pagehide')); const A = JSON.parse(localStorage.getItem('btLab:sessions')); for (const k of Object.keys(A)) { delete A[k].mom; } localStorage.setItem('btLab:sessions', JSON.stringify(A)); });
      const had = await q.evaluate(() => Object.values(JSON.parse(localStorage.getItem('btLab:sessions'))).every((s) => !('mom' in s) && s.idx > 0));
      await q.evaluate(() => { addEventListener('pagehide', (e) => e.stopImmediatePropagation(), true); }); await q.reload({ waitUntil: 'load' }); await q.waitForFunction(() => /Resumed|Could not/.test(document.getElementById('loadmsg').textContent), null, { timeout: 120000 }).catch(() => {}); await q.waitForTimeout(500); const t15 = await st();
      check('a session saved before this change (index only) loads at the same bar with the same account', had && t15.tf === '5m' && t15.idx === t14.idx && (t15.mom === t14.mom || (t14.held === t14.mom && t15.mom === t14.closedEnd)) && !t15.forming && acctKey(t15) === acctKey(t14), JSON.stringify([had, t15.idx, t14.idx])); }
    // ---- too many candles: refused in words, nothing changes
    await q.click('#tb-sess'); await q.waitForTimeout(300); await q.click('#quick [data-q^="xau,15m"]'); await q.click('dialog.msd button.pri', { timeout: 4000 }).catch(() => {});
    await q.waitForFunction(() => ctTf().tf === '15m' && ctTf().bars > 1000, null, { timeout: 120000 }).catch(() => {}); await q.waitForTimeout(400);
    { const a = await st(); await q.click('#tfdd summary'); await q.click('#tfsw [data-stf="1m"]'); await q.waitForTimeout(400); await idle(); const z = await st(), msg = await txt(q, '#loadmsg');
      check('30 days on 1m is refused plainly ("load fewer days") and the session stays as it was', a.tf === '15m' && z.tf === '15m' && z.mom === a.mom && z.idx === a.idx && /Too many 1 minute candles/.test(msg) && /load fewer days/.test(msg), msg);
      const y = await sw('4h');
      // 16 Nov 2026: a session at the Friday close (21:00 UTC) put the 4h moment at 24:00 (no price in between, the 20:00 candle
      // complete). The engine now holds the moment across such a stretch (BT.tfHold), so the switch keeps it exactly.
      check('the same session goes up to 4h: the same moment, also across a market close (BT.tfHold keeps it, 16 Nov 2026)', y.tf === '4h' && y.mom === a.mom && y.close === a.close, JSON.stringify([y.tf, y.mom, a.mom, y.held])); }
    // ---- themes: the new control and its panel pass AA; nothing under 12 px
    { const AA = String.raw`(() => { const lum = (c) => { const m = c.match(/[\d.]+/g).map(Number); return m.slice(0, 3).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); }; const bgOf = (e) => { for (let x = e; x; x = x.parentElement) { const b = getComputedStyle(x).backgroundColor; if (b && /^rgb/.test(b) && !/rgba\(0, 0, 0, 0\)|transparent/.test(b) && !/,\s*0\.\d+\)$/.test(b)) return b; } return getComputedStyle(document.body).backgroundColor; }; const L = (x) => 0.2126 * x[0] + 0.7152 * x[1] + 0.0722 * x[2]; const out = []; let n = 0; for (const e of document.querySelectorAll('#tf-now, #tfsw button, .tfp small, .tfp kbd, #legend .lg-f, .tf-mid, #tb-sess b')) { if (!e.getClientRects().length || !e.textContent.trim()) continue; n++; const cs = getComputedStyle(e), a = L(lum(cs.color)), z = L(lum(bgOf(e))), r = (Math.max(a, z) + 0.05) / (Math.min(a, z) + 0.05), fs = parseFloat(cs.fontSize); if (r < 4.5 || fs < 12) out.push((e.id || e.className || e.tagName) + ' ' + e.textContent.trim().slice(0, 12) + ' ' + r.toFixed(2) + ' ' + fs + 'px'); } return { bad: out, n }; })()`;
      const bad = []; for (const th of ['dark', 'light', 'midnight']) { await q.evaluate((t) => { document.documentElement.dataset.theme = t; }, th); await q.evaluate(() => { document.getElementById('tfdd').open = true; });   /* the chips' 120 ms colour transition runs when the panel opens: measured() waits for it */ bad.push(...(await measured(q, AA, 'timeframe control text')).map((x) => th + ': ' + x)); if (th === 'light') await q.screenshot({ path: OUT + 'ct-tf-panel-light.png' }); }
      check('timeframe control, its panel and the forming tag: AA contrast and 12 px or more in dark, light and midnight', !bad.length, bad.slice(0, 6).join(' | ')); await q.evaluate(() => { document.documentElement.dataset.theme = 'dark'; document.getElementById('tfdd').open = false; }); }
    await cx.close();
    // ---- phone (touch, 390 px)
    const cp = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }); const m2 = await cp.newPage(); m2.on('pageerror', (e) => errs.push('tf phone: ' + e.message));
    await route(m2); await me(m2, OWNER); await m2.addInitScript(() => { if (!sessionStorage.getItem('init')) { localStorage.clear(); localStorage.setItem('btLab:onb:owner', 'done'); sessionStorage.setItem('init', '1'); } });
    await m2.goto(H + '/backtest.html', { waitUntil: 'load' }); await m2.waitForTimeout(400); await load(m2, 'nas100,5m');
    for (let i = 0; i < 4; i++) await m2.tap('#step'); await m2.tap('#qt-buy'); await m2.waitForTimeout(200); const pa = await m2.evaluate(() => ctTf());
    await m2.tap('#tfdd summary'); await m2.waitForTimeout(150);
    const pg = await m2.evaluate(() => { const r = (e) => { const x = e.getBoundingClientRect(); return { l: Math.round(x.left), r: Math.round(x.right), t: Math.round(x.top), b: Math.round(x.bottom), w: Math.round(x.width), h: Math.round(x.height) }; }; return { btn: r(document.querySelector('#tfdd summary')), play: r(document.getElementById('play')), panel: r(document.querySelector('#tfdd .ddp')), small: [...document.querySelectorAll('#tfsw button')].map((e) => r(e)).filter((x) => x.h < 44 || x.w < 44).length, n: document.querySelectorAll('#tfsw button').length, sw: document.documentElement.scrollWidth, vw: innerWidth, fs: Math.min(...[...document.querySelectorAll('#tfdd *')].filter((e) => e.children.length === 0 && e.textContent.trim()).map((e) => parseFloat(getComputedStyle(e).fontSize))) }; });
    check('phone: the timeframe button sits in the toolbar row, 44 px; its panel fits the screen with twelve 44 px chips; no sideways scroll', pg.btn.h >= 44 && pg.btn.w >= 44 && Math.abs((pg.btn.t + pg.btn.b) / 2 - (pg.play.t + pg.play.b) / 2) < 10 && pg.panel.l >= 0 && pg.panel.r <= pg.vw && pg.n === 12 && pg.small === 0 && pg.sw <= pg.vw + 1 && pg.fs >= 12, JSON.stringify(pg));
    await m2.screenshot({ path: OUT + 'ct-tf-phone-panel.png' });
    await m2.tap('#tfsw [data-stf="1h"]'); await m2.waitForTimeout(100); await m2.waitForFunction(() => !ctTf().busy, null, { timeout: 60000 }); await m2.waitForTimeout(400); const pb = await m2.evaluate(() => ctTf());
    check('phone: a tap switches 5m → 1h at the same moment with the position and its stop intact; Skip day is back in the row, 44 px (the phone toolbar as a whole: section 33)', pb.tf === '1h' && pb.mom === pa.mom && pb.close === pa.close && JSON.stringify(pb.acct) === JSON.stringify(pa.acct) && pb.acct.positions.length === 1 && pb.acct.positions[0].stop > 0 && await vis(m2, '#skipday') && await m2.$eval('#skipday', (e) => { const r = e.getBoundingClientRect(); return r.width >= 44 && r.height >= 44; }) && !(await m2.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)), JSON.stringify([pb.tf, pb.mom, pa.mom]));
    await m2.screenshot({ path: OUT + 'ct-tf-phone.png' }); await cp.close(); }
  // 31. polish pass after the timeframe switch (11 Nov 2026): what the switch's author had only run by hand, now checked here.
  // Jump and Skip day from a forming candle and in the middle of an animated one; a forming candle that completes over its slot
  // during playback (every frame: the chart and the account hold exactly the candles that ended by the moment); the toolbar
  // floating, under the chart and in full screen; split panes across switches; hold shown as time; the session's name.
  { const BTN = require('../../assets/backtest-engine.js');
    const open = async (o = {}) => { const cx = await b.newContext(Object.assign({ viewport: { width: 1500, height: 950 } }, o)); const q = await cx.newPage(); q.on('pageerror', (e) => errs.push('polish: ' + e.message)); q.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push('polish console: ' + m.text()); });
      await route(q); await me(q, OWNER); await q.addInitScript(() => { if (!sessionStorage.getItem('init')) { localStorage.clear(); localStorage.setItem('btLab:onb:owner', 'done'); sessionStorage.setItem('init', '1'); } });
      await q.goto(H + '/backtest.html', { waitUntil: 'load' }); await q.waitForTimeout(400); await load(q, 'nas100,5m'); return { cx, q }; };
    const st = (q) => q.evaluate(() => ctTf()), full = (q) => q.evaluate(() => ctAcct());
    const sw = async (q, tf) => { await q.evaluate(() => window.scrollTo(0, 0)); if (!(await q.$eval('#tfdd', (e) => e.open))) await q.click('#tfdd summary'); await q.click(`#tfsw [data-stf="${tf}"]`); await q.waitForTimeout(60); await q.waitForFunction(() => !ctTf().busy, null, { timeout: 120000 }); await q.waitForTimeout(250); return st(q); };
    // candles fetched apart from the page's own state, in the proxy's windows
    const SEC = { '1m': 60, '2m': 120, '5m': 300, '10m': 600, '15m': 900, '30m': 1800, '1h': 3600, '2h': 7200, '4h': 14400, '1d': 86400 }, tfOf = (sec) => Object.keys(SEC).find((k) => SEC[k] === sec);
    // reference candles through fetchRetry (shared.cjs: three tries, one answer per URL per run); a window that still fails stops
    // the audit with that reason: a missing window must never read as "no candles"
    const raw = async (q, tf, from, to) => { const sec = SEC[tf], out = []; for (let a = from; a < to; a += 4999 * sec) { const x = await fetchRetry(`${MD_ORIGIN}/md/bars?sym=nas100&tf=${tf}&from=${a}&to=${Math.min(to, a + 4999 * sec)}`); let j = null; try { j = x.status === 200 ? JSON.parse(x.body.toString()) : null; } catch (e) {}
      if (!j || !Array.isArray(j.bars)) { NET.push(x.status + (x.error ? ' ' + x.error : '')); throw new Error(`reference candles ${tf} could not be fetched (${x.status}${x.error ? ' ' + x.error : ''})`); } for (const c of j.bars) if (!c.live && c.time >= from && c.time < to && (!out.length || c.time > out[out.length - 1].time)) out.push(c); } return out; };
    const ohlc = (bs) => (bs.length ? { open: bs[0].open, high: Math.max(...bs.map((x) => x.high)), low: Math.min(...bs.map((x) => x.low)), close: bs[bs.length - 1].close } : null);
    const same = (a, o) => !!a && !!o && ['open', 'high', 'low', 'close'].every((k) => Math.abs(a[k] - o[k]) < 1e-9);
    const pos = (p) => ({ id: p.id, side: p.side, entry: p.entry, stop: p.stop, target: p.target, units: p.units, mfe: p.mfe, mae: p.mae, holdBars: p.holdBars || 0, openedAt: p.openedAt, exit: p.exit, closedAt: p.closedAt, reason: p.reason, net: p.net, R: p.R });
    const proj = (a, ch) => JSON.stringify({ bal: a.balance, pos: a.positions.map(pos), ord: a.orders.map(pos), closed: a.closed.map(pos), ch: ch ? { status: ch.status, reason: ch.reason, phase: ch.phase, days: ch.days, eodHigh: ch.eodHigh, progress: ch.progress, history: ch.history, failedAt: ch.failedAt } : null });
    const diff = (x, y) => { let i = 0; while (i < x.length && x[i] === y[i]) i++; return `@${i}: …${x.slice(Math.max(0, i - 50), i + 60)}… vs …${y.slice(Math.max(0, i - 50), i + 60)}…`; };
    const iso = (t) => new Date(t * 1000).toISOString().slice(0, 16), clone = (o) => JSON.parse(JSON.stringify(o));
    const toMid = async (q, mod, rem) => { for (let i = 0; i < 80; i++) { await q.keyboard.press('ArrowRight'); const t = await st(q); if (i > 3 && t.mom % mod === rem) return t; } return st(q); };
    // ---- Jump and Skip day
    for (const mode of ['Jump', 'Skip day']) { const { cx, q } = await open(); await toMid(q, 900, 300); await q.keyboard.press('b'); await q.waitForTimeout(200);
      const t1 = await sw(q, '15m'), f = t1.forming, A1 = (await full(q)).acct, rest = f ? await raw(q, '5m', t1.mom, f.start + 900) : []; let c15 = [];
      if (mode === 'Jump') { const target = f.start + 900 + 8 * 900; c15 = (await raw(q, '15m', f.start + 900, target + 900)).filter((x) => x.time <= target);
        await q.click('#jumpdd summary'); await q.fill('#jumpto', iso(f.start + 60)); await q.click('#jump'); await q.waitForTimeout(200); const tb = await st(q);
        check('Jump to a time already replayed inside the forming candle is refused: nothing moves', tb.mom === t1.mom && !!tb.forming && /Jump forward only/.test(await txt(q, '#loadmsg')), await txt(q, '#loadmsg'));
        await q.click('#jumpdd summary'); await q.fill('#jumpto', iso(target)); await q.click('#jump'); }
      else { const day = iso(f.start).slice(0, 10), all = await raw(q, '15m', f.start + 900, f.start + 4 * 86400), k = all.findIndex((x) => iso(x.time).slice(0, 10) !== day); c15 = all.slice(0, k + 1); await q.click('#skipday'); }
      await q.waitForTimeout(500); const t2 = await st(q), A2 = (await full(q)).acct, ref = clone(A1); BTN.advance(ref, null, rest.concat(c15));
      check(`${mode} from a forming candle: it is completed first, then whole candles; the moment is the end of the last one, the chart holds no more`, !!f && c15.length > 0 && !t2.forming && t2.mom === c15[c15.length - 1].time + 900 && t2.closedEnd === t2.mom && t2.shown === t2.idx, JSON.stringify([t2.mom, c15.length && c15[c15.length - 1].time + 900, t2.shown, t2.idx]));
      check(`${mode} from a forming candle: the account equals the engine fed the rest of the candle (5m) and then the 15m candles, each once`, proj(A2, null) === proj(ref, null), diff(proj(A2, null), proj(ref, null)));
      await q.keyboard.press('ArrowLeft'); await q.waitForTimeout(300); const t3 = await st(q);
      check(`${mode}: one Undo brings back the forming candle and the account`, !!t3.forming && t3.mom === t1.mom && proj((await full(q)).acct, null) === proj(A1, null));
      await q.keyboard.press('ArrowRight'); await q.waitForTimeout(150); await q.click('.speed [data-sp="1000"]'); await q.keyboard.press(' '); await q.waitForTimeout(450);   // a candle half drawn by the animation
      const tB = await st(q); if (mode === 'Jump') { await q.click('#jumpdd summary'); await q.fill('#jumpto', iso(tB.mom + 4 * 900)); await q.click('#jump'); } else await q.click('#skipday');
      await q.waitForTimeout(400); const t5 = await st(q), lastRaw = (await raw(q, '15m', t5.mom - 900, t5.mom))[0];
      check(`${mode} in the middle of an animated candle: playback stops, the chart holds exactly the replayed candles and the last one is the real candle`, !(await q.$eval('#play', (e) => e.classList.contains('playing'))) && t5.shown === t5.idx && t5.closedEnd === t5.mom && !!lastRaw && same(t5.shownLast, lastRaw) && t5.shownLast.time === lastRaw.time, JSON.stringify([t5.shown, t5.idx, t5.shownLast, lastRaw]));
      await cx.close(); }
    // ---- a forming candle completes over its slot (item 4), then hold as time, the name, docks, full screen, split panes
    { const { cx, q } = await open(); await toMid(q, 3600, 300); await q.keyboard.press('b'); await q.waitForTimeout(200);
      const t0 = await sw(q, '1h'), f = t0.forming, G = f ? f.g : 300, A0 = (await full(q)).acct, fine = f ? await raw(q, tfOf(G), f.start, f.start + 3600) : [], u0 = t0.undo;
      await q.evaluate(() => { window.__s = []; window.__on = true; const fr = () => { if (!window.__on) return; const t = ctTf(); window.__s.push({ mom: t.mom, forming: !!t.forming, formed: t.forming && t.forming.formed, last: t.shownLast, shown: t.shown, idx: t.idx, acct: ctAcct().acct, px: document.getElementById('px-now').textContent }); requestAnimationFrame(fr); }; requestAnimationFrame(fr); });
      await q.keyboard.press(' '); await q.waitForFunction(() => !ctTf().forming, null, { timeout: 20000 }).catch(() => {}); await q.keyboard.press(' '); await q.waitForTimeout(200);
      const smp = await q.evaluate(() => { window.__on = false; return window.__s; }), moms = [...new Set(smp.filter((x) => x.forming).map((x) => x.mom))]; let bad = null;
      for (const x of smp) { if (!x.forming || bad) continue; const seen = ohlc(fine.filter((c) => c.time + G <= x.mom)), acc = clone(A0); BTN.advance(acc, null, fine.filter((c) => c.time >= t0.mom && c.time < x.mom));
        if (!same(x.last, seen) || !same(x.formed, seen) || x.last.time !== f.start || x.shown !== x.idx) bad = 'chart at ' + x.mom + ' ' + JSON.stringify([x.last, seen]); else if (proj(acc, null) !== proj(x.acct, null)) bad = 'account at ' + x.mom + ' ' + diff(proj(x.acct, null), proj(acc, null)); else if (!x.px.replace(/,/g, '').includes(seen.close.toFixed(1))) bad = 'price readout ' + x.px + ' vs ' + seen.close; }
      check(`playback grows a forming 1h candle over its slot: ${moms.length} moments seen in ${smp.length} frames; in every frame the candle, the price readout and the account held exactly the 5m candles that had ended (never a price the engine had not processed)`, !!f && !bad && moms.length >= 4 && moms.every((m, i) => (!i || m > moms[i - 1]) && (m - f.start) % G === 0), bad || JSON.stringify(moms));
      for (let i = 0; i < 6 && (await st(q)).undo > u0 + 1; i++) { await q.keyboard.press('ArrowLeft'); await q.waitForTimeout(150); }   // playback may have gone a bar past it before the pause landed
      const t2 = await st(q), ref = clone(A0); BTN.advance(ref, null, fine.filter((c) => c.time >= t0.mom));
      check('at the end of its slot the full candle is there and the account equals the engine fed the whole rest once', !t2.forming && t2.mom === f.start + 3600 && same(t2.shownLast, ohlc(fine)) && proj((await full(q)).acct, null) === proj(ref, null), JSON.stringify([t2.mom, f.start + 3600]));
      await q.keyboard.press('ArrowLeft'); await q.waitForTimeout(250); const t3 = await st(q);
      check('the whole completion is one Undo step: back to the forming candle as it was before Play', !!t3.forming && t3.mom === t0.mom && t3.undo === u0 && proj((await full(q)).acct, null) === proj(A0, null), JSON.stringify([t3.mom, t0.mom, t3.undo, u0]));
      await q.keyboard.press(' '); await q.waitForFunction((m) => ctTf().mom > m, t0.mom, { timeout: 5000 }).catch(() => {}); await q.keyboard.press(' '); await q.waitForTimeout(250); const t4 = await st(q), seen4 = ohlc(fine.filter((c) => c.time + G <= t4.mom));
      check('paused in the middle: still forming, at a later moment, showing only what ended by it; the toolbar says forming', !!t4.forming && t4.mom > t0.mom && t4.mom < f.start + 3600 && same(t4.shownLast, seen4) && /forming/.test(await txt(q, '#now')), JSON.stringify([t4.mom, t0.mom]));
      await q.screenshot({ path: OUT + 'ct-polish-forming-mid.png' });
      await q.evaluate(() => window.dispatchEvent(new Event('pagehide'))); await q.reload({ waitUntil: 'load' }); await q.waitForFunction(() => /Resumed|Could not/.test(document.getElementById('loadmsg').textContent), null, { timeout: 120000 }).catch(() => {}); await q.waitForTimeout(500); const t5 = await st(q);
      check('a reload in the middle brings back the same moment and the same forming candle, still on the same finer candles', !!t5.forming && t5.mom === t4.mom && same(t5.shownLast, seen4) && t5.forming.g === t4.forming.g && t5.forming.rest === t4.forming.rest, JSON.stringify([t5.mom, t4.mom, t5.forming && t5.forming.g]));
      await q.keyboard.press('ArrowRight'); await q.waitForTimeout(250); const t6 = await st(q); check('Step from the middle completes it: the same account as the whole rest at once', !t6.forming && t6.mom === f.start + 3600 && proj((await full(q)).acct, null) === proj(ref, null));
      // hold as time; the name follows the timeframe; the stored name is kept
      { const a = (await full(q)); if (a.acct.positions.length) { await q.click('#open [data-act=close]'); await q.waitForTimeout(200); } const A = await full(q), tr = BTN.trades(A.acct.closed), want = BTN.durText(Math.round(tr.reduce((s, t) => s + Math.max(0, t.closedAt - t.openedAt), 0) / tr.length));
        await q.click('[role=tab][data-t=stats]'); await q.waitForTimeout(300); const all = await q.$eval('#stats', (e) => e.textContent);
        check('Statistics show the average hold as time ("2 h 15 m"), not as a count of bars of mixed timeframes', tr.length > 0 && new RegExp('Avg hold\\s*' + want).test(all) && !/Avg hold \(bars\)/.test(all) && /^(under 1 m|\d+ m|\d+ h( \d+ m)?|\d+ d( \d+ h)?)$/.test(want), want + ' | ' + (all.match(/Avg hold.{0,20}/) || [''])[0]);
        const nm = await q.evaluate(() => ({ sum: document.querySelector('#sess-sum b').textContent, opt: document.querySelector('#sessions option:checked').textContent, stored: Object.values(JSON.parse(localStorage.getItem('btLab:sessions')))[0].name, tf: ctTf().tf }));
        check('the session shows under its current timeframe (summary and saved-sessions list); the stored name is not rewritten', nm.tf === '1h' && /^NAS100 1h from \d{4}-\d\d-\d\d$/.test(nm.sum) && nm.opt.startsWith(nm.sum) && /^NAS100 5m from /.test(nm.stored), JSON.stringify(nm));
        await q.click('[role=tab][data-t=journal]'); await q.evaluate(() => window.scrollTo(0, 0)); }
      // the toolbar floating, under the chart and in full screen: the timeframe control is there, its panel stays in the window, a switch works
      const panel = async (id) => (await settle(q), q.evaluate((id) => { const d = document.getElementById(id), x = d.querySelector('.ddp').getBoundingClientRect(); return { open: d.open, up: d.classList.contains('up'), l: Math.round(x.left), r: Math.round(x.right), t: Math.round(x.top), b: Math.round(x.bottom), vw: innerWidth, vh: innerHeight }; }, id)), inWin = (pn) => pn.open && pn.l >= 0 && pn.r <= pn.vw && pn.t >= 0 && pn.b <= pn.vh;
      await q.keyboard.press('b'); await q.waitForTimeout(200);
      for (const [dock, to] of [['float', '15m'], ['bottom', '30m']]) { await q.click('#tb-dock'); await q.waitForTimeout(250); const m0 = (await st(q)).mom; await q.click('#tfdd summary'); await q.waitForTimeout(200); const pn = await panel('tfdd'); if (dock === 'bottom') await q.screenshot({ path: OUT + 'ct-polish-dock-bottom.png' });
        await q.click(`#tfsw [data-stf="${to}"]`); await q.waitForTimeout(80); await q.waitForFunction(() => !ctTf().busy, null, { timeout: 60000 }); await q.waitForTimeout(250); const z = await st(q);
        check(`toolbar ${dock === 'float' ? 'floating' : 'under the chart'}: the timeframe panel opens inside the window${dock === 'bottom' ? ' (upward)' : ''} and the switch works from there`, (await q.$eval('#tb', (e) => e.dataset.dock)) === dock && inWin(pn) && (dock !== 'bottom' || pn.up) && z.tf === to && z.mom === m0 && z.acct.positions.length === 1 && z.acct.positions[0].stop > 0, JSON.stringify([pn, z.tf])); }
      await q.click('#tb-dock'); await q.waitForTimeout(200); await q.keyboard.press('f'); await q.waitForTimeout(500);
      { const a = await st(q); await q.click('#tfdd summary'); await q.waitForTimeout(200); const pn = await panel('tfdd'); await q.click('#tfsw [data-stf="1h"]'); await q.waitForTimeout(80); await q.waitForFunction(() => !ctTf().busy, null, { timeout: 60000 }); await q.waitForTimeout(250); const z = await st(q);
        await q.keyboard.press('s'); await q.waitForTimeout(200); const y = await st(q); await q.screenshot({ path: OUT + 'ct-polish-fullscreen.png' });
        check('full screen: the timeframe control is in the floating bar, the switch keeps the moment and the account, Sell from there opens a trade with its stop', await q.evaluate(() => document.body.classList.contains('fs') && document.getElementById('tb').classList.contains('float')) && inWin(pn) && z.tf === '1h' && z.mom === a.mom && JSON.stringify(z.acct) === JSON.stringify(a.acct) && y.acct.positions.length === 2 && y.acct.positions.every((x) => x.stop > 0), JSON.stringify([pn, z.tf, y.acct.positions.length]));
        await q.keyboard.press('f'); await q.waitForTimeout(400); check('leaving full screen puts the toolbar back at the top', await q.evaluate(() => !document.body.classList.contains('fs') && !document.getElementById('tb').classList.contains('float'))); }
      // split panes across switches and steps: a lower pane never passes the moment, a higher one forms from replayed prices, the same one mirrors
      await q.click('#splitdd summary'); await q.click('#splitdd [data-split="4"]'); await q.waitForTimeout(600); await q.$$eval('.xp-tf', (els) => { ['2m', '15m', '4h'].forEach((v, i) => { els[i].value = v; els[i].dispatchEvent(new Event('change')); }); });
      // a lower pane's last candle must have ended by the moment and be the last one that did. Usually that is the candle just before
      // the moment; across a market close (16 Nov 2026: a Friday's day candle ends at 24:00 UTC, NAS100 at 22:00) it is older, and
      // candles fetched apart from the page must then show it is the real last one: none ended between it and the moment.
      const lowerOk = async (P, sp) => { if (!(P.last.time + P.sec <= sp.mom)) return false; if (P.last.time + 2 * P.sec > sp.mom) return true; const ref = await raw(q, P.tf, P.last.time, sp.mom); return ref.length > 0 && ref[0].time === P.last.time && same(ref[0], P.last) && ref.slice(1).every((c) => c.time + P.sec > sp.mom); };
      const panes = async () => { await q.waitForFunction(() => ctSplit().panes.length === 3 && ctSplit().panes.every((P) => !/Loading/.test(P.title)), null, { timeout: 60000 }).catch(() => {}); await q.waitForTimeout(350); const sp = await q.evaluate(() => ctSplit()), out = [];
        for (const P of sp.panes) { const ok = !P.last ? /Too many .* candles/.test(P.title) : P.rel === 'lower' ? await lowerOk(P, sp) : P.rel === 'same' ? (P.last.time === sp.now && P.last.close === sp.close) : (P.last.close === sp.close && P.last.time <= sp.now && Math.abs(P.last.high - P.hi) < 1e-9 && Math.abs(P.last.low - P.lo) < 1e-9); if (!ok) out.push(`${sp.tf}${sp.forming ? '(forming)' : ''}>${P.tf}:${P.rel}:${JSON.stringify(P.last)}@${sp.mom}`); } return out; };
      { const bad = []; let n = 0; for (const tf of ['5m', '1h', '15m', '1d', '10m']) { await sw(q, tf); bad.push(...await panes()); await q.keyboard.press('ArrowRight'); bad.push(...await panes()); n += 2; if (tf === '1h') await q.screenshot({ path: OUT + 'ct-polish-split.png' }); }
        await q.click('.speed [data-sp="200"]'); await q.keyboard.press(' '); await q.waitForTimeout(1500); await q.keyboard.press(' '); bad.push(...await panes());
        check(`split view (2m, 15m, 4h beside the first chart) across five switches, a step after each and playback: ${n + 1} looks, every pane right for the moment`, !bad.length, bad.slice(0, 3).join(' | ')); }
      await cx.close(); }
    // 32. a prop-firm challenge across switches, against a reference kept apart (the engine in Node on candles fetched apart).
    // (A) FTMO: between every step the timeframe goes away and comes back; the reference never switches: identical field by field,
    // through a daily-loss breach with the position still open. (B) Topstep (trailing end-of-day floor): steps on nine timeframes,
    // forming candles included; the reference is fed the candles of each step's own interval: every price once, in order.
    const startCh = async (q, firm) => { await q.selectOption('#firm', firm); await q.click('#pf-start'); await q.click('dialog.msd button.pri', { timeout: 800 }).catch(() => {}); await q.waitForTimeout(200); };
    const refStart = (A0, t0) => { const acc = BTN.newAccount(A0.acct.start, { commission: A0.acct.commission, spread: A0.acct.spread, slFirst: A0.acct.slFirst }), ch = BTN.newChallenge(A0.ch.firm); BTN.evaluate(ch, acc, t0.close, A0.stamp); return { acc, ch }; };
    const mirror = async (q, acc) => { const a = await full(q), p = a.acct.positions[a.acct.positions.length - 1]; BTN.place(acc, { side: p.side, type: 'market', price: p.entry, stop: p.stop, target: p.target, units: p.units }, a.stamp); };
    { const { cx, q } = await open(); for (let i = 0; i < 3; i++) await q.keyboard.press('ArrowRight'); await startCh(q, 'ftmo2'); const t0 = await st(q), A0 = await full(q), { acc, ch } = refStart(A0, t0), c5 = await raw(q, '5m', t0.mom, t0.mom + 3 * 86400);
      // the audit may look ahead (the page cannot): a side, a stop no candle of the next 40 reaches, and a size that makes the 5% daily
      // loss fall on a chosen candle 6 to 25 steps ahead, inside the same firm day
      const e = t0.close, dk = (t) => BTN.dayKey(t, 23); let pick = null;
      for (const side of ['buy', 'sell']) { const adv = (c) => (side === 'buy' ? e - c.low : c.high - e); let run = 0; const maxAll = Math.max(...c5.slice(0, 40).map(adv)); for (let j = 0; j < 26; j++) { const x = adv(c5[j]); if (j >= 6 && x > run && run > 0 && dk(c5[j].time) === dk(A0.stamp)) { const gain = (x - run) / x; if (!pick || gain > pick.gain) pick = { side, j, at: (x + run) / 2, D: maxAll * 1.5 + 5, gain }; } run = Math.max(run, x); } }
      let bad = pick ? null : 'no candle to aim the breach at', sw_n = 0, k = 0, cyc = ['15m', '1m', '1h', '30m'];
      if (pick) { const risk = 5 * pick.D / pick.at; await q.keyboard.press(pick.side === 'buy' ? 'Shift+B' : 'Shift+S'); await q.waitForTimeout(120); await q.click('[data-tp="0"]'); await q.fill('#o-risk', risk.toFixed(2)); await q.fill('#o-stop', (e + (pick.side === 'buy' ? -1 : 1) * pick.D).toFixed(1)); await q.waitForTimeout(80); await q.click('#place'); await q.waitForTimeout(200); await mirror(q, acc);
        for (let i = 0; i < pick.j + 5 && !bad; i++) { const m0 = (await st(q)).mom, a = await sw(q, cyc[i % 4]), z = await sw(q, '5m'); sw_n += 2; if (a.tf !== cyc[i % 4] || z.mom !== m0 || z.forming) bad = `switch at step ${i}`;
          await q.keyboard.press('ArrowRight'); await q.waitForTimeout(40); BTN.advance(acc, ch, [c5[k++]]); const A = await full(q), x = proj(A.acct, A.ch), y = proj(acc, ch); if (x !== y) bad = `step ${i}: ` + diff(x, y); } }
      const A = await full(q);
      check(`FTMO challenge, ${k} steps with the timeframe switched away and back before each (${sw_n} switches): account and challenge identical at every step to the session that never switched`, !bad && k >= 10, bad || k);
      check('…through the breach: the daily loss was hit with the position still open, on the candle aimed at; the breach closed it; nothing is left open', !!pick && A.ch.status === 'failed' && /daily loss/.test(A.ch.reason || '') && A.ch.failedAt === c5[pick.j].time && A.acct.closed.some((x) => x.reason === 'challenge breach') && !A.acct.positions.length && !A.acct.orders.length && proj(A.acct, A.ch) === proj(acc, ch), JSON.stringify([A.ch.status, A.ch.reason, A.ch.failedAt, pick && c5[pick.j].time, A.acct.closed.map((x) => x.reason)]));
      // Jump and Skip day with a challenge that has ended: they move on (they used to creep one candle at a time)
      { const m0 = (await st(q)).mom; await q.click('#skipday'); await q.waitForTimeout(300); const z = await st(q); check('after the challenge has ended, Skip day still goes to the next day', BTN.dayKey(z.mom - 300) !== BTN.dayKey(m0 - 300) && z.mom > m0 + 600, JSON.stringify([m0, z.mom])); }
      await q.screenshot({ path: OUT + 'ct-polish-ftmo-breach.png' }); await cx.close(); }
    { const { cx, q } = await open(); for (let i = 0; i < 4; i++) await q.keyboard.press('ArrowRight'); await startCh(q, 'ts50'); const t0 = await st(q), A0 = await full(q), { acc, ch } = refStart(A0, t0), C = {}, candles = async (tf) => (C[tf] = C[tf] || await raw(q, tf, t0.mom - 86400, t0.to));
      let bad = null, steps = 0, formed = 0, n = 0; const days = new Set(), plan = [['5m', 7], ['15m', 30], ['1m', 9], ['1h', 30], ['5m', 5], ['4h', 8], ['15m', 20], ['1d', 2], ['5m', 10]];
      // The session's days are relative to today and the trades are blind (buy, sell, buy … with the page's own stop and 2R target).
      // At 0.6 % a trade seven stop-outs in a row end the Combine (maximum loss 4 %): from 22 Nov 2026 the window opened on such a
      // day (12 Nov: seven stops, failed at 18:00 UTC of the first firm day), and a challenge that has ended records no further
      // day, so the day change and the end-of-day floor this check is about were never reached. The risk is now sized from the
      // firm's own rules so that neither the maximum loss (every trade stopped, with room for gaps) nor the profit target (every
      // trade at its 2R target) can end the challenge inside these steps, on any date.
      const F = A0.ch.firm, maxTrades = Math.ceil((plan.reduce((s, x) => s + x[1], 0) + 3 * plan.length) / 6), risk = Math.floor(100 * 100 * Math.min(0.6 * F.maxLoss / maxTrades, 0.9 * F.phases[0].target / (2 * maxTrades))) / 100;
      const one = async (tf, tag) => { if (ch.status === 'live' && !acc.positions.length && n % 6 === 0) { await q.keyboard.press(n % 12 === 0 ? 'Shift+B' : 'Shift+S'); await q.waitForTimeout(120); await q.fill('#o-risk', risk.toFixed(2)); await q.waitForTimeout(60); await q.click('#place'); await q.waitForTimeout(150); await mirror(q, acc); } n++;
        const a = await st(q); await q.keyboard.press('ArrowRight'); await q.waitForTimeout(50); const z2 = await st(q), g = a.forming ? tfOf(a.forming.g) : a.tf; if (a.forming) formed++;
        BTN.advance(acc, ch, (await candles(g)).filter((x) => x.time >= a.mom && x.time < z2.mom)); steps++; Object.keys(ch.days).forEach((d) => days.add(d)); const A = await full(q), x = proj(A.acct, A.ch), y = proj(acc, ch); if (x !== y) bad = `${tf} ${tag}${a.forming ? ' (rest of a forming candle on ' + g + ')' : ''}: ` + diff(x, y); };
      // going up a timeframe is meant to land inside a candle (a forming one). Where the moment happens to sit on that timeframe's own
      // boundary (it depends on where the session's first candle fell: a Sunday start put the 15m switch on a quarter hour), the audit
      // goes back, takes one more compared step on the finer timeframe and switches again, so the count does not depend on the date
      let cur = '5m';
      for (const [tf, cnt] of plan) { if (bad) break; let z = await sw(q, tf);
        for (let r = 0; r < 3 && !bad && z.tf === tf && SEC[tf] > SEC[cur] && !z.forming; r++) { await sw(q, cur); await one(cur, 'extra step'); z = await sw(q, tf); }
        if (z.tf !== tf) bad = 'switch to ' + tf; for (let i = 0; i < cnt && !bad; i++) await one(tf, '#' + i); cur = tf; }
      const A = await full(q);
      check(`Topstep challenge, ${steps} steps over ${plan.length} timeframes (${formed} completing a forming candle), ${days.size} firm days: account, day records, trailing floor and status equal the engine fed each step's own candles once`, !bad && formed >= 3 && days.size >= 2 && steps >= 100 && risk > 0, bad || (days.size < 2 && A.ch.status !== 'live' ? `the challenge ended on its first firm day (${A.ch.status}: ${A.ch.reason || 'no reason'}) at ${risk}% a trade` : JSON.stringify([formed, days.size, steps, risk])));
      check('…every trade of that session had its stop, and the trailing floor is where the end-of-day balances put it', A.acct.closed.length > 0 && A.acct.closed.concat(A.acct.positions).every((x) => x.stop > 0) && A.ch.eodHigh === ch.eodHigh && A.ch.progress.floor === Math.min(A.ch.start, BTN.r2(A.ch.eodHigh - A.ch.firm.maxLoss * A.ch.start)), JSON.stringify([A.ch.eodHigh, A.ch.progress && A.ch.progress.floor]));
      await q.screenshot({ path: OUT + 'ct-polish-topstep.png' }); await cx.close(); }
    // 33. the phone toolbar as a whole at 360, 390 and 430 px (touch): one row of 44 px controls (timeframe, undo, next, play, skip
    // day, More), nothing clipped or overlapping; Speed and Jump inside More; More and every dropdown open on the screen, upward when
    // the bar sits low; the floating bar too.
    const geo = async (m) => (await settle(m), m.evaluate(() => { const r = (e) => { const x = e.getBoundingClientRect(); return { l: Math.round(x.left), r: Math.round(x.right), t: Math.round(x.top), b: Math.round(x.bottom), w: Math.round(x.width), h: Math.round(x.height) }; }, tb = document.getElementById('tb');
      const live = (e) => { const c = e.getBoundingClientRect(); return c.width > 0 && c.height > 0 && getComputedStyle(e).visibility !== 'hidden' && !e.closest('details:not([open]) > :not(summary)'); }, els = [...tb.querySelectorAll('button, summary, input:not([type=checkbox]), select')].filter(live);
      const hit = (e) => { const c = e.getBoundingClientRect(), x = document.elementFromPoint(c.left + c.width / 2, c.top + c.height / 2); return !!x && (e === x || e.contains(x) || x.contains(e)); };
      const items = els.map((e) => ({ id: e.id || e.dataset.sp || e.dataset.stf || e.dataset.l || e.dataset.split || e.dataset.dt || (e.closest('details') ? e.closest('details').id + '>' : '') || e.textContent.trim().slice(0, 10), ...r(e) })), over = []; for (let i = 0; i < items.length; i++) for (let j = i + 1; j < items.length; j++) { const a = items[i], c = items[j]; if (a.l < c.r - 1 && c.l < a.r - 1 && a.t < c.b - 1 && c.t < a.b - 1) over.push(a.id + '×' + c.id); }
      return { vw: innerWidth, vh: innerHeight, sw: document.documentElement.scrollWidth, cls: tb.className, ids: items.map((x) => x.id), small: items.filter((x) => x.w < 44 || x.h < 44).map((x) => `${x.id} ${x.w}×${x.h}`), out: items.filter((x) => x.l < 0 || x.r > innerWidth || x.t < 0 || x.b > innerHeight).map((x) => x.id), over, covered: els.filter((e) => !hit(e)).map((e) => e.id || e.textContent.trim().slice(0, 10)), fs: Math.min(...[...tb.querySelectorAll('*')].filter((e) => live(e) && e.children.length === 0 && e.textContent.trim()).map((e) => parseFloat(getComputedStyle(e).fontSize))) }; }));
    const clean = (g) => !g.small.length && !g.out.length && !g.over.length && !g.covered.length && g.sw <= g.vw + 1 && g.fs >= 12;
    for (const w of [360, 390, 430]) { const { cx, q: m } = await open({ viewport: { width: w, height: 800 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }); for (let i = 0; i < 3; i++) await m.tap('#step'); await m.tap('#qt-buy'); await m.waitForTimeout(250);
      const pnl = async (id) => (await settle(m), m.evaluate((id) => { const d = document.getElementById(id), x = d.querySelector('.ddp').getBoundingClientRect(), sm = [...d.querySelectorAll('.ddp button, .ddp input:not([type=checkbox])')].map((e) => e.getBoundingClientRect()).filter((c) => c.width > 0 && c.height < 44).length; return { open: d.open, up: d.classList.contains('up'), sm, l: Math.round(x.left), r: Math.round(x.right), t: Math.round(x.top), b: Math.round(x.bottom), vw: innerWidth, vh: innerHeight }; }, id)), onScr = (pn) => pn.open && !pn.sm && pn.l >= 0 && pn.r <= pn.vw && pn.t >= 0 && pn.b <= pn.vh;
      const g = await geo(m); check(`${w} px: the toolbar is one row of 44 px controls (timeframe, undo, next, play, skip day, More): none clipped, overlapping or covered, no sideways scroll`, clean(g) && g.ids.join(' ') === 'tf-btn undo step play skipday tb-more', JSON.stringify(g));
      await m.tap('#tb-more'); await m.waitForTimeout(250); const g2 = await geo(m); if (w === 360) await m.screenshot({ path: OUT + 'ct-polish-phone-360-more.png' });
      check(`${w} px: More holds Speed, Jump, Layers, Layout, Draw and View; every control in it is 44 px, on the screen, text 12 px or more`, clean(g2) && ['1000', '500', '200', '80', 'jump2', 'laydd>', 'splitdd>', 'drawdd>', 'snd-btn', 'fs-btn', 'tb-dock'].every((x) => g2.ids.includes(x)) && !g2.ids.includes('skipday2'), JSON.stringify(g2));
      { const bad = []; for (const id of ['laydd', 'splitdd', 'drawdd', 'snddd']) { await m.tap(`#${id} > summary`); await m.waitForTimeout(220); const pn = await pnl(id); if (!onScr(pn)) bad.push(id + ' ' + JSON.stringify(pn)); await m.tap(`#${id} > summary`); await m.waitForTimeout(100); } check(`${w} px: each dropdown inside More opens on the screen with 44 px choices`, !bad.length, bad.join(' | ')); }
      await m.tap('.tb-spd2 [data-sp="200"]'); await m.waitForTimeout(100); const sp = await m.evaluate(() => document.getElementById('speed').value === '200' && [...document.querySelectorAll('.speed [data-sp]')].every((x) => (x.getAttribute('aria-pressed') === 'true') === (x.dataset.sp === '200')));
      await m.tap('#jump2'); await m.waitForTimeout(300); const jp = await pnl('jumpdd'), jf = await m.evaluate(() => ({ more: document.getElementById('tb').classList.contains('more-open'), focus: document.activeElement.id })), m0 = (await st(m)).mom; if (w === 360) await m.screenshot({ path: OUT + 'ct-polish-phone-360-jump.png' });
      await m.fill('#jumpto', iso(m0 + 7200)); await m.tap('#jump'); await m.waitForTimeout(400); const j = await st(m);
      check(`${w} px: speed from More sets both sets of pills; Jump from More opens its panel on the screen (More closes, no keyboard thrown up) and jumps`, sp && onScr(jp) && !jf.more && jf.focus !== 'jumpto' && j.mom >= m0 + 7200 && !(await m.$eval('#jumpdd', (e) => e.open)), JSON.stringify([sp, jp, jf, j.mom - m0]));
      { const i0 = (await st(m)).idx; await m.tap('#skipday'); await m.waitForTimeout(300); await m.tap('#tfdd > summary'); await m.waitForTimeout(220); const pn = await pnl('tfdd'); await m.tap('#tfdd > summary'); check(`${w} px: Skip day works from the row; the timeframe panel opens on the screen`, (await st(m)).idx > i0 && onScr(pn), JSON.stringify(pn)); }
      // floating
      await m.tap('#tb-more'); await m.waitForTimeout(150); await m.tap('#tb-dock'); await m.waitForTimeout(300); { const gf = await geo(m); await m.tap('#tb-more'); await m.waitForTimeout(250); const gm = await geo(m); if (w === 360) await m.screenshot({ path: OUT + 'ct-polish-phone-360-float.png' });
        check(`${w} px floating bar: grip, timeframe, undo, next, play, More, all 44 px and on the screen; Skip day moves into More`, /float/.test(gf.cls) && clean(gf) && gf.ids.join(' ') === 'tb-grip tf-btn undo step play tb-more' && clean(gm) && gm.ids.includes('skipday2'), JSON.stringify([gf, gm.small, gm.out, gm.covered])); await m.tap('#tb-dock'); await m.waitForTimeout(300); }
      // under the chart: the bar sits low on the screen, so More and the dropdowns open upward
      await m.evaluate(() => window.scrollTo(0, 0)); await m.waitForTimeout(250); { const g0 = await geo(m); await m.tap('#tb-more'); await m.waitForTimeout(250); const gm = await geo(m), bad = []; if (w === 360) await m.screenshot({ path: OUT + 'ct-polish-phone-360-low.png' });
        for (const id of ['laydd', 'splitdd', 'drawdd']) { await m.tap(`#${id} > summary`); await m.waitForTimeout(220); const pn = await pnl(id); if (!onScr(pn)) bad.push(id + ' ' + JSON.stringify(pn)); await m.tap(`#${id} > summary`); await m.waitForTimeout(100); }
        await m.tap('#tb-more'); await m.waitForTimeout(150); await m.tap('#tfdd > summary'); await m.waitForTimeout(220); const pn = await pnl('tfdd'); await m.tap('#tfdd > summary');
        check(`${w} px, toolbar under the chart (low on the screen): More opens upward, its dropdowns and the timeframe panel too, all on the screen`, (await m.$eval('#tb', (e) => e.dataset.dock)) === 'bottom' && clean(g0) && /more-up/.test(gm.cls) && clean(gm) && !bad.length && onScr(pn) && pn.up, JSON.stringify([gm.cls, gm.out, bad, pn])); }
      await cx.close(); }
    // 34. simple phone view (11 Nov 2026, owner: "On the mobile there's too much, we need a simpler version for the phone"): the
    // default up to 640 px. The chart, the replay row, Buy / Sell and the last result are the first screen; the session is one
    // line; Account, Trade and the challenge are one line each; a tab opens on one headline. Nothing about orders changes (a quick
    // Buy still carries its stop). Full view is the page as it was, remembered on the device; a desktop never sees any of it.
    // No fixed waits here: every step waits on the page's own state, and geometry is read after settle().
    { const { cx, q: m } = await open({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
      const sv = async () => (await settle(m), m.evaluate(() => { const r = (e) => { if (typeof e === 'string') e = document.getElementById(e); const x = e.getBoundingClientRect(); return { on: e.getClientRects().length > 0, t: Math.round(x.top), b: Math.round(x.bottom), h: Math.round(x.height) }; }, on = (sel) => [...document.querySelectorAll(sel)].filter((e) => e.getClientRects().length > 0);
        return { attr: document.documentElement.dataset.phone || '', key: localStorage.getItem('ms-phone'), vh: innerHeight, vw: innerWidth, sw: document.documentElement.scrollWidth, sess: r('sess'), chart: r('chart'), play: r('play'), buy: r('qt-buy'), sell: r('qt-sell'), last: r('ps-last'), lastTxt: document.getElementById('ps-last-t').textContent, lastJ: r('ps-last-j'),
          cards: ['acctcard', 'tradecard', 'pfcard'].map((id) => r(id).on), folds: on('.ps-fold').map((f) => ({ h: r(f).h, ex: f.getAttribute('aria-expanded'), txt: f.textContent.trim() })), ps: on('.ps-only, .ps-sw').length, sw2: [...document.querySelectorAll('#ps-sw button')].map((b) => b.dataset.v + ':' + b.getAttribute('aria-pressed')).join(' '),
          tab: (document.querySelector('.tabs [aria-selected=true]') || {}).dataset.t, hlJ: document.getElementById('ps-hl-j').textContent, hlS: document.getElementById('ps-hl-s').textContent, rows: on('#jbody tr[data-id]').length, cols: on('.jt thead th').length, vcs: on('#tab-stats .vc').length, kpis: on('#kpis').length, small: on('.ps-fold, .ps-all, .ps-sw button, #ps-last-j, #sess-toggle, .tabs button').filter((e) => e.getBoundingClientRect().height < 43.5).map((e) => e.id || e.textContent.trim().slice(0, 14)), tiny: on('.ps-only, .ps-only *, .ps-sw, .ps-sw *').filter((e) => e.children.length === 0 && e.textContent.trim() && parseFloat(getComputedStyle(e).fontSize) < 12).length }; }));
      const acct = async () => (await m.evaluate(() => ctAcct())).acct, inView = (x, a) => x.on && x.t >= 0 && x.b <= a.vh;
      const a = await sv();
      check('phone, simple view (the default up to 640 px): the session is one line; the chart, the replay row, Buy / Sell and the result line are the first screen and the chart has over half of it; no sideways scroll', a.attr === 'simple' && a.key == null && a.sess.h <= 64 && [a.chart, a.play, a.buy, a.sell, a.last].every((x) => inView(x, a)) && a.chart.h >= a.vh * 0.55 && a.sw <= a.vw + 1 && /No trade closed yet/.test(a.lastTxt) && !a.lastJ.on, JSON.stringify([a.attr, a.sess.h, a.chart, a.last, a.sw, a.lastTxt]));
      check('phone, simple view: Account, Trade and the challenge are one line each (44 px or taller) with their cards folded; every new control is 44 px, no text under 12 px', a.cards.every((c) => !c) && a.folds.length === 3 && a.folds.every((f) => f.h >= 44 && f.ex === 'false') && /Account.*\$[\d,]+\.\d\d.*today/.test(a.folds[0].txt) && /Trade.*No open trade · risk 1%/.test(a.folds[1].txt) && /Challenge.*Not started/.test(a.folds[2].txt) && !a.small.length && !a.tiny, JSON.stringify([a.cards, a.folds, a.small, a.tiny]));
      // orders are untouched: a quick Buy opens at once and carries its stop; the Trade line says so; the card opens on a tap
      for (let i = 0; i < 3; i++) await m.tap('#step'); await m.tap('#qt-buy'); await m.waitForFunction(() => ctAcct().acct.positions.length === 1); const pos = (await acct()).positions[0], b1 = await sv();
      check('phone, simple view: a quick Buy still opens with a stop below its entry; the Trade line says "1 open"', pos.side === 'buy' && Number.isFinite(pos.stop) && pos.stop < pos.entry && /1 open · risk 1%/.test(b1.folds[1].txt) && !b1.cards[1], JSON.stringify([pos.entry, pos.stop, b1.folds[1].txt]));
      await m.tap('.ps-fold[aria-controls=tradecard]'); await m.waitForFunction(() => document.getElementById('tradecard').getClientRects().length > 0); const b2 = await sv();
      check('phone, simple view: a tap opens the Trade card under its line (position card, stop field and Close in it)', b2.cards[1] && b2.folds[1].ex === 'true' && await m.$eval('#open .pos-l input[data-f=stop]', (e) => e.getClientRects().length > 0 && +e.value > 0), JSON.stringify(b2.folds[1]));
      await m.$eval('#open [data-act=close]', (e) => e.scrollIntoView({ block: 'center' })); await m.tap('#open [data-act=close]'); await m.waitForFunction(() => ctAcct().acct.closed.length === 1 && !document.getElementById('ps-last-j').hidden); await m.tap('.ps-fold[aria-controls=tradecard]'); await m.evaluate(() => scrollTo(0, 0));
      const t1 = (await acct()).closed[0], c1 = await sv(), sR = (v) => (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(2) + 'R', usd = (v) => (v < 0 ? '−' : '') + '$' + Math.abs(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
      check('phone, simple view: after a close its result is one line on the first screen (R and $, the account\'s own numbers) with Journal beside it', inView(c1.last, c1) && c1.last.h <= 48 && c1.lastTxt.includes('Last trade') && c1.lastTxt.includes(sR(t1.R)) && c1.lastTxt.replace(/[  ]/g, ' ').includes(usd(t1.net)) && inView(c1.lastJ, c1), JSON.stringify([c1.lastTxt, t1.R, t1.net, c1.last]));
      await m.screenshot({ path: OUT + 'ct-simple-phone.png' });
      // a draft: the form (levels, checklist, tags, note) lives in the Trade card, so the card opens with the draft and folds with it
      await m.keyboard.press('Shift+S'); await m.waitForFunction(() => !document.getElementById('draft').hidden && document.getElementById('tradecard').getClientRects().length > 0).catch(() => {}); const d1 = await sv(); await m.keyboard.press('Escape'); await m.waitForFunction(() => document.getElementById('draft').hidden && !document.getElementById('tradecard').getClientRects().length).catch(() => {}); const d2 = await sv();
      check('phone, simple view: a draft opens the Trade card (its form, checklist and note) and Cancel folds it again', d1.cards[1] && /Order being set up/.test(d1.folds[1].txt) && !d2.cards[1] && /No open trade/.test(d2.folds[1].txt), JSON.stringify([d1.folds[1], d2.folds[1]]));
      // two more trades, then the tabs: one headline each, the rest behind one button
      for (const k of ['#qt-sell', '#qt-buy']) { const n = (await acct()).closed.length; await m.tap(k); await m.waitForFunction(() => ctAcct().acct.positions.length === 1); await m.tap('#step'); await m.evaluate(() => { const c = document.querySelector('#open [data-act=close]'); if (c) c.click(); }); await m.waitForFunction((n) => { const a = ctAcct().acct; return a.closed.length > n && !a.positions.length; }, n); }
      const A3 = await acct(), n3 = A3.closed.length, w3 = A3.closed.filter((t) => t.net > 0).length, r3 = Math.round(A3.closed.reduce((x, t) => x + t.R, 0) * 100) / 100, head = `${n3} trades, ${Math.round(w3 / n3 * 100)}% won, ${sR(r3)}`;
      await m.tap('#ps-last-j'); await m.waitForFunction((n) => document.querySelectorAll('#jbody tr[data-id]').length === n && document.getElementById('ps-hl-j').textContent, n3); const j1 = await sv();
      check('phone, simple view: "Journal" is one tap from the result; the tab opens on one headline (trades, % won, net R: the account\'s own numbers), four columns, the filters folded', j1.tab === 'journal' && j1.hlJ === head && j1.cols === 4 && j1.rows === n3 && !(await vis(m, '#jf')) && !(await vis(m, '#jsum')) && j1.sw <= j1.vw + 1, JSON.stringify([j1.hlJ, head, j1.cols, j1.rows, j1.sw]));
      await m.tap('#tab-journal .ps-all'); await m.waitForFunction(() => document.getElementById('jf').getClientRects().length > 0); const j2 = await sv();
      check('phone, simple view: one button shows every column and the filters, and folds them again', j2.cols === 12 && await vis(m, '#jf') && (await txt(m, '#tab-journal .ps-all')) === 'Show less' && (await m.tap('#tab-journal .ps-all'), await m.waitForFunction(() => !document.getElementById('jf').getClientRects().length), (await sv()).cols === 4), j2.cols);
      await m.$eval('.tabs [data-t=stats]', (e) => e.scrollIntoView({ block: 'center', inline: 'center' })); await m.tap('.tabs [data-t=stats]'); await m.waitForFunction(() => document.querySelector('#v-eq svg')); const s1 = await sv();
      await m.tap('#tab-stats .ps-all'); await m.waitForFunction(() => document.getElementById('kpis').getClientRects().length > 0 && document.querySelector('#v-hist svg')); const s2 = await sv(), hw = await m.$eval('#v-hist svg', (e) => e.getBoundingClientRect().width);
      check('phone, simple view: Statistics opens on the same headline and the equity curve; "Show all statistics" brings the rest, drawn at its real width', s1.hlS === head && s1.vcs === 1 && !s1.kpis && s2.vcs >= 7 && s2.kpis === 1 && hw > 200 && s2.sw <= s2.vw + 1, JSON.stringify([s1.hlS, s1.vcs, s2.vcs, hw, s2.sw]));
      { const aa = []; for (const th of ['dark', 'light', 'midnight']) { await m.evaluate((th) => { document.documentElement.dataset.theme = th; scrollTo(0, 0); }, th); aa.push(...(await measured(m, CONTRAST.replace(/querySelectorAll\('[^']*'\)/, "querySelectorAll('.ps-hl, .ps-all, .ps-fold b, .ps-fold span, #ps-last-t, #ps-last-t b, #ps-last-j, #ps-sw span, #ps-sw button, #sess-toggle')"), 'simple-view text')).map((x) => th + ': ' + x)); } await m.evaluate(() => { document.documentElement.dataset.theme = 'dark'; });
        check('phone, simple view: its own text is AA in dark, light and midnight', !aa.length, aa.slice(0, 4).join(' | ')); }
      // Full view: the page as it was, remembered on this device (the Desk's key, so one choice covers the site)
      await m.$eval('#ps-sw', (e) => e.scrollIntoView({ block: 'center' })); await m.tap('#ps-sw [data-v=full]'); await m.waitForFunction(() => !document.documentElement.dataset.phone); const f1 = await sv();
      check('phone, Full view: one tap restores the dense layout (cards open, no fold or headline drawn, the switch stays) and the choice is stored as ms-phone = full', f1.attr === '' && f1.key === 'full' && f1.cards.every(Boolean) && !f1.folds.length && f1.ps === 1 && f1.sw2 === 'simple:false full:true' && f1.sw <= f1.vw + 1, JSON.stringify([f1.attr, f1.key, f1.cards, f1.ps, f1.sw2]));
      await m.reload({ waitUntil: 'load' }); await m.waitForFunction(() => window.ctAcct && ctAcct().acct.closed.length > 0); const f2 = await sv();
      check('phone, Full view: remembered after a reload (the session resumes in it)', f2.attr === '' && f2.cards.every(Boolean) && f2.ps === 1, JSON.stringify([f2.attr, f2.cards, f2.ps]));
      await m.$eval('#ps-sw', (e) => e.scrollIntoView({ block: 'center' })); await m.tap('#ps-sw [data-v=simple]'); await m.waitForFunction(() => document.documentElement.dataset.phone === 'simple'); const f3 = await sv();
      check('phone: Simple again folds the cards and clears the stored choice', f3.attr === 'simple' && f3.key == null && f3.cards.every((c) => !c) && f3.folds.length === 3 && f3.sw2 === 'simple:true full:false', JSON.stringify([f3.attr, f3.key, f3.cards]));
      // wider than a phone: nothing of the simple view is drawn, whatever was stored
      await m.setViewportSize({ width: 900, height: 800 }); await m.waitForFunction(() => !document.documentElement.dataset.phone); const wd = await sv();
      check('wider than 640 px: no simple view, none of its parts drawn (not even the switch)', wd.attr === '' && wd.ps === 0 && wd.cards.every(Boolean), JSON.stringify([wd.attr, wd.ps, wd.cards]));
      await cx.close(); } }
  // 35. touch tablets and the challenge log at phone width (12 Nov 2026): every toolbar control 44 px on a touch screen at any
  // width, nothing past the chart card, More takes what does not fit; the day table scrolls inside its own box on a phone
  { const TBM = () => { const tb = document.getElementById('tb'), cc = document.querySelector('.chartc').getBoundingClientRect(); const c = [...tb.querySelectorAll('button, summary')].filter((e) => !e.closest('.ddp')).map((e) => e.getBoundingClientRect()).filter((r) => r.width > 0 && r.height > 0);
      return { n: c.length, small: c.filter((r) => r.width < 44 || r.height < 44).length, past: c.filter((r) => r.right > cc.right + 1 || r.left < cc.left - 1).length, over: document.documentElement.scrollWidth - innerWidth, more: getComputedStyle(document.getElementById('tb-more')).display !== 'none' }; };
    for (const [w, h, wantMore] of [[768, 1024, true], [1024, 1366, false]]) {
      const cx = await b.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true }); const t = await cx.newPage(); t.on('pageerror', (e) => errs.push(`tablet ${w}: ` + e.message));
      await route(t); await me(t, OWNER); await t.addInitScript(() => { try { localStorage.setItem('btLab:onb:owner', 'done'); } catch (e) {} }); await t.goto(H + '/backtest.html', { waitUntil: 'load' }); await t.waitForTimeout(400); await t.evaluate(() => document.querySelector('#quick [data-q^="xau,15m"]').click());
      await t.waitForFunction(() => /candles loaded|Could not/.test(document.querySelector('#toasts').textContent + document.getElementById('loadmsg').textContent), null, { timeout: 120000 }); await settle(t);
      const v = await t.evaluate(TBM); let sh = { small: 0, out: 0 };
      if (v.more) { await t.click('#tb-more'); await settle(t); sh = await t.evaluate(() => { const c = [...document.querySelectorAll('#tb-ovf button, #tb-ovf summary')].filter((e) => !e.closest('.ddp')).map((e) => e.getBoundingClientRect()).filter((r) => r.width > 0); return { small: c.filter((r) => r.width < 44 || r.height < 44).length, out: c.filter((r) => r.left < 0 || r.right > innerWidth).length, n: c.length }; }); await t.click('#tb-more'); }
      check(`touch tablet ${w} x ${h}: every toolbar control 44 px, none past the chart card, no sideways scroll${wantMore ? ', the rest in More (44 px, on screen)' : ', all in one row'}`, v.n >= 5 && !v.small && !v.past && v.over <= 0 && v.more === wantMore && !sh.small && !sh.out, JSON.stringify([v, sh]));
      await cx.close(); }
    // a mouse on a narrow window keeps the 32 px layout of pass 11
    { const cx = await b.newContext({ viewport: { width: 600, height: 900 } }); const t = await cx.newPage(); await route(t); await me(t, OWNER); await t.addInitScript(() => { try { localStorage.setItem('btLab:onb:owner', 'done'); } catch (e) {} }); await t.goto(H + '/backtest.html', { waitUntil: 'load' }); await settle(t);
      check('a mouse keeps 32 px toolbar buttons', await t.$eval('#undo', (e) => Math.round(e.getBoundingClientRect().height)) === 32); await cx.close(); }
    for (const [w, full] of [[360, false], [390, true], [430, false]]) {
      const cx = await b.newContext({ viewport: { width: w, height: 844 }, hasTouch: true, isMobile: true }); const t = await cx.newPage(); t.on('pageerror', (e) => errs.push(`log ${w}: ` + e.message));
      await route(t); await me(t, OWNER); await t.addInitScript((f) => { try { localStorage.setItem('btLab:onb:owner', 'done'); if (f) localStorage.setItem('ms-phone', 'full'); } catch (e) {} }, full); await t.goto(H + '/backtest.html', { waitUntil: 'load' }); await t.waitForTimeout(400); await t.evaluate(() => document.querySelector('#quick [data-q^="xau,15m"]').click());
      await t.waitForFunction(() => /candles loaded|Could not/.test(document.querySelector('#toasts').textContent + document.getElementById('loadmsg').textContent), null, { timeout: 120000 }); await settle(t);
      await t.evaluate(() => { const f = document.getElementById('firm'); f.value = 'ftmo2'; f.dispatchEvent(new Event('change', { bubbles: true })); document.getElementById('pf-start').click(); }); await t.click('dialog.msd button.pri', { timeout: 1500 }).catch(() => {}); await t.waitForTimeout(250);
      for (let k = 0; k < 3; k++) { await t.evaluate(() => document.getElementById('skipday').click()); await t.waitForTimeout(200); }
      await t.evaluate(() => { document.querySelector('.tabs [data-t=log]').click(); const a = document.querySelector('#tab-log .ps-all'); if (a && a.offsetParent) a.click(); }); await settle(t);
      const lg = await t.evaluate(() => { const box = document.querySelector('#pflog .pflog-t'), tb = box && box.querySelector('table'), card = document.getElementById('tab-log').getBoundingClientRect(); if (!tb) return null; const r = box.getBoundingClientRect(); box.scrollLeft = 150; const d = tb.querySelector('tbody td').getBoundingClientRect(); return { rows: tb.rows.length, inCard: r.right <= card.right + 0.5 && r.left >= card.left - 0.5, scrolls: box.scrollWidth > box.clientWidth, day: Math.round(d.left - r.left), over: document.documentElement.scrollWidth - innerWidth, font: Math.min(...[...tb.querySelectorAll('th, td')].map((c) => parseFloat(getComputedStyle(c).fontSize))) }; });
      check(`challenge log at ${w} px (${full ? 'Full' : 'Simple'} view): the day table scrolls inside its own box in the card, the day stays at the left, 12 px at least, no sideways page`, lg && lg.rows > 2 && lg.inCard && lg.scrolls && lg.day === 0 && lg.over <= 0 && lg.font >= 12, JSON.stringify(lg));
      await cx.close(); } }
  // 36. trade coach (17 Nov 2026): a drawn level, a draft whose sentence names it, the same sentence on the journal row, the
  // review dialog's suggestions, and the "How you trade" card; 12 px and AA in dark / light / midnight. Screenshots for the owner.
  { const cx = await b.newContext({ viewport: { width: 1500, height: 950 } }); const t = await cx.newPage(); t.on('pageerror', (e) => errs.push('coach: ' + e.message));
    await route(t); await me(t, OWNER); await t.addInitScript(() => { try { localStorage.setItem('btLab:onb:owner', 'done'); } catch (e) {} }); await t.goto(H + '/backtest.html', { waitUntil: 'load' }); await t.waitForTimeout(400);
    await t.evaluate(() => document.querySelector('#quick [data-q^="xau,15m"]').click()); await t.waitForFunction(() => /candles loaded|Could not/.test(document.querySelector('#toasts').textContent + document.getElementById('loadmsg').textContent), null, { timeout: 120000 }); await settle(t); await t.evaluate(() => document.activeElement && document.activeElement.blur()); for (let i = 0; i < 30; i++) await t.keyboard.press('ArrowRight'); await settle(t);
    const ch = await t.$eval('#chart', (e) => { const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; }), py = (await t.evaluate(() => window.ctChart())).pxY;
    await t.click('#drawdd summary'); await t.click('[data-dt=h]'); await t.mouse.click(ch.x + ch.w * 0.45, ch.y + py); await t.waitForTimeout(200); await t.mouse.move(4, 4);
    await t.keyboard.press('Shift+S'); await settle(t);
    const say = await txt(t, '#dchip .dsay'); check('the draft readout says the trade in one sentence and names the drawn level', /^(Buying|Selling) in (Asia|London|New York), .*ATR stop, .*target.*your (nearest )?drawn level/.test(say), say);
    check('the sentence on the draft is 12 px or more', (await t.$eval('#dchip .dsay', (e) => parseFloat(getComputedStyle(e).fontSize))) >= 12);
    await t.screenshot({ path: OUT + 'coach-draft.png', clip: { x: Math.max(0, ch.x - 10), y: Math.max(0, ch.y - 10), width: Math.min(1100, ch.w + 20), height: Math.min(560, ch.h + 20) } });
    await t.keyboard.press('Enter'); await settle(t);
    const ctx0 = await t.evaluate(() => { const a = window.ctAcct().acct; return a.positions[0] && a.positions[0].ctx; });
    check('the open position carries its context, with the drawing made before the entry', ctx0 && ctx0.side === 'sell' && ctx0.draw && ctx0.draw.n === 1 && ctx0.at > 0, JSON.stringify(ctx0 || {}).slice(0, 120));
    // a few more trades closed by hand, so the card has rows (each one stays far under 20: "too few to judge")
    for (let k = 0; k < 5; k++) { for (let i = 0; i < 3; i++) await t.keyboard.press('ArrowRight'); await t.evaluate(() => { const c = document.querySelector('#open [data-act=close]'); if (c) c.click(); }); await t.keyboard.press(k % 2 ? 'b' : 's'); await settle(t); }
    for (let i = 0; i < 2; i++) await t.keyboard.press('ArrowRight'); await t.evaluate(() => { const c = document.querySelector('#open [data-act=close]'); if (c) c.click(); }); await settle(t);
    const A = await t.evaluate(() => window.ctAcct().acct); check('every closed trade carries ctx (instant and draft entries)', A.closed.length >= 6 && A.closed.every((x) => x.ctx && x.ctx.session), A.closed.length + ' closed');
    await t.click('.tabs [data-t=journal]'); await settle(t);
    const row = await t.evaluate(() => [...document.querySelectorAll('#jbody small.say')].map((e) => e.textContent));
    check('each journal row shows the coach\'s sentence; the first trade\'s names the drawn level', row.length >= 6 && row.every((s) => /^(Buying|Selling) in /.test(s)) && row.some((s) => /drawn level/.test(s)), row[row.length - 1]);
    await t.evaluate(() => { document.getElementById('toasts').style.visibility = 'hidden'; });    await t.$eval('#jbody tr:last-child', (e) => e.scrollIntoView({ block: 'center' })); await settle(t); const rb = await t.$eval('#jbody tr:last-child', (e) => { const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; });
    await t.screenshot({ path: OUT + 'coach-journal.png', clip: { x: Math.max(0, rb.x), y: Math.max(0, rb.y - 40), width: Math.min(1480, rb.w), height: rb.h + 50 } });
    await t.click('#jbody tr:first-child td.mist'); await settle(t); const seen = await t.evaluate(() => ({ open: document.getElementById('mistd').open, ticked: document.querySelectorAll('#mist-grid input:checked').length, sug: document.querySelectorAll('#mist-grid label.sug').length, txt: document.getElementById('mist-seen').textContent }));
    check('the review dialog lists what the coach saw as suggestions and ticks nothing by itself', seen.open && seen.ticked === 0 && /The coach saw|^$/.test(seen.txt), JSON.stringify(seen).slice(0, 140));
    // 37. AI coach (17 Nov 2026): the stubbed /api/chronos-coach answers enabled: false (no key), so both places say it is off
    // and offer no button
    const aiTr = await t.evaluate(() => { const b = document.getElementById('ai-tr'); return { shown: !!b && !b.hidden && !!b.getClientRects().length, text: b ? b.textContent : '', btn: !!document.querySelector('#ai-tr .ai-go') }; });
    check('AI coach in the review dialog: off without the server, a quiet line and no button', aiTr.shown && /The AI coach is off/.test(aiTr.text) && !aiTr.btn, JSON.stringify(aiTr)); await t.keyboard.press('Escape');
    await t.click('.tabs [data-t=stats]'); await settle(t);
    const card = await t.evaluate(() => ({ chips: document.querySelectorAll('#co-f [data-cf]').length, rows: document.querySelectorAll('#co-t tbody tr').length, few: [...document.querySelectorAll('#co-t td.j')].every((e) => /too few to judge/.test(e.textContent)), lead: document.getElementById('co-lead').textContent, bars: document.querySelectorAll('#v-coach .bv-bar').length }));
    check('"How you trade": splits with n / win % / mean R / t, every group under 20 says "too few to judge", no lead sentence under 20', card.chips >= 4 && card.rows >= 1 && card.few && card.bars >= 1 && /keep trading/.test(card.lead), JSON.stringify(card));
    const aiSs = await t.evaluate(() => { const b = document.getElementById('ai-ss'), o = b && b.querySelector('.ai-off'); return { shown: !!o && !!o.getClientRects().length, text: b ? b.textContent : '', btn: !!document.querySelector('#ai-ss .ai-go'), font: o ? parseFloat(getComputedStyle(o).fontSize) : 0 }; });
    check('AI coach on "How you trade": off without the server, "The AI coach is off", no button, 12 px', aiSs.shown && /The AI coach is off/.test(aiSs.text) && !aiSs.btn && aiSs.font >= 12, JSON.stringify(aiSs));
    await t.click('#co-f [data-cf=lvl]').catch(() => {}); await settle(t); check('"Your levels" split on the card', /drawn level|your levels/i.test(await txt(t, '#co-t')), await txt(t, '#co-t thead'));
    await t.$eval('#vc-coach', (e) => e.scrollIntoView({ block: 'center' })); await settle(t); await (await t.$('#vc-coach')).screenshot({ path: OUT + 'coach-card.png' });
    const COACH_AA = CONTRAST.replace(/querySelectorAll\('[^']+'\)/, "querySelectorAll('#vc-coach h2, #vc-coach small, #co-lead, #co-f button, #co-t th, #co-t td, #co-note, #ai-ss .ai-off, #v-coach svg text, #tab-journal small.say')");
    const bad = []; let small = 0; for (const th of ['dark', 'light', 'midnight']) { await t.evaluate((x) => { document.documentElement.dataset.theme = x; }, th); await t.click('.tabs [data-t=stats]'); await settle(t); bad.push(...(await measured(t, COACH_AA, 'coach card text')).map((x) => th + ': ' + x));
      small += await t.evaluate(() => [...document.querySelectorAll('#vc-coach *, #tab-journal small.say')].filter((e) => e.getClientRects().length && e.childNodes.length && [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) && parseFloat(getComputedStyle(e).fontSize) < 12).length); }
    check('coach card and journal sentence: AA in dark / light / midnight, nothing under 12 px', !bad.length && !small, bad.slice(0, 4).join(' | ') + ' small ' + small);
    await cx.close(); }
  // 38. drawing tools like TradingView (17 Nov 2026): the tool strip, the magnet (a box drawn with it has its corners on candle
  // prices), resize by a handle, move a trend line by its body, the floating bar (colour, width), Delete, a reload keeps them,
  // an old-format drawing (no stamp, no style) still loads and draws, and no drawing touched the account. Screenshots for the owner.
  { const cx = await b.newContext({ viewport: { width: 1500, height: 950 } }); const t = await cx.newPage(); t.on('pageerror', (e) => errs.push('draw: ' + e.message));
    await route(t); await me(t, OWNER); await t.addInitScript(() => { try { if (!sessionStorage.getItem('d38')) { localStorage.clear(); sessionStorage.setItem('d38', '1'); } localStorage.setItem('btLab:onb:owner', 'done'); } catch (e) {} });
    await t.goto(H + '/backtest.html', { waitUntil: 'load' }); await t.waitForTimeout(400);
    await t.evaluate(() => document.querySelector('#quick [data-q^="xau,15m"]').click()); await t.waitForFunction(() => /candles loaded|Could not/.test(document.querySelector('#toasts').textContent + document.getElementById('loadmsg').textContent), null, { timeout: 120000 }); await settle(t); await t.evaluate(() => document.activeElement && document.activeElement.blur());
    for (let i = 0; i < 40; i++) await t.keyboard.press('ArrowRight'); await settle(t);
    const ch = await t.$eval('#chart', (e) => { const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; });
    const acct0 = await t.evaluate(() => JSON.stringify(window.ctAcct().acct));
    const strip = await t.evaluate(() => { const s = document.getElementById('dstrip'), r = s.getBoundingClientRect(); return { on: !!s.getClientRects().length && getComputedStyle(s).display !== 'none', n: s.querySelectorAll('button').length, tools: [...s.querySelectorAll('[data-dt]')].map((x) => x.dataset.dt), x: r.left, y: r.top, w: r.width, h: r.height }; });
    check('the drawing tool strip sits on the chart\'s left edge: cursor, trend line, horizontal line and ray, vertical line, box, magnet', strip.on && strip.n === 7 && strip.tools.join() === ',t,h,hr,v,r' && strip.x >= ch.x && strip.x < ch.x + 20, JSON.stringify(strip));
    await t.screenshot({ path: OUT + 'draw-strip.png', clip: { x: Math.max(0, ch.x - 10), y: Math.max(0, ch.y - 10), width: Math.min(900, ch.w + 20), height: Math.min(560, ch.h + 20) } });
    // magnet: Alt+M cycles off → weak → strong, remembered on the device
    await t.keyboard.press('Alt+KeyM'); await t.keyboard.press('Alt+KeyM'); const mg = await t.evaluate(() => ({ m: window.ctChart().mag, ls: localStorage.getItem('btLab:magnet'), p: document.querySelector('#dstrip [data-mag]').getAttribute('aria-pressed') }));
    check('Alt+M twice: the magnet is strong, the strip button pressed, remembered', mg.m === 2 && mg.ls === '2' && mg.p === 'true', JSON.stringify(mg));
    // a box by press and drag (strip button), with the magnet strong: both corners on a candle's open / high / low / close
    await t.click('#dstrip [data-dt="r"]'); const pA = [ch.x + ch.w * 0.32, ch.y + ch.h * 0.33], pB = [ch.x + ch.w * 0.45, ch.y + ch.h * 0.6];
    await t.mouse.move(...pA); await t.mouse.down(); await t.mouse.move(pA[0] + 30, pA[1] + 40, { steps: 4 }); await t.mouse.move(...pB, { steps: 6 }); await t.mouse.up(); await settle(t);
    const d1 = await t.evaluate(() => { const D = window.ctDraw(), r = D.list[D.list.length - 1]; return { D, r, b1: window.ctBarAt(r.t1), b2: window.ctBarAt(r.t2) }; });
    const onOHLC = (b, p) => !!b && [b.open, b.high, b.low, b.close].includes(p);
    check('a box drawn with the magnet strong has both corners on candle prices (open / high / low / close of the candle under each)', d1.r.type === 'r' && onOHLC(d1.b1, d1.r.p1) && onOHLC(d1.b2, d1.r.p2) && d1.r.at > 0 && d1.D.sel === d1.D.list.length - 1 && d1.D.tool === null, JSON.stringify({ r: d1.r, b1: d1.b1, b2: d1.b2, sel: d1.D.sel }));
    await settle(t); const sel = await t.evaluate(() => { const e = document.getElementById('dsel'), r = e.getBoundingClientRect(); return { on: !e.hidden && !!e.getClientRects().length, btn: e.querySelectorAll('button').length, small: [...e.querySelectorAll('*')].filter((x) => x.childNodes.length && [...x.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) && parseFloat(getComputedStyle(x).fontSize) < 12).length, dh: window.ctChart().dh, y: r.top, b: r.bottom }; });
    check('the selected box shows its eight handles and the floating bar above it (12 px or more)', sel.on && sel.btn >= 10 && sel.dh >= 8 && !sel.small && sel.b <= ch.y + d1.D.geo[d1.D.sel].y1 + 2, JSON.stringify(sel));
    await t.screenshot({ path: OUT + 'draw-selected.png', clip: { x: Math.max(0, ch.x - 10), y: Math.max(0, ch.y - 10), width: Math.min(900, ch.w + 20), height: Math.min(560, ch.h + 20) } });
    // resize by the second corner: that corner follows (still on a candle price), the first stays, the drawing keeps its moment
    { const g = d1.D.geo[d1.D.sel], h = g.pts.find((q) => q[0] === 'c22'); await t.mouse.move(ch.x + h[1], ch.y + h[2]); await t.mouse.down(); await t.mouse.move(ch.x + h[1] + 60, ch.y + h[2] + 50, { steps: 8 }); await t.mouse.up(); await settle(t);
      const r2 = await t.evaluate(() => { const D = window.ctDraw(), r = D.list[D.sel]; return { r, b2: window.ctBarAt(r.t2) }; });
      check('dragging a corner handle resizes the box: that corner moves to a candle price, the other stays, at kept, editedAt stamped', r2.r.t2 > d1.r.t2 && r2.r.p2 !== d1.r.p2 && onOHLC(r2.b2, r2.r.p2) && r2.r.t1 === d1.r.t1 && r2.r.p1 === d1.r.p1 && r2.r.at === d1.r.at && r2.r.editedAt >= r2.r.at, JSON.stringify([d1.r, r2.r])); }
    // the floating bar: red, 2 px
    await t.click('#dsel [data-ds="col"][data-v="dn"]'); await t.click('#dsel [data-ds="w"]'); await settle(t);
    const st = await t.evaluate(() => { const D = window.ctDraw(); return D.list[D.sel]; }); check('the floating bar sets the colour and the width, saved with the drawing', st.col === 'dn' && st.w === 2, JSON.stringify(st));
    // a trend line (Alt+T, click, click), then moved by its body: both points shift by the same time and price
    await t.mouse.move(4, 4); await t.keyboard.press('Alt+KeyM'); await t.keyboard.press('Alt+KeyT');
    await t.mouse.click(ch.x + ch.w * 0.55, ch.y + ch.h * 0.7); await t.mouse.click(ch.x + ch.w * 0.68, ch.y + ch.h * 0.45); await settle(t);
    const tl = await t.evaluate(() => { const D = window.ctDraw(); return { D, r: D.list[D.list.length - 1] }; });
    check('Alt+T then two clicks: a trend line, selected, stamped with the moment', tl.r.type === 't' && tl.D.sel === tl.D.list.length - 1 && tl.r.at > 0 && tl.D.mag === 0, JSON.stringify(tl.r));
    { const g = tl.D.geo[tl.D.sel], mx = (g.x1 + g.x2) / 2, my = (g.y1 + g.y2) / 2; await t.mouse.move(ch.x + mx, ch.y + my); await t.mouse.down(); await t.mouse.move(ch.x + mx - 70, ch.y + my + 40, { steps: 8 }); await t.mouse.up(); await settle(t);
      const m = await t.evaluate(() => { const D = window.ctDraw(); return D.list[D.sel]; });
      // both points move by the same distance ON THE CHART (bars, not seconds): across a weekend, or with a point past the last candle
      // (one candle a step there), the same number of bars is a different number of seconds (18 Nov 2026, a Friday-close session)
      const dx = await t.evaluate(([a, b]) => { const x = (q, k) => window.ctPaneXY(-1, q[k], q.p1).tx; return [x(b, 't1') - x(a, 't1'), x(b, 't2') - x(a, 't2')]; }, [tl.r, m]);
      check('dragging a trend line by its body moves both points by the same distance on the chart and the same price; the chart did not pan', m.t1 < tl.r.t1 && Math.abs(dx[0] - dx[1]) <= 1 && Math.abs((m.p1 - tl.r.p1) - (m.p2 - tl.r.p2)) < 0.02 && m.p1 < tl.r.p1 && m.at === tl.r.at, JSON.stringify([tl.r, m, dx])); }
    // Delete removes the selected one; Esc lets go
    const n0 = (await t.evaluate(() => window.ctDraw().list.length)); await t.keyboard.press('Delete'); await settle(t);
    const del = await t.evaluate(() => ({ n: window.ctDraw().list.length, sel: window.ctDraw().sel, bar: document.getElementById('dsel').hidden }));
    check('Delete removes the selected drawing and the floating bar goes', del.n === n0 - 1 && del.sel === -1 && del.bar, JSON.stringify(del));
    // a vertical line and a horizontal ray (Alt+V, Alt+J): one click each
    await t.keyboard.press('Alt+KeyV'); await t.mouse.click(ch.x + ch.w * 0.5, ch.y + ch.h * 0.5); await t.keyboard.press('Escape'); await t.keyboard.press('Alt+KeyJ'); await t.mouse.click(ch.x + ch.w * 0.4, ch.y + ch.h * 0.4); await t.keyboard.press('Escape'); await settle(t);
    const ty = await t.evaluate(() => window.ctDraw().list.map((d) => d.type).join()); check('Alt+V and Alt+J place a vertical line and a horizontal ray', /r,v,hr$/.test(ty), ty);
    check('no drawing changed the account (positions, orders, closed trades)', (await t.evaluate(() => JSON.stringify(window.ctAcct().acct))) === acct0);
    // an old-format drawing (as saved before 17 Nov 2026 and by the Mosha hand-over: no stamp, no style) is put into the saved session
    // (written by an init script of the next load, after this page's own last save on the way out)
    const old = await t.evaluate(() => { const D = window.ctDraw(), r = D.list[0]; return { o: { type: 't', t1: r.t1, p1: r.p1, t2: r.t2, p2: r.p2 + 3 }, n: D.list.length + 1 }; });
    await t.addInitScript((o) => { try { if (sessionStorage.getItem('d38old')) return; sessionStorage.setItem('d38old', '1'); const A = JSON.parse(localStorage.getItem('btLab:sessions')), s = Object.values(A)[0]; s.draw.push(o); localStorage.setItem('btLab:sessions', JSON.stringify(A)); } catch (e) {} }, old.o);
    await t.reload({ waitUntil: 'load' }); await t.waitForFunction(() => /Resumed/.test(document.getElementById('loadmsg').textContent), null, { timeout: 120000 }).catch(() => {}); await settle(t);
    const rl = await t.evaluate(() => { const D = window.ctDraw(); return { n: D.list.length, last: D.list[D.list.length - 1], box: D.list[0], geo: D.geo.map((g) => !!g) }; });
    check('a reload keeps every drawing with its style, and the old-format one loads unchanged and is drawn', rl.n === old.n && JSON.stringify(rl.last) === JSON.stringify(old.o) && rl.box.col === 'dn' && rl.box.w === 2 && rl.geo.every(Boolean), JSON.stringify(rl).slice(0, 220));
    // magnet snapping, pictured: a tool on, the pointer near a candle, the ring on the price it snaps to
    await t.keyboard.press('Alt+KeyM'); await t.keyboard.press('Alt+KeyM'); await t.keyboard.press('Alt+KeyR'); await t.mouse.move(ch.x + ch.w * 0.6, ch.y + ch.h * 0.42, { steps: 3 }); await t.mouse.move(ch.x + ch.w * 0.61, ch.y + ch.h * 0.43, { steps: 2 }); await settle(t);
    await t.screenshot({ path: OUT + 'draw-magnet.png', clip: { x: Math.max(0, ch.x + ch.w * 0.35), y: Math.max(0, ch.y), width: Math.min(560, ch.w * 0.5), height: Math.min(420, ch.h) } });
    await t.keyboard.press('Escape');
    await cx.close(); }
  // 39. live coach (17 Nov 2026): the toggle in the Trade card (off by default, remembered on the device), the docked panel on the
  // chart (clear of the quick bar), free notes on an entry and an exit with the AI coach off on the server, "What do you see?"
  // saying the AI is off, then the AI on (a stubbed streamed answer, and one withdrawn); a phone's one-line strip above the chart.
  { const LIVE = process.env.LIVE_SHOTS || OUT; try { fs.mkdirSync(LIVE, { recursive: true }); } catch (e) { /* exists */ }
    const cx = await b.newContext({ viewport: { width: 1500, height: 950 } }); const t = await cx.newPage(); t.on('pageerror', (e) => errs.push('live: ' + e.message));
    await route(t); await me(t, OWNER); await t.addInitScript(() => { try { localStorage.setItem('btLab:onb:owner', 'done'); } catch (e) {} }); await t.goto(H + '/backtest.html', { waitUntil: 'load' }); await t.waitForTimeout(400);
    const tg0 = await t.evaluate(() => { const i = document.getElementById('lc-on'), c = document.getElementById('tradecard'); return { inCard: !!i && c.contains(i), on: i && i.checked, panel: document.getElementById('lc').hidden }; });
    check('live coach: the toggle sits in the Trade card, off by default, no panel', tg0.inCard && !tg0.on && tg0.panel, JSON.stringify(tg0));
    await t.evaluate(() => document.querySelector('#quick [data-q^="xau,15m"]').click()); await t.waitForFunction(() => /candles loaded|Could not/.test(document.querySelector('#toasts').textContent + document.getElementById('loadmsg').textContent), null, { timeout: 120000 }); await settle(t);
    await t.evaluate(() => document.activeElement && document.activeElement.blur()); for (let i = 0; i < 20; i++) await t.keyboard.press('ArrowRight');
    await t.click('#lc-on'); await settle(t);
    const on = await t.evaluate(() => ({ panel: !document.getElementById('lc').hidden && !!document.getElementById('lc').getClientRects().length, key: localStorage.getItem('btLab:liveCoach') }));
    check('live coach: on shows the docked panel and remembers it on this device', on.panel && on.key === '1', JSON.stringify(on));
    await t.evaluate(() => document.activeElement && document.activeElement.blur()); await t.keyboard.press('s'); await t.waitForTimeout(800);
    let L = await t.evaluate(() => window.ctLive());
    check('live coach: an entry gets a free note at once, with the coach\'s sentence (the AI is off on the server)', L.notes[0] && L.notes[0].tag === 'Sold' && /Selling in (Asia|London|New York)/.test(L.notes[0].text) && !L.notes.some((x) => /^ai/.test(x.k)), JSON.stringify(L.notes[0] || {}));
    const ov = await t.evaluate(() => { const a = document.getElementById('lc').getBoundingClientRect(), q = document.getElementById('qtr').getBoundingClientRect(), c = document.getElementById('chart').getBoundingClientRect(); const hit = !(a.right <= q.left || a.left >= q.right || a.bottom <= q.top || a.top >= q.bottom); return { hit, inChart: a.left >= c.left - 1 && a.right <= c.right + 1 && a.top >= c.top - 1 && a.bottom <= c.bottom + 1 }; });
    check('live coach: the panel sits on the chart and stays out of the quick bar', !ov.hit && ov.inChart, JSON.stringify(ov));
    for (let i = 0; i < 3; i++) await t.keyboard.press('ArrowRight'); await t.evaluate(() => { const c = document.querySelector('#open [data-act=close]'); if (c) c.click(); }); await t.waitForTimeout(800);
    L = await t.evaluate(() => window.ctLive()); const A = await t.evaluate(() => window.ctAcct().acct.closed.slice(-1)[0]);
    // the newest note need not be the exit: a market note (a big candle) can land after it, so the check finds the exit's own note
    { const cn = L.notes.find((x) => x.tag === 'Closed');
      check('live coach: an exit gets a free note with its R, the same R as the journal', cn && A && cn.text.includes(Math.abs(A.R).toFixed(2) + 'R'), JSON.stringify(L.notes.slice(0, 3))); }
    await t.click('#lc .lc-ask'); await t.waitForTimeout(300);
    await t.evaluate(() => document.activeElement && document.activeElement.blur()); for (let i = 0; i < 40; i++) await t.keyboard.press('ArrowRight'); await t.waitForTimeout(500);
    // a session that starts at a weekend has quiet first candles: step on (200 more at most) until the market gives an event
    for (let i = 0; i < 200 && !(await t.evaluate(() => window.ctLive().notes.some((x) => /^mk/.test(x.k)))); i++) { await t.keyboard.press('ArrowRight'); if (i % 20 === 19) await t.waitForTimeout(200); }
    const mk = await t.evaluate(() => window.ctLive().notes.filter((x) => /^mk/.test(x.k)));
    check('live coach: market events while the replay moves are free notes with their candle time (no AI call)', mk.length >= 1 && mk.every((x) => x.t > 0 && x.text), mk.slice(0, 2).map((x) => x.tag + ': ' + x.text).join(' | '));
    const st = await txt(t, '#lc .lc-st'); check('live coach: "What do you see?" with the AI off says so in words, no AI note', /The AI coach is off/.test(st) && !(await t.evaluate(() => window.ctLive().notes.some((x) => /^ai/.test(x.k)))), st);
    await t.evaluate(() => document.activeElement && document.activeElement.blur()); await t.keyboard.press('Shift+B'); await t.waitForFunction(() => window.ctLive().notes.some((x) => x.tag === 'Draft'), null, { timeout: 4000 }).catch(() => {});
    L = await t.evaluate(() => window.ctLive()); check('live coach: a draft that stands still is noted with its sentence', L.notes.some((x) => x.tag === 'Draft' && /^Buying in /.test(x.text)), JSON.stringify(L.notes[0] || {}));
    await t.keyboard.press('Escape');
    const lcBox = await t.$eval('#lc', (e) => { const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; }), chb = await t.$eval('.chartc', (e) => { const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; });
    await (await t.$('.chartc')).screenshot({ path: LIVE + 'live-desktop.png' });
    const LC_AA = CONTRAST.replace(/querySelectorAll\('[^']+'\)/, "querySelectorAll('#lc .lc-fold b, #lc .lc-n, #lc .lc-ask, #lc .lc-m b, #lc .lc-m time, #lc .lc-i p, #lc .lc-p, #lc .lc-by, #lc .lc-st, .lc-tg span, .lc-tg small')");
    const bad = []; let small = 0; for (const th of ['dark', 'light', 'midnight']) { await t.evaluate((x) => { document.documentElement.dataset.theme = x; }, th); await settle(t); bad.push(...(await measured(t, LC_AA, 'live coach text')).map((x) => th + ': ' + x));
      small += await t.evaluate(() => [...document.querySelectorAll('#lc *, .lc-tg *')].filter((e) => e.getClientRects().length && [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) && parseFloat(getComputedStyle(e).fontSize) < 12).length); }
    check('live coach: AA in dark / light / midnight, nothing under 12 px', !bad.length && !small, bad.slice(0, 4).join(' | ') + ' small ' + small);
    await t.evaluate(() => { document.documentElement.dataset.theme = 'dark'; });
    await t.reload({ waitUntil: 'load' }); await t.waitForTimeout(500); check('live coach: remembered after a reload', await t.evaluate(() => document.getElementById('lc-on').checked && !document.getElementById('lc').hidden));
    await t.click('#lc .lc-x'); check('live coach: × turns it off and forgets it', await t.evaluate(() => document.getElementById('lc').hidden && !localStorage.getItem('btLab:liveCoach')));
    await cx.close();
    // the AI on (stubbed): a streamed comment at an entry; a second one within 20 s is not asked; a withdrawn answer
    const cx2 = await b.newContext({ viewport: { width: 1500, height: 950 } }), t2 = await cx2.newPage(); t2.on('pageerror', (e) => errs.push('live ai: ' + e.message));
    await route(t2); await me(t2, OWNER); await t2.addInitScript(() => { try { localStorage.setItem('btLab:onb:owner', 'done'); } catch (e) {} });
    let posts = 0, mode = 'ok', lastBody = null, evBody = null;
    await t2.route(/\/api\/chronos-coach/, (r) => { if (r.request().method() === 'GET') return r.fulfill({ status: 200, contentType: 'application/json', body: '{"enabled":true,"liveGapS":8,"liveLeftToday":150}' }); posts++; const body = JSON.parse(r.request().postData() || '{}'); lastBody = body; if (body.trigger === 'event') evBody = body;
      const late = (body.bars || []).some((x) => x[0] + body.tf > body.moment); if (late) errs.push('live: a candle after the replay moment was sent');
      const done = mode === 'ok' ? { t: 'done', state: 'ok', text: 'You sold with a 1.0 ATR stop in London. With fewer than 20 trades the sample is too small to judge.' } : { t: 'done', state: 'refused', withdrawn: true, message: "Withdrawn: the answer broke the coach's rules." };
      r.fulfill({ status: 200, contentType: 'text/event-stream; charset=utf-8', body: `data: {"t":"start"}\n\ndata: {"t":"text","d":"You sold with "}\n\ndata: {"t":"text","d":"a 1.0 ATR stop."}\n\ndata: ${JSON.stringify(done)}\n\n` }); });
    { const t = t2; await t.goto(H + '/backtest.html', { waitUntil: 'load' }); await t.waitForTimeout(400); await t.evaluate(() => document.querySelector('#quick [data-q^="xau,15m"]').click()); await t.waitForFunction(() => /candles loaded|Could not/.test(document.querySelector('#toasts').textContent + document.getElementById('loadmsg').textContent), null, { timeout: 120000 }); await settle(t);
    await t.click('#lc-on'); await t.click('#lc-talk'); await t.evaluate(() => document.activeElement && document.activeElement.blur()); for (let i = 0; i < 15; i++) await t.keyboard.press('ArrowRight'); await t.keyboard.press('s'); await t.waitForTimeout(1200);
    L = await t.evaluate(() => window.ctLive()); const ai = L.notes.find((x) => /^ai/.test(x.k));
    check('live coach, AI on: the entry gets a free note and a streamed AI comment', posts === 1 && ai && /too small to judge/.test(ai.text) && L.notes.some((x) => x.tag === 'Sold'), JSON.stringify(ai || {}) + ' posts ' + posts);
    await t.click('#lc .lc-ask'); await t.waitForTimeout(300); check('live coach, AI on: a second ask within 8 s is not sent, the panel says when; calls left shown', posts === 1 && /every 8 s/.test(await txt(t, '#lc .lc-st')) && /AI comments left today/.test(await txt(t, '#lc .lc-ms')), await txt(t, '#lc .lc-st') + ' | ' + await txt(t, '#lc .lc-ms'));
    await (await t.$('.chartc')).screenshot({ path: LIVE + 'live-desktop-ai.png' }).catch(() => {});
    mode = 'bad'; await t.waitForTimeout(9000);   // the 8 s rule is real time on the page
    await t.click('#lc .lc-ask'); await t.waitForFunction(() => /Withdrawn/.test((window.ctLive().notes[0] || {}).text || ''), null, { timeout: 5000 }).catch(() => {});
    L = await t.evaluate(() => window.ctLive()); check('live coach, AI on: an answer that fails the checks is withdrawn in words', posts === 2 && /^Withdrawn: the answer broke the coach's rules\.$/.test(L.notes[0].text), (L.notes[0] && L.notes[0].text) + ' posts ' + posts + ' st ' + (await txt(t, '#lc .lc-st')));
    // commentary mode: the most important market event reaches the AI by itself while the replay moves; never a stale one
    mode = 'ok'; await t.evaluate(() => document.getElementById('lc-talk').click()); await t.waitForTimeout(8500); const p0 = posts; await t.evaluate(() => document.activeElement && document.activeElement.blur());
    for (let i = 0; i < 90 && !evBody; i++) { await t.keyboard.press('ArrowRight'); await t.waitForTimeout(350); }
    await t.waitForTimeout(600); const eb = evBody || {};
    check('live coach, commentary: a market event is sent to the AI by itself, at most 10 candles before the moment, and its free note is on the panel', posts > p0 && eb.trigger === 'event' && eb.event && eb.event.at <= eb.moment && eb.moment - eb.event.at <= 10 * eb.tf && (await t.evaluate(() => window.ctLive().notes.some((x) => /^mk/.test(x.k)))), JSON.stringify(eb.event || {}) + ' posts ' + (posts - p0));
    await t.evaluate(() => document.getElementById('play').click()); await t.waitForTimeout(700); const lv = await t.evaluate(() => ({ live: document.getElementById('lc').classList.contains('live'), w: document.querySelector('#lc .lc-w').textContent })); await t.evaluate(() => document.getElementById('play').click());
    check('live coach: a still dot and "Watching the replay" while it plays', lv.live && /Watching the replay/.test(lv.w), JSON.stringify(lv)); }
    await cx2.close();
    // the phone: a slim strip above the chart and its quick bar, one line, taps open it
    const cp = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }); const m = await cp.newPage(); m.on('pageerror', (e) => errs.push('live phone: ' + e.message));
    await route(m); await me(m, OWNER); await m.addInitScript(() => { try { localStorage.setItem('btLab:onb:owner', 'done'); localStorage.setItem('btLab:liveCoach', '1'); } catch (e) {} }); await m.goto(H + '/backtest.html', { waitUntil: 'load' }); await m.waitForTimeout(400);
    await m.evaluate(() => document.querySelector('#quick [data-q^="xau,15m"]').click()); await m.waitForFunction(() => /candles loaded|Could not/.test(document.querySelector('#toasts').textContent + document.getElementById('loadmsg').textContent), null, { timeout: 120000 }); await settle(m);
    for (let i = 0; i < 3; i++) await m.tap('#step'); await m.tap('#qt-buy'); await m.waitForTimeout(900);
    const ph = await m.evaluate(() => { const a = document.getElementById('lc').getBoundingClientRect(), q = document.getElementById('qtr').getBoundingClientRect(), c = document.getElementById('chart').getBoundingClientRect(), f = document.querySelector('#lc .lc-fold').getBoundingClientRect(), p = document.querySelector('#lc .lc-i p');
      return { simple: document.documentElement.dataset.phone, above: a.bottom <= c.top + 1 && a.bottom <= q.top + 1, h: Math.round(a.height), fold: Math.round(f.height), line: p ? p.textContent : '', oneLine: p ? p.scrollHeight <= parseFloat(getComputedStyle(p).lineHeight) * 1.6 + 2 : false, over: document.documentElement.scrollWidth - innerWidth }; });
    check('live coach on a phone: a slim strip above the chart and its quick bar, the latest note on one line, 44 px, no sideways page', ph.simple === 'simple' && ph.above && ph.h <= 110 && ph.fold >= 44 && ph.line.length > 0 && (await m.evaluate(() => window.ctLive().notes.some((x) => x.tag === 'Bought'))) && ph.oneLine && ph.over <= 0, JSON.stringify(ph));
    await m.screenshot({ path: LIVE + 'live-phone-strip.png' });
    await m.tap('#lc .lc-fold'); await m.waitForTimeout(250); const exp = await m.evaluate(() => ({ open: document.getElementById('lc').classList.contains('open'), items: [...document.querySelectorAll('#lc .lc-i')].filter((e) => e.getClientRects().length).length, ask: document.querySelector('#lc .lc-ask').getBoundingClientRect().height }));
    check('live coach on a phone: a tap opens the list, "What do you see?" is 44 px', exp.open && exp.items >= 1 && exp.ask >= 44, JSON.stringify(exp));
    await m.screenshot({ path: LIVE + 'live-phone-open.png' });
    await cp.close(); }
  // 40. coach for results (17 Nov 2026): the leak report at the top of Statistics, the scope switch (this session | all my
  // sessions) on seeded saved sessions, a pattern of the owner's own record as an amber warning on a draft, the session plan's
  // banner and its styled confirm before an order (the owner can always go on; the stop is untouched), the debrief's free part
  // with the AI off, then the AI on (a stubbed streamed debrief whose focus rule pre-fills the next session's plan).
  { const C2 = process.env.COACH2_SHOTS || OUT; try { fs.mkdirSync(C2, { recursive: true }); } catch (e) { /* exists */ }
    // two saved sessions of 30 trades each: a 1 ATR stop (0.75-1.5 ATR) lost, a 2 ATR stop won, some stops moved away, some exits by hand
    const seed = () => { const mk = (sid, sym, t0) => { const closed = []; for (let i = 0; i < 30; i++) { const one = i % 2 === 0, at = t0 + i * 7200, R = one ? -1 + (i % 4 === 0 ? 0.05 : -0.05) : 1.4 + (i % 3) * 0.05, man = i % 5 === 1, away = i % 6 === 0;
        closed.push({ id: i + 1, side: 'buy', type: 'market', entry: 100, stop: 99, target: 102, units: 10, units0: 10, r0: 1, openedAt: at, closedAt: at + 3600, exit: 100 + R, reason: man ? 'manual' : R < 0 ? 'stop' : 'target', gross: R * 10, net: R * 10, R, Rmove: R, mfe: R > 0 ? R + 0.3 : 0.4, mae: 0.5, ...(away ? { stopAway: 0.4 } : {}), riskSet: 1, riskPct: 1,
          ctx: { v: 1, tf: 900, at: at + 900, side: 'buy', session: i % 3 ? 'London' : 'New York', bars: 400, atr: 1, stopAtr: one ? 1 : 2, rr: 2, trend: { main: 'up', htf: 'up', htfName: 'H1' }, htfRel: 'with', revenge: false, riskSet: 1, riskPct: 1 } }); }
        return { id: sid, name: sym.toUpperCase() + ' 15m from 2026-01-05', sym, tf: '15m', dec: 2, from: t0 - 3600, to: t0 + 4 * 86400, startAt: t0, idx: 10, acct: { start: 100000, balance: 100000, commission: 0, spread: 0, slFirst: true, nextId: 31, positions: [], orders: [], closed }, ch: null, draw: [], savedAt: Date.now() - 86400e3 }; };
      return { s_a: mk('s_a', 'eurusd', 1767600000), s_b: mk('s_b', 'gbpusd', 1768200000) }; };
    const cx = await b.newContext({ viewport: { width: 1500, height: 950 } }); const t = await cx.newPage(); t.on('pageerror', (e) => errs.push('coach2: ' + e.message));
    await route(t); await me(t, OWNER); const S0 = seed();
    await t.addInitScript((s) => { if (sessionStorage.getItem('c2')) return; sessionStorage.setItem('c2', '1'); localStorage.clear(); localStorage.setItem('btLab:onb:owner', 'done'); localStorage.setItem('btLab:sessions', JSON.stringify(s)); }, S0);
    await t.goto(H + '/backtest.html', { waitUntil: 'load' }); await t.waitForTimeout(400);
    await t.waitForFunction(() => /Resumed|Could not/.test(document.getElementById('loadmsg').textContent), null, { timeout: 120000 }).catch(() => {}); await settle(t);   // the page resumes the latest saved session first
    await t.evaluate(() => document.querySelector('#quick [data-q^="xau,15m"]').click()); await t.click('dialog.msd[open] button.pri', { timeout: 2500 }).catch(() => {}); await t.waitForFunction(() => /candles loaded|Could not/.test(document.querySelector('#toasts').textContent + document.getElementById('loadmsg').textContent), null, { timeout: 120000 }); await settle(t);
    await t.evaluate(() => document.activeElement && document.activeElement.blur()); for (let i = 0; i < 12; i++) await t.keyboard.press('ArrowRight');
    // one closed trade in this session: a sell, closed by hand on the candle it opened, then the replay moves on (candles after the
    // exit). It used to be closed three candles later, but the quick start's day moves with the clock and on some days the price
    // stopped the sell out first (19 Nov 2026: no open trade left to close, the audit aborted)
    await t.keyboard.press('s'); await t.waitForFunction(() => document.querySelector('#open [data-act=close]'), null, { timeout: 5000 }); await t.evaluate(() => document.querySelector('#open [data-act=close]').click()); for (let i = 0; i < 25; i++) await t.keyboard.press('ArrowRight');
    await t.click('.tabs [data-t=stats]'); await settle(t);
    const lk1 = await t.evaluate(() => ({ top: !!document.getElementById('lk') && document.getElementById('lk').compareDocumentPosition(document.querySelector('#tab-stats .viz')) === Node.DOCUMENT_POSITION_FOLLOWING, vis: !!document.getElementById('lk').getClientRects().length, head: document.getElementById('lk-head').textContent, rows: [...document.querySelectorAll('#lk-t tr[data-k]')].map((r) => r.dataset.k), sc: [...document.querySelectorAll('.cr-sc')].length, pressed: document.querySelector('#lk .cr-sc [aria-pressed="true"]').dataset.sc, w: document.querySelector('#lk-t tr[data-k="manual"] td.w') && document.querySelector('#lk-t tr[data-k="manual"] td.w').textContent }));
    check('coach for results: the leak card sits at the top of Statistics, this session, the exit by hand measured from candles after the exit', lk1.top && lk1.vis && lk1.sc === 2 && lk1.pressed === 'session' && lk1.rows.includes('manual') && /holding to the opening target or stop|not measured yet/.test(lk1.w || ''), JSON.stringify(lk1));
    await t.click('#lk .cr-sc [data-sc="all"]'); await settle(t);
    const lk2 = await t.evaluate(() => ({ head: document.getElementById('lk-head').textContent, rows: [...document.querySelectorAll('#lk-t tr[data-k]')].map((r) => [r.dataset.k, +r.children[1].textContent]), co: document.querySelector('#vc-coach .cr-sc [aria-pressed="true"]').dataset.sc, coT: document.getElementById('co-t').textContent, key: localStorage.getItem('btLab:coachScope'), pats: window.ctCoach().pats, patTxt: document.getElementById('lk-pat').textContent }));
    check('coach for results: "All my sessions" reads 61 trades of three sessions (the two saved, this one), in the leak card and "How you trade", remembered', /61 trades from 3 sessions/.test(lk2.head) && lk2.co === 'all' && lk2.key === 'all' && lk2.rows.some((r) => r[0] === 'away' && r[1] === 10) && lk2.rows.some((r) => r[0] === 'manual' && r[1] >= 12), JSON.stringify(lk2).slice(0, 300));
    check('coach for results: a pattern needs 20+ trades on both sides and |t| >= 2 (the seeded 1 ATR stops: a costly pattern, said with n and t)', lk2.pats.some((x) => x.k === 'stop' && x.bad && Math.abs(x.t) >= 2) && /Costs you/.test(lk2.patTxt) && /n \d+.*t −?\d/.test(lk2.patTxt), JSON.stringify(lk2.pats));
    await (await t.$('#lk')).screenshot({ path: C2 + 'coach2-leak.png' });
    // a draft with the default 1 ATR stop matches it: an amber warning on the draft readout; a warning only (the draft still places)
    await t.evaluate(() => document.activeElement && document.activeElement.blur());
    await t.keyboard.press('Shift+B'); await t.waitForTimeout(500);
    const dw = await t.evaluate(() => { const w = document.querySelector('#dchip .dwarn'); return { w: w ? w.textContent : '', go: !!document.querySelector('#dchip [data-dgo]') }; });
    check('coach for results: the draft that matches a costly pattern of your record shows an amber warning with the numbers, and Confirm is still there', /Your pattern/.test(dw.w) && /n \d+/.test(dw.w) && /t −/.test(dw.w) && dw.go, JSON.stringify(dw));
    await (await t.$('.chartc')).screenshot({ path: C2 + 'coach2-pattern-draft.png' });
    await t.keyboard.press('Escape');
    // the plan: one trade a day, ask before trading past it. This session already took one today: the banner, then a confirm
    await t.evaluate(() => { const d = document.getElementById('pl'); d.open = true; document.getElementById('pl-mt').value = '1'; document.getElementById('pl-ask').checked = true; document.getElementById('pl-fo').value = 'Only with the H1 trend'; d.dispatchEvent(new Event('change', { bubbles: true })); }); await t.waitForTimeout(900);
    const ban = await t.evaluate(() => ({ ban: !document.getElementById('pl-ban').hidden && document.getElementById('pl-ban').textContent, score: document.getElementById('co-score').textContent, key: JSON.parse(localStorage.getItem('btLab:plan') || '{}'), foc: document.getElementById('pl-foc').textContent }));
    check('coach for results: past the plan, a clear banner in the Trade card; the score line says the plan is broken; the plan is kept on the device', /Past your plan/.test(ban.ban || '') && /1 of 1 trades/.test(ban.ban) && /plan broken/.test(ban.score) && ban.key.maxTrades === 1 && ban.key.ask === true && /Only with the H1 trend/.test(ban.foc), JSON.stringify(ban));
    await (await t.$('#tradecard')).screenshot({ path: C2 + 'coach2-plan-banner.png' }).catch(() => {});
    const n0 = await t.evaluate(() => window.ctAcct().acct.positions.length + window.ctAcct().acct.closed.length);
    await t.evaluate(() => document.activeElement && document.activeElement.blur()); await t.keyboard.press('b'); await t.waitForSelector('dialog.msd[open]', { timeout: 3000 }).catch(() => {});
    const cf = await t.evaluate(() => { const d = document.querySelector('dialog.msd[open]'); return d ? d.textContent : ''; });
    await t.screenshot({ path: C2 + 'coach2-plan-confirm.png' });
    await t.click('dialog.msd[open] [data-x]'); await t.waitForTimeout(300); const n1 = await t.evaluate(() => window.ctAcct().acct.positions.length + window.ctAcct().acct.closed.length);
    check('coach for results: with "Ask me" ticked, an order past the plan asks first (a styled confirm naming the limit and the focus); Cancel places nothing', /Past your session plan/.test(cf) && /1 of 1 trades/.test(cf) && /Only with the H1 trend/.test(cf) && n1 === n0, cf.slice(0, 160) + ` ${n0}->${n1}`);
    await t.keyboard.press('b'); await t.waitForSelector('dialog.msd[open]', { timeout: 3000 }).catch(() => {}); await t.click('dialog.msd[open] button.pri'); await t.waitForTimeout(400);
    const pos = await t.evaluate(() => window.ctAcct().acct.positions.slice(-1)[0]);
    check('coach for results: "Trade anyway" goes on: the buy opens with its stop on the losing side (the coach never touches it)', pos && pos.side === 'buy' && pos.stop < pos.entry && pos.r0 > 0 && Math.abs(pos.entry - pos.stop - pos.r0) < 1e-6, JSON.stringify(pos && { e: pos.entry, s: pos.stop, r0: pos.r0 }));
    await t.evaluate(() => document.querySelector('#open [data-act=close]').click()); await t.waitForTimeout(200);
    // the debrief, AI off: the free part (plan, leaks, best / worst, the focus from the top leak); no AI call
    await t.evaluate(() => document.getElementById('lk-deb').click()); await t.waitForTimeout(300);
    const db = await t.evaluate(() => ({ open: document.getElementById('debd').open, txt: document.getElementById('deb-free').textContent, ai: document.getElementById('ai-deb').textContent }));
    check('coach for results: the debrief\'s free part (plan adherence, leaks in R, best and worst trade, a focus rule) with the AI off said in words', db.open && /Your plan/.test(db.txt) && /trades? taken past a limit/.test(db.txt) && /Leaks/.test(db.txt) && /given up/.test(db.txt) && /Best and worst trade/.test(db.txt) && /Focus for the next session/.test(db.txt) && /AI coach is off/.test(db.ai), db.txt.slice(0, 200) + ' | ' + db.ai);
    await (await t.$('#debd')).screenshot({ path: C2 + 'coach2-debrief.png' });
    const C2_AA = CONTRAST.replace(/querySelectorAll\('[^']+'\)/, "querySelectorAll('#lk h2, #lk small, #lk-head, #lk-t td, #lk-t th, #lk-x, #lk-pat li, #lk-pat h3, #debd p, #debd li, #debd h4, #pl-ban, #co-score span, #pl summary')");
    await t.keyboard.press('Escape');
    const bad = []; let small = 0; for (const th of ['dark', 'light', 'midnight']) { await t.evaluate((x) => { document.documentElement.dataset.theme = x; document.getElementById('debd').showModal(); }, th); await settle(t); bad.push(...(await measured(t, C2_AA, 'coach for results text')).map((x) => th + ': ' + x));
      small += await t.evaluate(() => [...document.querySelectorAll('#lk *, #debd *, #pl *, #pl-ban, #co-score *')].filter((e) => e.getClientRects().length && [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) && parseFloat(getComputedStyle(e).fontSize) < 12).length); await t.evaluate(() => document.getElementById('debd').close()); }
    check('coach for results: AA in dark / light / midnight, nothing under 12 px', !bad.length && !small, bad.slice(0, 4).join(' | ') + ' small ' + small);
    await t.evaluate(() => { document.documentElement.dataset.theme = 'dark'; });
    // the keys: A opens the last closed trade's review (the coach's suggestions); Shift+A turns the live coach on and asks it
    await t.evaluate(() => document.activeElement && document.activeElement.blur()); await t.keyboard.press('a'); await t.waitForTimeout(200);
    const ka = await t.evaluate(() => document.getElementById('mistd').open); await t.keyboard.press('Escape'); await t.waitForTimeout(150);
    await t.keyboard.press('Shift+A'); await t.waitForTimeout(300); const kb = await t.evaluate(() => ({ on: window.ctLive().on, st: document.querySelector('#lc .lc-st').textContent }));
    check('coach for results: A opens the last closed trade\'s review; Shift+A turns the live coach on and asks "What do you see?"', ka && kb.on && /AI coach is off/.test(kb.st), JSON.stringify({ ka, kb }));
    await cx.close();
    // the AI on (stubbed): a streamed debrief; its focus rule waits for the next session and pre-fills its plan
    const cx2 = await b.newContext({ viewport: { width: 1500, height: 950 } }), u = await cx2.newPage(); u.on('pageerror', (e) => errs.push('coach2 ai: ' + e.message));
    await route(u); await me(u, OWNER); await u.addInitScript((s) => { if (sessionStorage.getItem('c2')) return; sessionStorage.setItem('c2', '1'); localStorage.clear(); localStorage.setItem('btLab:onb:owner', 'done'); localStorage.setItem('btLab:sessions', JSON.stringify(s)); localStorage.setItem('btLab:coachScope', 'all'); }, S0);
    let dbody = null;
    await u.route(/\/api\/chronos-coach/, (r) => { if (r.request().method() === 'GET') return r.fulfill({ status: 200, contentType: 'application/json', body: '{"enabled":true,"liveGapS":8,"liveLeftToday":150}' }); const body = JSON.parse(r.request().postData() || '{}'); if (body.kind === 'debrief') dbody = body;
      const ans = { summary: 'Your stops of about 1 ATR cost the most.', leaks: [{ text: 'Stops of 0.75 to 1.5 ATR: 30 trades lost about 30R.' }], focus: 'Use a stop of about 2 ATR at your drawn level.', drill: 'Replay 20 London opens and place only the stop.' };
      r.fulfill({ status: 200, contentType: 'text/event-stream; charset=utf-8', body: `data: {"t":"start"}\n\ndata: {"t":"text","d":"{\\"summary\\":\\"Your stops"}\n\ndata: ${JSON.stringify({ t: 'done', state: 'ok', answer: ans })}\n\n` }); });
    await u.goto(H + '/backtest.html', { waitUntil: 'load' }); await u.waitForTimeout(500); await u.waitForFunction(() => /Resumed|Could not/.test(document.getElementById('loadmsg').textContent), null, { timeout: 120000 }).catch(() => {}); await settle(u); await u.evaluate(() => document.querySelector('#quick [data-q^="xau,15m"]').click()); await u.click('dialog.msd[open] button.pri', { timeout: 2500 }).catch(() => {}); await u.waitForFunction(() => /candles loaded|Could not/.test(document.querySelector('#toasts').textContent + document.getElementById('loadmsg').textContent), null, { timeout: 120000 }); await settle(u);
    await u.evaluate(() => document.getElementById('lk-deb').click()); await u.waitForTimeout(300); await u.click('#ai-deb .ai-go'); await u.waitForFunction(() => /Drill/.test(document.getElementById('ai-deb').textContent), null, { timeout: 5000 }).catch(() => {});
    const da = await u.evaluate(() => ({ txt: document.getElementById('ai-deb').textContent, next: JSON.parse(localStorage.getItem('btLab:plan') || '{}').nextFocus }));
    check('coach for results, AI on: a streamed debrief (leaks, one focus rule, a drill) over all sessions; its focus waits for the next session', /language model's reading, not a tested edge/.test(da.txt) && /Focus rule/.test(da.txt) && /Drill/.test(da.txt) && dbody && dbody.kind === 'debrief' && dbody.scope === 'all' && dbody.debrief.n === 60 && da.next === 'Use a stop of about 2 ATR at your drawn level.', JSON.stringify({ da, n: dbody && dbody.debrief.n, sc: dbody && dbody.scope }));
    await (await u.$('#debd')).screenshot({ path: C2 + 'coach2-debrief-ai.png' });
    await u.keyboard.press('Escape'); await u.evaluate(() => document.getElementById('newsess').click()); await u.evaluate(() => document.querySelector('#quick [data-q^="xau,15m"]').click()); await u.click('dialog.msd[open] button.pri', { timeout: 2500 }).catch(() => {});
    await u.waitForFunction(() => /candles loaded|Could not/.test(document.querySelector('#toasts').textContent), null, { timeout: 120000 }).catch(() => {}); await u.waitForFunction(() => window.ctCoach().plan.focus, null, { timeout: 90000 }).catch(() => {});
    const nf = await u.evaluate(() => ({ plan: window.ctCoach().plan, foc: document.getElementById('pl-foc').textContent }));
    check('coach for results: the next session\'s plan starts with the debrief\'s focus rule', nf.plan.focus === 'Use a stop of about 2 ATR at your drawn level.' && !nf.plan.nextFocus && /2 ATR/.test(nf.foc), JSON.stringify(nf));
    await cx2.close(); }
  // 41. coach reads the chart as an edge (17 Nov 2026): the picker in the Trade card and in the live panel (kept in step, remembered
  // on the device), each edge's reading on live candles cut at the replay moment (nothing after it: `same`), its marks on the chart
  // and the Layers switch, the record line and "not advice", the draft's sentence and a new position's ctx.lens, the lens notes in
  // the live panel, the lens handed to the AI (stubbed), a market the edge does not read, AA in three themes, 12 px, 44 px on touch.
  { const LS = process.env.LENS_SHOTS || OUT; try { fs.mkdirSync(LS, { recursive: true }); } catch (e) { /* exists */ }
    const cx = await b.newContext({ viewport: { width: 1500, height: 950 }, deviceScaleFactor: 2 }); const t = await cx.newPage(); t.on('pageerror', (e) => errs.push('lens: ' + e.message));
    await route(t); await me(t, OWNER); const bodies = [];
    await t.route(/\/api\/chronos-coach/, (r) => { if (r.request().method() === 'GET') return r.fulfill({ status: 200, contentType: 'application/json', body: '{"enabled":true,"liveGapS":1,"liveLeftToday":150}' });
      try { bodies.push(JSON.parse(r.request().postData() || '{}')); } catch (e) { /* not JSON */ }
      r.fulfill({ status: 200, contentType: 'text/event-stream; charset=utf-8', body: `data: {"t":"start"}\n\ndata: {"t":"text","d":"Read as the edge."}\n\ndata: ${JSON.stringify({ t: 'done', state: 'ok', text: 'Read as the edge.' })}\n\n` }); });
    await t.addInitScript(() => { try { localStorage.setItem('btLab:onb:owner', 'done'); } catch (e) {} }); await t.goto(H + '/backtest.html', { waitUntil: 'load' }); await t.waitForTimeout(400);
    const pk = await t.evaluate(() => { const s = document.getElementById('ln-edge'), c = document.getElementById('tradecard'); return { inCard: !!s && c.contains(s), opts: s ? [...s.options].map((o) => o.value) : [], live: !!document.getElementById('lc-lens'), val: s && s.value }; });
    check('lens: "Read the chart as" sits in the Trade card with None and six edges, and in the live panel', pk.inCard && pk.live && pk.val === 'none' && pk.opts.join() === 'none,gtrend,geg,mcycle,ict,msnr,lit', JSON.stringify(pk));
    await load(t, 'xau,15m'); await t.evaluate(() => document.activeElement && document.activeElement.blur()); for (let i = 0; i < 30; i++) await t.keyboard.press('ArrowRight');
    const readings = {};
    for (const id of ['gtrend', 'geg', 'mcycle', 'ict', 'msnr', 'lit']) { await t.selectOption('#ln-edge', id); await t.waitForFunction(() => { const l = window.ctLens(); return !l.loading && (l.ok || l.err); }, null, { timeout: 120000 }).catch(() => {}); await t.waitForTimeout(500); readings[id] = await t.evaluate(() => window.ctLens()); }
    const bad0 = Object.entries(readings).filter(([, l]) => !l.ok || !l.state || !l.same).map(([k, l]) => `${k}: ${l.err || l.state} same=${l.same}`);
    check('lens: every edge reads gold at the replay moment from its own candles, and the reading is the one made from candles cut at the moment', !bad0.length, bad0.join(' | ') || Object.entries(readings).map(([k, l]) => `${k}: ${l.state}`).join(' | '));
    check('lens: each edge fetched the timeframes its rules read', readings.gtrend.tfs['1d'] > 100 && readings.mcycle.tfs['4h'] > 300 && readings.mcycle.tfs['5m'] > 700 && readings.ict.tfs['1h'] > 1000 && readings.lit.tfs['5m'] > 1500, JSON.stringify(Object.fromEntries(Object.entries(readings).map(([k, l]) => [k, l.tfs]))));
    await t.selectOption('#ln-edge', 'mcycle'); await t.waitForFunction(() => window.ctLens().ok, null, { timeout: 60000 }).catch(() => {}); await settle(t);
    const sync = await t.evaluate(() => ({ live: document.getElementById('lc-lens').value, key: localStorage.getItem('btLab:lens'), rec: document.getElementById('ln-rec').textContent, st: document.getElementById('ln-st').textContent }));
    check('lens: both pickers agree, the choice is remembered, the record line and "not advice" are shown', sync.live === 'mcycle' && sync.key === 'mcycle' && /Studied \(mcycle-oos\): −0\.175R a trade, n 244/.test(sync.rec) && /not advice/.test(sync.rec) && sync.st.length > 3, JSON.stringify(sync));
    let L = await t.evaluate(() => window.ctLens()); check('lens: its marks are drawn on the chart', L.marks > 0 && L.drawn > 0, JSON.stringify({ marks: L.marks, drawn: L.drawn }));
    await (await t.$('.chartc')).screenshot({ path: LS + 'lens-chart.png' });
    await t.click('#laydd summary'); await t.click('#laydd [data-l="lens"]'); await settle(t); const off = await t.evaluate(() => window.ctLens().drawn);
    await t.click('#laydd [data-l="lens"]'); await t.click('#laydd summary'); await settle(t); const on2 = await t.evaluate(() => window.ctLens().drawn);
    check('lens: Layers "Edge lens" hides and shows the marks', off === 0 && on2 > 0, `${off} / ${on2}`);
    await t.evaluate(() => document.activeElement && document.activeElement.blur()); await t.keyboard.press('Shift+B'); await t.waitForTimeout(500);
    const dsay = await t.evaluate(() => window.ctChart().coach || ''); check('lens: the draft\'s sentence says how it stands by the edge\'s rules', /by Mosha cycle rules: (with|on|against|the rule has no signal)/.test(dsay), dsay);
    await (await t.$('.chartc')).screenshot({ path: LS + 'lens-draft.png' }); await t.keyboard.press('Escape');
    await t.click('#lc-on'); await settle(t); await t.evaluate(() => document.activeElement && document.activeElement.blur()); await t.keyboard.press('b'); await t.waitForTimeout(800);
    const P = await t.evaluate(() => { const p = window.ctAcct().acct.positions.slice(-1)[0]; return p && p.ctx ? p.ctx.lens : null; });
    check('lens: a new position records ctx.lens (edge, state, with / against / none)', P && P.edge === 'mcycle' && ['with', 'against', 'none'].includes(P.agree) && P.state, JSON.stringify(P));
    const k0 = (await t.evaluate(() => window.ctLens())).notes; for (let i = 0; i < 160; i++) await t.keyboard.press('ArrowRight'); await t.waitForTimeout(900);
    const k1 = (await t.evaluate(() => window.ctLens())).notes, ln = await t.evaluate(() => window.ctLive().notes.filter((x) => x.k === 'lens'));
    const fresh = k1.filter((k) => !k0.includes(k));
    check('lens: a new fact of the edge (a stage, an order, a zone) becomes a note in the live panel', fresh.length ? ln.length > 0 : true, `${fresh.length} new fact(s), ${ln.length} note(s): ${ln.slice(0, 2).map((x) => x.text).join(' | ')}`);
    await t.click('#lc .lc-ask'); await t.waitForTimeout(1200); const lb = bodies.find((x) => x.kind === 'live');
    check('lens: the AI coach is handed the lens (edge, what the rule sees now)', lb && lb.lens && lb.lens.edge === 'mcycle' && typeof lb.lens.state === 'string' && !('rules' in lb.lens), JSON.stringify(lb && lb.lens));
    await (await t.$('.chartc')).screenshot({ path: LS + 'lens-live.png' }); await (await t.$('#ln')).screenshot({ path: LS + 'lens-card.png' });
    const LN_AA = CONTRAST.replace(/querySelectorAll\('[^']+'\)/, "querySelectorAll('#ln label, #ln .ln-st, #ln .ln-tx, #ln .ln-sig, #ln .ln-rec, #ln .ln-rec i, .lc-lens span')");
    const bad = []; let small = 0; for (const th of ['dark', 'light', 'midnight']) { await t.evaluate((x) => { document.documentElement.dataset.theme = x; }, th); await settle(t); bad.push(...(await measured(t, LN_AA, 'lens text')).map((x) => th + ': ' + x));
      small += await t.evaluate(() => [...document.querySelectorAll('#ln *, .lc-lens *')].filter((e) => e.getClientRects().length && [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) && parseFloat(getComputedStyle(e).fontSize) < 12).length); }
    check('lens: AA in dark / light / midnight, nothing under 12 px', !bad.length && !small, bad.slice(0, 4).join(' | ') + ' small ' + small);
    await t.evaluate(() => { document.documentElement.dataset.theme = 'dark'; });
    await t.reload({ waitUntil: 'load' }); await t.waitForTimeout(800); check('lens: remembered after a reload', await t.evaluate(() => document.getElementById('ln-edge').value === 'mcycle'));
    await cx.close();
    // a market the edge does not read says so; 44 px on touch
    const cx2 = await b.newContext({ viewport: { width: 1024, height: 1366 }, hasTouch: true, isMobile: true }); const u = await cx2.newPage(); u.on('pageerror', (e) => errs.push('lens touch: ' + e.message));
    await route(u); await me(u, OWNER); await u.addInitScript(() => { try { localStorage.setItem('btLab:onb:owner', 'done'); localStorage.setItem('btLab:lens', 'gtrend'); } catch (e) {} }); await u.goto(H + '/backtest.html', { waitUntil: 'load' }); await u.waitForTimeout(500);
    const qs = await u.evaluate(() => [...document.querySelectorAll('#quick [data-q]')].map((e) => e.dataset.q)), other = qs.find((q) => !/^xau/.test(q));
    if (other) { await u.evaluate((q) => document.querySelector(`#quick [data-q="${q}"]`).click(), other); await u.waitForFunction(() => /candles loaded|Could not/.test(document.querySelector('#toasts').textContent + document.getElementById('loadmsg').textContent), null, { timeout: 120000 }).catch(() => {}); await u.waitForTimeout(1500); }
    const nm = await u.evaluate(() => ({ st: document.getElementById('ln-st').textContent, h: document.getElementById('ln-edge').getBoundingClientRect().height }));
    check('lens: a market the edge does not read says so in words; the picker is 44 px on touch', (!other || /reads XAU only/.test(nm.st)) && nm.h >= 44, JSON.stringify({ other, ...nm }));
    await cx2.close(); }
  // 40. split charts move together and share drawings (17 Nov 2026, owner: "on charts all should be synced moving same time and when
  // I draw in one should show on the others"): 15m + 5m + 1m; panning the first chart moves both panes to the same time window and
  // panning a pane moves the first chart; a box and a trend line drawn on the first chart are drawn on each pane at the pixels the
  // chart library gives for their times and prices; a box drawn on a pane lands in the one list and on the first chart; dragging a
  // pane's price axis keeps the box on its prices; Sync off lets the charts move apart. Screenshots for the owner.
  { const SPL = process.env.SPLIT_SHOTS || OUT; try { fs.mkdirSync(SPL, { recursive: true }); } catch (e) { /* exists */ }
    const cx = await b.newContext({ viewport: { width: 1600, height: 1000 }, deviceScaleFactor: 2 }); const t = await cx.newPage(); t.on('pageerror', (e) => errs.push('split sync: ' + e.message));
    await route(t); await me(t, OWNER); await t.addInitScript(() => { try { if (!sessionStorage.getItem('d40')) { localStorage.clear(); sessionStorage.setItem('d40', '1'); } localStorage.setItem('btLab:onb:owner', 'done'); localStorage.setItem('btLab:split', JSON.stringify({ n: 3, tfs: ['5m', '1m', '1d'] })); } catch (e) {} });
    await t.goto(H + '/backtest.html', { waitUntil: 'load' }); await t.waitForTimeout(400);
    await t.evaluate(() => { const d = new Date(Date.now() - 12 * 86400e3); d.setUTCHours(7, 0, 0, 0); document.getElementById('sym').value = 'xau'; document.getElementById('tf').value = '15m'; document.getElementById('start').value = d.toISOString().slice(0, 16); document.getElementById('days').value = '8'; document.getElementById('sname').value = ''; document.getElementById('load').click(); });   // 8 days: the 1m pane stays under its 40,000-candle limit await t.waitForFunction(() => /candles loaded|Could not/.test(document.querySelector('#toasts').textContent + document.getElementById('loadmsg').textContent), null, { timeout: 120000 }); await settle(t); await t.evaluate(() => document.activeElement && document.activeElement.blur());
    for (let i = 0; i < 60; i++) await t.keyboard.press('ArrowRight');
    await t.waitForFunction(() => ctSplit().panes.length === 2 && ctSplit().panes.every((P) => P.n > 20 && !/Loading/.test(P.title)), null, { timeout: 90000 }).catch(() => {}); await settle(t); await t.waitForTimeout(300);
    const acct0 = await t.evaluate(() => JSON.stringify(window.ctAcct().acct));
    const s0 = await t.evaluate(() => ctSplit());
    // windows match: each pane's visible time range equals the first chart's within one candle of the coarser chart (15 minutes)
    const near = (a, b2, tol) => a && b2 && Math.abs(a.from - b2.from) <= tol && Math.abs(a.to - b2.to) <= tol;
    const same = (s) => s.panes.every((P) => near(P.range, s.range, 900));
    check('three charts (15m + 5m + 1m), Sync charts on by default, the panes show the first chart\'s time window', s0.n === 3 && s0.sync === true && s0.panes.map((P) => P.tf).join() === '5m,1m' && same(s0), JSON.stringify({ r: s0.range, p: s0.panes.map((P) => [P.tf, P.n, P.range]) }));
    const ch = await t.$eval('#chart', (e) => { const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; });
    // pan the first chart by dragging it to the right (earlier candles): both panes follow
    await t.mouse.move(ch.x + ch.w * 0.5, ch.y + ch.h * 0.5); await t.mouse.down(); await t.mouse.move(ch.x + ch.w * 0.75, ch.y + ch.h * 0.5, { steps: 10 }); await t.mouse.up(); await t.waitForTimeout(400);
    const s1 = await t.evaluate(() => ctSplit());
    check('panning the first chart moves both panes to the same time window', s1.range.to < s0.range.to - 900 && same(s1), JSON.stringify({ before: s0.range, after: s1.range, p: s1.panes.map((P) => P.range) }));
    // pan a pane (the 5m one) back: the first chart and the other pane follow
    const p0 = s1.panes[0].host; await t.mouse.move(p0.x + p0.w * 0.4, p0.y + p0.h * 0.5); await t.mouse.down(); await t.mouse.move(p0.x + p0.w * 0.15, p0.y + p0.h * 0.5, { steps: 10 }); await t.mouse.up(); await t.waitForTimeout(400);
    const s2 = await t.evaluate(() => ctSplit());
    check('panning a pane moves the first chart and the other pane with it', s2.range.to > s1.range.to + 900 && same(s2), JSON.stringify({ before: s1.range, after: s2.range, p: s2.panes.map((P) => P.range) }));
    // zoom the first chart (wheel): the panes keep the same time window
    await t.mouse.move(ch.x + ch.w * 0.6, ch.y + ch.h * 0.5); await t.mouse.wheel(0, -300); await t.waitForTimeout(400);
    const s3 = await t.evaluate(() => ctSplit());
    check('zooming the first chart zooms the panes to the same time window', (s3.range.to - s3.range.from) < (s2.range.to - s2.range.from) && same(s3), JSON.stringify({ before: s2.range, after: s3.range, p: s3.panes.map((P) => P.range) }));
    // a box and a trend line drawn on the first chart: drawn on each pane where the chart library puts their times and prices
    await t.click('#dstrip [data-dt="r"]'); await t.mouse.move(ch.x + ch.w * 0.35, ch.y + ch.h * 0.3); await t.mouse.down(); await t.mouse.move(ch.x + ch.w * 0.5, ch.y + ch.h * 0.6, { steps: 8 }); await t.mouse.up(); await t.waitForTimeout(300);
    await t.keyboard.press('Alt+KeyT'); await t.mouse.click(ch.x + ch.w * 0.55, ch.y + ch.h * 0.65); await t.mouse.click(ch.x + ch.w * 0.7, ch.y + ch.h * 0.35); await t.keyboard.press('Escape'); await t.waitForTimeout(400);
    const geoCheck = () => t.evaluate(() => { const D = ctDraw(), s = ctSplit(), out = []; s.panes.forEach((P, i) => { for (const k of [0, 1]) { const d = D.list[k], g = P.draw.find((q) => q.k === k), a = ctPaneXY(i, d.t1, d.p1), z = ctPaneXY(i, d.t2, d.p2);
        out.push({ i, k, type: d.type, g, a, z, ok: !!g && a.x != null && z.x != null && Math.abs(g.x1 - a.x) <= 1 && Math.abs(g.y1 - a.y) <= 1 && Math.abs(g.x2 - z.x) <= 1 && Math.abs(g.y2 - z.y) <= 1 }); } }); return { n: D.list.length, types: D.list.map((d) => d.type).join(), out }; });
    const gc = await geoCheck();
    check('a box and a trend line drawn on the first chart are drawn on both panes at the pixels of their times and prices (within 1 px)', gc.n === 2 && gc.types === 'r,t' && gc.out.length === 4 && gc.out.every((o) => o.ok), JSON.stringify(gc.out.filter((o) => !o.ok)).slice(0, 300));
    await t.mouse.move(5, 5); await t.waitForTimeout(200); await t.screenshot({ path: SPL + 'split-sync-drawings.png' });
    { const cr = await t.$eval('.chartc', (e) => { const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; }); await t.screenshot({ path: SPL + 'split-three-charts.png', clip: { x: Math.max(0, cr.x), y: Math.max(0, cr.y), width: Math.min(1600, cr.w), height: Math.min(1000 - cr.y, cr.h) } }); }
    // drag the 1m pane's price axis (zoom the price scale): the box stays on its prices
    const s4 = await t.evaluate(() => ctSplit()), p1 = s4.panes[1].host, ax = p1.x + p1.w + 18;
    const y0 = (await t.evaluate(() => ctSplit().panes[1].draw.find((q) => q.k === 0))).y1;
    await t.mouse.move(ax, p1.y + p1.h * 0.3); await t.mouse.down(); await t.mouse.move(ax, p1.y + p1.h * 0.6, { steps: 8 }); await t.mouse.up(); await t.waitForTimeout(400);
    const gc2 = await geoCheck(), y1 = (gc2.out.find((o) => o.i === 1 && o.k === 0) || {}).g;
    check('dragging a pane\'s price axis rescales it and the drawings stay on their prices there', y1 && Math.abs(y1.y1 - y0) > 3 && gc2.out.every((o) => o.ok), JSON.stringify({ y0, y1: y1 && y1.y1, bad: gc2.out.filter((o) => !o.ok) }).slice(0, 300));
    // draw a box on the 5m pane: it lands in the one list and shows on the first chart and on the 1m pane
    const pz = (await t.evaluate(() => ctSplit())).panes[0].host;
    await t.keyboard.press('Alt+KeyR'); await t.mouse.move(pz.x + pz.w * 0.3, pz.y + pz.h * 0.25); await t.mouse.down(); await t.mouse.move(pz.x + pz.w * 0.55, pz.y + pz.h * 0.5, { steps: 8 }); await t.mouse.up(); await t.waitForTimeout(400);
    const dp = await t.evaluate(() => { const D = ctDraw(), d = D.list[D.list.length - 1], s = ctSplit(), k = D.list.length - 1, m = D.geo[k], a = ctPaneXY(-1, d.t1, d.p1), z = ctPaneXY(-1, d.t2, d.p2);
      return { n: D.list.length, d, sel: D.sel, main: m, a, z, onPane: s.panes.map((P) => !!P.draw.find((q) => q.k === k)), bar: !document.getElementById('dsel').hidden }; });
    check('a box drawn on a pane goes into the one list of drawings, selected, and is drawn on the first chart (at its time and price) and the other pane', dp.n === 3 && dp.d.type === 'r' && dp.d.at > 0 && dp.sel === 2 && dp.bar && dp.main && Math.abs(dp.main.y1 - dp.a.y) <= 1 && Math.abs(dp.main.y2 - dp.z.y) <= 1 && dp.onPane.every(Boolean), JSON.stringify(dp).slice(0, 300));
    // move it by its body on the pane: one change, seen on every chart
    { const g = (await t.evaluate(() => ctSplit().panes[0].draw.find((q) => q.k === 2))), mx = pz.x + (g.x1 + g.x2) / 2, my = pz.y + (g.y1 + g.y2) / 2; await t.mouse.move(mx, my); await t.mouse.down(); await t.mouse.move(mx - 40, my + 30, { steps: 8 }); await t.mouse.up(); await t.waitForTimeout(400);
      const mv = await t.evaluate(() => ctDraw().list[2]);
      // a move goes through pixels (BT.drawMove), so it keeps the shape on screen: across a stretch with no candles (the 21:00 UTC
      // daily break, a weekend) the two corners move by different times. Equal times are required only when no gap lies between.
      const gapBetween = await t.evaluate(([a, b]) => window.ctGap(a, b), [Math.min(mv.t1, dp.d.t1), Math.max(mv.t2, dp.d.t2)]);
      check('moving that box by its body on the pane moves both points by the same time and price, the drawing keeps its moment', mv.t1 < dp.d.t1 && mv.t2 < dp.d.t2 && (mv.t1 - dp.d.t1 === mv.t2 - dp.d.t2 || gapBetween) && mv.p1 < dp.d.p1 && Math.abs((mv.p1 - dp.d.p1) - (mv.p2 - dp.d.p2)) < 0.02 && mv.at === dp.d.at && mv.editedAt > 0, JSON.stringify([dp.d, mv])); }
    // Delete on the pane's selection removes it from every chart
    await t.keyboard.press('Delete'); await t.waitForTimeout(300); const dl = await t.evaluate(() => ({ n: ctDraw().list.length, p: ctSplit().panes.map((P) => P.draw.length) }));
    check('Delete removes the drawing selected on the pane from every chart', dl.n === 2 && dl.p.every((x) => x === 2), JSON.stringify(dl));
    check('nothing here changed the account (positions, orders, closed trades)', (await t.evaluate(() => JSON.stringify(window.ctAcct().acct))) === acct0);
    // the replay goes on: the panes follow the first chart's scroll, and no pane shows a candle past the moment
    await t.evaluate(() => { const b2 = document.querySelector('[data-xsync]'); return b2 && b2.getAttribute('aria-pressed'); });
    for (let i = 0; i < 6; i++) await t.keyboard.press('ArrowRight'); await t.waitForTimeout(500);
    const s5 = await t.evaluate(() => ctSplit());
    check('after the replay steps on, the panes still show the first chart\'s window and no candle past the moment', same(s5) && s5.panes.every((P) => P.last && P.last.time + P.sec <= s5.mom), JSON.stringify({ r: s5.range, p: s5.panes.map((P) => [P.range, P.last && P.last.time + P.sec, s5.mom]) }));
    // Sync off (Layout menu): a pan of the first chart leaves the panes where they are; remembered on the device
    await t.click('#splitdd summary'); await t.click('#splitdd [data-xsync]'); await t.keyboard.press('Escape'); await t.evaluate(() => { const d = document.getElementById('splitdd'); if (d) d.open = false; });
    const s6 = await t.evaluate(() => ctSplit()); const dr6 = await t.evaluate(() => JSON.stringify(ctDraw().list)); await t.mouse.move(ch.x + ch.w * 0.15, ch.y + ch.h * 0.85); await t.mouse.down(); await t.mouse.move(ch.x + ch.w * 0.45, ch.y + ch.h * 0.85, { steps: 10 }); await t.mouse.up(); await t.waitForTimeout(400);   // clear of the drawings
    check('the pan below the drawings moved none of them', (await t.evaluate(() => JSON.stringify(ctDraw().list))) === dr6);
    const s7 = await t.evaluate(() => ({ s: ctSplit(), ls: localStorage.getItem('btLab:splitSync') }));
    check('Sync charts off: the first chart moves alone, the panes stay; the choice is remembered', s7.s.sync === false && s7.ls === '0' && s7.s.range.to < s6.range.to - 900 && s7.s.panes.every((P, i) => near(P.range, s6.panes[i].range, 60)), JSON.stringify({ ls: s7.ls, r6: s6.range, r7: s7.s.range }));
    await t.click('#splitdd summary'); await t.click('#splitdd [data-xsync]'); await t.evaluate(() => { const d = document.getElementById('splitdd'); if (d) d.open = false; }); await t.waitForTimeout(400);
    check('Sync on again: the panes come back to the first chart\'s window', same(await t.evaluate(() => ctSplit())));
    await cx.close(); }
  check('no page errors', errs.length === 0, errs.join(' | '));
  await b.close();
  for (const r of R) console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name}${r.ok ? '' : '  ← ' + r.info}`);
  console.log(`\n${R.filter((r) => r.ok).length} / ${R.length} passed`);
  if (NET.length) console.log(`${process.env.GITHUB_ACTIONS ? '::warning::' : 'NOTE: '}ChronosTrade audit: ${NET.length} candle request(s) to ${MD_ORIGIN} failed after three tries (${[...new Set(NET)].slice(0, 3).join(', ')}): failures above may be the network, not the page`);
  if (R.some((r) => !r.ok)) process.exitCode = 1; // CI (.github/workflows/ci.yml) fails on any FAIL
})().catch((e) => { for (const r of R) console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name}${r.ok ? '' : '  ← ' + r.info}`); console.error('ABORTED:', e.message.split('\n')[0]); if (NET.length) console.error(`${NET.length} candle request(s) failed after three tries: ${[...new Set(NET)].slice(0, 3).join(', ')}`); process.exit(1); });
