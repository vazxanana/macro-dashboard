      // 3 Dec 2026 (owner: "I would like the option to change risk strategy and news on my account"): a connected member's own
      // Obsidian settings, within the owner's limits (api/member-settings.js). Nothing is kept in the browser.
      (function () {
        const $ = (id) => document.getElementById(id), box = $('ms-tl-set'); if (!box) return;
        const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
        const pct = (v) => +(v * 100).toFixed(3) + ' %';
        const NAME = { f1: 'F1 engulf, mornings', f2: 'F2 engulf', q1: 'Q1 CHoCH fade', q2: 'Q2 zone return', q3: 'Q3 CHoCH sells', n2: 'N2 one-minute fade', l8: 'L8 failed zone', l9: 'L9 zone return', g1: 'G1 failed zone', g2: 'G2 swing break', g3: 'G3 engulf limit', c1: 'C1 CHoCH fade', c2: 'C2 CHoCH fade' };
        const NEWS = { off: 'Trade through the news', pause: 'No new trades around big US news', close: 'No new trades, and close open bot trades 5 minutes before' };
        let D = null, busy = false;
        function draw(note, ok) {
          const s = D.settings || {}, risks = [0.0005, 0.001, 0.0025, 0.005].filter((r) => r <= D.maxRisk + 1e-12); if (!risks.includes(D.maxRisk)) risks.push(D.maxRisk);
          const cur = s.risk > 0 ? Math.min(s.risk, D.maxRisk) : D.maxRisk; if (!risks.includes(cur)) risks.push(cur); risks.sort((a, b) => a - b);
          const byMk = {}; for (const r of D.rules) (byMk[r.market] = byMk[r.market] || []).push(r);
          const rules = Object.keys(byMk).map((mk) => `<div class="ms-mk">${esc(D.markets[mk] || mk)}</div>` + byMk[mk].map((r) => { const on = !r.deskOff && !(s.rules && s.rules[r.id] === false);
            return `<label class="ms-c${r.deskOff ? ' off' : ''}"><input type="checkbox" data-ms-rule="${esc(r.id)}"${on ? ' checked' : ''}${r.deskOff ? ' disabled' : ''}>${esc(NAME[r.id] || r.id.toUpperCase())}${r.deskOff ? (s.rules && s.rules[r.id] === false ? ' (off for everyone, and by you)' : ' (off for everyone)') : ''}</label>`; }).join('')).join('');
          box.innerHTML = `<h3>Your settings for this account</h3>`
            + (D.paused ? `<p class="ms-h">The desk has paused all new trades for now; your settings apply once it resumes.</p>` : '')
            + `<div class="ms-g"><label class="ms-l" for="ms-ms-risk">Risk per trade</label><select id="ms-ms-risk">${risks.map((r) => `<option value="${r}"${Math.abs(r - cur) < 1e-12 ? ' selected' : ''}>${pct(r)} of the balance</option>`).join('')}</select><p class="ms-h">The most this account may risk is ${pct(D.maxRisk)} a trade. When a trade needs less than the broker's smallest size, the smallest size is used.</p></div>`
            + `<div class="ms-g"><span class="ms-l">Strategies</span><div class="ms-rules">${rules}</div><p class="ms-h">Untick a strategy to stop its new trades on your account. Open trades keep their stops.</p></div>`
            + `<div class="ms-g"><label class="ms-l" for="ms-ms-news">News</label><select id="ms-ms-news">${D.news.modes.map((m) => `<option value="${m}"${(s.news || 'off') === m ? ' selected' : ''}>${esc(NEWS[m] || m)}</option>`).join('')}</select><p class="ms-h">Big US news here means CPI, the jobs report, the Fed's decision and PCE, from ${D.news.before / 60} minutes before to ${D.news.after / 60} minutes after.</p></div>`
            + `<div><button type="button" class="ct-btn" id="ms-ms-save"${D.canWrite ? '' : ' disabled'}>Save my settings</button></div><div class="ct-msg${ok ? ' ok' : ''}" id="ms-ms-msg" role="status">${esc(note || (D.canWrite ? '' : 'Saving is not set up on the site yet.'))}</div>`;
        }
        async function save() {
          if (busy) return; busy = true; const b = $('ms-ms-save'), msg = $('ms-ms-msg'); b.disabled = true; msg.classList.remove('ok'); msg.textContent = 'Saving…';
          const rules = {}; box.querySelectorAll('[data-ms-rule]').forEach((c) => { if (!c.disabled) rules[c.getAttribute('data-ms-rule')] = c.checked; });
          const settings = { risk: +$('ms-ms-risk').value, rules, news: $('ms-ms-news').value };
          try {
            const r = await fetch('/api/member-settings', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ settings }) });
            const j = await r.json().catch(() => ({}));
            if (!r.ok) throw new Error(r.status === 401 ? 'Your session has ended: sign in again, then save.' : j.error || 'The settings could not be saved. Try again.');
            D.settings = j.settings; draw('Saved. The bot uses these settings from its next pass, within a minute.', true);
          } catch (e) { b.disabled = false; msg.textContent = e && e.message && !/fetch/i.test(e.message) ? e.message : 'No connection: nothing was saved. Try again.'; }
          busy = false;
        }
        box.addEventListener('click', (e) => { if (e.target && e.target.id === 'ms-ms-save') save(); else if (e.target && e.target.id === 'ms-ms-again') load(); });
        let asked = false;
        async function load() {
          const A = window.MS_ACCT; if (asked || !A || !A.u || A.u === 'owner') return; const card = $('ms-pf-tl'); if (!card || card.hidden) return;
          asked = true;
          try { const r = await fetch('/api/member-settings', { credentials: 'same-origin' }); if (r.status === 401 || r.status === 403) return; if (!r.ok) throw 0; D = await r.json(); if (!D || !Array.isArray(D.rules)) throw 0; draw(); box.hidden = false; }
          catch (e) { asked = false; D = null; box.innerHTML = '<h3>Your settings for this account</h3><p class="ms-h">Your settings could not be read just now. What you saved is still in force.</p><div><button type="button" class="ct-btn ghost" id="ms-ms-again">Try again</button></div>'; box.hidden = false; }
        }
        window.addEventListener('hashchange', () => setTimeout(load, 300)); window.addEventListener('load', () => setTimeout(load, 1500));
        try { new MutationObserver(load).observe($('ms-pf-tl'), { attributes: true, attributeFilter: ['hidden'] }); } catch (e) {}
        window.msMemberSettings = () => (D ? JSON.parse(JSON.stringify(D)) : null);
      })();
      