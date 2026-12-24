// Notifications on this device (24 Dec 2026; the server side: api/push.js, api/_push.js). On the Desk it draws the Profile card
// (#ms-pf-push); on the Markets page it keeps the account's copy of the price alerts, so they also reach a phone. Off until the member turns it on.
(function () {
  'use strict';
  var D = document, LS = localStorage, ls = function (k, v) { try { if (v === undefined) return LS.getItem(k); if (v === null) LS.removeItem(k); else LS.setItem(k, v); } catch (e) { return null; } };
  var acct = function () { try { return JSON.parse(ls('ms-acct') || 'null'); } catch (e) { return null; } };
  var has = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window && window.isSecureContext;
  var ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1), app = (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
  var types = function () { try { return Object.assign({ alerts: true, trades: true, news: 'us' }, JSON.parse(ls('mxPushTypes') || '{}')); } catch (e) { return { alerts: true, trades: true, news: 'us' }; } };
  function api(body) { return fetch('/api/push', { method: body ? 'POST' : 'GET', cache: 'no-store', credentials: 'same-origin', headers: body ? { 'Content-Type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined })
    .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) { var e = new Error(j.error || 'no answer'); e.status = r.status; throw e; } return j; }); }); }
  var reg = function () { return navigator.serviceWorker.getRegistration('/').then(function (r) { return r || navigator.serviceWorker.register('/sw.js', { scope: '/', updateViaCache: 'none' }); }).then(function () { return navigator.serviceWorker.ready; }); };
  var bytes = function (s) { return Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), function (c) { return c.charCodeAt(0); }); };
  function current() { return has ? navigator.serviceWorker.getRegistration('/').then(function (r) { return r ? r.pushManager.getSubscription() : null; }) : Promise.resolve(null); }
  function save(sub, hello) { return api({ subscribe: sub.toJSON(), types: types(), hello: !!hello }).then(function (j) { ls('mxPushOn', '1'); ls('mxPushAt', String(Date.now())); return j; }); }
  // this device's subscription under the site's key as it is now; one made under an older key is replaced
  function subscribe(key) { return reg().then(function (r) { return r.pushManager.getSubscription().then(function (s) {
    var k = s && s.options && s.options.applicationServerKey, same = !k || btoa(String.fromCharCode.apply(null, new Uint8Array(k))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') === key;
    if (s && same) return s; return (s ? s.unsubscribe() : Promise.resolve()).then(function () { return r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(key) }); }); }); }); }
  function turnOn() {
    return Notification.requestPermission().then(function (p) { if (p !== 'granted') throw new Error(p === 'denied' ? 'denied' : 'asked'); return api(); }).then(function (g) { return subscribe(g.key); }).then(function (s) { return save(s, true); });
  }
  function turnOff() { ls('mxPushOn', null); return current().then(function (s) { if (!s) return; return api({ unsubscribe: s.endpoint }).catch(function () {}).then(function () { return s.unsubscribe(); }); }); }

  // ── the price alerts of this browser, copied to the account. One that was reached here stays in the copy for an hour, so the phone still hears of it
  var T = 0, LAST = null;
  function dev() { var d = ls('mxDev'); if (!d) { d = 'd' + Math.random().toString(36).slice(2, 12); ls('mxDev', d); } return d; }
  function fired() { var a; try { a = JSON.parse(ls('mxFired') || '[]'); } catch (e) { a = []; } return a.filter(function (x) { return Date.now() - x.at < 36e5; }); }
  function sync(list) { LAST = list; clearTimeout(T); T = setTimeout(function () { var A = acct(); if (!A || !A.u) return; var ids = {}, L = list.concat(fired()).filter(function (a) { return ids[a.id] ? false : (ids[a.id] = true); });
    if (!L.length && !ls('mxSynced')) return; api({ alerts: L.map(function (a) { return { id: a.id, k: a.k, d: a.d, p: a.p, c: a.c, name: a.name }; }), dev: dev() }).then(function () { ls('mxSynced', L.length ? '1' : null); }).catch(function () {}); }, 700); }
  function reached(a) { ls('mxFired', JSON.stringify(fired().concat(Object.assign({ at: Date.now() }, a)).slice(-20))); }

  // ── the Profile card
  var CAN = null, NOTE = '', BUSY = false;
  function draw(on) {
    var c = D.getElementById('ms-pf-push'), A = acct(); if (!c) return; c.hidden = !(A && A.u) || !/^https?:$/.test(location.protocol) || !window.MS_API; if (c.hidden) return;
    var row = D.getElementById('ms-pf-pushrow'), t = types(), den = has && Notification.permission === 'denied', say = D.getElementById('ms-pf-pushmsg'), box = D.getElementById('ms-pf-pusht');
    row.setAttribute('aria-checked', String(!!on)); row.disabled = !has || den || BUSY;
    D.getElementById('ms-pf-pushrow-s').textContent = BUSY ? 'One moment…' : on ? 'On for this device' : den ? 'Blocked in this browser' : !has ? 'Not available here' : 'Off for this device';
    say.textContent = NOTE || (den ? 'Allow notifications for this site in your browser\'s settings, then come back.' : !has ? (ios && !app ? 'On an iPhone or iPad: tap Share, then "Add to Home Screen", open Aureum from there and turn this on.' : 'This browser cannot receive notifications.') : '');
    box.hidden = !on;
    box.querySelectorAll('input[data-t]').forEach(function (i) { i.checked = !!t[i.dataset.t]; }); var tr = box.querySelector('[data-t="trades"]').closest('label'); tr.hidden = !CAN || !CAN.trades; box.querySelector('select').value = t.news;
  }
  function card() {
    var c = D.getElementById('ms-pf-push'); if (!c) return; var isOn = false;
    var look = function () { return current().then(function (s) { isOn = !!s && ls('mxPushOn') === '1' && Notification.permission === 'granted'; draw(isOn); }).catch(function () { draw(false); }); };
    var done = function (p) { BUSY = true; NOTE = ''; draw(isOn); return p.then(function () { BUSY = false; }, function (e) { BUSY = false; NOTE = e.message === 'denied' ? '' : e.message === 'asked' ? 'Your browser asks for permission first. Choose Allow.' : e.status === 503 ? 'Notifications are not available just now. Try again later.' : 'That did not work (' + (e.status ? e.message : 'no connection') + ').'; }).then(look); };
    D.getElementById('ms-pf-pushrow').addEventListener('click', function () { if (BUSY) return; done(isOn ? turnOff() : turnOn().then(function (j) { NOTE = j.hello === false ? 'Turned on, but the first message did not get through. Turn it off and on again if nothing arrives.' : ''; })); });
    D.getElementById('ms-pf-pusht').addEventListener('change', function (e) { var t = types(), i = e.target; if (i.dataset.t) t[i.dataset.t] = i.checked; else t.news = i.value; ls('mxPushTypes', JSON.stringify(t)); current().then(function (s) { if (s) return done(save(s)); }); });
    var seen = null, open = function () { var A = acct(), u = A && A.u; if (/^#profile/.test(location.hash) && u) { if (u !== seen) { seen = u; api().then(function (g) { CAN = g.can; draw(isOn); }).catch(function () {}); } look(); } };
    addEventListener('hashchange', open); setTimeout(open, 600); look();
  }

  // signed out: this device hears nothing more. Signed in: the subscription is confirmed every two hours of use (a new password ends it on the server until then)
  function start() {
    card();
    if (!has || ls('mxPushOn') !== '1') return; var A = acct();
    if (!A || !A.u) { if (window.MS_API && !/[?&]signin/.test(location.search)) setTimeout(function () { var B = acct(); if (!B || !B.u) turnOff().catch(function () {}); }, 8000); return; }
    if (Notification.permission === 'granted' && Date.now() - (+ls('mxPushAt') || 0) > 2 * 36e5) setTimeout(function () { api().then(function (g) { return subscribe(g.key); }).then(function (s) { return save(s); }).catch(function () {}); }, 5000);
  }
  window.mxPush = { sync: sync, reached: reached, on: function () { return ls('mxPushOn') === '1' && has && Notification.permission === 'granted'; }, off: turnOff, types: types };
  if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', start); else start();
})();
