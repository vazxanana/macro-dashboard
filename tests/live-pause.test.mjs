// 23 Dec 2026: Pause on the Live page works whatever is typed in the risk form, and saves nothing else
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
const LS = createRequire(import.meta.url)('../api/_live-settings.js'), page = fs.readFileSync(new URL('../live.html', import.meta.url), 'utf8');
const grab = (name) => { const i = page.indexOf('  function ' + name + '('); return page.slice(i, page.indexOf('\n  }\n', i) + 5); };
async function press(on, { typed = '', server = (s) => ({ settings: LS.clean(s) }), saved = { v: 1, at: 'x', paused: !on, riskBy: { nas100: 0.01 }, rules: { f1: true } } } = {}) {
  const els = {}, $ = (id) => els[id] || (els[id] = { textContent: '', attr: {}, setAttribute(k, v) { this.attr[k] = v; } }); $('save-msg').textContent = typed;
  const S = { cfg: { settings: saved, live: {} }, form: { nas100: 0 } }; let sent, forms = 0;
  const fetch = async (u, o) => { sent = JSON.parse(o.body).settings; try { return { ok: true, json: async () => server(sent) }; } catch (e) { return { ok: false, status: 400, json: async () => ({ error: e.message }) }; } };
  const run = new Function('$', 'S', 'fetch', 'renderForm', 'renderState', grab('effective') + grab('savePause') + page.match(/  function paintPause\(\).*\n/)[0] + 'return savePause;')($, S, fetch, () => forms++, () => {});
  await run(on); return { sent, S, forms, msg: $('save-msg').textContent, btn: $('pause') };
}
test('a half-typed risk neither blocks the pause nor is saved with it', async () => {
  const r = await press(true, { typed: 'Not saved yet' });
  assert.equal(r.sent.paused, true); assert.deepEqual(r.sent.riskBy, { nas100: 0.01 }); assert.equal(r.S.cfg.settings.paused, true);
  assert.equal(r.forms, 0, 'what is typed stays'); assert.match(r.msg, /^Not saved yet: your other changes\. Paused/); assert.equal(r.btn.attr['aria-pressed'], 'true');
});
test('with nothing typed the form follows; a failed pause says the bot is not paused', async () => {
  const r = await press(false); assert.equal(r.forms, 1); assert.match(r.msg, /^Trading again/);
  const f = await press(true, { server: () => { throw new Error('offline'); } }); assert.match(f.msg, /^Not saved: the bot is NOT paused/); assert.equal(f.S.cfg.settings.paused, false); assert.equal(f.btn.disabled, false);
});
test('a limit is told in the unit of the page', () => {
  assert.throws(() => LS.clean({ riskBy: { nas100: 0 } }), /between 0\.05 % and 3 %/); assert.throws(() => LS.clean({ dayStop: 0.9 }), /between 5 % and 50 %/); assert.throws(() => LS.clean({ stopLine: 0 }), /between 1 and 1000000000/);
});
test('a refresh that began before a save never brings the old settings back', () => {
  assert.equal(page.match(/S\.cfg\.settings = j\.settings; S\.saves = \(S\.saves \|\| 0\) \+ 1;/g).length, 2);
  assert.match(page, /if \(saves !== \(S\.saves \|\| 0\) && S\.cfg\) cfg\.settings = S\.cfg\.settings;/);
});
