      // Live account (27 Nov 2026, owner: "okey" to a live account card). The owner's session only (/cdata serves live/* to the owner
      // alone). Reads council-data live/account.json (council/live-account.mjs: balance, positions, resting orders; read only) and the
      // live jobs' records live/nq.json and live/vb.json. Display only: nothing here can place, change or close a trade; nothing is
      // kept in the browser.
      (function () {
        const R = document.documentElement, c = document.getElementById('ms-pf-live'), b = document.getElementById('ms-lv-b'); if (!c || !b) return;
        const esc = (x) => String(x == null ? '' : x).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
        const ok = () => R.dataset.role === 'owner' && !!window.msData && /^https?:$/.test(location.protocol) && !/github\.io$/.test(location.hostname);
        const money = (v) => (v == null || !isFinite(v) ? '—' : (v < 0 ? '−$' : '$') + Math.abs(v).toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
        const pc = (v) => (v == null || !isFinite(v) ? '—' : (v * 100).toFixed(1) + ' %');
        const rTx = (v) => (v == null || !isFinite(v) ? '' : (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(2) + 'R');
        // LIVE_CARD_WORDS (6 Dec 2026): times in the desk's one style ("1 Dec, 13:16 UTC"), every status in words, closed trades counted
        // whether or not their R is known, a plain empty state, the list folded after eight (display only)
        const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
        const when = (x) => { const t = typeof x === 'number' ? x * 1000 : Date.parse(x); if (!isFinite(t)) return ''; const d = new Date(t); return d.getUTCDate() + ' ' + MON[d.getUTCMonth()] + ', ' + d.toISOString().slice(11, 16) + ' UTC'; };
        const NAME = { l1: 'Nasdaq lead l1', l5: 'Nasdaq lead l5', uj: 'USD/JPY morning breakout', bo8: 'Gold 8-swing break', xau: 'Gold breakout of the day', usdjpy: 'USD/JPY breakout of the day' };
        const STATUS = { open: 'Open', placed: 'Order resting', placing: 'Order being sent', sending: 'Order being sent', closed: 'Closed', 'closed-broker': 'Closed at the broker', missed: 'Missed', skip: 'Skipped', nofill: 'Not filled', error: 'Error' };
        let busy = false, at = 0;
        function draw(A, nq, vb) {
          const trades = [].concat((nq && nq.trades) || [], (vb && vb.trades) || []).map((t) => ({ ...t, name: NAME[t.rule] || NAME[t.market] || t.rule || t.market || '?', time: t.openedAt || t.barT || t.day || t.exitAt }))
            .sort((x, y) => (Date.parse(y.time) || +y.time * 1000 || 0) - (Date.parse(x.time) || +x.time * 1000 || 0));
          const closed = trades.filter((t) => /^closed/.test(String(t.status))), withR = closed.filter((t) => t.R != null && isFinite(t.R)), sumR = withR.reduce((s, t) => s + +t.R, 0);
          let h = '';
          if (!A) h += '<p class="ms-note" style="margin:0 0 10px">No balance to show: the account has not been read yet, or its file could not be read just now. The council loop reads the account about every 23 minutes while live trading is on.</p>';
          else {
            if (A.day && A.day.day && A.day.day !== new Date().toISOString().slice(0, 10)) A = { ...A, day: null };   // an old read: yesterday's result is not today's
            const room = A.dayStop && A.day && A.day.loss != null ? A.dayStop - A.day.loss : null;
            { const t = Date.parse(A.at); if (isFinite(t) && Date.now() - t > 90 * 60e3) h += '<p class="lv-w">cTrader has not answered since ' + esc(when(A.at)) + '. The balance and positions below are from then.</p>'; }   // as the Live page says it
            h += '<div class="lv-k">'
              + '<div class="lv-t"><small>Balance</small><b>' + money(A.balance) + '</b></div>'
              + '<div class="lv-t"><small>Today</small><b class="' + (A.day && A.day.loss > 0 ? 'dn' : A.day && A.day.loss < 0 ? 'up' : '') + '">' + (A.day && A.day.loss != null ? (A.day.loss > 0 ? '−' : '+') + pc(Math.abs(A.day.loss)) : '—') + '</b></div>'
              + '<div class="lv-t"><small>Room before the daily stop' + (A.dayStop ? ' of ' + pc(A.dayStop) : '') + '</small><b>' + (room == null ? (A.dayStop ? pc(A.dayStop) : '—') : pc(Math.max(0, room))) + '</b>' + (room == null && A.dayStop ? '<small>all of it: no balance read today yet</small>' : '') + '</div>'
              + '<div class="lv-t"><small>Open now</small><b>' + (A.positions || []).length + (A.orders && A.orders.length ? ' · ' + A.orders.length + ' resting' : '') + '</b></div>'
              + '<div class="lv-t"><small>Closed live trades</small><b class="' + (sumR > 0 ? 'up' : sumR < 0 ? 'dn' : '') + '">' + closed.length + (withR.length ? ' · ' + rTx(sumR) : '') + '</b>' + (closed.length && withR.length < closed.length ? '<small>' + (withR.length ? 'R of ' + withR.length + ' with a result on file' : 'no R on file yet') + '</small>' : '') + '</div>'
              + '</div>';
            if (A.noStop) h += '<p class="lv-w">' + A.noStop + ' open position(s) show no stop at the broker. The live jobs close any of theirs without a stop at their next look; a position you opened by hand is not theirs.</p>';
            if ((A.positions || []).length) {
              h += '<h3 class="lv-h">Open positions</h3><div class="lv-l">' + A.positions.map((p) => '<div class="lv-r"><div><b>' + esc(p.symbol) + '</b><small>' + esc(p.side) + (p.label ? ' · ' + esc(p.label) : '') + '</small></div>'
                + '<div class="lv-m">Entry ' + esc(p.entry) + ' · stop ' + (p.stop == null ? '<span class="dn">none</span>' : esc(p.stop)) + (p.target != null ? ' · target ' + esc(p.target) : '') + '<small>' + esc(when(p.openedAt)) + (p.swap ? ' · swap ' + money(p.swap) : '') + '</small></div>'
                + '<div>' + esc(p.volume != null ? (p.volume / 100).toLocaleString('en-GB') : '') + '</div></div>').join('') + '</div>';
            }
          }
          const shown = trades.filter((t) => t.status !== 'missed' || trades.indexOf(t) < 6).slice(0, 25);
          h += '<h3 class="lv-h">Live trades</h3>';
          if (!shown.length) h += '<p class="ms-note" style="margin:0">No live trade yet. The rules look every hour (the Nasdaq, USD/JPY and gold 8-swing rules) and at 00:00 UTC on weekdays (the two breakouts of the day).</p>';
          else { const row = (t) => '<div class="lv-r"><div><b>' + esc(t.name) + '</b><small>' + esc(when(t.time)) + '</small></div>'
            + '<div class="lv-m">' + esc(STATUS[t.status] || t.status) + (t.fill != null ? ' · filled ' + esc(t.fill) : '') + (t.stop != null ? ' · stop ' + esc(t.stop) : '') + (t.why ? '<small>' + esc(t.why) + '</small>' : '') + '</div>'
            + '<div class="' + (t.R > 0 ? 'up' : t.R < 0 ? 'dn' : '') + '">' + esc(rTx(t.R)) + '</div></div>';
            h += '<div class="lv-l">' + shown.slice(0, 8).map(row).join('') + '</div>' + (shown.length > 8 ? '<details class="lv-more"><summary>' + (shown.length - 8) + ' earlier live trades</summary><div class="lv-l">' + shown.slice(8).map(row).join('') + '</div></details>' : ''); }
          h += '<p class="lv-s">' + (A ? 'Account ' + esc(A.account || '') + ' · read ' + esc(when(A.at)) + ' · ' : '') + 'Read only: this card cannot place, change or close a trade. R before costs.</p>';
          b.innerHTML = h;
        }
        async function load() {
          if (busy || !ok()) return; busy = true; at = Date.now();
          try {
            const g = (f) => window.msData.json(f, { fresh: 0 }).catch(() => null);
            const [A, nq, vb, ob] = await Promise.all([g('live/account.json'), g('live/nq.json'), g('live/vb.json'), g('live/obsidian.json')]);
            // the Obsidian desk's live copies (29 Nov 2026) join the list under their rule's name
            const obT = ((ob && ob.trades) || []).map((t) => ({ ...t, rule: 'Obsidian ' + String(t.kind || '').replace('obsidian-', '') }));
            draw(A, nq, { trades: [].concat((vb && vb.trades) || [], obT) });
          } catch (e) { b.innerHTML = '<p class="ms-note" style="margin:0">The live account could not be read. Try again in a minute.</p>'; }
          finally { busy = false; }
        }
        const sync = () => { c.hidden = !ok(); };
        sync(); new MutationObserver(sync).observe(R, { attributes: true, attributeFilter: ['data-role'] });
        if (typeof IntersectionObserver === 'function') new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting) && Date.now() - at > 60e3) load(); }).observe(c);
        document.addEventListener('visibilitychange', () => { if (!document.hidden && !c.hidden && Date.now() - at > 60e3) load(); });
      })();
      