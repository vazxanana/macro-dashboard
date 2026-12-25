// ─── ICT desk (owner, 6 Nov 2026): a SEPARATE edge from the Mosha council. Reads council-data ict/ (written by
// ict/tracker.mjs) and keeps the desk user's own reviews and taken trades (ictDesk in localStorage, ict/desk.json on
// GitHub with the msGhTok token). Fred is the main reviewer and trader; the owner sees the same desk.
(function () {
  if (!document.getElementById('v-ict')) return;
  const ROOT = window.MS_CDATA + 'ict/';
  const GH = { repo: 'vazxanana/macro-dashboard', path: 'ict/desk.json', branch: 'council-data' };
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const who = window.MS_WHO === 'owner' ? 'Owner' : window.MS_WHO || 'Guest';
  const DEC = { nq: 2, es: 2, ym: 0, rty: 1, gc: 1 };
  // owner (7 Nov): EUR/USD and GBP/USD left the desk, and grade F signals are not shown (older records are filtered here too)
  const KEEP = (x) => x && DEC[x.market] != null && !(x.grade && x.grade.letter === 'F');
  const fx = (v, k) => (v == null || !isFinite(v) ? '—' : (+v).toLocaleString('en-US', { minimumFractionDigits: DEC[k] ?? 2, maximumFractionDigits: DEC[k] ?? 2 }));
  const fR = (r) => (r == null ? '—' : `${+Math.abs(r).toFixed(2) ? (r > 0 ? '+' : '−') : ''}${Math.abs(r).toFixed(2)}R`);
  const cls = (r) => (r > 0 ? 'pos' : r < 0 ? 'neg' : '');
  const ICT = window.MS_ICT;   // script#ms-ict-lib: New York times, floating R, time left, edge statistics (tests/ict-desk.test.mjs)
  const tm = (t) => ICT.nyTime(t);   // New York time (9 Nov): before, the browser's own zone, while the clock, the sessions and the kill zones are New York
  const fRn = (r) => (r == null || !isFinite(r) ? '—' : fR(r));
  const grL = (x) => (x.grade && x.grade.letter) || '—';
  const sideChip = (x) => `<span class="ms-chip ${x.side === 'sell' ? 'ms-chip-sell' : 'ms-chip-buy'}">${x.side === 'sell' ? 'SELL' : 'BUY'}</span>`;
  const sizePill = (x) => (x.size != null && x.size !== 1 ? ` <span class="ict-pill" title="Position size: 1.5x with 2R+ room to the draw on liquidity, 0.5x without (skill §27); tight stops x0.5 (skill §25)">${esc(x.size)}× size</span>` : '');
  const ago = (t) => { const m = Math.round((Date.now() / 1000 - t) / 60); return m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} d ago`; };
  const gcls = (l) => (/^A/.test(l) ? 'ga' : /^B/.test(l) ? 'gb' : 'gc');
  const TAGS = [['sweep', 'Clean sweep'], ['fvg', 'Obvious FVG'], ['dol', 'Clear DOL'], ['bias', 'With HTF bias'], ['pd', 'Right side of P/D'], ['time', 'Good time'], ['against', 'Against bias'], ['chop', 'Consolidation'], ['news', 'News'], ['late', 'Late entry'], ['nodol', 'No target liquidity'],
    // sponsorship-checklist tags (skill §28, 7 Nov): Fred's chart judgement, recorded so it can be tested on real trades
    ['opens', 'Beyond 00:00 & 08:30 opens'], ['induce', 'Inducement into the level'], ['smt', 'SMT (NQ/ES/YM)'], ['cisd', 'CISD body close'], ['disp', 'Displacement + FVG'], ['reh', 'REH/REL as target'], ['eqwin', '09:00-10:30 window'], ['htffvg', 'Stops run into a D1/H4 FVG']];
  const S = { trades: [], replay: [], replayInfo: null, snap: null, bars: {}, desk: { reviews: {} }, f: { m: '', s: '', d: '', se: '', g: '' }, cur: null, tf: 'h1', src: 'both', cal: null, calDay: null };
  const RO = !!document.documentElement.dataset.ictRo;   // read-only desk (Orlando)
  try { S.src = localStorage.getItem('ictSrc') || 'both'; } catch (e) {}
  S.flt = 'a'; try { S.flt = localStorage.getItem('ictFlt') || 'a'; } catch (e) {}
  const isA = (x) => (x.aset != null ? x.aset : !!(x.feat && x.feat.bias === 'against' && x.grade && x.grade.total >= 7 && (x.feat.atrR == null || x.feat.atrR >= 0.3)));   // A-setup: against the daily bias, grade >= 7 (research 6 Nov)
  // clusters (research 6 Nov, skill §16): A-setups on different indices, same side, within 3 h of the cluster's first signal are one
  // bet; the pick is the highest grade (then the strongest body, then the first). Computed on the page for live and replay alike.
  const isAP = (x) => (x.aplus != null ? x.aplus : isA(x) && x.feat.body >= 0.6 && x.feat.session !== 'NY PM');   // A+ tier (skill §17)
  const PICK = new Map();
  function markClusters(L) {
    PICK.clear(); const A = L.filter(isA).sort((a, b) => a.signalAt - b.signalAt), cl = [];
    const IDX = new Set(['nq', 'es', 'ym', 'rty']);   // clusters are the four indices only; gold and FX are their own bets (skill §26)
    for (const x of A) { const c = cl[cl.length - 1]; if (c && IDX.has(x.market) && IDX.has(c[0].market) && c[0].side === x.side && x.signalAt - c[0].signalAt <= 3 * 3600 && !c.some((y) => y.market === x.market)) c.push(x); else cl.push([x]); }
    for (const c of cl) { const best = c.slice().sort((a, b) => (((b.grade || {}).total || 0) - ((a.grade || {}).total || 0)) || (((b.feat || {}).body || 0) - ((a.feat || {}).body || 0)) || (a.signalAt - b.signalAt))[0]; for (const x of c) PICK.set(x.id, { pick: x === best, n: c.length }); }
  }
  // audit (7 Nov): in Both, a signal the live tracker took is not counted again from the replay (same market, side and candle)
  const all = () => { const lv = new Set(S.trades.map((x) => x.id)); const L = S.src === 'live' ? S.trades : S.src === 'replay' ? S.replay : S.trades.concat(S.replay.filter((x) => !lv.has(String(x.id).replace(/-r$/, '')))); markClusters(L);
    return L.filter((x) => S.flt === 'all' || (S.flt === 'ap' ? isAP(x) : isA(x) && (S.flt !== 'pick' || (PICK.get(x.id) || {}).pick))); };
  const clTag = (x) => { const c = PICK.get(x.id); return c && c.n > 1 ? (c.pick ? ` <span class="ict-a" title="Best of ${c.n} same-side setups within 3 h">★ pick of ${c.n}</span>` : ` <span class="ict-pill" title="Another index in this cluster has the higher grade">cluster of ${c.n}</span>`) : ''; };
  try { S.desk = JSON.parse(localStorage.getItem('ictDesk') || 'null') || S.desk; } catch (e) {}
  const saveLocal = () => { try { localStorage.setItem('ictDesk', JSON.stringify(S.desk)); } catch (e) {} };
  const tok = () => { try { return localStorage.getItem('msGhTok') || ''; } catch (e) { return ''; } };
  // window.msData (11 Nov): one request per file; the desk's own files are always read again, the replay record (written once a day,
  // 2 MB) is reused for ten minutes and shared with the scoreboard and the week report
  const get = (f) => window.msData.json('ict/' + f, f === 'replay.json' ? null : { fresh: 0 });
  const mergeDesk = (remote) => { for (const [id, r] of Object.entries((remote && remote.reviews) || {})) { const l = S.desk.reviews[id]; if (!l || (r.at || 0) > (l.at || 0)) S.desk.reviews[id] = r; } };

  async function load() {
    const [t, s, b, d, r, sh] = await Promise.all([get('trades.json'), get('snapshot.json'), get('bars.json'), get('desk.json'), get('replay.json'), get('shadow.json')]);
    if (Array.isArray(t)) S.trades = t.map(ICT.norm).filter(KEEP); if (s && s.at) S.snap = s; if (b) S.bars = b; if (d) { mergeDesk(d); saveLocal(); }
    if (r && r.trades) { S.replay = r.trades.map(ICT.norm).filter(KEEP).map((x) => (x.status === 'open' && x.stopNow != null ? Object.assign(x, { stop0: x.stop0 ?? x.stop, stop: x.stopNow }) : x)); S.replayInfo = r; }
    BYID.clear(); for (const x of S.trades.concat(S.replay)) BYID.set(x.id, x);
    S.dip = sh && Array.isArray(sh.trades) ? sh : null; S.dipReplay = r && Array.isArray(r.shadow) ? r.shadow.map(ICT.norm).filter(KEEP) : null;   // candidate 'dip' rule, paper comparison only
    S.vars = sh && sh.variants ? sh.variants : null; S.varsReplay = r && r.shadowByVariant ? r.shadowByVariant : null;   // 'nofri' / 'h1opp' A-rule variants, paper comparison only
    window.renderIct();
  }
  // floating R per unit from the snapshot price (null without a price: never a fake loss); liveRs is x size, as closed R is booked.
  // A cash-index replay record (x.cash) has no futures price to read.
  // An unresolved REPLAY record is never marked against a newer price (11 Nov, Fred's audit: an ES replay short whose history had
  // ended kept being compared with new prices and read -5.22R). It shows the R at the close of the last candle the replay
  // processed (`markR`, `through`), and says that an update is pending.
  const pxOf = (x) => { if (x.replay) return x.status === 'open' && x.markPx != null ? x.markPx : null; const m = S.snap && S.snap.markets && S.snap.markets[x.market]; return m ? m.price : null; };
  const liveR = (x) => (x.replay ? ICT.markR(x) : x.cash ? null : ICT.liveR(x, pxOf(x))), liveRs = (x) => { if (!x.replay) return x.cash ? null : ICT.liveRs(x, pxOf(x)); const r = ICT.markR(x); return r == null ? null : r * (x.size || 1); };
  const rpThrough = (x) => (x.through ? `Replay through ${ICT.nyTime(x.through, true)} ET` : S.replayInfo && S.replayInfo.at ? `Replay as of its run ${ICT.nyTime(Date.parse(S.replayInfo.at) / 1000, true)} ET` : 'Replay') + ' · update pending';
  const myRev = (x) => S.desk.reviews[x.id];
  // the two executions of one signal (live <id>, replay <id>-r): each keeps its own fill, status and review, and opens by its exact id
  const BYID = new Map(), twin = (x) => BYID.get(ICT.twinId(x.id)) || null;
  const exState = (y) => (y.closed ? 'closed' : y.replay ? 'update pending' : 'open');
  const exRev = (y) => { const rv = S.desk.reviews[y.id]; if (!rv) return { t: 'unreviewed', check: false }; const o = ICT.reviewExec(y.id, rv, y, twin(y)); return { t: `reviewed${rv.grade ? ' ' + rv.grade : ''}`, check: o.check }; };
  const exBtn = (y, cur) => { const r = exRev(y); return `<button type="button" class="ict-ex-b${cur ? ' on' : ''}" data-id="${esc(y.id)}"${r.t !== 'unreviewed' ? ' data-rv="1"' : ''}${cur ? ' aria-current="true"' : ''} title="${esc(`${y.replay ? 'Replay' : 'Live'} execution ${y.id}: fill ${fx(y.entry, y.market)} · ${exState(y)} · ${r.t}`)}"><b>${y.replay ? 'Replay' : 'Live'}</b><span class="ict-ex-d"> · ${esc(fx(y.entry, y.market))} · ${exState(y)} · ${esc(r.t)}</span>${r.check ? ' <span class="ict-ex-ck" title="This note\'s fill is nearer the other execution\'s entry: check which execution it belongs to">check</span>' : ''}</button>`; };
  const execs = (x, cur) => { const o = twin(x); if (!o) return ''; const lv = x.replay ? o : x, rp = x.replay ? x : o; return `<span class="ict-ex" role="group" aria-label="Executions of this signal">${exBtn(lv, cur && cur === lv.id)}${exBtn(rp, cur && cur === rp.id)}</span>`; };

  // setup tier of a record: A+ / A-setup / Other (the desk's filters, skill §14 / §17)
  const tier = (x) => (isAP(x) ? 'A+' : isA(x) ? 'A-setup' : 'Other');
  const tierPill = (x) => (isAP(x) ? ' <span class="ict-a" title="A+: A-setup with a strong inversion body, not the NY afternoon">A+ setup</span>' : isA(x) ? ' <span class="ict-a" title="A-setup: against the daily bias, grade B+ or better, stop 0.3-0.75x the daily ATR">A-setup</span>' : '');
  const lvl = (k, v, sub, c) => `<div${c ? ` class="${c}"` : ''}><dt>${k}</dt><dd>${v}${sub ? ` <small>${sub}</small>` : ''}</dd></div>`;
  // the stop as it stands: first stop, break-even (index futures from +1.5R, skill §32) or trailing (from +2R, skill §15)
  const stopState = (x) => (x.trailMoved ? 'trailing' : x.beMoved || (x.stop != null && x.stop === x.entry) ? 'break-even' : x.stop0 != null && x.stop !== x.stop0 ? 'moved' : 'first stop');
  const stopR = (x) => (x.stop != null && x.entry != null && x.r0 > 0 ? ((x.side === 'buy' ? 1 : -1) * (x.stop - x.entry)) / x.r0 : null);
  const leftTxt = (x) => { const L = ICT.holdLeft(x, ((S.bars[x.market] || {}).h1) || [], Date.now() / 1000); if (!L) return ['—', '']; if (!L.left) return ['due', 'time exit at the next tracker run'];
    return [`${L.left} H1`, L.endAt ? `ends ~${ICT.nyTime(L.endAt, true)} ET` : '', `${L.held} of ${ICT.HOLD} H1 candles held; out at the close of the ${ICT.HOLD}th (trading hours, CME holidays not counted)`]; };
  // live-trade card: R now (as booked, x size), a -1R..+3R track with the stop, best and price, then the levels and time left
  function openCard(x) {
    const r = liveR(x), rs = liveRs(x), sR = stopR(x), best = typeof x.mfe === 'number' ? x.mfe : null, hi = Math.max(3, Math.ceil((best || 0) + 0.5)), lo = -1;
    const pc = (v) => Math.max(0, Math.min(100, ((v - lo) / (hi - lo)) * 100)).toFixed(1), z = pc(0);
    const fill = r == null ? '' : `<i class="f ${r >= 0 ? 'up' : 'dn'}" style="left:${r >= 0 ? z : pc(r)}%;width:${Math.abs(pc(r) - z).toFixed(1)}%"></i>`;
    const [lt, ls, lh] = leftTxt(x), st = stopState(x);
    return `<li data-id="${esc(x.id)}" tabindex="0" aria-label="${esc(`${x.side} ${x.short}, ${x.replay ? `${r == null ? 'not processed yet' : fR(rs)}, ${rpThrough(x)}` : `${r == null ? 'no live price' : fR(rs)} now, open`}, view the chart`)}">`
      + `<div class="r1">${sideChip(x)}<b class="mk">${esc(x.short)}</b> <span class="ict-g ${gcls(grL(x))}">${esc(grL(x))}</span>${tierPill(x)}${sizePill(x)}${clTag(x)}${x.feat.session ? ` <span class="ict-pill">${esc(x.feat.session)}</span>` : ''}${x.replay ? ' <span class="ict-pill ict-rp" title="Still open in the replay of the rules over history; the live tracker holds no trade on it">replay</span>' : ''}`
      + `<span class="live ${cls(rs)}">${r == null ? `<small>${x.replay ? 'not processed yet' : 'no price'}</small>` : fR(rs)}${r != null && x.size != null && x.size !== 1 ? `<small>${fR(r)} a unit</small>` : ''}</span></div>`
      + (x.replay ? `<p class="ict-thru">${esc(rpThrough(x))}. R is at that candle's close, not at today's price.</p>` : '')
      + `<div class="ict-trk" aria-hidden="true">${fill}<span class="tk z" style="left:${z}%"></span><span class="tk" style="left:${pc(2)}%"></span>${sR != null ? `<span class="sp" style="left:${pc(sR)}%" title="Stop ${fRn(sR)}"></span>` : ''}${best != null ? `<span class="bs" style="left:${pc(best)}%" title="Best ${fRn(best)}"></span>` : ''}${r != null ? `<span class="nw ${r >= 0 ? 'up' : 'dn'}" style="left:${pc(r)}%"></span>` : ''}</div>`
      + `<div class="ict-trk-l" aria-hidden="true"><span style="left:0">−1R stop</span><span style="left:${z}%">0</span><span style="left:${pc(2)}%">+2R</span></div>`
      + `<dl class="ict-lv">${lvl('Entry', fx(x.entry, x.market))}${lvl('Stop', fx(x.stop, x.market), `${st}${sR != null && st !== 'first stop' ? ` ${fRn(sR)}` : ''}`, st === 'first stop' ? '' : 'mv')}${lvl(x.replay ? 'At cut-off' : 'Now', fx(pxOf(x), x.market), r == null ? (x.replay ? 'not processed' : 'no price') : '')}`
      + `${lvl('Best', fRn(best), x.replay ? 'at the replay run' : best != null && best >= 2 ? 'trail on' : best != null && x.be && best >= x.be ? 'BE on' : '')}${x.dol != null ? lvl('DOL', fx(x.dol, x.market)) : lvl('2R', fx(x.t2, x.market))}${lvl('Time left', `<span title="${esc(lh || '')}">${lt}</span>`, ls)}</dl></li>`;
  }
  // a breakdown table: n, win rate, R a signal (bar), total; rows under 20 closed signals are faded (small samples mislead)
  const MIN_N = 20;
  function brTable(name, rows, fk, mx) {
    return `<table><caption>${esc(name)}</caption><thead><tr><th></th><th class="n">n</th><th class="n">Win</th><th class="n">R / signal</th><th class="n">Total</th></tr></thead><tbody>${rows.map(({ k, s, v }) => {
      const go = fk && v != null ? ` data-fk="${fk}" data-fv="${esc(v)}" tabindex="0" title="Show these signals in the list below"` : '';
      return `<tr class="${s.n < MIN_N ? 'few' : ''}${go ? ' go' : ''}"${go}><td>${esc(k)}${s.n < MIN_N ? ' <small class="ict-few" title="Fewer than 20 closed signals: not enough to judge">few</small>' : ''}</td><td class="n">${s.n}</td><td class="n">${Math.round(100 * s.wr)}%</td><td class="n ${cls(s.exp)}">${fR(s.exp)}<i class="bar" style="width:${Math.round((Math.abs(s.exp) / mx) * 40)}px;background:${s.exp >= 0 ? 'var(--ict-up)' : 'var(--ict-dn)'}"></i></td><td class="n ${cls(s.tot)}">${fR(s.tot)}</td></tr>`; }).join('')}</tbody></table>`;
  }

  function render() {
    if ($('v-ict').hidden) return;
    const T = all().slice().sort((a, b) => b.opened - a.opened), C = T.filter((x) => x.closed), O = T.filter((x) => x.status === 'open'), snap = S.snap;
    const OL = O.filter((x) => !x.replay), OR = O.filter((x) => x.replay);
    $('ict-me').innerHTML = `Desk of <b>${esc(who)}</b>${RO ? ' · read-only' : window.MS_WHO && document.documentElement.dataset.role !== 'owner' ? ' · main reviewer and trader' : ''}`;
    $('ict-src').querySelectorAll('button').forEach((b) => { const on = b.dataset.s === S.src; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
    $('ict-flt').querySelectorAll('button').forEach((b) => { const on = b.dataset.f === S.flt; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
    renderCal(T);
    const switched = snap ? Object.entries(snap.markets || {}).filter(([, m]) => m && m.switched).map(([k]) => k.toUpperCase()) : [];
    const age = snap && Date.parse(snap.at) ? (Date.now() - Date.parse(snap.at)) / 60000 : null;
    const dW = (d) => { const t = Date.parse(d + 'T12:00:00Z'); return isFinite(t) ? new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }) : d; };
    $('ict-run').innerHTML = snap ? `<span class="${age != null && age > 45 ? 'ict-stale' : ''}">Tracker checked ${age == null ? 'at an unknown time' : ago(Date.parse(snap.at) / 1000)}</span>${Object.keys(snap.errors || {}).length ? ` · feed issue: ${esc(Object.keys(snap.errors).join(', ').toUpperCase())}` : ''}${switched.length ? ` · contract switch on ${switched.join(', ')}: open trades' levels moved by the spread` : ''}.${S.replayInfo ? ` Replay since ${esc(dW(S.replayInfo.from))}${Object.values(S.replayInfo.recordFrom || {}).filter((v) => v && v.from > S.replayInfo.from).map((v) => ` (${esc(v.label)} from ${esc(dW(v.from))}, where its candles start)`).join('')}: ${S.replay.length} signals.` : ''} Times are New York (ET).` : 'The tracker\'s record could not be loaded. The page keeps trying.';
    // markets
    const mk = (snap && snap.markets) || {};
    $('ict-mkts').innerHTML = ['nq', 'es', 'ym', 'rty', 'gc'].map((k) => { const m = mk[k], o = OL.find((x) => x.market === k);
      return `<div class="ict-m${o ? ' live' : ''}" role="listitem"><div class="k">${m ? esc(m.short) : k.toUpperCase()} <small>${m ? esc(m.label) : ''}</small></div><div class="px">${m ? fx(m.price, k) : '—'}</div>`
        + `<div class="sub">${o ? `<b class="${o.side === 'buy' ? 'pos' : 'neg'}">${o.side.toUpperCase()}</b> open · ${fRn(liveRs(o))}` : m && m.lastSignal ? `Last ${esc(m.lastSignal.side)} ${esc(m.lastSignal.grade || '')} · ${ago(m.lastSignal.at)}` : 'No signal yet'}</div>`
        + `<div class="sub">PDH ${m ? fx(m.pdh, k) : '—'} · PDL ${m ? fx(m.pdl, k) : '—'}</div>`
        // futures rolls (#578, ict/tracker.mjs rollAdjust / contractShift): the daily candles behind the 50-day bias are back-adjusted
        // for contract switches when the cash index answers; a switch seen this run moved every open trade's levels by the spread
        + (m && m.switched ? `<div class="sub roll" title="The CNBC feed moved to the next contract this run; open trades' levels were moved by the calendar spread so the new contract's candles are judged on their own scale">Contract switch: levels moved ${m.switched.by > 0 ? '+' : ''}${fx(m.switched.by, k)}</div>`
          : m && m.d1Roll ? `<div class="sub roll" title="The daily candles behind the 50-day bias are back-adjusted for the futures roll (the calendar spread at the last contract switch)">Daily roll-adjusted · last switch ${esc(String(m.d1Roll.day || '').slice(5))} (${m.d1Roll.spread > 0 ? '+' : ''}${fx(m.d1Roll.spread, k)})</div>` : '')
        + `</div>`; }).join('');
    // edge summary (9 Nov): R, win rate, expectancy, profit factor, drawdown of the closed signals in this view
    const st = ICT.stats(C), R2 = C.reduce((s, x) => s + ((x.R2 ?? x.R) || 0), 0);
    const fl = OL.reduce((s, x) => s + (liveRs(x) || 0), 0), flN = OL.filter((x) => liveRs(x) != null).length, mine = T.filter((x) => (myRev(x) || {}).act === 'taken'), rev = C.filter((x) => myRev(x) && myRev(x).text).length;
    const cell = (k, v, sub, c, tip) => `<div${tip ? ` title="${esc(tip)}"` : ''}><span>${k}</span><b class="${c || ''}">${v}</b><small>${sub}</small></div>`;
    $('ict-kpi').innerHTML = cell('Total', fR(st.tot), `${st.n} closed · ${T.length - C.length} open`, cls(st.tot))
      + cell('Expectancy', fRn(st.exp), st.n ? `a signal · avg win ${fRn(st.avgW)}, loss ${fRn(st.avgL)}` : 'no closed yet', cls(st.exp), 'Average R per closed signal, sized as booked')
      + cell('Win rate', st.n ? Math.round(100 * st.wr) + '%' : '—', `${st.w} won · ${st.l} lost${st.be ? ` · ${st.be} flat` : ''}${st.nearFlat ? ` · ${st.nearFlat} near-flat` : ''}`, '', `Booked outcome: the sign of each closed signal's stored R a unit. Near-flat = within ±${ICT.NEAR_FLAT}R a unit, a research label that does not change the outcome. Unresolved replay records are not counted.`)
      + cell('Profit factor', st.pf == null ? '—' : st.pf === Infinity ? '∞' : st.pf.toFixed(2), 'won R ÷ lost R', st.pf != null ? (st.pf >= 1 ? 'pos' : 'neg') : '')
      + cell('Max drawdown', st.n ? fR(-st.dd) : '—', 'peak to trough, in close order', st.dd ? 'neg' : '')
      + cell('Fixed 2R', fR(R2), st.n ? `${fR(R2 / st.n)} a signal` : '—', cls(R2), 'The same signals with a fixed 2R target instead of the trail')
      + cell('Floating', flN ? fR(fl) : '—', `${OL.length} live open${OR.length ? ` · ${OR.length} replay not counted` : ''}`, cls(fl))
      + cell('Reviewed', `${rev}/${st.n}`, `${mine.length} taken by ${esc(who)}`);
    // open now: live trades first, then trades still open in the replay (not live, labelled)
    { const L0 = T[0], ans = $('ict-ans');   // the answer first (16 Nov 2026 redesign): what is open now and the latest signal, from the lists above
      if (ans) ans.textContent = (OL.length ? `${OL.length} live ${OL.length === 1 ? 'trade' : 'trades'} open now` : 'No live trade open now') + (L0 ? `. Latest signal: ${L0.short} ${L0.side}, grade ${grL(L0)}, ${tm(L0.signalAt)} ET${L0.replay ? ' (replay)' : ''}.` : '. No signal in this view yet.'); }
    $('ict-open-n').textContent = O.length ? `${OL.length} live${OR.length ? ` · ${OR.length} replay` : ''}` : '';
    $('ict-open').innerHTML = (OL.length ? OL.map(openCard).join('') : `<li class="empty">No live trade open. The tracker checks NQ, ES, YM, RTY and gold every 15 minutes${S.flt !== 'all' ? ' (this view shows ' + ({ ap: 'A+ only', a: 'A-setups', pick: 'one per cluster' })[S.flt] + ')' : ''}.</li>`)
      + (OR.length ? `<li class="sep" aria-hidden="true">Still open in the replay · not live trades</li>${OR.map(openCard).join('')}` : '');
    // equity (the model and fixed 2R)
    const Cs = C.slice().sort((a, b) => a.closed - b.closed), pts = (f) => { let e = 0; return [0].concat(Cs.map((x) => (e += f(x) || 0))); };
    const A = pts((x) => x.R), B = pts((x) => x.R2 ?? x.R), allv = A.concat(B), lo = Math.min(0, ...allv), hi = Math.max(1, ...allv), W = 600, Hh = 180;
    const path = (P) => P.map((v, i) => `${i ? 'L' : 'M'}${((i / Math.max(1, P.length - 1)) * W).toFixed(1)},${(Hh - 8 - ((v - lo) / (hi - lo || 1)) * (Hh - 16)).toFixed(1)}`).join('');
    const y0 = (Hh - 8 - ((0 - lo) / (hi - lo || 1)) * (Hh - 16)).toFixed(1);
    $('ict-eq-d').textContent = Cs.length ? `${tm(Cs[0].closed).replace(/ \d\d:\d\d$/, '')} → ${tm(Cs[Cs.length - 1].closed).replace(/ \d\d:\d\d$/, '')}` : '';
    $('ict-eq').innerHTML = Cs.length ? `<svg viewBox="0 0 ${W} ${Hh}" preserveAspectRatio="none" role="img" aria-label="Equity: ${fR(st.tot)} with the model's exit, ${fR(R2)} with a fixed 2R, over ${Cs.length} closed signals"><line x1="0" x2="${W}" y1="${y0}" y2="${y0}" stroke="var(--line-strong)" stroke-dasharray="3 4"/><path d="${path(B)}" fill="none" stroke="#6f8fd6" stroke-width="2" vector-effect="non-scaling-stroke"/><path d="${path(A)}" fill="none" stroke="var(--gold)" stroke-width="2" vector-effect="non-scaling-stroke"/></svg>`
      : '<p class="ms-note">The curve starts with the first closed signal.</p>';
    // what works: closed signals split by setup tier, market, session, grade and each ICT feature; tap a row to list its signals
    const groups = [['Setup', tier, 'tier'], ['Market', (x) => x.short, '', 'm', (k, L) => L[0].market], ['Session', (x) => x.feat.session, 'session', 'se'], ['Grade', (x) => x.grade.letter, 'grade', 'g'], ['Side', (x) => x.side, '', 'd'],
      ['Daily bias', (x) => x.feat.bias], ['Premium / discount', (x) => x.feat.zone],
      ['Prev-day high/low swept', (x) => (x.feat.pdSweep == null ? 'n/a' : x.feat.pdSweep ? 'yes' : 'no')], ['Sweep into a D1/H4 FVG', (x) => (x.feat.htfFvg === undefined ? 'n/a' : x.feat.htfFvg || 'no')], ['Daily candle closure', (x) => (x.feat.cc === undefined ? 'n/a' : x.feat.cc > 0 ? 'agrees' : x.feat.cc < 0 ? 'against' : 'neutral')], ['Valid (internal level untouched)', (x) => (x.valid == null ? 'n/a' : x.valid ? 'yes' : 'no')], ['My review', (x) => (myRev(x) && myRev(x).grade) || 'not graded']];
    const G = groups.map(([name, f, order, fk, fv]) => [name, ICT.groupBy(C, f, order).map((r) => ({ ...r, v: fk ? (fv ? fv(r.k, r.L) : r.k) : null })), fk]);
    const mx = Math.max(0.5, ...G.flatMap(([, rows]) => rows.map((r) => Math.abs(r.s.exp || 0))));
    $('ict-break').innerHTML = C.length ? G.filter(([name, rows]) => name !== 'Setup' || rows.length > 1).map(([name, rows, fk]) => brTable(name, rows, fk, mx)).join('')
      : '<p class="ms-note">Each closed signal is split by market, side, grade, session, daily bias, premium/discount, previous-day sweep, validity and your own grade, so the desk shows which ICT filter earns its keep. Small samples mislead: wait for 30+ signals per row.</p>';
    // signal list with filters (market, side, session, grade, status)
    const f = S.f, L = T.filter((x) => (!f.m || x.market === f.m) && (!f.d || x.side === f.d) && (!f.se || (x.feat.session || 'n/a') === f.se) && (!f.g || (x.grade.letter || 'n/a') === f.g)
      && (!f.s || (f.s === 'open' ? x.status === 'open' : f.s === 'closed' ? !!x.closed : f.s === 'todo' ? x.closed && !(myRev(x) && myRev(x).at) : (myRev(x) || {}).act === 'taken')));
    const opts = (id, vals, cur, allTxt) => { const el = $(id); if (!el) return; const v = [...new Set(vals.filter(Boolean))]; if (cur && !v.includes(cur)) v.push(cur);
      el.innerHTML = `<option value="">${allTxt}</option>` + v.map((k) => `<option value="${esc(k)}"${k === cur ? ' selected' : ''}>${esc(k)}</option>`).join(''); };
    opts('ict-f-se', ICT.ORDER.session.filter((k) => T.some((x) => (x.feat.session || 'n/a') === k)).concat(T.map((x) => x.feat.session).filter((k) => k && !ICT.ORDER.session.includes(k))), f.se, 'All sessions');
    opts('ict-f-g', ICT.ORDER.grade.filter((k) => T.some((x) => (x.grade.letter || 'n/a') === k)), f.g, 'All grades');
    $('ict-f-m').value = f.m; $('ict-f-d').value = f.d; $('ict-f-s').value = f.s;
    const any = f.m || f.d || f.se || f.g || f.s, sL = ICT.stats(L.filter((x) => x.closed));
    $('ict-f-n').innerHTML = `${L.length === T.length ? `${T.length} signals` : `${L.length} of ${T.length} signals`}${sL.n ? ` · <b class="${cls(sL.tot)}">${fR(sL.tot)}</b> over ${sL.n} closed, ${Math.round(100 * sL.wr)}% won` : ''}`;
    $('ict-f-x').hidden = !any;
    // 40 rows at first (23 Dec 2026): 283 of them made the page heavy enough to stop answering for seconds while it loaded
    const cap = S.all ? 300 : 40;
    $('ict-body').innerHTML = L.length ? L.slice(0, cap).map((x) => { const rv = myRev(x), r = x.closed ? x.R : liveRs(x);
      return `<tr data-id="${esc(x.id)}" tabindex="0"${x.replay ? ' class="rp"' : ''}><td>${tm(x.signalAt)}</td><td><b>${esc(x.short)}</b></td><td>${sideChip(x)}</td><td><span class="ict-g ${gcls(grL(x))}">${esc(grL(x))}</span>${sizePill(x)}${isA(x) ? ' <span class="ict-a" title="A-setup: against the daily bias, grade B+ or better">' + (isAP(x) ? 'A+' : 'A') + '</span>' : ''}${clTag(x)}</td><td>${esc(x.feat.session || '—')}</td><td>${esc(x.feat.bias || '—')}</td><td>${esc(x.feat.zone || '—')}</td>`
        + `<td class="n">${fx(x.entry, x.market)}</td><td class="n">${fx(x.stop, x.market)}</td><td class="n">${x.t1 != null ? fx(x.t1, x.market) : 'trail'}</td><td class="${cls(r)}">${x.closed ? `${ICT.outcome(x) === 'win' ? 'Win' : ICT.outcome(x) === 'loss' ? 'Loss' : 'Flat'} ${fRn(r)}${x.exit === 'time' ? ' <small>time</small>' : x.exit === 'trail' ? ' <small>trail</small>' : x.exit === 'breakeven' ? ' <small>BE</small>' : ''}${x.replay ? ' <span class="ict-pill">replay</span>' : ''}` : x.replay ? `<span title="${esc(rpThrough(x))}">Pending ${fRn(r)}</span> <span class="ict-pill">replay</span>` : `Open ${fRn(r)}`}${execs(x)}</td>`
        + `<td>${rv ? `${rv.act ? `<span class="ict-pill">${esc(rv.act)}</span> ` : ''}${rv.grade ? `<span class="ict-g ${gcls(rv.grade)}">${esc(rv.grade)}</span>` : ''}${rv.text ? ' ✎' : ''}` : '<span class="ms-note">—</span>'}</td></tr>`; }).join('')
        + (L.length > cap && !S.all ? `<tr class="empty"><td colspan="12">Newest ${cap} of ${L.length}. <button type="button" class="ms-tbtn" data-more>Show ${L.length > 300 ? 'the newest 300' : 'all ' + L.length}</button></td></tr>` : L.length > cap ? `<tr class="empty"><td colspan="12">Showing the newest 300 of ${L.length}. Narrow the filters to see older signals.</td></tr>` : '')
      : `<tr class="empty"><td colspan="12">${T.length ? 'No signal matches the filters. <button type="button" class="ms-tbtn" data-clear>Clear filters</button>' : 'No signal yet. The first ones appear after an H1 sweep and inversion on NQ, ES, YM, RTY or gold.'}</td></tr>`;
    // my trading
    $('ict-mine-who').textContent = who;
    const tk = mine.filter((x) => myRev(x).r != null && myRev(x).r !== ''), myR = tk.reduce((s, x) => s + +myRev(x).r, 0), sk = T.filter((x) => (myRev(x) || {}).act === 'skipped'), skR = sk.filter((x) => x.closed).reduce((s, x) => s + (x.R || 0), 0);
    $('ict-mine').innerHTML = `<div class="ict-mine-k"><div><span>Taken</span><b>${mine.length}</b></div><div><span>My result</span><b class="${cls(myR)}">${tk.length ? fR(myR) : '—'}</b></div><div><span>Skipped</span><b>${sk.length}</b></div><div><span>Skipped would be</span><b class="${cls(skR)}">${sk.length ? fR(skR) : '—'}</b></div></div>`
      + `<p class="ms-note">Mark each signal Taken, Skipped or Missed in its chart. "Skipped would be" is what the tracker made on the ones you passed: it shows whether your discretion adds to the model or costs it.</p>`;
    $('ict-sync').textContent = tok() ? 'GitHub connected' : 'This browser only';
    $('ict-gh').textContent = tok() ? 'GitHub connected' : 'Connect GitHub';
  }
  // P&L calendar (closed signals by the local day they closed); a day lists its signals
  const dkey = (t) => ICT.nyDay(t);   // the New York day (9 Nov): before, the browser's day, so a Friday-afternoon close showed on Saturday in Asia
  function renderCal(T) {
    const C = T.filter((x) => x.closed), byDay = {};
    C.forEach((x) => { (byDay[dkey(x.closed)] = byDay[dkey(x.closed)] || []).push(x); });
    if (!S.cal) { const d = new Date(); S.cal = { y: d.getFullYear(), m: d.getMonth() }; }
    const { y, m } = S.cal, first = new Date(y, m, 1), days = new Date(y, m + 1, 0).getDate(), lead = (first.getDay() + 6) % 7;
    const mon = C.filter((x) => dkey(x.closed).startsWith(`${y}-${String(m + 1).padStart(2, '0')}-`)), mR = mon.reduce((a, x) => a + (x.R || 0), 0);
    $('ict-cal-m').innerHTML = `${first.toLocaleString('en-GB', { month: 'long', year: 'numeric' })} <small class="${cls(mR)}">${mon.length ? `${fR(mR)} · ${mon.length} signals` : 'no closed signals'}</small>`;
    { const ks = Object.keys(byDay).sort(), cur = `${y}-${String(m + 1).padStart(2, '0')}`; $('ict-cal-prev').disabled = !ks.length || ks[0].slice(0, 7) >= cur; $('ict-cal-next').disabled = cur >= dkey(Date.now() / 1000).slice(0, 7); }
    const vals = Object.entries(byDay).filter(([k]) => k.startsWith(`${y}-${String(m + 1).padStart(2, '0')}`)).map(([, a]) => Math.abs(a.reduce((s, x) => s + (x.R || 0), 0))), mx = Math.max(3, ...vals);
    let h = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => `<div class="ict-cal-h">${d}</div>`).join('') + '<div></div>'.repeat(lead);
    const wk = []; let wR = 0, wn = 0;
    for (let d = 1; d <= days; d++) {
      const k = `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`, a = byDay[k] || [], R = a.reduce((s, x) => s + (x.R || 0), 0);
      const heat = a.length ? Math.min(1, Math.abs(R) / mx) : 0, rp = a.filter((x) => x.replay).length;
      h += `<button type="button" class="ict-cal-d${a.length ? (R > 0 ? ' up' : R < 0 ? ' dn' : ' fl') : ''}${S.calDay === k ? ' sel' : ''}${k === dkey(Date.now() / 1000) ? ' today' : ''}${(lead + d - 1) % 7 >= 5 ? ' we' : ''}" data-k="${k}" style="--heat:${heat.toFixed(2)}"${a.length ? '' : ' disabled'} aria-label="${d} ${first.toLocaleString('en-GB', { month: 'long' })}: ${a.length ? `${fR(R)}, ${a.length} signals` : 'no signals'}"><span class="d">${d}</span>${a.length ? `<b>${fR(R)}</b><small>${a.length}${rp && rp < a.length ? ` · ${rp} replay` : ''}</small>` : ''}</button>`;
    }
    $('ict-cal').innerHTML = h;
    const sel = S.calDay && byDay[S.calDay];
    $('ict-cal-day').innerHTML = sel ? sel.sort((a, b) => a.closed - b.closed).map((x) => `<li data-id="${esc(x.id)}" tabindex="0">${sideChip(x)}<b>${esc(x.short)}</b><span class="ict-g ${gcls(grL(x))}">${esc(grL(x))}</span>${sizePill(x)}<span>${esc(x.feat.session || '—')} · ${ICT.nyHM(x.signalAt)}→${ICT.nyHM(x.closed)} ET</span><span class="m">${fx(x.entry, x.market)} → ${fx(x.exitPx, x.market)}</span><b class="${cls(x.R)}">${fR(x.R)}</b><small>${x.replay ? 'replay' : 'live'} · ${esc(x.exit || '')}</small></li>`).join('') : '';
  }
  $('ict-cal').addEventListener('click', (ev) => { const b = ev.target.closest('[data-k]'); if (!b) return; S.calDay = S.calDay === b.dataset.k ? null : b.dataset.k; render(); });
  $('ict-cal-day').addEventListener('click', openFrom0); $('ict-cal-day').addEventListener('keydown', (ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); openFrom0(ev); } });
  // What works: a row lists its closed signals in the Signals table (filters set, the table scrolled into view)
  const goRow = (ev) => { const tr = ev.target.closest('tr[data-fk]'); if (!tr) return; S.f = { m: '', s: 'closed', d: '', se: '', g: '' }; S.f[tr.dataset.fk] = tr.dataset.fv; render();
    const c = $('ict-sig'); if (c) { c.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' }); $('ict-f-n').focus({ preventScroll: true }); } };
  $('ict-break').addEventListener('click', goRow); $('ict-break').addEventListener('keydown', (ev) => { if ((ev.key === 'Enter' || ev.key === ' ') && ev.target.closest('tr[data-fk]')) { ev.preventDefault(); goRow(ev); } });
  $('ict-cal-prev').addEventListener('click', () => { S.cal.m--; if (S.cal.m < 0) { S.cal.m = 11; S.cal.y--; } S.calDay = null; render(); });
  $('ict-cal-next').addEventListener('click', () => { S.cal.m++; if (S.cal.m > 11) { S.cal.m = 0; S.cal.y++; } S.calDay = null; render(); });
  $('ict-flt').addEventListener('click', (ev) => { const b = ev.target.closest('button'); if (!b) return; S.flt = b.dataset.f; try { localStorage.setItem('ictFlt', S.flt); } catch (e) {} S.calDay = null; render(); });
  $('ict-tv-ex').addEventListener('click', (ev) => { const b = ev.target.closest('.ict-ex-b'); if (b && (!S.cur || b.dataset.id !== S.cur.id)) openSig(b.dataset.id); });   // the other execution of the same signal, by its own id
  $('ict-src').addEventListener('click', (ev) => { const b = ev.target.closest('button'); if (!b) return; S.src = b.dataset.s; try { localStorage.setItem('ictSrc', S.src); } catch (e) {} render(); });
  function openFrom0(ev) { const el = ev.target.closest('[data-id]'); if (el) { OPENER = el; openSig(el.dataset.id); } }
  // session clock (ET) with the ICT / MMXM kill zones; A+ skips NY PM
  const ET = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hour: '2-digit', minute: '2-digit', weekday: 'short', hourCycle: 'h23' });
  function renderClock() {
    const el = $('ict-clock'); if (!el) return; const o = {}; for (const x of ET.formatToParts(new Date())) o[x.type] = x.value;
    const hm = +o.hour + +o.minute / 60, Z = [['Asia', 20, 24, ''], ['London', 2, 5, ''], ['NY AM', 8, 12, ''], ['NY PM', 12, 16, 'weak']];
    const cur = Z.find((z) => hm >= z[1] && hm < z[2]), nxt = Z.map((z) => ({ z, d: ((z[1] - hm) + 24) % 24 })).filter((q) => !cur || q.z !== cur).sort((a, b) => a.d - b.d)[0];
    el.innerHTML = `<span>${o.weekday} ${o.hour}:${o.minute} New York</span>` + Z.map((z) => `<span class="kz${cur === z ? ' on' : ''}${z[3] ? ' weak' : ''}" title="${z[3] ? 'Signals here are excluded from A+' : 'Kill zone'}">${z[0]} ${String(z[1]).padStart(2, '0')}-${String(z[2] % 24).padStart(2, '0')}</span>`).join('')
      + `<span>${cur ? `${cur[0]} now${cur[0] === 'NY AM' && hm >= 9 && hm < 10.5 ? ' · reversal sweet spot' : ''}` : `next: ${nxt.z[0]} in ${Math.floor(nxt.d)} h ${Math.round((nxt.d % 1) * 60)} min`}</span>`;
  }
  // forward test: live futures signals only (never the replay), A and A+, against what the backtests suggest
  function renderFwd() {
    const L = S.trades.filter((x) => x.closed), seg = (f) => { const a = L.filter(f), r = a.reduce((s2, x) => s2 + x.R, 0); return { n: a.length, r, m: a.length ? r / a.length : 0, w: a.filter((x) => x.R > 0).length }; };
    const A = seg(isA), AP = seg(isAP), ALL = seg(() => true);
    const t = (k, v) => `<span>${k} <b>${v.n ? `${fR(v.r)} · ${v.n} closed · ${fR(v.m)} a signal` : 'none closed yet'}</b></span>`;
    const verdict = AP.n < 30 ? `Too early to judge: ${AP.n} closed A+ signals (need about 30). Backtests disagree by data feed: 2023-24 positive, 2025 negative on cash data, 2026 futures positive. The live futures record here is the real test; paper only until then.`
      : AP.m > 0.15 ? 'A+ is holding up live (above +0.15R a signal over 30+). Keep sizing small and watch the drawdown.' : AP.m > 0 ? 'A+ is barely positive live: no real edge yet; keep it on paper.' : 'A+ is losing live after 30+ signals: stop and review the model.';
    $('ict-fwd').innerHTML = `<div class="t">Live forward test</div><div class="row">${t('A+', AP)}${t('A-setups', A)}${t('All signals', ALL)}</div><div class="msg">${verdict}</div>`;
  }
  // candidate NQ/ES 'dip' rule (research/edge/ict-index-longonly): shadow records from ict/shadow.json (live forward) and replay.json
  // .shadow, side by side with the current A-rule on NQ+ES. Never mixed into the desk's own views above.
  function renderDip() {
    const el = $('ict-dip'); if (!el) return;
    const IX = (x) => x.market === 'nq' || x.market === 'es';
    const since = S.dip && S.dip.since ? Date.parse(S.dip.since) / 1000 : null;
    const st = (a) => { const c = a.filter((x) => x.closed), r = c.reduce((q, x) => q + x.R, 0); return { n: c.length, open: a.length - c.length, w: c.filter((x) => x.R > 0).length, m: c.length ? r / c.length : null, r }; };
    const row = (k, v, note) => { note = [note, v && v.open ? `${v.open} open` : ''].filter(Boolean).join(' · ');
      return `<tr><td>${k}${note ? `<br><small class="ict-pill">${note}</small>` : ''}</td><td class="n">${v ? v.n : '—'}</td><td class="n">${v && v.n ? Math.round((100 * v.w) / v.n) + '%' : '—'}</td><td class="n ${v && v.n ? cls(v.m) : ''}">${v && v.n ? fR(v.m) : '—'}</td><td class="n ${v && v.n ? cls(v.r) : ''}">${v && v.n ? fR(v.r) : '—'}</td></tr>`; };
    const fromTxt = S.replayInfo && S.replayInfo.from ? new Date(S.replayInfo.from + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }) : null;
    const dl = S.dip ? st(S.dip.trades.filter(KEEP)) : null, al = since != null ? st(S.trades.filter((x) => IX(x) && isA(x) && x.signalAt >= since)) : null;
    const dr = S.dipReplay ? st(S.dipReplay) : null, ar = S.replayInfo ? st(S.replay.filter((x) => IX(x) && isA(x))) : null;
    const sinceTxt = since != null ? new Date(since * 1000).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : null;
    el.innerHTML = `<table><thead><tr><th>NQ + ES, closed</th><th class="n">n</th><th class="n">Win</th><th class="n">R / trade</th><th class="n">Total</th></tr></thead><tbody>`
      + row('Candidate · live forward', dl, sinceTxt ? `since ${sinceTxt}` : 'starts with the next tracker run') + row('Current A-rule · live forward', al, sinceTxt ? 'same period' : '')
      + row('Candidate · replay', dr, fromTxt ? (dr ? `since ${fromTxt}` : 'after the next replay run') : '') + row('Current A-rule · replay', ar, fromTxt ? `since ${fromTxt}` : '') + '</tbody></table>'
      + '<p class="msg">Dip-buy NQ/ES: BUY signals only (grade C or better, stop 0.3-0.75x the daily ATR), taken only when the last daily close is below the close 20 trading days earlier; size 1, no break-even, trail from +2R, out after 36 H1 candles. Shadow records only: not live, no alerts, and the current A-rule is unchanged. A-rule R is sized. Compare for at least a month before any switch.</p>'
      + renderVars(st, row, fromTxt) + renderPaper(st, row, fromTxt);
  }
  // paper-only markets (research/ict-markets.md): the unchanged A-rule on a market the desk does not trade, its own variant stream in
  // shadow.json .variants / replay.json .shadowByVariant (records flagged paperMarket). Never in the desk's stats, alerts or the mirror.
  function renderPaper(st, row, fromTxt) {
    const V = (S.vars || {}).silver, VR = (S.varsReplay || {}).silver, ok = (x) => x && x.market === 'xag' && !(x.grade && x.grade.letter === 'F');
    const since = V && V.since ? new Date(Date.parse(V.since)).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : null;
    const rows = row('Silver · live forward', V && Array.isArray(V.trades) ? st(V.trades.filter(ok)) : null, since ? `since ${since}` : 'starts with the next tracker run')
      + row('Silver · replay', Array.isArray(VR) ? st(VR.filter(ok)) : null, fromTxt ? (Array.isArray(VR) ? `since ${fromTxt}` : 'after the next replay run') : '');
    return `<table><thead><tr><th>Paper market, closed</th><th class="n">n</th><th class="n">Win</th><th class="n">R / trade</th><th class="n">Total</th></tr></thead><tbody>${rows}</tbody></table>`
      + '<p class="msg"><b>Silver (spot XAG/USD, OANDA)</b>: the unchanged A-rule under gold\'s rule (buys, stop 0.3-0.75x the daily ATR, size 1, no break-even). Market test 1 Aug 2025 - 7 Nov 2026 after costs: +0.41R a trade over 82 (t 2.0), positive in both halves; random silver buys made +0.11R. But it lost in 2018-23, so it may only be the silver rally. Paper only: not live, no alerts, not mirrored. Gross R, no costs.</p>';
  }
  // A-rule variants 'nofri' (research/edge/ict-filters), 'h1opp' (research/edge/confluence) and the exit variant 'strail'
  // (research/edge/ict-exits-replay): shadow.json .variants (live forward) and replay.json .shadowByVariant, against the current A-rule
  // on all markets over the same period. Same sizing as the A-rule; same exits except 'strail'.
  function renderVars(st, row, fromTxt) {
    const V = S.vars || {}, VR = S.varsReplay || {}, NAMES = [['nofri', 'No Fridays'], ['h1opp', 'H1 structure opposed'], ['strail', 'Structure trail exit']];
    const since = Math.min(...NAMES.map(([v]) => (V[v] && V[v].since ? Date.parse(V[v].since) / 1000 : Infinity)));
    const sinceTxt = isFinite(since) ? new Date(since * 1000).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : null;
    const al = sinceTxt ? st(S.trades.filter((x) => isA(x) && x.signalAt >= since)) : null, ar = S.replayInfo ? st(S.replay.filter(isA)) : null;
    let rows = '';
    for (const [v, k] of NAMES) rows += row(`${k} · live forward`, V[v] && Array.isArray(V[v].trades) ? st(V[v].trades.filter(KEEP)) : null, sinceTxt ? `since ${sinceTxt}` : 'starts with the next tracker run');
    rows += row('Current A-rule · live forward', al, sinceTxt ? 'same period' : '');
    for (const [v, k] of NAMES) rows += row(`${k} · replay`, Array.isArray(VR[v]) ? st(VR[v].filter(KEEP)) : null, fromTxt ? (Array.isArray(VR[v]) ? `since ${fromTxt}` : 'after the next replay run') : '');
    rows += row('Current A-rule · replay', ar, fromTxt ? `since ${fromTxt}` : '');
    return `<table><thead><tr><th>All markets, A-setups, closed</th><th class="n">n</th><th class="n">Win</th><th class="n">R / trade</th><th class="n">Total</th></tr></thead><tbody>${rows}</tbody></table>`
      + '<p class="msg">Three variants of the current A-setup rule (same sizing and break-even), each with its own one-open-trade-per-market stream. <b>Structure trail exit</b>: the same A-setups, but from +2R the stop follows the last confirmed H1 swing (2 candles each side) instead of trailing 1.5R behind the best price; same 36-candle exit (Aug 2025 - Nov 2026 replay trades: +0.058R a trade over the current exit, better in both halves and on 4 of 5 markets; 2018-26 cash history: no better, −0.008R a trade; an idea to forward-test, not a pass). <b>No Fridays</b>: skips A-setups whose signal closes on a New York Friday (8.8 years of history, out of sample 2024-26: +0.156R a trade vs +0.125R, drawdown 11.3R vs 16.0R; a weak pass). <b>H1 structure opposed</b>: takes an A-setup only when the Meridian H1 structure trend is not with the trade (out of sample +0.361R a trade on 61% of the trades vs +0.223R, same total R; an idea to forward-test, not a pass). Shadow records only: not live, no alerts.</p>';
  }
  // the desk data (~1.9 MB with replay + bars) loads when the ICT view first opens, then every 2 min while it is open (site audit 7 Nov)
  let loadedAt = 0; const fresh = () => { if (Date.now() - loadedAt > 110e3) { loadedAt = Date.now(); load(); } };
  window.renderIct = () => { render(); renderClock(); renderFwd(); renderDip(); fresh(); };
  setInterval(() => { if (!$('v-ict').hidden) renderClock(); }, 30e3);

  // ─── chart dialog + review ───
  let CH = null, SER = null, TRL = null, LINES = [], DREQ = 0, OPENER = null;
  // timeframes (trade viewer, 7 Nov: M5 / M15 / H1 / H4). The tracker keeps futures candles (Yahoo, about 400 h of H1 and 600 M5);
  // M15 and H4 are built from them. Older signals and replays read OANDA cash candles through the page's bar fetcher (msRangeBars),
  // moved by the gap to the signal's own price (futures, or the replay's cash feed) so the entry, stop and target sit where they were set
  const TFSEC = { m5: 300, m15: 900, h1: 3600, h4: 14400 }, TFID = { m5: '5m', m15: '15m', h1: '1h', h4: '4h' }, TFL = { m5: 'M5', m15: 'M15', h1: 'H1', h4: 'H4' }, MDK = { nq: 'nas100', es: 'spx500', ym: 'us30', gc: 'xau' }, GAP = new Map();
  async function sigBars(x, tf) {
    const T = window.MS_TRV, sec = TFSEC[tf] || 3600, B = S.bars[x.market] || {}, from = tf === 'm15' ? 'm5' : tf === 'h4' ? 'h1' : tf;
    let raw = (B[from] || []).map((b) => ({ time: b[0], open: b[1], high: b[2], low: b[3], close: b[4] }));
    if (sec !== TFSEC[from] && T) raw = T.agg(raw, sec);
    if (!x.replay && raw.length && raw[0].time <= x.signalAt - 12 * sec) return { raw, src: `${TFL[tf]} futures candles from Yahoo (the tracker's, about 10 min delayed)` };
    const mk = MDK[x.market]; if (!mk || !window.msRangeBars) return { raw, src: raw.length ? `${TFL[tf]} futures candles from Yahoo; this signal is older than the tracker's candles` : 'No candles for this market before the tracker\'s next run.' };
    const end = Math.min(Date.now() / 1000, (x.closed || x.signalAt + 36 * 3600) + 30 * sec), start = x.signalAt - (tf === 'h4' ? 60 : 110) * sec;
    let bars = (await window.msRangeBars(mk, TFID[tf], start, end)).filter((b) => b.time >= start - sec && b.time <= end);
    let off = 0;
    if (x.signalPx != null) {
      if (!GAP.has(x.id)) { const m5 = await window.msRangeBars(mk, '5m', x.signalAt - 3600, x.signalAt + 600).catch(() => []), at = m5.filter((b) => b.time < x.signalAt).pop(); GAP.set(x.id, at ? x.signalPx - at.close : 0); }
      off = GAP.get(x.id) || 0; if (off) bars = bars.map((b) => ({ time: b.time, open: b.open + off, high: b.high + off, low: b.low + off, close: b.close + off }));
    }
    return { raw: bars, src: `${TFL[tf]} OANDA cash candles (${mk.toUpperCase()})${off ? `, moved ${off > 0 ? '+' : '−'}${fx(Math.abs(off), x.market)} to the ${x.replay ? 'replay feed' : 'futures'} price at the signal` : ''}` };
  }
  async function drawChart() {
    const x = S.cur; if (!x) return;
    const box = $('ict-tv-c'), LW = window.LightweightCharts, T = window.MS_TRV; if (!LW) { box.innerHTML = '<p class="ms-note">Charts need the Lightweight Charts library.</p>'; return; }
    if (!CH) { CH = LW.createChart(box, { autoSize: true, layout: { background: { color: 'transparent' }, textColor: getComputedStyle(document.documentElement).getPropertyValue('--ink-dim') || '#9aa3b2' },
      grid: { vertLines: { visible: false }, horzLines: { visible: false } }, timeScale: { timeVisible: true, secondsVisible: false }, rightPriceScale: { borderVisible: false },
      localization: { timeFormatter: (t) => { const d = new Date(t * 1000); return `${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d.getUTCDay()]} ${d.getUTCDate()} ${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][d.getUTCMonth()]} ${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')} ET`; } } });
      SER = CH.addCandlestickSeries({ upColor: '#089981', downColor: '#f23645', borderUpColor: '#089981', borderDownColor: '#f23645', wickUpColor: '#089981', wickDownColor: '#f23645', priceLineVisible: false });
      TRL = CH.addLineSeries({ color: '#f23645', lineWidth: 2, lineStyle: LW.LineStyle.Dotted, lineType: LW.LineType ? LW.LineType.WithSteps : 1, priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false }); }
    const req = ++DREQ, sec = TFSEC[S.tf] || 3600; $('ict-tv-n').textContent = 'Loading candles…';
    let got; try { got = await sigBars(x, S.tf); } catch (e) { got = { raw: [], src: `Couldn't load candles: ${e.message || e}` }; }
    if (req !== DREQ || S.cur !== x) return;
    // the axis in New York time (9 Nov; it read UTC while the desk's times were the browser's): candles shown at ET wall time,
    // looked up by their real times (`at` below); falls back to UTC if the shift ever breaks the order
    const raw0 = got.raw, shOk = raw0.every((b, i) => !i || ICT.nyShift(b.time) > ICT.nyShift(raw0[i - 1].time)), sh = (t) => (shOk ? ICT.nyShift(t) : t);
    const raw = raw0.map((b) => ({ ...b, time: sh(b.time), t0: b.time }));
    SER.setData(raw.map(({ t0, ...b }) => b)); SER.applyOptions({ priceFormat: { type: 'price', precision: DEC[x.market] ?? 2, minMove: Math.pow(10, -(DEC[x.market] ?? 2)) } });
    LINES.forEach((l) => SER.removePriceLine(l)); LINES = [];
    const add = (price, color, title, style) => { if (price != null) LINES.push(SER.createPriceLine({ price, color, lineWidth: 1, lineStyle: style ?? 0, axisLabelVisible: true, title })); };
    add(x.entry, '#c9a24a', 'Entry'); add(x.stop, '#f23645', 'Stop'); add(x.t1, '#089981', '3R'); add(x.t2, '#089981', '2R', 2); if (x.stop0 != null && x.stop0 !== x.stop) add(x.stop0, '#f23645', 'First stop', 2);
    add(x.sweep && x.sweep.level, '#9aa3b2', 'Swept', 2); if (x.fvg) { add(x.fvg[0], '#6f8fd6', 'FVG', 1); add(x.fvg[1], '#6f8fd6', 'FVG', 1); }
    if (x.dol != null) add(x.dol, '#c9a24a', 'DOL', 3);
    if (x.closed && x.exitPx != null && x.exitPx !== x.stop) add(x.exitPx, x.R > 0 ? '#089981' : '#f23645', 'Exit', 2);
    // NY midnight open of the signal day and the previous day's high/low (from the stored candles)
    const etd = (t) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date(t * 1000)), eth = (t) => +new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hour: '2-digit', hourCycle: 'h23' }).format(new Date(t * 1000));
    const h1b = (S.bars[x.market] || {}).h1 || [], mob = h1b.find((b) => etd(b[0]) === etd(x.signalAt) && eth(b[0]) === 0);
    if (mob) add(mob[1], '#9aa3b2', 'NY 00:00', 3);
    const d1b = ((S.bars[x.market] || {}).d1 || []).filter((b) => b[0] + 86400 <= x.signalAt); const pd = d1b[d1b.length - 1];
    if (pd) { add(pd[2], '#7d8590', 'PDH', 1); add(pd[3], '#7d8590', 'PDL', 1); }
    // markers on the candle that holds each moment (the signal candle closes at signalAt; a close is recorded at the end of its candle)
    const at = (t) => { let k = -1; for (let i = 0; i < raw.length && raw[i].t0 <= t; i++) k = i; return k; };
    const iS = at(x.signalAt - 1), iE = at(x.signalAt), iX = x.closed ? at(x.closed - 1) : -1, mk = [];
    if (iS >= 0 && x.signalAt - raw[iS].t0 <= sec) mk.push({ time: raw[iS].time, position: x.side === 'buy' ? 'belowBar' : 'aboveBar', color: '#c9a24a', shape: x.side === 'buy' ? 'arrowUp' : 'arrowDown', text: 'iFVG' });
    if (x.sweep) { const i = at(x.sweep.t); if (i >= 0 && x.sweep.t - raw[i].t0 < sec) mk.unshift({ time: raw[i].time, position: x.side === 'buy' ? 'belowBar' : 'aboveBar', color: '#9aa3b2', shape: 'circle', text: 'Sweep' }); }
    if (iX >= 0 && x.closed - raw[iX].t0 <= sec) mk.push({ time: raw[iX].time, position: 'inBar', color: x.R > 0 ? '#089981' : '#f23645', shape: 'square', text: `${x.exit || 'exit'} ${fRn(x.R)}` });
    const seen = new Set(); SER.setMarkers(mk.sort((a, b) => a.time - b.time).filter((m) => !seen.has(m.time + m.text) && seen.add(m.time + m.text)));
    // the stop's path: break-even from +1.5R, then the trail from +2R 1.5R behind the best price, rebuilt on these candles (the record keeps the last stop only)
    const moved = x.trailMoved || x.beMoved || /trail|breakeven/.test(x.exit || ''), sp = T && moved && iE >= 0 ? T.stopPath(x, raw, iE, iX, { s: x.side === 'buy' ? 1 : -1, stop0: x.stop0 ?? x.stop, be: x.be || null }) : null;
    TRL.setData(sp ? sp.pts : []);
    if (raw.length) { const i0 = Math.max(0, at(x.sweep ? x.sweep.t : x.signalAt) - (S.tf === 'h4' ? 12 : 25)), i1 = Math.max(iX, iE, i0) + (S.tf === 'h4' ? 10 : 25); CH.timeScale().setVisibleLogicalRange({ from: i0, to: Math.min(raw.length + 3, Math.max(i1, i0 + 40)) }); }
    $('ict-tv-n').textContent = raw.length ? `${got.src}.${sp ? ` Dotted red line: the stop's path (break-even, then the trail), rebuilt from these candles; it ended at ${fx(sp.last, x.market)}.` : ''}` : got.src;
  }
  function openSig(id) {
    const x = S.trades.concat(S.replay).find((t) => t.id === id); if (!x) return; S.cur = x;
    const f = x.feat, g = x.grade, gp = (v, of) => (v == null ? '?' : v) + '/' + of;
    $('ict-tv-t').innerHTML = `${sideChip(x)} ${esc(x.label)} <span class="ict-g ${gcls(grL(x))}">${esc(grL(x))}</span>${tierPill(x)}${sizePill(x)}${x.replay ? ' <span class="ict-pill">replay</span>' : ''}`;
    $('ict-tv-ex').innerHTML = execs(x, x.id) + (x.replay && !x.closed ? `<p class="ict-thru">${esc(rpThrough(x))}. Candles after that time are on the chart for context only: this execution has not processed them, so no result is shown for them.</p>` : '');
    $('ict-rv-for').textContent = `This review is for the ${x.replay ? 'Replay' : 'Live'} execution (${x.id}).`;
    // the rule checklist of this market (script#ms-ict-lib checklist): the A-setup rule, the A+ / size extras, then context
    { const I = ICT.checklist(x), GR = [['model', 'Model'], ['rule', x.market === 'gc' ? 'Gold A-setup rule' : 'A-setup rule'], ['plus', 'A+ and size'], ['info', 'Context']];
      $('ict-tv-ck').innerHTML = GR.map(([k, n]) => { const L = I.filter((q) => q.grp === k); return L.length ? `<li class="h">${n}</li>` + L.map((q) => `<li class="${q.ok === true ? 'y' : q.ok === false ? 'n' : 'u'}"><span aria-hidden="true">${q.ok === true ? '✓' : q.ok === false ? '✕' : '?'}</span> ${esc(q.t)}<span class="trv-sr">${q.ok === true ? ': yes' : q.ok === false ? ': no' : ': not recorded'}</span></li>`).join('') : ''; }).join('')
        + `<li class="v">${tier(x) === 'Other' ? 'Not an A-setup: tracked, not traded' : `${tier(x)}${x.size != null && x.size !== 1 ? ` · size ${esc(x.size)}×` : ''}`}</li>`
        + (isA(x) && ['nq', 'es', 'ym', 'rty'].includes(x.market) ? `<li class="tip">Fred's entry (skill §30): wait up to 6 h for an M5 iFVG on the same side, enter on that candle's close, keep the H1 stop; no M5 signal = no trade</li>` : ''); }
    $('ict-tv-s').textContent = `${ICT.nyTime(x.signalAt, true)} ET · ${f.session || 'session n/a'} · bias ${f.bias || 'n/a'} · ${f.zone || 'n/a'}${f.pdSweep ? ' · prev-day level swept' : ''} · grade ${gp(g.total, 10)} (strength ${gp(g.strength, 4)}, speed ${gp(g.speed, 3)}, room ${gp(g.rr, 3)}) · `
      + `${x.t1 != null ? `fixed target ${fx(x.t1, x.market)}` : (x.be ? `break-even at +${esc(x.be)}R, ` : '') + 'trail from +2R, 1.5R behind'}`;
    // the levels and the result at a glance
    { const sR = stopR(x), st = stopState(x), r = x.closed ? x.R : liveRs(x), per = x.closed ? x.Rraw : liveR(x), [lt, ls, lh] = x.closed ? ['', '', ''] : leftTxt(x);
      $('ict-tv-lv').innerHTML = lvl('Entry', fx(x.entry, x.market)) + lvl('First stop', fx(x.stop0 ?? x.stop, x.market), x.r0 ? `1R = ${fx(x.r0, x.market)}` : '')
        + (x.closed ? '' : lvl('Stop now', fx(x.stop, x.market), `${st}${sR != null && st !== 'first stop' ? ` ${fRn(sR)}` : ''}`, st === 'first stop' ? '' : 'mv'))
        + lvl('+2R', fx(x.t2, x.market)) + (x.dol != null ? lvl('Draw on liquidity', fx(x.dol, x.market)) : '')
        + (x.closed ? lvl('Exit', fx(x.exitPx, x.market), `${esc(x.exit || '')} · ${ICT.nyTime(x.closed, true)} ET`) : lvl(x.replay ? 'At cut-off' : 'Now', fx(pxOf(x), x.market), r == null ? (x.replay ? 'not processed' : 'no live price') : x.replay && x.through ? `${ICT.nyTime(x.through)} ET` : ''))
        + lvl(x.closed ? 'Result' : x.replay ? 'R at cut-off' : 'R now', `<span class="${cls(r)}">${fRn(r)}</span>`, per != null && x.size != null && x.size !== 1 ? `${fR(per)} a unit × ${x.size}` : '')
        + lvl('Best', fRn(typeof x.mfe === 'number' ? x.mfe : null), x.replay && !x.closed ? 'a unit, at the replay run' : 'max favourable, a unit')
        + (x.closed ? lvl('Held', `${ICT.nyTime(x.signalAt)} →`, `${ICT.nyTime(x.closed)} ET`) : lvl('Time left', `<span title="${esc(lh || '')}">${lt}</span>`, ls)); }
    const rv = myRev(x) || {};
    S.rv = { act: rv.act || '', grade: rv.grade || '', tags: new Set(rv.tags || []) };
    $('ict-rv-fill').value = rv.fill ?? ''; $('ict-rv-r').value = rv.r ?? ''; $('ict-rv-text').value = rv.text || ''; $('ict-rv-msg').textContent = rv.at ? `Saved ${ago(rv.at)}${rv.by ? ` by ${rv.by}` : ''}` : '';
    paintRv(); const d = $('ict-tv'); if (!d.open) d.showModal(); setTimeout(drawChart, 30);
    if (window.MS_TRV) window.MS_TRV.opened('ict', x.id, TFID[S.tf]);   // the #trade/<id> link and the back button (#ms-trv-js)
  }
  const paintTf = () => $('ict-tv').querySelectorAll('.ict-tv-tf button').forEach((z) => { const on = z.dataset.tf === S.tf; z.classList.toggle('on', on); z.setAttribute('aria-pressed', String(on)); });
  // for the trade replay router (#ms-trv-js): open a signal from a #trade/<id> link or the edge scoreboard (loads the desk data first)
  window.msIctOpen = async (id, tf) => { if (!S.trades.length && !S.replay.length) { loadedAt = Date.now(); await load(); }
    const x = S.trades.concat(S.replay).find((t) => t.id === id); if (!x) return false;
    const k = Object.keys(TFID).find((q) => TFID[q] === tf); if (k) S.tf = k; paintTf(); openSig(id); return true; };
  window.msIctCur = () => (S.cur && $('ict-tv').open ? S.cur.id : null);
  function paintRv() {
    $('ict-rv-act').querySelectorAll('button').forEach((b) => { const on = b.dataset.a === S.rv.act; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
    $('ict-rv-g').querySelectorAll('button').forEach((b) => { const on = b.dataset.g === S.rv.grade; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
    $('ict-rv-tags').innerHTML = TAGS.map(([k, n]) => `<button type="button" data-t="${k}" class="${S.rv.tags.has(k) ? 'on' : ''}" aria-pressed="${S.rv.tags.has(k)}">${esc(n)}</button>`).join('');
  }
  async function push() {
    const t = tok(); if (!t) return 'local';
    const api = `https://api.github.com/repos/${GH.repo}/contents/${GH.path}`, h = { Authorization: `Bearer ${t}`, Accept: 'application/vnd.github+json' };
    for (let a = 0; a < 3; a++) {
      let sha = null; const g = await fetch(`${api}?ref=${GH.branch}&t=${Date.now()}`, { headers: h, cache: 'no-store' });
      if (g.ok) { const j = await g.json(); sha = j.sha; try { mergeDesk(JSON.parse(decodeURIComponent(escape(atob(String(j.content).replace(/\s/g, '')))))); } catch (e) {} }
      else if (g.status !== 404) throw new Error(`GitHub ${g.status}${g.status === 401 ? ' (token not accepted)' : ''}`);
      const content = btoa(unescape(encodeURIComponent(JSON.stringify({ updated: new Date().toISOString(), reviews: S.desk.reviews }))));
      const p = await fetch(api, { method: 'PUT', headers: h, body: JSON.stringify({ message: `ICT desk review ${new Date().toISOString().slice(0, 16)}Z`, content, branch: GH.branch, ...(sha ? { sha } : {}) }) });
      if (p.ok) { saveLocal(); return 'synced'; }
      if (p.status !== 409 && p.status !== 422) throw new Error(`GitHub ${p.status}`);
    }
    throw new Error('GitHub kept reporting a newer file; try again');
  }
  // wiring
  const openFrom = (ev) => { if (ev.target.closest('[data-clear]')) { clearF(); return; } if (ev.target.closest('[data-more]')) { const n = $('ict-body').querySelectorAll('tr[data-id]').length; S.all = true; render(); const r = $('ict-body').querySelectorAll('tr[data-id]')[n]; if (r) r.focus({ preventScroll: true }); return; } const el = ev.target.closest('[data-id]'); if (el) { OPENER = el; openSig(el.dataset.id); } };
  ['ict-open', 'ict-body'].forEach((id) => { const el = $(id); el.addEventListener('click', openFrom); el.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); openFrom(ev); } }); });
  $('ict-f-m').addEventListener('change', (e) => { S.f.m = e.target.value; render(); });
  $('ict-f-s').addEventListener('change', (e) => { S.f.s = e.target.value; render(); });
  [['ict-f-d', 'd'], ['ict-f-se', 'se'], ['ict-f-g', 'g']].forEach(([id, k]) => $(id).addEventListener('change', (e) => { S.f[k] = e.target.value; render(); }));
  const clearF = () => { S.f = { m: '', s: '', d: '', se: '', g: '' }; render(); $('ict-f-m').focus(); };
  $('ict-f-x').addEventListener('click', clearF);
  $('ict-tv-x').addEventListener('click', () => $('ict-tv').close());
  $('ict-tv').addEventListener('close', () => { const id = OPENER && OPENER.dataset.id; OPENER = null; if (!id) return;
    // after the router's back step and the re-render it can trigger (#ms-trv-js), the card or row is a new element
    setTimeout(() => { if ($('ict-tv').open) return; const el = [...document.querySelectorAll('#v-ict [data-id]')].find((e) => e.dataset.id === id && e.offsetParent); if (el) el.focus({ preventScroll: true }); }, 120); });
  $('ict-tv').addEventListener('click', (ev) => { if (ev.target === $('ict-tv')) $('ict-tv').close(); });
  $('ict-tv').querySelector('.ict-tv-tf').addEventListener('click', (ev) => { const b = ev.target.closest('button'); if (!b) return; S.tf = b.dataset.tf; paintTf(); drawChart(); if (window.MS_TRV && S.cur) window.MS_TRV.opened('ict', S.cur.id, TFID[S.tf]); });
  $('ict-rv-act').addEventListener('click', (ev) => { const b = ev.target.closest('button'); if (!b) return; S.rv.act = S.rv.act === b.dataset.a ? '' : b.dataset.a; paintRv(); });
  $('ict-rv-g').addEventListener('click', (ev) => { const b = ev.target.closest('button'); if (!b) return; S.rv.grade = S.rv.grade === b.dataset.g ? '' : b.dataset.g; paintRv(); });
  $('ict-rv-tags').addEventListener('click', (ev) => { const b = ev.target.closest('button'); if (!b) return; const k = b.dataset.t; S.rv.tags.has(k) ? S.rv.tags.delete(k) : S.rv.tags.add(k); paintRv(); });
  $('ict-rv').addEventListener('submit', async (ev) => {
    ev.preventDefault(); const x = S.cur; if (!x) return;
    const num = (v, near) => { const n = window.msNum(v, near || x.entry); return isFinite(n) ? n : null; };
    S.desk.reviews[x.id] = { act: S.rv.act, grade: S.rv.grade, tags: [...S.rv.tags], fill: num($('ict-rv-fill').value), r: num($('ict-rv-r').value, 1), text: $('ict-rv-text').value.trim().slice(0, 3000), by: who, at: Math.floor(Date.now() / 1000), market: x.market, side: x.side, exec: x.replay ? 'replay' : 'live' };
    saveLocal(); render(); $('ict-tv-ex').innerHTML = execs(x, x.id) + (x.replay && !x.closed ? `<p class="ict-thru">${esc(rpThrough(x))}.</p>` : ''); const msg = $('ict-rv-msg'); msg.textContent = 'Saving…';
    try { const r = await push(); msg.textContent = r === 'synced' ? 'Saved and synced to GitHub.' : 'Saved in this browser. Connect GitHub on the desk to share it.'; }
    catch (e) { msg.textContent = `Saved in this browser; GitHub: ${e.message || e}`; }
  });
  $('ict-gh').addEventListener('click', async () => {
    const cur = tok(), t = await msAsk(cur ? 'GitHub connected. Paste a new token, or leave empty to disconnect.' : 'Paste a GitHub fine-grained token with Contents: read and write on vazxanana/macro-dashboard only. It stays in this browser and is used only to save desk reviews to the council data.', '');
    if (t === null) return;
    try { if (t.trim()) localStorage.setItem('msGhTok', t.trim()); else localStorage.removeItem('msGhTok'); } catch (e) {}
    render(); if (t.trim()) push().then(render).catch((e) => alert(`GitHub: ${e.message || e}`));
  });
  $('ict-sync-now').addEventListener('click', () => { $('ict-sync').textContent = 'Syncing…'; Promise.resolve(load()).then(() => push()).then((r) => { $('ict-sync').textContent = r === 'synced' ? 'Synced just now' : 'This browser only'; }).catch((e) => { $('ict-sync').textContent = `GitHub: ${e.message || e}`; }); });
  if (document.documentElement.dataset.ict) { if (!$('v-ict').hidden) fresh(); setInterval(() => { if (!document.hidden && !$('v-ict').hidden) fresh(); }, 120e3); addEventListener('hashchange', () => { if (location.hash === '#ict') render(); }); }
})();
