import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const I=require('../assets/saturn-indicators.js');
const MS=require('../assets/ms-script.js');

function fixture(){
  const calls=[],start=1700000000;
  let now=(start+100*3600)*1000;
  const raw=Array.from({length:101},(_,i)=>({time:start+i*3600,open:100+i,high:101+i,low:99+i,close:100+i,volume:500}));
  const env={now:()=>now,chartState:()=>({market:'xau',frame:'1h',activeChart:1}),
    drawingChart:()=>({market:()=>'xau',interval:()=>'1h',sec:()=>3600,replay:()=>true,raw:()=>raw}),
    deskCan:()=>true,desk:async a=>{calls.push(a);return {shown:true};}};
  return {env,calls,raw,ask:q=>I.turn(q,env).run(),tick:()=>{now+=121000;}};
}
test('what-if compares closed values while leaving the selected version untouched',async t=>{
  const previous=globalThis.MS_SCRIPT;
  t.after(()=>{globalThis.MS_SCRIPT=previous;});
  globalThis.MS_SCRIPT=MS;
  const p=fixture();
  await p.ask('make an indicator of SMA 20 and EMA 40');
  const a=await p.ask('what if the SMA period were 10?');
  assert.match(a.text,/Plot 1 — 189\.5 → 194\.5/);
  assert.match((await p.ask('list plots')).text,/SMA 20/i);
  assert.deepEqual(p.calls,[]);
});
test('a threshold change compares common windows without fetching future replay data',async t=>{
  const previous=globalThis.MS_SCRIPT;
  t.after(()=>{globalThis.MS_SCRIPT=previous;});
  globalThis.MS_SCRIPT=MS;
  const p=fixture();p.raw.length=60;
  await p.ask('make an indicator that marks rsi below 30 and price above the 50 ema');
  const r=await p.ask('What if I lowered the RSI threshold to 20?');
  assert.match(r.text,/11 closed candles/);
  assert.match(r.text,/in common, \d+ added, \d+ lost/);
  assert.deepEqual(p.calls,[]);
});
test('adopting an alternative creates an undoable preview, never a script action',async()=>{
  const p=fixture();
  await p.ask('make an indicator of EMA 20 and SMA 20');
  assert.equal((await p.ask('what if the period was 15?')).ok,false);
  await p.ask('what would change if I changed plot 2 to HMA 55?');
  assert.match((await p.ask('preview that alternative')).text,/HMA 55/);
  assert.match((await p.ask('undo')).text,/SMA 20/i);
  assert.deepEqual(p.calls,[]);
});
test('an expired alternative cannot replace the original or bypass validation',async()=>{
  const p=fixture();
  await p.ask('make an indicator of EMA 20 and SMA 20');
  await p.ask('what if the EMA period was 30?');p.tick();
  assert.equal((await p.ask('use that alternative')).ok,false);
  assert.equal((await p.ask('what if the EMA period was 0?')).ok,false);
  assert.match((await p.ask('list plots')).text,/EMA 20/i);
  assert.deepEqual(p.calls,[]);
});
test('an ambiguous approval prompts for selection and panel switches invalidate the comparison',async()=>{
  const p=fixture();
  await p.ask('make an indicator of EMA 20 and SMA 20');
  await p.ask('what if the EMA period was 30?');
  assert.match((await p.ask('approve')).text,/original is pending/);
  p.env.chartState=()=>({market:'xau',frame:'1h',activeChart:2});
  assert.equal((await p.ask('preview that alternative')).ok,false);
  assert.deepEqual(p.calls,[]);
});
test('an older selection cannot replace a newer comparison',async()=>{
  const p=fixture();
  await p.ask('make an indicator of EMA 20 and SMA 20');
  await p.ask('what if the EMA period was 30?');
  const queued=I.turn('preview that alternative',p.env);
  await p.ask('what if the EMA period was 45?');
  assert.equal((await queued.run()).ok,false);
  assert.match((await p.ask('preview that alternative')).text,/EMA 45/i);
  assert.deepEqual(p.calls,[]);
});
test('changing panel after preview or changing conversations blocks a queued application',async()=>{
  for(const change of ['chat','panel','cursor']){
    const p=fixture();
    await p.ask('make an indicator of EMA 20 and SMA 20');
    const queued=I.turn('approve',p.env);
    if(change==='chat')I.drop(p.env);
    if(change==='cursor')p.raw.pop();
    if(change==='panel')p.env.chartState=()=>({market:'xau',frame:'1h',activeChart:2});
    assert.equal((await queued.run()).ok,false);
    assert.deepEqual(p.calls,[]);
  }
});
test('explaining an alternative preserves selection and requires a choice before approval',async()=>{
  const p=fixture();
  await p.ask('make an indicator of EMA 20 and SMA 20');
  await p.ask('what if the EMA period was 45?');
  assert.match((await p.ask('explain that alternative')).text,/EMA 45/i);
  assert.match((await p.ask('how many candles does the alternative need?')).text,/45 complete/);
  assert.match((await p.ask('list plots')).text,/EMA 20/i);
  assert.equal((await p.ask('approve')).ok,false);
  assert.match((await p.ask('preview that alternative')).text,/EMA 45/i);
  assert.deepEqual(p.calls,[]);
});

