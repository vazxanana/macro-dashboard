'use strict';
// The Pine editors' suggestions (assets/pine-help.js, 24 Dec 2026): everything in the list runs in the site's own engine, and the caret logic.
const {test}=require('node:test'),assert=require('node:assert/strict');
const P=require('../assets/pine-help.js'),H=require('../assets/astraea-htf.js'),M=require('../assets/ms-script.js');
const B=Array.from({length:60},(_,i)=>({time:1700006400+i*3600,open:100+i%7,high:104+i%7,low:98+i%5,close:101+i%6,volume:10+i}));
const run=code=>H.runScript(code,B,M,3600,{},{scriptFirst:true,openScripts:true,market:'xau',mintick:.01});
// the caret (or a selection) is written as | in the samples
const cut=(s)=>{const [a,b,c]=s.split('|');return {src:a+b+(c??''),a:a.length,b:a.length+(c===undefined?0:b.length)};},at=(s,all)=>{const q=cut(s);return P.suggest(q.src,q.a,all);},names=(s,all)=>(at(s,all)?.items||[]).map(q=>q.n),sig=s=>{const q=cut(s);return P.signature(q.src,q.a);};

// an argument that fits each parameter's name
const ARG={title:'"t"',series:'close',source:'close',source1:'close',source2:'open',condition:'close>open',length:'5',number:'1.5',number0:'1',number1:'2',high:'high',low:'low',open:'open',close:'close',price:'100',color:'color.red',message:'"m"',id:'"L"',direction:'strategy.long',
  symbol:'syminfo.tickerid',timeframe:'"240"',expression:'close',x:'bar_index',y:'close',string:'"1,2"',str:'"1"',separator:'","',text:'"t"',formatString:'"{0}"',arg0:'1',arg1:'2',value:'1.0',position:'position.top_right',top_color:'color.red',bottom_color:'color.blue',top_value:'110',bottom_value:'90',
  x1:'bar_index',x2:'bar_index+1',y1:'1.0',y2:'2.0',left:'bar_index',right:'bar_index+1',top:'2.0',bottom:'1.0',year:'2024',month:'1',day:'1',time:'time',target:'"1"',replacement:'"2"',begin_pos:'0',mult:'2.0',factor:'3.0',percentage:'50',sigma:'6',offset:'0',number_:'1',base:'2',exponent:'3',angle:'1',start:'.02',inc:'.02',max:'.2',var:'close',num:'5',index:'0',plot1:'p1',plot2:'p2',transp:'20',red:'1',green:'2',blue:'3',size:'2'};
const DEF={'input.bool':'true','input.string':'"a"','input.source':'close','input.color':'color.red','input.timeframe':'"60"','input.session':'"0900-1700"','input.symbol':'"OANDA:XAUUSD"','input.time':'timestamp(2024,1,1)','input.text_area':'"a"'};
const SKIP=new Set(['indicator','strategy','runtime.error']);
function call(q,named){const ns=q.n.split('.')[0],a=q.params.filter(p=>!p.startsWith('[')&&p!=='…').map(p=>{
  if(p==='defval')return DEF[q.n]||'5';if(p==='id'){if(ns==='array')return 'A';if(ns==='line')return 'line.new(1,1.0,2,2.0)';if(ns==='label')return 'label.new(1,1.0)';if(ns==='box')return 'box.new(1,2.0,2,1.0)';}
  if(p==='table_id')return 'T';if(ns==='str'&&p==='source')return '"1,2"';if(p==='length'&&q.n==='ta.alma')return '5';return ARG[p]??'1';}).map((v,i)=>named?q.params.filter(p=>!p.startsWith('[')&&p!=='…')[i]+'='+v:v);if(q.n==='strategy.exit')a.push('stop=90');return `${q.n}(${a.join(', ')})`;}
