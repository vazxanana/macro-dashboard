// Public / admin split (6 Nov): the public page shows trades and chart markups only; the admin view (rule texts, setups, scanner,
// shadow trades, scorecards, reviews) is for signed-in accounts. Sign-in (9 Nov security fix): the password goes to /api/login,
// which checks it on the server and sets an HttpOnly session cookie; the page keeps only non-secret account info (localStorage
// ms-acct: { u, name, role, ict?, ct?, mcp?, perms? }) to draw the right view at once, and /api/me confirms it after load. No
// password hash is in the page any more; the built-in members live on the server (api/_accounts.js).
// MS_USERS: the built-in members' public records (no hashes), filled from /api/users for the owner's Users page only.
window.MS_USERS = {};
window.MS_CDATA = (/^https?:$/.test(location.protocol) && !/github\.io$/.test(location.hostname) ? location.origin + '/cdata/' : 'https://raw.githubusercontent.com/vazxanana/macro-dashboard/council-data/');   // Vercel serves council data from /cdata (private repo); GitHub Pages and local files read GitHub directly
window.MS_API = /^https?:$/.test(location.protocol) && !/github\.io$/.test(location.hostname) ? location.origin + '/api/' : null;   // sign-in and accounts: the Vercel site only
// permission keys: what a member can see or do. Role defaults below; `perms` on a user record overrides key by key.
//   charts, scanner, journal, desks (Mosha), council (every council tab; off = overview only), macro (the
//   Macro desk switch), ct (demo accounts' results, labels only), mcp (ChatGPT connector on the profile), ict: false | 'read' | 'write',
//   mosha: false | 'read' | 'teach' (the Mosha desk alone; 'teach' = may send lessons there). Without a mosha value of its own a
//   member reads the Mosha desk when the other desks are open to them (the same rule as api/mosha.js moshaLevel).
// desk (19 Nov 2026, owner: "The new users will have access to charts chronos and macro only"): Home, Setup and the Council;
// off for every account approved from a sign-up (api/signup.js NEW_PERMS), which then lands on Charts
window.MS_PERM_KEYS = ['charts', 'scanner', 'journal', 'desks', 'council', 'macro', 'ct', 'mcp', 'ict', 'mosha', 'desk', 'obsidian'];   // obsidian (4 Dec 2026): the owner decides per member, off unless turned on
window.MS_PERM_DEFAULTS = { viewer: { charts: false, scanner: false, journal: false, desks: false, council: false, macro: true, ct: false, mcp: false, ict: false, mosha: false, desk: true, obsidian: false },
  reviewer: { charts: true, scanner: true, journal: true, desks: true, council: true, macro: true, ct: false, mcp: false, ict: false, mosha: false, desk: true, obsidian: false } };
