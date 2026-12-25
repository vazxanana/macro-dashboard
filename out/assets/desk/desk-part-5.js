// Desk notifications (owner, 9 Nov: "a notification icon in the corner; when they log in it comes onto the screen; a feature on my
// profile to send a notification to all"). /api/notify; read state per account in this browser (localStorage ms-nt-seen-<u>).
(function () {
  var $ = function (id) { return document.getElementById(id); }, API = /^https?:$/.test(location.protocol) && !/github\.io$/.test(location.hostname) ? '/api/notify' : null;
  var bell = $('nt-bell'); if (!bell || !API) return;
  // a notice may carry a link inside the site (the daily reports, 19 Nov 2026) and a body of several lines
  var body = function (x) { return esc(x.body).replace(/\n/g, '<br>'); };
  var go = function (x) { return x.link && /^\/[\w\-./#?=&]*$/.test(x.link) ? '<a class="nt-go" href="' + esc(x.link) + '">' + (/^\/tester\?replay=[a-z0-9_-]+$/i.test(x.link) ? 'Review the trade chart' : 'Open the reports') + '</a>' : ''; };
  var items = [], pop = null, esc = function (v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var who = function () { var A = window.MS_ACCT; return A && A.u ? A.u : window.MS_WHO === 'owner' ? 'owner' : null; };
  var key = function () { return 'ms-nt-seen-' + who(); }, seen = function () { try { return localStorage.getItem(key()) || ''; } catch (e) { return ''; } };
  var markAll = function () { if (items[0]) try { localStorage.setItem(key(), items[0].at); } catch (e) {} badge(); var c = document.querySelector('.nt-in'); if (c) c.remove(); };   // the card on screen is read too
  var unread = function () { var s = seen(); return items.filter(function (x) { return x.at > s; }); };
  var when = function (iso) { return new Date(iso).toLocaleString([], { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }); };
  function badge() { var n = unread().length; $('nt-n').hidden = !n; $('nt-n').textContent = n > 9 ? '9+' : String(n); bell.setAttribute('aria-label', n ? n + ' new notification' + (n > 1 ? 's' : '') : 'Notifications'); 
    // the installed app's icon shows the same count (19 Nov 2026, owner: "notifications badge"); browsers without the
    // Badging API (and pages that are not installed) simply ignore it
    try { if (navigator.setAppBadge) { if (n) navigator.setAppBadge(n).catch(function () {}); else navigator.clearAppBadge().catch(function () {}); } } catch (e) {} }
  function closePop() { if (pop) { pop.remove(); pop = null; bell.setAttribute('aria-expanded', 'false'); } }
  function openPop() { closePop(); var s = seen(); pop = document.createElement('div'); pop.className = 'nt-pop'; pop.setAttribute('role', 'dialog'); pop.setAttribute('aria-label', 'Notifications');
    pop.innerHTML = '<header><b>Notifications</b>' + (unread().length ? '<button type="button" data-all>Mark all read</button>' : '') + '</header>' + (items.length ? '<ul>' + items.map(function (x) { return '<li class="' + (x.at > s ? 'new' : '') + '"><b>' + esc(x.title) + '</b>' + (x.body ? '<p>' + body(x) + '</p>' : '') + go(x) + '<small>' + esc(when(x.at)) + '</small></li>'; }).join('') + '</ul>' : '<div class="nt-empty">Nothing yet. Messages from the desk show up here.</div>');
    document.body.appendChild(pop); bell.setAttribute('aria-expanded', 'true');
    var all = pop.querySelector('[data-all]'); if (all) all.addEventListener('click', function () { markAll(); openPop(); bell.focus(); }); }
  bell.addEventListener('click', function (e) { e.stopPropagation(); if (pop) closePop(); else openPop(); });
  document.addEventListener('click', function (e) { if (pop && !pop.contains(e.target)) closePop(); });
  document.addEventListener('keydown', function (e) { if (e.key !== 'Escape') return; if (pop) { closePop(); return; } if (document.querySelector('dialog[open]')) return; var c = document.querySelector('.nt-in'); if (c) c.querySelector('[data-ok]').click(); });
  // new ones slide onto the screen, oldest first, one card at a time
  function slideIn() { var u = unread().slice().reverse(); if (!u.length || document.querySelector('.nt-in') || document.documentElement.dataset.gate) return; var x = u[0], c = document.createElement('div');
    c.className = 'nt-in'; c.setAttribute('role', 'alertdialog'); c.setAttribute('aria-label', 'Notification from the desk'); c.setAttribute('aria-live', 'assertive');
    c.innerHTML = '<h3><svg viewBox="0 0 24 24"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/></svg>From the desk' + (u.length > 1 ? ' · 1 of ' + u.length : '') + '</h3><b>' + esc(x.title) + '</b>' + (x.body ? '<p>' + body(x) + '</p>' : '') + go(x) + '<div class="nt-act">' + (u.length > 1 ? '<button type="button" data-skip>Mark all read</button>' : '') + '<button type="button" class="pri" data-ok>' + (u.length > 1 ? 'Next' : 'Got it') + '</button></div>';
    // focus (11 Nov): the card never takes the keyboard from someone typing or from an open dialog (Space or Enter then closed it
    // unread), and the last card hands focus back to where it was instead of dropping it
    var prev = document.activeElement, typing = prev && (/^(INPUT|TEXTAREA|SELECT)$/.test(prev.tagName) || prev.isContentEditable || document.querySelector('dialog[open]'));
    document.body.appendChild(c); requestAnimationFrame(function () { requestAnimationFrame(function () { c.classList.add('on'); }); }); if (!typing) setTimeout(function () { var b = c.querySelector('[data-ok]'); if (b) b.focus(); }, 60);
    var done = function (all) { var had = c.contains(document.activeElement); try { localStorage.setItem(key(), all ? items[0].at : x.at); } catch (e) {} badge(); c.classList.remove('on'); setTimeout(function () { c.remove(); slideIn(); if (had && !document.querySelector('.nt-in')) { var t = prev && prev !== document.body && document.contains(prev) && prev.getClientRects().length ? prev : bell; try { t.focus({ preventScroll: true }); } catch (e) {} } }, 300); };
    c.querySelector('[data-ok]').addEventListener('click', function () { done(false); }); var sk = c.querySelector('[data-skip]'); if (sk) sk.addEventListener('click', function () { done(true); }); }
  var noticeAccount = null, loadSeq = 0;
  function load() { var account = who(), seq = ++loadSeq;
    if (account !== noticeAccount) { noticeAccount = account; items = []; closePop(); var old = document.querySelector('.nt-in'); if (old) old.remove(); badge(); window.msNotices && window.msNotices(items); }
    bell.hidden = !account; if (!account) return;
    fetch(API, { cache: 'no-store', credentials: 'same-origin' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) { if (!j || seq !== loadSeq || account !== who()) return; items = (j.items || []).slice().sort(function (a, b) { return a.at < b.at ? 1 : -1; });
      badge(); if (pop) openPop(); slideIn(); window.msNotices && window.msNotices(items); }).catch(function () {}); }
  window.msNotifyReload = load;
  document.addEventListener('DOMContentLoaded', function () { setTimeout(load, 900); }); setInterval(load, 120000);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) load(); });
  // the owner's profile: send to everyone, list and delete what was sent
  var card = $('ms-pf-nt'); if (!card) return;
  function own() { card.hidden = document.documentElement.dataset.role !== 'owner'; if (card.hidden && reviews) { reviews.open = false; refreshReviews(); } }
  // one answer shape for send and delete: { ok, st, j }; st 0 = no answer at all. Each failure names its reason.
  function post(body) { return fetch(API, { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { return { ok: r.ok, st: r.status, j: j || {} }; }); }).catch(function () { return { ok: false, st: 0, j: {} }; }); }
  function why(x) { return x.st === 401 || x.st === 403 ? 'your owner session has ended. Sign in again, then try once more.' : !x.st ? (navigator.onLine === false ? 'you are offline. Connect and try again.' : 'the server could not be reached. Check your connection and try again.') : x.st >= 500 ? 'the server could not save it (error ' + x.st + '). Try again in a minute.' : (x.j.error || 'error ' + x.st) + '.'; }
  window.msNotices = function (list) { own(); var ul = $('ms-nt-sent'); if (!ul) return; ul.innerHTML = list.slice(0, 20).map(function (x) { return '<li><div><b>' + esc(x.title) + '</b>' + (x.body ? ' ' + esc(x.body.length > 140 ? x.body.slice(0, 140) + '…' : x.body) : '') + '<small>' + esc(when(x.at)) + '</small></div><button type="button" class="ms-tbtn" data-del="' + esc(x.id) + '">Delete</button></li>'; }).join(''); };
  var scope = $('ms-nt-scope'), recipient = $('ms-nt-recipient'), emailBox = $('ms-nt-email');
  function syncAudience() {
    var one = scope.value === 'one';
    $('ms-nt-recipient-label').hidden = !one;
    recipient.disabled = !one; recipient.required = one;
    emailBox.disabled = one; if (one) emailBox.checked = false;
    $('ms-nt-send').textContent = one ? 'Send to one member' : 'Send to everyone';
  }
  scope.addEventListener('change', syncAudience); syncAudience();
  $('ms-nt-f').addEventListener('submit', function (e) { e.preventDefault(); var t = $('ms-nt-title').value.trim(), b = $('ms-nt-body').value.trim(), m = $('ms-nt-msg'), btn = $('ms-nt-send');
    if (!t && !b) { m.textContent = 'Write a title or a message.'; return; } btn.disabled = true; m.textContent = 'Sending…';
    var one = scope.value === 'one';
    var payload = one ? { title: t, body: b, recipient: recipient.value } : { title: t, body: b, email: emailBox.checked };
    post(payload).then(function (x) { btn.disabled = false; if (!x.ok) { m.textContent = 'Not sent: ' + why(x) + ' Your text is kept.'; return; } var em = x.j && x.j.email; m.textContent = (one ? 'Sent to one member in-app.' : 'Sent to everyone.') + (em ? (em.why ? ' Email not sent: ' + em.why + '.' : ' Emailed ' + em.ok + (em.failed ? ' (' + em.failed + ' failed)' : '') + '.') : ''); $('ms-nt-title').value = ''; $('ms-nt-body').value = ''; if (one) { recipient.value = ''; } else { try { localStorage.setItem(key(), x.j.item.at); } catch (e) {} } load(); }); });
  // a delete that failed said nothing, and offline it threw (11 Nov): the reason is shown and the row stays to try again
  $('ms-nt-sent').addEventListener('click', function (e) { var b = e.target.closest('[data-del]'); if (!b) return; window.msConfirm('Delete this notification for everyone?', { title: 'Delete notification', ok: 'Delete', danger: true }).then(function (ok) { if (!ok) return;
    var m = $('ms-nt-msg'), li = b.closest('li'), nx = li && (li.nextElementSibling || li.previousElementSibling), nid = nx && nx.querySelector('[data-del]') ? nx.querySelector('[data-del]').dataset.del : null; b.disabled = true; b.textContent = 'Deleting…';
    post({ remove: b.dataset.del }).then(function (x) { if (!x.ok) { b.disabled = false; b.textContent = 'Delete'; m.textContent = 'Not deleted: ' + why(x); window.msAlert(why(x).replace(/^./, function (c) { return c.toUpperCase(); }) + ' The notification is still there.', { title: 'Not deleted' }); return; }
      m.textContent = 'Deleted for everyone.'; items = items.filter(function (i) { return i.id !== b.dataset.del; }); window.msNotices(items); badge(); var t = (nid && document.querySelector('#ms-nt-sent [data-del="' + nid + '"]')) || $('ms-nt-title'); if (t) t.focus({ preventScroll: true }); load(); }); }); });
  var reviews = $('ms-review-sent'), reviewList = $('ms-review-sent-list'), reviewStatus = $('ms-review-sent-status'), reviewSeq = 0;
  function refreshReviews() {
    var seq = ++reviewSeq;
    if (!reviews.open || document.documentElement.dataset.role !== 'owner') { reviewList.replaceChildren(); reviewStatus.textContent = ''; return; }
    reviewStatus.textContent = 'Loading active reviews…';
    fetch(API + '?handoffs=1', { cache:'no-store', credentials:'same-origin' }).then(function (r) {
      if (!r.ok) throw Error(); return r.json();
    }).then(function (j) {
      if (seq !== reviewSeq || !reviews.open || document.documentElement.dataset.role !== 'owner') return;
      var handoffs = Array.isArray(j.handoffs) ? j.handoffs : [];
      reviewStatus.textContent = handoffs.length ? handoffs.length + ' active private ' + (handoffs.length === 1 ? 'review.' : 'reviews.') : 'No active private chart reviews.';
      reviewList.innerHTML = handoffs.map(function (x) { return '<li><div><b>' + esc(x.title) + '</b><small>To ' + esc(x.recipient) + ' · available until ' + esc(when(x.expiresAt)) + '</small></div><button type="button" class="ms-tbtn" data-revoke="' + esc(x.id) + '" aria-label="Revoke review for ' + esc(x.recipient) + '">Revoke</button></li>'; }).join('');
    }).catch(function () { if (seq === reviewSeq && reviews.open && document.documentElement.dataset.role === 'owner') reviewStatus.textContent = 'Could not load active reviews. Close and reopen to retry.'; });
  }
  reviews.addEventListener('toggle', refreshReviews);
  reviewList.addEventListener('click', async function (e) {
    var button = e.target.closest('button[data-revoke]');
    if (!button || document.documentElement.dataset.role !== 'owner') return;
    if (!await window.msConfirm('Revoke access to this private chart?', {title:'Revoke review',ok:'Revoke',danger:true}) || document.documentElement.dataset.role !== 'owner') return;
    button.disabled = true;
    var receipt = await post({remove:button.dataset.revoke});
    if (document.documentElement.dataset.role !== 'owner') return;
    if (!receipt.ok) { button.disabled = false; reviewStatus.textContent = 'Access was not confirmed revoked: ' + why(receipt); return; }
    await refreshReviews();
    reviews.querySelector('summary').focus();
  });
  document.addEventListener('DOMContentLoaded', own); own();
})();
