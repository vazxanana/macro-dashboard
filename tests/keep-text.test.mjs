// node --test tests/keep-text.test.mjs: a form dialog with unsaved text asks before it closes (assets/ms-dialog.js msKeepText, 23 Dec 2026).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const read = (f) => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8'), js = read('assets/ms-dialog.js');
function make(answer) {
  const src = js.slice(js.indexOf('  const KEPT = new Set();'), js.indexOf('  window.msAsk = (label')), W = {}, asks = []; let leave;
  const window = { msConfirm: async () => { asks.push(1); return answer.yes; }, addEventListener: (n, f) => { W[n] = f; } }; new Function('window', src)(window);
  const L = {}, d = { open: true, addEventListener: (n, f) => { (L[n] ||= []).push(f); }, close() { d.open = false; fire('close', { target: d }); } };
  const fire = (n, e = {}) => { const ev = { target: d, prevented: false, preventDefault() { ev.prevented = true; }, ...e }; (L[n] || []).forEach((f) => f(ev)); return ev; };
  leave = () => { const e = { prevented: false, preventDefault() { e.prevented = true; } }; W.beforeunload(e); return e.prevented; };
  return { d, fire, asks, leave, k: window.msKeepText(d, { backdrop: true }) };
}
const settle = async () => { for (let i = 0; i < 6; i++) await null; };
test('nothing typed: Escape and the backdrop close it at once', async () => {
  const a = make({ yes: false }); assert.equal(a.fire('cancel').prevented, false); a.fire('pointerdown'); a.fire('click'); await settle(); assert.equal(a.d.open, false); assert.equal(a.asks.length, 0);
});
test('text typed: Escape asks, "Cancel" keeps the form, and leaving the page asks too', async () => {
  const w = { yes: false }, a = make(w); a.fire('input', { target: {} }); assert.equal(a.fire('cancel').prevented, true); await settle(); assert.equal(a.asks.length, 1); assert.equal(a.d.open, true); assert.equal(a.leave(), true);
  w.yes = true; a.fire('cancel'); await settle(); assert.equal(a.d.open, false); assert.equal(a.leave(), false);
});
test('a press that began inside the form and ended outside it is not the backdrop', async () => {
  const a = make({ yes: true }); a.fire('input', { target: {} }); a.fire('pointerdown', { target: {} }); a.fire('click'); await settle(); assert.equal(a.d.open, true); assert.equal(a.asks.length, 0);
});
test('the trade journal, the call dialog and the lesson dialog use it', () => {
  assert.match(read('assets/ms-tj.js'), /msKeepText\(d, \{ backdrop: true \}\)/); assert.match(read('market-structure.html'), /msKeepText\(dlg\)/); assert.match(read('backtest.html'), /msKeepText\(\$\('teachd'\)\)/);
});