window.msPerms = function (R, owner) {
  var E = {}, k, d = window.MS_PERM_DEFAULTS[R && R.role] || window.MS_PERM_DEFAULTS.viewer;
  for (k in d) E[k] = owner ? (k === 'ict' ? 'write' : k === 'mosha' ? 'read' : true) : d[k];   // teaching the Mosha desk is Luxus's alone: the owner reads it
  if (!owner && R) { if (R.ict) E.ict = R.ict === 'read' ? 'read' : 'write'; if (R.ct) E.ct = true; if (R.mcp) E.mcp = true;
    var P = R.perms || {}; for (k in P) if (window.MS_PERM_KEYS.indexOf(k) >= 0 && k !== 'mosha') E[k] = k === 'ict' ? (P[k] === 'read' || P[k] === 'write' ? P[k] : P[k] === true ? 'write' : false) : !!P[k];
    var m = P.mosha === false || P.mosha === 'read' || P.mosha === 'teach' ? P.mosha : R.mosha === 'teach' || R.mosha === 'read' ? R.mosha : null;
    E.mosha = m != null ? (m === 'teach' && R.u !== 'luxus' ? 'read' : m) : E.desks ? 'read' : false; }
  return E;
};
window.msMergeUsers = function (remote) { var m = {}, k; for (k in window.MS_USERS) m[k] = window.MS_USERS[k]; var r = (remote && remote.users) || {}; for (k in r) m[k] = r[k]; for (k in m) if (m[k] && m[k].disabled) delete m[k]; return m; };
// the account list lives in a private Blob store behind /api/users (7 Nov); since 9 Nov it answers signed-in accounts only and
// never carries password hashes (the owner gets every member, a member only their own record)
window.MS_USERS_API = window.MS_API ? window.MS_API + 'users' : null;
// "Last seen" on the Users page (20 Nov 2026): the server's presence/seen.json through GET /api/users (owner only). Pure.
window.msSeenText = function (seen, k, now) {
  if (seen === null) return 'Last seen: could not be read';
  if (!seen || typeof seen !== 'object') return '';
  var t = Date.parse(seen[k]); if (!isFinite(t)) return 'Not seen since 20 Nov 2026';
  var m = Math.max(0, Math.round(((now || Date.now()) - t) / 60000));
  var ago = m < 5 ? 'online now' : m < 60 ? m + ' min ago' : m < 1440 ? Math.round(m / 60) + ' h ago' : Math.round(m / 1440) + ' days ago';
  var d = new Date(t), when = d.toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  return m < 5 ? 'Online now' : 'Last seen ' + ago + ' (' + when + ')';
};
window.msFetchUsers = function () {
  if (!window.MS_USERS_API) return Promise.resolve(null);
  return fetch(window.MS_USERS_API, { cache: 'no-store', credentials: 'same-origin' }).then(function (r) { return r.ok ? r.json() : null; })
    .then(function (j) { if (j && j.builtins) window.MS_USERS = j.builtins; return j; }).catch(function () { return null; });
};
(function () {
  // old hash-as-token sign-ins (before 9 Nov) are ignored and cleared: everyone signs in once again
  try { ['ms-admin', 'ms-user', 'ms-user-rec'].forEach(function (k) { localStorage.removeItem(k); }); } catch (e) {}
  var A = null; try { A = JSON.parse(localStorage.getItem('ms-acct') || 'null'); } catch (e) {}
  if (!window.MS_API || !A || typeof A !== 'object' || typeof A.u !== 'string') A = null;
  window.MS_ACCT = A;   // drawing only: every data call is checked on the server against the session cookie
  var owner = !!A && A.u === 'owner' && A.role === 'owner', R = A && !owner && (A.role === 'viewer' || A.role === 'reviewer') ? A : null;
  if (A && !owner && !R) window.MS_ACCT = A = null;
  document.documentElement.dataset.mode = owner || R ? 'admin' : 'public';
  document.documentElement.dataset.role = owner ? 'owner' : R ? R.role : 'public';
  window.MS_WHO = owner ? 'owner' : R ? R.name : null;
  // Per-member permissions (owner, 8 Nov: "select on members what they can and can't do or see"): role defaults, then the
  // member's own `perms` from the user list. The page gates on html[data-deny~="key"]; existing ict / ct flags follow.
  var E = window.msPerms(R, owner); window.MS_PERMS = E;
  document.documentElement.dataset.deny = window.MS_PERM_KEYS.filter(function (k) { return !E[k]; }).join(' ');
  window.MS_OBS_WAIT = !!(owner || R) && !!E.obsidian;   // Home's figures are Obsidian's for this account: no answer until they are read (#ms-obs-js)
  document.documentElement.dataset.allow = window.MS_PERM_KEYS.filter(function (k) { return E[k]; }).join(' ');
  if (E.ict) document.documentElement.dataset.ict = '1';   // ICT desk access (a separate edge, owner 6 Nov)
  if (!owner && E.ict === 'read') document.documentElement.dataset.ictRo = '1';   // read-only desk (Orlando)
  if (E.ct) document.documentElement.dataset.ct = owner ? 'owner' : '1';   // the demo accounts' results on the profile; non-owners see edge labels, never account numbers (8 Nov)
  if (E.mcp) document.documentElement.dataset.mcp = '1';
  if (E.mosha) document.documentElement.dataset.mosha = E.mosha;   // the Mosha desk is open to this account ('teach' = may send lessons)
  // owner, 18 Nov 2026: a member whose home is the Macro desk (the "macro" account) lands there, once per browser tab, so the
  // Desk switch still opens the Desk afterwards; a link to a view (#…) is never redirected; no redirect when storage is unavailable
  if (R && R.home === 'macro' && E.macro && !location.hash) { try { if (!sessionStorage.getItem('ms-landed')) { sessionStorage.setItem('ms-landed', '1'); location.replace('/macro-desk'); } } catch (e) {} }
  var guest = null; try { guest = localStorage.getItem('ms-guest'); } catch (e) {}
  // Charts Pro's "Sign in" (5 Dec 2026): /?signin=pro opens the sign-in card even after "Continue as guest", and once signed in
  // (the card reloads the page) the member goes back to Charts Pro
  var toPro = /[?&]signin=pro\b/.test(location.search); if (toPro && (owner || R)) { location.replace('/pro'); return; } if (toPro) guest = null;
  // the Markets page's "Sign in" (10 Dec 2026): the same, back to /markets
  var toMk = /[?&]signin=markets\b/.test(location.search); if (toMk && (owner || R)) { location.replace('/markets'); return; } if (toMk) guest = null;
  // the closed pages' "Sign in" (23 Dec 2026): the same, back to the page that asked; a fixed list, never an address from the link
  var toPg = { macro: '/macro-desk', chronos: '/backtest', live: '/live', morning: '/morning', studio: '/studio' + ((/[?&]room=([A-Za-z0-9]{6})(?:&|$)/.exec(location.search) || [])[1] || '').replace(/^(?=.)/, '?room=') }[(/[?&]signin=(macro|chronos|live|morning|studio)\b/.exec(location.search) || [])[1]]; if (toPg && (owner || R)) { location.replace(toPg); return; } if (toPg) guest = null;
  if (!owner && !R && !guest) document.documentElement.dataset.gate = '1'; if (guest && !owner && !R) document.documentElement.dataset.guest = '1'; })();
