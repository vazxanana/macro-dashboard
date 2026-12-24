/* Command palette: Ctrl/⌘K or "/" opens, type to filter, arrows + Enter to go, "?" shows the shortcut sheet */
(() => {
  const dlg = document.getElementById('cmdk'), q = document.getElementById('cmdk-q'), list = document.getElementById('cmdk-list'), help = document.getElementById('cmdk-help'), btn = document.getElementById('ms-cmdk-btn');
  if (!dlg || typeof dlg.showModal !== 'function') return;
  const shown = (el) => el && getComputedStyle(el).display !== 'none';
  const views = () => { const seen = new Map(); document.querySelectorAll('a[data-go]').forEach((a) => { const k = a.dataset.go; if (shown(a) || (seen.get(k) || {}).ok !== true) seen.set(k, { k, label: a.textContent.trim(), ok: (seen.get(k) || {}).ok || shown(a) }); }); return [...seen.values()].filter((v) => v.ok); };
  const items = () => {
    const out = [], vs = views(), has = (k) => vs.some((v) => v.k === k);
    vs.forEach((v) => out.push({ g: 'Pages', t: v.label, d: '#' + v.k, run: () => { location.hash = v.k; } }));
    if (window.MS_ACCT && !has('profile')) out.push({ g: 'Pages', t: 'Profile and demo accounts', d: '#profile', run: () => { location.hash = 'profile'; } });   // the profile is in no nav bar, so the palette did not know it
    if (window.MS_ACCT) out.push({ g: 'Pages', t: 'Morning page: overnight, today, open trades, levels', d: '/morning', run: () => { location.href = '/morning'; } });
    out.push({ g: 'Pages', t: 'Toolbox: trading calculators', d: '/toolbox', run: () => { location.href = '/toolbox'; } });
    out.push({ g: 'Pages', t: 'Studio: live sessions and recordings', d: '/studio', run: () => { location.href = '/studio'; } });
    if (has('council')) [['overview', 'Active trades & calendar'], ['trades', 'Trades'], ['systems', 'Systems']].forEach(([k, t]) => {
      if (document.getElementById('ms-cn-' + k) && shown(document.getElementById('ms-cn-' + k))) out.push({ g: 'Council', t, d: 'council/' + k, run: () => { location.hash = 'council/' + k; } }); });
    const sel = document.getElementById('ms-inst');
    if (sel && document.getElementById('ms-mk-btn') && shown(document.getElementById('ms-mk-btn'))) [...sel.options].forEach((o) => out.push({ g: 'Markets', t: o.textContent.trim(), d: o.selected ? 'current' : (o.parentElement.label || ''), run: () => { if (!o.selected) location.href = '?s=' + o.value + location.hash; } }));
    const tb = document.getElementById('ms-theme');
    if (tb) [['dark', 'Dark'], ['light', 'Light'], ['midnight', 'Midnight'], ['pro', 'Pro']].forEach(([k, t]) => out.push({ g: 'Theme', t: t + ' theme', d: document.documentElement.dataset.theme === k ? 'current' : '', run: () => { for (let i = 0; i < 5 && document.documentElement.dataset.theme !== k; i++) tb.click(); } }));
    [['ms-br-open', 'Broker bridge: MT5 / cTrader status and setup'], ['ms-focus-btn', 'Focus mode: open trades full screen (F)'], ['ms-alerts', 'Turn alerts on / off'], ['ms-fit', 'Reset chart view']].forEach(([id, t]) => { const b = document.getElementById(id); if (b) out.push({ g: 'Actions', t, d: '', run: () => b.click() }); });
    return out;
  };
  let all = [], cur = [], sel = 0;
  const esc = (x) => String(x).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const render = () => {
    const words = q.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
    cur = all.filter((it) => { const h = (it.g + ' ' + it.t + ' ' + it.d).toLowerCase(); return words.every((w) => h.includes(w)); });
    sel = Math.min(sel, Math.max(0, cur.length - 1));
    let g = '', html = '';
    cur.forEach((it, i) => { if (it.g !== g) { g = it.g; html += `<li class="cmdk-g" role="presentation">${esc(g)}</li>`; } html += `<li class="cmdk-it" role="option" id="cmdk-o${i}" data-i="${i}" aria-selected="${i === sel}"><b>${esc(it.t)}</b>${it.d ? `<small>${esc(it.d)}</small>` : ''}</li>`; });
    list.innerHTML = html || '<li class="cmdk-empty">Nothing matches. Try a page, market or theme name.</li>';
    q.setAttribute('aria-activedescendant', cur.length ? 'cmdk-o' + sel : '');
    const el = document.getElementById('cmdk-o' + sel); if (el) el.scrollIntoView({ block: 'nearest' });
  };
  const showHelp = (on) => { help.hidden = !on; list.hidden = on; if (on && !help.innerHTML) help.innerHTML = '<h3>Anywhere</h3><span><kbd>Ctrl</kbd> <kbd>K</kbd> or <kbd>/</kbd></span><span>Open this palette</span><span><kbd>?</kbd></span><span>Show these shortcuts</span><span><kbd>F</kbd></span><span>Focus mode: open trades full screen (<kbd>Shift</kbd> <kbd>F</kbd> on Charts, where F fits the charts)</span><span><kbd>Esc</kbd></span><span>Close menus and dialogs</span><span><kbd>Alt</kbd> <kbd>1</kbd> – <kbd>8</kbd></span><span>Go to a page (Home, Setup, Charts… in menu order)</span><h3>Charts page</h3><span><kbd>1</kbd> – <kbd>6</kbd></span><span>Show one timeframe (D1 … M1)</span><span><kbd>0</kbd></span><span>Show all timeframes</span><span><kbd>F</kbd></span><span>Fit the charts to the data</span><h3>On a chart</h3><span><kbd>Shift</kbd> + drag</span><span>Measure price, % and time between two points (or the ruler button)</span><span>Line button, then click</span><span>Draw a horizontal line (click it again to remove)</span><span><kbd>H</kbd> <kbd>T</kbd> <kbd>B</kbd> <kbd>P</kbd></span><span>Horizontal line · trend line · Fibonacci · position plan, on the chart under the mouse</span><span><kbd>M</kbd> <kbd>R</kbd></span><span>Measure · bar replay</span><span><kbd>Esc</kbd></span><span>Cancel a drawing in progress</span><span>Double-click</span><span>Fit the chart</span><span>Camera button</span><span>Save the chart as an image</span><span>Hover</span><span>OHLC plus the cursor price and its distance from the last price</span>'; };
  const open = (helpMode) => { if (document.documentElement.dataset.gate || document.documentElement.dataset.guest) return; all = items(); q.value = ''; sel = 0; showHelp(!!helpMode); render(); if (!dlg.open) dlg.showModal(); q.focus(); };
  const go = (i) => { const it = cur[i]; if (!it) return; dlg.close(); setTimeout(() => it.run(), 0); };
  q.addEventListener('input', () => { sel = 0; showHelp(false); render(); });
  q.addEventListener('keydown', (ev) => {
    if (ev.key === 'ArrowDown') { ev.preventDefault(); sel = Math.min(cur.length - 1, sel + 1); render(); }
    else if (ev.key === 'ArrowUp') { ev.preventDefault(); sel = Math.max(0, sel - 1); render(); }
    else if (ev.key === 'Enter') { ev.preventDefault(); go(sel); }
    else if (ev.key === '?' && !q.value) { ev.preventDefault(); showHelp(help.hidden); }
  });
  list.addEventListener('click', (ev) => { const li = ev.target.closest('.cmdk-it'); if (li) go(+li.dataset.i); });
  list.addEventListener('mousemove', (ev) => { const li = ev.target.closest('.cmdk-it'); if (li && +li.dataset.i !== sel) { sel = +li.dataset.i; list.querySelectorAll('.cmdk-it').forEach((x) => x.setAttribute('aria-selected', String(+x.dataset.i === sel))); } });
  dlg.addEventListener('click', (ev) => { if (ev.target === dlg) dlg.close(); });
  if (btn) btn.addEventListener('click', () => open(false));
  document.addEventListener('keydown', (ev) => {
    const t = ev.target, typing = t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
    if ((ev.ctrlKey || ev.metaKey) && !ev.altKey && ev.key.toLowerCase() === 'k') { ev.preventDefault(); dlg.open ? dlg.close() : open(false); return; }
    if (dlg.open || typing || ev.ctrlKey || ev.metaKey || ev.altKey) return;
    if (ev.key === '/') { ev.preventDefault(); open(false); } else if (ev.key === '?') { ev.preventDefault(); open(true); }
  });
  // Alt+1..8: jump to the visible pages in menu order (uses the key code so it works with Option on a Mac)
  document.addEventListener('keydown', (ev) => { if (!ev.altKey || ev.ctrlKey || ev.metaKey || dlg.open || document.documentElement.dataset.gate || document.documentElement.dataset.guest) return;
    const m = /^Digit([1-9])$/.exec(ev.code || ''); if (!m) return; const v = views()[+m[1] - 1]; if (!v) return; ev.preventDefault(); location.hash = v.k; });
})();
