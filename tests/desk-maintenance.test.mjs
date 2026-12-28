import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const read = file => readFileSync(new URL('../' + file, import.meta.url), 'utf8');
const page = read('market-structure.html');

test('Desk display timers stop in hidden tabs and resume once on return', () => {
  const handlers = {}, jobs = new Map();
  let id = 0, calls = 0;
  const target = { addEventListener(name, fn) { handlers[name] = fn; } };
  const ctx = { document: target, window: target, setTimeout(fn) { jobs.set(++id, fn); return id; }, clearTimeout(i) { jobs.delete(i); } };
  vm.runInNewContext(page.slice(page.indexOf('  function visibleTimer('), page.indexOf('  function keyLevels()')), ctx);
  ctx.visibleTimer(() => calls++, 1, 50);
  function fire() { const [i, fn] = jobs.entries().next().value; jobs.delete(i); fn(); }
  fire(); assert.equal(calls, 1);
  target.hidden = true; handlers.visibilitychange(); assert.equal(jobs.size, 0);
  target.hidden = false; handlers.visibilitychange(); handlers.pageshow({ persisted: true });
  assert.equal(jobs.size, 1); fire(); assert.equal(calls, 2);
  handlers.pagehide(); assert.equal(jobs.size, 0);
});

test('Sign out keeps the screen locked on failure and reloads after confirmation', async () => {
  let retry, shield, reloads = 0, success = false;
  const ctx = {
    window: { MS_API: '/api/', msForgetCt() {} }, navigator: {}, AbortController, setTimeout, clearTimeout,
    sessionStorage: {removeItem() {}}, localStorage: {removeItem() {}},
    document: {body:{append() {}},createElement(tag){
      const el = { setAttribute() {}, append() {}, style: {}, showModal(){ this.open = true; }, focus() {} };
      if (tag === 'button') retry = el;
      if (tag === 'dialog') shield = el;
      return el;
    }},
    location: { reload(){ reloads++; } },
    fetch: async () => ({ok:success,json:async()=>({ok:success})})
  };
  vm.runInNewContext(page.slice(page.indexOf('window.msSignOut = function'),page.indexOf('// sign out asked by another page')),ctx);
  ctx.window.msSignOut();
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(shield.open,true); assert.equal(retry.disabled,false); assert.equal(reloads,0);
  success=true; await retry.onclick(); assert.equal(reloads,1);
});

test('Public widgets and the practice lab load on demand', () => {
  const app = read('out/welcome/app.js');
  const html = read('out/welcome/index.html');
  assert.match(html,/connect-src 'self'; frame-src 'self'; object-src 'none'/);
  assert.equal((html.match(/<iframe data-feed=/g)||[]).length,5);
  assert.ok(app.includes('nearby.observe(f)') && app.includes('nearby.unobserve(entry.target)'));
  assert.ok(app.includes("if(!practicePrices)practicePrices=get('sample.json')"));
  const closes=JSON.parse(read('out/welcome/sample.json')).xau.slice(-150);
  assert.equal(closes.length,150); assert.ok(closes.every(b=>Number.isFinite(b[1])));
});
