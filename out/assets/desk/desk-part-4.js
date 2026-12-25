(function () {
  const API = /^https?:$/.test(location.protocol) && !/github\.io$/.test(location.hostname) ? location.origin + '/api/ctrader-link' : null;
  const $ = (id) => document.getElementById(id);
  const ls = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { return null; } };
  const userKey = () => (window.MS_ACCT && window.MS_ACCT.u) || null;
  const sessKey = () => 'ms-ct-sess-' + (userKey() || 'x');
  const esc = (x) => String(x == null ? '' : x).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  let state = { data: null, all: null, book: ls('ms-ct-book') || '', days: 30, account: ls('ms-ct-acc-' + (userKey() || 'x')) || '', timer: 0, busy: false };
  // where the accounts render: the profile page (8 Nov, owner) or the dialog (the cTrader link flow's return)
  let MODE = 'page';
  const dlg = () => $('ms-ct'), body = () => $(MODE === 'page' ? 'ms-pf-b' : 'ms-ct-b'), subEl = () => $(MODE === 'page' ? 'ms-pf-sub' : 'ms-ct-sub'), titleEl = () => $(MODE === 'page' ? 'ms-pf-t' : 'ms-ct-t');
  const active = () => (MODE === 'page' ? !!($('v-profile') && !$('v-profile').hidden) : !!(dlg() && dlg().open));
  const money = (v, ccy, sign) => { if (v == null || !isFinite(v)) return '—'; let s; try { s = new Intl.NumberFormat(undefined, ccy ? { style: 'currency', currency: ccy, minimumFractionDigits: 2, maximumFractionDigits: 2 } : { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Math.abs(v)); } catch (e) { s = Math.abs(v).toFixed(2); } return (v < 0 ? '−' : sign && v > 0 ? '+' : '') + s; };
  const cls = (v) => (v > 0 ? 'ct-pos' : v < 0 ? 'ct-neg' : '');
  // CT_WHEN (6 Dec 2026): dates and prices like the rest of the Desk, "4 Dec, 16:06" and "3,726.1" (they read "Dec 4 04:06 PM" and "3726.1" in a US browser)
  const px = (v) => (v == null || !isFinite(+v) ? '—' : (+v).toLocaleString('en-GB', { maximumFractionDigits: 6 }));
  const when = (iso) => { if (!iso) return '—'; const d = new Date(iso); return isNaN(d) ? '—' : d.toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }); };
  async function call(body) { const r = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), cache: 'no-store' }); const j = await r.json().catch(() => ({})); if (r.status === 401) { ls(sessKey(), null); } if (!r.ok) { const e = new Error(j.error || ('Error ' + r.status)); e.status = r.status; throw e; } return j; }

  function linkForm(msg, ok) {
    const has = !!ls(sessKey());
    { const t = titleEl(); if (t) t.textContent = window.MS_WHO === 'owner' ? 'Demo accounts' : 'My cTrader account'; }   // 4 Dec 2026: a member links their own account here
    body().innerHTML = `<div class="ct-link"><p>Link your own cTrader account to see your balance, live floating P&amp;L, open trades and trade history here. The link is <b>view only</b>: it cannot place, change or close trades, and you can remove it any time.</p>
      ${has ? '' : `<label>Your Aureum Desk password (to confirm it is you)<input type="password" id="ms-ct-pw" autocomplete="current-password"></label>`}
      <div><button type="button" class="ct-btn" id="ms-ct-go">Connect cTrader</button></div><div class="ct-msg${ok ? ' ok' : ''}" id="ms-ct-msg" role="status">${esc(msg || '')}</div>
      <p style="font-size:12px;color:var(--ink-faint)">You will sign in on cTrader's own page (id.ctrader.com) and choose which accounts to share. Your cTrader password never reaches this site.</p></div>`;
    const go = $('ms-ct-go'), pw = $('ms-ct-pw');
    if (pw) pw.addEventListener('keydown', (e) => { if (e.key === 'Enter') go.click(); });
    go.addEventListener('click', async () => {
      go.disabled = true; $('ms-ct-msg').className = 'ct-msg'; $('ms-ct-msg').textContent = 'Opening cTrader…';
      try {
        if (!ls(sessKey())) { const s = await call({ action: 'session', user: userKey() && userKey() !== 'owner' ? userKey() : '', pw: pw ? pw.value : '' }); ls(sessKey(), s.session); }
        const st = await call({ action: 'start', session: ls(sessKey()) }); location.href = st.url;
      } catch (e) { go.disabled = false; $('ms-ct-msg').textContent = e.status === 401 ? 'Please enter your password again.' : e.message; if (e.status === 401) linkForm('Please enter your password again.'); }
    });
    if (pw && MODE !== 'page') setTimeout(() => pw.focus(), 50);   // only in the dialog: on the Profile page it took focus at every visit and opened a phone's keyboard
  }

  function render(d) {
    const ccy = d.account && d.account.currency, open = d.open || [], hist = d.history || [], orders = d.orders || [];
    const net = hist.reduce((a, h) => a + (h.net || 0), 0), wins = hist.filter((h) => h.net > 0).length;
    const OWN = document.documentElement.dataset.ct === 'owner' || d.source !== 'council';   // others (Fred, Orlando, Carlos) get the edge label only, never an account number
    subEl().innerHTML = `${d.label ? `<b>${esc(d.label)}</b> · ` : ''}${esc((d.account && d.account.broker) || 'cTrader')}${OWN ? ` · ${esc((d.account && (d.account.login || d.account.id)) || '')}` : ''} · <span class="ct-tag${d.account && d.account.live ? ' live' : ''}">${d.account && d.account.live ? 'Live' : 'Demo'}</span> · view only`;
    titleEl().textContent = OWN && d.source !== 'council' ? 'My cTrader account' : 'Demo accounts';
    // the owner's demo accounts, one per book (council / ICT / shadows / LIT / replica): the overview is the switcher
    const all = state.all || [], tot = (k) => all.reduce((a, x) => a + (x[k] || 0), 0), closed = (x) => (x.history || []).reduce((a, h) => a + (h.net || 0), 0);
    const books = all.length > 1 ? `<section class="ct-sec"><h4>Accounts <small>${all.length} demo · one per book</small></h4><div class="ct-tw"><table class="ct-t ct-books"><thead><tr><th>Book</th>${OWN ? '<th class="hide-s">Account</th>' : ''}<th class="n">Balance</th><th class="n hide-s">Equity</th><th class="n">Floating</th><th class="n">Closed · 30 d</th><th class="n hide-s">Open</th></tr></thead><tbody>${all.map((x) => x.error
        ? `<tr data-book="${esc((x.books || [])[0] || '')}"${x === d ? ' aria-selected="true"' : ''}><td class="ct-book">${esc(x.label)}</td><td colspan="${OWN ? 6 : 5}" class="ct-err">${esc(x.error)}</td></tr>`
        : `<tr data-book="${esc((x.books || [])[0] || '')}"${x === d ? ' aria-selected="true"' : ''}><td class="ct-book">${esc(x.label)}</td>${OWN ? `<td class="hide-s">${esc(x.account.login || x.account.id || '')}</td>` : ''}<td class="n">${money(x.balance, x.account.currency)}</td><td class="n hide-s">${money(x.equity, x.account.currency)}</td><td class="n ${cls(x.floating)}">${money(x.floating, x.account.currency, true)}</td><td class="n ${cls(closed(x))}">${money(closed(x), x.account.currency, true)}</td><td class="n hide-s">${(x.open || []).length}${(x.orders || []).length ? ` <small style="color:var(--ink-faint)">+${x.orders.length} resting</small>` : ''}</td></tr>`).join('')}</tbody>
      ${all.filter((x) => !x.error).length > 1 && new Set(all.filter((x) => !x.error).map((x) => (x.account || {}).currency || '')).size === 1 ? `<tfoot><tr><th>All</th>${OWN ? '<th class="hide-s"></th>' : ''}<th class="n">${money(tot('balance'), ccy)}</th><th class="n hide-s">${money(tot('equity'), ccy)}</th><th class="n ${cls(tot('floating'))}">${money(tot('floating'), ccy, true)}</th><th class="n ${cls(all.reduce((a, x) => a + closed(x), 0))}">${money(all.reduce((a, x) => a + closed(x), 0), ccy, true)}</th><th class="n hide-s">${all.reduce((a, x) => a + (x.open || []).length, 0)}</th></tr></tfoot>` : ''}</table></div></section>` : '';
    const accSel = (d.accounts || []).length > 1 ? `<div class="ct-acc"><label for="ms-ct-acc" style="font-size:13px;color:var(--ink-dim)">Account</label><select id="ms-ct-acc">${d.accounts.map((a) => `<option value="${esc(a.id)}"${a.id === d.account.id ? ' selected' : ''}>${esc(a.broker || 'cTrader')} · ${esc(a.login || a.id)} · ${a.live ? 'Live' : 'Demo'}</option>`).join('')}</select></div>` : '';
    const openRows = open.map((p) => `<tr><td>${esc(p.symbol)}</td><td><span class="ct-side ${p.side}">${p.side}</span></td><td class="n">${p.lots ?? '—'}</td><td class="n">${px(p.entry)}</td><td class="n hide-s">${px(p.sl)}</td><td class="n hide-s">${px(p.tp)}</td><td class="hide-s">${when(p.openedAt)}</td><td class="n ${cls(p.pnl)}"><b>${money(p.pnl, ccy, true)}</b></td></tr>`).join('');
    const ordRows = orders.map((o) => `<tr><td>${esc(o.symbol)}</td><td><span class="ct-side ${o.side}">${o.side}</span></td><td>${o.type === 2 ? 'Limit' : o.type === 3 ? 'Stop' : 'Order'}</td><td class="n">${o.lots ?? '—'}</td><td class="n">${px(o.price)}</td><td class="n hide-s">${px(o.sl)}</td><td class="n hide-s">${px(o.tp)}</td></tr>`).join('');
    const histRows = hist.slice(0, 200).map((h) => `<tr><td>${when(h.closedAt)}</td><td>${esc(h.symbol)}</td><td><span class="ct-side ${h.side}">${h.side}</span></td><td class="n">${h.lots ?? '—'}</td><td class="n hide-s">${px(h.entry)}</td><td class="n hide-s">${px(h.exit)}</td><td class="n hide-s">${money((h.swap || 0) + (h.commission || 0), ccy)}</td><td class="n ${cls(h.net)}"><b>${money(h.net, ccy, true)}</b></td></tr>`).join('');
    body().innerHTML = `${books}${accSel}
      ${books ? `<h4 style="margin:0 0 -8px;font-size:14px">${esc(d.label)} account <small style="color:var(--ink-faint);font-weight:500">${esc((d.books || []).map((b) => ({ council: 'the council\'s own trades', ict: 'the ICT desk', shadow: 'shadow variants under test', lit: 'the LIT stream', replica: 'the replica stream' })[b] || b).join(', '))}</small></h4>` : ''}
      ${d.error ? `<div class="ct-empty">${esc(d.label || '')}: ${esc(d.error)}</div>` : ''}
      <div class="ct-stats"><div><span>Balance</span><b>${money(d.balance, ccy)}</b></div><div><span>Equity</span><b>${money(d.equity, ccy)}</b></div>
        <div><span><i class="ct-live-dot" aria-hidden="true"></i> Floating P&amp;L</span><b class="${cls(d.floating)}">${money(d.floating, ccy, true)}</b></div>
        <div><span>Closed P&amp;L · ${d.days} days</span><b class="${cls(net)}">${money(net, ccy, true)}</b></div></div>
      <section class="ct-sec"><h4>Open trades <small>${open.length}</small></h4>${open.length ? `<div class="ct-tw"><table class="ct-t"><thead><tr><th>Symbol</th><th>Side</th><th class="n">Lots</th><th class="n">Entry</th><th class="n hide-s">Stop</th><th class="n hide-s">Target</th><th class="hide-s">Opened</th><th class="n">P&amp;L</th></tr></thead><tbody>${openRows}</tbody></table></div>` : '<div class="ct-empty">No open trades.</div>'}</section>
      ${orders.length ? `<section class="ct-sec"><h4>Pending orders <small>${orders.length}</small></h4><div class="ct-tw"><table class="ct-t"><thead><tr><th>Symbol</th><th>Side</th><th>Type</th><th class="n">Lots</th><th class="n">Price</th><th class="n hide-s">Stop</th><th class="n hide-s">Target</th></tr></thead><tbody>${ordRows}</tbody></table></div></section>` : ''}
      <section class="ct-sec"><h4>History <small>${hist.length} closed · ${hist.length ? Math.round((wins / hist.length) * 100) + '% winners' : '—'}</small><span class="ct-chips" role="group" aria-label="History period"${d.source === 'council' ? ' hidden' : ''}>${[7, 30, 90].map((n) => `<button type="button" data-days="${n}" aria-pressed="${state.days === n}">${n} days</button>`).join('')}</span></h4>
        ${hist.length ? `<div class="ct-tw"><table class="ct-t"><thead><tr><th>Closed</th><th>Symbol</th><th>Side</th><th class="n">Lots</th><th class="n hide-s">Entry</th><th class="n hide-s">Exit</th><th class="n hide-s">Fees + swap</th><th class="n">Net P&amp;L</th></tr></thead><tbody>${histRows}</tbody></table></div>` : `<div class="ct-empty">No closed trades in the last ${d.days} days.</div>`}</section>
      <div class="ct-f"><span>${d.source === 'council' ? `${OWN ? "From the council's own connection to your demo account" : "The council's demo accounts, one per edge · paper money"} · updated ${new Date(d.at).toLocaleTimeString()} (every few minutes)` : `Updated ${new Date(d.at).toLocaleTimeString()} · refreshes every 15 s while open`}</span><span class="sp"></span>${OWN ? '<button type="button" class="ct-btn ghost" id="ms-ct-relink">Link other accounts</button>' : ''}${d.source === 'council' ? '' : '<button type="button" class="ct-btn ghost" id="ms-ct-un">Remove link</button>'}</div>`;
    const sel = $('ms-ct-acc'); if (sel) sel.addEventListener('change', () => { state.account = sel.value; ls('ms-ct-acc-' + (userKey() || 'x'), sel.value); load(true); });
    body().querySelectorAll('.ct-books tbody tr[data-book]').forEach((tr) => { const pick = (kb) => { state.book = tr.dataset.book; ls('ms-ct-book', state.book); const x = (state.all || []).find((a) => (a.books || [])[0] === state.book); if (x) { render(x); if (kb) { const r = body().querySelector('.ct-books tr[aria-selected="true"]'); if (r) r.focus({ preventScroll: true }); } } };
      tr.tabIndex = 0; tr.title = `Show the ${tr.cells[0].textContent} account`; tr.addEventListener('click', () => pick(false)); tr.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(true); } }); });   // rows were mouse-only
    body().querySelectorAll('[data-days]').forEach((b) => b.addEventListener('click', () => { state.days = +b.dataset.days; load(true); }));
    if ($('ms-ct-relink')) $('ms-ct-relink').addEventListener('click', () => linkForm());
    if ($('ms-ct-un')) $('ms-ct-un').addEventListener('click', async () => { if (!(await msConfirm('Remove the cTrader link from your profile? You can link it again later.', { title: 'Unlink cTrader', ok: 'Unlink', danger: true }))) return; try { await call({ action: 'unlink', session: ls(sessKey()) }); state.data = null; linkForm('Link removed.', true); } catch (e) { alert(e.message); } });
  }

  async function load(showBusy) {
    if (state.busy || !active()) return;
    if (!API) { body().innerHTML = '<div class="ct-empty">Open the site on aureumdesk.co.uk to link cTrader.</div>'; return; }
    // the owner's demo account needs no link: the council loop publishes it (council/ctrader-account.mjs -> ctrader/account.json)
    if (document.documentElement.dataset.ct && !ls(sessKey())) {
      try {
        const r2 = await fetch((window.MS_CDATA || '/cdata/') + 'ctrader/accounts.json?t=' + Date.now(), { cache: 'no-store' }); const all = r2.ok ? (await r2.json()).accounts : null;
        if (Array.isArray(all) && all.some((a) => a.account && !a.error)) {
          state.all = all; const pick = all.find((a) => (a.books || [])[0] === state.book) || all.find((a) => a.base && !a.error) || all.find((a) => !a.error);
          state.data = pick; render(pick); return;
        }
        const r = await fetch((window.MS_CDATA || '/cdata/') + 'ctrader/account.json?t=' + Date.now(), { cache: 'no-store' }); const d = r.ok ? await r.json() : null;
        if (d && d.account && !d.error) { state.all = null; state.data = d; render(d); return; } } catch (e) {}
      linkForm(); return;
    }
    if (!ls(sessKey())) { linkForm(); return; }
    state.busy = true; if (showBusy || !state.data) { const m = body().querySelector('.ct-f span') || null; if (m) m.textContent = 'Updating…'; else body().innerHTML = '<div class="ct-empty">Loading your cTrader account…</div>'; }
    try {
      const d = await call({ action: 'summary', session: ls(sessKey()), account: state.account, days: state.days });
      if (!d.linked) { state.data = null; linkForm(); return; }
      if (!d.account) { body().innerHTML = `<div class="ct-empty">${esc(d.error || 'No accounts shared.')}</div>`; return; }
      state.data = d; render(d);
    } catch (e) {
      if (e.status === 401) linkForm('Your session ended. Please enter your password again.');
      else if (state.data) { const f = body().querySelector('.ct-f span'); if (f) f.textContent = 'Could not refresh: ' + e.message; }
      else body().innerHTML = `<div class="ct-empty">${esc(e.message)}</div><div><button type="button" class="ct-btn ghost" id="ms-ct-retry">Try again</button></div>`, $('ms-ct-retry') && $('ms-ct-retry').addEventListener('click', () => load(true));
    } finally { state.busy = false; }
  }
  // the list on the profile (17 Nov 2026, owner: "make profile like this example"): the theme row is a switch, the More rows
  // show only while their card is shown, the Academy row only where the account menu offers it (the owner)
  function pfSync() {
    const L = document.documentElement.dataset.theme === 'light', t = $('ms-pf-theme');
    { const pp = $('ms-pf-pp'), on = !!(window.msPaperOn && window.msPaperOn()); if (pp) { pp.setAttribute('aria-checked', String(on)); const sm = pp.querySelector('.pf-tx small'); if (sm) sm.textContent = on ? 'On: shown above the charts' : 'Off: practise trades with play money'; } }
    if (t) { t.setAttribute('aria-checked', String(L)); const b = t.querySelector('.pf-tx b'), sm = t.querySelector('.pf-tx small'); if (b) b.textContent = 'Light theme'; if (sm) sm.textContent = L ? 'On: tap for the dark theme' : 'Easier to read in daylight'; }
    { const me = $('ms-pf-me'); if (me) me.hidden = !me.querySelector('.pf-row:not([hidden])'); }   // no photo or name to change: no card
    const out = $('ms-pf-out'), mo = $('ms-me-out'); if (out && mo) { const b = out.querySelector('.pf-tx b'); if (b) b.textContent = mo.textContent || 'Log out'; }
    pfPlace();
  }
  // 5 Dec 2026 (owner: "Profile needs more organised"): the cards stand in sections, one shown at a time. For the owner the
  // accounts card (the council's demo accounts) and the messages card (what members asked for) are administration; for a member
  // they are their own (Trading, Messages). A section with no card shown is hidden with its tab; the chosen tab is kept on this
  // device, and a tab that is gone falls back to the first one shown.
  const PF_TAB = 'ms-pf-tab';
  function pfPlace() {
    const own = document.documentElement.dataset.role === 'owner', mine = $('ms-pf-mine'), adm = $('ms-pf-admin'), msg = $('ms-pf-s-msg'); if (!mine || !adm || !msg) return;
    if (own) { if ($('ms-pf-acct').parentNode !== adm) adm.insertBefore($('ms-pf-acct'), $('ms-pf-dset')); if ($('ms-pf-msg').parentNode !== adm) adm.insertBefore($('ms-pf-msg'), $('ms-pf-nt')); }
    else { if ($('ms-pf-acct').parentNode !== mine) mine.insertBefore($('ms-pf-acct'), mine.querySelector('.pf-ct')); if ($('ms-pf-msg').parentNode !== msg) msg.appendChild($('ms-pf-msg')); }
    const acctT = document.querySelector('[data-pf-tab="trade"] .pf-tx small'); if (acctT) acctT.textContent = !mine.contains($('ms-pf-acct')) ? 'Obsidian on MetaTrader 5' : $('ms-pf-tl') && !$('ms-pf-tl').hidden ? 'Your cTrader account and live trading' : 'Your cTrader account';
    document.querySelectorAll('#v-profile .pf-main > .pf-grp').forEach((g) => { g.hidden = ![].some.call(g.querySelectorAll(':scope > .pf-ct'), (c) => !c.hidden);
      const t = $('ms-pf-tab-' + g.dataset.pfSec); if (t) t.hidden = g.hidden; });
    pfTab();
  }
  function pfTab(k, focus) {
    if (k) try { localStorage.setItem(PF_TAB, k); } catch (e) {}
    if (!k) try { k = localStorage.getItem(PF_TAB); } catch (e) {}
    const tabs = [].slice.call(document.querySelectorAll('#ms-pf-tabs [data-pf-tab]')), shown = tabs.filter((t) => !t.hidden);
    const cur = shown.find((t) => t.dataset.pfTab === k) || shown[0]; if (!cur) return;
    tabs.forEach((t) => { const on = t === cur; t.setAttribute('aria-selected', String(on)); t.tabIndex = on ? 0 : -1;
      const g = $(t.getAttribute('aria-controls')); if (g) g.classList.toggle('pf-cur', on); });
    if (focus) cur.focus();
  }
  // a card asked for from elsewhere (a link, a notice): its section is shown first, then the card is brought into view
  window.msProfileCard = function (id) {
    const c = $(id), g = c && c.closest('.pf-grp'); if (!g) return; pfTab(g.dataset.pfSec);
    c.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
    c.classList.remove('pf-hit'); void c.offsetWidth; c.classList.add('pf-hit');
  };
  // the profile page: identity from the account menu, the day's numbers, and the accounts below
  window.msProfile = function () {
    if (document.documentElement.dataset.role === 'public' || !userKey()) return;
    MODE = 'page';
    const cp = (a, b2) => { const x = $(a), y = $(b2); if (x && y) y.innerHTML = x.innerHTML.replace(/(id="|url\(#)av/g, '$1pfav'); };   // the portrait's gradients get ids of their own: a copy pointing at the hidden menu's drew nothing
    cp('ms-me-av2', 'ms-pf-av'); cp('ms-me-name2', 'ms-pf-name'); cp('ms-me-role', 'ms-pf-role'); cp('ms-me-today', 'ms-pf-today');
    { const pu = document.getElementById('ms-pf-user'), A0 = window.MS_ACCT; if (pu) { const un = A0 && A0.u ? (A0.u === 'owner' ? 'owner' : A0.u) : ''; pu.textContent = un ? 'Username: ' + un + ' · you sign in with it or your email' : ''; pu.hidden = !un; } }   // 18 Nov 2026: usernames sign in
    ['photo', 'rename'].forEach((k) => { const b = $('ms-pf-' + k); if (b) b.hidden = !$('ms-me-' + k); });
    if ($('ms-pf-edit')) $('ms-pf-edit').hidden = !$('ms-me-rename'); if ($('ms-pf-photo2')) $('ms-pf-photo2').hidden = !$('ms-me-photo');
    if (window.msPfMore) window.msPfMore();   // the banner and the email form (assets/profile-more.js)
    pfSync();
    load(true);
    mcpCard();
    clearInterval(state.timer); state.timer = setInterval(() => { if (!document.hidden && active()) load(false); else if (!active()) clearInterval(state.timer); }, 15000);
  };
  // Fred's ChatGPT connector (owner, 8 Nov: only Fred). The URL carries his key, so it is shown after his password, never stored.
  const MCP_API = API ? location.origin + '/api/mcp' : null;
  function mcpCard() {
    const c = $('ms-pf-mcp'); if (!c) return;
    const A0 = window.MS_ACCT || {}, me = userKey() !== 'owner' && (A0.role !== 'owner' || A0.mcp || (A0.perms && A0.perms.mcp)) ? userKey() : null; if (!me || !document.documentElement.dataset.mcp || !MCP_API) { c.hidden = true; return; }
    c.hidden = false; const b = $('ms-pf-mcp-b'); if (b.dataset.ready) return; b.dataset.ready = '1';
    const steps = `<ol><li>In ChatGPT (web): Settings → Apps → Advanced settings → Developer mode on, then Create app.</li><li>Paste the URL above as the MCP server URL; Authentication: <b>None</b>.</li><li>Enable it in a chat and ask "call ict_guide" first, then for example "backtest NQ 2020-now with the stop band 0.3-0.6" or "compare skipping Fridays with the live rule".</li></ol><p class="ms-note" style="margin:10px 0 0">The URL is your key: keep it to yourself. Changes you propose become a draft pull request for the owner; nothing changes live until the owner merges. Paper trading only.</p>`;
    b.innerHTML = `<label>Your Aureum Desk password (to show your connector URL)<input type="password" id="ms-mcp-pw" autocomplete="current-password"></label><div style="margin-top:10px"><button type="button" class="ct-btn" id="ms-mcp-go">Show my connector URL</button></div><div class="ct-msg" id="ms-mcp-msg" role="status"></div>`;
    const go = $('ms-mcp-go'), pw = $('ms-mcp-pw');
    pw.addEventListener('keydown', (e) => { if (e.key === 'Enter') go.click(); });
    go.addEventListener('click', async () => {
      go.disabled = true; $('ms-mcp-msg').textContent = 'Checking…';
      try {
        const r = await fetch(MCP_API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'mykey', user: me, pw: pw.value }), cache: 'no-store' });
        const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || (r.status >= 500 ? `The server could not answer (error ${r.status}). Try again in a minute.` : 'Error ' + r.status));
        b.innerHTML = `<div class="mcp-url"><code id="ms-mcp-url">${esc(j.url)}</code><button type="button" class="ms-tbtn" id="ms-mcp-copy">Copy</button></div>${steps}`;
        $('ms-mcp-copy').addEventListener('click', async () => { try { await navigator.clipboard.writeText(j.url); $('ms-mcp-copy').textContent = 'Copied'; } catch (e) { $('ms-mcp-copy').textContent = 'Select and copy'; } });
      } catch (e) { go.disabled = false; $('ms-mcp-msg').textContent = e instanceof TypeError ? (navigator.onLine === false ? 'You are offline. Connect and try again.' : 'The server could not be reached. Check your connection and try again.') : e.message; }
    });
  }
  function open(msg) {
    if (document.documentElement.dataset.role === 'public' || !userKey()) return;
    MODE = 'dlg';
    const d = dlg(); if (!d.open) d.showModal();
    if (msg) linkForm(msg.text, msg.ok);
    if (!msg || msg.ok) load(true);
    clearInterval(state.timer); state.timer = setInterval(() => { if (!document.hidden) load(false); }, 15000);
  }
  document.addEventListener('DOMContentLoaded', () => {
    const b = $('ms-me-ct'); if (b) b.addEventListener('click', () => { const me = $('ms-me'); if (me) me.open = false; location.hash = '#profile'; setTimeout(() => window.msProfileCard && msProfileCard('ms-pf-acct'), 80); });
    const pl = $('ms-me-profile'); if (pl) pl.addEventListener('click', () => { const me = $('ms-me'); if (me) me.open = false; });
    ['photo', 'photo2', 'rename', 'edit'].forEach((k) => { const b2 = $('ms-pf-' + k); if (b2) b2.addEventListener('click', () => { const src = $('ms-me-' + (k === 'edit' ? 'rename' : k === 'photo2' ? 'photo' : k)); if (src) src.click(); setTimeout(() => window.msProfile && msProfile(), 400); }); });
    // the site's colour (Haze look): kept on this device, read before the first paint by the tag scripts/pwa.mjs adds
    { const box = $('ms-pf-tint'), H = document.documentElement, mark = () => box && box.querySelectorAll('button').forEach((b) => b.setAttribute('aria-checked', String((H.dataset.tint || 'sage') === b.dataset.tint)));
      // the second theme (22 Dec 2026): assets/mx-look.js keeps the choice and loads the page again
      { const lk = $('ms-pf-lk'); if (lk && window.mxLook) { const cur = window.mxLook.get(); lk.querySelectorAll('button').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.mxLook === cur)));
          lk.addEventListener('click', (e) => { const b = e.target.closest('button[data-mx-look]'); if (b) window.mxLook.set(b.dataset.mxLook); });
          const ink = $('ms-pf-ink'), ic = ink && ink.querySelector('input'); if (ink && cur === 'liquid') { ink.hidden = false; if (box) box.hidden = true;   /* the colours of the standard look: Liquid has its own below */ try { ic.checked = localStorage.getItem('mxInk') !== 'off'; } catch (e) {} ic.addEventListener('change', () => { if (window.mxInk) window.mxInk.set(ic.checked); }); } } }
      if (box) { mark(); box.addEventListener('click', (e) => { const b = e.target.closest('button[data-tint]'); if (!b) return; const t = b.dataset.tint;
        if (t === 'sage') delete H.dataset.tint; else H.dataset.tint = t;
        try { localStorage.setItem('mxTint', t); } catch (err) {}
        if (window.mxLook && window.mxLook.get() !== 'standard') { window.mxLook.set('standard'); return; }
        mark(); // pure black is a dark page: picked in the light theme, it turns the dark one on
        if (window.msSetTheme && (H.dataset.theme || t === 'pure')) window.msSetTheme(t === 'pure' && H.dataset.theme !== 'midnight' ? 'dark' : H.dataset.theme, t === 'pure'); setTimeout(pfSync, 50); }); } }
    const pt = $('ms-pf-theme'); if (pt && $('ms-me-theme')) pt.addEventListener('click', () => { $('ms-me-theme').click(); setTimeout(pfSync, 50); });
    const pp = $('ms-pf-pp'); if (pp && window.msPaperOn) pp.addEventListener('click', () => { window.msPaperOn(!window.msPaperOn()); pfSync(); });
    const po = $('ms-pf-out'); if (po) po.addEventListener('click', () => { const o = $('ms-me-out'); if (o) o.click(); });
    // the section tabs: a tap shows that section; on the keyboard the arrows, Home and End move between the tabs (WAI tabs)
    { const tl = $('ms-pf-tabs'); if (tl) { tl.addEventListener('click', (e) => { const t = e.target.closest('[data-pf-tab]'); if (t) pfTab(t.dataset.pfTab); });
      tl.addEventListener('keydown', (e) => { const sh = [].slice.call(tl.querySelectorAll('[data-pf-tab]:not([hidden])')), i = sh.indexOf(document.activeElement); if (i < 0) return;
        const j = { ArrowDown: i + 1, ArrowRight: i + 1, ArrowUp: i - 1, ArrowLeft: i - 1, Home: 0, End: sh.length - 1 }[e.key]; if (j == null) return;
        e.preventDefault(); const t = sh[(j + sh.length) % sh.length]; pfTab(t.dataset.pfTab, true); }); } }
    // the sections follow their cards: the owner's cards and the connector open later, by their own scripts
    if (typeof MutationObserver === 'function') ['ms-pf-acct', 'ms-pf-pw', 'ms-pf-pk', 'ms-pf-push', 'ms-pf-msg', 'ms-pf-nt', 'ms-pf-snd', 'ms-pf-mcp', 'ms-pf-live', 'ms-pf-dset', 'ms-pf-ai', 'ms-pf-tl', 'ms-pf-obb', 'ms-pf-photo', 'ms-pf-rename', 'ms-pf-mail'].forEach((id) => { const c = $(id); if (c) new MutationObserver(pfSync).observe(c, { attributes: true, attributeFilter: ['hidden'] }); });
    new MutationObserver(pfSync).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'data-role'] });
    pfSync();
    // the router may have shown the profile before this module was ready (a direct #profile load): render it now
    if ($('v-profile') && !$('v-profile').hidden) setTimeout(() => window.msProfile && msProfile(), 0);
    $('ms-ct-x').addEventListener('click', () => dlg().close());
    dlg().addEventListener('close', () => { clearInterval(state.timer); if (location.hash === '#ctrader') history.replaceState(null, '', location.pathname + location.search.replace(/([?&])ct=[a-z]+&?/, '$1').replace(/[?&]$/, '')); });
    // back from cTrader's grant page: /market-structure.html?ct=linked#ctrader
    const ct = new URLSearchParams(location.search).get('ct');
    if (location.hash === '#ctrader' || ct) {
      const M = { linked: { text: 'cTrader linked.', ok: true }, denied: { text: 'Access was not granted on cTrader.' }, expired: { text: 'The link request expired. Please try again.' }, failed: { text: 'cTrader did not accept the link. Please try again.' }, trading: { text: 'Trading access given: the desk can now trade your live account with the owner\'s settings.', ok: true },
        viewonly: { text: 'cTrader gave view access only, so the desk cannot place trades. In cTrader ID (id.ctrader.com, Settings, Open API) remove this app\'s access, then press the trading button again and allow trading on the account.' },
        noaccount: { text: 'The approval holds no account the bots can use. On cTrader\'s page tick the accounts the bots may trade (live, demo or both, four at most), then approve again. Where the owner fixed an account, that one has to be ticked.' } };
      const why = new URLSearchParams(location.search).get('why'); if (why && M[ct]) M[ct] = { ...M[ct], text: M[ct].text + ' (' + why.slice(0, 90) + ')' };
      // a TRADING approval's answer belongs to the Profile's trading card, never to the read-only link dialog (2 Dec 2026)
      let tl = false; try { tl = sessionStorage.getItem('ms-tl-back') === '1'; sessionStorage.removeItem('ms-tl-back'); } catch (e) {}
      if (ct && (tl || ct === 'trading' || ct === 'viewonly' || ct === 'noaccount')) {
        const T = { expired: 'The request expired before cTrader answered. Press the button again.', denied: 'Trading access was not given on cTrader.', failed: 'cTrader did not accept the approval. Press the button again.' };
        const B = { text: T[ct] ? T[ct] + (why ? ' (' + why.slice(0, 90) + ')' : '') : (M[ct] && M[ct].text) || 'Something went wrong. Press the button again.', ok: ct === 'trading' };
        if (window.msTlBack) window.msTlBack(B);
        history.replaceState(null, '', location.pathname + '#profile'); window.dispatchEvent(new HashChangeEvent('hashchange'));
        setTimeout(() => window.msProfileCard && msProfileCard('ms-pf-tl'), 120);   // the answer shows in the Trading section
        return;
      }
      // a view-only link started in the Journal (6 Dec 2026, owner: "On journal they can connect they ctrader from there") lands back there
      let tj = false; try { tj = sessionStorage.getItem('ms-tj-back') === '1'; sessionStorage.removeItem('ms-tj-back'); } catch (e) {}
      if (ct && tj) {
        try { sessionStorage.setItem('ms-tj-msg', JSON.stringify({ ok: ct === 'linked', text: ct === 'linked' ? 'cTrader linked. Your closed trades are coming in.' : (M[ct] && M[ct].text) || 'cTrader did not accept the link. Please try again.' })); } catch (e) {}
        history.replaceState(null, '', location.pathname + '#journal'); window.dispatchEvent(new HashChangeEvent('hashchange'));
        return;
      }
      setTimeout(() => open(ct === 'linked' ? null : M[ct] || null), 300);
      if (ct) history.replaceState(null, '', location.pathname + '#ctrader');
    }
  });
})();
