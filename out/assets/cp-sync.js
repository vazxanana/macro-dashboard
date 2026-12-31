/* Charts that follow the account (22 Dec 2026, owner: "Do all apart from the alert"). The charts keep working from this browser's own
   storage; this module keeps a copy of it on the account (api/chart-state.js) so another device opens the same charts: the layout, the
   indicators and colours, the saved layouts, the drawings of every market, and templates. The member's own scripts stay on the device (but for one they let the site watch: api/_script-alerts.js),
   as the script editor says.
   One rule: nothing a member drew is lost. Each value has a number on the server. A value changed here only is sent; changed there only
   is taken; changed on both sides is merged (drawings of both, the newer of a named thing) and sent. Display only: no order, no account.
   window.CPSYNC = { start(u, hooks), touch(), layouts(), ... }; the pure part is tested by tests/cp-sync.test.mjs. */
(function (root) {
  'use strict';
  const DRAW = 'ms-dr-', BASE = 'cp-sync', LAYS = 'cp-lays', MAX_LAYS = 20;
  // what a wide screen and a phone each keep for themselves: how many charts, the one in use, the open watchlist
  const OWN = ['n', 'lay', 'act', 'wl'];
  const hash = (s) => { let a = 0xdeadbeef, b = 0x41c6ce57; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); } a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909); b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909); return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36); };
  const arr = (s) => { try { const j = JSON.parse(s); return Array.isArray(j) ? j : []; } catch (e) { return []; } };
  const obj = (s) => { try { const j = JSON.parse(s); return j && typeof j === 'object' && !Array.isArray(j) ? j : {}; } catch (e) { return {}; } };
  const canon = (x) => (Array.isArray(x) ? '[' + x.map(canon).join() + ']' : x && typeof x === 'object' ? '{' + Object.keys(x).sort().map((k) => k + ':' + canon(x[k])).join() + '}' : JSON.stringify(x));
  // two texts are the same value when their content is, whatever the order of the keys
  const same = (s) => { if (s == null) return ''; try { return canon(JSON.parse(s)); } catch (e) { return String(s); } };
  const sum = (s) => hash(same(s));
  const idOf = (x) => (x && (x.id || x.name || x.n)) || canon(x);
  // both sides changed: here = this browser's text, there = the account's
  function merge(key, here, there) {
    if (key === 'state') return here;                                                    // the screen in front of the member
    if (key === 'sty') return JSON.stringify(Object.assign(obj(there), obj(here)));
    const H = arr(here), T = arr(there);
    if (key === 'fav') return JSON.stringify([...new Set([...T, ...H])]);
    if (key.startsWith('d:')) { const seen = new Set(T.map(canon)); return JSON.stringify([...T, ...H.filter((d) => !seen.has(canon(d)))]); }
    const m = new Map(T.map((x) => [idOf(x), x]));                                       // layouts, sets, templates: one a name, the newer one
    for (const x of H) { const o = m.get(idOf(x)); if (!o || (x.at || 0) >= (o.at || 0)) m.set(idOf(x), x); }
    return JSON.stringify([...m.values()]);
  }
  const blank = (s) => s == null || s === '[]' || s === '{}' || s === '';
  // what to do with one value. base = { n, h } of the last agreement; there = { n, v } or undefined
  function decide(here, there, base) {
    if (!there || there.v == null) return blank(here) ? 'none' : 'send';
    if (here != null && (here === there.v || same(here) === same(there.v))) return 'same';
    const dirty = base ? here != null && sum(here) !== base.h : !blank(here), moved = !base || base.n !== there.n;
    return moved ? (dirty ? 'merge' : 'take') : dirty ? 'send' : here == null ? 'take' : 'same';
  }
  const clean = (a) => arr(JSON.stringify(a || [])).filter((x) => x && typeof x.id === 'string' && typeof x.name === 'string' && x.state && typeof x.state === 'object').slice(0, MAX_LAYS);
  const pure = { hash, sum, merge, decide, canon, blank, OWN, MAX_LAYS };
  if (typeof module !== 'undefined' && module.exports) { module.exports = pure; return; }

  const ls = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } }, del(k) { try { localStorage.removeItem(k); } catch (e) {} } };
  let U = null, H = null, busy = false, again = false, timer = 0, ready = false, wait = 4000, lastPull = 0, status = 'off', why = '';
  const base = () => { const b = obj(ls.get(BASE)); return b.k && typeof b.k === 'object' ? b : { u: U, k: {} }; };
  const spot = (key) => (key === 'lays' ? LAYS : key === 'tpl' ? 'ms-tpl' : key === 'sets' ? 'ms-sets' : key === 'sty' ? 'ms-dr-sty' : key === 'fav' ? 'ms-dr-fav' : DRAW + key.slice(2));
  const stateHere = () => { const o = obj(ls.get('cp-state')); if (!Object.keys(o).length) return null; const own = base().own || {}; for (const k of OWN) { delete o[k]; } return JSON.stringify(H.narrow() ? Object.assign(o, own) : Object.assign(o, pick(obj(ls.get('cp-state'))))); };
  const pick = (o) => { const r = {}; for (const k of ['n', 'lay']) if (o[k] != null) r[k] = o[k]; return r; };
  const read = (key) => (key === 'state' ? stateHere() : ls.get(spot(key)));
  const keysHere = () => { const K = ['state', 'lays', 'tpl', 'sets', 'sty', 'fav']; for (const m of H.markets()) if (ls.get(DRAW + m) != null) K.push('d:' + m); return K; };
  function write(key, v) {
    if (key !== 'state') { ls.set(spot(key), v); return; }
    const cur = obj(ls.get('cp-state')), next = obj(v); for (const k of ['act', 'wl']) if (cur[k] !== undefined) next[k] = cur[k]; else delete next[k];
    if (H.narrow()) for (const k of ['n', 'lay']) if (cur[k] !== undefined) next[k] = cur[k]; else delete next[k];
    ls.set('cp-state', JSON.stringify(next));
  }
  const say = (s, w) => { status = s; why = w || ''; document.dispatchEvent(new CustomEvent('cp:sync')); };
  async function api(body, q, first) {
    const early = first && root.CP_EARLY && root.CP_EARLY.layout;
    if (early) delete root.CP_EARLY.layout;
    const ready = early && early.user === U ? await early.read : null;
    const r = ready || await fetch('/api/chart-state' + (q || ''), body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), credentials: 'same-origin', cache: 'no-store' } : { credentials: 'same-origin', cache: 'no-store', signal: AbortSignal.timeout ? AbortSignal.timeout(9000) : undefined });
    const j = await r.json().catch(() => ({})); if (!r.ok) throw Object.assign(new Error(j.error || 'the account could not be reached'), { status: r.status }); return j;
  }
  // a browser two members use: the other member's charts are put aside and come back when they sign in here again
  function owner(u) {
    const b = obj(ls.get(BASE)); if (!b.u || b.u === u) return;
    const all = ['cp-state', LAYS, 'ms-tpl', 'ms-sets', 'ms-dr-sty', 'ms-dr-fav', ...H.markets().map((m) => DRAW + m), BASE], keep = {};
    for (const k of all) { const v = ls.get(k); if (v != null) keep[k] = v; }
    if (!ls.set('cp-was-' + b.u, JSON.stringify(keep))) return false;   // no room to put them aside: this visit is not synced
    for (const k of all) ls.del(k); const back = obj(ls.get('cp-was-' + u)); for (const k of Object.keys(back)) ls.set(k, back[k]); ls.del('cp-was-' + u);
    return 'changed';
  }
  // one exchange: read the account, take what moved there, send what moved here
  async function run(first, afterFrame) {
    if (busy) { again = true; return []; } busy = true; const took = [];
    try {
      if (afterFrame) await afterFrame;
      const { items } = await api(null, null, first); lastPull = Date.now(); const b = base(); b.u = U; let send = {}, full = false;
      const settle = (key, there) => {
        let here = read(key); const B = b.k[key], act = decide(here, there, B);
        if (key === 'state' && there && there.v) { b.own = pick(obj(there.v)); ls.set(BASE, JSON.stringify(b)); if (act === 'merge' || act === 'send') here = read(key); }   // a phone sends the account's own number of charts back
        if (act === 'none') { delete b.k[key]; return; }
        if (act === 'same') {
          if (there) {
            const h = sum(there.v);
            if (here === there.v || sum(here) === h) b.k[key] = { n: there.n, h };
          }
          return;
        }
        if (act === 'send') { if (here.length > 290e3) { full = true; return; } send[key] = { n: there ? there.n : 0, v: here }; return; }
        if (act === 'take' || (key === 'state' && !B)) {
          if (act === 'merge') asideLayout(here);   // this browser's own charts from before: kept as a saved layout, never thrown away
          write(key, there.v); b.k[key] = { n: there.n, h: sum(read(key)) }; took.push(key); return; }
        const v = merge(key, here, there.v); if (v !== here) { write(key, v); took.push(key); }
        b.k[key] = { n: there.n, h: sum(there.v) }; if (same(v) !== same(there.v)) send[key] = { n: there.n, v: read(key) };
      };
      for (const key of new Set([...Object.keys(items), ...keysHere()])) if (key !== 'lays') settle(key, items[key]);
      settle('lays', items.lays);
      ls.set(BASE, JSON.stringify(b));
      for (let round = 0; round < 3 && Object.keys(send).length; round++) {
        const sent = send, r = await api({ set: sent }); send = {}; const c = base(); c.u = U;
        for (const k of Object.keys(r.saved || {})) c.k[k] = { n: r.saved[k], h: sum(sent[k].v) };
        for (const k of Object.keys(r.clash || {})) { const t = r.clash[k]; if (t.v == null) { send[k] = { n: 0, v: sent[k].v }; continue; } const v = merge(k, read(k), t.v); if (v !== read(k)) { write(k, v); took.push(k); } c.k[k] = { n: t.n, h: sum(t.v) }; send[k] = { n: t.n, v: read(k) }; }
        ls.set(BASE, JSON.stringify(c));
      }
      ready = true; wait = 4000; say(full ? 'full' : 'on');
    } catch (e) { say(e.status === 413 ? 'full' : 'wait', e.message); wait = Math.min(300e3, wait * 2); if (e.status !== 401 && e.status !== 413) later(wait); }
    busy = false; if (again) { again = false; later(1500); }
    if (took.length && !first) H.took(took);
    return took;
  }
  function asideLayout(text) { const s = obj(text), L = clean(arr(ls.get(LAYS))); if (!s.cells || L.length >= MAX_LAYS) return; const name = 'This device, ' + new Date().toISOString().slice(0, 10); if (!L.some((x) => x.name === name)) ls.set(LAYS, JSON.stringify([...L, { id: newId(), name, at: Date.now(), state: s }])); }
  const newId = () => 'l' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const later = (ms) => { clearTimeout(timer); timer = setTimeout(() => { timer = 0; if (U) run(); }, ms); };
  const touch = () => { if (U && ready) later(3000); };
  // called before the charts start: true when this browser's copy was changed and the page must read it again
  async function start(u, hooks) {
    H = hooks; U = u; const o = owner(u); if (o === false) { U = null; say('off', 'This browser has no room left.'); return false; }
    // A verified returning account can use its own synced layout while a slow
    // refresh completes. Never take this path on account switches or fresh devices.
    const prior = obj(ls.get(BASE)), local = obj(ls.get('cp-state'));
    // A first upload can still be outstanding, so a server revision hash
    // is not required for a valid layout belonging to this account.
    const known = !o && prior.u === u && Array.isArray(local.cells) && local.cells[0]?.k && local.cells[0]?.tf;
    if (root.CP_EARLY) root.CP_EARLY.syncPath = known ? 'device' : 'server';
    // The network read is already in flight. Parse, reconcile and persist only
    // after the initial chart frame on the same device. Keep run() busy so
    // visibility changes cannot start a second exchange while waiting.
    const early = root.CP_EARLY;
    const afterFrame = known && early && !early.painted && new Promise(resolve => {
      const finish = () => {
        clearTimeout(fallback);
        delete early.resumeSync;
        resolve();
      };
      const fallback = setTimeout(finish, 1800);
      early.resumeSync = finish;
    });
    const took = run(true, afterFrame);
    let r = null;
    if (!known) {
      let timerId;
      const slow = new Promise(ok => { timerId = setTimeout(() => ok(null), 2500); });
      r = await Promise.race([took, slow]);
      clearTimeout(timerId);
    }
    if (r === null) took.then((t) => { if (t.length) H.took(t); });
    addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { if (Date.now() - lastPull > 30e3) run(); } else if (timer && ready) { clearTimeout(timer); timer = 0; run(); } });
    addEventListener('online', () => later(500));
    return o === 'changed' || !!(r && r.length);
  }
  // ---- saved layouts: every chart with its market, timeframe, indicators and look, under a name (drawings belong to the market) ----
  const layouts = () => clean(arr(ls.get(LAYS)));
  const putLays = (L) => { ls.set(LAYS, JSON.stringify(L)); touch(); };
  function saveLayout(name, state, id) {
    const nm = String(name || '').replace(/\s+/g, ' ').trim().slice(0, 40), L = layouts(); if (!nm) return 'Give the layout a name.';
    const o = L.find((x) => (id ? x.id === id : x.name === nm)); if (!o && L.length >= MAX_LAYS) return MAX_LAYS + ' layouts at most: delete one first.';
    const s = Object.assign({}, state); delete s.wl; const x = { id: o ? o.id : newId(), name: nm, at: Date.now(), state: s }; putLays(o ? L.map((y) => (y === o ? x : y)) : [...L, x]); return x;
  }
  // a deleted layout must not come back from the account's older copy: the server's number is current, so the shorter list is simply sent
  const dropLayout = (id) => putLays(layouts().filter((x) => x.id !== id));
  // ---- a link to one view ----
  const share = (name, v, pic) => api({ share: { name, v, pic } }).then((r) => location.origin + '/pro?v=' + r.t);
  const shares = () => api().then((r) => (r.shares || []).map((x) => ({ ...x, url: location.origin + '/pro?v=' + x.t })));
  const unshare = (t) => api({ unshare: t });
  const open = (t) => api(null, '?v=' + encodeURIComponent(t));
  root.CPSYNC = Object.assign({ start, touch, layouts, saveLayout, dropLayout, share, shares, unshare, open, status: () => ({ s: U ? status : 'off', why }) }, pure);
})(typeof window !== 'undefined' ? window : globalThis);