test('every function in the list runs in our engine',()=>{
  const bad=[];for(const named of [false,true])for(const q of P.FN.values()){if(SKIP.has(q.n)||named&&q.params.includes('…'))continue;const code=`//@version=6\n${q.n.startsWith('strategy.')?'strategy':'indicator'}("x",overlay=true)\np1=plot(close)\np2=plot(open)\nA=array.from(1.0,2.0)\nvar T=table.new(position.top_left,3,3)\n${call(q,named)}`;
    try{const r=run(code);if(r.error)bad.push(q.n+': '+r.error);}catch(e){bad.push(q.n+': '+e.message+'   '+call(q,named));}}
  assert.deepEqual(bad,[]);
});
test('every value in the list is known to our engine',()=>{
  const bad=[];for(const q of P.LIST){if(q.k!=='val')continue;try{const r=run(`//@version=6\n${q.n.startsWith('strategy.')?'strategy':'indicator'}("x")\nz=${q.n}\nplot(close)`);if(r.error)bad.push(q.n+': '+r.error);}catch(e){bad.push(q.n+': '+e.message);}}
  assert.deepEqual(bad,[]);
});
test('suggestions: names, parts of names, the script\'s own, parameters; none in text or comments',()=>{
  assert.equal(names('x = ta.em|')[0],'ta.ema');assert.ok(names('x = ema|').includes('ta.ema'));assert.equal(names('fastLine = 1\nplot(fas|')[0],'fastLine');assert.ok(names('plot(close, tit|').includes('title='));
  assert.deepEqual(names('x = "ta.e|'),[]);assert.deepEqual(names('// ta.e|'),[]);assert.deepEqual(names('x = c|'),[]);assert.deepEqual(names('x = close|'),[]);assert.deepEqual(names('x = ta.e|ma'),[]);assert.deepEqual(names('x = 1.5|'),[]);
  assert.ok(names('x = |',true).length>10);assert.ok(names('strategy.|').includes('strategy.entry'));assert.deepEqual(names('[mid, up, dn] = ta.bb(close,20,2)\nplot(mi|').slice(0,1),['mid']);
  assert.equal(at('x = ta.em|').from,4);assert.equal(names('f(a, b) =>\n    a+b\nz = f|',true)[0],'f');
});
test('the help line follows the caret',()=>{
  assert.equal(sig('plot(ta.ema(close, |').n,'ta.ema');assert.equal(sig('plot(ta.ema(close, |').at,1);assert.equal(sig('plot(ta.ema(close, 5), |').n,'plot');assert.equal(sig('plot(ta.ema(close, 5), |').at,1);
  assert.equal(sig('plot(close, color=|').at,2);assert.equal(sig('plot("a,b", |').at,1);assert.equal(sig('x = 1 + |'),null);assert.equal(sig('f(a, len) =>\n    a\nf(1, |').params[1],'len');assert.equal(sig('math.max(1,2,3,|').at,2);
});
const key=(f,s,...m)=>{const {src,a,b}=cut(s),q=f(src,a,b,...m),out=src.slice(0,q.from)+q.put+src.slice(q.to);return q.a===q.b?out.slice(0,q.a)+'|'+out.slice(q.a):out.slice(0,q.a)+'|'+out.slice(q.a,q.b)+'|'+out.slice(q.b);};
test('a writing mistake is found with its line and the name probably meant; market matters are left to the run',()=>{
  const f=s=>{const src='//@version=6\nindicator("x")\n'+s;return P.fault(src,H.writingFault(src,M,{market:'xau'}));};
  assert.deepEqual(f('plot(clsoe)'),{line:3,message:'Unknown name "clsoe"',word:'clsoe',to:'close'});assert.equal(f('x = ta.emaa(close, 5)\nplot(x)').to,'ta.ema');assert.equal(f('fastLine = 1\nplot(fastLin)').to,'fastLine');
  assert.equal(f('plot(close').line,3);assert.equal(f('if close > open\nplot(1)').line,3);assert.equal(f('plot(zzqqyy)').to,null);
  assert.equal(f('plot(close)'),null);assert.equal(f('x = request.security("FOO:BAR", "D", close)\nplot(x)'),null);assert.equal(f('plot(ta.ema(close, 0))'),null,'a bad length is for the run to say');
});
test('code keys: comment, indent, and a new line that keeps or opens the block',()=>{
  assert.equal(key(P.comment,'a = 1|\nb'),'// a = 1|\nb');assert.equal(key(P.comment,'// a = 1|\nb'),'a = 1|\nb');assert.equal(key(P.comment,'|a\n    b|\nc'),'|// a\n//     b|\nc');assert.equal(key(P.comment,'//@version=6|'),'// //@version=6|');
  assert.equal(key(P.indent,'|a\n\nb|',false),'|    a\n\n    b|');assert.equal(key(P.indent,'|    a\n  b|',true),'|a\nb|');
  assert.equal(key(P.newline,'if close > open|'),'if close > open\n    |');assert.equal(key(P.newline,'    x = 1|'),'    x = 1\n    |');assert.equal(key(P.newline,'f(a) =>|'),'f(a) =>\n    |');assert.equal(key(P.newline,'x = if a|'),'x = if a\n    |');
  assert.equal(key(P.newline,'x = 1|'),'x = 1\n|');assert.equal(key(P.newline,'// if this|'),'// if this\n|');assert.equal(key(P.newline,'else|'),'else\n    |');assert.equal(key(P.newline,'iffy = 2|'),'iffy = 2\n|');
});

test('find and replace: letters, whole words, special signs, one edit for all', () => {
  const s = 'len = 5\nLen2 = len + my_len\nplot(len[1])';
  assert.deepEqual(P.finds(s, 'len').length, 5); assert.deepEqual(P.finds(s, 'len', { cs: true }).length, 4); assert.deepEqual(P.finds(s, 'len', { cs: true, word: true }).map((x) => x[0]), [0, 15, 33]);
  assert.deepEqual(P.finds(s, 'len[1]'), [[33, 39]]); assert.deepEqual(P.finds(s, ''), []); assert.deepEqual(P.finds('a.b axb', 'a.b'), [[0, 3]]);
  const L = P.finds(s, 'len', { cs: true, word: true }), q = P.swap(s, L, 'n$1'); assert.equal(s.slice(0, q.from) + q.put + s.slice(q.to), 'n$1 = 5\nLen2 = n$1 + my_len\nplot(n$1[1])'); assert.equal(P.swap(s, [], 'x'), null);
  assert.equal(P.nameAt(s, 16), 'len'); assert.equal(P.nameAt(s, 7), ''); assert.equal(P.nameAt(s, 6), '');
});

test('the bracket at the caret and its partner; brackets in text and comments do not count',()=>{
  const s='a = f(b[1], ")") // (';
  assert.deepEqual(P.pair(s,6),[5,s.indexOf(')',14)]);assert.deepEqual(P.pair(s,8),[7,9]);assert.deepEqual(P.pair(s,10),[9,7]);
  assert.equal(P.pair(s,s.length),null);assert.equal(P.pair(s,0),null);assert.deepEqual(P.pair('f(a',2),[1]);assert.deepEqual(P.pair('f(a]',4),[3]);
});
