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
  window.MX_ME.then(function (me) {
    document.documentElement.dataset.signed = me ? 'in' : 'out';
    var deny = (me && me.perms && me.perms.macro === false) || (me && me.role === 'public');
    document.querySelectorAll('[data-mx-members]').forEach(function (el) { el.hidden = !me; });
    document.querySelectorAll('[data-mx-owner]').forEach(function (el) { el.hidden = !(me && me.role === 'owner'); });
    if (deny) document.querySelectorAll('[data-mx-macro]').forEach(function (el) { el.hidden = true; });
    // Equinox (23 Nov 2026): the owner, and a member with the desks permission (an explicit perms.desks, else the reviewer default)
    var desks = !!me && (me.role === 'owner' || (me.perms && me.perms.desks != null ? !!me.perms.desks : me.role === 'reviewer'));
    document.querySelectorAll('[data-mx-desks]').forEach(function (el) { el.hidden = !desks; });
    // Astraea (the strategy tester): the owner and the "macro" account only (api/tester.js decides again)
    var tst = !!me && (me.u === 'owner' || me.u === 'macro' || me.u === 'fred');
    document.querySelectorAll('[data-tester]').forEach(function (el) { el.hidden = !tst; });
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
