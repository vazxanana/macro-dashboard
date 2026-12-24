(function () {
  var R = document.documentElement, API = window.MS_API, PKC = window.PublicKeyCredential, $ = function (id) { return document.getElementById(id); };
  var OK = !!(API && PKC && navigator.credentials && navigator.credentials.get && window.isSecureContext);
  var enc = function (buf) { var b = new Uint8Array(buf), s = ''; for (var i = 0; i < b.length; i++) s += String.fromCharCode(b[i]); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
  var dec = function (s) { s = String(s).replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; var t = atob(s), b = new Uint8Array(t.length); for (var i = 0; i < t.length; i++) b[i] = t.charCodeAt(i); return b.buffer; };
  var post = function (body) { return fetch(API + 'passkey', { method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'same-origin', cache: 'no-store', body: JSON.stringify(body) })
    .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { return { r: r, j: j || {} }; }); }, function () { return { r: null, j: {} }; }); };
  // the credential id made on this device, per account: public (the server lists it too), only so the Profile can say "this device"
  var mine = function (u, v) { var k = 'ms-pk-' + u; try { if (v === undefined) return localStorage.getItem(k); if (v) localStorage.setItem(k, v); else localStorage.removeItem(k); } catch (e) {} return null; };
  var getOpts = function (pk) { var o = Object.assign({}, pk, { challenge: dec(pk.challenge) }); o.allowCredentials = (pk.allowCredentials || []).map(function (c) { return { type: 'public-key', id: dec(c.id) }; }); return o; };
  var createOpts = function (pk) { var o = Object.assign({}, pk, { challenge: dec(pk.challenge), user: Object.assign({}, pk.user, { id: dec(pk.user.id) }) });
    o.excludeCredentials = (pk.excludeCredentials || []).map(function (c) { return { type: 'public-key', id: dec(c.id) }; }); return o; };
  var assertion = function (c) { var a = c.response; return { id: c.id, response: { clientDataJSON: enc(a.clientDataJSON), authenticatorData: enc(a.authenticatorData), signature: enc(a.signature), userHandle: a.userHandle ? enc(a.userHandle) : null } }; };
  var NOPK = 'Sign in with your password, then turn on Face ID in your Profile.';
  function why(e, j) {
    var n = e && e.name;
    if (n === 'NotAllowedError') return 'Face ID was cancelled, or this device has no Face ID sign-in for the desk yet. ' + NOPK;
    if (n === 'InvalidStateError') return 'Face ID is already on for this device.';
    if (n === 'SecurityError') return 'Face ID sign-in does not work on this address. Use aureumdesk.co.uk.';
    if (n === 'NotSupportedError') return 'This device cannot use Face ID or a fingerprint here.';
    if (j && j.code === 'unknown') return 'This Face ID sign-in is no longer on the desk. ' + NOPK;
    if (j && j.code === 'password-changed') return 'Your password changed since Face ID was turned on. Sign in with your password, then turn Face ID on again in your Profile.';
    return null;
  }
  window.MS_PK = { ok: OK, enc: enc, dec: dec, why: why };

  // ---- the sign-in card ----
  var ac = null;
  function signedIn(j, id) { if (j.account && id) mine(j.account.u, id);
    try { localStorage.setItem('ms-acct', JSON.stringify(j.account)); localStorage.removeItem('ms-guest'); } catch (e) {}
    (window.msGateWelcome ? window.msGateWelcome(j.account) : Promise.resolve()).then(function () { location.reload(); }); }
  async function finish(cred) {
    var o = await post(Object.assign({ op: 'login' }, assertion(cred)));
    if (o.r && o.r.ok && o.j.account) { signedIn(o.j, cred.id); return null; }
    if (!o.r) return navigator.onLine === false ? 'You are offline. Connect and try again.' : 'Could not reach the server. Check your connection and try again.';
    if (o.r.status === 429) return o.j.error || 'Too many tries. Wait a few minutes, then try again.';
    if (o.r.status >= 500) return 'Sign-in is unavailable right now. Try again in a minute, or use your password.';
    return why(null, o.j) || 'Face ID sign-in was not accepted. Sign in with your password.';
  }
  // the password field's own suggestion list (conditional mediation): a passkey shows there beside saved passwords
  async function conditional() {
    try { if (!R.dataset.gate || !PKC.isConditionalMediationAvailable || !(await PKC.isConditionalMediationAvailable())) return;
      var o = await post({ op: 'login-options' }); if (!o.r || !o.r.ok) return;
      ac = window.AbortController ? new AbortController() : null;
      var c = await navigator.credentials.get({ publicKey: getOpts(o.j.publicKey), mediation: 'conditional', signal: ac ? ac.signal : undefined });
      if (c) { var m = await finish(c); if (m) { var er = $('ms-gate-err'); if (er) er.textContent = m; } }
    } catch (e) { /* aborted by the button, or nothing chosen */ }
  }
  document.addEventListener('DOMContentLoaded', function () {
    var w = $('ms-gate-pk'), b = $('ms-gate-pkb'), f = $('ms-gate-f'), err = $('ms-gate-err');
    // a password sign-in from this card: the next load may offer Face ID once (a flag, nothing secret)
    if (f) f.addEventListener('submit', function () { try { sessionStorage.setItem('ms-pk-pw', '1'); } catch (e) {} }, true);
    if (!w || !b || !OK) return;
    w.hidden = false;
    b.addEventListener('click', async function () {
      if (b.getAttribute('aria-busy') === 'true') return;
      if (ac) { try { ac.abort(); } catch (e) {} ac = null; }
      err.textContent = ''; b.setAttribute('aria-busy', 'true');
      var msg = null;
      try { var o = await post({ op: 'login-options' });
        if (!o.r || !o.r.ok) msg = o.r && o.r.status === 400 ? 'Face ID sign-in does not work on this address. Use aureumdesk.co.uk.' : 'Sign-in is unavailable right now. Try again in a minute, or use your password.';
        else { var c = await navigator.credentials.get({ publicKey: getOpts(o.j.publicKey) }); msg = c ? await finish(c) : 'Face ID was cancelled. ' + NOPK; }
      } catch (e) { msg = why(e) || 'Face ID sign-in did not work. Sign in with your password.'; }
      b.removeAttribute('aria-busy'); if (msg) err.textContent = msg;
    });
    conditional();
  });

  // ---- the Profile: the switch row, the card of devices, and the one-time offer after a password sign-in ----
  var who = function () { var A = window.MS_ACCT; return A && typeof A.u === 'string' && R.dataset.role !== 'public' ? A.u : null; };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var day = function (iso) { var d = new Date(iso); return isFinite(d) ? d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : ''; };
  var LIST = null;
  function say(t) { var m = $('ms-pf-pk-msg'); if (m) m.textContent = t || ''; }
  function draw() {
    var u = who(), row = $('ms-pf-pkrow'), card = $('ms-pf-pk'), l = $('ms-pf-pk-l'); if (!u || !row || !card) return;
    var here = mine(u), on = !!(LIST && here && LIST.some(function (p) { return p.id === here; }));
    if (LIST && here && !on) { mine(u, null); here = null; }   // removed from another device
    row.setAttribute('aria-checked', String(on)); var s = $('ms-pf-pkrow-s'); if (s) s.textContent = on ? 'On for this device' : LIST && LIST.length ? 'Off here · on for ' + LIST.length + (LIST.length === 1 ? ' other device' : ' other devices') : 'Off';
    var add = $('ms-pf-pk-add'); if (add) add.hidden = on;
    if (!l) return;
    if (!LIST) { l.innerHTML = '<li class="pf-pk-e">Loading…</li>'; return; }
    l.innerHTML = LIST.length ? LIST.map(function (p) { return '<li data-id="' + esc(p.id) + '"><div><b>' + esc(p.name) + (p.id === here ? '<span class="pk-me">This device</span>' : '') + '</b><small>Added ' + esc(day(p.at)) + (p.used ? ' · last used ' + esc(day(p.used)) : ' · not used yet') + '</small></div>'
      + '<button type="button" class="ms-tbtn" data-pk="rename">Rename</button><button type="button" class="ms-tbtn" data-pk="remove">Remove</button></li>'; }).join('')
      : '<li class="pf-pk-e">No device yet. Turn it on here; next time the sign-in card offers Face ID or your fingerprint.</li>';
  }
  async function load() { var o = await fetch(API + 'passkey', { credentials: 'same-origin', cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; });
    if (!o) { if (!LIST) { var rs = $('ms-pf-pkrow-s'); if (rs) rs.textContent = 'Could not be read just now'; var l = $('ms-pf-pk-l'); if (l) l.innerHTML = '<li class="pf-pk-e">The list could not be loaded. Try again later.</li>'; } return; }
    LIST = o.passkeys || []; draw(); }
  async function turnOn() {
    var u = who(); if (!u) return false; say('Waiting for Face ID or your fingerprint…');
    try { var o = await post({ op: 'reg-options' });
      if (!o.r || !o.r.ok) { say(o.j.error || (o.r ? 'Could not start (error ' + o.r.status + ').' : 'The server could not be reached.')); return false; }
      var c = await navigator.credentials.create({ publicKey: createOpts(o.j.publicKey) });
      var r = await post({ op: 'register', id: c.id, response: { clientDataJSON: enc(c.response.clientDataJSON), attestationObject: enc(c.response.attestationObject) } });
      if (!r.r || !r.r.ok) { say(r.j.error || 'Not saved. Try again.'); return false; }
      mine(u, r.j.id); LIST = r.j.passkeys; draw(); say('On. Next time, tap "Use Face ID or fingerprint" on the sign-in card.'); return true;
    } catch (e) { say(e && e.name === 'NotAllowedError' ? 'Cancelled: nothing was turned on.' : why(e) || 'This device could not turn it on.'); return false; }
  }
  async function act(kind, id) {
    var p = (LIST || []).filter(function (x) { return x.id === id; })[0]; if (!p) return;
    if (kind === 'remove') { var yes = window.msConfirm ? await window.msConfirm('Face ID or fingerprint will no longer sign you in on "' + p.name + '". Your password still works.', { title: 'Remove this device?', ok: 'Remove', danger: true }) : true; if (!yes) return; }
    var name = null; if (kind === 'rename') { name = window.msAsk ? await window.msAsk('Device name', p.name, { title: 'Rename this device', max: 40 }) : null; if (name == null) return; }
    var o = await post(kind === 'remove' ? { op: 'remove', id: id } : { op: 'rename', id: id, name: name });
    if (!o.r || !o.r.ok) { say(o.j.error || 'Not saved. Check your connection and try again.'); return; }
    if (kind === 'remove' && mine(who()) === id) mine(who(), null);
    LIST = o.j.passkeys; draw(); say(kind === 'remove' ? 'Removed.' : 'Renamed.');
  }
  function show() {
    var u = who(); if (!u || !OK) return;
    var row = $('ms-pf-pkrow'), card = $('ms-pf-pk');
    if (row) row.hidden = false; if (card) card.hidden = false;
    draw(); load();
  }
  document.addEventListener('DOMContentLoaded', function () {
    var row = $('ms-pf-pkrow'), add = $('ms-pf-pk-add'), l = $('ms-pf-pk-l');
    if (row) row.addEventListener('click', function () { if (row.getAttribute('aria-checked') === 'true') { var id = mine(who()); if (id) act('remove', id); } else turnOn(); });
    if (add) add.addEventListener('click', function () { turnOn(); });
    if (l) l.addEventListener('click', function (e) { var b = e.target.closest('button[data-pk]'), li = b && b.closest('li[data-id]'); if (li) act(b.dataset.pk, li.dataset.id); });
    var onHash = function () { if (/^#profile/.test(location.hash)) show(); };
    addEventListener('hashchange', onHash); onHash();
    offer();
  });
  // once per account and device, right after a password sign-in on a device with Face ID / a fingerprint reader and no passkey here
  async function offer() {
    var u = who(), flag = null; try { flag = sessionStorage.getItem('ms-pk-pw'); sessionStorage.removeItem('ms-pk-pw'); } catch (e) {}
    if (!u || !flag || !OK || mine(u) || R.dataset.gate) return;
    try { if (localStorage.getItem('ms-pk-asked-' + u)) return; } catch (e) { return; }
    try { if (!PKC.isUserVerifyingPlatformAuthenticatorAvailable || !(await PKC.isUserVerifyingPlatformAuthenticatorAvailable())) return; } catch (e) { return; }
    try { localStorage.setItem('ms-pk-asked-' + u, '1'); } catch (e) { return; }
    var d = document.createElement('div'); d.className = 'pk-offer'; d.id = 'ms-pk-offer'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-label', 'Face ID sign-in');
    d.innerHTML = '<p>Turn on Face ID for next time?<small>Sign in with your face or fingerprint. Your password still works.</small></p><button type="button" class="ms-tbtn pri" data-a="on">Turn on</button><button type="button" class="ms-tbtn" data-a="no">Not now</button>';
    document.body.appendChild(d);
    d.addEventListener('click', async function (e) { var b = e.target.closest('button[data-a]'); if (!b) return;
      if (b.dataset.a === 'no') { d.remove(); return; }
      b.disabled = true; var ok = await turnOn(), m = $('ms-pf-pk-msg');
      d.innerHTML = '<p>' + esc(ok ? 'Face ID is on for this device.' : (m && m.textContent) || 'Not turned on. You can do it later in your Profile.') + '</p><button type="button" class="ms-tbtn" data-a="no">Close</button>'; });
  }
})();
