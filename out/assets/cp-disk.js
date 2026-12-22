/* Candles kept on this device (22 Dec 2026, owner: "faster candles"): the last 1,500 of each chart looked at, so it is drawn at once at the next visit
   while the newest are read. Market prices only, the same for everyone; kept 14 days, 40 charts. A browser without storage simply reads as before. */
(function (root) {
  'use strict';
  var KEEP = 1500, MAX = 40, OLD = 14 * 864e5, db = null;
  function open() { return db || (db = new Promise(function (ok, no) { if (!root.indexedDB) return no(new Error('none')); var r = root.indexedDB.open('aureum-candles', 1); r.onupgradeneeded = function () { r.result.createObjectStore('c', { keyPath: 'k' }); }; r.onsuccess = function () { ok(r.result); }; r.onerror = r.onblocked = function () { no(r.error || new Error('blocked')); }; })); }
  function good(v, now) { if (!v || !Array.isArray(v.B) || v.B.length < 2 || !(now - v.at < OLD)) return null; for (var i = 0; i < v.B.length; i++) { var b = v.B[i]; if (!(b && b.time > (i ? v.B[i - 1].time : 0) && b.low > 0 && b.high >= Math.max(b.open, b.close) && b.low <= Math.min(b.open, b.close))) return null; } return v.B; }
  function get(k) { return open().then(function (d) { return new Promise(function (ok) { var r = d.transaction('c').objectStore('c').get(k); r.onsuccess = function () { ok(good(r.result, Date.now())); }; r.onerror = function () { ok(null); }; }); }).catch(function () { return null; }); }
  function put(k, B) { if (!B || B.length < 2) return Promise.resolve(); return open().then(function (d) { var s = d.transaction('c', 'readwrite').objectStore('c'); s.put({ k: k, at: Date.now(), B: B.slice(-KEEP) });
    var a = s.getAllKeys(); a.onsuccess = function () { if (a.result.length <= MAX) return; var L = [], c = s.openCursor(); c.onsuccess = function () { var x = c.result; if (x) { L.push([x.value.at, x.key]); x.continue(); } else L.sort(function (p, q) { return p[0] - q[0]; }).slice(0, L.length - MAX).forEach(function (p) { s.delete(p[1]); }); }; }; }).catch(function () {}); }
  root.CPDisk = { get: get, put: put, good: good };
})(typeof window !== 'undefined' ? window : globalThis);