/* ms-data:start */
// Council data, one request per file (11 Nov 2026, desk load pass). Every reader of council-data on this page asks through
// window.msData, so a file is downloaded once per load however many scripts want it (the sign-in card, the council, the ICT
// desk, the scoreboard and the week report each used their own fetch and their own cache-buster):
//   msData.text(file, { fresh })  -> Promise<string | null>      msData.json(file, { fresh }) -> Promise<value | null>
// A request in flight is always shared. A finished one is reused for `fresh` ms (default 45 s; ict/replay.json, written once a
// day and 2 MB, 10 minutes), then asked for again: the readers' own timers (1 to 10 minutes) therefore still get new data on
// every tick. { fresh: 0 } always asks again. A failed read is never reused; it hands back the last copy this page read (null if none). Each json() caller gets its own parsed copy, so one
// reader cannot change what another sees. The text is dropped from memory once it can no longer be reused.
// Guests: a visitor who is not signed in is only ever asked the files in GUEST (GUEST_OK in api/data.js); anything else answers
// null here without a request, whoever calls. tests/desk-load.test.mjs runs this block with a fake fetch and clock.
// Revalidation (18 Nov 2026): /cdata answers conditional requests (api/data.js, strong ETag per variant), so the last ETag and text
// of each file stay in memory (V) and a later read sends If-None-Match: a 304 hands the same text back with no body downloaded.
// Only for the site's own /cdata (a header to another origin would need a preflight), and only for the same variant (the member
// mark is part of the key, so a visitor's copy is never reused for a member or the other way round).
window.msDataMake = function (W, clock) {
  var E = {}, V = {}, FRESH = 45e3, LONG = { 'ict/replay.json': 10 * 60e3 }, now = clock || Date.now;
  var GUEST = ['trades.json', 'snapshot.json', 'ict/replay.json', 'research/replay-2w.json', 'research.json', 'mt5/signals.csv'];
  function allowed(f) { return !(W.MS_API && W.document.documentElement.dataset.mode !== 'admin') || GUEST.indexOf(f) >= 0; }
  // a signed-in member asks under his own address (&m=1): the server cuts the guest files for visitors (api/_guestcut.js) and its
  // shared cache keeps the visitors' copy, which a member must never be handed; an answer to a marked address is never cached
  function member() { return !!W.MS_API && W.document.documentElement.dataset.mode === 'admin'; }
  function text(f, o) {
    if (typeof f !== 'string' || !f || !allowed(f)) return Promise.resolve(null);
    var keep = LONG[f] || FRESH, fresh = o && o.fresh != null ? Math.min(+o.fresh || 0, keep) : keep, e = E[f];
    if (e && (e.done == null || (e.ok && now() - e.done < fresh))) return e.p;
    e = E[f] = { done: null, ok: false, p: null };
    var mk = (member() ? 'm|' : 'g|') + f, v = V[mk], own = /^\//.test(W.MS_CDATA || '') || !!(W.location && W.location.origin && String(W.MS_CDATA).indexOf(W.location.origin + '/') === 0), init = { cache: 'no-store' };
    if (own && v && v.tag) init.headers = { 'If-None-Match': v.tag };
    e.p = W.fetch(W.MS_CDATA + f + '?v=' + Math.floor(now() / 60000) + (member() ? '&m=1' : ''), init).then(function (r) {
      if (r.status === 304) { e.ok = !!v; return v ? v.t : null; }
      if (!r.ok) { if (r.status < 500) { delete V[mk]; return null; } throw 0; }   // not there or not allowed: gone for good; a server fault is a failed read
      return r.text().then(function (t) { var tag = own && r.headers && r.headers.get && r.headers.get('ETag'); V[mk] = { tag: tag || '', t: t }; e.ok = true; return t; });
    }).catch(function () { return v ? v.t : null; })   // 23 Dec 2026: the last copy read stands in for a read that failed, and the next reader asks again
      .then(function (t) { e.done = now(); W.setTimeout(function () { if (E[f] === e) delete E[f]; }, keep); return t; });
    return e.p;
  }
  function json(f, o) { return text(f, o).then(function (t) { if (t == null) return null; try { return JSON.parse(t); } catch (x) { return null; } }); }
  return { text: text, json: json, allowed: allowed, warm: function (list) { list.forEach(function (f) { text(f); }); }, GUEST: GUEST };
};
/* ms-data:end */
window.msData = window.msDataMake(window);
// 23 Dec 2026: the session hours in UTC on date d, from each city's own clock (Tokyo 09-18, London 08-17, New York 08-17), so summer time moves them; week = the UTC hour the forex week
// ends on Friday and starts on Sunday (17:00 New York). The sign-in card, Home's clock line and its dial each had fixed hours of their own.
window.msSess = function (d) {
  var off = function (z) { var p = {}; new Intl.DateTimeFormat('en-GB', { timeZone: z, year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' }).formatToParts(d).forEach(function (x) { p[x.type] = +x.value; });
    return Math.round((Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) - Math.floor(d / 6e4) * 6e4) / 36e5); };
  var of = function (z, a, b) { var o = off(z); return [(a - o + 24) % 24, (b - o + 24) % 24]; }, ny = of('America/New_York', 8, 17);
  return { Asia: of('Asia/Tokyo', 9, 18), London: of('Europe/London', 8, 17), 'New York': ny, week: ny[1] };
};
// 23 Dec 2026: the two days forex and gold do not trade: the trading day runs from 17:00 to 17:00 New York, so each starts the evening before (tests/session-hours.test.mjs)
window.msShut = function (d) { var p = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', month: 'numeric', day: 'numeric' }).format(+d + 252e5); return p === '12/25' ? 'Christmas Day' : p === '1/1' ? 'New Year’s Day' : ''; };
// First-load sign-in card (html[data-gate] set above): leaving it always reloads the page (a sign-in, "Continue as guest", or
// /api/me finding a session), so the app under it sleeps: no candles, quotes, streams, scans or council panes until it is gone.
// msBootGate is a promise while that card is up (null otherwise, and null again if the card ever closes without a reload).
window.msBootGate = (function () { var R = document.documentElement; if (!R.dataset.gate || !window.MutationObserver) return null;
  return new Promise(function (ok) { var mo = new MutationObserver(function () { if (!R.dataset.gate) { mo.disconnect(); window.msBootGate = null; ok(); } }); mo.observe(R, { attributes: true, attributeFilter: ['data-gate'] }); }); })();
// signing out forgets the cTrader view-only session (and account choice) kept in this browser, so the next person on a shared
// device cannot open someone's broker account with it (security review, 7 Nov)
window.msForgetCt = function () {
  try { for (var i = localStorage.length - 1; i >= 0; i--) { var k = localStorage.key(i); if (k && /^ms-ct-(sess|acc)-/.test(k)) localStorage.removeItem(k); } } catch (e) {}
};
// sign out (9 Nov): the server clears the session cookie; this browser forgets the account info and the cTrader session
window.msSignOut = function () { try { if (navigator.clearAppBadge) navigator.clearAppBadge().catch(function () {}); } catch (e) {}
  try { localStorage.removeItem('ms-acct'); localStorage.removeItem('ms-guest'); sessionStorage.removeItem('ms-own-pw'); } catch (e) {}
  window.msForgetCt();
  var done = function () { location.hash = '#home'; location.reload(); };
  if (window.MS_API) fetch(window.MS_API + 'logout', { method: 'POST', credentials: 'same-origin' }).then(done, done); else done();
};
// sign out asked by another page (5 Dec 2026: Charts Pro's account menu links to /?signout=1; that page itself only reads): the
// address loses the flag first, so the reload that follows cannot sign out again
if (/[?&]signout=1\b/.test(location.search)) { try { history.replaceState(null, '', location.pathname + '#home'); } catch (e) {} window.msSignOut(); }
document.addEventListener('DOMContentLoaded', function () { var pub = document.documentElement.dataset.mode !== 'admin', a = document.getElementById('ms-admin-link'), w = document.getElementById('ms-who');
  if (w && window.MS_WHO) w.textContent = window.MS_WHO === 'owner' ? 'admin' : document.documentElement.dataset.role === 'viewer' ? `${window.MS_WHO} (viewer: read-only)` : `${window.MS_WHO} (reviewer: read-only, loss reviews)`; if (!a) return;
  a.textContent = pub ? 'Log in' : `Log out${window.MS_WHO && window.MS_WHO !== 'owner' ? ` (${window.MS_WHO})` : ''}`;
  a.addEventListener('click', function (ev) { ev.preventDefault();
    if (!pub) { window.msSignOut(); return; }
    msGate(true); }); });
// /api/me after load (9 Nov): the server's word on who this is (removed, disabled or a changed password -> signed out; a new
// role or new perms -> redrawn). The page reloads only when the answer differs from the cached account info and was saved.
// the address the visitor came with: before this answer the router may show the guest view (#guest); a session that turns out to
// be signed in reloads on the address it asked for (site pass, 5 Dec 2026: a link to #ict landed on Home)
var MS_HASH0 = location.hash;
document.addEventListener('DOMContentLoaded', function () {
  if (!window.MS_API) return;
  fetch(window.MS_API + 'me', { cache: 'no-store', credentials: 'same-origin' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
    if (!j) return;   // offline, or the user list is unreadable (503): keep the view; the server still checks every data call
    var A = j.account || null, cur = window.MS_ACCT || null;
    var sig = function (x) { return x ? JSON.stringify([x.u, x.role, x.name, x.ict || false, x.ct || false, x.mcp || false, x.perms || null, x.mosha || false, x.home || false]) : 'null'; };
    if (sig(A) === sig(cur)) return;
    var want = A ? JSON.stringify(A) : null, got;
    try { if (A) { localStorage.setItem('ms-acct', want); localStorage.removeItem('ms-guest'); } else localStorage.removeItem('ms-acct'); } catch (e) {}
    try { got = localStorage.getItem('ms-acct'); } catch (e) { got = undefined; }
    if (!A) window.msForgetCt();
    if (got === want) { if (A && MS_HASH0 && MS_HASH0 !== '#guest' && /^#(guest|home)?$/.test(location.hash)) { try { history.replaceState(null, '', location.pathname + location.search + MS_HASH0); } catch (e) {} } location.reload(); }
  }).catch(function () {});
});
// Sign-in card (6 Nov): first screen for anyone not signed in; "Continue as guest" opens the public view and is remembered
function msGate(show) {
  var g = document.getElementById('ms-gate'); if (!g) return;
  if (show) { if (!document.documentElement.dataset.gate) msGate.from = document.activeElement; document.documentElement.dataset.gate = '1'; if (window.msGateRefresh) window.msGateRefresh(); setTimeout(function () { var u = document.getElementById('ms-gate-p'); if (u) u.focus(); }, 30); }
  else delete document.documentElement.dataset.gate;
  msGateInert();
  // closing (a guest's × or Escape) hands the keyboard back to the button that opened the card (11 Nov: focus fell to the page top)
  if (!show) { var b = msGate.from; msGate.from = null; if (b && b.focus && document.contains(b)) try { b.focus({ preventScroll: true }); } catch (e) {} }
}
// While the card is up the page behind it is inert (11 Nov 2026): the card says aria-modal, but Tab walked on to "Skip to content"
// behind it and a screen reader could read the covered page. The card is a direct child of the body element, so its siblings are what is covered.
function msGateInert() { var on = !!document.documentElement.dataset.gate; ['.skip', '#ms-live'].forEach(function (q) { var e = document.querySelector('body > ' + q); if (e) e.inert = on; }); }
document.addEventListener('DOMContentLoaded', function () {
  var f = document.getElementById('ms-gate-f'), err = document.getElementById('ms-gate-err'), gb = document.getElementById('ms-gate-guest'), x = document.getElementById('ms-gate-x');
  if (document.documentElement.dataset.gate) setTimeout(function () { var i = document.getElementById('ms-gate-u'), u = document.getElementById('ms-gate-p'); if (i && !i.value) i.focus(); else if (u) u.focus(); }, 30);
  msGateInert();
  // sign-in states (9 Nov 2026 polish): Enter submits; the button holds its size while it waits (aria-busy, finite spinner); every
  // failure says why (empty, wrong password, too many tries, server down, offline, timeout) and leaves the field ready to retype
  var inp = document.getElementById('ms-gate-p'), eye = document.getElementById('ms-gate-eye'), card = document.querySelector('.gate-card');
  var showPw = function (on) { if (!inp || !eye) return; inp.type = on ? 'text' : 'password'; eye.setAttribute('aria-pressed', String(on)); eye.setAttribute('aria-label', on ? 'Hide password' : 'Show password'); eye.classList.toggle('on', on); };
  if (eye) eye.addEventListener('click', function () { var pos = inp.selectionStart; showPw(inp.type === 'password'); inp.focus(); try { inp.setSelectionRange(pos, pos); } catch (e) {} });
  var idIn = document.getElementById('ms-gate-u');
  var fail = function (msg, shake, el) { el = el || inp; err.textContent = msg; el.setAttribute('aria-invalid', 'true'); if (shake && card) { card.classList.remove('shake'); void card.offsetWidth; card.classList.add('shake'); } el.focus(); el.select(); };
  if (inp) inp.addEventListener('input', function () { inp.removeAttribute('aria-invalid'); if (err.textContent) err.textContent = ''; });
  if (idIn) idIn.addEventListener('input', function () { idIn.removeAttribute('aria-invalid'); if (err.textContent) err.textContent = ''; });
  if (f) f.addEventListener('submit', async function (ev) { ev.preventDefault();
    var pw = inp.value || '', btn = document.getElementById('ms-gate-go'), lab = btn.querySelector('.gate-go-t') || btn;
    if (btn.getAttribute('aria-busy') === 'true') return;
    var uid = idIn ? idIn.value.trim() : '';
    err.textContent = ''; if (idIn && !uid) { fail('Type your username or email first.', false, idIn); return; } if (!pw) { fail('Type your password first.'); return; }
    if (!window.MS_API) { fail('This copy of the page cannot check passwords: sign in on aureumdesk.co.uk.'); return; }
    btn.setAttribute('aria-busy', 'true'); btn.disabled = true; inp.readOnly = true; if (idIn) idIn.readOnly = true; lab.textContent = 'Signing in…';
    // the password goes to the server once (9 Nov); it answers with the account and an HttpOnly session cookie
    var r = null, j = {}, timedOut = false, ac = window.AbortController ? new AbortController() : null, tm = setTimeout(function () { timedOut = true; if (ac) ac.abort(); }, 15000);
    try { r = await fetch(window.MS_API + 'login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'same-origin', cache: 'no-store', body: JSON.stringify(uid ? { id: uid, password: pw } : { password: pw }), signal: ac ? ac.signal : undefined }); j = await r.json().catch(function () { return {}; }); } catch (e) {}
    clearTimeout(tm);
    if (r && r.ok && j && j.account) { window.msTrack && msTrack('Sign in', { result: 'ok' }); lab.textContent = 'Signed in · opening the desk…'; showPw(false);
      try { localStorage.setItem('ms-acct', JSON.stringify(j.account)); localStorage.removeItem('ms-guest'); } catch (e) {}
      (window.msGateWelcome ? window.msGateWelcome(j.account) : Promise.resolve()).then(function () { location.reload(); }); return; }
    btn.removeAttribute('aria-busy'); btn.disabled = false; inp.readOnly = false; if (idIn) idIn.readOnly = false; lab.textContent = 'Sign in';
    if (!r) { fail(timedOut ? 'The server took too long to answer. Try again.' : navigator.onLine === false ? 'You are offline. Connect and try again.' : 'Could not reach the server. Check your connection and try again.'); return; }
    if (r.status === 429) { fail((j && j.error) || 'Too many tries. Wait a few minutes, then try again.')   /* api/_guard.js */; return; }
    if (r.status >= 500) { fail('Sign-in is unavailable right now (the server could not check accounts). Try again in a minute.'); return; }
    var capsEl = document.getElementById('ms-gate-caps'), capsOn = !!capsEl && !capsEl.hidden;   // the likeliest reason is said in the error itself (the hint and the error share one row)
    window.msTrack && msTrack('Sign in', { result: 'wrong' }); fail(capsOn ? 'Those details were not accepted. Caps Lock is on: turn it off and try again.' : (uid ? 'That email or username and password do not match. Check them and try again.' : 'Password not accepted. Add your email or username above and try again.'), true); });
  if (gb) gb.addEventListener('click', function () { window.msTrack && msTrack('Guest'); var was = document.documentElement.dataset.mode === 'public' && localStorage.getItem('ms-guest'); try { localStorage.setItem('ms-guest', '1'); } catch (e) {} if (was) msGate(false); else location.reload(); });
  if (x) x.addEventListener('click', function () { msGate(false); });
  document.addEventListener('keydown', function (ev) { var guest = null; try { guest = localStorage.getItem('ms-guest'); } catch (e) {} if (ev.key === 'Escape' && document.documentElement.dataset.gate && guest) msGate(false); });
});

// ─── Account area (6 Nov): oval photo + time-of-day greeting; each person can set their own photo and display name ───
(function () {
  const who = window.MS_WHO || 'guest', key = (k) => `ms-${k}-${String(who).toLowerCase()}`;
  const get = (k) => { try { return localStorage.getItem(key(k)); } catch (e) { return null; } }, put = (k, v) => { try { v == null ? localStorage.removeItem(key(k)) : localStorage.setItem(key(k), v); } catch (e) { alert('This browser could not save it (storage full or blocked).'); } };
  const defName = who === 'guest' ? 'Guest' : who === 'owner' ? 'Admin' : who;
  const role = who === 'guest' ? 'Guest · public view' : who === 'owner' ? 'Owner · full access' : document.documentElement.dataset.role === 'viewer' ? 'Viewer · Home and open trades' : 'Reviewer · read-only, loss reviews';
  // default portrait (graphite look, 17 Nov 2026): a silver bust for named users, a steel-grey one for guests
  const hue = who === 'guest' ? 215 : 216;   // a silver monogram for named users, a steel-grey silhouette for guests (no warm tint)
  const svg = (id) => `<svg viewBox="0 0 40 46" aria-hidden="true"><defs><linearGradient id="avb${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="hsl(${hue} 10% 70%)"/><stop offset="1" stop-color="hsl(${hue} 8% 34%)"/></linearGradient><linearGradient id="avf${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".95"/><stop offset="1" stop-color="#fff" stop-opacity=".7"/></linearGradient></defs><rect width="40" height="46" fill="url(#avb${id})"/>${who === 'guest' ? `<circle cx="20" cy="17.5" r="7.5" fill="url(#avf${id})"/><path d="M5 46c1.5-9 7.5-14 15-14s13.5 5 15 14z" fill="url(#avf${id})"/>` : `<ellipse cx="20" cy="23" rx="15" ry="17.5" fill="none" stroke="#fff" stroke-opacity=".28" stroke-width=".8"/><text x="20" y="30.5" text-anchor="middle" font-family="Inter, system-ui, sans-serif" font-size="19" font-weight="650" fill="url(#avf${id})">${esc1((get('name') || defName).trim().charAt(0).toUpperCase())}</text>`}</svg>`;
  function esc1(c) { return c.replace(/[&<>"']/g, ''); }
  const greet = () => { const h = new Date().getHours(); return h < 5 ? 'Good night' : h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : h < 22 ? 'Good evening' : 'Good night'; };
  const $ = (id) => document.getElementById(id);
  // the photo and name also live on the server (/api/profile, 8 Nov: they reset because localStorage is per browser: Safari and
  // the home-screen app keep separate copies, and Safari wipes it after a week). Local storage stays as the fast cache.
  const API = /^https?:$/.test(location.protocol) && !/github\.io$/.test(location.hostname) ? location.origin + '/api/profile' : null;
  const acct = () => who !== 'guest' && !!window.MS_ACCT;   // the session cookie says who (9 Nov); the server reads and writes only that account's record
  // A save the server did not take (11 Nov): it used to fail without a word, and the next visit then put the server's old photo
  // or name back. Now the change waits in `pend` (this browser) and goes up again on the next load, and a save the member asked
  // for (`what`) says why it failed and offers to try again.
  const pend = (v) => { try { if (v === undefined) return JSON.parse(localStorage.getItem(key('pfpend')) || 'null'); if (v && Object.keys(v).length) localStorage.setItem(key('pfpend'), JSON.stringify(v)); else localStorage.removeItem(key('pfpend')); } catch (e) {} return null; };
  const whyNot = (st) => (st === 401 || st === 403 ? 'your session has ended. Sign in again, then press Try again.' : !st ? (navigator.onLine === false ? 'you are offline.' : 'the server could not be reached.') : st === 400 ? 'the server did not accept it.' : `the server could not save it (error ${st}).`);
  async function pushProfile(fields, what) { if (!API || !acct()) return true;
    let st = 0; try { const r = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'same-origin', body: JSON.stringify(fields) }); st = r.status; } catch (e) {}
    const left = { ...(pend() || {}) };
    if (st >= 200 && st < 300) { Object.keys(fields).forEach((k) => delete left[k]); pend(left); return true; }
    if (st !== 400) pend({ ...left, ...fields });   // a refused value is not sent again
    if (!what || !window.msConfirm) return false;
    return (await window.msConfirm(`Your ${what} is changed on this device only: ${whyNot(st)}${st === 400 ? '' : ' It is kept here and sent again the next time you open the desk.'}`, { title: 'Not saved on the server yet', ok: 'Try again' })) ? pushProfile(fields, what) : false; }
  window.msProfilePending = () => pend();
  function pullProfile() { if (!API || !acct()) return;
    fetch(API, { cache: 'no-store', credentials: 'same-origin' }).then((r) => (r.ok ? r.json() : null)).then((srv) => { if (!srv) return;
      let changed = false; const lp = get('photo'), ln = get('name'), wait = pend() || {};
      if (Object.keys(wait).length) pushProfile(wait);   // what an earlier visit could not save goes up first and wins over the server's copy
      if (!('photo' in wait) && srv.photo && srv.photo !== lp) { try { localStorage.setItem(key('photo'), srv.photo); } catch (e) {} changed = true; }
      if (!('name' in wait) && srv.name && srv.name !== ln) { try { localStorage.setItem(key('name'), srv.name); } catch (e) {} changed = true; }
      // first visit after the change: a photo or name that only this browser had goes up to the server once
      const up = {}; if (!srv.photo && lp && !('photo' in wait)) up.photo = lp; if (!srv.name && ln && !('name' in wait)) up.name = ln; if (Object.keys(up).length) pushProfile(up);
      if (changed) { paint(); if ($('v-profile') && !$('v-profile').hidden && window.msProfile) window.msProfile(); } }).catch(() => {}); }
  function paint() {
    // Security pass (10 Dec 2026): the photo goes into an <img> only as a JPEG / PNG / WebP data address (the server takes no other;
    // this browser's copy is checked too, as it is written into markup)
    const ph0 = get('photo'), photo = typeof ph0 === 'string' && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(ph0) ? ph0 : null, name = get('name') || defName;
    ['ms-me-av', 'ms-me-av2'].forEach((id, n) => { const el = $(id); if (el) el.innerHTML = photo ? `<img src="${photo}" alt="">` : svg(n); });
    if ($('ms-me-greet')) $('ms-me-greet').textContent = greet();
    if ($('ms-me-name')) $('ms-me-name').textContent = name;
    if ($('ms-me-name2')) $('ms-me-name2').textContent = name;
    if ($('ms-me-role')) $('ms-me-role').textContent = role;
    if ($('ms-me-rmphoto')) $('ms-me-rmphoto').hidden = !photo;
    if ($('ms-me-out')) $('ms-me-out').textContent = who === 'guest' ? 'Log in' : 'Log out';
    const sm = document.querySelector('#ms-me > summary'); if (sm) sm.setAttribute('aria-label', `${greet()}, ${name}. Account menu`);
    // the Profile card shows the same photo and name: it used to copy them 400 ms after the button press, before the member had chosen
    if ($('ms-pf-av') && $('ms-me-av2')) $('ms-pf-av').innerHTML = $('ms-me-av2').innerHTML; if ($('ms-pf-name') && who !== 'guest') $('ms-pf-name').textContent = name;
    if ($('ms-pf-av')) $('ms-pf-av').innerHTML = $('ms-pf-av').innerHTML.replace(/(id="|url\(#)av/g, '$1pfav');   // its own gradient ids: a copy pointing at the hidden menu's drew an empty circle (17 Nov 2026)
  }
  document.addEventListener('DOMContentLoaded', () => {
    paint(); setInterval(paint, 60e3); pullProfile();
    const me = $('ms-me'); if (!me) return;
    me.addEventListener('toggle', () => { if (!me.open) return; const t = $('h-today') && $('h-today').innerText.trim() ? $('h-today') : $('g-today'); const fl = window.FLOAT;
      const pub = who === 'guest', tv = fl ? (pub ? fl.liveTot || 0 : fl.tot) : 0;
      $('ms-me-today').innerHTML = fl ? `<span>Open now</span><b>${fl.open}${fl.sh && !pub ? ` <small>+ ${fl.sh} shadow</small>` : ''}</b><span>Floating</span><b class="${tv >= 0 ? 'pos' : 'neg'}">${tv >= 0 ? '+' : '−'}${Math.abs(tv).toFixed(2)}R</b>` : ''; });
    document.addEventListener('click', (ev) => { if (me.open && !me.contains(ev.target)) me.open = false; });
    document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape' && me.open) { me.open = false; me.querySelector('summary').focus(); } });
    if (document.documentElement.dataset.role === 'viewer') ['ms-me-photo', 'ms-me-rmphoto', 'ms-me-rename'].forEach((id) => { const b = $(id); if (b) b.remove(); });
    if (!$('ms-me-photo')) { $('ms-me-out').addEventListener('click', () => { me.open = false; const a = $('ms-admin-link'); if (a) a.click(); }); return; }
    $('ms-me-photo').addEventListener('click', () => $('ms-me-file').click());
    $('ms-me-file').addEventListener('change', () => {
      const f = $('ms-me-file').files[0]; if (!f) return;
      const img = new Image(), url = URL.createObjectURL(f);
      img.onload = () => { const W = 160, H = 184, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
        const sc = Math.max(W / img.width, H / img.height), w = img.width * sc, h = img.height * sc; g.drawImage(img, (W - w) / 2, (H - h) / 2, w, h);
        const du = c.toDataURL('image/jpeg', 0.86); put('photo', du); pushProfile({ photo: du }, 'photo'); URL.revokeObjectURL(url); $('ms-me-file').value = ''; paint(); };
      img.onerror = () => { alert("That file isn't a picture this browser can read. Choose a JPEG or PNG."); URL.revokeObjectURL(url); $('ms-me-file').value = ''; };   // cleared, or choosing the same file again did nothing
      img.src = url;
    });
    $('ms-me-rmphoto').addEventListener('click', () => { put('photo', null); pushProfile({ photo: null }, 'photo'); paint(); });
    $('ms-me-rename').addEventListener('click', async () => { const n = await msAsk('Display name', get('name') || defName, { title: 'Your display name', ok: 'Save', max: 24, placeholder: 'How the desk greets you' }); if (n === null) return; const v = n.trim().slice(0, 24) || null; put('name', v); pushProfile({ name: v }, 'display name'); paint(); });
    $('ms-me-out').addEventListener('click', () => { me.open = false; const a = $('ms-admin-link'); if (a) a.click(); });
  });
})();
