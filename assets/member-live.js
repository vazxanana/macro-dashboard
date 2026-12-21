/* CarlosFX member workspace. The server binds the fresh desk session to the existing cTrader confirmation. */
(function () {
  'use strict';
  const node = (id) => document.getElementById(id);
  const post = async (body) => {
    const r = await fetch('/api/ctrader-link', { method: 'POST', headers: {'Content-Type':'application/json'},
      credentials:'same-origin',cache:'no-store',body:JSON.stringify(body) });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(new Error(),{status:r.status});
    return data;
  };
  const E = (tag, text) => Object.assign(document.createElement(tag),text == null ? {} : {textContent:String(text)});
  const num = (v) => Number.isFinite(v) ? new Intl.NumberFormat(undefined,{minimumFractionDigits:2,maximumFractionDigits:2}).format(v) : '—';
  const row = (root, vals) => { const line = E('tr'); vals.forEach((v) => line.append(E('td',v ?? '—'))); root.append(line); };
  function table(title, rows, headings) {
    const wrap = E('div'); wrap.style.overflowX = 'auto';
    wrap.append(E('h3',title));
    if (!rows.length) { wrap.append(E('p','None reported.')); return wrap; }
    const t = E('table'), h = E('thead'), l = E('tr'), b = E('tbody');
    headings.forEach((v) => { const c = E('th',v); c.scope = 'col'; l.append(c); }); h.append(l); t.append(h,b);
    rows.forEach((r) => row(b,r)); wrap.append(t); return wrap;
  }
  function accounts(data) {
    return (Array.isArray(data.accounts) ? data.accounts : []).slice(0,4).map(a => {
      const box = E('article');
      box.className = 'card'; box.style.cssText = 'padding:16px;margin-top:14px';
      box.append(E('h2', (a.live ? 'Live' : 'Demo') + ' · ' + (a.tail ? 'ending in '+a.tail : 'linked account')));
      if (a.error) { box.append(E('p','cTrader could not read this account. Check the connection or try again.')); return box; }
      const currency = /^[A-Z]{3}$/.test(a.currency || '') ? ' '+a.currency : '';
      box.append(E('p','Balance '+num(a.balance)+currency+' · Equity '+num(a.equity)+currency+' · Open P&L '+num(a.floating)+currency));
      const arr = (value) => Array.isArray(value) ? value.slice(0,20) : [];
      box.append(table('Open positions',arr(a.open).map(p=>[p.symbol,p.side,num(p.lots),num(p.pnl)]),['Market','Side','Lots','P&L']));
      box.append(table('Recent closed trades',arr(a.history).map(p=>[p.symbol,p.side,p.closedAt ? String(p.closedAt).slice(0,10) : '—',num(p.net)]),['Market','Side','Closed','Net']));
      return box;
    });
  }
  window.openMemberLive = function (me) {
    if (!me || me.u !== 'carlosfx') return;
    const form = node('member-live-form'), field = node('member-live-password'), status = node('member-live-status'), host = node('member-live-accounts'), refresh = node('refresh');
    const key = 'ms-ct-sess-' + me.u;
    let current = null, busy = false;
    try { current = localStorage.getItem(key); } catch {}
    node('member-live').hidden = false; node('when').textContent = ''; refresh.hidden = false;
    async function load() {
      if (busy) return;
      if (!current) { form.hidden = false; status.textContent = 'Confirm your password to show linked account details.'; return; }
      busy = true; form.hidden = true; refresh.disabled = true; host.replaceChildren();
      status.textContent = 'Checking your linked cTrader accounts…';
      try {
        const r = await post({action:'member-live-view',session:current});
        const results = accounts(r);
        host.replaceChildren(...results);
        status.textContent = r.approved && results.length ? 'Only accounts linked to your own approval are shown.' :
          'No linked trading accounts to display. Manage your connection from your profile.';
      } catch (err) {
        if (err.status === 401) { current = null; try { localStorage.removeItem(key); } catch {} form.hidden = false; status.textContent = 'Please confirm your password again.'; }
        else if (err.status === 403) status.textContent = 'Account details are unavailable. Check your cTrader access in Profile.';
        else status.textContent = 'Account details could not be loaded. Try Refresh.';
      } finally { refresh.disabled = false; busy = false; }
    }
    form.addEventListener('submit', async (e) => {
      e.preventDefault(); if (busy) return; busy = true; const b = form.querySelector('button'); b.disabled = true;
      try {
        const response = await post({action:'session',user:me.u,pw:field.value});
        if (response.user !== me.u || typeof response.session !== 'string' || !response.session) throw new Error();
        current = response.session; try { localStorage.setItem(key,current); } catch {}
      } catch (err) { status.textContent = err.status === 403 ? 'Password not accepted.' : 'Could not confirm your password. Please try again.'; }
      finally { field.value = ''; b.disabled = false; busy = false; }
      if (current) await load();
    });
    refresh.onclick = load; load();
  };
})();
