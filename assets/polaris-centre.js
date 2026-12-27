(() => {
  'use strict';
  const config = document.currentScript.dataset;
  const build = config.polarisBuild;
  const launch = document.getElementById('pl-launch');
  if (!launch || self !== top || !/^[a-f0-9]{12}$/.test(build)) return;
  const charts = !!document.getElementById('cp-b-help');
  const name = charts ? 'X Charts' : 'Aureum Desk';
  const icon = charts ? '/assets/polaris/x-charts-silver.svg' : '/assets/polaris/aureum-gold.svg';
  const open = document.createElement('button');
  open.type = 'button';
  open.id = 'pl-open';
  open.setAttribute('aria-haspopup', 'dialog');
  open.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 10a8 8 0 1 0 0 5M20 5v5h-5M12 16V8m-3 3 3-3 3 3"/></svg>';
  const host = document.querySelector('#cp-b-help, header.top .top-actions, header.top .check');
  if (charts) host.before(open);
  else if (host) host.prepend(open);
  else return;
  const panel = document.createElement('dialog');
  panel.id = 'pl-centre';
  panel.setAttribute('aria-labelledby','pl-title');
  const other = charts ? 'Aureum Desk' : 'X Charts';
  const otherMark = charts ? 'aureum-gold' : 'x-charts-silver';
  const target = charts ? '/market-structure.html#home' : '/pro';
  panel.innerHTML = `
    <header><strong id="pl-title">Update centre</strong><button type="button" aria-label="Close" autofocus>×</button></header>
    <div class="pl-sky">
      <div class="pl-orbit"><img src="${icon}" alt="" width="82" height="82"></div>
      <strong>${name}</strong>
      <small role="status"></small>
    </div>
    <section>
      <dl><div><dt>Current build</dt><dd><code>${build}</code></dd></div>
      <div hidden><dt>Available build</dt><dd><code></code></dd></div>
      <div><dt>Last successful check</dt><dd id="pl-verified">Never</dd></div>
      <div><dt>Automatic checks</dt><dd>Every 30 min when visible</dd></div></dl>
      <div id="pl-plan" hidden>
        <div role="status"><strong></strong><ul></ul></div>
        <button type="button" id="pl-defer">Remind me when clear</button>
      </div>
      <p></p><footer><button type="button" id="pl-later">Later</button><button type="button" id="pl-action"></button></footer>
      <details id="pl-health">
        <summary>Diagnostics</summary>
        <div class="pl-health-grid">
          <span>Connection<b id="pl-net"></b></span><span>Service worker<b id="pl-worker"></b></span>
        </div>
        <strong>Recent checks in this window</strong>
        <ol></ol>
      </details>
    </section>
    <div class="pl-rail">
      <button type="button" id="pl-twin">Aureum Twin <span>Paper lab ↗</span></button>
      <button type="button" id="pl-brief">Market brief <span aria-hidden="true">↗</span></button>
      <a id="pl-switch" href="${target}" target="_blank" rel="noopener" aria-label="Open ${other} in a new tab">
        <img src="/assets/polaris/${otherMark}.svg" width="30" height="30" alt="">
        <span>Open workspace<b>${other}</b></span><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M5 19 19 5M6 5h13v13"/></svg>
      </a>
      <label>Startup animation<input type="checkbox" id="pl-motion"></label>
    </div>`;
  document.body.append(panel);
  const $ = selector => panel.querySelector(selector);
  // Load the market module only on intent. Only the two bundled paths are accepted.
  const brief = $('#pl-brief');
  if (config.src && config.href) {
    let styles;
    brief.onclick = async () => {
      if (brief.disabled) return;
      brief.disabled = true;
      brief.textContent = 'Loading market brief…';
      try {
        if (!/^\/assets\/polaris-brief\.js(?:\?v=[a-f0-9]{10})?$/.test(config.src) ||
            !/^\/assets\/polaris-brief\.css(?:\?v=[a-f0-9]{10})?$/.test(config.href)) throw Error();
        const loadAsset = node => new Promise((resolve,reject) => {
          node.onload = resolve;
          node.onerror = () => { node.remove(); reject(Error()); };
          document.head.append(node);
        });
        if (!styles) {
          styles = document.createElement('link');
          styles.rel = 'stylesheet';
          styles.href = config.href;
          try { await loadAsset(styles); } catch (err) { styles = null; throw err; }
        }
        const script = document.createElement('script');
        script.src = config.src;
        await loadAsset(script);
        if (!document.getElementById('pb-view')) throw Error();
        brief.textContent = 'Market brief ↗';
        brief.disabled = false;
        if (panel.open) brief.click();
      } catch {
        brief.disabled = false;
        brief.textContent = 'Retry market brief';
      }
    };
  }
  const twin = $('#pl-twin');
  let showTwin;
  twin.onclick = async () => {
    if (twin.disabled) return;
    if (charts && panel.open) panel.close();
    const direct = !panel.open;
    twin.disabled = true;
    try {
      if (!/^\/assets\/aureum-twin\.mjs\?v=[a-f0-9]{10}$/.test(config.twinSrc) ||
          !/^\/assets\/aureum-twin\.css\?v=[a-f0-9]{10}$/.test(config.twinHref)) throw Error();
      if (!showTwin) {
        const module = await import(config.twinSrc);
        showTwin = module.mountTwin({styleURL:config.twinHref,icon,chart:charts ? document.getElementById("cp-app") : null});
      }
      if (direct || panel.open) await showTwin();
    } catch {
      twin.textContent = 'Retry Aureum Twin';
      if (direct && !panel.open) panel.showModal();
    } finally { twin.disabled = false; }
  };
  const motion = $('#pl-motion');
  const motionKey = 'pl-skip-' + (charts ? 'x-charts-silver' : 'aureum-gold');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  function syncMotion() {
    try {
      motion.checked = !reduced.matches && localStorage.getItem(motionKey) !== '1';
      motion.disabled = reduced.matches;
      motion.title = reduced.matches ? 'Reduced motion is enabled on your device' : '';
    } catch { motion.disabled = true; motion.title = 'Device storage unavailable'; }
  }
  syncMotion();
  reduced.addEventListener('change', syncMotion);
  addEventListener('storage', e => { if (e.key === motionKey) syncMotion(); });
  motion.onchange = () => {
    try { localStorage.setItem(motionKey, motion.checked ? '0' : '1'); }
    catch { syncMotion(); motion.disabled = true; motion.title = 'Could not save preference'; }
  };
  function diagnostics() {
    $('#pl-net').textContent = navigator.onLine ? 'Online' : 'Offline';
    $('#pl-worker').textContent = !navigator.serviceWorker ? 'Unavailable' :
      navigator.serviceWorker.controller ? 'Active' : 'Not controlling';
  }
  $('#pl-health').ontoggle = diagnostics;
  function record(result, started) {
    const list = $('#pl-health ol');
    const item = document.createElement('li');
    const interval = Math.round(performance.now() - started);
    const duration = document.createElement('span');
    duration.textContent = interval < 1000 ? interval + ' ms' : (interval / 1000).toFixed(1) + ' s';
    const stamp = new Date().toLocaleTimeString();
    item.append(stamp + ' · ' + result, duration);
    list.prepend(item);
    if (list.children.length > 5) list.lastElementChild.remove();
  }
  const action = $('#pl-action');
  const later = $('#pl-later');
  // Only count visible work. Never copy draft text into the UI, storage or network.
  const plan = $('#pl-plan');
  const defer = $('#pl-defer');
  const edited = new WeakSet();
  const reminder = document.createElement('button');
  reminder.type = 'button';
  reminder.id = 'pl-reminder';
  reminder.hidden = true;
  reminder.textContent = 'Update ready · Review now';
  document.body.append(reminder);
  let waiting = false, monitor, lastPlan = '';
  function risks() {
    const rows = [];
    const visible = el => !!el.getClientRects().length && getComputedStyle(el).visibility !== 'hidden';
    const drafts = Array.from(document.querySelectorAll('textarea, [contenteditable="true"], input[type=text], input:not([type])'))
      .filter(el => edited.has(el) && visible(el) && (el.isContentEditable || el.value !== el.defaultValue)).length;
    if (drafts) rows.push(drafts + (drafts === 1 ? ' edited field' : ' edited fields') + ' · Save or finish editing before reloading.');
    const replays = document.querySelectorAll('.cp-rp:not([hidden])').length;
    if (replays) rows.push('Chart replay is open. Reloading will end the session.');
    if (Array.from(document.querySelectorAll('dialog[open]')).some(el => el !== panel && visible(el)))
      rows.push('Another dialog is open. Finish that task first.');
    return rows;
  }
  function stopWaiting() {
    clearInterval(monitor);
    waiting = false;
    reminder.hidden = true;
  }
  function reviewWork() {
    const available = state === 'ready' || state === 'confirm';
    if (!available) {
      plan.hidden = true;
      reminder.hidden = true;
      if (state === 'current') stopWaiting();
      return [];
    }
    if (!panel.open && !waiting) return [];
    const rows = risks();
    const signature = JSON.stringify(rows);
    if (signature !== lastPlan) {
      lastPlan = signature;
      $('#pl-plan ul').replaceChildren(...rows.map(text => {
        const li = document.createElement('li');
        li.textContent = text;
        return li;
      }));
    }
    plan.hidden = !rows.length && !waiting;
    $('#pl-plan strong').textContent = rows.length ? 'Review before updating' : 'No flagged tasks remaining';
    defer.textContent = waiting ? 'Cancel reminder' : 'Remind me when clear';
    reminder.hidden = !waiting || !!rows.length || panel.open || document.hidden;
    return rows;
  }
  document.addEventListener('input', e => {
    if (e.isTrusted && !panel.contains(e.target)) edited.add(e.target);
  }, true);
  defer.onclick = () => {
    if (waiting) { stopWaiting(); reviewWork(); return; }
    waiting = true;
    monitor = setInterval(() => { if (!document.hidden) reviewWork(); }, 2000);
    panel.close();
  };
  reminder.onclick = () => { stopWaiting(); open.click(); };
  const status = $('small');
  let state, newest, last = 0;
  const labels = {
    checking: 'Checking for updates…', current: 'Up to date', ready: 'Update available',
    error: 'Check failed', offline: 'Offline', confirm: 'Ready to reload'
  };
  function render(next) {
    state = next;
    diagnostics();
    reviewWork();
    const ready = next === 'ready' || next === 'confirm';
    status.textContent = labels[next];
    panel.dataset.state = next;
    const knownUpdate = !!newest && newest !== build;
    open.toggleAttribute('data-ready', knownUpdate);
    open.title = ready ? 'Update centre · Update available' :
      knownUpdate ? 'Update centre · Previously detected update' : 'Update centre';
    open.setAttribute('aria-label',open.title);
    $('dl div:nth-child(2)').hidden = !knownUpdate;
    $('dl div:nth-child(2) dt').textContent = ready ? 'Available build' : 'Last seen update';
    $('dl div:nth-child(2) code').textContent = newest || '';
    if (last) {
      const date = new Date(last);
      const time = document.createElement('time');
      time.dateTime = date.toISOString();
      time.textContent = date.toLocaleString([], {day:'numeric', month:'short', hour:'2-digit', minute:'2-digit'});
      $('#pl-verified').replaceChildren(time);
    }
    $('p').textContent = ({
      checking:'Looking for the latest build.',
      current:'This window is running the latest build.',
      error:'Couldn’t verify the latest build. Try again in a moment.',
      offline:'Checks will resume when you reconnect.',
      ready:'You can keep working and update when you’re ready.',
      confirm:'Save any unfinished work first. Only this window will reload.'
    })[next];
    // Keep keyboard focus in the dialog when a background check removes a control.
    if (panel.open && ((!ready && document.activeElement === later) ||
        (next === 'checking' && document.activeElement === action))) {
      $('header button').focus({preventScroll:true});
    }
    later.hidden = !ready;
    later.textContent = next === 'confirm' ? 'Cancel' : 'Later';
    action.disabled = next === 'checking';
    action.textContent = ({checking:'Checking…',current:'Check for updates',ready:'Update now',confirm:'Reload now'})[next] || 'Try again';
  }
  let pending;
  async function check(event) {
    if (state === 'checking' || state === 'confirm') return;
    if (!navigator.onLine) return render('offline');
    const started = performance.now();
    render('checking');
    const controller = new AbortController();
    pending = controller;
    const timer = setTimeout(() => controller.abort(), 10000);
    try {
      const response = await fetch('/sw.js', {cache:'no-store', signal:controller.signal});
      if (!response.ok) throw Error();
      const match = /^const VERSION = '([a-f0-9]{12})';$/m.exec(await response.text());
      // A late response must never replace a newer check after reconnecting.
      if (pending !== controller) return;
      if (controller.signal.aborted || !match) throw Error();
      newest = match[1];
      last = Date.now();
      record(newest === build ? 'Current' : 'Update found', started);
      render(newest === build ? 'current' : 'ready');
      if (newest !== build && event?.type !== 'controllerchange') navigator.serviceWorker?.getRegistration().then(r => r?.update()).catch(() => {});
    } catch {
      if (pending === controller) {
        record(controller.signal.aborted ? 'Timed out' : 'Failed', started);
        render(navigator.onLine ? 'error' : 'offline');
      }
    } finally { if (pending === controller) pending = null; clearTimeout(timer); }
  }
  open.onclick = () => {
    if (!panel.open) { panel.showModal(); panel.scrollTop = 0; }
    reviewWork();
    if (!last || Date.now() - last > 60000) check();
  };
  $('header button').onclick = () => panel.close();
  panel.onclose = () => { if (state === 'confirm') render('ready'); if (waiting) reviewWork(); };
  panel.onkeydown = e => e.stopPropagation();
  later.onclick = () => state === 'confirm' ? render('ready') : panel.close();
  let reviewed = '';
  action.onclick = () => {
    if (state === 'confirm') {
      if (!navigator.onLine) return render('offline');
      if (JSON.stringify(reviewWork()) !== reviewed) {
        render('ready');
        return;
      }
      location.reload();
    } else if (state === 'ready') {
      reviewed = JSON.stringify(reviewWork());
      render('confirm');
    }
    else check();
  };
  const resume = () => {
    if (waiting) reviewWork();
    if (!document.hidden && Date.now() - last >= 15 * 60000) check();
  };
  addEventListener('online',check);
  addEventListener('offline',() => { pending?.abort(); pending = null; render('offline'); });
  const workers = navigator.serviceWorker;
  let controlled = !!workers?.controller;
  workers?.addEventListener('controllerchange', event => {
    // A first install usually claims this page immediately after the startup check.
    const firstClaim = !controlled && !!workers.controller;
    controlled = !!workers.controller;
    diagnostics();
    // A check that just found an update also triggers worker installation.
    // Keep its result visible through takeover without a second network check.
    if (Date.now() - last < 5000 && (state === 'ready' || (firstClaim && state === 'current'))) return;
    check(event);
  });
  document.addEventListener('visibilitychange',resume);
  addEventListener('pageshow',resume);
  setInterval(() => { if (!document.hidden) check(); }, 30 * 60000);
  check();
})();
