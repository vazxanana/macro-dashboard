// 23 Dec 2026: the Evolution tab tells the switch as saved, keeps the log when a read fails, and signs a buried idea's result right
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const P = createRequire(import.meta.url)('../assets/ms-evolve.js');
const NOW = Date.now(), state = (o = {}) => ({ at: new Date(NOW).toISOString(), on: true, champion: { v: '1.0', skips: [] }, versions: [{ v: '1.0', at: new Date(NOW).toISOString(), change: 'x', state: 'in force' }], running: [], graveyard: [], learn: {}, read: { all: {}, slices: [] }, limits: { need: 60, days: 20, t: 3, slots: 3 }, ...o });
const tick = () => new Promise((r) => setTimeout(r, 20));
test('paused stays paused while the loop has not written it yet; a failed log read keeps the list', async () => {
  const box = { innerHTML: '', contains: () => false, querySelector: () => null }, host = { addEventListener() {}, querySelector: () => box }, keep = { f: globalThis.fetch, d: globalThis.document, s: globalThis.setInterval };
  let down = false; const T = [{ t: NOW / 1000, market: 'xau', side: 'buy', rule: 'zz', net: 1, session: 'london' }];
  globalThis.document = { activeElement: null }; globalThis.setInterval = () => 0;
  globalThis.fetch = async (u) => { if (u.includes('/api/evolve')) return { ok: true, status: 200, json: async () => ({ canWrite: true, settings: { on: false, back: null } }) };
    if (u.includes('state.json')) return { ok: true, status: 200, json: async () => state() }; if (down) return { ok: false, status: 502 };
    return u.includes(new Date(NOW).toISOString().slice(0, 7)) ? { ok: true, status: 200, json: async () => ({ trades: T }) } : { ok: false, status: 404 }; };
  try { globalThis.renderEvolve(host); await tick(); assert.match(box.innerHTML, /Paused\. Nothing is suggested/); assert.match(box.innerHTML, />Resume</); assert.match(box.innerHTML, /<small>zz/);
    down = true; globalThis.renderEvolve(host); await tick(); assert.match(box.innerHTML, /<small>zz/); assert.doesNotMatch(box.innerHTML, /No trade logged/);
  } finally { globalThis.fetch = keep.f; globalThis.document = keep.d; globalThis.setInterval = keep.s; }
});
test('a buried idea: trades that made money read as a plus, a small saving as a saving; an unread log is not an empty one', () => {
  const g = (saved) => P.page({ S: state({ graveyard: [{ idea: 'x', from: 'rolled back', at: NOW / 1000, why: 'w', n: 20, saved }] }), C: null, T: [], logged: 5, noLog: true }, {}, NOW);
  assert.match(g(-0.2), /20 trades, they made \+0\.20R each/); assert.match(g(0.1), /leaving them out saved \+0\.10R each/); assert.match(g(0.1), /could not be read/);
});
