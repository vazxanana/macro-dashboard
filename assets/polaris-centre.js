(() => {
  'use strict';
  const build = document.currentScript.dataset.polarisBuild;
  const launch = document.getElementById('pl-launch');
  if (!launch || self !== top || !build) return;
  const charts = !!document.getElementById('cp-b-help');
  const name = charts ? 'X Charts' : 'Aureum Desk';
  const icon = launch.querySelector('img').src;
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
  panel.innerHTML = `
    <header><strong id="pl-title">Update centre</strong><button type="button" aria-label="Close" autofocus>×</button></header>
    <div class="pl-sky"><div class="pl-orbit"><img src="${icon}" alt="" width="64" height="64"></div>
      <strong>${name}</strong><small role="status"></small></div>
    <section>
      <dl><div><dt>Current build</dt><dd><code>${build}</code></dd></div>
      <div hidden><dt>Available build</dt><dd><code></code></dd></div>
      <div><dt>Last checked</dt><dd>Never</dd></div>
      <div><dt>Automatic checks</dt><dd>Every 30 min when visible</dd></div></dl>
      <p></p><footer><button type="button" id="pl-later">Later</button><button type="button" id="pl-action"></button></footer>
    </section>`;
  document.body.append(panel);
  const $ = selector => panel.querySelector(selector);
  const action = $('#pl-action');
  const later = $('#pl-later');
  const status = $('small');
  let state, newest, last = 0;
  const labels = {
    checking: 'Checking for updates…', current: 'Up to date', ready: 'Update available',
    error: 'Check failed', offline: 'Offline', confirm: 'Ready to reload'
  };
  function render(next) {
    state = next;
    const ready = next === 'ready' || next === 'confirm';
    status.textContent = labels[next];
    panel.dataset.state = next;
    open.toggleAttribute('data-ready', ready);
    open.title = ready ? 'Update centre · Update available' : 'Update centre';
    open.setAttribute('aria-label',open.title);
    $('dl div:nth-child(2)').hidden = !ready;
    $('dl div:nth-child(2) code').textContent = newest || '';
    $('dl div:nth-child(3) dd').textContent = last ? new Date(last).toLocaleString([], {day:'numeric', month:'short', hour:'2-digit', minute:'2-digit'}) : 'Never';
    $('p').textContent = ({
      checking:'Looking for the latest build.',
      current:'This window is running the latest build.',
      error:'Couldn’t verify the latest build. Try again in a moment.',
      offline:'Checks will resume when you reconnect.',
      ready:'You can keep working and update when you’re ready.',
      confirm:'Save any unfinished work first. Only this window will reload.'
    })[next];
    later.hidden = !ready;
    later.textContent = next === 'confirm' ? 'Cancel' : 'Later';
    action.disabled = next === 'checking';
    action.textContent = ({checking:'Checking…',current:'Check for updates',ready:'Update now',confirm:'Reload now'})[next] || 'Try again';
  }
  let pending;
  async function check() {
    if (state === 'checking' || state === 'confirm') return;
    if (!navigator.onLine) return render('offline');
    render('checking');
    const controller = new AbortController();
    pending = controller;
    const timer = setTimeout(() => controller.abort(), 10000);
    try {
      const response = await fetch('/sw.js', {cache:'no-store', signal:controller.signal});
      if (!response.ok) throw Error();
      const match = /^const VERSION = '([a-f0-9]{12})';$/m.exec(await response.text());
      if (!match) throw Error();
      newest = match[1];
      last = Date.now();
      render(newest === build ? 'current' : 'ready');
      if (newest !== build) navigator.serviceWorker?.getRegistration().then(r => r?.update()).catch(() => {});
    } catch {
      if (pending === controller) render(navigator.onLine ? 'error' : 'offline');
    } finally { if (pending === controller) pending = null; clearTimeout(timer); }
  }
  open.onclick = () => {
    if (!panel.open) panel.showModal();
    if (!last || Date.now() - last > 60000) check();
  };
  $('header button').onclick = () => panel.close();
  panel.onclose = () => { if (state === 'confirm') render('ready'); };
  panel.onkeydown = e => e.stopPropagation();
  later.onclick = () => state === 'confirm' ? render('ready') : panel.close();
  action.onclick = () => {
    if (state === 'confirm') {
      if (!navigator.onLine) return render('offline');
      location.reload();
    } else if (state === 'ready') render('confirm');
    else check();
  };
  const resume = () => {
    if (!document.hidden && Date.now() - last >= 15 * 60000) check();
  };
  addEventListener('online',check);
  addEventListener('offline',() => { pending?.abort(); render('offline'); });
  navigator.serviceWorker?.addEventListener('controllerchange',check);
  document.addEventListener('visibilitychange',resume);
  addEventListener('pageshow',resume);
  setInterval(() => { if (!document.hidden) check(); }, 30 * 60000);
  check();
})();
