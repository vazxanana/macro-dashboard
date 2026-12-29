import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const source = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const html = source('charts-pro.html');
const head = html.split('<script>').find(s => s.includes('window.CP_EARLY =')).split('</script>')[0];
async function boot({ phone = false, search = '', state, account = { u: 'a' } } = {}) {
  const calls = [], store = new Map();
  if (state) store.set('cp-state', JSON.stringify(state));
  const ctx = {
    URLSearchParams, AbortSignal, location: { search }, matchMedia: () => ({ matches: phone }),
    document: { documentElement: { dataset: {}, hasAttribute: () => false }, dispatchEvent() {} },
    CustomEvent: class {}, setTimeout() {}, clearTimeout() {}, addEventListener() {},
    localStorage: { getItem: k => store.get(k), setItem: (k,v) => store.set(k,v), removeItem: k => store.delete(k) },
    async fetch(url, opts = {}) {
      calls.push([url, opts.method || 'GET']);
      const data = url === '/api/me' ? { account } : { items: { lays: { n: 1, v: JSON.stringify([{id:'l',name:'Gold',state:{cells:[]}}]) } } };
      return { ok: true, json: async () => data };
    }
  };
  ctx.window = ctx;
  vm.runInNewContext(head, ctx);
  await ctx.MX_ME;
  vm.runInNewContext(source('assets/cp-sync.js'), ctx);
  return { ctx, calls, reads: () => calls.filter(([u,m]) => u === '/api/chart-state' && m === 'GET').length };
}

test('phone fetches only the default 4h candles, preserving saved timeframes and deep links', async () => {
  for (const [options, expected] of [
    [{phone:true}, 'xau&tf=4h'],
    [{phone:true,state:{cells:[{k:'eurusd',tf:'15m'}]}}, 'eurusd&tf=15m'],
    [{search:'?s=nas100&tf=5m'}, 'nas100&tf=5m'],
    [{}, 'xau&tf=1h']
  ]) {
    const {calls} = await boot(options);
    assert.deepEqual(calls.filter(([u]) => u.startsWith('/md/')), [['/md/bars?sym='+expected+'&n=500','GET']]);
  }
});

test('guests and shared views never prefetch a private layout', async () => {
  for (const options of [{account:null},{search:'?v=abc'},{search:'?live=1'}])
    assert.equal((await boot(options)).reads(), 0);
});

test('reuse the first read once, only for its own account', async () => {
  for (const u of ['a','b']) {
    const {ctx, reads} = await boot();
    assert.equal(reads(), 1);
    await ctx.CPSYNC.start(u, {markets: () => []});
    assert.equal(ctx.CPSYNC.status().s, 'on');
    assert.equal(ctx.CPSYNC.layouts()[0].name, 'Gold');
    assert.equal(reads(), u === 'a' ? 1 : 2);
    assert.equal(ctx.CP_EARLY.layout, undefined);
  }
});

test('only a previously synced layout for the verified user can bypass a slow refresh', async () => {
  for (const [owner, wait, revision] of [['a', 1800, true], ['a', 1800, false], ['b', 2500, true], [null, 2500]]) {
    const {ctx} = await boot({state:{cells:[{k:'xau',tf:'1h'}]}});
    if (owner) ctx.localStorage.setItem('cp-sync', JSON.stringify({u:owner,k:revision ? {state:{h:'prior'}} : {}}));
    let release, fire, delay, updated;
    ctx.CP_EARLY.layout.read = new Promise(resolve => { release = resolve; });
    ctx.setTimeout = (cb,ms) => { fire = cb; delay = ms; };
    const applied = new Promise(resolve => { updated = resolve; });
    const entry = ctx.CPSYNC.start('a',{markets:()=>[],narrow:()=>false,took:updated});
    assert.equal(delay, wait);
    if (owner === 'a') {
      assert.equal(await entry, false);
      assert.equal(ctx.CPSYNC.status().s, 'off');
      if (revision) ctx.CP_EARLY.resumeSync(); else fire();
      assert.equal(ctx.CP_EARLY.resumeSync, undefined);
    } else {
      assert.equal(ctx.CP_EARLY.resumeSync, undefined);
      fire();
      await entry;
    }
    release({ok:true,json:async()=>({items:{lays:{n:2,v:JSON.stringify([{id:'l',name:'Late',state:{}}])}}})});
    assert.ok((await applied).includes('lays'));
    assert.equal(ctx.CPSYNC.layouts()[0].name, 'Late');
  }
});

