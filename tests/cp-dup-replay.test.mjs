import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const draw = fs.readFileSync(new URL('../assets/ms-draw.js', import.meta.url), 'utf8');
const js = fs.readFileSync(new URL('../assets/charts-pro.js', import.meta.url), 'utf8');
const css = fs.readFileSync(new URL('../assets/charts-pro.css', import.meta.url), 'utf8');

test('Ctrl+D duplicates the selected drawing, without its lock or alert (15 Dec 2026)', () => {
  assert.ok(draw.includes('function dupSel()') && draw.includes('delete c.lock; delete c.alert; delete c.fired;'), 'the copy sheds its lock and alert');
  assert.ok(draw.includes("data-m=\"dup\"") && draw.includes("k === 'dup') dupSel()"), 'in the right-click menu (Ctrl+D is the browser bookmark key, so no shortcut)');
  assert.ok(!draw.includes("e.code === 'KeyD' && SEL"), 'no Ctrl+D shortcut');
  assert.ok(!js.includes('<dt>Ctrl + D</dt>'), 'the Keys card no longer lists Ctrl+D');
});
test('the replay dock has drawn icons, a play button in the accent, speed and exit pills (15 Dec 2026)', () => {
  assert.ok(js.includes('const RP_IC = {') && js.includes('class="rpi rpp" data-rp="play"'), 'icons, not glyphs');
  const block=/  function rpText\(c\) \{[\s\S]*?\n  \}/.exec(js)?.[0];
  assert.ok(block,'the replay dock has a renderer');
  const controls=new Map(), get=key=>{if(!controls.has(key))controls.set(key,{setAttribute(k,v){this[k]=v;}});return controls.get(key);};
  const paint=new Function('$','RP_IC','C','trueT','tzOf','tfOf',block+'\nreturn rpText;')(get,{play:'play icon',pause:'pause icon'},{crossLabel:String},(c,t)=>t,()=>0,()=>({sec:60}));
  const c={el:{},replay:{bars:[{time:100},{time:160}],at:0,start:0,play:null,speed:1}};
  const play=get('[data-rp="play"]');
  paint(c);
  assert.deepEqual([play.innerHTML,play['aria-label'],play.disabled],['play icon','Play',false]);
  c.replay.play=0; // a valid timer can be falsy
  paint(c);
  assert.deepEqual([play.innerHTML,play['aria-label']],['pause icon','Pause']);
  c.replay.at=1;c.replay.play=null;paint(c);
  assert.equal(play.disabled,true,'no play control at the end of replay');
  assert.ok(css.includes('.cp-rp button.rpp { width: 40px;') && css.includes('.cp-rp button[data-rp="exit"] { height: 30px;'), 'the dock\'s look');
});