function withEngine(t){
  const previous=globalThis.MS_SCRIPT;
  t.after(()=>{globalThis.MS_SCRIPT=previous;});
  globalThis.MS_SCRIPT=MS;
  return fixture();
}
test('explain changed, retained and lost marks from the same closed candle sample',async t=>{
  const p=withEngine(t);
  await p.ask('make an indicator that marks price above 150 and price above the 20 ema');
  const report=await p.ask('what if I changed 150 to 180?');
  assert.match(report.text,/19 in common, 0 added, 30 lost/);
  assert.match((await p.ask('which candles did you compare?')).text,/81 comparable candles/);
  const list=await p.ask('show changed signals');
  assert.match(list.text,/1\. Lost .*UTC .*close 180/);
  assert.doesNotMatch(list.text,/close 200/);
  const detail=await p.ask('explain signal one');
  assert.match(detail.text,/Original — marked[\s\S]*Matched .*150[\s\S]*Alternative — no mark[\s\S]*No match .*180/);
  assert.match((await p.ask('show shared signals')).text,/1\. Shared .*close 199/);
  assert.match((await p.ask('explain signal 1')).text,/Alternative — marked/);
  assert.match((await p.ask('show added signals')).text,/No added marks/);
  assert.match((await p.ask('explain signal 1')).text,/No added marks/);
  assert.equal((await p.ask('approve')).ok,false);
  assert.deepEqual(p.calls,[]);
});
test('reversing the proposed threshold identifies additions with stable dates',async t=>{
  const p=withEngine(t);
  await p.ask('make an indicator that marks price above 180');
  await p.ask('what if I changed 180 to 150?');
  assert.match((await p.ask('show new signals')).text,/30 added marks/);
  assert.match((await p.ask('next signals')).text,/11\. Added .*close 170/);
  assert.match((await p.ask('explain signal 11')).text,/close 170/);
  assert.match((await p.ask('last signal page')).text,/30\. Added .*close 151/);
  assert.equal((await p.ask('next signals')).ok,false);
  assert.match((await p.ask('previous signals')).text,/11\. Added .*close 170/);
  assert.equal((await p.ask('explain signal 31')).ok,false);
  assert.match((await p.ask('explain signal 2')).text,/close 179/);
  assert.deepEqual(p.calls,[]);
});
test('compare plots across shared windows, rejecting corrected history even with unchanged cursor',async t=>{
  const p=withEngine(t);
  await p.ask('make an indicator of SMA 20 and EMA 40');
  await p.ask('what if the SMA period were 10?');
  assert.match((await p.ask('compare plot one')).text,/61 numeric pairs.*difference 5 /);
  assert.match((await p.ask('compare plot 2')).text,/All matched/);
  assert.equal((await p.ask('compare plot 3')).ok,false);
  p.raw[12].high++;
  assert.equal((await p.ask('compare plot 1')).ok,false);
  assert.equal((await p.ask('preview that alternative')).ok,false);
  assert.deepEqual(p.calls,[]);
});
test('local live history excludes the open candle and needs no page request',async t=>{
  const p=withEngine(t),chart=p.env.drawingChart();
  p.env.drawingChart=()=>({...chart,replay:()=>false});
  assert.match((await p.ask('make an indicator that marks price above 180')).text,/100 closed .* marked 19/);
  assert.deepEqual(p.calls,[]);
});
test('a slow optional history request cannot strand an indicator preview',{timeout:3000},async t=>{
  const p=withEngine(t),chart=p.env.drawingChart();
  p.env.drawingChart=()=>({...chart,replay:()=>false,raw:()=>[]});
  p.env.desk=()=>new Promise(()=>{});
  const reply=await p.ask('make an indicator that marks price above 180');
  assert.equal(reply.ok,true);
  assert.match(reply.text,/Preview/);
  assert.doesNotMatch(reply.text,/it would have marked/);
});