test('first paint defers overlays, uses fresh bars once and ignores replaced panels', () => {
  const script = source('assets/charts-pro.js');
  const js = script.slice(script.indexOf('  function finishLayers('),script.indexOf('  function draw(c)'));
  const frames = [], log = [], cell = { i:0,bars:[{time:1}] };
  const ctx = {
    requestAnimationFrame: f => frames.push(f), S:{n:1}, CELLS:[cell], performance,
    shown: c => c.bars, inds: c => log.push(c.t1), legend(){}, margins(){}, sessSoon(){}, mku(){}
  };
  vm.runInNewContext(js,ctx);
  ctx.queueLayers(cell);
  frames.shift()();
  assert.equal(cell.opening,true);
  assert.deepEqual(log,[]);
  cell.bars.push({time:2});
  ctx.queueLayers(cell);
  assert.equal(frames.length,1);
  frames.shift()();
  assert.equal(cell.opening,false);
  assert.deepEqual(log,[2]);
  frames.shift()();
  ctx.queueLayers(cell);
  ctx.CELLS[0] = {};
  frames.shift()(); frames.shift()();
  assert.deepEqual(log,[2]);
});

test('Desk panels load once from stamped chart templates, even on a stalled feed', async () => {
  const {deferPanels} = await import('../scripts/charts-pro-page.mjs');
  const tools = ['aureum-suite.mjs','desk-chat.js','cp-fund.js','companion-neural.js','companion-research.js','companion-avatar.js','companion-library.js','global-companion.js'];
  const sourceTags = [...tools,'mx-look.js'].map(file => '<script src="/assets/'+file+'"></script>').join('');
  const marked = deferPanels(sourceTags);
  assert.equal(marked.match(/data-xc-panel/g).length,tools.length);
  assert.ok(marked.endsWith('<script src="/assets/mx-look.js"></script>'));
  const loader = html.split('<script>').find(s => s.includes('template[data-xc-panel]')).split('</script>')[0];
  for (const first of ['timer','paint']) {
    const loaded = [];
    let fallback;
    const templates = [...tools,'other.js'].map(file => ({
      content: {querySelector: () => ({type:file.endsWith('mjs')?'module':'',getAttribute:()=>'/assets/'+file+'?v=0123456789'})}
    }));
    const ctx = {window:{CP_EARLY:{}},document:{
      querySelectorAll:()=>templates, createElement:()=>({}), head:{appendChild: s => loaded.push(s)}
    },setTimeout(fn){fallback=fn;},clearTimeout(){}};
    vm.runInNewContext(loader,ctx);
    assert.equal(loaded.length,0);
    const paint = ctx.window.CP_EARLY.startPanels;
    if (first === 'timer') fallback(); else paint();
    assert.equal(loaded.length,tools.length);
    fallback(); paint();
    assert.equal(loaded.length,tools.length);
    assert.equal(loaded[0].type,'module');
    assert.ok(loaded.every(s => s.async === false));
    assert.deepEqual(loaded.map(s => s.src.split('/')[2].split('?')[0]), tools);
  }
});

test('opening dimensions are applied before the first chart is constructed', () => {
  const opening = source('assets/charts-pro.js').split('function start() {')[1].split('mkCell(i)')[0];
  assert.match(opening, /document.body.dataset.wl = S.wl/);
  assert.match(opening, /desktopFloat\(\)/);
  assert.match(opening, /sizeGrid\(initialLayout\)/);
});
