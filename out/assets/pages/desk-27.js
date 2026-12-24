      // 30 Nov 2026 (owner: "Live money", "Is Carlos"; docs/owner-decisions.md item 65): the member's own approval for the bots to trade
      // his live account. Shown to the listed member only (the server, api/ctrader-link.js TRADE_MEMBERS, decides; this only hides it)
      (function () {
        const MEMBERS = { carlos: '0557' }, $ = (id) => document.getElementById(id);
        const ls = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { return null; } };
        // since 30 Nov 2026 the owner allows a member on the Users page (perms.liveTrade = the login's last digits); MEMBERS are the built-in defaults
        const tailOf = (A) => { if (!A || !A.u || A.u === 'owner') return null; const p = A.perms && A.perms.liveTrade; if (p === 'no') return null; if (/^\d{3,6}$/.test(String(p || ''))) return String(p); return MEMBERS[A.u] || null; };
        // 6 Dec 2026 (owner: "hide the one in the profile to connect the bot, I'll decide which account will have access to it"): the
        // card shows only to a member the owner allows on the Users page (digits, or 'yes' = they pick the account) and to Carlos's
        // built-in digits. The server decides (api/ctrader-link.js tradeRule); this only hides it.
        const allowed = (A) => !!(A && A.u && A.u !== 'owner' && (tailOf(A) || (A.perms && A.perms.liveTrade === 'yes')));
        const show = () => { const A = window.MS_ACCT, u = A && A.u, c = $('ms-pf-tl'), t = tailOf(A), ok = allowed(A); if (!c) return; c.hidden = !ok; if (!ok) return;
          $('ms-tl-end').hidden = !t; if (t) $('ms-tl-tail').textContent = t; $('ms-tl-pwl').hidden = !!ls('ms-ct-sess-' + u); const see = $('ms-tl-see'); if (see) see.hidden = !!ls('ms-ct-sess-' + u); };
        async function call(body) { const r = await fetch('/api/ctrader-link', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), cache: 'no-store' }); const j = await r.json().catch(() => ({})); if (!r.ok) { const e = new Error(j.error || ('Error ' + r.status)); e.status = r.status; throw e; } return j; }
        document.addEventListener('DOMContentLoaded', () => {
          show(); setTimeout(show, 1500); window.addEventListener('hashchange', show);
          const go = $('ms-tl-go'); if (!go) return;
          // 2 Dec 2026 (owner: "after it doesn't login and asks him to log again but read only"): the answer to a TRADING approval
          // is shown here, on this card. It used to open the read-only link dialog, which asked for the password and offered a
          // view-only link. The card also says whether an approval is stored.
          const state = async () => { const u = window.MS_ACCT && window.MS_ACCT.u, el = $('ms-tl-st'); if (!u || !el || $('ms-pf-tl').hidden) return;
            try { const r = await fetch('/api/ctrader-link?trade-status=' + encodeURIComponent(u), { cache: 'no-store' }); if (!r.ok) return; const j = await r.json();
              el.hidden = false; el.textContent = j.approved ? 'Connected for trading' + (j.at ? ' since ' + when(j.at) : '') + '. Nothing more to do: you do not need to link or log in again.' : 'Not connected for trading yet.';
              if (j.approved) go.textContent = 'Connect again';
              // the loop's own connection check for this approval (council/live-obsidian.mjs, live/<member>/obsidian.json `check`)
              if (j.approved && window.msData) { const J = await window.msData.json('live/' + u + '/obsidian.json').catch(() => null), c = J && J.check;
                if (c && c.approvalAt === j.at) el.textContent = c.ok ? 'Connected for trading: the desk reached your account ' + when(c.at) + (c.order && c.order.ok ? ' and a test order was accepted and taken away again' : c.order ? ', but its test order was not accepted (' + String(c.order.why || '').slice(0, 120) + ')' : ' and can place trades') + '. Nothing more to do.' : 'Your approval is stored, but the desk could not use it: ' + String(c.why || 'no reason given').slice(0, 200);
                else el.textContent += ' The desk checks the connection within a few minutes of an approval.'; } } catch (e) {} };
          setTimeout(state, 1800);
          // The member's own accounts (2 Dec 2026, owner: "it should show the acc data aswell as soon login such balance which
          // account open trades and pnl history, and a button to place a random test trade ... he can choose which account").
          // Read by the site with the member's own approval (api/ctrader-link.js 'trade-account'); nothing is kept in the browser.
          const box = $('ms-tl-acc'), E = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
          const num = (v, d) => (v == null || !isFinite(v) ? '—' : Number(v).toLocaleString([], { minimumFractionDigits: d == null ? 2 : d, maximumFractionDigits: d == null ? 2 : d }));
          const sgn = (v) => (v == null || !isFinite(v) ? '—' : (v > 0 ? '+' : v < 0 ? '−' : '') + num(Math.abs(v)));
          const when = (t) => { const d = t ? new Date(t) : null; return d && isFinite(d) ? d.getUTCDate() + ' ' + ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][d.getUTCMonth()] + ', ' + d.toISOString().slice(11, 16) + ' UTC' : '—'; };   // the desk's one style (6 Dec 2026)
          const table = (heads, rows) => { const w = E('div', 'tl-box'), t = E('table'), hr = E('tr'); heads.forEach((h) => hr.appendChild(E('th', null, h))); t.appendChild(hr);
            rows.forEach((r) => { const tr = E('tr'); r.forEach((c) => { const td = E('td', c && c.cls, c && c.t != null ? c.t : c); tr.appendChild(td); }); t.appendChild(tr); }); w.appendChild(t); return w; };
          const testLine = (a) => { const t = a.test, asked = a.asked;
            if (asked && (!t || Date.parse(t.want || 0) < Date.parse(asked))) return 'Test trade asked ' + when(asked) + ': the desk places it within a few minutes.';
            if (!t) return null;
            return t.ok ? 'Last test trade ' + when(t.at) + ': opened' + (t.opened ? ' at ' + t.opened : '') + (t.closed ? ' and closed at once' : ', its stop is on it') + (t.why ? ' (' + t.why + ')' : '') + '. The connection works.' : 'Last test trade ' + when(t.at) + ' was not placed: ' + String(t.why || 'no reason given').slice(0, 160); };
          let ACC = null, pollT = null;
          const draw = () => { if (!box) return; box.textContent = ''; if (!ACC || !ACC.approved || !(ACC.accounts || []).length) { box.hidden = true; return; } box.hidden = false;
            for (const a of ACC.accounts) { const c = E('div', 'tl-a'), h = E('div', 'tl-h'); h.appendChild(E('span', null, 'Account ending ' + a.tail)); h.appendChild(E('span', 'tl-kind', a.live ? 'Live' : 'Demo')); if (a.broker) h.appendChild(E('span', 'tl-kind', a.broker)); c.appendChild(h);
              if (a.error) c.appendChild(E('p', 'tl-note', 'Could not be shown: ' + a.error + '.'));
              else if (a.balance !== undefined) { const k = E('div', 'tl-k'), tile = (l, v, cls) => { const d = E('div'); d.appendChild(E('small', null, l)); d.appendChild(E('b', cls, v)); k.appendChild(d); }, cur = a.currency ? ' ' + a.currency : '';
                tile('Balance', num(a.balance) + cur); tile('Equity', num(a.equity) + cur); tile('Open profit', sgn(a.floating), a.floating > 0 ? 'up' : a.floating < 0 ? 'dn' : ''); tile('Closed, ' + (a.days || 30) + ' days', sgn(a.closedNet) + ' on ' + (a.closedN || 0) + (a.cut ? ' (not all)' : ''), a.closedNet > 0 ? 'up' : a.closedNet < 0 ? 'dn' : ''); c.appendChild(k);
                c.appendChild(E('div', 'tl-sub', 'Open trades (' + (a.open || []).length + ')'));
                if ((a.open || []).length) c.appendChild(table(['Market', 'Side', 'Lots', 'Entry', 'Stop', 'Target', 'Profit', 'Opened'], a.open.map((p) => [p.symbol, p.side, p.lots == null ? '—' : p.lots, p.entry, p.sl == null ? 'none' : p.sl, p.tp == null ? '—' : p.tp, { t: sgn(p.pnl), cls: p.pnl > 0 ? 'up' : p.pnl < 0 ? 'dn' : '' }, when(p.openedAt)])));
                else c.appendChild(E('p', 'tl-note', 'No trade is open.'));
                c.appendChild(E('div', 'tl-sub', 'Closed trades, last ' + (a.days || 30) + ' days'));
                if ((a.history || []).length) { const all = a.history, first = all.slice(0, 10), mk = (rows) => table(['Closed', 'Market', 'Side', 'Lots', 'Entry', 'Exit', 'Result'], rows.map((x) => [when(x.closedAt), x.symbol, x.side, x.lots == null ? '—' : x.lots, x.entry, x.exit, { t: sgn(x.net), cls: x.net > 0 ? 'up' : x.net < 0 ? 'dn' : '' }]));
                  let t = mk(first); c.appendChild(t); if (all.length > 10) { const more = E('button', 'ct-btn ghost', 'Show all ' + all.length); more.type = 'button'; more.style.marginTop = '8px'; more.addEventListener('click', () => { const n = mk(all); c.replaceChild(n, t); more.remove(); }); c.appendChild(more); } }
                else c.appendChild(E('p', 'tl-note', 'No closed trade in this time.'));
                if (a.at) c.appendChild(E('p', 'tl-note', 'Read from cTrader ' + when(a.at) + '. Results are after swap and commission.')); }
              const act = E('div', 'tl-act'), b = E('button', 'ct-btn ghost', 'Place a test trade on this account'); b.type = 'button'; b.dataset.tlTest = a.key; act.appendChild(b); c.appendChild(act);
              const tl = testLine(a); c.appendChild(E('p', 'tl-note', tl || 'A test trade buys the smallest size of EUR/USD (the cheapest market to cross) with a stop and closes it at once. It costs about the spread and shows that the desk can trade this account.'));
              box.appendChild(c); } };
          const load = async (light) => { const u = window.MS_ACCT && window.MS_ACCT.u, k = 'ms-ct-sess-' + u; if (!u || !box || $('ms-pf-tl').hidden || !ls(k)) return;
            try { const j = await call({ action: 'trade-account', session: ls(k), ...(light ? { light: true } : {}) });
              if (light && ACC && ACC.accounts) { for (const n of j.accounts || []) { const o = ACC.accounts.find((x) => x.key === n.key); if (o) { o.test = n.test; o.asked = n.asked; o.check = n.check; } } } else ACC = j; draw(); }
            catch (e) { if (e.status === 401) { ls(k, null); show(); } else if (!light && !ACC) { const msg = $('ms-tl-msg'); msg.classList.remove('ok'); msg.textContent = 'Your account could not be read just now. Open this page again in a minute.'; } } };
          const waiting = () => !!(ACC && (ACC.accounts || []).some((a) => a.asked && (!a.test || Date.parse(a.test.want || 0) < Date.parse(a.asked))));
          const poll = (n) => { clearTimeout(pollT); if (n <= 0) return; pollT = setTimeout(async () => { await load(true); if (waiting()) poll(n - 1); else load(false); }, 20000); };
          if (box) box.addEventListener('click', async (ev) => { const b = ev.target.closest('[data-tl-test]'); if (!b) return; const u = window.MS_ACCT && window.MS_ACCT.u, k = 'ms-ct-sess-' + u, key = b.dataset.tlTest, a = ACC && ACC.accounts.find((x) => x.key === key); if (!a) return;
            const ok = window.msConfirm ? await window.msConfirm('Place a test trade on the ' + (a.live ? 'LIVE' : 'demo') + ' account ending ' + a.tail + '? The desk buys the smallest size of EUR/USD with a stop and closes it at once.' + (a.live ? ' This is real money: it costs about the spread.' : ''), { title: 'Test trade', ok: 'Place it' }) : true; if (!ok) return;
            b.disabled = true; const msg = $('ms-tl-msg'); msg.classList.remove('ok'); msg.textContent = '';
            try { const r = await call({ action: 'trade-test', session: ls(k), account: key }); a.asked = r.asked; draw(); poll(18); }
            catch (e) { b.disabled = false; msg.textContent = e.status === 401 ? 'Please enter your password again.' : e.message; if (e.status === 401) { ls(k, null); show(); } } });
          setTimeout(() => load(false).then(() => { if (waiting()) poll(18); }), 2200); window.addEventListener('hashchange', () => { if (location.hash === '#profile' && !ACC) load(false); });
          const see = $('ms-tl-see'); if (see) see.addEventListener('click', async () => { const u = window.MS_ACCT && window.MS_ACCT.u, k = 'ms-ct-sess-' + u, msg = $('ms-tl-msg'); msg.classList.remove('ok'); msg.textContent = '';
            try { const r = await call({ action: 'session', user: u, pw: $('ms-tl-pw').value }); ls(k, r.session); $('ms-tl-pw').value = ''; show(); await load(false); if (ACC && !ACC.approved) msg.textContent = 'No account is connected for trading yet.'; }
            catch (e) { msg.textContent = e.message; } });
          window.msTlAccounts = () => (ACC ? JSON.parse(JSON.stringify(ACC)) : null);
          window.msTlBack = (B) => { const msg = $('ms-tl-msg'); msg.textContent = B.text; msg.classList.toggle('ok', !!B.ok);
            setTimeout(() => { show(); const c = $('ms-pf-tl'); if (c && !c.hidden) c.scrollIntoView({ block: 'center' }); }, 1700); };
          go.addEventListener('click', async () => {
            const u = window.MS_ACCT && window.MS_ACCT.u, k = 'ms-ct-sess-' + u, msg = $('ms-tl-msg'); go.disabled = true; msg.textContent = 'Opening cTrader…';
            try {
              if (!ls(k)) { const s = await call({ action: 'session', user: u, pw: $('ms-tl-pw').value }); ls(k, s.session); }
              const st = await call({ action: 'start-trade', session: ls(k) }); try { sessionStorage.setItem('ms-tl-back', '1'); } catch (e) {} location.href = st.url;
            } catch (e) { go.disabled = false; if (e.status === 401) { ls(k, null); $('ms-tl-pwl').hidden = false; msg.textContent = 'Please enter your password again.'; } else msg.textContent = e.message; }
          });
        });
      })();
      