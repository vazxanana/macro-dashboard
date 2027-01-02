import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const req = createRequire(import.meta.url), read = (f) => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const S = req('../assets/cp-strategy.js'); globalThis.window = globalThis; const A = req('../assets/astraea-ask.js');

test('ink is the pets\' skin and the bubbles a choice, with the drawn body kept for a browser without WebGL', () => {
  const pet = read('assets/companion-avatar.js'), mol = read('assets/glass-molecule.js');
  for (const k of ['saturn', 'hyperion', 'atassa']) assert.match(pet, new RegExp('tint=\\{[^}]*' + k + ':\\['));
  assert.match(pet, /aureum\.pet\.skin\.v2/); assert.match(pet, /function moon\(\)/);
  assert.match(mol, /if \(!gl\) return null/); assert.match(mol, /prefers-reduced-motion/); assert.match(mol, /document\.hidden/);
});
test('Smoked glass is Astraea\'s main look and the others stay a choice', () => {
  const js = read('assets/astraea-appearance.js'), page = read('tester.html');
  assert.match(js, /defaults=\{mode:'glass'/); assert.match(page, /data-astraea-mode="glass"/);
  for (const m of ['glass', 'hydrogen', 'precision', 'obsidian', 'eclipse', 'quantum']) assert.ok(page.includes(`<option value="${m}">`), m);
});
test('the reader keeps the side and the numbers a trader names', () => {
  const set = (q) => { const x = A.parse('test ' + q); assert.equal(x && x.kind, 'test', q); return x.set; };
  assert.deepEqual([set('EMA 9/21 long').side, set('short breakout on gold').side, set('longs and shorts breakout').side, set('breakout on gold').side], ['long', 'short', 'both', undefined]);
  assert.deepEqual(set('Buy gold on 1h when RSI comes back above 30, stop 1.5 ATR, target 2R').p, { n: 14, lo: 30, hi: 70 });
  assert.equal(set('a breakout of the last 40 highs').p.n, 40); assert.deepEqual(set('fast 10 and slow 30 average cross').p, { fast: 10, slow: 30 });
  assert.equal(set('Long EMA 9/21 cross, 1.5 ATR stop, 3R target, risk 0.25%').side, 'long');
  const no = A.parse('test price above the 200 ema'); assert.equal(no.kind, 'blocked'); assert.ok(no.rest.includes('200'));
});
test('walk-forward says what is left of the training average on unseen candles', () => {
  const B = Array.from({ length: 6000 }, (_, i) => { const c = 100 + Math.sin(i / 12) * 8; return { time: i * 900, open: c, high: c + .1, low: c - .1, close: c }; });
  const r = S.walkForward(B, { rule: 'donch', p: { n: 7 }, oos: 30 }), done = r.folds.filter((f) => f.pick && f.validation.n);
  assert.equal(r.held, done.filter((f) => f.validation.mean > 0).length); assert.ok(Math.abs(r.efficiency - r.stats.mean / r.trainMean) < 1e-9);
});
test('without a graphics card the glass is not built and the drawn body stays', () => {
  const build = (name) => { let made = 0, lost = 0; const win = {}, gl = { getExtension: (n) => n === 'WEBGL_debug_renderer_info' ? { UNMASKED_RENDERER_WEBGL: 1 } : { loseContext() { lost++; } }, getParameter: () => name,
    createShader() { made++; return {}; }, shaderSource() {}, compileShader() {}, getShaderParameter: () => false, createProgram() {} };
    new Function('window', 'document', read('assets/glass-molecule.js'))(win, { createElement: () => ({ getContext: () => gl }) }); return [win.AureumMolecule({}, {}), made, lost]; };
  assert.deepEqual(build('ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero)), SwiftShader driver)'), [null, 0, 1]);
  assert.equal(build('ANGLE (Apple, Apple M2)')[1], 2);
});
test('the ink skin draws without a graphics card and the button offers all three', () => {
  const pet = read('assets/companion-avatar.js'), src = []; assert.match(pet, /SKINS=\['ink','bubbles','original'\]/);
  const gl = { getExtension: () => ({ UNMASKED_RENDERER_WEBGL: 1, loseContext() {} }), getParameter: () => 'SwiftShader', createShader: () => ({}), shaderSource(x, s) { src.push(s); }, compileShader() {}, getShaderParameter: () => false, createProgram: () => ({}) }, win = {};
  new Function('window', 'document', read('assets/glass-molecule.js'))(win, { createElement: () => ({ getContext: () => gl }) }); win.AureumMolecule({}, { ink: true });
  assert.equal(src.length, 2); assert.match(src[1], /uniform float t,z0,sq,by,bl,D,M/);
});

test('Saturn renders its Shadow fallback without a vortex, leaving both other portraits alone', () => {
  const win = {};
  new Function('window', read('assets/companion-avatar.js'))(win);
  const {make} = win.AureumCompanionAvatar;
  const saturn = make(true);
  assert.match(saturn, /ac-saturn-shadow/);
  assert.match(saturn, /ac-core.*ac-eye-left.*ac-eye-right/);
  assert.doesNotMatch(saturn, /ac-disk|ac-vortex|ac-swirl|ac-filament|ac-infall|<circle|<ellipse|radialGradient/);
  assert.equal(saturn.split('class="ac-eye-light"').length-1,2);
  assert.notEqual(saturn, make(true), 'paint IDs are unique for each portrait');
  assert.match(make(false), /ac-swirl/);
  assert.match(make('atassa'), /ac-quasar/);
});
test('Saturn has no skin switcher, ignores old choices and preserves other pets’ defaults', () => {
  const source = read('assets/companion-avatar.js');
  function setup(companion, saved) {
    const storage = {getItem: () => saved, setItem: (_, v) => {saved = v;}};
    const mount = new Function('window', 'document', 'localStorage', 'requestIdleCallback',
      source.slice(source.indexOf('function mountSkin('), source.indexOf('function attach(root,')) + ';return mountSkin;'
    )({requestIdleCallback: true}, {createElement: () => ({})}, storage, () => 1);
    let button;
    mount({dataset:{companion}}, {}, {append(b){button=b;}});
    return button;
  }
  for(const saved of [undefined,'original','ink','bubbles'])assert.equal(setup('saturn',saved),undefined);
  assert.equal(setup('hyperion','bubbles').textContent, 'Skin: bubbles');
  assert.equal(setup('hyperion').textContent, 'Skin: ink');
  assert.equal(setup('atassa').textContent, 'Skin: ink');
});

test('Saturn uses the transparent smoke shader without changing the other ink portraits',()=>{
 const shader=shadow=>{
  const src=[],win={};
  const gl={getExtension:()=>null,createShader:()=>({}),shaderSource(_,s){src.push(s);},compileShader(){},getShaderParameter:()=>false,createProgram:()=>({})};
  new Function('window','document',read('assets/glass-molecule.js'))(win,{createElement:()=>({getContext:()=>gl})});
  win.AureumMolecule({}, {ink:true,shadow});
  return src[1];
 };
 const eyes=s=>s.match(/vec2 e=u-vec2.*?M\*\.75\);/)?.[0];
 assert.ok(eyes(shader(false)));
 assert.equal(eyes(shader(true)),eyes(shader(false)));
 assert.doesNotMatch(shader(true),/float core=|float d=length/);
 assert.match(shader(false),/float core=/);
});
