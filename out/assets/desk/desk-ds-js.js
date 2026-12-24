// AI services (24 Dec 2026): the owner's card; its script (assets/ms-ai.js) comes when the card is on screen
      (function () {
        const c = document.getElementById('ms-pf-ai'), src = document.getElementById('ms-ai-src'), R = document.documentElement; if (!c || !src) return;
        const sync = () => { c.hidden = !(R.dataset.role === 'owner' && /^https?:$/.test(location.protocol) && !/github\.io$/.test(location.hostname)); }; sync();
        new MutationObserver(sync).observe(R, { attributes: true, attributeFilter: ['data-role'] });
        if (typeof IntersectionObserver === 'function') { const io = new IntersectionObserver((es) => { if (!es.some((e) => e.isIntersecting)) return; io.disconnect();
          const s = document.createElement('script'); s.src = src.content.querySelector('script').getAttribute('src'); document.body.appendChild(s); }); io.observe(c); }
      })();
      // Demo account settings (27 Nov 2026, owner: "In my profile make me available to manage the demo account settings risk, assign
      // strategies etc"). The owner's session only. Reads /api/demo-settings, shows every strategy the demo mirror copies and every
      // demo job with its account, its risk a trade and on / off, and saves the owner's changes (the server checks every field and
      // writes council-data owner/demo-settings.json; the council reads it on its next round). Demo only. Nothing is kept in the browser.
      (function () {
        const R = document.documentElement, c = document.getElementById('ms-pf-dset'); if (!c) return;
        const esc = (x) => String(x == null ? '' : x).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
        const ok = () => R.dataset.role === 'owner' && /^https?:$/.test(location.protocol) && !/github\.io$/.test(location.hostname);
        let D = null, loading = false;
        // loads once the card is on screen (the Profile opened), not on every page load
        const sync = () => { c.hidden = !ok(); };
        if (typeof IntersectionObserver === 'function') new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting) && ok() && !D && !loading) load(); }).observe(c);
        const b = document.getElementById('ms-ds-b');
        const pct = (v) => (v == null || !isFinite(v) ? '' : String(+(v * 100).toFixed(3)));
        const money = (v, cur) => (v == null ? '' : (cur === 'USD' || !cur ? '$' : cur + ' ') + Math.round(v).toLocaleString('en-GB'));
        // the account picker: the mirror's demo accounts (label, login ending, balance), the base account, and "another account…"
        function accOpts(val, accts, base) {
          const o = ['<option value="">' + esc(base) + '</option>'], known = new Set(['']);
          for (const a of accts) { known.add(a.id); o.push('<option value="' + esc(a.id) + '"' + (a.id === val ? ' selected' : '') + '>' + esc((a.login ? 'login ' + a.login : a.id) + (a.label ? ' · ' + a.label.slice(0, 40) : '') + (a.balance != null ? ' · ' + money(a.balance, a.currency) : '')) + '</option>'); }
          if (val && !known.has(val)) o.push('<option value="' + esc(val) + '" selected>' + esc(val.charAt(0) === '*' ? 'login ending ' + val.slice(1) : 'account ' + val) + '</option>');
          o.push('<option value="__other">Another demo account…</option>'); return o.join('');
        }
        function row(kind, k, def, cur, val) {
          const acct = val.account !== undefined ? val.account : cur.account || '', risk = val.risk !== undefined ? val.risk : cur.risk, on = val.on !== undefined ? val.on : cur.on !== false;
          const base = kind === 'book' ? 'The base account' : 'The job\'s own default account';
          const max = kind === 'book' ? D.bookMax : def.max, min = kind === 'book' ? D.bookMin : D.riskMin, uj = def.uj;
          return '<div class="ds-r' + (on ? '' : ' off') + '" data-kind="' + kind + '" data-k="' + esc(k) + '">'
            + '<div class="ds-n"><b>' + esc(def.label) + '</b>' + (kind === 'book' && (D.idle || {})[k] && !(D.idle[k].indexOf('account of its own') > 0 && val.account) ? '<small class="ds-idle">' + esc(D.idle[k]) + '</small>' : '') + (kind === 'book' && def.riskKey !== k ? '<small>Sized with the council\'s trades</small>' : uj ? '<small>' + esc(uj.label) + ': <input type="number" class="ds-uj" step="any" min="' + D.riskMin * 100 + '" max="' + uj.max * 100 + '" value="' + esc(pct(val.ujRisk !== undefined ? val.ujRisk : cur.ujRisk != null ? cur.ujRisk : uj.risk)) + '" aria-label="' + esc(uj.label) + ' risk, % a trade" style="width:70px;min-height:28px"> %</small>' : '') + '</div>'
            + '<div><select class="ds-acc" aria-label="' + esc(def.label) + ': demo account">' + accOpts(acct, D.accounts, base) + '</select><input type="text" class="ds-cust" placeholder="Account number, or * and the login\'s last digits" aria-label="Another demo account" hidden></div>'
            + '<label class="ds-rk"><input type="number" class="ds-risk" step="any" min="' + min * 100 + '" max="' + max * 100 + '" value="' + esc(pct(risk != null ? risk : def.risk)) + '" aria-label="' + esc(def.label) + ': risk, % of the balance a trade">%</label>'
            + '<div class="ds-on"><button type="button" class="ds-sw" role="switch" aria-checked="' + on + '" aria-label="' + esc(def.label) + ': opens new trades"></button></div></div>';
        }
        function draw() {
          const S = D.settings || {}, SB = S.books || {}, SJ = S.jobs || {};
          b.innerHTML = '<p class="ms-note" style="margin:0 0 10px">Demo accounts only. A change reaches the council on its next round (about a minute). A strategy switched off opens nothing new; the trades it already has keep their own stop and target to their exit. Risk is the share of the account\'s balance one trade may lose at its stop.' + (D.canWrite ? '' : ' <b>Saving is not set up</b>: the site has no GitHub token that can write the council\'s data (GH_MCP_TOKEN or GH_TOKEN with Contents: write).') + '</p>'
            + '<div class="ds-h">Strategies the demo mirror copies</div><div class="ds-t">' + Object.keys(D.books).map((k) => row('book', k, D.books[k], { account: D.current.books[k] || '', risk: null, on: true }, SB[k] || {})).join('') + '</div>'
            + '<div class="ds-h">Demo jobs that trade a rule themselves</div><div class="ds-t">' + Object.keys(D.jobs).map((k) => row('job', k, D.jobs[k], D.current.jobs[k] || {}, SJ[k] || {})).join('') + '</div>'
            + '<div class="ds-acts"><button type="button" class="ct-btn" id="ms-ds-save"' + (D.canWrite ? '' : ' disabled') + '>Save settings</button><button type="button" class="ct-btn ghost" id="ms-ds-undo">Undo changes</button><span class="ds-ch" id="ms-ds-ch" role="status"></span></div>'
            + '<div class="ct-msg" id="ms-ds-msg" role="status"></div>' + (S.at ? '<p class="ms-note" style="margin:8px 0 0">Last saved ' + esc(new Date(S.at).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })) + '.</p>' : '');
          wire();
        }
        // what the owner has on screen -> the settings to send (every row's account, risk and on/off)
        function collect() {
          const out = { books: {}, jobs: {} };
          b.querySelectorAll('.ds-r').forEach((r) => {
            const sel = r.querySelector('.ds-acc'), cu = r.querySelector('.ds-cust'), acct = sel.value === '__other' ? cu.value.trim() || '?' : sel.value;   // '?' = asked for another account and none typed: never the base account
            const o = { account: acct, risk: +(+r.querySelector('.ds-risk').value / 100).toFixed(5), on: r.querySelector('.ds-sw').getAttribute('aria-checked') === 'true' };
            const uj = r.querySelector('.ds-uj'); if (uj) o.ujRisk = +(+uj.value / 100).toFixed(5);
            (r.dataset.kind === 'book' ? out.books : out.jobs)[r.dataset.k] = o;
          });
          // books sized as one (the council's, the replica, the shadows, LIT) take the council's risk
          const ck = out.books.council && out.books.council.risk; for (const k of Object.keys(out.books)) if (D.books[k].riskKey === 'council' && ck != null) out.books[k].risk = ck;
          return out;
        }
        // only what the owner changed on screen, on top of what was saved before: a value left as it was is not frozen into the
        // file (so a later change in the council's own defaults still reaches a field the owner never set)
        function changes(now, was, prev) {
          const out = { books: {}, jobs: {} };
          for (const kind of ['books', 'jobs']) for (const k of Object.keys(now[kind])) {
            const o = { ...((prev[kind] || {})[k] || {}) }, n = now[kind][k], w = (was[kind] || {})[k] || {};
            for (const f of Object.keys(n)) if (JSON.stringify(n[f]) !== JSON.stringify(w[f])) o[f] = n[f];
            if (Object.keys(o).length) out[kind][k] = o;
          }
          return out;
        }
        window.msDemoSettingsChanges = changes;
        let first = '';
        function wire() {
          first = JSON.stringify(collect());
          const ch = document.getElementById('ms-ds-ch'), changed = () => { ch.textContent = JSON.stringify(collect()) !== first ? 'Unsaved changes' : ''; };
          b.querySelectorAll('.ds-acc').forEach((s) => s.addEventListener('change', () => { const cu = s.parentNode.querySelector('.ds-cust'); cu.hidden = s.value !== '__other'; if (!cu.hidden) cu.focus(); changed(); }));
          // strategies sized as one show one risk: typing in any of them moves the others (it used to be dropped without a word)
          b.querySelectorAll('.ds-r[data-kind="book"] .ds-risk').forEach((i) => { const one = (r) => D.books[r.dataset.k].riskKey === 'council', r0 = i.closest('.ds-r'); if (one(r0)) i.addEventListener('input', () => b.querySelectorAll('.ds-r[data-kind="book"]').forEach((r) => { if (r !== r0 && one(r)) r.querySelector('.ds-risk').value = i.value; })); });
          b.querySelectorAll('input').forEach((i) => i.addEventListener('input', changed));
          b.querySelectorAll('.ds-sw').forEach((w) => w.addEventListener('click', () => { const on = w.getAttribute('aria-checked') !== 'true'; w.setAttribute('aria-checked', String(on)); w.closest('.ds-r').classList.toggle('off', !on); changed(); }));
          document.getElementById('ms-ds-undo').addEventListener('click', () => draw());
          document.getElementById('ms-ds-save').addEventListener('click', save);
        }
        async function save() {
          const btn = document.getElementById('ms-ds-save'), msg = document.getElementById('ms-ds-msg'); msg.className = 'ct-msg';
          { const e = [...b.querySelectorAll('.ds-cust')].find((x) => !x.hidden && !x.value.trim()); if (e) { msg.textContent = 'Type the other demo account, or choose one from the list. Nothing was saved.'; e.focus(); return; } }
          btn.disabled = true; msg.textContent = 'Saving…';
          const settings = changes(collect(), JSON.parse(first), D.settings || {});
          try {
            const r = await fetch('/api/demo-settings', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ settings }), cache: 'no-store' });
            const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || (r.status === 401 ? 'Your session has ended. Sign in again.' : 'The server could not save (error ' + r.status + ').'));
            D.settings = j.settings; draw(); const m = document.getElementById('ms-ds-msg'); m.className = 'ct-msg ok'; m.textContent = 'Saved. The council uses it from its next round.';
          } catch (e) { btn.disabled = false; msg.textContent = e instanceof TypeError ? (navigator.onLine === false ? 'You are offline. Nothing was saved; connect and try again.' : 'The server could not be reached. Nothing was saved; try again.') : e.message + ' Nothing was saved.'; }
        }
        async function load() {
          loading = true;
          try { const r = await fetch('/api/demo-settings', { cache: 'no-store' }); const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || 'error ' + r.status); D = j; draw(); }
          catch (e) { b.innerHTML = '<p class="ms-note" style="margin:0">The settings could not be loaded (' + esc(e.message || e) + ').</p><button type="button" class="ct-btn ghost" id="ms-ds-retry">Try again</button>'; document.getElementById('ms-ds-retry').addEventListener('click', () => { loading = false; load(); }); return; }
          finally { loading = false; }
        }
        window.msDemoSettings = () => (D ? { settings: D.settings, onScreen: collect() } : null);
        sync(); if (typeof MutationObserver === 'function') new MutationObserver(sync).observe(R, { attributes: true, attributeFilter: ['data-role'] });
      })();
