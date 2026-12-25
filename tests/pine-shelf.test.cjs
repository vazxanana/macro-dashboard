'use strict';
// The open-source libraries the site ships (pine-lib/) and what fetches them (assets/pine-shelf.js, 25 Dec 2026)
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const M=require('../assets/ms-script.js'),H=require('../assets/astraea-htf.js');
const DIR=path.join(__dirname,'../pine-lib'),NAMES=JSON.parse(fs.readFileSync(DIR+'/index.json','utf8'));
const B=Array.from({length:300},(_,i)=>{const c=100+10*Math.sin(i/9)+i/50,o=100+10*Math.sin((i-1)/9)+(i-1)/50;return {time:Date.UTC(2024,0,1)/1000+i*3600,open:o,high:Math.max(o,c)+1,low:Math.min(o,c)-1,close:c,volume:1000+i};});
const run=(code,opts={})=>H.runScript(code,B,M,3600,{}, {scriptFirst:true,executionModel:'tradingview-ohlc',market:'btcusd',mintick:.01,...opts});
const lib=(name,body)=>`//@version=5\nlibrary("${name}")\n${body}`,use=(body)=>`//@version=5\nindicator("t")\nimport a/L/1 as l\n${body}`;

test('every file is in the list, declares its library and is under the Mozilla licence, none under a non-commercial one',()=>{
  const files=fs.readdirSync(DIR,{withFileTypes:true}).filter(d=>d.isDirectory()).flatMap(d=>fs.readdirSync(DIR+'/'+d.name).map(f=>d.name+'/'+f.replace(/\.pine$/,'')));
  assert.deepEqual([...files].sort(),[...NAMES].sort());assert.ok(NAMES.length>600);
  for(const n of NAMES){const t=fs.readFileSync(`${DIR}/${n}.pine`,'utf8');assert.match(t,/^[ \t]*library[ \t]*\(/m,n);assert.match(t,/mozilla\.org\/MPL\/2\.0|Mozilla Public License/i,n);assert.doesNotMatch(t.slice(0,1500),/CC[ -]BY-NC|licenses\/by-nc/i,n);}
});
test('a library is fetched when a script imports it, with what it imports itself, and once only',async()=>{
  const asked=[],files={'index.json':JSON.stringify(['a/One','b/Two']),'a/One.pine':lib('One','import b/Two/3 as t\nexport f() => t.g() + 1'),'b/Two.pine':lib('Two','export g() => 41')};
  global.AstraeaHTF=H;global.fetch=async u=>{const k=u.replace('/pine-lib/','');asked.push(k);return {ok:k in files,status:404,text:async()=>files[k],json:async()=>JSON.parse(files[k])};};
  delete require.cache[require.resolve('../assets/pine-shelf.js')];require('../assets/pine-shelf.js');
  const code='//@version=5\nindicator("t")\nimport A/one/7 as o\nplot(o.f())';
  await global.PineShelf.stock(code,[]);await global.PineShelf.stock(code,[]);
  assert.deepEqual(asked,['index.json','a/One.pine','b/Two.pine']);
  const r=run(code,{librarySources:H.savedLibraries(code,[])});assert.equal(r.plots[0].v.at(-1),42);
  assert.ok(r.notes.some(n=>/Open-source libraries used: .*a\/One/.test(n)));
  await global.PineShelf.stock('//@version=5\nindicator("t")\nimport who/Nobody/1\nplot(1)',[]);assert.equal(asked.length,3);
  delete global.PineShelf;delete global.AstraeaHTF;
});
test('the member’s own saved copy comes before the shelf',()=>{
  const code=use('plot(l.f())'),shelf=new Map([['a/l',lib('L','export f() => 1')]]);
  assert.equal(run(code,{librarySources:H.savedLibraries(code,[lib('L','export f() => 2')],shelf)}).plots[0].v.at(-1),2);
  assert.equal(run(code,{librarySources:H.savedLibraries(code,[],shelf)}).plots[0].v.at(-1),1);
});
test('exported functions read their library’s own top-level variables; its demo stays out',()=>{
  const L=lib('L','body = close - open\nvar list = array.new<float>()\nlist.push(close)\nint n = 0\nif close > open\n    n := 5\nexport size() => array.size(list)\nexport both() => body + n\nplot(77)\nlabel.new(bar_index, 1, "demo")');
  const r=run(use('plot(l.size())\nplot(l.both())\nn = 9\nplot(n)'),{librarySources:{'a/L/1':L}}),b=B.at(-1);
  assert.equal(r.plots.length,3);assert.equal(r.plots[0].v.at(-1),300);assert.ok(Math.abs(r.plots[1].v.at(-1)-(b.close-b.open+(b.close>b.open?5:0)))<1e-9);assert.equal(r.plots[2].v.at(-1),9);assert.equal((r.drawings||[]).length,0);
});
test('a comma as a default value, a function called method, a function and a method of one name',()=>{
  const L=lib('L','export join(string a, string sep = ",") => a + sep\nexport method (int i) => i * 2\nexport add(float a, float b) => a + b\nexport method add(array<float> a, float b) => array.sum(a) + b');
  const r=run(use('plot(l.join("x") == "x," ? 1 : 0)\nplot(l.method(4))\nplot(l.add(1.0, 2.0))\nq = array.from(1.0, 2.0)\nplot(q.add(3.0))'),{librarySources:{'a/L/1':L}});
  assert.deepEqual(r.plots.map(p=>p.v.at(-1)),[1,8,3,6]);
});
test('break and continue inside if and switch; +1 as the value of an if',()=>{
  const r=run('//@version=5\nindicator("t")\nn = 0\nfor i = 0 to 9\n    if i == 2\n        continue\n    switch\n        i == 6 => break\n        => n += 1\nx = if close > 0\n    +1\nelse\n    -1\nplot(n)\nplot(x)');
  assert.deepEqual(r.plots.map(p=>p.v.at(-1)),[5,1]);
});
test('the site’s own versions of enhanced_ta, arraymethods, _matrix and the first DebugConsole',()=>{
  const v=c=>run('//@version=5\nindicator("t")\n'+c).plots.map(p=>p.v.at(-1));
  const [ma,mid,up,low,osc,over,under,n]=v('import HeWhoMustNotBeNamed/enhanced_ta/14 as eta\n[m, u, l] = eta.dc(20)\n[o, a, b] = eta.oscillator("rsi", 14, 14, 28)\nplot(eta.ma(close, "sma", 5) - ta.sma(close, 5))\nplot(m)\nplot(u)\nplot(l)\nplot(o)\nplot(a)\nplot(b)\nplot(eta.multibands(numberOfBands = 4).size())');
  assert.equal(ma,0);assert.ok(low<mid&&mid<up&&Math.abs(mid-(up+low)/2)<1e-9);assert.ok(osc>=0&&osc<=100&&over>under);assert.equal(n,9);
  assert.deepEqual(v('import HeWhoMustNotBeNamed/arraymethods/1\nvar q = array.new<float>()\nq.push(close, 3)\nplot(q.size())\nif barstate.islast\n    q.flush()\nplot(q.size())'),[3,0]);
  assert.deepEqual(v('import HeWhoMustNotBeNamed/_matrix/5 as ma\nvar m = matrix.new<float>()\nma.unshift(m, array.from(1.0, 2.0), 4)\nplot(m.rows())'),[4]);
  const r=run('//@version=5\nindicator("t")\nimport RicardoSantos/DebugConsole/2 as console\n[T, C] = console.init(5)\nconsole.queue_one(C, "hello")\nconsole.update(T, C)\nplot(array.size(C))');assert.equal(r.plots[0].v.at(-1),5);
});
test('a script’s own push for one kind of list leaves the built-in one for other calls',()=>{
  const v=c=>run('//@version=5\nindicator("t")\n'+c).plots.map(p=>p.v.at(-1));
  assert.deepEqual(v('import HeWhoMustNotBeNamed/arraymethods/1\nvar q = array.new<line>()\nif barstate.isfirst\n    q.push(line.new(1, 2, 3, 4))\nplot(q.size())'),[1]);
  assert.deepEqual(v('method push(array<float> this, float a, int most) =>\n    this.unshift(a + most)\nvar q = array.new<float>()\nif barstate.isfirst\n    q.push(5.0)\n    q.push(1.0, 2)\nplot(q.size())\nplot(q.first())\nplot(q.last())'),[2,3,5]);
});
