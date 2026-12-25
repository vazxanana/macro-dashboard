/* A script is not lost (25 Dec 2026, owner: "Keep improving"): the editors' unsaved code, and in X Charts each script's earlier versions and the deleted
   ones, kept on this device only (IndexedDB "aureum-pine", apart for each member). Nothing is sent. A browser without storage works as before.
   drafts: the unsaved code of a place ("charts|<script>", "astraea"). versions: { s: script, kind: 'save' | 'draft' | 'deleted', at, name, lang, code }. */
(function (root, make) { const api = make(root); if (typeof module === 'object' && module.exports) module.exports = api; else root.PineKeep = api; }(typeof self !== 'undefined' ? self : this, function (root) {
  'use strict';
  const EACH = 20, ALL = 200, SIZE = 1.2e7, GONE = 30 * 864e5;
  // which of a member's versions go: past EACH for one script, a deleted one past 30 days, then the oldest until ALL and SIZE fit. L = [{ key, s, kind, at, n }]
  function prune(L, now) {
    const out = [], had = {}; let n = 0, size = 0;
    for (const v of [...L].sort((a, b) => b.at - a.at || b.key - a.key)) { had[v.s] = (had[v.s] || 0) + 1; if (had[v.s] > EACH || (v.kind === 'deleted' && now - v.at > GONE) || n + 1 > ALL || size + v.n > SIZE) { out.push(v.key); continue; } n++; size += v.n; }
    return out;
  }
  // lines in b that a lacks, and the other way round (a moved line counts as neither)
  function delta(a, b) { const M = new Map(); let add = 0, cut = 0; for (const l of a.split('\n')) M.set(l, (M.get(l) || 0) + 1); for (const l of b.split('\n')) { const k = M.get(l) || 0; if (k) M.set(l, k - 1); else add++; } for (const k of M.values()) cut += k; return { add, cut }; }
  const when = (t, now = Date.now()) => { const d = new Date(t), clock = d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }); return d.toDateString() === new Date(now).toDateString() ? 'today ' + clock : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', ...(d.getFullYear() === new Date(now).getFullYear() ? {} : { year: 'numeric' }) }) + ' ' + clock; };
  let db = null;
  const open = () => db || (db = new Promise((ok, no) => { if (!root.indexedDB) { no(new Error('none')); return; } const r = root.indexedDB.open('aureum-pine', 1); r.onupgradeneeded = () => { r.result.createObjectStore('drafts', { keyPath: 'id' }); r.result.createObjectStore('versions', { keyPath: 'key', autoIncrement: true }).createIndex('who', 'who'); }; r.onsuccess = () => { r.result.onversionchange = () => { r.result.close(); db = null; }; ok(r.result); }; r.onerror = () => no(r.error); }));
  // one transaction; `f(stores)` gives a request (or null) whose answer comes back once it is written. Any failure is null: keeping is a help, never in the way
  const tx = (mode, f) => open().then((d) => new Promise((ok) => { const t = d.transaction(['drafts', 'versions'], mode), q = f(t.objectStore('drafts'), t.objectStore('versions')); t.oncomplete = () => ok(q ? q.result : true); t.onerror = t.onabort = () => ok(null); })).catch(() => null);
  const id = (who, place) => who + '|' + place;
  const draft = (who, place, rec) => tx('readwrite', (D) => { if (rec && rec.code.trim()) D.put({ ...rec, id: id(who, place), who, place, at: rec.at || Date.now() }); else D.delete(id(who, place)); return null; });
  const readDraft = (who, place) => tx('readonly', (D) => D.get(id(who, place))).then((r) => r || null);
  // the newest unsaved code of the places that start like this
  const lastDraft = (who, start) => tx('readonly', (D) => D.getAll(root.IDBKeyRange.bound(id(who, start), id(who, start) + '\uffff'))).then((L) => (L || []).sort((a, b) => b.at - a.at)[0] || null);
  const list = (who) => tx('readonly', (D, V) => V.index('who').getAll(who)).then((L) => (L || []).filter((v) => v.kind !== 'deleted' || Date.now() - v.at < GONE).sort((a, b) => b.at - a.at || b.key - a.key));
  // one more version, unless the newest of this script says the same
  async function keep(who, kind, rec) {
    if (!rec || !rec.code || !rec.code.trim()) return; const L = await list(who), last = L.find((v) => v.s === rec.s); if (last && last.code === rec.code && (last.kind === kind || kind === 'draft')) return;
    const v = { who, kind, s: rec.s, name: rec.name || '', lang: rec.lang || 'pine', code: rec.code, at: rec.at || Date.now() }, out = prune([...L, { ...v, key: Infinity }].map((x) => ({ key: x.key, s: x.s, kind: x.kind, at: x.at, n: x.code.length })), Date.now());
    await tx('readwrite', (D, V) => { for (const k of out) if (k !== Infinity) V.delete(k); if (!out.includes(Infinity)) V.add(v); return null; });
  }
  const forget = async (who, s) => { const L = await list(who); await tx('readwrite', (D, V) => { for (const v of L) if (v.s === s) V.delete(v.key); D.delete(id(who, 'charts|' + s)); return null; }); };
  // "Unsaved code from today 10:32 is kept." with its two buttons, before `host`
  function notice(host, rec, back, drop) {
    const D = host.ownerDocument, el = D.createElement('div'), t = D.createElement('span'), a = D.createElement('button'), b = D.createElement('button'); el.className = 'pine-kept'; el.setAttribute('role', 'status'); a.type = b.type = 'button';
    t.textContent = `Unsaved code from ${when(rec.at)} is kept${rec.name ? `: ${rec.name}` : ''}.`; a.textContent = 'Bring it back'; b.textContent = 'Discard'; a.onclick = () => { el.remove(); back(rec); }; b.onclick = () => { el.remove(); drop(rec); }; el.append(t, a, b); host.before(el); return el;
  }
  // X Charts' saved scripts, for Astraea (same browser, same member; X Charts keeps them in localStorage "ms-scripts-<member>", twenty at most)
  const MAX = 20, shelfKey = (who) => 'ms-scripts-' + who, HAND = 'aureum-pine-hand', disk = () => { try { return root.localStorage; } catch { return null; } };
  const memberOf = (a) => (a.u === 'owner' && a.role === 'owner' ? 'owner' : a.name || a.u);
  const shelfAll = (who, store = disk()) => { try { const L = JSON.parse(store.getItem(shelfKey(who)) || '[]'); return Array.isArray(L) ? L.filter((q) => q && typeof q.id === 'string' && typeof q.code === 'string') : []; } catch { return []; } };
  const shelf = (who, store) => shelfAll(who, store).filter((q) => q.lang === 'pine').sort((a, b) => (b.at || 0) - (a.at || 0));
  // save under `id` when that script is still there, else as a new one: { rec, made } or { why: 'full' | 'room' }. The code it replaces is kept as a version
  async function shelve(who, { id: s, name, code }, store = disk()) {
    const L = shelfAll(who, store), k = L.findIndex((q) => q.id === s && q.lang === 'pine'), before = L[k]; if (!before && L.length >= MAX) return { why: 'full' };
    const { ran, ...old } = before || { id: 's' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), name: (name || 'Untitled script').slice(0, 40), lang: 'pine', osc: false }, rec = { ...old, code, at: Date.now(), sourceOnly: true };
    if (before) L[k] = rec; else L.push(rec); try { store.setItem(shelfKey(who), JSON.stringify(L)); } catch { return { why: 'room' }; }
    if (before && before.code !== code) await keep(who, 'save', { ...before, s: rec.id }); await keep(who, 'save', { ...rec, s: rec.id }); return { rec, made: !before };
  }
  // code handed from X Charts to the Astraea tab it opens: read once, by the same member, within two minutes
  const hand = (who, rec, store = disk()) => { try { store.setItem(HAND, JSON.stringify({ ...rec, who, at: Date.now() })); return true; } catch { return false; } };
  const take = (who, store = disk()) => { try { const q = JSON.parse(store.getItem(HAND)); store.removeItem(HAND); return q && q.who === who && Date.now() - q.at < 12e4 && typeof q.code === 'string' ? q : null; } catch { return null; } };
  return { memberOf, shelf, shelve, hand, take, prune, delta, when, draft, readDraft, lastDraft, list, keep, forget, notice, EACH, ALL, GONE };
}));
