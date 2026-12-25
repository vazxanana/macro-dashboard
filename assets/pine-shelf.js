/* Open-source Pine libraries the site ships (pine-lib/, Mozilla Public License 2.0, unchanged): fetched one by one when a script imports them.
   PineShelf.map holds what has landed ('author/name' in lower case -> source); assets/astraea-htf.js reads it. want(names) fetches in the background and
   says so with the window event "pine-shelf"; stock(source, sources) waits until everything the script needs, directly or through another library, is here. */
(function (root) {
  'use strict';
  const map = new Map(), jobs = new Map(), failed = new Map(), BASE = '/pine-lib/', AGAIN = 60000;
  let index = null, indexAt = 0;
  const get = async (url) => { const r = await root.fetch(url); if (!r.ok) throw Error(String(r.status)); return r; };
  // which libraries there are: read once; a failed read is tried again after a minute
  function names() {
    if (index) return index;
    if (Date.now() - indexAt < AGAIN) return Promise.resolve(null);
    indexAt = Date.now();
    return (index = get(BASE + 'index.json').then((r) => r.json()).then((L) => new Map(L.map((n) => [n.toLowerCase(), n]))).catch(() => { index = null; return null; }));
  }
  function one(name) {
    const k = name.toLowerCase(); if (map.has(k)) return Promise.resolve(false);
    if (jobs.has(k)) return jobs.get(k);
    if (Date.now() - (failed.get(k) || 0) < AGAIN) return Promise.resolve(false);
    const job = (async () => {
      const has = await names(), file = has && has.get(k); if (!file) { failed.set(k, has ? Infinity : Date.now()); return false; }
      const text = await (await get(BASE + file + '.pine')).text(); if (!/^[ \t]*library[ \t]*\(/m.test(text)) throw Error('not a library');
      map.set(k, text + '\n// @shelf ' + file); return true;
    })().catch(() => { failed.set(k, Date.now()); return false; }).finally(() => jobs.delete(k));
    jobs.set(k, job); return job;
  }
  async function want(list) {
    const fresh = list.filter((n) => !jobs.has(n.toLowerCase())), got = await Promise.all(fresh.map(one));
    if (got.some(Boolean)) try { root.dispatchEvent(new root.CustomEvent('pine-shelf')); } catch (e) {}
  }
  async function stock(source, sources) {
    if (!/^\s*import\s/m.test(source || '') || !root.AstraeaHTF) return;
    for (let i = 0; i < 12; i++) { // a library may import others
      const need = root.AstraeaHTF.lookLibraries(source, sources || [], map).missing; if (!need.length) return;
      const got = await Promise.all(need.map(one)); if (!got.some(Boolean) && !need.some((n) => map.has(n.toLowerCase()))) return;
    }
  }
  root.PineShelf = { map, want, stock };
})(typeof window !== 'undefined' ? window : globalThis);
