// Phone notifications, the page's side (24 Dec 2026; server: api/push.js, receiver: sw.js). The Profile's card turns them on for this device and
// picks the kinds. Any signed-in page with price alerts (Markets, the level lines on X Charts) hands them to the server, so they reach
// the member's phone with the site closed. Only the market, the price and the side are sent. Signed out: the device is taken off.
(function (root) {
  'use strict';
  const D = root.document, N = root.navigator || {}, $ = (id) => D.getElementById(id);
  const ls = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { return null; } };
  const own = () => { try { const a = JSON.parse(ls('ms-acct') || 'null'); return !!a && a.role === 'owner'; } catch (e) { return false; } };
  const who = () => { try { const a = JSON.parse(ls('ms-acct') || 'null'); return a && a.u ? String(a.u) : null; } catch (e) { return null; } };
  const online = /^https?:$/.test(location.protocol) && !/github\.io$/.test(location.hostname);
  const able = () => !!(N.serviceWorker && root.PushManager && root.Notification && root.isSecureContext);
  async function api(body) {
    const r = await fetch('/api/push', { method: body ? 'POST' : 'GET', credentials: 'same-origin', cache: 'no-store', ...(body ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {}) });
    const j = await r.json().catch(() => ({})); if (!r.ok) throw Object.assign(new Error(j.error || 'Not available right now'), { status: r.status }); return j;
  }
  const reg = async () => (await N.serviceWorker.getRegistration()) || Promise.race([N.serviceWorker.ready, new Promise((ok, no) => setTimeout(() => no(new Error('Reload the page and try again')), 8000))]);
  const current = async () => { const r = await N.serviceWorker.getRegistration(); return r ? r.pushManager.getSubscription() : null; };
  const KINDS = [['prices', 'Price alerts', 'From Markets and your chart lines'], ['news', 'Big US news', 'About ten minutes before'], ['desk', 'Messages from the desk', 'Notices and the daily report'], ['trades', 'V3 trades and broker trouble', 'Opened, closed, connection lost', 'owner'], ['risk', 'Risky trades', 'No stop, too big, or the daily loss limit', 'owner'], ['quiet', 'Quiet at night', '22:00 to 07:00, except price and risk alerts']];
  const prefs = () => { let p = {}; try { p = JSON.parse(ls('mxPushPrefs') || '{}') || {}; } catch (e) {} return Object.fromEntries(KINDS.map(([k]) => [k, p[k] !== false])); };
  const tz = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone; } catch (e) { return ''; } };
  const tell = (sub) => api({ op: 'on', sub: sub.toJSON(), prefs: prefs(), tz: tz() }).then(() => ls('mxPushU', who()));

  async function on() {
    if (await root.Notification.requestPermission() !== 'granted') throw new Error('Notifications are blocked for this site. Allow them in the browser’s settings, then try again.');
    const { key } = await api(), r = await reg(), k = Uint8Array.from(atob(key.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
    let sub = await r.pushManager.getSubscription(); const had = sub && sub.options && sub.options.applicationServerKey;
    if (sub && !(had && [...new Uint8Array(had)].every((v, i) => v === k[i]))) { await sub.unsubscribe(); sub = null; }   // made with an older key of the site
    sub = sub || await r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: k });
    try { await tell(sub); } catch (e) { await sub.unsubscribe().catch(() => {}); throw e; }
  }
  async function off() { const s = await current(); if (s) { await api({ op: 'off', endpoint: s.endpoint }).catch(() => {}); await s.unsubscribe(); } ls('mxPushU', null); }

  // a page's price alerts: `list` = [{ k, d: 'a' | 'b' | 'x', p, c, id }]. The whole list each time; sent only when it changed
  const LAST = {}, T = {};
  const dev = () => { let d = ls('mxPushDev'); if (!/^[a-z0-9]{8,40}$/.test(d || '')) { d = Array.from(crypto.getRandomValues(new Uint8Array(12)), (x) => (x % 36).toString(36)).join(''); ls('mxPushDev', d); } return d; };
  function sync(src, list) {
    if (!online || !who()) return; const u = who(), key = 'mxPushSync:' + src, sig = u + JSON.stringify(list.map((a) => [a.k, a.d, a.p, a.id])); if (LAST[src] === undefined) LAST[src] = ls(key) || '';
    clearTimeout(T[src]); if (LAST[src] === sig || (!list.length && !LAST[src])) return;
    T[src] = setTimeout(() => api({ op: 'alerts', src, dev: dev(), list }).then(() => { LAST[src] = sig; ls(key, list.length ? sig : null); }).catch(() => {}), 1200);
  }
  // X Charts: level lines and rays with an alert. One the open page has just said stays on the list for a while, so the phone hears it too
  const lines = () => { if (root.msAlerts) { const now = Date.now() / 1000; sync('lines', root.msAlerts().filter((a) => (a.type === 'h' || a.type === 'hr') && a.price > 0 && (a.on || now - a.fired < 300)).map((a) => ({ k: a.mk, d: 'x', p: +(+a.price).toPrecision(9), id: a.type }))); } };
  D.addEventListener('ms:lines', () => { clearTimeout(T.l); T.l = setTimeout(lines, 400); });
  // X Charts's condition alerts: the member's list, or a change to it ({ op: 'rule' | 'rule-on' | 'rule-off' }), which answers with the new list
  // the member's history of alerts: read, or cleared with { op: 'log-clear' }
  async function log(clear) {
    const r = await fetch('/api/push' + (clear ? '' : '?log=1'), { method: clear ? 'POST' : 'GET', credentials: 'same-origin', cache: 'no-store', ...(clear ? { headers: { 'Content-Type': 'application/json' }, body: '{"op":"log-clear"}' } : {}) });
    const j = await r.json().catch(() => ({})); if (!r.ok || !Array.isArray(j.log)) throw new Error(j.error || 'The history could not be read. Try again.'); return j.log;
  }
  async function rules(body) {
    const r = await fetch('/api/push' + (body ? '' : '?rules=1'), { method: body ? 'POST' : 'GET', credentials: 'same-origin', cache: 'no-store', ...(body ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {}) });
    const j = await r.json().catch(() => ({})); if (!r.ok || !Array.isArray(j.rules)) throw new Error(j.error || 'The alerts could not be reached. Try again.'); return j.rules;
  }
  // the scripts the site watches with X Charts closed (api/_script-alerts.js): { scripts, devices, max }
  async function scripts(body) {
    const r = await fetch('/api/push' + (body ? '' : '?scripts=1'), { method: body ? 'POST' : 'GET', credentials: 'same-origin', cache: 'no-store', ...(body ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {}) });
    const j = await r.json().catch(() => ({})); if (!r.ok || !Array.isArray(j.scripts)) throw new Error(j.error || 'The site could not be reached. Try again.'); return j;
  }
  root.MXPush = { sync, on, off, lines, rules, scripts, log };

  // ---- the card on the Profile ----
  const phone = /iPhone|iPad|iPod/.test(N.userAgent || '') || (N.platform === 'MacIntel' && N.maxTouchPoints > 1), app = N.standalone === true || (root.matchMedia && root.matchMedia('(display-mode: standalone)').matches);
  const row = (id, t, s, on) => `<button class="pf-row" type="button" role="switch" data-push="${id}" aria-checked="${on}"><i class="pf-ic" aria-hidden="true"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${id === 'main' ? '<path d="M6 9a6 6 0 0 1 12 0c0 6 2 7 2 7H4s2-1 2-7M10 20h4"/>' : '<circle cx="12" cy="12" r="1.5"/>'}</svg></i><span class="pf-tx"><b>${t}</b><small>${s}</small></span><span class="pf-sw" aria-hidden="true"><i></i></span></button>`;
  let isOn = false, busy = false;
  const say = (t) => { const m = $('ms-pf-push-msg'); if (m) m.textContent = t || ''; };
  function draw() {
    const card = $('ms-pf-push'), box = $('ms-pf-push-l'); if (!card || !box) return; card.hidden = !who() || !online; if (card.hidden) return;
    if (!able()) { box.innerHTML = ''; say(phone && !app ? 'On an iPhone or iPad: tap Share, then Add to Home Screen, open Aureum Desk from there and come back to this card.' : 'This browser cannot receive notifications.'); return; }
    const p = prefs(), f = box.contains(D.activeElement) ? D.activeElement.dataset.push : '';
    box.innerHTML = row('main', 'This device', isOn ? 'On, also with the site closed' : 'Off', isOn) + (isOn ? KINDS.filter((k) => !k[3] || own()).map(([k, t, s]) => row(k, t, s, p[k])).join('') : '');
    if (f) { const b = box.querySelector(`[data-push="${f}"]`); if (b) b.focus(); } $('ms-pf-push-t').hidden = !isOn;
  }
  async function act(k) {
    if (busy) return; busy = true;
    try {
      if (k === 'test') { say('Sending…'); await api({ op: 'test', endpoint: (await current()).endpoint }); say('Sent. It should show within a few seconds.'); }
      else if (k === 'main') { say(isOn ? '' : 'One moment…'); await (isOn ? off() : on()); isOn = !isOn; say(isOn ? 'On. Send a test to see one.' : 'Off for this device.'); }
      else { const old = ls('mxPushPrefs'), p = prefs(); p[k] = !p[k]; ls('mxPushPrefs', JSON.stringify(p)); draw(); try { await tell(await current()); say('Saved.'); } catch (e) { ls('mxPushPrefs', old); throw e; } }
    } catch (e) { say(e && e.message ? e.message : 'That did not work. Try again.'); }
    busy = false; draw();
  }
  async function start() {
    const card = $('ms-pf-push'); if (card) card.addEventListener('click', (ev) => { const b = ev.target.closest('[data-push]'); if (b) act(b.dataset.push); });
    if (able()) try {
      const s = await current(), u = who(); isOn = !!s && root.Notification.permission === 'granted' && !!u && ls('mxPushU') === u;
      if (s && !isOn) await s.unsubscribe();   // signed out, or another member on this device: no message of the last one
      else if (isOn && Date.now() - (+ls('mxPushAt') || 0) > 864e5) { ls('mxPushAt', String(Date.now())); tell(s).catch(() => {}); }   // once a day: the browser may have renewed the address
    } catch (e) {}
    draw(); setTimeout(lines, 4000);
  }
  if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', start); else start();
})(window);
