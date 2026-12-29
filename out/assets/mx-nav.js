// Meridian X side pages (Edge lab, /macro, /veteran/): who is signed in, asked once. /api/me reads the HttpOnly session cookie
// set by the desk's sign-in (see "Server-side sign-in" in CLAUDE.md); a member sees the Desk | Macro | ChronosTrade switch (and the owner its Academy link, `[data-mx-owner]`)
// (`.hdr-sw[data-mx-members]`), a guest only the way back to the desk. GitHub Pages and local copies have no API: no check.
// window.MX_ME resolves to the account ({u, name, role, perms?}) or null; it never rejects.
(function () {
  'use strict';
  var api = /^https?:$/.test(location.protocol) && !/github\.io$/.test(location.hostname);
  window.MX_ME = !api ? Promise.resolve(null) : fetch('/api/me', { cache: 'no-store', credentials: 'same-origin' })
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (j) { return (j && j.account) || null; }, function () { return null; });
  // One menu on every page (23 Dec 2026): on a computer (1180 px and up) a side page's switch carries the Desk's own places too, in the
  // Desk's order: Home, Charts, Obsidian, Journal, Users | the other pages. Who sees which follows msPerms in market-structure.html;
  // a link is only a link, the Desk and the server decide again. Under 1180 px the switch keeps "Desk" (mx-header-refinement.css).
  function placesFor(me) {
    if (!me || me.role === 'public') return [];
    var own = me.role === 'owner', P = me.perms || {}, rev = me.role === 'reviewer';
    var has = function (k, d) { return own || (P[k] != null ? !!P[k] : d); };
    var obs = has('obsidian', false), desk = has('desk', true), ict = has('ict', !!me.ict), desks = has('desks', rev);
    var L = [['/#home', 'Home']];
    if (obs) L.push(['/#obsidian', 'Obsidian']);   // it replaced the council (25 Dec 2026)
    L.push(['/#journal', 'Journal']);
    if (!obs && desk && (ict || desks)) L.push([ict ? '/#ict' : '/#mosha', 'Desks']);
    if (own) L.push(['/#users', 'Users']);
    return L;
  }
  window.mxPlaces = placesFor;
  function views(me) {
    var nav = document.querySelector('header.top nav.hdr-sw'), L = placesFor(me);
    if (!nav || !L.length || nav.querySelector('.hz-v, .mx-v')) return;   // the Desk builds its own
    var desk = nav.querySelector('a[href="/#home"]'), charts = nav.querySelector('a.hdr-pro'); if (!desk || !charts) return;
    var after = charts.nextSibling;
    L.forEach(function (v, i) {
      var a = document.createElement('a'), s = document.createElement('span'); a.href = v[0]; a.className = 'mx-v'; s.textContent = v[1]; a.appendChild(s);
      nav.insertBefore(a, i ? after : desk);
    });
    var sep = document.createElement('span'); sep.className = 'mx-v-sep'; sep.setAttribute('aria-hidden', 'true'); nav.insertBefore(sep, after);
    desk.classList.add('mx-v-desk'); nav.classList.add('mx-views');
    var wide = matchMedia('(min-width: 1180px)'), show = function () { nav.querySelectorAll('.mx-v').forEach(function (a) { a.hidden = !wide.matches; }); };
    show(); wide.addEventListener('change', show);
  }
  window.MX_ME.then(function (me) {
    document.documentElement.dataset.signed = me ? 'in' : 'out';
    var deny = (me && me.perms && me.perms.macro === false) || (me && me.role === 'public');
    document.querySelectorAll('[data-mx-members]').forEach(function (el) { el.hidden = !me; });
    document.querySelectorAll('[data-mx-owner]').forEach(function (el) { el.hidden = !(me && me.role === 'owner'); });
    if (deny) document.querySelectorAll('[data-mx-macro]').forEach(function (el) { el.hidden = true; });
    if (me && me.role === 'public') document.querySelectorAll('[data-studio]').forEach(function (el) { el.hidden = true; });   // Studio is for members (api/studio.js decides again)
    // Equinox (23 Nov 2026): the owner, and a member with the desks permission (an explicit perms.desks, else the reviewer default)
    var desks = !!me && (me.role === 'owner' || (me.perms && me.perms.desks != null ? !!me.perms.desks : me.role === 'reviewer'));
    document.querySelectorAll('[data-mx-desks]').forEach(function (el) { el.hidden = !desks; });
    // Astraea (the strategy tester): the owner and the "macro" account only (api/tester.js decides again)
    var tst = !!me && (me.u === 'owner' || me.u === 'macro' || me.u === 'fred');
    document.querySelectorAll('[data-tester]').forEach(function (el) { el.hidden = !tst; });
    views(me);
    // the member at the right of the shared top bar (assets/mx-hdr.css): greeting, name and photo, as on the Desk
    var box = document.querySelector('.mx-me'); if (!box || !me) return;
    var nm = box.querySelector('.me-hi b'), gr = box.querySelector('.me-hi small'), av = box.querySelector('.me-av > span');
    var hr = new Date().getHours(); gr.textContent = hr < 5 ? 'Good night' : hr < 12 ? 'Good morning' : hr < 17 ? 'Good afternoon' : hr < 22 ? 'Good evening' : 'Good night';
    var name = function (n) { n = String(n || '').trim(); if (!n) return; nm.textContent = n; if (!av.querySelector('img')) av.textContent = n.charAt(0).toUpperCase(); };
    var named = false; name(me.u === 'owner' ? 'Admin' : me.u);
    fetch('/api/profile', { credentials: 'same-origin', cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : {}; }).then(function (p) {
      if (p && p.name) { named = true; name(p.name); }
      var u = p && p.photo;   // a JPEG / PNG / WebP data address only, as on the Desk
      if (typeof u === 'string' && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(u)) { var i = new Image(); i.alt = ''; i.src = u; av.textContent = ''; av.appendChild(i); }
    }).catch(function () {});
  });
})();
// Skip link (6 Dec 2026, "Keyboard pass" in docs/notes/platform.md): a page with the shared header and no skip link of its own
// (ChronosTrade, the Live page, the Macro desk) gets one as the body's first stop. It moves focus to the page's first visible
// <main> (tabindex -1 on demand) without touching the hash; assets/soft.css styles it.
(function () {
  'use strict';
  function add() {
    if (!document.body || document.querySelector('a.skip')) return;
    var a = document.createElement('a'); a.className = 'skip'; a.href = '#main'; a.textContent = 'Skip to content';
    a.addEventListener('click', function (ev) {
      var t = [].slice.call(document.querySelectorAll('main, [role="main"]')).filter(function (m) { return !m.hidden && m.getClientRects().length; })[0];
      ev.preventDefault(); if (!t) return;
      if (!t.hasAttribute('tabindex')) t.setAttribute('tabindex', '-1');
      t.focus({ preventScroll: true }); t.scrollIntoView({ block: 'start' });
    });
    document.body.insertBefore(a, document.body.firstChild);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', add); else add();
})();

// At compact widths disclose the existing site links rather than compressing
// their labels to dots. Reuse the actual nav so links and auth filtering stay in sync.
(function () {
  'use strict';
  function enhance() {
    var nav = document.querySelector('header.top > .wrap > nav.hdr-sw');
    if (!nav || nav.classList.contains('mx-sections')) return;
    if (!nav.id) nav.id = 'mx-site-sections';
    var button = document.createElement('button');
    button.type = 'button';
    button.className = 'mx-sections-toggle';
    button.setAttribute('aria-controls', nav.id);
    button.setAttribute('aria-expanded', 'false');
    button.textContent = 'Sections';
    nav.before(button);
    nav.classList.add('mx-sections');

    function expanded() { return button.getAttribute('aria-expanded') === 'true'; }
    function close(refocus) {
      if (!expanded()) return;
      button.setAttribute('aria-expanded', 'false');
      if (refocus) button.focus();
    }
    function contains(el) { return button.contains(el) || nav.contains(el); }

    button.addEventListener('click', function () {
      if (nav.hidden) return;
      button.setAttribute('aria-expanded', String(!expanded()));
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && expanded() && contains(e.target)) { e.preventDefault(); close(true); }
    });
    document.addEventListener('click', function (e) {
      if (!contains(e.target) || (nav.contains(e.target) && e.target.closest('a[href]'))) close(false);
    });
    document.addEventListener('focusin', function (e) {
      if (!contains(e.target)) close(false);
    });
    matchMedia('(max-width: 1100px)').addEventListener('change', function () { close(false); });
    new MutationObserver(function () { if (nav.hidden) close(false); }).observe(nav, { attributes: true, attributeFilter: ['hidden'] });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', enhance); else enhance();
})();

// Cross-page launcher for shared headers. Existing links remain the source of
// routes and permission states; this never constructs a protected deep link.
(function () {
  'use strict';
  const compact = matchMedia('(max-width: 1100px)');
  const terms = {
    Desk: 'home dashboard overview', Charts: 'x charts charts pro candlestick indicators',
    Markets: 'market assets forex gold indices crypto', Macro: 'macro desk economic rates news',
    ChronosTrade: 'chronos trade replay paper backtest journal',
    Astraea: 'pine editor strategy research backtest', Studio: 'go live session class lecture screen share record recording library students', Live: 'live account positions',
    'Profile and accounts': 'profile settings accounts',
  };
  // Store only allowlisted destination IDs, never a URL, query, label, or action.
  // Search continues to use the current header links (including dynamic market links).
  const shortcutPaths = new Map([
    ['/', 'desk'], ['/pro', 'charts'], ['/markets', 'markets'],
    ['/macro-desk', 'macro'], ['/backtest', 'replay'], ['/tester', 'astraea'],
    ['/live', 'live'], ['/toolbox', 'toolbox'], ['/morning', 'morning'], ['/studio', 'studio'], ['/email', 'email'],
  ]);
  const shortcutIds = new Set(shortcutPaths.values());
  const pageActions = {
    '/markets': ['#q', 'Find a market', 'gold symbol search prices'],
    '/edge-lab': ['#flt-q', 'Find a study', 'strategy setups filter'],
    '/backtest': ['#start', 'Choose a replay start date', 'chronos backtest setup'],
  };
  function awake() {
    const nav = document.querySelector('header.top > .wrap > nav.hdr-sw');
    const tools = nav?.parentElement.querySelector('.check');
    if (!nav || !tools || nav.dataset.launcher) return;
    nav.dataset.launcher = '1';
    const sections = nav.parentElement.querySelector('.mx-sections-toggle');
    const desktop = trigger('mx-launch-desktop'), mobile = trigger('mx-launch-mobile');
    const dialog = document.createElement('dialog');
    dialog.className = 'mx-launch'; dialog.id = 'mx-workspaces'; dialog.setAttribute('aria-labelledby', 'mx-launch-title');
    dialog.innerHTML = '<header><h2 id="mx-launch-title">Find a workspace</h2><button type="button" class="mx-launch-close" aria-label="Close workspaces">×</button></header><label for="mx-launch-query">Search pages and actions</label><input id="mx-launch-query" type="search" autocomplete="off" placeholder="Try Pine, gold, or replay"><div class="mx-launch-filters" role="group" aria-label="Workspace shortcut filter"><button type="button" aria-pressed="true" data-mx-filter="all">All</button><button type="button" aria-pressed="false" data-mx-filter="actions">Here</button><button type="button" aria-pressed="false" data-mx-filter="starred" hidden>Starred</button><button type="button" aria-pressed="false" data-mx-filter="recent" hidden>Recent</button><small class="mx-launch-local" hidden>Saved on this device</small></div><div class="mx-launch-recent-tools" hidden><button type="button" class="mx-launch-clear">Clear recent workspaces</button></div><p class="mx-launch-feedback" role="status"></p><p class="mx-launch-count" role="status"></p><ul class="mx-launch-results" aria-label="Matching pages and actions"></ul>';
    document.body.append(dialog); tools.prepend(desktop); nav.append(mobile);
    const query = dialog.querySelector('input'), list = dialog.querySelector('ul'), count = dialog.querySelector('.mx-launch-count');
    const filterBar = dialog.querySelector('.mx-launch-filters');
    const filters = [...filterBar.querySelectorAll('button')];
    const feedback = dialog.querySelector('.mx-launch-feedback');
    const recentTools = dialog.querySelector('.mx-launch-recent-tools');
    const clearRecent = dialog.querySelector('.mx-launch-clear');
    let account = null, ready = false, opener = null, restore = true, filter = 'all';
    let storageKey = null, recentKey = null, starred = [], recent = [];
    function readStars() {
      if (!storageKey) return [];
      try {
        const raw = localStorage.getItem(storageKey);
        if (!raw || raw.length > 512) return [];
        const ids = JSON.parse(raw);
        return Array.isArray(ids) ? [...new Set(ids.filter(id => shortcutIds.has(id)))] : [];
      } catch (_) { return []; }
    }
    function writeStars(next) {
      if (!storageKey) return false;
      try {
        if (next.length) localStorage.setItem(storageKey, JSON.stringify(next));
        else localStorage.removeItem(storageKey);
        starred = next; return true;
      } catch (_) { return false; }
    }
    function readRecent() {
      if (!recentKey) return [];
      try {
        const raw = localStorage.getItem(recentKey);
        if (!raw || raw.length > 512) return [];
        const ids = JSON.parse(raw);
        return Array.isArray(ids) ? [...new Set(ids.filter(id => shortcutIds.has(id)))].slice(0,6) : [];
      } catch (_) { return []; }
    }
    function visitCurrent() {
      const current = shortcutPaths.get(path);
      if (!recentKey || !current || !options().some(o => o.id === current)) return;
      const next = [current, ...readRecent().filter(id => id !== current)].slice(0,6);
      try { localStorage.setItem(recentKey, JSON.stringify(next)); recent = next; } catch (_) {}
    }
    function selectFilter(name) {
      filter = name;
      recentTools.hidden = name !== 'recent';
      filters.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.mxFilter === name)));
    }
    const normalized = value => String(value || '').normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
    function rank(item, queryText) {
      const label = normalized(item.label);
      if (label === queryText) return 4;
      if (label.startsWith(queryText)) return 3;
      if (queryText.split(' ').every(w => label.includes(w))) return 2;
      return 1;
    }
    const path = location.pathname.replace(/\.html$|\/$/g, '') || '/';
    function trigger(className) {
      const button = document.createElement('button');
      button.type = 'button'; button.className = 'mx-launch-trigger ' + className; button.hidden = true;
      button.dataset.mxLaunch = '1'; button.textContent = 'Workspaces';
      button.setAttribute('aria-haspopup', 'dialog'); button.setAttribute('aria-controls', 'mx-workspaces');
      button.setAttribute('aria-keyshortcuts', 'Alt+K');
      return button;
    }
    function available(el, position) {
      return !!el && !el.closest('[hidden],[aria-hidden="true"]') &&
        getComputedStyle(el).display !== 'none' && getComputedStyle(el).visibility !== 'hidden' &&
        (!position || !!el.getClientRects().length);
    }
    function permitted(url) {
      if (url.pathname === '/pro') return !!account;
      if (url.pathname === '/macro-desk') return !!account && account.role !== 'public' && account.perms?.macro !== false;
      if (url.pathname === '/tester') return ['owner','macro','fred'].includes(account?.u);
      if (url.pathname === '/studio') return !!account && account.role !== 'public';
      if (url.pathname === '/live') return !!account && account.role === 'owner';
      return true;
    }
    function options() {
      if (!ready || nav.hidden) return [];
      const links = Array.from(nav.querySelectorAll('a[href]:not(.mx-v)'));   // the Desk's own places are one entry here: Desk
      const profile = tools.querySelector('a.mx-me[href]');
      if (profile) links.push(profile);
      const result = [], seen = new Set();
      links.forEach(a => {
        // the account page folds under Journal in the header, and Macro under Markets; both are still found here
        if (!(available(a) || (a.matches('.mx-v-desk, .hdr-lv, .mx-context-child') && !a.hidden))) return;
        const url = new URL(a.href, location.href);
        if (url.origin !== location.origin || !permitted(url) || seen.has(url.href)) return;
        const label = a === profile ? 'Profile and accounts' : a.textContent.trim();
        if (!label) return;
        seen.add(url.href);
        result.push({ label, detail: a.hasAttribute('aria-current') ? 'Current page' : 'Page', terms: terms[label], href: url.href, id: shortcutPaths.get(url.pathname) });
      });
      // the Toolbox is open to everyone and has no place in the header (22 Dec 2026)
      if (account && account.role !== 'public') result.push({ label: 'Morning page', detail: path === '/morning' ? 'Current page' : 'Page', terms: 'overnight today releases calendar levels open trades start day', href: new URL('/morning', location.href).href, id: 'morning' });
      if (account && ['owner', 'fred'].includes(account.u)) result.push({ label: 'Write an email', detail: path === '/email' ? 'Current page' : 'Page', terms: 'email mail send message write contact', href: new URL('/email', location.href).href, id: 'email' });   // api/email.js decides again
      result.push({ label: 'Toolbox', detail: path === '/toolbox' ? 'Current page' : 'Page', terms: 'calculator position size lots pip margin risk reward drawdown kelly prop challenge sessions clock', href: new URL('/toolbox', location.href).href, id: 'toolbox' });
      if (!seen.has(new URL('/studio', location.href).href) && !(account && account.role === 'public')) result.push({ label: 'Studio', detail: path === '/studio' ? 'Current page' : 'Page', terms: 'go live session class lecture screen share record recording library students', href: new URL('/studio', location.href).href, id: 'studio' });
      const updates = document.getElementById('pl-open');
      if (updates) result.push({label:'Update centre',detail:'App',terms:'version release update polaris',target:updates});
      const twin = document.getElementById('pl-twin');
      if (twin) result.push({label:'Aureum Twin',detail:'Paper research',terms:'parallel dna echo futures guardian evolution',target:twin});
      const action = pageActions[path], target = action && document.querySelector(action[0]);
      if (available(target, true)) result.push({ label: action[1], detail:'On this page', terms: action[2], target });
      return result;
    }
    function render(retainStar) {
      const queryText = normalized(query.value);
      const words = queryText.split(' ').filter(Boolean);
      const matches = options().filter(o =>
        (filter === 'all' || (filter === 'actions' && o.target) ||
          (filter === 'starred' && starred.includes(o.id)) || (filter === 'recent' && recent.includes(o.id))) &&
        words.every(w => normalized(o.label + ' ' + (o.terms || '')).includes(w))
      );
      matches.sort((a, b) => (queryText ? rank(b, queryText) - rank(a, queryText) : 0) ||
        (filter === 'recent' ? recent.indexOf(a.id) - recent.indexOf(b.id) :
          Number(starred.includes(b.id)) - Number(starred.includes(a.id))));
      list.replaceChildren(...matches.map(item => {
        const node = document.createElement('li'), control = document.createElement(item.href ? 'a' : 'button');
        control.className = 'mx-launch-result';
        if (item.href) control.href = item.href; else control.type = 'button';
        const text = document.createElement('span'), detail = document.createElement('small');
        text.textContent = item.label; detail.textContent = item.detail; control.append(text,detail); node.append(control);
        control.addEventListener('click', e => {
          // A permission or view change between typing and choosing must not
          // navigate with an obsolete match.
          if (!options().some(o => item.href ? o.href === item.href : o.target === item.target)) {
            e.preventDefault(); render(); query.focus(); return;
          }
          if (item.target) { restore = false; dialog.close(); item.target.focus(); if (item.target.id === "pl-open" || item.target.id === "pl-twin") item.target.click(); }
        });
        if (storageKey && item.id) {
          const pin = document.createElement('button');
          const selected = starred.includes(item.id);
          pin.type = 'button'; pin.className = 'mx-launch-star'; pin.dataset.mxStar = item.id;
          pin.textContent = selected ? '★' : '☆';
          pin.setAttribute('aria-label', 'Star ' + item.label);
          pin.setAttribute('aria-pressed', String(selected));
          pin.title = selected ? 'Remove from starred workspaces' : 'Add to starred workspaces';
          pin.addEventListener('click', () => {
            if (!options().some(o => o.id === item.id && o.href === item.href)) {
              render(); filters.find(button => button.dataset.mxFilter === filter)?.focus(); return;
            }
            const previous = readStars();
            const wasStarred = previous.includes(item.id);
            const next = wasStarred ? previous.filter(id => id !== item.id) : [...previous, item.id];
            if (!writeStars(next)) {
              feedback.textContent = 'This browser could not save workspace shortcuts.';
              return;
            }
            feedback.textContent = item.label + (wasStarred ? ' removed from Starred.' : ' added to Starred.');
            render(item.id);
          });
          node.append(pin);
        }
        return node;
      }));
      count.textContent = matches.length ? matches.length + (matches.length === 1 ? ' match' : ' matches')
        : filter === 'starred' ? (words.length ? 'No matching starred workspaces.' : 'No starred workspaces available here. Open All to add one.')
        : filter === 'recent' ? (words.length ? 'No matching recent workspaces.' : 'No recent workspaces available here.')
        : filter === 'actions' ? 'No matching actions on this page.'
        : 'No matching pages or actions.';
      clearRecent.disabled = !recent.length;
      if (typeof retainStar === 'string') {
        const button = list.querySelector('[data-mx-star="' + retainStar + '"]');
        (button || filters.find(option => option.dataset.mxFilter === filter))?.focus();
      }
    }
    function refresh() {
      const enabled = options().length > 0;
      if (desktop.hidden === enabled) desktop.hidden = !enabled;
      if (mobile.hidden === enabled) mobile.hidden = !enabled;
      if (dialog.open) { if (enabled) render(); else dialog.close(); }
    }
    function open(from) {
      if (!options().length || dialog.open || document.querySelector('dialog:modal')) return false;   // a guide that stands beside the page (not modal) does not block it
      opener = compact.matches ? sections : from;
      restore = true; query.value = ''; feedback.textContent = ''; selectFilter('all'); starred = readStars(); recent = readRecent(); render(); dialog.showModal(); query.focus(); return true;
    }
    desktop.addEventListener('click', () => open(desktop));
    mobile.addEventListener('click', () => open(mobile));
    dialog.querySelector('.mx-launch-close').addEventListener('click', () => dialog.close());
    dialog.addEventListener('close', () => { if (restore && available(opener, true)) opener.focus(); });
    dialog.addEventListener('click', e => { if (e.target === dialog) { const b=dialog.getBoundingClientRect(); if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)dialog.close(); } });
    query.addEventListener('input', () => render());
    filters.forEach(button => button.addEventListener('click', () => {
      selectFilter(button.dataset.mxFilter); feedback.textContent = ''; render();
    }));
    clearRecent.addEventListener('click', () => {
      if (!recentKey) return;
      try {
        localStorage.removeItem(recentKey); recent = [];
        feedback.textContent = 'Recent workspaces cleared on this device.';
        filters.find(button => button.dataset.mxFilter === 'recent')?.focus(); render();
      } catch (_) { feedback.textContent = 'This browser could not clear recent workspaces.'; }
    });
    window.addEventListener('storage', e => {
      if (!storageKey || (e.key !== storageKey && e.key !== recentKey && e.key !== null)) return;
      const activeId = list.contains(document.activeElement) && document.activeElement.dataset.mxStar;
      starred = readStars(); recent = readRecent(); if (dialog.open) render(activeId);
    });
    dialog.addEventListener('keydown', e => {
      if (e.isComposing || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); dialog.close(); return; }
      const results = [...list.querySelectorAll('.mx-launch-result')];
      const i = results.indexOf(e.target);
      if (e.key === 'Enter' && e.target === query && results.length) { e.preventDefault(); results[0].click(); }
      else if (i >= 0 && (e.key === 'Home' || e.key === 'End')) {
        e.preventDefault(); results[e.key === 'Home' ? 0 : results.length - 1].focus();
      } else if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && results.length && (e.target === query || i >= 0)) {
        e.preventDefault();
        if (e.key === 'ArrowUp' && i === 0) query.focus();
        else results[i < 0 ? (e.key === 'ArrowDown' ? 0 : results.length - 1) : (i + (e.key === 'ArrowDown' ? 1 : -1)) % results.length].focus();
      }
    });
    document.addEventListener('keydown', e => {
      if (e.defaultPrevented || e.repeat || !e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || e.code !== 'KeyK' ||
          e.target.closest?.('input,textarea,select,[contenteditable=true]')) return;
      if (open(desktop)) e.preventDefault();
    });
    window.MX_ME.then(me => {
      account = me; ready = true;
      // Use the canonical principal from /api/me, never a client hint or a shared guest bucket.
      if (typeof me?.u === 'string' && /^[A-Za-z0-9._@+-]{1,120}$/.test(me.u)) {
        storageKey = 'mx.workspace-stars.v1:' + me.u;
        recentKey = 'mx.workspace-recent.v1:' + me.u;
        starred = readStars(); recent = readRecent();
        filterBar.querySelector('[data-mx-filter="starred"]').hidden = false;
        filterBar.querySelector('[data-mx-filter="recent"]').hidden = false;
        filterBar.querySelector('.mx-launch-local').hidden = false;
        visitCurrent();
      }
      refresh();
    });
    new MutationObserver(changes => { if(changes.some(x => x.target !== mobile)) refresh(); })
      .observe(nav, { subtree:true, attributes:true, attributeFilter:['hidden','href','aria-current'] });
    compact.addEventListener('change', refresh);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', awake); else awake();
})();
