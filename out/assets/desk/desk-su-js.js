// Sign-up, forgotten password and a new password from an email link (17 Nov 2026, api/signup.js). The three forms take the
// sign-in card's place while one is open (.gate-card[data-panel]). Nothing typed here is kept in the browser: the reset token is
// read from the address and the address is cleaned at once; passwords and tokens go to the server only.
(function () {
  var card = document.querySelector('.gate-card'); if (!card) return;
  var $ = function (id) { return document.getElementById(id); }, opener = null, resetTok = null, OPEN = null;
  var NAMES = { su: 'ms-gp-su', fg: 'ms-gp-fg', rs: 'ms-gp-rs' };
  // the link of a reset email: #reset=<token> (the address is cleaned before anything else reads it)
  try { var m = /^#reset=([A-Za-z0-9_-]{40,60})$/.exec(location.hash); if (m) { resetTok = m[1]; history.replaceState(null, '', location.pathname + location.search); } } catch (e) {}
  var sp = null; try { sp = new URLSearchParams(location.search).get('signup'); if (sp) { var u = new URL(location.href); u.searchParams.delete('signup'); history.replaceState(null, '', u.pathname + u.search + u.hash); } } catch (e) {}
  function panel(p) { return $(NAMES[p]); }
  // ---- the inbox screen after a sign-up, and its automatic check (18 Nov 2026) ----
  var WATCH = null;
  function stopWatch() { if (WATCH && WATCH.timer) clearTimeout(WATCH.timer); WATCH = null; }
  function provider(email) { var d = String(email.split('@')[1] || '').toLowerCase();
    if (/^(gmail|googlemail)\.com$/.test(d)) return ['Open Gmail', 'https://mail.google.com/mail/u/0/#inbox'];
    if (/^(outlook|hotmail|live|msn)\.[a-z.]+$/.test(d)) return ['Open Outlook', 'https://outlook.live.com/mail/0/'];
    if (/^yahoo\.[a-z.]+$/.test(d)) return ['Open Yahoo Mail', 'https://mail.yahoo.com/'];
    if (/^(icloud|me|mac)\.com$/.test(d)) return ['Open iCloud Mail', 'https://www.icloud.com/mail'];
    if (/^proton(mail)?\.(me|com|ch)$/.test(d)) return ['Open Proton Mail', 'https://mail.proton.me/'];
    return null; }
  // a burst of confetti from behind the check: random each time, cleared after it falls (never with reduced motion)
  function confetti() { var box = document.querySelector('#ms-su-sent .su-confetti'); if (!box) return; box.textContent = '';
    if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    var C = ['#3fb68b', '#9db4d3', '#e6ebf2', '#7fd8b4', '#c9a96e', '#5f8fd1'];
    for (var i = 0; i < 28; i++) { var e = document.createElement('i'), a = (i / 28) * Math.PI * 2 + Math.random() * 0.4, r = 70 + Math.random() * 70;
      e.style.cssText = '--c:' + C[i % C.length] + ';--x:' + Math.round(Math.cos(a) * r) + 'px;--y:' + Math.round(Math.sin(a) * r * 0.8 + 40 + Math.random() * 30) + 'px;--r:' + Math.round(Math.random() * 720 - 360) + 'deg;--d:' + (0.5 + Math.random() * 0.15).toFixed(2) + 's;--t:' + (1 + Math.random() * 0.5).toFixed(2) + 's';
      if (i % 3 === 0) { e.style.width = '7px'; e.style.height = '7px'; e.style.borderRadius = '50%'; }
      box.appendChild(e); }
    setTimeout(function () { box.textContent = ''; }, 2400); }
  function sentOn() { var P = panel('su'), X = $('ms-su-sent'); P.classList.add('su-on'); P.querySelector('form').hidden = true; X.hidden = false; return X; }
  function sent(w, email) {
    var X = sentOn(); X.dataset.state = 'waiting'; $('ms-su-h').textContent = 'Check your inbox';
    var p = $('ms-su-txt'), b = document.createElement('b'); p.textContent = 'We sent a confirmation link to '; b.textContent = email; p.appendChild(b);
    p.appendChild(document.createTextNode('. Open it on this phone or on any other device: this page moves on by itself.'));
    $('ms-su-s2').className = 'now'; $('ms-su-s3').className = ''; $('ms-su-s2t').textContent = 'Waiting for you to open the link\u2026';
    var o = $('ms-su-open'), pv = provider(email); if (pv) { o.textContent = pv[0]; o.href = pv[1]; o.hidden = false; } else o.hidden = true;
    $('ms-su-live').textContent = 'Email sent. Waiting for you to open the link.';
    setTimeout(function () { $('ms-su-h').focus({ preventScroll: true }); }, 30);
    if (w) watch(w);
  }
  function confirmed() {
    var X = sentOn(); stopWatch(); X.dataset.state = 'confirmed'; $('ms-su-h').textContent = 'Email confirmed';
    $('ms-su-txt').textContent = 'Thank you. The owner approves your seat next: you get an email when it is ready, then sign in with the password you chose.';
    $('ms-su-s2').className = 'done pop'; $('ms-su-s2t').textContent = 'Confirmed'; $('ms-su-s3').className = 'now';
    $('ms-su-live').textContent = 'Email confirmed. The owner approves your seat next.';
    confetti(); try { if (navigator.vibrate) navigator.vibrate([18, 50, 28]); } catch (e) {}
    setTimeout(function () { $('ms-su-h').focus({ preventScroll: true }); }, 30);
  }
  // asks every 4 seconds while the page is visible, at once when it comes back (from the email app), for 45 minutes
  function watch(w) { stopWatch(); WATCH = { w: w, end: Date.now() + 45 * 60e3, timer: null }; WATCH.timer = setTimeout(tick, 4000); }
  function later(ms) { if (WATCH) { clearTimeout(WATCH.timer); WATCH.timer = setTimeout(tick, ms); } }
  function tick() { var W = WATCH; if (!W || !window.MS_API) return;
    if (Date.now() > W.end) { stopWatch(); $('ms-su-s2t').textContent = 'Open the link in the email to confirm. Once the owner approves, sign in with your password.'; return; }
    if (document.hidden) { later(4000); return; }
    fetch(window.MS_API + 'signup?watch=' + encodeURIComponent(W.w), { cache: 'no-store', credentials: 'same-origin' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) { if (WATCH !== W) return; if (j && j.state === 'confirmed') confirmed(); else later(4000); })
      .catch(function () { if (WATCH === W) later(8000); }); }
  document.addEventListener('visibilitychange', function () { if (!document.hidden && WATCH) later(150); });
  function reset(P) { if (P.id === 'ms-gp-su') { stopWatch(); P.classList.remove('su-on'); var X = $('ms-su-sent'); if (X) X.hidden = true; }
    var f = P.querySelector('form'), d = P.querySelector('.gate-done'), e = P.querySelector('.gate-err'); if (f) f.hidden = false; if (d) { d.hidden = true; d.textContent = ''; } if (e) e.textContent = '';
    P.querySelectorAll('input').forEach(function (i) { i.removeAttribute('aria-invalid'); }); }
  function done(P, t) { var f = P.querySelector('form'), d = P.querySelector('.gate-done'); if (f) f.hidden = true; if (d) { d.textContent = t; d.hidden = false; } var b = P.querySelector('.gate-back'); if (b) b.focus(); }
  function show(p, from) {
    opener = from || document.activeElement; card.dataset.panel = p;
    Object.keys(NAMES).forEach(function (k) { var P = panel(k); if (P) P.hidden = k !== p; });
    var P = panel(p); reset(P);
    if (!window.MS_API) { done(P, 'Sign-ups and password emails work on aureumdesk.co.uk only.'); return; }
    var first = P.querySelector('input:not(.gate-user)'); setTimeout(function () { if (first && !P.querySelector('form').hidden) first.focus(); }, 30);
    if (p !== 'rs') status().then(function (o) { if (o === false && card.dataset.panel === p) done(P, p === 'su' ? 'Sign-ups are not open yet.' : 'Password reset by email is not open yet. Ask the owner for a new password.'); });
  }
  function back() { stopWatch(); delete card.dataset.panel; Object.keys(NAMES).forEach(function (k) { var P = panel(k); if (P) P.hidden = true; });
    var t = opener && document.contains(opener) && !opener.closest('.gate-panel') ? opener : $('ms-gate-p'); opener = null; if (t) setTimeout(function () { t.focus(); }, 0); }
  function status() { if (OPEN !== null) return Promise.resolve(OPEN);
    return fetch(window.MS_API + 'signup', { cache: 'no-store', credentials: 'same-origin' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) { if (j && typeof j.open === 'boolean') OPEN = j.open; return OPEN; }).catch(function () { return null; }); }
  async function post(body) {
    var r = null, j = {}, timedOut = false, ac = window.AbortController ? new AbortController() : null, tm = setTimeout(function () { timedOut = true; if (ac) ac.abort(); }, 20000);
    try { r = await fetch(window.MS_API + 'signup', { method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'same-origin', cache: 'no-store', body: JSON.stringify(body), signal: ac ? ac.signal : undefined }); j = await r.json().catch(function () { return {}; }); } catch (e) {}
    clearTimeout(tm);
    if (!r) return { err: timedOut ? 'The server took too long to answer. Try again.' : navigator.onLine === false ? 'You are offline. Connect and try again.' : 'Could not reach the server. Check your connection and try again.' };
    if (r.ok) return { ok: j };
    if (r.status === 429) return { err: (j && j.error) || 'Too many tries. Wait a few minutes, then try again.' };
    if (r.status >= 500 && !(j && j.error)) return { err: 'This is unavailable right now. Try again in a minute.' };
    return { field: j && j.field === 'username' ? 'username' : null, err: ((j && j.error) || 'That did not work. Check what you typed and try again.') + (j && Array.isArray(j.why) && j.why.length ? ' Details: ' + j.why.join(' · ') : '') };   // the mail provider's own words (17 Nov 2026: the first live send failed)
  }
  // one submit pattern for the three forms: check, busy button, the answer in words
  function wire(p, check, body, ok) {
    var P = panel(p); if (!P) return; var f = P.querySelector('form'), err = P.querySelector('.gate-err'), btn = f.querySelector('.gate-go'), lab = btn.querySelector('.gate-go-t'), idle = lab.textContent;
    var fail = function (msg, el) { err.textContent = msg; if (el) { el.setAttribute('aria-invalid', 'true'); el.focus(); } };
    f.addEventListener('input', function (ev) { if (ev.target.removeAttribute) ev.target.removeAttribute('aria-invalid'); if (err.textContent) err.textContent = ''; });
    f.addEventListener('submit', async function (ev) { ev.preventDefault(); if (btn.getAttribute('aria-busy') === 'true') return; err.textContent = '';
      var c = check(); if (c) { fail(c[0], c[1]); return; }
      btn.setAttribute('aria-busy', 'true'); btn.disabled = true; lab.textContent = 'Sending…';
      var a = await post(body());
      btn.removeAttribute('aria-busy'); btn.disabled = false; lab.textContent = idle;
      if (a.err) { fail(a.err, a.field ? P.querySelector('[name="' + a.field + '"]') : null); return; }
      var msg = ok(a.ok); f.reset(); if (msg) done(P, msg);
    });
  }
  var EM = /^[^\s@<>()",;:\\[\]]+@[^\s@<>()",;:\\[\]]+\.[A-Za-z]{2,24}$/;
  var UN = /^[a-z0-9][a-z0-9-]{2,23}$/i;
  (function () { var n = $('ms-su-n'), u = $('ms-su-u'); if (!n || !u) return; var mine = false;
    u.addEventListener('input', function () { mine = !!u.value; });
    n.addEventListener('input', function () { if (!mine) u.value = n.value.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 24); }); })();
  wire('su', function () { var n = $('ms-su-n'), e = $('ms-su-e'), w = $('ms-su-p'), u = $('ms-su-u');
      if (!n.value.trim()) return ['Type the name the desk should call you.', n]; if (n.value.trim().length > 24) return ['Use a name of up to 24 characters.', n];
      if (!UN.test(u.value.trim())) return ['Choose a username of 3 to 24 letters, numbers or "-" (it cannot start with "-").', u];
      if (!EM.test(e.value.trim())) return ['Type a valid email address.', e]; if (w.value.length < 10) return ['Use a password of at least 10 characters.', w]; return null; },
    function () { return { name: $('ms-su-n').value.trim(), username: $('ms-su-u').value.trim().toLowerCase(), email: $('ms-su-e').value.trim(), password: $('ms-su-p').value }; },
    function (j) { sent(j && j.watch, $('ms-su-e').value.trim()); return null; });
  wire('fg', function () { var e = $('ms-fg-e'); return EM.test(e.value.trim()) ? null : ['Type the email address of your account.', e]; },
    function () { return { forgot: $('ms-fg-e').value.trim() }; },
    function (j) { return (j && j.message) || 'If that email belongs to an account, a link is on its way.'; });
  wire('rs', function () { var a = $('ms-rs-p'), b = $('ms-rs-p2'); if (!resetTok) return ['This page has no reset link any more. Ask for a new one.', null];
      if (a.value.length < 10) return ['Use a password of at least 10 characters.', a]; if (a.value !== b.value) return ['The two passwords are not the same.', b]; return null; },
    function () { return { reset: resetTok, password: $('ms-rs-p').value }; },
    function (j) { resetTok = null; return (j && j.message) || 'Password changed. Sign in with your new password.'; });
  var su = $('ms-gate-su'), fg = $('ms-gate-fg');
  if (su) su.addEventListener('click', function () { show('su', su); });
  if (fg) fg.addEventListener('click', function () { show('fg', fg); });
  card.querySelectorAll('.gate-back').forEach(function (b) { b.addEventListener('click', back); });
  card.addEventListener('keydown', function (ev) { if (ev.key === 'Escape' && card.dataset.panel) { ev.stopPropagation(); back(); } });
  function ban(t, bad) { var b = $('ms-gate-ban'); if (!b) return; b.textContent = t; b.classList.toggle('bad', !!bad); b.hidden = false; }
  // an email link brings the card up whatever the page was doing
  function arrive() {
    if ((sp || resetTok) && !document.documentElement.dataset.gate && window.msGate) msGate(true);
    if (sp === 'verified') setTimeout(function () { show('su'); confirmed(); }, 40);
    else if (sp === 'expired') ban('That link has expired or was already used. Create the account again to get a new one.', true);
    if (resetTok) setTimeout(function () { show('rs'); }, 40);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', arrive, { once: true }); else arrive();
  // the same link opened in a tab already on this page arrives as a hash change (the view router never sees it: capture phase)
  addEventListener('hashchange', function (ev) { var h = /^#reset=([A-Za-z0-9_-]{40,60})$/.exec(location.hash); if (!h) return; ev.stopImmediatePropagation(); resetTok = h[1];
    try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {} sp = null; arrive(); }, true);
  window.msSignupPanel = show;   // for the audit's screenshots
})();