async function chartComparison(t,{plot=false}={}){
  const p=withEngine(t),base=p.env.drawingChart(),moves=[],tz=3600;
  let range={from:12,to:32},shown=p.raw.map(b=>({...b,time:b.time+tz}));
  const scale={
    getVisibleLogicalRange:()=>({...range}),
    setVisibleLogicalRange:x=>{moves.push({...x});range={...x};},
    timeToCoordinate:time=>{const i=shown.findIndex(b=>b.time===time);return i<0?null:i*5;},
    coordinateToLogical:x=>x/5
  };
  const cx={...base,TZ:tz,raw:()=>p.raw.map(b=>({...b,time:b.time+tz})),bars:()=>shown,chart:{timeScale:()=>scale}};
  p.env.drawingChart=()=>cx;
  await p.ask(plot?'make an indicator of SMA 20 and EMA 40':'make an indicator that marks price above 150');
  await p.ask(plot?'what if the SMA period were 10?':'what if I changed 150 to 180?');
  return {...p,moves,scale,shown,manual:view=>{range=view;},range:()=>range};
}
test('navigation steps through the selected list without applying indicators or changing replay',async t=>{
  const p=await chartComparison(t);
  await p.ask('show lost signals');
  assert.match((await p.ask('show signal three on the chart')).text,/lost signal 3 .*close 178/);
  assert.deepEqual(p.range(),{from:68,to:88});
  await p.ask('next signal');assert.deepEqual(p.range(),{from:67,to:87});
  await p.ask('newer signal');assert.deepEqual(p.range(),{from:68,to:88});
  await p.ask('restore my chart view');assert.deepEqual(p.range(),{from:12,to:32});
  assert.deepEqual(p.calls,[]);
});
test('explanations anchor surrounding candles and follow-ups without moving the chart',async t=>{
  const p=await chartComparison(t);
  await p.ask('explain lost signal 1');
  const before=await p.ask('what led up to it?');
  assert.match(before.text,/175 → 180/);
  assert.match(before.text,/High 180 .*Low 174 /);
  assert.match((await p.ask('what about 2 candles later?')).text,/180 → 182/);
  assert.match((await p.ask('what happened after shared signal 1?')).text,/No closed candles/);
  assert.match((await p.ask('what happened after lost signal 1 over the next 50 candles?')).text,/19 of 50/);
  assert.deepEqual(p.moves,[]);
  await p.ask('show that candle on the chart');
  assert.deepEqual(p.range(),{from:70,to:90});
});
test('manual movement prevents restoration and a missing candle is never rounded to a neighbour',async t=>{
  const p=await chartComparison(t);
  await p.ask('go to lost signal 3');
  p.manual({from:2,to:10});
  assert.equal((await p.ask('go back to the original view')).ok,false);
  p.shown.splice(78,1);
  assert.equal((await p.ask('go to lost signal 3')).ok,false);
  assert.equal(p.moves.length,1);
});
test('range restore accounts for older bars prepended during the initial seek',async t=>{
  const p=await chartComparison(t),set=p.scale.setVisibleLogicalRange;
  p.scale.setVisibleLogicalRange=x=>{
    p.shown.unshift({...p.shown[0],time:p.shown[0].time-3600});
    set({from:x.from+1,to:x.to+1});
    p.scale.setVisibleLogicalRange=set;
  };
  assert.equal((await p.ask('go to lost signal 2')).ok,true);
  assert.equal((await p.ask('restore my chart view')).ok,true);
  assert.deepEqual(p.range(),{from:13,to:33});
});
test('a plot difference navigates to the newest tied peak and rejects an unchanged series',async t=>{
  const p=await chartComparison(t,{plot:true});
  assert.equal((await p.ask('go to the largest difference on plot 2')).ok,false);
  assert.equal((await p.ask('go to the largest difference on plot 1')).ok,true);
  assert.deepEqual(p.range(),{from:89,to:109});
  assert.equal(p.moves.length,1);
});
test('stale, interrogative and superseded navigation cannot move a chart',async t=>{
  const p=await chartComparison(t);
  assert.equal((await p.ask('show signal 1 on the chart?')).ok,false);
  const queued=I.turn('jump to lost signal 1',p.env);
  await p.ask('show shared signals');
  assert.equal((await queued.run()).ok,false);
  p.raw[0].high++;
  assert.equal((await p.ask('jump to lost signal 1')).ok,false);
  p.tick();
  assert.equal((await p.ask('go to shared signal 1')).ok,false);
  assert.deepEqual(p.moves,[]);
});
test('the raw candle remains the reference on a transformed display',async t=>{
  const p=await chartComparison(t);
  p.shown[80].close=178.25;
  const r=await p.ask('go to lost signal 1');
  assert.match(r.text,/close 180.*differs from the raw candle/);
  p.raw[0].high++;
  assert.equal((await p.ask('restore my chart view')).ok,true);
  assert.deepEqual(p.range(),{from:12,to:32});
});

