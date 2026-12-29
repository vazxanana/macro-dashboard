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
  x1:'bar_index',x2:'bar_index+1',y1:'1.0',y2:'2.0',left:'bar_index',right:'bar_index+1',top:'2.0',bottom:'1.0',year:'2024',month:'1',day:'1',time:'time',regex:'"1"',target:'"1"',replacement:'"2"',begin_pos:'0',mult:'2.0',factor:'3.0',percentage:'50',sigma:'6',offset:'0',number_:'1',base:'2',exponent:'3',angle:'1',start:'.02',inc:'.02',max:'.2',var:'close',num:'5',index:'0',plot1:'p1',plot2:'p2',transp:'20',red:'1',green:'2',blue:'3',size:'2'};
const DEF={'input.bool':'true','input.string':'"a"','input.source':'close','input.color':'color.red','input.timeframe':'"60"','input.session':'"0900-1700"','input.symbol':'"OANDA:XAUUSD"','input.time':'timestamp(2024,1,1)','input.text_area':'"a"'};
const SKIP=new Set(['indicator','strategy','runtime.error']);
function call(q,named){const ns=q.n.split('.')[0],a=q.params.filter(p=>!p.startsWith('[')&&p!=='…').map(p=>{
  if(q.n==='strategy.risk.allow_entry_in')return 'strategy.direction.long';
  if(q.n.startsWith('strategy.risk.')&&p==='type')return 'strategy.cash';
  if(q.n==='ta.pivot_point_levels')return p==='type'?'"Traditional"':'timeframe.change("1D")';
  if(q.n==='request.security_lower_tf'&&p==='timeframe')return '"60"';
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

test('text and comments keep their contents out of suggestions, signatures and bracket matching',()=>{
  for(const [start,end] of [['"""','"""'],["'''","'''"],['/*','*/'],['"','"']]){
    const prefix='s = '+start+'\n  ghostName = 1\n  ta.sm';
    const src=prefix+'\n  plot(\n  '+end+'\nplot(close)';
    assert.equal(P.suggest(src,prefix.length,true),null);
    assert.equal(P.signature(src,src.indexOf('plot(')+5),null);
    assert.equal(P.pair(src,src.indexOf('plot(')+5),null);
    assert.ok(!names(src+'\nx = ghostN|').includes('ghostName'));
    assert.equal(names(src+'\nx = ta.em|')[0],'ta.ema');
    assert.deepEqual(P.pair(src,src.length),[src.length-1,src.lastIndexOf('(')]);
  }
  assert.equal(sig('str.repeat("x", 2, sep|').at,2);
  assert.ok(names('str.repeat("x", 2, sep|').includes('separator='));
});

test('split statements preserves scope and leaves semicolons inside text and comments alone',()=>{
  const src='indicator("a;b")\nif close > open\n    x = 1;  y = 2; z = "a;b"; // ;\ns = """a\nb; c"""\nplot(close)';
  const changed=P.splitStatements(src);
  assert.equal(changed,src.replace('1;  y = 2; z = "a;b";','1\n    y = 2\n    z = "a;b"'));
  assert.equal(P.splitStatements(changed),changed);
  assert.equal(P.splitStatements('x = f(a;b)\r\n\tc = 1; d = 2'), 'x = f(a;b)\r\n\tc = 1\r\n\td = 2');
  assert.equal(H.writingFault(src,M,{market:'xau'}).line,3);
  assert.equal(H.writingFault(changed,M,{market:'xau'}),null);
});

test('indent pasted single-line na guards without changing valid conditions or text',()=>{
  const source='if na(level) : active := false\n    if not na(id) line.delete(id)\nif na(id) or na(level)\n    x := 1\ns = """\nif na(x) : y := false\n"""';
  assert.equal(P.expandGuards(source),source.replace(' : active','\n    active').replace(' line.delete','\n        line.delete'));
});

test('all TA suggestions produce identical series with named and positional arguments',()=>{
  const tuples={'ta.macd':3,'ta.supertrend':2,'ta.bb':3,'ta.kc':3,'ta.dmi':3};
  for(const q of P.FN.values()){
    if(!q.n.startsWith('ta.'))continue;
    const vars=['a','b','c'].slice(0,tuples[q.n]||1);
    const lhs=vars.length===1?'a':'['+vars+']';
    const plots=q.n==='ta.pivot_point_levels'?'plot(array.get(a,0))':vars.map(x=>'plot('+x+')').join('\n');
    const values=named=>run('//@version=6\nindicator("Named")\n'+lhs+'='+call(q,named)+'\n'+plots).plots.map(p=>p.v);
    assert.deepEqual(values(true),values(false),q.n);
  }
});

test('named oscillator inputs survive higher-timeframe evaluation and trigger orders',()=>{
  const code='//@version=6\nstrategy("Momentum")\n'+
    '[s,m,c]=request.security("", "240", [ta.stoch(source=close,peak=high,valley=low,period=3),ta.mfi(series=close,length=3),ta.cmo(series=close,length=3)])\n'+
    'if s>0 and not na(m) and not na(c)\n    strategy.entry("L",strategy.long)\n'+
    'plot(s)\nplot(m)\nplot(c)\nplot(strategy.position_size)';
  const named=run(code),plain=run(code.replace(/(source|peak|valley|period|series|length)=/g,''));
  assert.deepEqual(named.plots.map(p=>p.v),plain.plots.map(p=>p.v));
  assert.ok(named.plots[3].v.includes(1));
});

test('Woodie pivots reject developing mode with a line and a corrective suggestion',()=>{
  const code='//@version=6\nindicator("Woodie")\na=ta.pivot_point_levels("Woodie",timeframe.change("1D"),developing=true)\nplot(a.get(0))';
  assert.throws(()=>run(code),e=>e.line===3&&/developing=false/.test(e.message));
  assert.ok(run(code.replace('true','false')).plots[0].v.some(Number.isFinite));
});

test('volume suggestions insert series names and price-only WAD needs no volume',()=>{
  for(const key of ['obv','accdist','pvt','nvi','pvi','iii','wvad','wad']){
    assert.ok(P.LIST.some(q=>q.k==='val'&&q.n==='ta.'+key));
  }
  const noVolume=B.map(({volume,...b})=>b);
  const study=expr=>H.runScript('//@version=6\nindicator("Volume")\nplot('+expr+')',noVolume,M,3600,{},{market:'xau'});
  const wad=study('ta.wad');
  assert.ok(wad.plots[0].v.some(v=>v>0));
  assert.ok(!wad.notes.some(n=>/no positive volume/.test(n)));
  const volume=study('ta.obv+ta.pvt');
  assert.equal(volume.notes.filter(n=>/no positive volume/.test(n)).length,1);
});

test('named help tracks nested expressions, tuples and out-of-order fields',()=>{
  assert.equal(sig('plot(close, color=color.new(color.blue, 70)|').at,2);
  assert.equal(sig('request.security(expression=[ta.sma(close, 5), high[1]]|').at,2);
  assert.equal(sig('plot(close, color=(close > open ? color.green : color.red)|').at,2);
  assert.equal(sig('strategy.exit("x", stop=math.min(low,low[1]), |').at,1);
  assert.equal(sig('strategy.close("x", immediately=|').at,5);
});
test('completion offers only available parameters at the start of an argument',()=>{
  const args=s=>(at(s,true)?.items||[]).filter(x=>x.k==='arg').map(x=>x.n);
  assert.deepEqual(args('plot(close, color=color.new(color.blue, 70), // title=unused\n  |').sort(),
    ['title=','linewidth=','style=','offset=','display='].sort());
  assert.deepEqual(args('plot(close, color=col|'),[]);
  assert.deepEqual(args('plot(close, col|, color=color.blue)'),[]);
  assert.deepEqual(args('plot(close, col|)\nplot(close, color=color.blue)'),['color=']);
  assert.deepEqual(args('plot(close, close==open ? col|'),[]);
  assert.deepEqual(args('plot(close, color=color.red, col|'),[]);
  assert.deepEqual(args('plot(close, tit| = "Existing")'),[]);
  assert.deepEqual(args('strategy.close("L", imm|'),['immediately=']);
  assert.deepEqual(args('f(float price, int length)=>price*length\nf(close, len|'),['length=']);
  assert.deepEqual(args('plot(close, color=color.red, lin|'),['linewidth=']);
  assert.ok(args('strategy.exit("X", "L", |').includes('comment_trailing='));
});

test('trade inspection completions distinguish open lots from closed trades',()=>{
  const common=['entry_id','entry_comment','entry_price','entry_bar_index','entry_time','size','profit','profit_percent','commission','max_runup','max_runup_percent','max_drawdown','max_drawdown_percent'];
  const exits=['exit_id','exit_comment','exit_price','exit_bar_index','exit_time'];
  for(const kind of ['opentrades','closedtrades']){
    const prefix='strategy.'+kind+'.';
    const offered=names('plot('+prefix+'|');
    for(const field of [...common,...exits]){
      const key=prefix+field,available=kind==='closedtrades'||common.includes(field);
      assert.equal(offered.includes(key),available,key);
      if(available){
        assert.deepEqual(sig('plot('+key+'(|').params,['trade_num']);
        assert.ok(names('plot('+key+'(tra|').includes('trade_num='));
      }
    }
    assert.ok(offered.includes(prefix+(kind==='closedtrades'?'first_index':'capital_held')));
  }
  assert.ok(names('strategy.default_en|').includes('strategy.default_entry_qty'));
  assert.ok(names('strategy.default_entry_qty(fill_|').includes('fill_price='));
});

test('named trade queries report the simulated entry, partial exit, fees and remaining lot',()=>{
  const code=[
    '//@version=6',
    'strategy("Inspect", commission_type=strategy.commission.cash_per_contract, commission_value=0.25)',
    'if bar_index==0',
    '    strategy.entry("A",strategy.long,qty=4)',
    'if bar_index==1',
    '    strategy.close("A",qty=1,comment="Trim")',
    'plot(strategy.closedtrades.entry_price(trade_num=0))',
    'plot(strategy.closedtrades.exit_price(trade_num=0))',
    'plot(strategy.closedtrades.commission(trade_num=0))',
    'plot(strategy.closedtrades.profit(trade_num=0))',
    'plot(strategy.closedtrades.exit_comment(trade_num=0)=="Trim"?1:0)',
    'plot(strategy.opentrades.size(trade_num=0))',
    'plot(strategy.opentrades.commission(trade_num=0))'
  ].join('\n');
  const r=H.runScript(code,B,M,3600,{},{market:'xau',pointValue:1,mintick:.01,scriptFirst:true,executionModel:'tradingview-ohlc',preserveOpenPositions:true});
  assert.deepEqual(r.plots.map(p=>p.v[2]),[101,102,.5,.5,1,3,.75]);
});
test('symbol tick components are suggested alongside the tick size',()=>{
  assert.ok(names('syminfo.minm|').includes('syminfo.minmove'));
  assert.ok(names('syminfo.pri|').includes('syminfo.pricescale'));
});
test('risk completions offer supported controls, named parameters and direction constants',()=>{
  const controls={allow_entry_in:['value'],max_position_size:['contracts'],max_drawdown:['value','type'],max_intraday_loss:['value','type'],max_cons_loss_days:['count'],max_intraday_filled_orders:['count']};
  for(const [key,fields] of Object.entries(controls)){
    const fn='strategy.risk.'+key;
    assert.ok(names('strategy.risk.|').includes(fn),fn);
    assert.deepEqual(P.FN.get(fn).params.filter(p=>!p.startsWith('[')),fields);
    for(const field of fields)assert.ok(names(fn+'('+field.slice(0,2)+'|').includes(field+'='));
  }
  for(const side of ['all','long','short'])assert.ok(names('strategy.direction.|').includes('strategy.direction.'+side));
  assert.ok(names('strategy.ca|').includes('strategy.cash'));
});
test('order group, commission and merge completions insert Pine values without parentheses',()=>{
  const examples=[
    ['strategy("Fees", commission_type=strategy.commission.|','strategy.commission.',['percent','cash_per_contract','cash_per_order']],
    ['strategy.order("A", strategy.long, oca_name="Pair", oca_type=strategy.oca.|','strategy.oca.',['none','reduce','cancel']],
    ['request.security("", "60", close[1], lookahead=barmerge.lookahead_|','barmerge.lookahead_',['off','on']],
    ['str.tostring(close, format.min|','format.',['mintick']]
  ];
  for(const [sample,prefix,fields] of examples){
    const choices=at(sample,true)?.items||[];
    for(const field of fields)assert.ok(choices.some(q=>q.n===prefix+field&&q.k==='val'),prefix+field);
  }
  assert.equal(names('barmerge.lookahead_o|')[0],'barmerge.lookahead_off');
  assert.match(P.LIST.find(q=>q.n==='barmerge.lookahead_on').d,/future/i);
});
test('strategy metrics complete as values and work in trade filters',()=>{
  const metrics=['max_contracts_held_long','max_contracts_held_short','max_contracts_held_all',
    'position_entry_name','account_currency','initial_capital','margin_liquidation_price',
    'max_drawdown','max_runup','wintrades','losstrades','eventrades','grossprofit','grossloss',
    'avg_trade','avg_winning_trade','avg_losing_trade'];
  for(const key of [...metrics,...['netprofit','openprofit','grossprofit','grossloss','max_drawdown','max_runup','avg_trade','avg_winning_trade','avg_losing_trade'].map(k=>k+'_percent')]){
    const expr='strategy.'+key;
    assert.ok(at('plot('+expr.slice(0,-1)+'|',true)?.items.some(q=>q.n===expr&&q.k==='val'),expr);
  }
  const r=run(['//@version=6','strategy("Filters",initial_capital=10000,pyramiding=2)',
    'if bar_index==0','    strategy.entry("A",strategy.long,qty=2)',
    'if bar_index==1 and strategy.position_entry_name=="A"','    strategy.entry("B",strategy.long,qty=1)',
    'if bar_index==2 and strategy.max_contracts_held_long==3','    strategy.close_all()',
    'plot(strategy.max_contracts_held_all)','plot(strategy.wintrades)','plot(strategy.avg_winning_trade)',
    'plot(strategy.grossprofit_percent)'].join('\n'));
  assert.deepEqual(r.plots.map(p=>p.v.at(-1)),[3,2,2.5,.05]);
});
test('map snapshots offer array methods without replacing the receiver',()=>{
 for(const v of [5,6]){
  const src='//@version='+v+'\nindicator("Chain")\nm=map.new<string,float>()\nm.put("a",2)\n';
  for(const receiver of ['m.keys()','m.copy().values()','map.values(m)','map.keys(map.copy(m))']){
   const head=src+'x='+receiver+'.';
   assert.deepEqual(names(head+'ge|'),['get']);
   assert.equal(at(head+'ge|').from,head.length);
   assert.deepEqual(sig(head+'get(|)').params,['index']);
   assert.equal(names(head+'get(ind|)')[0],'index=');
   assert.ok(names(head+'|',true).includes('size'));
  }
  assert.deepEqual(run(src+'plot(m.copy().values().get(0))').plots[0].v,Array(B.length).fill(2));
  const checks=run(src+'plot(m.keys().includes("a")?1:0)\nplot(map.values(m).indexof(2))\nplot(m.keys().size())');
  assert.deepEqual(checks.plots.map(p=>p.v[0]),[1,0,1]);
  assert.throws(()=>run(src+'plot(m.values().)'),/Expected a name after.*line 5/);
 }
 for(const line of ['foo().ge|','x=2.0.ge|','// m.keys().ge|','"m.values().ge|"','other.keys(1).ge|'])
  assert.equal(at(line,true),null,line);
});
test('first_index is offered only for current or unspecified Pine versions',()=>{
 for(const version of [4,5,6,null]){
  const start=version?'//@version='+version+'\n':'';
  assert.equal(P.nearest('strategy.closedtrades.first_indx',start),version===6||version===null?'strategy.closedtrades.first_index':null);
  for(const prefix of ['strategy.closedtrades.fi','first_ind']){
   assert.equal(names(start+'strategy("Report")\nplot('+prefix+'|',true).includes('strategy.closedtrades.first_index'),version===6||version===null);
  }
 }
});
