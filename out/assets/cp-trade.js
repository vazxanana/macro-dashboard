/* Trading from X Charts (24 Dec 2026, owner: "i want to be able to trade my accounts from charts pro, all connected by inside copy trader
   managing the risk"). The panel of the owner, and of an account with full access on its own accounts: a ticket with its lines on the chart, the trades opened here, and the accounts it copies to.
   It only asks: api/_chart-trade.js sizes, checks and sends, on demo accounts only, and every order carries its stop.
   window.CPTrade = { mount(host), toggle() }; the pure part (draft) is tested by tests/cp-trade.test.mjs. */
(function (root) {
  'use strict';
  // a first stop from the candles in use (one and a half average ranges) and a target at twice the risk
  function draft(B, side, px, dec) {
    const L = (B || []).slice(-15), r = L.length > 2 ? L.reduce((a, b) => a + b.high - b.low, 0) / L.length : px * 0.002, d = side === 'buy' ? 1 : -1, dist = Math.max(r * 1.5, px * 2e-4, 5 / 10 ** dec);
    return { stop: +(px - d * dist).toFixed(dec), target: +(px + 2 * d * dist).toFixed(dec) };
  }
  // a waiting order on the better side of the price is a limit, beyond it a stop
  const waits = (o, px) => ((px - o.entry) * (o.side === 'buy' ? 1 : -1) > 0 ? 'limit' : 'stop');
  // what is wrong with the ticket, in words; '' when nothing is
  function wrong(o, px) {
    const d = o.side === 'buy' ? 1 : -1, e = o.kind === 'limit' ? o.entry : px;
    if (!(px > 0)) return 'Waiting for a price.';
    if (o.kind === 'limit' && !(e > 0)) return 'Type the entry price.';
    if (!(o.stop > 0)) return 'Every trade needs a stop.';
    if (!((e - o.stop) * d > 0)) return `The stop must be ${d > 0 ? 'below' : 'above'} the entry.`;
    if (o.target != null && !((o.target - e) * d > 0)) return `The target must be ${d > 0 ? 'above' : 'below'} the entry.`;
    if (o.lots !== undefined && !(o.lots > 0)) return 'Type the size in lots.';
    if (o.kind === 'limit' && e === px) return 'The price is there now: choose Now.';
    if (o.only && o.only !== waits(o, px)) return `This ${o.side} ${o.only} order must stay ${(o.only === 'limit') === (d > 0) ? 'below' : 'above'} the price.`;
    return '';
  }
  const reward = (o, px) => { const e = o.kind === 'limit' ? o.entry : px, r = Math.abs(e - o.stop); return o.target != null && r > 0 ? Math.abs(o.target - e) / r : null; };
  // a change to a running or waiting trade: what is wrong with it ('' when nothing), and what to send (null = nothing changed)
  function editWrong(e, px) {
    const d = e.side === 'buy' ? 1 : -1; if (!(px > 0)) return 'Waiting for a price.';
    if (e.rest) return wrong({ side: e.side, only: e.type, kind: 'limit', entry: e.entry, stop: e.stop, target: e.target }, px);
    if (!(e.stop > 0)) return 'Every trade needs a stop.';
    if (e.stop !== e.was.stop && !((e.stop - e.was.stop) * d > 0)) return 'The stop of an open trade can only be moved closer to the price.';
    if (e.stop !== e.was.stop && !((px - e.stop) * d > 0)) return 'The stop is past the price.';
    if (e.target !== e.was.target && e.target != null && !((e.target - px) * d > 0)) return `The target must be ${d > 0 ? 'above' : 'below'} the price.`;
    return '';
  }
  function change(e) { const o = {}; for (const k of ['entry', 'stop', 'target']) if (e[k] !== e.was[k] && (k !== 'entry' || e.rest)) o[k] = e[k]; return Object.keys(o).length ? o : null; }
  // the target at `r` times the risk; it follows the entry and the stop until a target is typed or dragged
  function aim(o, px, dec) { const e = o.kind === 'limit' ? o.entry : px; if (!(o.r > 0) || !(e > 0) || !(o.stop > 0)) return o.target; const v = +(e + (e - o.stop) * o.r).toFixed(dec); return v > 0 ? v : o.target; }
  // the open result of every trade added up, a sum a currency; null = a copy has no figure
  function totals(trades) { const m = new Map(); for (const t of trades) for (const c of t.copies) if (c.state === 'open') m.set(c.ccy, c.pnl == null || m.get(c.ccy) === null ? null : (m.get(c.ccy) || 0) + c.pnl); return [...m]; }
  // the result as a multiple of what was risked, over the copies that have both
  function inR(copies) { const L = copies.filter((c) => c.state === 'open' && c.pnl != null && c.risk > 0); return L.length ? L.reduce((a, c) => a + c.pnl / c.risk, 0) / L.length : null; }
  const api = { draft, aim, totals, inR, waits, wrong, reward, editWrong, change };
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; return; }

  let H, el, tab = 'ticket', E = null, D = null, P = null, SENT = null, ACC = null, BK = null, busy = '', err = '', lines = [], timer = 0, drag = null, seq = 0, sentAt = 0, small = false;
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const mk = () => H.S.cells[H.S.act].k, dec = (k) => (H.C.BY[k] || { dec: 2 }).dec, fp = (v, k = mk()) => (v == null ? 'none' : H.C.fmtPx(v, dec(k)));
  const last = () => { const c = H.act(); if (!c || c.replay || c.past || c.stale) return null; const B = H.shown(c); return B.length ? B[B.length - 1].close : null; };
  const cash = (v, ccy) => (v == null ? 'not known' : `${v < 0 ? '−' : ''}${ccy === 'USD' ? '$' : ccy === 'GBP' ? '£' : ccy === 'EUR' ? '€' : ''}${Math.abs(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}${['USD', 'GBP', 'EUR'].includes(ccy) || !ccy ? '' : ' ' + ccy}`);
  const rr = (v) => `${v < 0 ? '−' : '+'}${Math.abs(v).toFixed(1)}R`, plus = (v, ccy) => (v > 0 ? '+' : '') + cash(v, ccy);
  const nameOf = (key) => { const a = ACC && ACC.accounts.find((x) => x.key === key); return a ? (alias(key) ? alias(key)+' · ' : '')+'Demo ' + (a.tail || '') : 'Demo account'; };
  const boss = () => (ACC && ACC.master ? ACC.master.key : null), tag = (key) => `<b>${esc(nameOf(key))}${key === boss() ? ' <i class="ct-m">Master</i>' : ''}</b>`, first = (l) => [...l].sort((a, b) => (b.key === boss()) - (a.key === boss()));
  // Account figures are read-only. Selecting a view never changes the copier.
  let offline = root.navigator?.onLine === false, networkEpoch = 0;
  let dock, pinned = false, feed, retry, snapshot, viewKey, monitor, message = '', failures = 0;
  const labelKey = (key, ref = '') => 'cp:label:' + key + ':' + ref;
  let prefs=new Map(),settingsEpoch=0;
  async function syncAccounts(change={}) {
    const epoch=++settingsEpoch;
    const data=await ask('account-prefs',change);
    if(epoch!==settingsEpoch||!Array.isArray(data.accounts))return;
    prefs=new Map(data.accounts.map(a=>[a.key,a]));
    for(const a of ACC?.accounts||[]) {
      const row=prefs.get(a.key);
      if(a.kind==='demo'&&row?.day&&Math.round(row.day*100)!==a.dayBps){
        a.dayBps=Math.round(row.day*100);P=null;
      }
    }
    renderMonitor();
    if(el&&!el.hidden&&!busy&&tab==='accounts'&&!el.querySelector('input:focus'))draw();
  }
  function alias(key, ref) {
    if(!ref&&prefs.get(key)?.label!=null)return prefs.get(key).label;
    try { return (localStorage.getItem(labelKey(key, ref)) || '').slice(0, 36); } catch { return ''; }
  }
  async function rename(ref,account=viewKey) {
    const a = snapshot?.accounts.find(x => x.key === account)||ACC?.accounts.find(x=>x.key===account);
    if (!a || (ref && !a.positions.some(p => p.ref === ref))) return;
    const value = root.prompt((ref ? 'Trade label on this device' : 'Account label across devices') + ' (36 characters). Leave blank to remove.', alias(a.key, ref));
    if (value === null) return;
    try {
      const key = labelKey(a.key, ref), clean = value.trim().slice(0, 36);
      if(!ref){
        try {await syncAccounts({account:a.key,label:clean});draw();}catch(e){root.alert(e.message);}
        return;
      }
      if (clean) localStorage.setItem(key, clean); else localStorage.removeItem(key);
    } catch { root.alert('Your browser could not save this label.'); return; }
    renderMonitor();
    draw();
  }
  function renderMonitor() {
    if(window.CPSmart)window.CPSmart.budget=null;
    if (!monitor) return;
    const list = snapshot?.accounts || [];
    const a = viewKey ? list.find(x => x.key === viewKey) : list.find(x => x.key === boss()) || list[0];
    const missing = !a && !!viewKey && !!snapshot;
    const readout = dock.querySelector('button');
    if (!a) {
      readout.last = null;
      dock.dataset.tone = 'quiet';
      readout.textContent = missing ? 'Account unavailable' : 'P&L · '+(feed && !snapshot ? 'Connecting…' : 'Offline');
      readout.title = 'Show Trade';
      if (!missing || !list.length) {
        monitor.optionsHTML = '';
        monitor.textContent = missing ? 'Selected account unavailable.' : message || 'Reading account figures…';
        return;
      }
      const choices = list.map(x => '<option value="'+esc(x.key)+'">'+esc([alias(x.key),x.kind === 'live' ? 'Live' : 'Demo',x.tail].filter(Boolean).join(' · '))+'</option>').join('');
      const picker = '<div class="ct-source"><select aria-label="Choose another account"><option selected disabled>Choose another account</option>'+choices+'</select></div>';
      if (monitor.optionsHTML !== picker) {
        monitor.optionsHTML = picker;
        monitor.innerHTML = 'Selected account unavailable.'+picker;
      }
      return;
    }
    viewKey = a.key;
    if (!el.hidden) {
      const selector = monitor.querySelector('select');
      const options = list.map(x => '<option value="'+esc(x.key)+'">'+esc([alias(x.key),x.kind === 'live' ? 'Live' : 'Demo',x.tail && '••'+x.tail].filter(Boolean).join(' · '))+'</option>').join('');
      if (!selector || monitor.optionsHTML !== options) {
        monitor.innerHTML = '<div class="ct-source"><select aria-label="View account profit and loss">'+options+'</select><button type="button" data-label="">Label</button></div><div class="ct-values"></div><div class="ct-meter"></div><details><summary>Open positions</summary><div class="ct-list"></div></details>';
        monitor.optionsHTML = options;
      }
      monitor.querySelector('select').value = viewKey;
    }
    const money = v => Number.isFinite(v) && !a.error ? '<em class="'+(v < 0 ? 'dn' : v > 0 ? 'up' : '')+'">'+esc(plus(v, a.currency))+'</em>' : '—';
    const positions = a.error ? [] : a.positions;
    const daily = snapshot.at?.slice(0,10) === new Date(Date.now()).toISOString().slice(0,10) ? a.today?.net : null;
    const identity = (alias(a.key) || (a.kind === 'live' ? 'Live' : 'Demo')) + (a.tail ? ' · '+a.tail : '');
    const config = ACC?.accounts.find(x => x.key === a.key && x.kind === 'demo');
    const tracking=prefs.get(a.key)?.day;
    const limit = config && !a.error && [daily,a.balance,a.floating].every(Number.isFinite) && a.balance > daily
      ? (a.balance-daily)*config.dayBps/10000 : null;
    const used = limit ? Math.max(0,-daily-a.floating)/limit*100 : null;
    if(window.CPSmart&&config?.on&&limit&&used!==null)window.CPSmart.budget={left:Math.max(0,limit*(85-used)/100),currency:a.currency,at:Date.parse(snapshot.at)};
    const blocked = config?.on===true && used !== null && used >= 85 - 1e-9;
    const tone = blocked ? 'blocked' : a.error || !Number.isFinite(a.floating) ? 'quiet' : a.floating > 0 ? 'gain' : a.floating < 0 ? 'loss' : 'flat';
    if (dock.dataset.tone !== tone) dock.dataset.tone = tone;
    const content = '<span class="ct-id"><b>'+esc(identity)+'</b></span>'+
      (blocked ? '<span class="ct-lock">Orders blocked</span>' : '')+
      '<span class="ct-open"><span>'+(a.error ? '—' : positions.length)+' open</span> '+money(a.floating)+'</span>'+
      '<span class="ct-day"><span>Today</span> '+money(daily)+'</span>';
    if (readout.last !== content) { readout.innerHTML = content; readout.last = content; }
    readout.title = identity+' · Open P&L and trades closed today (UTC). Show Trade';
    if (el.hidden) return;
    const figures = '<div><small>Open P&L</small>'+money(a.floating)+'</div><div><small>Closed today · UTC</small>'+money(daily)+'</div>';
    const values = monitor.querySelector('.ct-values');
    if (values.last !== figures) { values.innerHTML = figures; values.last = figures; }
    const meter = monitor.querySelector('.ct-meter');
    if (limit) {
      const status = !config.on ? 'Tracking only' : blocked ? 'Orders blocked' : 'Loss '+Math.floor(used)+'%';
      meter.innerHTML = '<div><b>'+status+'</b><span>85% stop · '+esc(cash(limit*.85,a.currency))+'</span></div><div class="ct-bar"><i style="width:'+Math.min(100,used)+'%"></i></div><small>Daily limit '+esc(cash(limit,a.currency))+' · '+config.dayBps/100+'%</small>';
    } else meter.textContent = config ? 'Daily loss unavailable' : tracking ? 'Daily limit '+tracking+'% · tracking only' : '';
    monitor.querySelector('summary').textContent = a.error ? 'Account unavailable' : positions.length+' open · '+(a.kind === 'live' ? 'Live account · view only' : 'Demo account')+(snapshot.more ? ' · '+snapshot.more+' accounts omitted' : '');
    const box = monitor.querySelector('.ct-list');
    if (!box.closest('details').open) {
      if (box.last) { box.replaceChildren(); box.last = null; }
      return;
    }
    const rows = positions.map(p => '<div><button type="button" data-label="'+esc(p.ref)+'">'+esc(p.symbol || 'Position')+' · '+(p.side === 'buy' ? 'Buy' : 'Sell')+'<small>'+esc(alias(a.key,p.ref) || 'Add label')+'</small></button>'+money(p.pnl)+'</div>').join('')+
      '<small>All positions on this account. Open P&L follows prices between broker updates. Viewing an account does not change where demo orders go.</small>';
    if (box.last !== rows) {
      const focus = box.contains(document.activeElement) && document.activeElement.dataset.label;
      box.innerHTML = rows; box.last = rows;
      if (focus) Array.from(box.querySelectorAll('button')).find(b => b.dataset.label === focus)?.focus({preventScroll:true});
    }
  }
  function suspend() {
    clearTimeout(retry); feed?.abort(); feed = null; snapshot = null;
    message = offline ? 'Offline. Account figures will refresh when you reconnect.' : 'Waiting for account figures…'; renderMonitor();
  }
  function networkChanged(down) {
    if (offline === down) return;
    offline = down; networkEpoch++;
    if (down) {
      // Drop the stale order preview and figures. Do not retry any trade action.
      seq++; P = null; BK = null; E = null;
      suspend();
      if (!el.hidden) draw();
      return;
    }
    failures = 0;
    connect();
    if (!el.hidden && !document.hidden) { readAcc(); readBook(true); }
  }
  async function connect() {
    if (offline) { suspend(); return; }
    if (document.hidden || (el.hidden && !pinned) || feed) return;
    clearTimeout(retry);
    const ctl = feed = new AbortController();
    message = 'Connecting to cTrader…';
    renderMonitor();
    let watchdog, delay = 0, latest = 0;
    ctl.signal.addEventListener('abort', () => clearTimeout(watchdog), {once:true});
    const renew = () => { clearTimeout(watchdog); watchdog = setTimeout(() => ctl.abort(), 35000); };
    try {
      renew();
      const r = await fetch('/api/ctrader-link', {method:'POST',credentials:'same-origin',cache:'no-store',signal:ctl.signal,
        headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'obsidian-v3-all'})});
      if (feed !== ctl || ctl.signal.aborted) return;
      if ([401,403].includes(r.status)) { message = 'Account figures unavailable.'; return; }
      if (!r.ok) throw Error();
      if (!r.headers.get('content-type')?.includes('text/event-stream')) {
        const j = await r.json();
        if (feed !== ctl) return;
        message = j.state === 'not-linked' ? 'No account connected.' : 'Reconnect cTrader on the Live page.'; return;
      }
      const reader = r.body.getReader(), decoder = new TextDecoder();
      let buffer = '';
      while (!ctl.signal.aborted) {
        const {done,value} = await reader.read();
        if (feed !== ctl || ctl.signal.aborted) break;
        if (done) break;
        buffer += decoder.decode(value,{stream:true});
        const lines = buffer.split('\n'); buffer = lines.pop();
        for (const line of lines) {
          if (!line.startsWith('data:')) continue;
          const data = JSON.parse(line.slice(5));
          if (data === 1) { if (snapshot) renew(); if (snapshot?.at && snapshot.at.slice(0,10) !== new Date(Date.now()).toISOString().slice(0,10)) throw Error(); continue; }
          if (data.state !== 'verified' || !Array.isArray(data.accounts)) throw Error();
          if (feed !== ctl) return;
          const stamp = Date.parse(data.at);
          if (!Number.isFinite(stamp) || stamp < latest) continue;
          latest = stamp; renew();
          failures = 0; if(!snapshot)syncAccounts().catch(()=>{}); snapshot = data; message = 'No connected accounts.'; renderMonitor();
        }
      }
      throw Error();
    } catch {
      if (feed === ctl) { delay = Math.min(30000, 1500 * 2 ** Math.min(5, failures++)); message = 'Account feed paused · reconnecting…'; }
    } finally {
      clearTimeout(watchdog); ctl.abort();
      if (feed === ctl) {
        feed = null; snapshot = null; renderMonitor();
        if (delay) retry = setTimeout(connect, delay);
      }
    }
  }


  async function ask(action, body, signal) {
    if (offline) throw Error('Offline. Reconnect before using Trade.');
    let r, j; try { r = await fetch('/api/ctrader-link', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action, ...body }), ...(signal ? {signal} : {}) }); j = await r.json(); } catch (e) { throw Error(action === 'chart-send' ? 'No answer came back. Look under Open before you send again.' : 'The site could not be reached. Try again.'); }
    if (!r.ok) throw Object.assign(Error(j?.error || 'That did not work. Try again.'),{status:r.status});
    if (j.state === 'reconnect') throw Error('Reconnect cTrader on the Live page first, with trading access.'); return j;
  }
  // one request at a time; `what` names the button that waits
  async function run(what, fn) { if (busy) return; busy = what; err = ''; draw(); try { await fn(); } catch (e) { err = e.message; } finally { busy = ''; draw(); } }

  // ---- lines on the charts of this market: the ticket's can be dragged ----
  const colour = (n, d) => getComputedStyle(document.documentElement).getPropertyValue(n).trim() || d;
  function paint() {
    for (const l of lines) try { l.s.removePriceLine(l.l); } catch (e) {} lines = [];
    if (!el || el.hidden) return; const up = colour('--buy', '#2fbf8f'), dn = colour('--sell', '#f2576f'), ink = colour('--au-ink-2', '#9aa0a6');
    const add = (k, price, color, title, style, part, id) => { if (price > 0) for (const c of H.cells()) if (H.S.cells[c.i].k === k && !c.replay) try { const s = c.over || c.series; lines.push({ s, part, id, price, k, l: s.createPriceLine({ price, color, lineWidth: part && (!id || (E && E.id === id)) ? 2 : 1, lineStyle: style, axisLabelVisible: true, title }) }); } catch (e) {} };
    if (D && tab === 'ticket') { if (D.kind === 'limit') add(D.k, D.entry, ink, 'Entry', 2, 'entry'); const p = P && first(P.plans).find((x) => x.ok), r = p && reward(D, last()); add(D.k, D.stop, dn, p ? 'Stop ' + cash(-p.risk, p.ccy) : 'Stop', 0, 'stop'); add(D.k, D.target, up, r ? 'Target ' + plus(p.risk * r, p.ccy) : 'Target', 0, 'target'); }
    for (const t of (BK && BK.trades) || []) { const c = lead(t); if (!c) continue; const e = E && E.id === t.ticket ? E : null, rest = c.state === 'resting', can = rest || c.state === 'open', side = t.side === 'buy' ? 'Buy' : 'Sell', id = can ? t.ticket : undefined;
      add(t.market, e ? e.entry : c.price, ink, rest ? `${side} ${t.kind === 'stop' ? 'stop' : 'limit'} ×${t.copies.length}` : `${t.side === 'buy' ? 'Bought' : 'Sold'} ×${t.copies.length}${c.pnl != null ? ' ' + plus(c.pnl, c.ccy) : ''}`, rest ? 2 : 0, rest ? 'entry' : undefined, id); add(t.market, e ? e.stop : c.stop, dn, 'SL', e ? 0 : 2, can ? 'stop' : undefined, id); add(t.market, e ? e.target : c.target, up, 'TP', e ? 0 : 2, can ? 'target' : undefined, id); }
  }
  // the copy the chart shows: the master's when there is one
  const lead = (t) => { const l = first(t.copies); return l.find((x) => x.state === 'open') || l.find((x) => x.state === 'resting') || l[0]; };
  // opens a trade's levels for changing; nothing is sent before Save
  function edit(id) { const t = BK && BK.trades.find((x) => x.ticket === id), c = t && lead(t); if (!c || !['open', 'resting'].includes(c.state)) return null; const v = { entry: c.price, stop: c.stop, target: c.target ?? null }; err = ''; return (E = { id, k: t.market, side: t.side, type: t.kind === 'stop' ? 'stop' : 'limit', typed: t.copies.some((x) => x.typed), rest: c.state === 'resting', ...v, was: v }); }
  function near(e) {
    if (el.hidden || busy) return null;
    const c = H.cells().find((x) => !x.replay && x.host.contains(e.target)); if (!c) return null;
    const y = e.clientY - c.host.getBoundingClientRect().top, s = c.over || c.series, reach = e.pointerType === 'touch' ? 16 : 7;
    const hit = lines.filter((l) => l.s === s && l.part).map((l) => ({ c, s, p: l.part, id: l.id, d: Math.abs((s.priceToCoordinate(l.l.options().price) ?? 1e9) - y) })).sort((a, b) => a.d - b.d || !!a.id - !!b.id)[0];
    return hit && hit.d <= reach ? hit : null;
  }
  function onDown(e) { if (e.button) return; const h = near(e); if (!h) return; e.preventDefault(); e.stopImmediatePropagation(); if (h.id && !(E && E.id === h.id)) { if (!edit(h.id)) return; tab = 'open'; draw(); } drag = h; }
  function onMove(e) {
    if (!drag) { if (e.pointerType === 'mouse' && lines.length && !el.hidden) { const h = near(e); document.documentElement.toggleAttribute('data-trade-grab', !!h); } return; }
    e.preventDefault(); e.stopImmediatePropagation(); const v = drag.s.coordinateToPrice(e.clientY - drag.c.host.getBoundingClientRect().top); if (!(v > 0)) return;
    const o = drag.id ? E : D; if (!o) return; o[drag.p] = +(+v).toFixed(dec(o.k)); if (!drag.id) { resetCheck(); if (drag.p === 'target') delete D.r; else if (D.r) { D.target = aim(D, last(), dec(D.k)); lines.filter((l) => l.part === 'target' && !l.id).forEach((l) => l.l.applyOptions({ price: D.target })); const j = el.querySelector('[data-f="target"]'); if (j) j.value = fp(D.target, D.k); } } lines.filter((l) => l.part === drag.p && l.id === drag.id).forEach((l) => l.l.applyOptions({ price: o[drag.p] })); const i = el.querySelector(`[data-${drag.id ? 'e' : 'f'}="${drag.p}"]`); if (i) i.value = fp(o[drag.p], o.k); if (drag.id) editHint(); else hint();
  }
  function onUp(e) { if (!drag) return; e.stopImmediatePropagation(); if (drag.id) small = false; drag = null; draw(); }

  // ---- the panel ----
  function begin(side) { const px = last(), k = mk(); SENT = null; err = ''; if (!(px > 0)) { D = null; err = 'No live price on this chart yet.'; return; } D = { k, side, r: 2, kind: 'now', entry: null, ...(D && D.lots > 0 && D.k === k ? { lots: D.lots } : {}), ...draft(H.shown(H.act()), side, px, dec(k)) }; P = null; }
  const problem = () => { if (offline) return 'Reconnect to check this trade.'; const px = last(); return D ? (mk() !== D.k ? `The chart in use is now ${H.C.labelOf(mk())}. This ticket is for ${H.C.labelOf(D.k)}.` : wrong(D, px)) : ''; };
  function hint() { const h = el.querySelector('.ct-hint'), b = el.querySelector('[data-a="check"]'), w = problem(); if (h) { const r = reward(D, last()); const type = D.kind === 'limit' ? `This is a ${D.side} ${waits(D, last())} order. ` : ''; h.textContent = w || type + (r != null ? `Target is ${r.toFixed(1)} times the risk. Drag the lines on the chart to change it.` : 'No target: only the stop closes this trade.'); h.classList.toggle('bad', !!w); } if (b) b.disabled = !!w || !!busy; const x = el.querySelector('.ct-plan'); if (x && !P) x.remove(); }
  const on = () => (ACC ? ACC.accounts.filter((a) => a.on) : []);
  function ticket() {
    const side = (s, t) => `<button type="button" class="ct-${s}" data-side="${s}" aria-pressed="${!!D && D.side === s}">${t}</button>`;
    let h = `<div class="ct-sides" role="group" aria-label="Side">${side('buy', 'Buy')}${side('sell', 'Sell')}</div>`;
    if (SENT) return h + sent();
    if (!D) return h + `<p class="ct-n">${ACC && !on().length ? 'Switch on at least one account under Accounts, then pick Buy or Sell.' : 'Pick Buy or Sell. The stop and the target appear on the chart, and nothing is sent until you confirm.'}</p>`;
    const f = (k, t, v, extra) => `<label>${t}<input type="text" inputmode="decimal" autocomplete="off" data-f="${k}" value="${v == null ? '' : esc(fp(v, D.k))}"${extra || ''}></label>`;
    h += `<div class="ct-seg" role="group" aria-label="When"><button type="button" data-kind="now" aria-pressed="${D.kind === 'now'}">Now</button><button type="button" data-kind="limit" aria-pressed="${D.kind === 'limit'}">At a price</button></div>
      <div class="ct-f">${D.kind === 'limit' ? f('entry', 'Entry', D.entry) : ''}${f('stop', 'Stop', D.stop)}${f('target', 'Target', D.target, ' placeholder="None"')}</div>
      <div class="ct-rs" role="group" aria-label="Target as a multiple of the risk">${[1, 2, 3].map((r) => `<button type="button" data-rr="${r}" aria-pressed="${D.r === r}">${r}R</button>`).join('')}<button type="button" data-rr="0" aria-pressed="${D.target == null}">None</button></div>
      <div class="ct-f ct-size"><label>Lots<span class="ct-st"><button type="button" data-step="-1" aria-label="Less, by 0.01 lots">−</button><input type="text" inputmode="decimal" autocomplete="off" data-l value="${D.lots > 0 ? D.lots : ''}" placeholder="By risk"><button type="button" data-step="1" aria-label="More, by 0.01 lots">+</button></span></label></div><p class="ct-n">${D.lots > 0 ? (boss() ? 'Your size on the master. The slaves are sized by their own risk.' : 'The same size on every account.') : 'Empty: each account is sized by its own risk.'}</p><p class="ct-hint" role="status"></p>`;
    if (P) h += plan(); else h += `<button type="button" class="ct-go" data-a="check">${busy === 'check' ? 'Checking your accounts…' : 'Check the size on each account'}</button>`;
    return h;
  }
  function plan() {
    const ok = P.plans.filter((p) => p.ok), left = Math.max(0, Math.ceil((P.until - Date.now()) / 1000));
    if (!P.plans.length) return '<p class="ct-n">No account is switched on. Choose them under Accounts.</p>';
    return `<div class="ct-plan"><p class="ct-n">Estimated sizes. Each account is checked again when you confirm.</p><ul>${first(P.plans).map((p) => `<li${p.ok ? '' : ' class="no"'}>${tag(p.key)}<span>${p.ok ? `${p.lots} lots<small>risks ${cash(p.risk, p.ccy)}${reward(D, last()) ? ', to make ' + cash(p.risk * reward(D, last()), p.ccy) : ''}</small>` : `Left out<small>${esc(p.why)}${p.need ? `: it needs about ${cash(p.need, p.ccy)}` : ''}</small>`}</span></li>`).join('')}</ul>
      ${ok.length && !P.ticket ? '<p class="ct-n bad">The master cannot take this trade, so nothing is copied.</p>' : ''}${P.ticket ? `<button type="button" class="ct-go ct-${D.side}" data-a="send"${left && !busy ? '' : ' disabled'}>${busy === 'send' ? 'Sending…' : left ? `${D.side === 'buy' ? 'Buy' : 'Sell'} ${esc(H.C.labelOf(D.k))} on ${ok.length} account${ok.length === 1 ? '' : 's'}` : 'This check is a minute old'}</button>` : ''}
      <button type="button" class="ct-q" data-a="check">${busy === 'check' ? 'Checking…' : 'Check again'}</button></div>`;
  }
  const WORD = { open: 'Open', resting: 'Waiting at its price', skipped: 'Left out', refused: 'Refused', missed: 'Not filled', closed: 'Closed', unconfirmed: 'Not confirmed' };
  function sent() { return `<div class="ct-plan" role="status"><ul>${first(SENT).map((r) => `<li${['open', 'resting'].includes(r.state) ? '' : ' class="no"'}>${tag(r.key)}<span>${WORD[r.state] || 'Not sent'}<small>${r.why ? esc(r.why) : `${r.lots} lots, risks ${cash(r.risk, r.ccy)}`}</small></span></li>`).join('')}</ul><button type="button" class="ct-q" data-a="open">See open trades</button></div>`; }
  function editHint() {
    const h = el.querySelector('.ct-eh'), b = el.querySelector('[data-a="save"]'); if (!E || !h) return; const w = mk() === E.k ? editWrong(E, last()) : `Open ${H.C.labelOf(E.k)} on the chart to change this trade.`, c = change(E);
    h.textContent = w || (!c ? 'Drag its lines on the chart or type the prices.' : E.rest ? (E.typed ? 'Your own size stays as it is, so its risk changes with the stop.' : 'Every copy is sized again, so its risk stays the same.') : 'Applies to every copy.'); h.classList.toggle('bad', !!w); if (b) b.disabled = !!w || !c || !!busy;
  }
  function editor() {
    const f = (k, t) => `<label>${t}<input type="text" inputmode="decimal" autocomplete="off" data-e="${k}" value="${E[k] == null ? '' : esc(fp(E[k], E.k))}"${k === 'target' ? ' placeholder="None"' : ''}></label>`;
    return `<div class="ct-ed"><div class="ct-f">${E.rest ? f('entry', 'Entry') : ''}${f('stop', 'Stop')}${f('target', 'Target')}</div><p class="ct-hint ct-eh" role="status"></p><div class="ct-act"><button type="button" data-a="undo">Cancel</button><button type="button" class="ct-save" data-a="save">${busy === 'act' ? 'Saving…' : 'Save'}</button></div></div>`;
  }
  // The panel and private review card share a single, consumable group.
  let group = null, groupNotice = '';
  const groupNames = {halfProtect:'Close half of each position then move remaining stops to entry',half:'Close half of each position',breakeven:'Move stops to breakeven',cancel:'Cancel pending orders', positions:'Close open positions', flatten:'Close positions and cancel pending orders'};
  function validGroupFilter(q) {
    return (!Object.hasOwn(q,'side')||(['buy','sell'].includes(q.side)&&q.mode!=='flatten')) &&
      (!Object.hasOwn(q,'orderKind')||(['limit','stop'].includes(q.orderKind)&&q.mode==='cancel'));
  }
  function combinedFilters(actions,named) {
    if(!Array.isArray(actions)||actions.length<2||actions.length>4)return null;
    const filters=[];
    for(const item of actions){
      if(!item||typeof item!=='object'||Array.isArray(item))return null;
      const f={...item};
      if(named&&(!Object.hasOwn(f,'market')||typeof f.market!=='string'||!Object.hasOwn(H.C.BY,f.market)))return null;
      if(!['cancel','positions','breakeven','half'].includes(f.mode)||!validGroupFilter(f)||
         Object.keys(f).some(k=>!(named&&k==='market')&&!['mode','side','orderKind'].includes(k)))return null;
      // Reject overlapping instructions even if the current book happens
      // to contain no ticket in the intersection.
      if(filters.some(a=>a.market===f.market&&(a.mode==='cancel')===(f.mode==='cancel')&&(!a.side||!f.side||a.side===f.side)&&
         (!a.orderKind||!f.orderKind||a.orderKind===f.orderKind)))return null;
      filters.push(Object.freeze(f));
    }
    return Object.freeze(filters);
  }
  function groupStepLabel(f) {
    return groupLabel(f)+(f.market?' on '+H.C.labelOf(f.market):'');
  }
  function groupLabel(q) {
    if(q.mode==='combined')return q.actions.map(groupStepLabel).join(' → ');
    if (q.mode==='halfProtect'&&q.side) return 'Close half of each '+(q.side==='buy'?'long':'short')+' position then move remaining stops to entry';
    if (q.mode==='half'&&q.side) return 'Close half of each '+(q.side==='buy'?'long':'short')+' position';
    if (q.mode==='breakeven'&&q.side) return 'Move '+(q.side==='buy'?'long':'short')+' stops to breakeven';
    if (q.mode==='positions'&&q.side) return 'Close '+(q.side==='buy'?'long':'short')+' positions';
    if (q.mode==='cancel'&&(q.side||q.orderKind))
      return ['Cancel',q.orderKind?'':'pending',q.side,q.orderKind,'orders'].filter(Boolean).join(' ');
    return groupNames[q.mode];
  }
  function groupRows(book, q) {
    if(q.mode==='combined'){
      const named=q.scope==='named';
      // The server addresses a ticket by ID. Reject inconsistent market
      // assignments before filtering the book to individual steps.
      if(named&&Array.isArray(book?.trades)&&new Set(book.trades.map(t=>t.ticket)).size!==book.trades.length)
        throw Error('Duplicate tickets in Open. Refresh the order list first.');
      return q.actions.flatMap((filter,index)=>{
        const matches=groupRows(book,{...filter,scope:named?'chart':q.scope,market:named?filter.market:q.market});
        if(!matches.length)throw Error('No matching tickets for step '+(index+1)+' ('+groupStepLabel(filter)+'). Nothing sent.');
        return matches.map(t=>({...t,step:index}));
      });
    }
    if(q.mode==='halfProtect'&&book?.checkedHalfRemainders!==true)
      throw Error('Cannot verify remaining sizes on this connection. Nothing sent.');
    if (book?.checkedGroups !== true) throw Error('Group checks are unavailable. Refresh X Charts and try again.');
    if (book.incomplete !== false || !Array.isArray(book.bad) || book.bad.length || !Array.isArray(book.trades))
      throw Error('Some accounts could not be verified. Refresh Open first.');
    const rows = [], seen = new Set();
    for (const t of book.trades) {
      if (q.stopTickets && !q.stopTickets.has(t.ticket)) continue;
      if (q.scope === 'chart' && t.market !== q.market) continue;
      if (!H.C.BY[t.market] || !['buy','sell'].includes(t.side) || !/^[A-Za-z0-9_-]{16}$/.test(t.ticket) ||
          seen.has(t.ticket) || !t.copies?.length || t.copies.length > 12)
        throw Error('Check the listed tickets in Open before trying again.');
      seen.add(t.ticket);
      // Check identity before filtering. A duplicate ticket cannot be hidden
      // by putting its second occurrence on the opposite side.
      if (q.side && t.side!==q.side) continue;
      if (q.orderKind && t.kind!==q.orderKind) continue;
      const copies = t.copies.map(({key,state,lots,price,stop,target}) => ({key,state,lots,price,stop,target}))
        .sort((a,b)=>a.key < b.key ? -1 : a.key > b.key ? 1 : 0);
      if (copies.some((c,i)=>!['open','resting'].includes(c.state) || !/^[A-Za-z0-9_-]{43}$/.test(c.key) ||
        c.key === copies[i-1]?.key || !Number.isFinite(c.lots) || c.lots <= 0))
        throw Error('Check the account copies in Open before trying again.');
      if (q.mode !== 'flatten') {
        if (copies.some(c=>c.state !== copies[0].state)) throw Error('One ticket has both waiting and filled copies. Review it separately under Open.');
        if (copies[0].state !== (q.mode === 'cancel' ? 'resting' : 'open')) continue;
      }
      if(q.mode==='breakeven'||q.mode==='halfProtect'){
        if(copies.some(c=>!Number.isFinite(c.price)||c.price<=0||
           (c.stop!=null&&(!Number.isFinite(c.stop)||c.stop<0))))
          throw Error('Check entry and stop prices in Open before moving stops.');
        const protectedCopies=copies.filter(c=>c.stop>0&&(t.side==='buy'?c.stop>=c.price:c.stop<=c.price));
        if(q.mode==='breakeven'&&protectedCopies.length===copies.length)continue;
        if(protectedCopies.length)throw Error('Some copies already have a stop at entry or better. Review this ticket separately.');
      }
      rows.push({ticket:t.ticket,market:t.market,side:t.side,kind:t.kind,at:t.at,copies});
    }
    return rows.sort((a,b)=>a.ticket < b.ticket ? -1 : a.ticket > b.ticket ? 1 : 0);
  }
  function sameGroup(g) {
    try { return JSON.stringify(groupRows(BK,g)) === JSON.stringify(g.rows); } catch { return false; }
  }
  function groupMode(g,t) {
    return g.mode==='combined'?g.actions[t.step].mode:g.mode;
  }
  function copyReview(g,t,c) {
    const mode=groupMode(g,t);
    if(mode==='breakeven')return 'Stop '+(c.stop?fp(c.stop,t.market):'none')+' → entry '+fp(c.price,t.market);
    if(mode==='halfProtect')return 'Close half · stop '+(c.stop?fp(c.stop,t.market):'none')+' → entry '+fp(c.price,t.market);
    if(mode==='half')return 'Close half at market · current size';
    return c.state==='open'?'Close at market':'Cancel pending';
  }
  function groupView(g) {
    const list = g.rows.map(t=>'<li class="ct-t"><b>'+esc(H.C.labelOf(t.market))+' · '+esc(t.side)+'</b> <small>'+esc(t.ticket)+'</small><ul>'+
      t.copies.map(c=>'<li>'+(ACC?.accounts?.some(a=>a.key===c.key)?tag(c.key):'<b>Demo …'+esc(c.key.slice(-6))+'</b>')+'<span>'+
        esc(copyReview(g,t,c))+' · '+esc(String(c.lots))+' lots'+
        (c.price&&groupMode(g,t)!=='breakeven'?' at '+fp(c.price,t.market):'')+'</span></li>').join('')+'</ul></li>').join('');
    return '<h4>Demo review</h4><p class="ct-n">'+esc(g.summary)+'</p><ul class="ct-l">'+list+
      '</ul><button type="button" class="ct-go" data-a="group-review">Review and confirm</button>'+
      '<button type="button" class="ct-q" data-a="group-back">Back to open orders</button>';
  }
  async function confirmGroup(g) {
    if (group !== g || busy) return;
    group = null;
    await run('group', async () => {
      const current = () => g.current() && !el.hidden && !small && tab === 'open' && !offline && !document.hidden;
      const expired = 'The review expired or the chart changed. Ask again.';
      if (!current()) throw Error(expired);
      const question = g.summary+' Apply these changes to the listed demo accounts now?';
      if (!(await (root.msConfirm ? root.msConfirm(question,{title:'Confirm demo changes',ok:g.mode==='combined'?'Confirm demo changes':groupLabel(g),danger:true}) : root.confirm(question)))) {
        groupNotice = 'Review dismissed. Nothing sent.'; return;
      }
      if (!current()) throw Error(expired);
      const fresh = await ask('chart-book');
      if((g.mode==='halfProtect'||g.stopTickets)&&!g.sameAccounts(await ask('chart-accounts')))throw Error(expired);
      if (!current()) throw Error(expired);
      BK = fresh;
      if (JSON.stringify(groupRows(fresh,g)) !== JSON.stringify(g.rows)) throw Error('The order list changed. Nothing sent. Review it again.');
      groupNotice = await submitGroup(g,current);
      await readBook(true);
    });
  }
  // Reads can be stopped immediately. A submitted operation may already
  // have reached the broker, so wait for its receipt and never resend it.
  async function reviewRead(control) {
    const controller=new AbortController();
    const cancel=()=>controller.abort();
    if(control)control.cancelRead=cancel;
    const timer=setTimeout(cancel,10000);
    try{
      const cancelled=new Promise((_,reject)=>controller.signal.addEventListener('abort',()=>reject(Error('Read stopped')),{once:true}));
      return await Promise.race([cancelled,Promise.all(['chart-book','chart-accounts'].map(a=>ask(a,undefined,controller.signal)))]);
    }finally{
      clearTimeout(timer);
      if(control)control.cancelRead=null;
    }
  }
  async function reviewWrite(action,body,control) {
    const controller=new AbortController();
    let timer;
    try{
      const deadline=new Promise((_,reject)=>{
        timer=setTimeout(()=>{
          if(control)control.timedOut=true;
          reject(Object.assign(Error('Broker response timed out. The request may still complete. Check Open and cTrader before trying again.'),{timedOut:true}));
          controller.abort();
        },20000);
      });
      return await Promise.race([ask(action,body,controller.signal),deadline]);
    }finally{clearTimeout(timer);}
  }
  async function submitGroup(g,current,onUnfinished,control) {
    const paired=g.mode==='halfProtect', remaining=paired?[]:null;
    const done=await runGroupPass(g,current,remaining,control);
    const total=g.rows.length;
    if(paired){
      const check=' Check Open and cTrader before retrying.';
      if(done!==total)return 'Stopped. Verified reductions on '+done+' of '+total+' tickets. Some sizes may have changed. No stops submitted.'+check;
      const reduced='Reduced '+done+' demo tickets.';
      const stale=reduced+' Could not verify the remaining positions. No stops submitted.'+check;
      const cancelled=reduced+' Stopped before moving any stops.'+check;
      if(!current())return control?.stopped?cancelled:stale;
      try{
        control?.notify('Checking all remaining sizes before moving stops…');
        if(!current())return control?.stopped?cancelled:stale;
        const [book,accounts]=await reviewRead(control);
        if(!current()||!g.sameAccounts(accounts)||
            JSON.stringify(groupRows(book,g))!==JSON.stringify(remaining))return stale;
        BK=book;
      }catch{return control?.stopped?cancelled:stale;}
      const moved=await runGroupPass({...g,mode:'breakeven',rows:remaining},current,null,control);
      if(moved<total&&current())onUnfinished?.(remaining.slice(moved));
      return moved===total?reduced+' Moved the remaining stops to entry on all '+total+' tickets.':
        reduced+' Stopped. Verified stops at entry on '+moved+' of '+total+' tickets.'+check;
    }
    return done!==total ? 'Stopped. Confirmed '+done+' of '+total+' tickets. Other copies may have changed. Check Open and cTrader before retrying.'
      : 'Confirmed '+done+' demo ticket'+(done===1?'':'s')+'. '+groupLabel(g)+' completed.';
  }
  async function runGroupPass(g,current,remaining,control) {
    let done = 0;
    for (const t of g.rows) {
      const mode=remaining?'half':groupMode(g,t);
      const act={half:'half',positions:'close-open',cancel:'cancel',flatten:'close',breakeven:'breakeven'}[mode];
      if (!act||!current()) { break; }
      const expectedKeys = t.copies.map(c=>c.key);
      try {
        const move=act==='breakeven';
        const sizes=(move||act==='half')?{expectedLots:Object.fromEntries(t.copies.map(c=>[c.key,c.lots]))}:{};
        const action={half:'Close half',positions:'Close position',cancel:'Cancel pending',flatten:'Close or cancel',breakeven:'Move stop to entry'}[mode];
        control?.notify(action+' · ticket '+(done+1)+' of '+g.rows.length+' · '+H.C.labelOf(t.market));
        if(!current())break;
        const {results} = await reviewWrite('chart-manage',{trade:t.ticket,act,expectedKeys,...sizes},control);
        if (!Array.isArray(results)||results.length !== expectedKeys.length ||
          !t.copies.every(c=>results.some(r=>r.key===c.key && !r.why &&
            (act==='half'?r.state==='part':move?r.state==='moved'&&Number.isFinite(r.stop)&&r.stop>0&&Math.abs(r.stop-c.price)<=1e-9:
              r.state===(c.state==='open'?'closed':'cancelled'))))) { break; }
        if(remaining){
          const copies=t.copies.map(c=>({...c,lots:results.find(r=>r.key===c.key).remainingLots}));
          if(!copies.every((c,i)=>Number.isFinite(c.lots)&&c.lots>=t.copies[i].lots/2&&c.lots<t.copies[i].lots))break;
          remaining.push({...t,copies});
        }
        done++;
      } catch { break; }
    }
    return done;
  }
  function reviewDemoGroup(outcome,g,data) {
    const keys=[...new Set(g.rows.flatMap(t=>t.copies.map(c=>c.key)))];
    function accounts(book){
      if(!Array.isArray(book?.accounts))return null;
      const map=new Map();
      for(const key of keys){
        const matches=book.accounts.filter(a=>a?.key===key);
        if(matches.length!==1||matches[0].kind!=='demo')return null;
        map.set(key,String(matches[0].tail||key.slice(-6)));
      }
      return map;
    }
    const original=accounts(data);
    if(!original){
      if(g.mode==='halfProtect'){group=null;draw();return {ok:false,text:'Demo accounts could not be verified. Nothing sent.'};}
      return outcome;
    }
    const sameAccounts=book=>{
      const latest=accounts(book);
      return !!latest&&keys.every(k=>latest.get(k)===original.get(k));
    };
    if(g.mode==='halfProtect'||g.stopTickets)g.sameAccounts=sameAccounts;
    const current=()=>g.current()&&!el.hidden&&!small&&tab==='open'&&!offline&&!document.hidden&&
      !drag&&!P&&!E&&!accountReview&&!el.querySelector('input:focus')&&H.allowed?.()!==false&&
      !H.act().replay&&!H.act().past&&!H.act().stale&&(!ACC||sameAccounts(ACC));
    const valid=()=>group===g&&!busy&&current()&&sameGroup(g);
    if(!valid())return outcome;
    const lines=[g.summary];
    let step;
    for(const t of g.rows){
      if(g.mode==='combined'&&step!==t.step){
        step=t.step;
        lines.push('Step '+(step+1)+' · '+groupStepLabel(g.actions[step]));
      }
      lines.push(H.C.labelOf(t.market)+' · '+t.side+' · '+t.kind+' · '+t.ticket);
      const moving=['breakeven','halfProtect'].includes(groupMode(g,t));
      for(const c of t.copies)lines.push(copyReview(g,t,c)+
        ' · Demo …'+original.get(c.key)+' · '+c.lots+' lots'+(!moving&&c.price?' at '+fp(c.price,t.market):''));
    }
    const stale='The demo review expired or the tickets or accounts changed. Nothing sent. Refresh Open and review again.';
    let running=false;
    const control={stopped:false,timedOut:false,cancelRead:null};
    const stop=()=>{
      if(!running||control.stopped)return false;
      control.stopped=true;
      control.cancelRead?.();
      return true;
    };
    const execute=async (connected,progress)=>{
      if(!valid()||!connected())return stale;
      group=null;
      running=true;
      control.notify=text=>{if(!control.stopped&&typeof progress==='function')progress(text);};
      let result=stale;
      try{
        await run('group',async()=>{
          const version=++seq;
          const active=()=>!control.stopped&&current()&&connected()&&seq===version;
          control.notify('Checking demo tickets and accounts…');
          let book,latest;
          if(!active())return;
          try{[book,latest]=await reviewRead(control);}catch{return;}
          if(!active()||!sameAccounts(latest))return;
          BK=book;
          if(!sameGroup(g))return;
          result=await submitGroup(g,active,rows=>{unfinished=rows;},control);
          if(control.timedOut)result='Broker response timed out. The last request may still complete. '+result;
          groupNotice=result;
          if(g.current())void readBook(true);
        });
        return control.stopped&&result===stale?'Stopped before submission. Nothing sent.':result;
      }finally{running=false;control.notify=null;}
    };
    const review={title:g.stopTickets?'Review remaining demo stops':'Review demo changes',
      button:g.stopTickets?'Confirm stop changes only':['combined','halfProtect'].includes(g.mode)?'Confirm '+g.rows.length+' demo tickets':'Confirm demo · '+groupLabel(g),
      lines,valid,execute,stop};
    // Keep only verified remainders from an interrupted stop pass. A new
    // review cannot select a different ticket or invoke the reduction again.
    let unfinished=null;
    if(g.mode==='halfProtect'){
      review.canRecover=()=>!!unfinished&&!control.stopped&&!control.timedOut&&!busy&&!group&&current();
      review.recover=async connected=>{
        const denied={ok:false,text:'The positions changed or the review expired. Check Open. No additional changes sent.'};
        if(!review.canRecover()||!connected())return denied;
        const pending=unfinished;
        unfinished=null;
        const version=++seq;
        try{
          const [book,latest]=await reviewRead();
          if(version!==seq||busy||group||!current()||!connected()||!sameAccounts(latest))return denied;
          const stopTickets=new Set(pending.map(t=>t.ticket));
          const scope={mode:'breakeven',scope:g.scope,market:g.market,side:g.side,stopTickets};
          // A lost acknowledgement can mask a successful move. Drop tickets
          // already protected, but never substitute a changed size or account.
          const observed=groupRows(book,{...scope,mode:'positions'});
          if(observed.length!==pending.length)return denied;
          const unchanged=pending.every((t,i)=>{
            const fresh=observed[i];
            if(JSON.stringify(t)===JSON.stringify(fresh))return true;
            return JSON.stringify({...t,copies:t.copies.map(c=>({...c,stop:c.price}))})===JSON.stringify(fresh);
          });
          if(!unchanged)return denied;
          const rows=groupRows(book,scope);
          if(!rows.length)return {ok:false,text:'The remaining stops are already at entry. No additional changes sent.'};
          const summary='Move stops to entry only · '+rows.length+' demo ticket'+(rows.length===1?'':'s')+'. No further reductions.';
          BK=book;
          groupNotice='';
          const next={...scope,summary,rows,current:g.current};
          group=next;
          draw();
          if(group!==next)return denied;
          return reviewDemoGroup({ok:true,text:summary},next,latest);
        }catch{return denied;}
      };
    }
    return attachDemoReview(outcome,review);
  }
  function openTab() {
    if (busy === 'group') return '<p role="status" class="ct-n">Reviewing demo changes…</p>';
    if (group) {
      if (group.current() && sameGroup(group)) return groupView(group);
      group = null; groupNotice = 'Review expired or orders changed. Ask again.';
    }

    if (!BK) return `<p class="ct-n">${err || offline ? '' : 'Reading your accounts…'}</p>`;
    const T = BK.trades.map((t) => { const O = t.copies.filter((c) => c.state === 'open'), W = t.copies.filter((c) => c.state === 'resting'), by = totals([t]), R = inR(t.copies);
      return `<li class="ct-t" data-trade="${esc(t.ticket)}"><small style="user-select:text;overflow-wrap:anywhere">Ticket ${esc(t.ticket)}</small><div class="ct-th"><b>${t.side === 'buy' ? 'Buy' : 'Sell'} ${esc(H.C.labelOf(t.market))}</b><span>${by.map(([c, v]) => `<em class="${v < 0 ? 'dn' : 'up'}">${cash(v, c)}</em>`).join(' ') || (W.length ? 'Waiting' : 'Not confirmed')}${R == null ? '' : ` <small class="ct-r">${rr(R)}</small>`}</span></div>
        <ul>${first(t.copies).map((c) => `<li>${tag(c.key)}<span>${c.state === 'open' ? cash(c.pnl, c.ccy) : c.state === 'resting' ? 'Waiting at ' + fp(c.price, t.market) : c.state === 'unread' ? 'Could not be read' : 'Not confirmed: look in cTrader'}<small>${c.lots ? c.lots + ' lots, ' : ''}${c.stop ? 'stop ' + fp(c.stop, t.market) : '<strong class="dn">no stop</strong>'}${c.target ? '<br>target ' + fp(c.target, t.market) : ''}</small></span></li>`).join('')}</ul>
        ${E && E.id === t.ticket ? editor() : `<div class="ct-act">${O.length ? '<button type="button" data-act="edit">Modify</button><button type="button" data-act="breakeven">Breakeven</button><button type="button" data-act="half">Close half</button><button type="button" class="dn" data-act="close">Close all</button>' : W.length ? '<button type="button" data-act="edit">Modify</button><button type="button" class="dn" data-act="cancel">Cancel all</button>' : ''}</div>`}</li>`; }).join('');
    const sum = totals(BK.trades), all = BK.trades.length > 1 ? `<div class="ct-sum"><span>All open${sum.map(([c, v]) => ` <em class="${v < 0 ? 'dn' : 'up'}">${cash(v, c)}</em>`).join('') || ' <em>waiting only</em>'}</span><button type="button" class="dn" data-a="flat">${busy === 'flat' ? 'Closing…' : 'Close everything'}</button></div>` : '';
    return (groupNotice ? '<p class="ct-n" role="status">'+esc(groupNotice)+'</p>' : '') + `${all}${T ? `<ul class="ct-l">${T}</ul>` : `<p class="ct-n">Nothing of yours is open${boss() ? '' : ' from the chart'}. Your bots’ trades are not listed here.</p>`}${BK.bad.map((b) => `<p class="ct-n bad">${esc(nameOf(b.key))}: ${esc(b.why)}</p>`).join('')}
      ${BK.done.length ? `<h4>Closed</h4><ul class="ct-d">${BK.done.slice(0, 8).map((d) => `<li><span>${d.side === 'buy' ? 'Buy' : 'Sell'} ${esc(H.C.labelOf(d.market))}<small>${esc(nameOf(d.key))}</small></span><em class="${d.net < 0 ? 'dn' : 'up'}">${cash(d.net, d.ccy)}</em></li>`).join('')}</ul>` : ''}
      ${(BK.missed || []).length ? `<h4>Not copied today</h4><ul class="ct-d">${BK.missed.slice(0, 5).map((d) => `<li><span>${d.side === 'sell' ? 'Sell' : 'Buy'} ${d.market ? esc(H.C.labelOf(d.market)) : ''}<small>${d.key ? esc(nameOf(d.key)) + ': ' : ''}${esc(d.why)}</small></span></li>`).join('')}</ul>` : ''}`;
  }
  // what the copier says about itself
  function copier() {
    const m = ACC.master; if (!m) return '<p class="ct-n">Choose a <b>master</b> and your own trades on it, from here or from the cTrader app, are copied to the slaves. Without one, a trade from the chart goes to every slave.</p>';
    const ago = Date.now() - Math.max(m.seen || 0, m.since || 0), bad = m.note || (ago > 150e3 ? 'The copier has not answered for a few minutes. Trades from the cTrader app are not being copied.' : '');
    return `<p class="ct-n${bad ? ' bad' : ''}">${bad ? esc(bad) : m.seen ? '<b class="up">Copying.</b> Trades you open on the master with a stop are copied to the slaves. Closing one there closes the copies.' : 'Starting: the copier begins within a minute.'}</p>${m.bots ? '<p class="ct-n">A bot is on at this master. Its type of order is not copied, so some trades you open in the cTrader app may be left out. Trades from here are always copied.</p>' : ''}`;
  }
  let accountReview = null, accountNotice = '', accountRead = 0;
  const reviewRole = (data,a) => data.master?.key === a.key ? 'master' : a.on ? 'slave' : 'off';
  const roleName = {master:'Master',slave:'Follower',off:'Off'};
  function accountChange(data,q) {
    const matches = data.accounts.filter(a=>a.tail===q.tail);
    if (matches.length!==1 || matches[0].kind!=='demo' || !/^[A-Za-z0-9_-]{43}$/.test(matches[0].key))
      throw Error('I need one matching demo account. Check the last four digits under Accounts.');
    const a = matches[0], key = a.key, role = reviewRole(data,a), v = q.value;
    if (q.field === 'show') return {key};
    const expectedSettings = data.settingsVersion;
    if (!/^[A-Za-z0-9_-]{22}$/.test(expectedSettings||'')) throw Error('Refresh Accounts before changing settings.');
    const body = {expectedSettings,account:key,on:a.on,riskBps:a.riskBps,dayBps:a.dayBps};
    let label, note, before, after;
    if (q.field === 'role') {
      if (!['master','slave','off'].includes(v)) throw Error('Choose master, follower or off.');
      if (v === role) throw Error('That account already has this role.');
      label = 'Role'; before = roleName[role]; after = roleName[v];
      note = v === 'master' ? 'This enables the account and makes it the source for demo copying.' :
        v === 'slave' ? 'This enables the account for future demo orders.' : 'This disables future copying to this account. Existing trades stay open.';
      if (data.master && (role === 'master' || v === 'master'))
        note += ' Existing copies stay open with their stops and will no longer follow the previous master.';
      if (v === 'master' || (role === 'master' && v === 'slave'))
        return {key,label,note,before,after,action:'chart-master',body:{account:v==='master'?key:null,expectedSettings}};
      body.on = v === 'slave';
    } else {
      const limits = data.limits[q.field], field = q.field === 'risk' ? 'riskBps' : 'dayBps';
      label = q.field === 'risk' ? 'Risk per trade' : 'Daily loss limit';
      if (!Number.isInteger(v) || v<limits.min || v>limits.max) throw Error(label+' must be between '+limits.min/100+'% and '+limits.max/100+'%.');
      if (a[field]===v) throw Error('That setting is already in place.');
      before = a[field]/100+'%'; after = v/100+'%'; body[field] = v;
      note = q.field==='risk' ? 'This changes risk-based sizing for future demo trades. Existing positions stay unchanged.' :
        'New orders stop at 85% of this limit. The trading day starts at 00:00 UTC.';
      if (!a.on) note += ' This account will remain off.';
    }
    return {key,label,note,before,after,action:'chart-set',body};
  }
  // Same broker symbols as api/_chart-trade. Require a single match across all aliases.
  const labelSymbols = { xau: ['XAUUSD', 'GOLD', 'GOLDUSD'], xag: ['XAGUSD', 'SILVER', 'SILVERUSD'], xpt: ['XPTUSD', 'PLATINUM'], xpd: ['XPDUSD', 'PALLADIUM'], xcu: ['XCUUSD', 'COPPER'],
    nas100: ['NAS100', 'NDXUSD', 'US100', 'USTEC', 'USTECH', 'USTECH100', 'USTEC100', 'NASDAQ100', 'NAS100CASH', 'US100CASH', 'UT100'], spx500: ['US500', 'SPX500', 'SP500', 'US500CASH', 'SPXUSD'],
    us30: ['US30', 'DJ30', 'WS30', 'US30CASH', 'DJIUSD'], us2000: ['US2000', 'RUSSELL2000', 'US2000CASH', 'RTY'], de40: ['GER40', 'DE40', 'GER30', 'DE30', 'DAX40', 'GER40CASH'], uk100: ['UK100', 'FTSE100', 'UK100CASH'],
    eu50: ['EU50', 'EUSTX50', 'STOXX50', 'EU50CASH'], fr40: ['FRA40', 'FR40', 'CAC40'], au200: ['AUS200', 'AU200'], hk33: ['HK50', 'HK33'],
    jp225: ['JP225', 'JPN225', 'NIKKEI225', 'JP225CASH'], wtico: ['XTIUSD', 'USOIL', 'WTI', 'SPOTCRUDE'], bco: ['XBRUSD', 'UKOIL', 'BRENT', 'SPOTBRENT'], natgas: ['XNGUSD', 'NATGAS', 'NGAS'],
    btc: ['BTCUSD'], eth: ['ETHUSD'], sol: ['SOLUSD'], xrp: ['XRPUSD'] };
  function labelChange(data,q,settings) {
    const {key}=accountChange(data,{tail:q.tail,field:'show'});
    const value=q.value??'';
    let prior,ref,label,note;
    if (q.scope==='account') {
      if (!Array.isArray(settings?.accounts)) throw Error('Refresh account preferences first.');
      const rows=settings.accounts.filter(a=>a.key===key);
      if (rows.length>1) throw Error('Check the account label in Trade.');
      prior=rows[0]?.label??'';
      label='Account label';
      note='This label syncs across devices. Account limits and copying stay unchanged.';
    } else {
      const age=Date.now()-Date.parse(snapshot?.at);
      const accounts=snapshot?.accounts.filter(a=>a.key===key);
      const a=accounts?.[0];
      if (!feed || feed.signal.aborted || snapshot?.state!=='verified' || !(age>=-5000 && age<=35000) ||
          accounts?.length!==1 || a.kind!=='demo' || a.tail!==q.tail || a.error || !Array.isArray(a.positions))
        throw Error('Open Trade and wait for current position data on this demo account.');
      const names=Object.hasOwn(labelSymbols,q.market)?labelSymbols[q.market]:[q.market.toUpperCase()];
      if (a.positions.some(p=>!p.symbol||!['buy','sell'].includes(p.side))) throw Error('Wait for complete position details in Trade.');
      const matches=a.positions.filter(p=>(!q.side||p.side===q.side)&&names.includes(p.symbol.toUpperCase().replace(/[^A-Z0-9]/g,'')));
      const pos=matches[0];
      if (matches.length!==1 || !/^[A-Za-z0-9_-]{16}$/.test(pos.ref||'') || a.positions.filter(p=>p.ref===pos.ref).length!==1)
        throw Error('I need one matching position on this chart. Specify buy or sell, or label it in Trade.');
      ref=pos.ref;
      try { prior=localStorage.getItem(labelKey(key,ref))||''; }
      catch { throw Error('This browser could not read the position label.'); }
      label=pos.symbol+' '+pos.side+' position label';
      note='This label stays on this device. The position will not change.';
    }
    if (prior===value) throw Error('That label is already in place.');
    return {key,ref,label,note,prior,before:prior?'“'+prior+'”':'no label',after:value?'“'+value+'”':'no label'};
  }
  async function saveReviewedLabel(g,data,current,stale) {
    const {key,ref}=g.plan,value=g.q.value??'';
    const settings=ref?null:await ask('account-prefs');
    if (!current() || JSON.stringify(labelChange(data,g.q,settings))!==JSON.stringify(g.plan)) throw Error(stale);
    if (ref) {
      try {
        const storageKey=labelKey(key,ref);
        if (value) localStorage.setItem(storageKey,value); else localStorage.removeItem(storageKey);
        if ((localStorage.getItem(storageKey)||'')!==value) throw Error();
      } catch { throw Error('This browser could not verify the position label.'); }
    } else {
      const epoch=++settingsEpoch;
      const saved=await ask('account-prefs',{account:key,label:value});
      const rows=saved?.accounts?.filter(a=>a.key===key);
      if (!current() || epoch!==settingsEpoch || rows?.length!==1 || rows[0].label!==value)
        throw Error('Refresh Accounts to verify the saved label.');
      prefs=new Map(saved.accounts.map(a=>[a.key,a]));
    }
    accountNotice='Saved. '+g.summary+'.';
    renderMonitor();
  }
  function accountView(g) {
    return '<h4>Demo account review</h4><p class="ct-n"><b>'+esc(g.summary)+'</b></p><p class="ct-n">'+esc(g.plan.note)+'</p>'+
      '<button type="button" class="ct-go" data-a="account-review">Review and confirm</button>'+
      '<button type="button" class="ct-q" data-a="account-back">Discard change</button>';
  }
  async function confirmAccount(g) {
    if (!g || g!==accountReview || busy) return;
    accountReview = null;
    await run('account-review',async()=>{
      const current = () => g.current() && !el.hidden && !small && tab==='accounts' && !offline && !document.hidden;
      const stale = 'The account or chart changed, or the review expired. Ask again.';
      if (!current()) throw Error(stale);
      const question = g.summary+'. '+g.plan.note+' Apply this change?';
      if (!(await (root.msConfirm ? root.msConfirm(question,{title:'Confirm demo settings',ok:'Apply change',danger:true}) : root.confirm(question)))) {
        accountNotice = 'Review dismissed. No settings changed.'; return;
      }
      if (!current()) throw Error(stale);
      const latest = await ask('chart-accounts');
      if (!current()) throw Error(stale);
      ACC = latest;
      if (g.q.action==='label') return saveReviewedLabel(g,latest,current,stale);
      if (JSON.stringify(accountChange(latest,g.q))!==JSON.stringify(g.plan)) throw Error(stale);
      accountRead++; settingsEpoch++; resetCheck();
      let saved;
      try { saved = await ask(g.plan.action,g.plan.body); }
      catch { throw Error('The change could not be confirmed. Refresh Accounts before trying again.'); }
      if (!current()) throw Error('The review ended during saving. Refresh Accounts to verify the result.');
      ACC = saved;
      const row = saved.accounts.find(a=>a.key===g.plan.key && a.kind==='demo' && a.tail===g.q.tail);
      const actual = row && (g.q.field==='role'?reviewRole(saved,row):g.q.field==='risk'?row.riskBps:row.dayBps);
      if (actual!==g.q.value) throw Error('The requested setting was not confirmed. Refresh Accounts.');
      accountNotice = 'Saved. '+g.summary+'.';
      syncAccounts().catch(()=>{});
    });
  }
  function accounts() {
    if (busy==='account-review') return '<p class="ct-n" role="status">Checking the demo account…</p>';
    if (accountReview) {
      if (accountReview.current()) return accountView(accountReview);
      accountReview = null; accountNotice = 'The review expired or the account changed. Ask again.';
    }

    if (!ACC) return `<p class="ct-n">${err || offline ? '' : 'Reading your accounts…'}</p>`; const L = ACC.limits, live = ACC.accounts.filter((a) => a.kind === 'live'), demo = ACC.accounts.filter((a) => a.kind === 'demo');
    return (accountNotice ? '<p class="ct-n" role="status">'+esc(accountNotice)+'</p>' : '') + `${copier()}${demo.length ? '' : '<p class="ct-n">No demo account is connected. Connect cTrader on the <a href="/live">Live page</a>.</p>'}<ul class="ct-a">${first(demo).map((a) => `<li data-acc="${esc(a.key)}"><div class="ct-role"><b>${esc(nameOf(a.key))} <button type="button" data-label="" data-account="${esc(a.key)}" aria-label="Rename ${esc(nameOf(a.key))}">Rename</button></b><span class="ct-seg" role="group" aria-label="What ${esc(nameOf(a.key))} does">${[['off', 'Off', !a.on], ['slave', 'Slave', a.on && a.key !== boss()], ['master', 'Master', a.key === boss()]].map(([k, w, v]) => `<button type="button" data-role="${k}" aria-pressed="${v}"${busy ? ' disabled' : ''}>${w}</button>`).join('')}</span></div>
      <label>Risk a trade<span><input type="text" inputmode="decimal" data-r value="${a.riskBps / 100}" aria-label="Risk a trade in percent, ${esc(nameOf(a.key))}"${busy ? ' disabled' : ''}>%</span></label><label>Stop for the day at<span><input type="text" inputmode="decimal" data-d value="${a.dayBps / 100}" aria-label="Daily loss limit in percent, ${esc(nameOf(a.key))}"${busy ? ' disabled' : ''}>%</span></label></li>`).join('')}</ul>
      <p class="ct-n">Risk ${L.risk.min / 100}% to ${L.risk.max / 100}%, daily limit ${L.day.min / 100}% to ${L.day.max / 100}%. New orders stop at 85% of each daily limit. We check closed and open results, stops and pending orders, including bots. You can still close trades. The day starts at 00:00 UTC.</p>${live.length ? `<p class="ct-n">Real money (${live.map((a) => esc([alias(a.key),a.tail,prefs.get(a.key)?.day?prefs.get(a.key).day+'% tracking':''].filter(Boolean).join(' · '))).join(', ')}) is not available here: demo accounts only.</p>` : ''}`;
  }
  // over the watchlist when it is open, so the price scale stays free; else just left of the scale
  function seat() { const w = document.getElementById('cp-wl'); el.classList.toggle('on-wl', !!(w && w.offsetWidth)); }
  function draw() {
    if (!el) return; seat(); const F = document.activeElement, inMonitor = monitor.contains(F), keep = el.contains(F) ? [F.dataset.f && `[data-f="${F.dataset.f}"]`, F.dataset.e && `[data-e="${F.dataset.e}"]`, F.dataset.a && `[data-a="${F.dataset.a}"]`, F.dataset.tab && `[data-tab="${F.dataset.tab}"]`, F.dataset.rr && `[data-rr="${F.dataset.rr}"]`, F.dataset.step && `[data-step="${F.dataset.step}"]`, F.dataset.l !== undefined && '[data-l]', F.dataset.side && `[data-side="${F.dataset.side}"]`, F.dataset.role && `[data-acc="${F.closest('[data-acc]').dataset.acc}"] [data-role="${F.dataset.role}"]`].find(Boolean) : null, n = BK ? BK.trades.length : 0;
    const t = (k, w) => `<button type="button" role="tab" id="ct-tab-${k}" aria-controls="ct-panel" tabindex="${tab === k ? 0 : -1}" data-tab="${k}" aria-selected="${tab === k}">${w}</button>`;
    const scroll = el.querySelector('.ct-b')?.scrollTop || 0;
    el.innerHTML = `<header><b>Trade ${esc(H.C.labelOf(D && tab === 'ticket' ? D.k : mk()))}</b><span class="ct-demo">Demo</span><button type="button" class="ct-fold" data-a="fold" aria-expanded="${!small}">${small ? 'Open panel' : 'See chart'}</button><button type="button" class="ct-x" data-a="hide" aria-label="Close the trade panel">×</button></header>
      <div class="ct-tabs" role="tablist" aria-label="Trade">${t('ticket', 'Ticket')}${t('open', 'Open' + (n ? ` ${n}` : ''))}${t('accounts', 'Accounts' + (ACC ? ` ${on().length}` : ''))}</div>
      <div class="ct-b" id="ct-panel" role="tabpanel" aria-labelledby="ct-tab-${tab}">${err ? `<p class="ct-n bad" role="alert">${esc(err)}</p>` : ''}${tab === 'ticket' ? ticket() : tab === 'open' ? openTab() : accounts()}</div>`;
    const body = el.querySelector('.ct-b');
    if (offline) body.querySelectorAll('[data-role],[data-r],[data-d],[data-a="send"],[data-a="check"]').forEach(control => { control.disabled = true; });
    renderMonitor(); body.prepend(monitor); body.scrollTop = scroll;
    el.classList.toggle('small', small); if (D && tab === 'ticket' && !SENT) hint(); if (E) editHint(); paint(); if (inMonitor && F.isConnected) F.focus({preventScroll:true}); else if (keep) { const x = el.querySelector(keep); if (x) x.focus({ preventScroll: true }); }
  }
  // a quiet read never overwrites a newer one, and a failed one keeps what is shown
  async function readBook(loud) { if (offline) return; const s = ++seq; try { const j = await ask('chart-book'); if (s !== seq) return; BK = j; let left = false; if (E) { const t = j.trades.find((x) => x.ticket === E.id), c = t && lead(t); if (!c || (['open', 'resting'].includes(c.state) && (c.state === 'resting') !== E.rest)) { E = null; left = true; } } err = left ? 'That trade filled or closed meanwhile. Nothing was changed.' : ''; } catch (e) { if (s !== seq || !loud) return; err = e.message; } if (!drag && !(el.contains(document.activeElement) && document.activeElement.tagName === 'INPUT')) draw(); }
  async function readAcc() {
    if (offline) return;
    if (accountReview || busy==='account-review') return;
    const epoch = networkEpoch, request = ++accountRead;
    try {
      const accounts = await ask('chart-accounts');
      if (epoch !== networkEpoch || request !== accountRead) return;
      ACC = accounts; renderMonitor(); err = ''; syncAccounts().catch(()=>{});
    } catch (e) { if (epoch !== networkEpoch || request !== accountRead) return; err = e.message; }
    if (!el.hidden) draw();
  }
  let ticketEpoch = 0;
  function resetCheck() { ticketEpoch++; P = null; }
  function targetFor(o, px) {
    if (!o.r) return o.target;
    return aim({...o,target:null},px,dec(o.k));
  }
  // The native Check button and Saturn share the same read-only sizing request.
  // Bind the result to the exact fields that were checked, including edits in place.
  async function check(guard = {}) {
    let outcome = {ok:false,text:'Could not check this ticket. Review it in Trade. Nothing sent.'};
    await run('check', async () => {
      resetCheck();
      const epoch = ticketEpoch, network = networkEpoch, o = D, px = last(), cell = H.act(), token = cell?.token;
      if (!o || mk() !== o.k || !cell || !px || H.allowed?.() === false) throw Error('Check this ticket on its active chart.');
      const target = targetFor(o,px);
      if (o.r && !(target > 0)) throw Error('That risk multiple gives an invalid target.');
      const issue = wrong({...o,target},px);
      if (issue) throw Error(issue);
      o.target = target;
      const fields = JSON.stringify(o), kind = o.kind === 'limit' ? waits(o,px) : 'now';
      const current = () => epoch === ticketEpoch && network === networkEpoch && !offline && !el.hidden &&
        !document.hidden && tab === 'ticket' && !small && !drag && !E && !SENT && H.allowed?.() !== false &&
        (!guard.reviewCurrent || guard.reviewCurrent()) && cell === H.act() && token === cell.token &&
        D === o && mk() === o.k && JSON.stringify(o) === fields && !problem() &&
        (kind === 'now' || kind === waits(o,last()));
      if (!current()) throw Error('Return to the active ticket and check again.');
      const started = Date.now(), controller = new AbortController();
      const cancel = () => controller.abort();
      guard.signal?.addEventListener('abort',cancel,{once:true});
      const timer = setTimeout(cancel,12000);
      let j;
      try {
        j = await ask('chart-preview', {market:o.k,side:o.side,kind,...(o.lots>0?{lots:o.lots}:{}),
          entry:o.kind==='limit'?o.entry:null,stop:o.stop,target,px},controller.signal);
      } finally {
        clearTimeout(timer);
        guard.signal?.removeEventListener('abort',cancel);
      }
      if (controller.signal.aborted || guard.signal?.aborted || (guard.current && !guard.current()) ||
          !current() || Date.now() >= started+55000) throw Error('The ticket or chart changed. Check the size again.');
      if (!Array.isArray(j.plans)) throw Error('No account sizes came back. Try again.');
      const ready = j.plans.filter(p=>p.ok).length;
      if (j.ticket && !ready) throw Error('No account can take this ticket.');
      P = {...j,until:started+55000,current};
      if (j.ticket) outcome = {ok:true,text:'Estimated sizes are in Trade. Check the accounts and confirm there. Nothing sent.'};
      else outcome.text = j.plans.length ? 'No ticket is ready to send. Check the account results in Trade.' : 'No demo account is switched on. Choose one under Accounts.';
    });
    if (outcome.ok && typeof guard.reviewCurrent==='function') {
      const review = demoSendReview(P);
      if (review) return attachDemoReview(outcome,review);
    }
    return outcome;
  }
  // A single preview powers both the native panel and its optional Saturn review.
  // The signed ticket remains private and is consumed before any network wait.
  // A missing ticket does not prove that an order was cancelled or rejected.
  // Use only the server-issued order ID and the original demo account keys.
  function orderLookup(id,market,side,keys,current) {
    let enabled=false,reading=false;
    const unknown='Order status unverified. Check Open and cTrader before trying again.';
    const canCheck=()=>{
      try{return enabled&&typeof id==='string'&&/^[A-Za-z0-9_-]{16}$/.test(id)&&
        !busy&&!offline&&!document.hidden&&!el.hidden&&H.allowed?.()!==false&&current();}
      catch{return false;}
    };
    const check=async connected=>{
      if(reading||!canCheck()||!connected())return unknown;
      reading=true;
      try{
        const [book,accounts]=await reviewRead();
        if(!canCheck()||!connected()||book?.checkedGroups!==true||book.incomplete!==false||
           !Array.isArray(book.bad)||book.bad.length||!Array.isArray(book.trades)||!Array.isArray(book.done))return unknown;
        const found=book.trades.filter(t=>t.ticket===id);
        if(found.length>1||found.some(t=>t.market!==market||t.side!==side||!Array.isArray(t.copies)||!t.copies.length))return unknown;
        const copies=found[0]?.copies||[],closed=book.done.filter(t=>t.ticket===id);
        if(closed.some(t=>t.market!==market||t.side!==side)||
           [...copies,...closed].some(c=>!keys.includes(c.key)))return unknown;
        const lines=[];
        for(const key of keys){
          const rows=accounts.accounts.filter(a=>a.key===key);
          if(rows.length!==1||rows[0].kind!=='demo')return unknown;
          const active=copies.filter(c=>c.key===key),history=closed.filter(c=>c.key===key);
          if(active.length+history.length>1)return unknown;
          const prefix='Demo …'+(/^\d{4}$/.test(rows[0].tail)?rows[0].tail:key.slice(-6))+' · ';
          if(!active.length){
            lines.push(prefix+(history.length?'Recorded closed':'Not listed. Outcome unverified.'));
            continue;
          }
          const c=active[0];
          if(!['open','resting'].includes(c.state)||!Number.isFinite(c.lots)||c.lots<=0)return unknown;
          const details=[c.state==='open'?'Open':'Pending',c.lots+' lots'];
          for(const [field,label] of [['price','Entry'],['stop','Stop'],['target','Target']])
            if(Number.isFinite(c[field])&&c[field]>0)details.push(label+' '+fp(c[field],market));
          lines.push(prefix+details.join(' · '));
        }
        return H.C.labelOf(market)+' · '+side+' · Latest demo status\n'+lines.join('\n');
      }catch{return unknown;}
      finally{reading=false;}
    };
    return {canCheck,check,enable:()=>{enabled=true;}};
  }
  function demoSendReview(preview) {
    if (!preview || preview.state!=='ok' || typeof preview.ticket!=='string' || !preview.ticket ||
        !Array.isArray(ACC?.accounts) || !preview.current()) return;
    const plans=preview.plans, included=plans.filter(p=>p.ok===true);
    const accountStamp=()=>JSON.stringify([boss(),ACC.settingsVersion,ACC.accounts.map(a=>
      [a.key,a.kind,a.tail,a.on,a.riskBps,a.dayBps,nameOf(a.key)])]);
    if (!included.length || plans.length>12 || on().length!==plans.length ||
        new Set(plans.map(p=>p.key)).size!==plans.length ||
        plans.some(p=>{
          const rows=ACC.accounts.filter(a=>a.key===p.key);
          return typeof p.ok!=='boolean'||!/^[A-Za-z0-9_-]{43}$/.test(p.key)||rows.length!==1||
            rows[0].kind!=='demo'||rows[0].on!==true||!/^\d{4}$/.test(rows[0].tail||'')||
            p.ok&&(![p.lots,p.risk,p.price,p.stop].every(v=>Number.isFinite(v)&&v>0)||
              p.target!=null&&!(Number.isFinite(p.target)&&p.target>0)||!/^[A-Z]{3}$/.test(p.ccy||''));
        }) || (boss()&&!included.some(p=>p.key===boss()))) return;
    const names=plans.map(p=>nameOf(p.key));
    if (new Set(names).size!==names.length) return;
    const accounts=accountStamp(), stamp=JSON.stringify(plans), ticket=preview.ticket;
    const type=D.kind==='now'?'market':waits(D,last());
    const title='Demo '+D.side+' '+H.C.labelOf(D.k)+' · '+type;
    const lines=[(D.kind==='now'?'At market':'Entry '+fp(D.entry))+' · Stop '+fp(D.stop)+' · Target '+fp(D.target)+
      (D.r?' ('+D.r+'R)':'')+(D.lots?' · Requested '+D.lots+' lots':' · Automatic size'),
      ...first(plans).map(p=>nameOf(p.key)+(p.key===boss()?' (master)':'')+' · '+(p.ok?
        p.lots+' lots at '+fp(p.price)+' · risk '+cash(p.risk,p.ccy)+
        (p.stop!==D.stop||p.target!=D.target?' · Stop '+fp(p.stop)+' · Target '+fp(p.target):''):'Excluded')),
      'Estimates for '+included.length+' demo account'+(included.length===1?'':'s')+'. Prices and sizes are checked again when sent.'];
    const unchanged=()=>P===preview && P.ticket===ticket && Date.now()<P.until && Date.now()-sentAt>1000 &&
      !el.querySelector('input:focus') && P.current() && JSON.stringify(P.plans)===stamp &&
      Array.isArray(ACC?.accounts) && accountStamp()===accounts;
    const valid=()=>!busy && unchanged();
    const lookup=orderLookup(preview.reviewId,D.k,D.side,included.map(p=>p.key),
      ()=>preview.current()&&accountStamp()===accounts);
    const execute=async allowed=>{
      const stale='Ticket changed or expired. Check the size again. Nothing sent.';
      if (typeof allowed!=='function'||!allowed()||!valid()) return stale;
      return send(preview,()=>allowed()&&unchanged(),lookup.enable);
    };
    return {title,lines,button:'Send demo order',valid,execute,check:lookup.check,canCheck:lookup.canCheck};
  }
  async function send(expected,allowed,uncertain) {
    let summary='Ticket changed or expired. Check the size again. Nothing sent.';
    if (expected && (P!==expected||busy)) return summary;
    await run('send', async () => {
      const tk=P&&P.ticket;
      if (!tk || expected&&(!allowed()||P!==expected)) return;
      if (!P.current() || Date.now()>=P.until) { resetCheck(); throw Error('The ticket or chart changed. Check the size again.'); }
      const keys=P.plans.filter(p=>p.ok).map(p=>p.key);
      P=null; sentAt=Date.now();
      summary='Demo result not confirmed. Check Open before trying again.';
      let j;
      try{j=await reviewWrite('chart-send',{ticket:tk});}
      catch(error){
        uncertain?.();
        if(error?.timedOut)summary=error.message;
        throw error;
      }
      if (j?.state!=='ok'||!Array.isArray(j.results)||!j.results.length||
          j.results.some(r=>!r||!keys.includes(r.key))||new Set(j.results.map(r=>r.key)).size!==j.results.length)
        { uncertain?.();throw Error(summary); }
      SENT=keys.map(key=>{
        const result=j.results.find(r=>r.key===key);
        return Object.hasOwn(WORD,result?.state)?result:
          {key,state:'unconfirmed',why:result?.why||'Check this account in cTrader.'};
      });
      D=null;
      const counts=new Map();
      for (const result of SENT) {
        const status=WORD[result.state];
        counts.set(status,(counts.get(status)||0)+1);
      }
      summary='Demo results · '+[...counts].map(([status,n])=>status+' '+n).join(' · ')+'. Check Open for details.';
      readBook();
    });
    return summary;
  }
  async function act(ticketId, a, more) {
    const t = BK.trades.find((x) => x.ticket === ticketId); if (!t) return;
    if (a === 'close' || a === 'cancel') { const n = t.copies.length, say = a === 'close' ? `Close this ${t.side} on ${n} account${n === 1 ? '' : 's'} at the price now? Copies still waiting are cancelled.` : `Cancel this waiting ${t.side} on ${n} account${n === 1 ? '' : 's'}?`; if (!(await (root.msConfirm ? root.msConfirm(say, { title: a === 'close' ? 'Close the trade' : 'Cancel the order', ok: a === 'close' ? 'Close all' : 'Cancel all', danger: true }) : Promise.resolve(root.confirm(say))))) return; }
    if (a === 'edit' && !more) { edit(ticketId); draw(); const i = el.querySelector('[data-e]'); if (i && matchMedia('(pointer: fine)').matches) i.focus(); return; }
    await run('act', async () => { const j = await ask('chart-manage', { trade: ticketId, act: a, ...more }), bad = j.results.filter((r) => r.why); if (more) E = null; await readBook(true); if (bad.length) err = bad.map((r) => `${nameOf(r.key)}: ${r.why}`).join('. '); });
  }
  // every trade of this list, three at a time; one that fails is named and the others still go
  async function flat() {
    const L = BK.trades.map((t) => t.ticket), say = `Close all ${L.length} trades listed here at the price now, on every account? Waiting orders are cancelled. Your bots’ trades are not touched.`;
    if (!(await (root.msConfirm ? root.msConfirm(say, { title: 'Close everything', ok: 'Close everything', danger: true }) : Promise.resolve(root.confirm(say))))) return;
    await run('flat', async () => { const bad = []; E = null; for (let i = 0; i < L.length; i += 3) await Promise.all(L.slice(i, i + 3).map(async (id) => { try { (await ask('chart-manage', { trade: id, act: 'close' })).results.forEach((r) => { if (r.why) bad.push(`${nameOf(r.key)}: ${r.why}`); }); } catch (e) { bad.push(e.message); } })); await readBook(true); if (bad.length) err = [...new Set(bad)].join('. '); });
  }
  // Off, Slave or Master. Another master, or none: what the old one led stays open, with its stops, and is no longer followed
  async function role(key, to) {
    const a = ACC.accounts.find((x) => x.key === key), m = boss(); if (!a || (to === 'off' ? !a.on : to === 'master' ? key === m : a.on && key !== m)) return;
    if (m && (key === m || to === 'master') && BK && BK.trades.length && !(await root.msConfirm(`${nameOf(m)} stops being the master. Trades already copied stay open with their stops, but are no longer closed or moved with it.`, { title: 'Change the master', ok: 'Change it' }))) return;
    await run('acc', async () => { P = null; if (to === 'master') { ACC = await ask('chart-master', { account: key }); return; } if (key === m && to === 'slave') { ACC = await ask('chart-master', { account: null }); return; } ACC = await ask('chart-set', { account: key, on: to === 'slave', riskBps: a.riskBps, dayBps: a.dayBps }); });
  }
  function onClick(e) {
    const b = e.target.closest('button'); if (!b || b.disabled) return; const d = b.dataset;
    if (d.a === 'account-review') {
      if (e.isTrusted && b === el.querySelector('[data-a="account-review"]')) return confirmAccount(accountReview);
      return;
    }
    if (d.a === 'account-back') { accountReview = null; accountNotice = ''; draw(); return; }
    if (d.tab || d.a==='fold') {
      accountRead++;
      if (accountReview || busy==='account-review') saturnEpoch++;
      accountReview = null; accountNotice = '';
    }
    if (d.a === 'group-review') {
      if (e.isTrusted && group && b === el.querySelector('[data-a="group-review"]')) return confirmGroup(group);
      return;
    }
    if (d.a === 'group-back') { group = null; groupNotice = ''; draw(); return; }
    if (d.tab || d.a === 'fold') { resetCheck(); if (group || busy === 'group') saturnEpoch++; group = null; groupNotice = ''; }
    if (d.label !== undefined) return rename(d.label,d.account);
    if (d.a === 'hide') return hide(); if (d.tab) { el.querySelector('.ct-b').scrollTop = 0; tab = d.tab; err = ''; draw(); if (tab === 'open') readBook(true); if (tab === 'accounts') readAcc(); return; }
    if (d.a === 'fold' && snapshot?.accounts.length) return hide();
    if (d.a === 'fold') { small = !small; draw(); return; }
    if (busy) return;
    if (d.a === 'flat') return flat();
    if (d.rr !== undefined && D) { const r = +d.rr; if (r) { D.r = r; D.target = aim(D, last(), dec(D.k)); } else { delete D.r; D.target = null; } P = null; err = ''; draw(); return; }
    if (d.step && D) { const v = Math.round(((D.lots || 0) + d.step * 0.01) * 100) / 100; if (v > 0) D.lots = v; else delete D.lots; P = null; err = ''; draw(); return; }
    if (d.role) return role(b.closest('[data-acc]').dataset.acc, d.role);
    if (d.side) { begin(d.side); draw(); } else if (d.kind) { const px = last(); D.kind = d.kind; delete D.only; if (d.kind === 'limit' && !D.entry && px > 0) { const m = (px - D.stop) * 0.25; D.entry = +(px - m).toFixed(dec(D.k)); } D.target = aim(D, px, dec(D.k)); P = null; draw(); }
    else if (d.a === 'undo') { E = null; err = ''; draw(); } else if (d.a === 'save') { const c = E && !editWrong(E, last()) && change(E); if (c) act(E.id, 'edit', c); } else if (d.a === 'check') check(); else if (d.a === 'send') { if (P && Date.now() < P.until && Date.now() - sentAt > 1000) send(); } else if (d.a === 'open') { tab = 'open'; SENT = null; draw(); readBook(true); } else if (d.act) act(b.closest('[data-trade]').dataset.trade, d.act);
  }
  function onChange(e) {
    const g = e.target.dataset.e; if (g && E) { const t = e.target.value.trim(), v = t ? root.msNum(t, last()) : null; if (v !== null && !(v > 0)) { err = 'Type a price.'; draw(); return; } E[g] = v == null ? (g === 'target' ? null : 0) : +v.toFixed(dec(E.k)); err = ''; draw(); return; }
    if (e.target.dataset.l !== undefined && D) { resetCheck(); const t = e.target.value.trim(), v = t ? root.msNum(t) : null; P = null; err = v === null || v > 0 ? '' : 'Type the size in lots, for example 0.10.'; if (!err) { if (v) D.lots = v; else delete D.lots; } draw(); return; }
    const f = e.target.dataset.f; if (f && D) { resetCheck(); const t = e.target.value.trim(), v = t ? root.msNum(t, last()) : null; if (v !== null && !(v > 0)) { err = 'Type a price.'; draw(); return; } D[f] = v == null ? (f === 'target' ? null : 0) : +v.toFixed(dec(D.k)); if (f === 'target') delete D.r; else D.target = aim(D, last(), dec(D.k)); P = null; err = ''; draw(); return; }
    const li = e.target.closest('[data-acc]'); if (!li) return; const pc = (q) => Math.round(root.msNum(li.querySelector(q).value) * 100), riskBps = pc('[data-r]'), dayBps = pc('[data-d]'), L = ACC.limits;
    if (!(riskBps >= L.risk.min && riskBps <= L.risk.max && dayBps >= L.day.min && dayBps <= L.day.max)) { err = `Risk is ${L.risk.min / 100}% to ${L.risk.max / 100}%, the daily limit ${L.day.min / 100}% to ${L.day.max / 100}%. Nothing was saved.`; draw(); return; }
    run('acc', async () => { ACC = await ask('chart-set', { account: li.dataset.acc, on: ACC.accounts.find((a) => a.key === li.dataset.acc).on, riskBps, dayBps }); P = null; settingsEpoch++; renderMonitor(); });
  }
  const button = (v) => { const b = document.getElementById('cp-b-trade'); if (b) { b.setAttribute('aria-expanded', String(v)); b.setAttribute('aria-pressed', String(v)); } };
  function hide() { accountReview = null; accountNotice = ''; accountRead++; resetCheck(); saturnEpoch++; group = null; groupNotice = ''; el.hidden = true; pinned = !!snapshot?.accounts.length || (!!feed && !snapshot); dock.hidden = !pinned; if (!pinned) suspend(); E = null; clearInterval(timer); timer = 0; document.documentElement.removeAttribute('data-trade-grab'); paint(); button(false); if (pinned) dock.querySelector('button').focus({preventScroll:true}); else returnToChart(); }
  function returnToChart() {
    const button = document.getElementById('cp-b-trade');
    (button?.offsetParent ? button : document.querySelector('#cp-tabs [data-tab=more]'))?.focus({preventScroll:true});
  }
  function tradeKeys(e) {
    e.stopPropagation();
    if (e.key === 'Escape') { e.preventDefault(); hide(); return; }
    if (e.target.dataset.tab && ['ArrowLeft','ArrowRight','Home','End'].includes(e.key)) {
      e.preventDefault();
      const tabs = Array.from(el.querySelectorAll('[role=tab]'));
      const i = e.key === 'Home' ? 0 : e.key === 'End' ? tabs.length - 1 :
        (tabs.indexOf(e.target) + tabs.length + (e.key === 'ArrowLeft' ? -1 : 1)) % tabs.length;
      tabs[i].focus(); tabs[i].click();
      return;
    }
    if (e.key === 'Enter' && (e.target.dataset.f || e.target.dataset.e || e.target.dataset.l !== undefined)) e.target.blur();
  }
  function show(freshBook = false) {
    el.hidden = false; dock.hidden = true; pinned = false; connect(); button(true); draw(); el.querySelector(small ? '[data-a=fold]' : '[role=tab][aria-selected=true]')?.focus({preventScroll:true}); if (!ACC) readAcc(); if (!freshBook) readBook(); let n = 0, k = mk();
    clearInterval(timer); timer = setInterval(() => { if (document.hidden || offline) return; n++; if (mk() !== k) { k = mk(); if (D && D.k !== k) P = null; draw(); } else if (E && !busy && tab === 'open') editHint(); else if (D && !P && !busy && tab === 'ticket') hint(); else if (P && !busy && (Date.now() > P.until || !P.current())) { P = null; draw(); } if (n % 10 === 0 && !busy && (tab === 'open' || boss() || (BK && BK.trades.length))) readBook(); if (n % 20 === 0 && !busy && tab === 'accounts' && boss() && document.activeElement.tagName !== 'INPUT') readAcc(); }, 1000);
  }
  // Saturn prepares demo tickets only. The existing panel owns every write,
  // including sizing, account checks, confirmations and sending the order.
  let saturnEpoch = 0;
  // A chat shortcut applies only to the reviewed local draft. It cannot survive a
  // replacement with identical fields, a new sizing review, or a panel change.
  function draftStatus(guard, changed) {
    const order=D, fields=JSON.stringify(order), cell=H.act(), token=cell.token;
    const epoch=ticketEpoch, network=networkEpoch, preview=P, px=last();
    const kind=order.kind==='now'?'market':order.only||waits(order,px);
    const current=()=>D===order && JSON.stringify(D)===fields && ticketEpoch===epoch && P===preview &&
      cell===H.act() && cell.token===token && networkEpoch===network && mk()===order.k &&
      !offline && !document.hidden && !el.hidden && !small && tab==='ticket' && !busy && !drag &&
      !E && !SENT && !group && !accountReview && !el.querySelector('input:focus') &&
      H.allowed?.()!==false && (!guard.reviewCurrent || guard.reviewCurrent()) &&
      Number.isFinite(last()) && last()>0 && (kind==='market' || kind===waits(order,last()));
    const entry=kind==='market'?'market price '+fp(px):'entry '+fp(order.entry);
    const size=order.lots>0?order.lots+' lots':'automatic sizing by account risk';
    const issue=wrong(order,px);
    const review=issue?issue:preview?.ticket && preview.until>Date.now() && preview.current()?
      'Sizes checked in Trade.':'Say “check my ticket” for fresh account sizes.';
    const text=(changed?'Updated the draft. ':'')+'Unsent demo draft · '+H.C.labelOf(order.k)+' '+order.side+' '+kind+
      ', '+entry+', stop '+fp(order.stop)+', target '+fp(order.target)+(order.r?' ('+order.r+'R)':'')+
      ', '+size+'. '+review+' Nothing sent.';
    return {ok:true,kind,text,current};
  }
  // A picker is a local view of chart-book. Account keys stay in the closure.
  // Ignore changing P&L and copy order, but bind every editable level and size.
  function reviewSingleDemo(outcome,t,action,guard) {
    if (!['cancel','close','half','breakeven','modify'].includes(action) || typeof guard.reviewCurrent!=='function') return outcome;
    const cancel=action==='cancel', market=t.market, trade=t.ticket, stamp=pickStamp(t);
    const cell=H.act(), token=cell.token, net=networkEpoch, version=saturnEpoch, ticketVersion=ticketEpoch;
    const expectedKeys=t.copies.map(c=>c.key).sort(), until=Date.now()+60000;
    const half=action==='half', move=action==='breakeven', partial=half||move;
    if (partial && t.copies.some(c=>c.state!=='open'||!Number.isFinite(c.lots)||c.lots<=0)) return outcome;
    const expectedLots=Object.fromEntries(t.copies.map(c=>[c.key,c.lots]));
    const entries=new Map(t.copies.map(c=>[c.key,c.price]));
    const editing=action==='modify', editor=editing?E:null, editorStamp=JSON.stringify(editor);
    const changes=editor&&change(editor);
    if (editing&&(!changes||editor.id!==trade)) return outcome;
    const expectedEdit=editing&&Object.fromEntries(t.copies.map(({key,state,lots,price,stop,target})=>
      [key,{state,lots,price,stop,target:target??null}]));
    const unchanged=()=>E===editor&&JSON.stringify(E)===editorStamp;
    const release=()=>{
      // Leave any manual changes and any replacement editor alone.
      if (editor&&unchanged()&&!el.querySelector('input:focus')) { E=null;draw(); }
    };
    const editorReady=()=>!editing?!E:unchanged()&&Number.isFinite(last())&&t.copies.every(c=>{
      const was={entry:c.price,stop:c.stop,target:c.target??null};
      return c.stop>0&&c.state===(editor.rest?'resting':'open')&&
        !editWrong({...editor,...was,...changes,was},last());
    });
    const verifiedEdit=r=>{
      const before=expectedEdit[r.key], price=changes.entry??before.price, stop=changes.stop??before.stop;
      const target=Object.hasOwn(changes,'target')?changes.target:before.target;
      const same=price===before.price&&stop===before.stop&&target===before.target;
      return r.state===(same?'same':'moved')&&r.price===price&&r.stop===stop&&r.target===target&&
        Number.isFinite(r.lots)&&r.lots>0&&((editor.rest&&!same&&!t.copies.find(c=>c.key===r.key).typed)||r.lots===before.lots);
    };
    const act=editing?'edit':action==='close'?'close-open':action;
    const demo=(data,key)=>{
      const rows=data?.accounts?.filter(a=>a.key===key);
      return rows?.length===1 && rows[0].kind==='demo' ? rows[0] : null;
    };
    const matches=book=>{
      try {
        const copy=pickRows(book,market).find(x=>x.ticket===trade);
        return !!copy && pickStamp(copy)===stamp;
      } catch { return false; }
    };
    const current=()=>{
      try{
        return Date.now()<until && net===networkEpoch && version===saturnEpoch && ticketVersion===ticketEpoch &&
          guard.reviewCurrent() && !offline && !document.hidden && !el.hidden && !small && tab==='open' &&
          !drag && editorReady() && !P && !accountReview && !group && !el.querySelector('input:focus') &&
          cell===H.act() && token===cell.token && !cell.replay && !cell.past && !cell.stale &&
          H.allowed?.()!==false && mk()===market && last()>0 && matches(BK) &&
          (!ACC || expectedKeys.every(k=>demo(ACC,k)));
      }catch{return false;}
    };
    if (!current()) return outcome;
    let used=false;
    const valid=()=>!used&&!busy&&current();
    const stale='This demo ticket changed or expired. Nothing sent. Refresh Open and review it again.';
    const unknown='I could not verify the result. Check Open and cTrader before trying again.';
    const lookup=orderLookup(trade,market,t.side,expectedKeys,()=>net===networkEpoch&&version===saturnEpoch&&
      ticketVersion===ticketEpoch&&guard.reviewCurrent()&&H.act()===cell&&cell.token===token&&
      !cell.replay&&!cell.past&&!cell.stale&&mk()===market&&tab==='open'&&!small);
    const execute=async connected=>{
      if (!valid() || !connected()) { if (!used) release();return stale; }
      used=true;
      let result=stale;
      await run('act',async()=>{
        const read=++seq;
        let book,accounts;
        try {
          [book,accounts]=await reviewRead();
        } catch { result='Could not verify the demo ticket and accounts. Nothing sent. Refresh Open before trying again.';return; }
        if (seq!==read || !current() || !matches(book) ||
            !expectedKeys.every(k=>demo(accounts,k)) || !connected()) return;
        // The server verifies this exact copy set and refuses a filled cancel
        // or a full position close that would instead cancel a waiting order.
        result=unknown;
        try {
          if (editing) E=null;
          const {results}=await reviewWrite('chart-manage',{trade,act,expectedKeys,
            ...(editing?{expectedEdit,...changes}:partial?{expectedLots}:{})});
          if (Array.isArray(results) && results.length===expectedKeys.length &&
              expectedKeys.every(k=>results.filter(r=>r?.key===k).length===1)) {
            const state=cancel?'cancelled':half?'part':move?'moved':'closed';
            const n=results.filter(r=>!r.why&&(editing?verifiedEdit(r):r.state===state&&(!move||
              (Number.isFinite(r.stop)&&r.stop>0&&Math.abs(r.stop-entries.get(r.key))<=1e-9)))).length;
            const count=n+' of '+expectedKeys.length+' demo '+(n===1&&expectedKeys.length===1?'copy':'copies');
            const verb=editing?'Verified changes on ':cancel?'Cancelled ':half?'Reduced ':move?'Moved the stop to entry on ':'Closed ';
            result=n===expectedKeys.length?verb+count+'.':
              'Confirmed '+count+'. Check Open and cTrader before retrying.';
            if (half&&results.some(r=>r.why==='This size was already reviewed. Check Open before trying again.'))
              result+=' A half-close at this size was already requested for at least one copy.';
            if (half&&results.some(r=>r.why==='Too small to close half'))
              result+=' A copy was too small to split at the permitted lot step.';
            if (move&&results.some(r=>r.why==='Not in profit yet, or the stop is already there'))
              result+=' A copy was not in profit or its stop was already at entry or better.';
          }
        } catch (error) {
          // A conflict can mean another request is still executing. Never infer its result.
          if (error?.timedOut)result=error.message;
          else if (error?.status===409)
            result='This demo ticket may have changed or another request may still be in progress. Check Open and cTrader before requesting a fresh review.';
        }
        if(result===unknown||result.includes('Check Open'))lookup.enable();
        if (net===networkEpoch && guard.reviewCurrent()) void readBook(true);
      });
      release();
      return result;
    };
    const detail=editing?(editor.rest?t.kind+' order':'open position'):cancel?t.kind+' order':half?'close half at market':move?'stop to entry':'full position at market';
    const lines=[H.C.labelOf(market)+' · '+t.side+' · '+detail+' · '+trade];
    if (half) lines.push('Each copy closes half its current size, rounded down to the allowed lot step. Small copies may stay unchanged.');
    if (move) lines.push('Each eligible stop moves to its own entry price. Fees and slippage can still affect the result.');
    for (const c of t.copies) {
      const a=demo(ACC,c.key);
      lines.push('Demo …'+(a?.tail||c.key.slice(-6))+' · '+c.lots+' lots at '+fp(c.price,market)+
        ' · stop '+(c.stop?fp(c.stop,market):'none')+' · target '+(c.target?fp(c.target,market):'none'));
    }
    if (editing) {
      lines.push('New levels for all copies: '+Object.entries(changes).map(([k,v])=>k+' '+(v===null?'remove':fp(v,market))).join(' · '));
      if (editor.rest) lines.push('Pending sizes are recalculated for each account. Manually entered lots stay fixed.');
    }
    const title=editing?(editor.rest?'Edit pending demo order':'Edit demo position'):cancel?'Cancel pending demo order':half?'Close half of demo position':
      move?'Move demo stop to breakeven':'Close entire demo position';
    const button=editing?'Save demo changes':cancel?'Cancel demo order':half?'Close half':move?'Move stop to entry':'Close demo position';
    return attachDemoReview(outcome,{title,lines,button,valid,execute,check:lookup.check,canCheck:lookup.canCheck,release:editing?release:null});
  }
  function pickStamp(t) {
    return JSON.stringify([t.ticket,t.market,t.side,t.kind,t.at,t.copies.map(c=>
      [c.key,c.state,c.lots,c.price,c.stop,c.target,c.typed]).sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:0)]);
  }
  function pickRows(book,market) {
    const rows=groupRows(book,{scope:'chart',market,mode:'flatten'});
    if (book.trades.reduce((n,t)=>n+t.copies.length,0)>200 ||
        new Set(book.trades.map(t=>t.ticket)).size!==book.trades.length ||
        rows.some(t=>!['now','limit','stop'].includes(t.kind) ||
          t.copies.some(c=>c.state!==t.copies[0].state || (c.state==='resting'&&t.kind==='now') ||
            !Number.isFinite(c.price) || c.price<=0 ||
            [c.stop,c.target].some(v=>v!=null && (!Number.isFinite(v)||v<=0)))))
      throw Error('Check the ticket details under Open before trying again.');
    return book.trades.filter(t=>t.market===market);
  }
  function ticketChoices(book,market,guard,filter,request) {
    const cell=H.act(), token=cell.token, epoch=ticketEpoch, network=networkEpoch, until=Date.now()+60000;
    const current=()=>epoch===ticketEpoch && network===networkEpoch && until>Date.now() &&
      !offline && !document.hidden && !el.hidden && tab==='open' && !small && !busy && !drag &&
      !P && !E && !group && !accountReview && !el.querySelector('input:focus') && mk()===market &&
      H.act()===cell && cell.token===token && !cell.replay && !cell.past && !cell.stale &&
      H.allowed?.()!==false && guard.reviewCurrent();
    const choices=pickRows(book,market).filter(filter).map(t=>{
      const stamp=pickStamp(t), ticket=t.ticket, copies=t.copies, waiting=copies[0].state==='resting';
      const actions=Object.freeze(request?[request.action]:waiting?['cancel','modify']:['close','half','breakeven','modify']);
      const prices=copies.map(c=>c.price), lo=Math.min(...prices), hi=Math.max(...prices);
      const size=Number(copies.reduce((sum,c)=>sum+c.lots,0).toFixed(4));
      // Disambiguate identical levels or colliding ticket suffixes on screen.
      const suffix=ticket.slice(-6), id=book.trades.some(o=>o!==t&&o.ticket.endsWith(suffix))?ticket:'…'+suffix;
      const label=t.side+' '+(waiting?t.kind+' pending':'open')+' · '+fp(lo,market)+(hi!==lo?'–'+fp(hi,market):'')+
        ' · '+size+' lots'+(copies.length>1?' across '+copies.length+' copies':'')+' · '+id;
      const matches=candidate=>!!candidate&&pickStamp(candidate)===stamp;
      const select=action=>{
        if (!actions.includes(action)||!current()) return null;
        const command={action,market,ticket,picked:true};
        if (request&&action==='modify') for (const level of ['entry','stop','target'])
          if (Object.hasOwn(request,level)) command[level]=request[level];
        return Object.freeze(command);
      };
      return {label,actions,select,matches};
    });
    return {choices,current};
  }
  // The native Trade panel owns the write. Chat can only mount a one-use
  // review on its latest private reply, never invoke it by text or voice.
  function attachDemoReview(outcome,review) {
    let mounted=false;
    const mountDemoReview=(row,current)=>{
      if(mounted||typeof current!=='function'||!row?.isConnected||
         !row.matches('#ac-console .ac-log > .ac-message[data-role="assistant"][data-transient="true"]')||
         !review.valid()||!current())return false;
      mounted=true;
      const card=document.createElement('div');
      card.dataset.demoReview='true';
      card.setAttribute('role','group');card.setAttribute('aria-label','Demo trade confirmation');
      card.style.cssText='margin-top:10px;padding:11px;border:1px solid #88969e88;border-radius:14px;display:grid;gap:6px;line-height:1.4;white-space:normal;font-size:12px;overflow-wrap:anywhere;font-variant-numeric:tabular-nums';
      const add=(parent,tag,text,style)=>{
        const item=document.createElement(tag);
        item.textContent=text;item.style.cssText=style;
        parent.append(item);return item;
      };
      const title=String(review.title),lines=review.lines.map(String),caption=String(review.button);
      const heading=add(card,'strong',title,'font-size:14px');
      const details=lines.map(line=>add(card,'div',line,''));
      const status=add(card,'div','Demo only. Review every account before confirming.','font-weight:500');
      status.setAttribute('role','status');
      const actions=add(card,'div','','display:flex;gap:6px;flex-wrap:wrap');
      const style='font:inherit;font-weight:600;border-radius:9px;min-height:34px;padding:7px 10px;cursor:pointer;white-space:normal;';
      const confirm=add(actions,'button',caption,style+'flex:1;background:#155849;color:white;border:1px solid #307668');
      const dismiss=add(actions,'button','Dismiss',style+'color:inherit;border:1px solid #88969e88;background:transparent');
      confirm.type=dismiss.type='button';
      confirm.dataset.demoConfirm='true';dismiss.dataset.demoDismiss='true';
      row.append(card);
      let used=false,timer;
      const connected=()=>row.isConnected&&card.parentElement===row&&row.parentElement?.lastElementChild===row;
      const live=()=>connected()&&!document.hidden&&current()&&heading.parentElement===card&&heading.textContent===title&&
        details.every((el,i)=>el.parentElement===card&&el.textContent===lines[i])&&confirm.textContent===caption;
      const finish=text=>{
        used=true;clearInterval(timer);review.release?.();actions.remove();status.textContent=text;
        delete card.dataset.demoReview;card.dataset.demoReceipt='true';
      };
      const expired='Review expired or changed. Ask for a fresh review. Nothing submitted here.';
      timer=setInterval(()=>{
        if(used||!connected()){clearInterval(timer);if(!used)review.release?.();return;}
        if(!review.valid())finish(expired);
      },1000);
      if(review.release)card.addEventListener('saturn-review-end',()=>{if(!used)finish(expired);});
      dismiss.addEventListener('click',()=>{if(!used)finish(review.release?'Edit review dismissed. Nothing submitted here.':'Dismissed here. The Trade panel is unchanged.');});
      confirm.addEventListener('click',async event=>{
        if(!event.isTrusted||event.currentTarget!==confirm||used||confirm.disabled)return;
        if(!live()||!review.valid()||!confirm.getClientRects().length||!card.getClientRects().length){
          finish(expired);return;
        }
        used=true;clearInterval(timer);confirm.disabled=dismiss.disabled=true;
        let result,slow,finished=false,stopping=false;
        const progress=text=>{
          if(finished||stopping||!connected()||typeof text!=='string'||!text.trim())return;
          status.textContent=text;
          clearTimeout(slow);
          slow=setTimeout(()=>{
            if(!finished&&!stopping&&connected()&&status.textContent===text)
              status.textContent=text+' Still waiting for confirmation. Check Trade before retrying.';
          },10000);
        };
        progress('Checking the demo request…');
        if(typeof review.stop==='function'){
          // Leave the disabled confirmation in place so a second click on it
          // cannot accidentally cancel the rest of the group.
          dismiss.hidden=true;
          const stop=add(actions,'button','Stop remaining',style+'color:inherit;border:1px solid #88969e88;background:transparent');
          stop.type='button';stop.dataset.demoStop='true';
          stop.addEventListener('click',e=>{
            if(!e.isTrusted||e.currentTarget!==stop||finished||stop.disabled||!live()||
               stop.parentElement!==actions||actions.parentElement!==card||
               !stop.getClientRects().length||!card.getClientRects().length)return;
            stop.disabled=true;
            if(!review.stop())return;
            stopping=true;clearTimeout(slow);
            status.textContent='Stopping remaining steps. A request already sent may still complete.';
          });
        }
        try{result=await review.execute(live,progress);}catch{}
        finished=true;clearTimeout(slow);
        finish(result||'Outcome unverified. Check Trade and cTrader before retrying.');
        if(stopping||!live())return;
        if(typeof review.check==='function'&&review.canCheck?.()){
          const check=add(card,'button','Check order status',style+'color:inherit;border:1px solid #88969e88;background:transparent');
          check.type='button';check.dataset.demoCheck='true';
          const latest=add(card,'div','','font-weight:500');
          latest.dataset.demoCheckResult='true';latest.setAttribute('role','status');latest.hidden=true;
          const visible=()=>live()&&check.parentElement===card&&latest.parentElement===card&&
            check.getClientRects().length>0&&card.getClientRects().length>0;
          check.addEventListener('click',async e=>{
            if(!e.isTrusted||e.currentTarget!==check||check.disabled||!visible())return;
            check.disabled=true;latest.hidden=true;latest.textContent='';
            if(!review.canCheck()){check.textContent='Status check expired. Check Open.';return;}
            check.textContent='Checking order status…';
            let update;
            try{update=await review.check(visible);}catch{}
            check.textContent='Check order status';
            if(!visible()||!review.canCheck()){check.textContent='Status check expired. Check Open.';return;}
            check.disabled=false;
            latest.textContent=typeof update==='string'&&update.trim()?update:'Could not verify the order status. Check Open and cTrader.';
            latest.hidden=false;
            latest.scrollIntoView?.({block:'nearest'});
          });
          check.scrollIntoView?.({block:'nearest'});
        }
        if(!review.canRecover?.())return;
        const recover=add(card,'button','Review remaining stops',style+'color:inherit;border:1px solid #88969e88;background:transparent');
        recover.type='button';recover.dataset.demoRecover='true';
        recover.addEventListener('click',async e=>{
          if(!e.isTrusted||e.currentTarget!==recover||recover.disabled||!live()||
             !card.getClientRects().length||!recover.getClientRects().length||recover.parentElement!==card)return;
          recover.disabled=true;
          if(!review.canRecover()){recover.textContent='Review expired. Check Open.';return;}
          recover.textContent='Checking remaining stops…';
          let next;
          try{next=await review.recover(live);}catch{}
          if(!live())return;
          recover.remove();
          if(next?.ok&&next.mountDemoReview?.(row,current)){
            row.lastElementChild?.scrollIntoView?.({block:'nearest'});
          }else status.textContent+=' '+(next?.text||'Could not verify the remaining stops. Check Open.');
        });
      });
      return true;
    };
    Object.defineProperty(outcome,'mountDemoReview',{value:mountDemoReview});
    return outcome;
  }
  async function saturn(command, guard = {}) {
    const fail = text => ({ok:false, text}), success = text => ({ok:true, text});
    // Reading the draft must not cancel another panel's pending review.
    if (command?.action === 'inspect') {
      try {
        if (!H || !el || Array.isArray(command) || !Object.hasOwn(command,'action') || !Object.hasOwn(command,'market') ||
            Object.keys(command).some(k=>!['action','market'].includes(k)) || !D || D.k!==command.market ||
            mk()!==D.k || !H.C.BY[D.k] || H.allowed?.()===false || offline || document.hidden || busy || drag ||
            group || accountReview || E || SENT || el.hidden || small || tab!=='ticket' || el.querySelector('input:focus') ||
            !Number.isFinite(last()) || !(last()>0) || guard.signal?.aborted || (guard.current && !guard.current()) ||
            (guard.reviewCurrent && !guard.reviewCurrent()))
          return fail('Open the unsent draft on its active chart first. Nothing changed.');
        return draftStatus(guard,false);
      } catch { return fail('I couldn’t read this draft. Check the Trade panel.'); }
    }
    if ((['findLabel','pick'].includes(command?.action)||command?.picked) && (accountReview || group)) return fail('Finish the current review before looking up an account.');
    if (busy === 'group' || busy === 'account-review') return fail('Finish the current demo review first.');
    accountNotice = '';
    if (accountReview) { accountReview = null; draw(); }
    groupNotice = '';
    if (group) { group = null; draw(); }
    const tick = ++saturnEpoch, network = networkEpoch;
    const fresh = () => tick === saturnEpoch && network === networkEpoch && !offline && !document.hidden &&
      !busy && !drag && !guard.signal?.aborted && (!guard.current || guard.current());
    const stale = () => fail('The chart or panel changed. Check the current ticket and ask again.');
    if (!H || !el) return fail('Trade is unavailable in this chart session.');
    if (!command || typeof command !== 'object' || Array.isArray(command)) return fail('Choose a demo ticket or an exact chart trade.');
    const q = {...command}, {action, market} = q;
    const only = (...keys) => Object.keys(q).every(k => k === 'action' || keys.includes(k));
    const reveal = (panel, freshBook = false) => {
      tab = panel; small = false; err = '';
      if (el.hidden) show(freshBook);
      else {
        draw();
        if (!freshBook && panel === 'open') readBook(true);
        if (!freshBook && panel === 'accounts') readAcc();
      }
      const body = el.querySelector('.ct-b');
      if (body) body.scrollTop = 0;
    };
    try {
      if (!fresh()) return stale();
      if (action === 'show' && only('tab') && ['ticket','open','accounts'].includes(q.tab)) {
        reveal(q.tab);
        return success('Opened '+({ticket:'the demo ticket',open:'open trades and waiting orders',accounts:'trade accounts'})[q.tab]+'.');
      }
      if (!market || market !== mk() || !H.C.BY[market]) return fail('Select the requested market on X Charts first.');
      const follow = ['adjust','discard','preview'].includes(action);
      if ((!follow && P) || E || el.querySelector('input:focus')) return fail('Finish the current ticket review or edit first.');
      if (follow) {
        if (!D || D.k !== market || SENT || el.hidden || small || tab !== 'ticket' || !(last() > 0))
          return fail('Open the draft ticket on this chart first. Nothing changed.');
        if (action === 'discard' && only('market')) {
          resetCheck(); D = null; err = ''; draw();
          return success('Cleared the unsent draft. Existing orders are unchanged.');
        }
        if (action === 'preview' && only('market')) return await check(guard);
        if (action !== 'adjust') return fail('Choose one change to the unsent draft.');
      }
      const px = last(), cell = H.act(), token = cell?.token;
      if (!(px > 0) || !Number.isFinite(px)) return fail('Wait for a current chart price and exit replay first.');
      const price = v => Number.isFinite(v) && v > 0 && Number(v.toFixed(dec(market))) === v;
      const levels = ['entry','stop','target'];
      if (action === 'findLabel') {
        if (!only('market','value') || typeof q.value!=='string' || !q.value.trim() || q.value.length>36 ||
            /[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(q.value))
          return fail('Give one demo account name.');
        // Resolve names locally. A name is never accepted for a settings write.
        const request=++accountRead, panel=tab, hidden=el.hidden, epoch=settingsEpoch;
        const [data,names]=await Promise.all(['chart-accounts','account-prefs'].map(a=>ask(a,undefined,guard.signal)));
        if (!fresh() || request!==accountRead || epoch!==settingsEpoch || tab!==panel || hidden!==el.hidden ||
            mk()!==market || H.act()!==cell || cell.token!==token || P || E || el.querySelector('input:focus')) return stale();
        if (!Array.isArray(data?.accounts) || !Array.isArray(names?.accounts)) return fail('Refresh your demo accounts and try again.');
        const normalized=s=>s.trim().normalize('NFC').toLowerCase();
        const labels=new Map(names.accounts.map(a=>[a.key,a]));
        if (labels.size!==names.accounts.length) return fail('Duplicate account records. Refresh Accounts.');
        const matches=data.accounts.filter(a=>a.kind==='demo' && typeof labels.get(a.key)?.label==='string' &&
          normalized(labels.get(a.key).label)===normalized(q.value));
        if (!matches.length) return fail('No matching demo account. Check the name under Accounts.');
        if (matches.length!==1) return fail('Several demo accounts share that name. Use the last four digits instead.');
        const key=matches[0].key;
        if (!/^[A-Za-z0-9_-]{43}$/.test(key) || data.accounts.filter(a=>a.key===key).length!==1) return stale();
        ACC=data; prefs=labels; settingsEpoch++;
        reveal('accounts',true);
        const row=el.querySelector('[data-acc="'+key+'"]');
        if (!row) return stale();
        row.scrollIntoView?.({block:'nearest'}); row.style.outline='2px solid currentColor';
        return success('Selected the matching demo account under Accounts. No settings changed.');
      }
      if (action === 'account' || action === 'label') {
        const label=action==='label',showOnly=!label && q.field==='show';
        const valid=label ?
          only('market','scope','tail','value',...(q.scope==='position'?['side']:[])) &&
          ['account','position'].includes(q.scope) && (!Object.hasOwn(q,'side')||['buy','sell'].includes(q.side)) &&
          (q.value===null || typeof q.value==='string' && q.value.length>0 && q.value.length<=36 &&
            q.value===q.value.trim() && !/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(q.value)) :
          only('market','field','tail',...(showOnly?[]:['value'])) && ['risk','day','role','show'].includes(q.field);
        if (!valid ||
            typeof q.tail !== 'string' || !/^\d{4}$/.test(q.tail) || (!showOnly && typeof guard.reviewCurrent!=='function'))
          return fail('Choose a demo account by its last four digits and one setting.');
        const request = ++accountRead, panel = tab, hidden = el.hidden;
        const [data,settings] = await Promise.all([ask('chart-accounts',undefined,guard.signal),
          label&&q.scope==='account'?ask('account-prefs',undefined,guard.signal):null]);
        if (!fresh() || request!==accountRead || tab!==panel || hidden!==el.hidden || mk()!==market ||
            H.act()!==cell || cell.token!==token || P || E || el.querySelector('input:focus')) return stale();
        let plan;
        try { plan = label?labelChange(data,q,settings):accountChange(data,q); } catch (e) { return fail(e.message); }
        ACC = data;
        if (showOnly) {
          reveal('accounts',true);
          const row = el.querySelector('[data-acc="'+plan.key+'"]');
          if (!row) return stale();
          row.scrollIntoView?.({block:'nearest'}); row.style.outline = '2px solid currentColor';
          return success('Selected the demo account under Accounts.');
        }
        const until = Date.now()+60000;
        const current = () => tick===saturnEpoch && network===networkEpoch && Date.now()<until && guard.reviewCurrent() &&
          mk()===market && H.act()===cell && cell.token===token && !cell.replay && !cell.past && !cell.stale;
        if (!current()) return stale();
        accountReview = {plan,q,current,summary:'Demo '+q.tail+' · '+plan.label+' from '+plan.before+' to '+plan.after};
        reveal('accounts',true);
        return accountReview ? success('Review the proposed change under Accounts and confirm within one minute. Nothing saved yet.') : stale();
      }
      if (action === 'adjust') {
        if (Object.hasOwn(q,'kind')) {
          const now=q.kind==='market', explicit=Object.hasOwn(q,'entry');
          if (!only('market','kind','entry') || !['market','pending','limit','stop'].includes(q.kind) ||
              (explicit && (now || !price(q.entry))) || !['buy','sell'].includes(D.side) ||
              H.allowed?.()===false || (guard.reviewCurrent && !guard.reviewCurrent()))
            return fail('Choose market, pending, limit or stop. Only a waiting draft takes an entry price.');
          const next={...D,kind:now?'now':'limit',entry:null};
          delete next.only;
          if (!now) {
            if (q.kind!=='pending') next.only=q.kind;
            // Keep a compatible existing price. Otherwise mirror the native
            // quarter-distance suggestion on the requested side of the quote.
            const keep=D.kind==='limit' && D.entry>0 && (!next.only || next.only===waits(D,px));
            const distance=Math.abs(px-D.stop)*0.25*(D.side==='buy'?1:-1);
            next.entry=explicit?q.entry:keep?D.entry:+(px+(q.kind==='stop'?distance:-distance)).toFixed(dec(market));
            if (!price(next.entry)) return fail('Specify an entry price at the precision shown on the chart.');
          }
          next.target=targetFor(next,px);
          if (next.r && !(next.target>0)) return fail('That risk multiple gives an invalid target.');
          const issue=wrong(next,px);
          if (issue) return fail(issue);
          resetCheck(); D=next; err=''; draw();
          return draftStatus(guard,true);
        }
        const keys = [...levels,'lots','r'].filter(k=>Object.hasOwn(q,k)), key = keys[0], v = q[key];
        if (keys.length !== 1 || !only('market',key)) return fail('Change one draft field at a time.');
        const next = {...D};
        if (key === 'lots') {
          if (v === null) delete next.lots;
          else if (Number.isFinite(v) && v > 0 && v <= 1000) next.lots = v;
          else return fail('Use a positive size in lots.');
        } else if (key === 'r') {
          if (![1,2,3].includes(v)) return fail('Choose 1R, 2R or 3R.');
          next.r = v;
        } else {
          if (key === 'entry' && next.kind !== 'limit') return fail('A market ticket has no entry price to change.');
          if (!(key === 'target' && v === null) && !price(v)) return fail('Use a positive price at this chart’s precision.');
          if (key === 'target') delete next.r;
          next[key] = v;
        }
        next.target = targetFor(next,px);
        if (next.r && !(next.target > 0)) return fail('That risk multiple gives an invalid target.');
        const issue = wrong(next,px);
        if (issue) return fail(issue);
        resetCheck(); D = next; err = ''; draw();
        return success('Updated the draft. Say “check my ticket” for fresh account sizes. Nothing sent.');
      }
      if (levels.some(k => Object.hasOwn(q,k) && !(action==='modify'&&k==='target'&&q[k]===null) && !price(q[k]))) return fail('Use positive prices with the precision shown on this chart.');
      if (action === 'draft') {
        if (!only('side','kind','market','entry','stop','target','lots','preview') || (Object.hasOwn(q,'preview') && q.preview !== true) || !['buy','sell'].includes(q.side) ||
          !['market','limit','stop'].includes(q.kind) || !price(q.stop) ||
          (q.kind === 'market') === Object.hasOwn(q,'entry') ||
          (Object.hasOwn(q,'lots') && !(Number.isFinite(q.lots) && q.lots > 0 && q.lots <= 1000)))
          return fail('Specify a demo side, order type and stop. Waiting orders also need an entry price.');
        const order = {k:market, side:q.side, kind:q.kind==='market'?'now':'limit', entry:q.entry??null,
          stop:q.stop, target:q.target??null, ...(q.lots?{lots:q.lots}:{}), ...(q.kind==='market'?{}:{only:q.kind})};
        const issue = wrong(order,px);
        if (issue) return fail(issue);
        D = order; SENT = null; P = null;
        reveal('ticket');
        const button = el.querySelector('[data-a="check"]');
        if (!button || button.disabled || D !== order) return fail('Check the ticket on the chart. Nothing was sent.');
        if (q.preview) return await check(guard);
        return success('Prepared a demo '+q.side+' '+q.kind+' ticket. Say “check my ticket” to estimate the size on each account, then confirm in Trade. Nothing sent.');
      }
      if (action === 'bulk') {
        const named=q.scope==='named'&&q.mode==='combined';
        if((!named&&!['chart','all'].includes(q.scope))||typeof guard.reviewCurrent!=='function')
          return fail('Choose which demo tickets to review.');
        if(q.mode==='combined'){
          if(!only('mode','market','scope','actions')||!(q.actions=combinedFilters(q.actions,named)))
            return fail('Choose two to four separate groups of demo tickets without overlap.');
        }else if(!only('mode','market','scope','side','orderKind')||typeof q.mode!=='string'||
                 !Object.hasOwn(groupNames,q.mode)||!validGroupFilter(q))
          return fail('Choose which demo tickets to review.');
        const version = ++seq, panel = tab, hidden = el.hidden;
        const [book,accounts] = await Promise.all(['chart-book','chart-accounts'].map(a=>ask(a,undefined,guard.signal)));
        if (!fresh() || version !== seq || tab !== panel || hidden !== el.hidden || mk() !== market ||
            H.act() !== cell || cell.token !== token || P || E || el.querySelector('input:focus')) return stale();
        BK = book;
        let rows;
        try { rows = groupRows(book,q); } catch (e) { reveal('open',true); return fail(e.message); }
        if (!rows.length) { reveal('open',true); return fail('No matching demo tickets. Nothing sent.'); }
        const until = Date.now()+60000;
        const current = () => tick === saturnEpoch && network === networkEpoch && Date.now() < until &&
          guard.reviewCurrent() && mk() === market && H.act() === cell && cell.token === token;
        const count = rows.reduce((n,t)=>n+t.copies.length,0);
        const summary = groupLabel(q)+(named?'':' · '+(q.scope==='all'?'all markets':H.C.labelOf(market)))+' · '+
          rows.length+' ticket'+(rows.length===1?'':'s')+' · '+count+' account '+(count===1?'copy':'copies')+'.'+
          (q.mode==='halfProtect'?' Reductions round down to the lot step. Stops are attempted only after all sizes are verified. If a stop fails, reductions remain in effect.':'')+
          (rows.some(t=>groupMode(q,t)==='half')?' Each reduction rounds down to the broker’s lot step. Positions below the minimum cannot be reduced.':'')+
          (rows.some(t=>groupMode(q,t)==='breakeven')?' Stops at entry or better are skipped. Broker price checks, fees and slippage still apply.':'');
        group = {...q,rows,current,summary};
        reveal('open',true);
        if(!group)return stale();
        const outcome=success(summary+' Check the list and confirm in Trade within one minute. Nothing sent.');
        outcome.groupLabel=groupLabel(group);
        return reviewDemoGroup(outcome,group,accounts);
      }
      if (action==='pick') {
        if (!only('market','filter','side') || !['all','resting','open'].includes(q.filter) ||
            (Object.hasOwn(q,'side')&&!['buy','sell'].includes(q.side)) || typeof guard.reviewCurrent!=='function')
          return fail('Choose open positions, pending orders or both on the current chart.');
        const version=++seq, panel=tab, hidden=el.hidden;
        const book=await ask('chart-book',undefined,guard.signal);
        if (!fresh() || version!==seq || tab!==panel || hidden!==el.hidden || mk()!==market || !guard.reviewCurrent() ||
            H.act()!==cell || cell.token!==token || P || E || el.querySelector('input:focus')) return stale();
        const picker=ticketChoices(book,market,guard,t=>(!q.side||q.side===t.side) &&
          (q.filter==='all'||q.filter===t.copies[0].state));
        BK=book; reveal('open',true);
        if (!picker.current()) return stale();
        const n=picker.choices.length;
        return {...success(n?H.C.labelOf(market)+' · '+n+' demo ticket'+(n===1?'':'s')+'. Choose a ticket to review in Trade. Nothing sent.':
          'No matching demo tickets on this chart.'),...picker};
      }
      const labels = {cancel:'Cancel all',close:'Close all',half:'Close half',breakeven:'Breakeven',modify:'Save'};
      const validId = value => typeof value === 'string' && /^[A-Za-z0-9_-]{16}$/.test(value);
      const unique = q.unique === true;
      const picked=q.picked===true;
      const selector = unique ? ['unique','side','kind'] : picked?['ticket','picked']:['ticket'];
      if (picked&&typeof guard.pickCurrent!=='function') return stale();
      if (!Object.hasOwn(labels,action) || !only(...selector,'market',...(action==='modify'?levels:[])) ||
          (!unique && !validId(q.ticket)) || (Object.hasOwn(q,'side') && !['buy','sell'].includes(q.side)) ||
          (Object.hasOwn(q,'kind') && !['limit','stop'].includes(q.kind)))
        return fail('Give the exact ticket ID shown under Open.');
      const version = ++seq, panel = tab, hidden = el.hidden;
      const book = await ask('chart-book', undefined, guard.signal);
      if (!fresh() || version !== seq || panel !== tab || hidden !== el.hidden || mk() !== market ||
          H.act() !== cell || cell.token !== token || !(last() > 0) || P || E || el.querySelector('input:focus')) return stale();
      if (book.bad.length || book.incomplete || (unique && book.incomplete !== false)) {
        BK = book;
        reveal('open', true);
        return fail('I couldn’t verify every copy. Check Open and refresh before trying again. Nothing sent.');
      }
      if (unique) {
        // Never infer a unique ticket from unreadable or mixed-state copies.
        const wanted = action === 'cancel' ? 'resting' : 'open';
        const scope = book.trades.filter(t => t.market === market && (!q.side || t.side === q.side) && (!q.kind || t.kind === q.kind));
        const uncertain = book.trades.reduce((n,t) => n + t.copies.length,0) > 200 ||
          scope.some(t => new Set(t.copies.map(c => c.key)).size !== t.copies.length) ||
          scope.some(t => !validId(t.ticket) || !['buy','sell'].includes(t.side) ||
            !['resting','open'].includes(t.copies[0]?.state) || t.copies.some(c => c.state !== t.copies[0].state));
        const candidates = scope.filter(t => t.copies[0]?.state === wanted);
        if (uncertain || candidates.length !== 1 || book.trades.filter(t => t.ticket === candidates[0].ticket).length !== 1) {
          BK = book;
          reveal('open', true);
          if (!uncertain && candidates.length>1 && typeof guard.reviewCurrent==='function') {
            const picker=ticketChoices(book,market,guard,t=>candidates.includes(t),q);
            if (picker.current()) return {...fail('I couldn’t identify one ticket. Choose one to review under Open. Nothing sent.'),...picker};
          }
          return fail(!uncertain && !candidates.length ? 'No matching ticket on this chart. Check Open. Nothing sent.' :
            'I couldn’t identify one ticket. Give the exact ticket ID shown under Open. Nothing sent.');
        }
        q.ticket = candidates[0].ticket;
      }
      const matches = book.trades.filter(t => t.ticket === q.ticket && t.market === market);
      const t = matches.length === 1 && matches[0];
      if (!t || !t.copies.length) return fail('No matching chart ticket was found for this market.');
      if (picked && (!pickRows(book,market).includes(t) || !guard.pickCurrent(t)))
        return fail('The selected ticket changed. Refresh the list and choose again. Nothing sent.');
      const waiting = t.copies.every(c => c.state === 'resting'), opened = t.copies.every(c => c.state === 'open');
      if ((!waiting && !opened) || (action !== 'modify' && (action === 'cancel' ? !waiting : !opened)))
        return fail('The trade copies do not all match that action. Review their status under Open.');
      BK = book;
      if (action === 'modify') {
        if (!waiting && Object.hasOwn(q,'entry')) return fail('An open trade’s entry cannot be changed.');
        const editDraft = edit(t.ticket);
        if (!editDraft) return stale();
        for (const k of levels) if (Object.hasOwn(q,k)) editDraft[k] = q[k];
        const issue = picked && !levels.some(k=>Object.hasOwn(q,k)) ? '' : editWrong(editDraft,last());
        if (issue) { E = null; return fail(issue); }
        if (!change(editDraft)&&levels.some(k=>Object.hasOwn(q,k))) {
          E=null;
          return fail('The selected levels already match the editor. Check each copy under Open. Nothing changed.');
        }
      }
      reveal('open', true);
      const row = el.querySelector('[data-trade="'+q.ticket+'"]');
      const control = row?.querySelector(action === 'modify' ? '[data-a="save"]' : '[data-act="'+action+'"]');
      if (!control) return fail('The requested control is unavailable. Check Open. Nothing sent.');
      control.scrollIntoView?.({block:'nearest'});
      control.style.outline = '2px solid currentColor';
      control.style.outlineOffset = '2px';
      if (picked && action==='modify' && !levels.some(k=>Object.hasOwn(q,k)))
        return success('Opened the selected demo ticket for editing under Open. Nothing changed.');
      const outcome=success('Review the selected demo ticket under Open. '+(action === 'modify' ? 'Check the levels, then choose ' : 'Choose ')+labels[action]+' there to apply it to all copies. Nothing sent.');
      return reviewSingleDemo(outcome,t,action,guard);
    } catch { return fail('I couldn’t verify the demo ticket. Check the Trade panel. Nothing sent.'); }
  }
  root.CPTrade = { ...api, saturn, toggle() { if (el.hidden) show(); else hide(); },
    mount(h) { if (el) return; H = h; el = document.createElement('section'); el.id = 'cp-trade'; el.className = 'cp-trade'; el.hidden = true; el.setAttribute('aria-label', 'Trade from the chart'); document.body.append(el);
      dock = document.createElement('aside'); dock.id='ct-dock'; dock.hidden=true;
      dock.setAttribute('aria-label','Account profit and loss');
      dock.innerHTML='<button type="button"></button><button type="button" aria-label="Hide profit and loss"><svg aria-hidden="true" width="14" height="14" viewBox="0 0 16 16"><path d="m4 4 8 8m0-8-8 8" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg></button>';
      document.getElementById('cp-grid').append(dock);
      dock.querySelector('button').onclick = () => { small = false; show(); el.querySelector('.ct-b').scrollTop = 0; };
      dock.lastElementChild.onclick = () => { pinned = false; dock.hidden = true; suspend(); returnToChart(); };
      dock.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Escape') dock.lastElementChild.click(); });
      dock.addEventListener('pointerdown', e => e.stopPropagation());
      monitor = document.createElement('div'); monitor.className = 'ct-monitor'; renderMonitor();
      monitor.addEventListener('toggle', renderMonitor, true);
      monitor.addEventListener('change', e => { if (e.target.tagName === 'SELECT') { viewKey = e.target.value; renderMonitor(); } });
      root.addEventListener('offline', () => networkChanged(true));
      root.addEventListener('online', () => networkChanged(false));
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) { accountReview = null; accountNotice = ''; accountRead++; resetCheck(); saturnEpoch++; group = null; groupNotice = ''; suspend(); return; }
        connect();
        if (!el.hidden && !offline && !busy) { readBook(); if (!ACC || tab === 'accounts') readAcc(); }
      });
      const refreshSettings=()=>{if(!document.hidden&&!offline&&!busy&&(snapshot||!el.hidden))syncAccounts().catch(()=>{});};
      setInterval(refreshSettings,30000);
      document.addEventListener('visibilitychange',refreshSettings);
      root.addEventListener('pagehide', suspend); root.addEventListener('pageshow', connect);
      el.addEventListener('click', onClick); el.addEventListener('change', onChange); el.addEventListener('keydown', tradeKeys);
      root.addEventListener('pointerdown', onDown, true); root.addEventListener('pointermove', onMove, true); root.addEventListener('pointerup', onUp, true); root.addEventListener('pointercancel', onUp, true); } };
})(typeof window !== 'undefined' ? window : globalThis);