async function drawingComparison(t){
  const previous=globalThis.AureumSaturnPlanner;
  globalThis.AureumSaturnPlanner=require('../assets/saturn-planner.js');
  t.after(()=>{globalThis.AureumSaturnPlanner=previous;});
  const p=await chartComparison(t),saved=[],writes=[],memory={};
  p.env.load=()=>memory;
  p.env.save=m=>Object.assign(memory,m);
  p.env.desk=async a=>{
    if(a.do==='saved')return saved.slice();
    assert.equal(a.do,'shapes');
    writes.push(a);
    for(const raw of a.drop){
      const index=saved.indexOf(raw);
      if(index!==-1)saved.splice(index,1);
    }
    const added=a.add.map(x=>JSON.stringify(x));saved.push(...added);
    return {added,kept:0};
  };
  const ask=q=>{
    const command=I.turn(q,p.env);
    assert.ok(command,q);
    return command.run();
  };
  return {...p,saved,writes,ask};
}
test('signal box has a separate approval, uses raw UTC and is reversible',async t=>{
  const p=await drawingComparison(t);
  assert.equal(I.ownsComparison('draw a box around lost signal 3',p.env),true);
  assert.match((await p.ask('draw a box around lost signal 3')).text,/177 to 179/);
  assert.equal((await p.ask('approve')).ok,false);
  assert.equal(p.writes.length,0);
  assert.equal((await p.ask('approve signal drawing')).ok,true);
  const shape=JSON.parse(p.saved[0]);
  assert.deepEqual([shape.type,shape.t1,shape.t2,shape.p1,shape.p2],['r',p.raw[78].time,p.raw[79].time,179,177]);
  const mine=JSON.stringify({type:'h',price:142});p.saved.push(mine);
  assert.equal((await p.ask('undo signal drawing')).ok,true);
  assert.deepEqual(p.saved,[mine]);
  assert.deepEqual(p.calls,[]);
});
test('a multi-candle high and low are anchored at their own extremes',async t=>{
  const p=await drawingComparison(t);
  await p.ask('explain lost signal 1');
  const a=await p.ask('mark the high and low of that candle and the next 5 candles');
  assert.match(a.text,/high 186 .*low 179/);
  await p.ask('approve signal drawing');
  assert.deepEqual(p.saved.map(v=>JSON.parse(v)).map(x=>[x.type,x.t1,x.p1]),[
    ['hr',p.raw[85].time,186],['hr',p.raw[80].time,179]]);
  p.saved[0]=JSON.stringify({...JSON.parse(p.saved[0]),lock:true});
  assert.equal((await p.ask('undo signal drawing')).ok,false);
  assert.equal(p.saved.length,2);
});
test('trend lines use chronological signal order without duplicating anchors',async t=>{
  const p=await drawingComparison(t);
  const q='connect the highs of lost signals 1 and 3';
  assert.equal((await p.ask(q)).ok,true);
  await p.ask('approve signal drawing');
  const line=JSON.parse(p.saved[0]);
  assert.deepEqual([line.type,line.t1,line.p1,line.t2,line.p2],['t',p.raw[78].time,179,p.raw[80].time,181]);
  await p.ask(q);assert.equal((await p.ask('approve signal drawing')).ok,false);
  assert.equal(p.writes.length,1);
});
test('no partial range, ambiguous or stale drawing can bypass approval',async t=>{
  const p=await drawingComparison(t);
  assert.equal((await p.ask('box shared signal 1 and the next 3 candles')).ok,false);
  assert.equal((await p.ask('box the body of lost signal 1')).ok,false);
  assert.equal((await p.ask('connect the lows of lost signals 2 and 2')).ok,false);
  await p.ask('mark the close of lost signal 1');
  const stale=I.turn('approve signal drawing',p.env);
  await p.ask('mark the midpoint of lost signal 2');
  assert.equal((await stale.run()).ok,false);
  await p.ask('cancel drawing');
  assert.equal((await p.ask('approve signal drawing')).ok,false);
  await p.ask('box lost signal 1');
  p.raw[80].high+=1;
  assert.equal((await p.ask('approve signal drawing')).ok,false);
  assert.deepEqual(p.writes,[]);
});
test('immediate undo removes only the signal annotation and retains the pending indicator',async t=>{
  const p=await drawingComparison(t);
  await p.ask('mark the high of lost signal 1');
  await p.ask('approve signal drawing');
  assert.equal(p.saved.length,1);
  assert.equal((await p.ask('undo')).ok,true);
  assert.equal(p.saved.length,0);
  assert.match((await p.ask('approve')).text,/original is pending/);
});
test('read-back distinguishes a partial save and allows targeted undo',async t=>{
  const p=await drawingComparison(t),desk=p.env.desk;
  p.env.desk=async a=>a.do==='shapes'&&a.add.length===2?desk({...a,add:a.add.slice(0,1)}):desk(a);
  await p.ask('mark the high and low of lost signal 1');
  assert.match((await p.ask('approve signal drawing')).text,/Only 1 of 2/);
  assert.equal(p.saved.length,1);
  await p.ask('undo signal drawing');
  assert.equal(p.saved.length,0);
});
test('extending a box preserves its prices, while including bars recalculates the range',async t=>{
  const p=await drawingComparison(t);
  await p.ask('box lost signal 1');
  assert.equal(I.ownsComparison('extend it five candles',p.env),true);
  const wider=await p.ask('extend it five candles');
  assert.match(wider.text,/179 to 181.*5 right/);
  assert.match((await p.ask('include the next five candles')).text,/179 to 186/);
  assert.match((await p.ask('use the body instead')).text,/Body box.*180 to 185/);
  const diff=await p.ask('compare drawing previews');
  assert.match(diff.text,/Original .*179 to 181[\s\S]*Current .*180 to 185/);
  assert.equal(p.writes.length,0);
  assert.match((await p.ask('undo drawing edit')).text,/179 to 186/);
  assert.match((await p.ask('redo')).text,/180 to 185/);
  assert.equal((await p.ask('approve signal drawing')).ok,true);
  const box=JSON.parse(p.saved[0]);
  assert.deepEqual([box.t1,box.t2,box.p1,box.p2],[p.raw[80].time,p.raw[86].time,185,180]);
});
test('queued approval cannot outrun a drawing correction or alter the underlying indicator',async t=>{
  const p=await drawingComparison(t);
  await p.ask('box lost signal 1');
  const old=I.turn('approve signal drawing',p.env);
  await p.ask('move the box to signal three');
  assert.equal((await old.run()).ok,false);
  assert.deepEqual(p.writes,[]);
  await p.ask('make it blue');
  await p.ask('make it dashed');
  await p.ask('extend it two bars both ways');
  assert.equal((await p.ask('approve signal drawing')).ok,true);
  const box=JSON.parse(p.saved[0]);
  assert.deepEqual([box.t1,box.t2,box.cc,box.ls],[p.raw[76].time,p.raw[81].time,'#2962ff','dash']);
  assert.deepEqual(p.calls,[]);
});
test('a trend revision targets the named endpoints, even when their dates run backwards',async t=>{
  const p=await drawingComparison(t);
  await p.ask('connect the highs of lost signals 1 and 3');
  await p.ask('use the lows instead');
  await p.ask('change the first anchor to signal 4');
  assert.equal((await p.ask('approve signal drawing')).ok,true);
  const line=JSON.parse(p.saved[0]);
  assert.deepEqual([line.t1,line.t2,line.p1,line.p2],[p.raw[77].time,p.raw[78].time,176,177]);
});
test('reset, branch after undo, and switch drawing type without applying intermediate states',async t=>{
  const p=await drawingComparison(t);
  await p.ask('mark the high and low of lost signal 1');
  const high=await p.ask('only use the high');
  assert.match(high.text,/high 181/);assert.doesNotMatch(high.text,/low 179/);
  assert.match((await p.ask('make it a box')).text,/Range box/);
  await p.ask('undo');
  await p.ask('use the midpoint');
  assert.equal((await p.ask('redo')).ok,false);
  assert.match((await p.ask('restore original drawing preview')).text,/high 181 .*low 179/);
  assert.deepEqual(p.writes,[]);
  await p.ask('approve signal drawing');
  assert.equal(p.saved.length,2);
});
test('stale and out-of-range changes never fall back to approving the old box',async t=>{
  const p=await drawingComparison(t);
  await p.ask('box lost signal 1');
  assert.equal((await p.ask('extend it 30 bars')).ok,false);
  assert.equal((await p.ask('approve signal drawing')).ok,false);
  await p.ask('box lost signal 1');
  p.tick();
  assert.equal((await p.ask('include the next 3 bars')).ok,false);
  assert.equal((await p.ask('approve signal drawing')).ok,false);
  assert.deepEqual(p.writes,[]);
});
