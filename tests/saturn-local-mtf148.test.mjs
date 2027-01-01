import test from 'node:test';
import assert from 'node:assert/strict';
import M from '../assets/saturn-mtf.js';

function sample(rows,price=110){
  const last={time:1800000000,open:110,high:120,low:90,close:110};
  return {market:'xau',panel:1,replay:false,ref:last.time+900,price,fmt:String,reference:{frame:'15m'},
    reads:rows.map(([f,d,s])=>({f,closed:[{...last}],r:{asOf:last.time,relevant:{
      demand:d&&{low:d[0],high:d[1],time:d[2]},supply:s&&{low:s[0],high:s[1],time:s[2]}
    }}}))};
}
test('matching uses frame membership independent of rank or current reference close',()=>{
  const a=sample([['4h',[90,96]],['1h',[95,101]],['15m',[100,106]]]);
  const b=sample([['15m',[100,106]],['1h',[95,101]],['4h',[90,98]]],101);
  const report=M.overlapChanges(a,b,{side:'demand'});
  assert.match(report.text,/H4 \/ H1 • retained, changed, wider • 95 to 96 → 95 to 98/);
  assert.match(report.text,/H1 \/ M15 • retained, unchanged, entered/);
  const focus=M.overlapChanges(a,b,{side:'demand',change:'wider',pick:'first'});
  assert.match(focus.text,/Earlier width 1.*H4 demand.*upper edge.*Later width 3/s);
  assert.equal(M.overlapChanges(a,b,{side:'demand',change:'wider',pick:'next'},focus).ok,false);
});
test('an extra timeframe joining at a shared boundary is a regrouping',()=>{
  const a=sample([['4h',[90,96]],['1h',[95,101]],['15m',[102,106]]]);
  const b=sample([['4h',[90,96]],['1h',[95,101]],['15m',[96,106]]]);
  assert.match(M.overlapChanges(a,b,{side:'demand'}).text,/regrouped.*touch at 96/s);
  assert.match(M.overlapChanges(a,b,{side:'demand',change:'lost'}).text,/No lost overlap groups/);
  assert.match(M.overlapChanges(b,a,{side:'demand',change:'new'}).text,/No new overlap groups/);
});
test('opposing zones compare separately from missing or revised history',()=>{
  const a=sample([['4h',[94,98]],['1h',null,[100,104]]],100);
  const b=sample([['4h',[94,101]],['1h',null,[100,104]]],100);
  assert.match(M.overlapChanges(a,b,{side:'opposing',change:'new'}).text,/H4 demand \/ H1 supply • new • none → 100 to 101/);
  assert.match(M.overlapChanges(b,a,{side:'opposing',change:'lost'}).text,/lost • 100 to 101 → none/);
  b.reads[0].closed[0].high++;
  assert.match(M.overlapChanges(a,b,{side:'opposing'}).text,/previous candle revised/);
  b.reads.shift();
  assert.match(M.overlapChanges(a,b,{side:'opposing'}).text,/interval missing/);
});
test('spoken comparisons use the last two recorded readings without fetching candles',async()=>{
  let panel=1,calls=0,now=1800000000;
  const bars=(_,f)=>{
    calls++;
    const step={'4h':14400,'1h':3600,'15m':900}[f];
    return Array.from({length:80},(_,i)=>({time:Math.floor(now/step)*step-(80-i)*step,open:101,high:104,low:97,close:102}));
  };
  const env={now:()=>now*1000,chartState:()=>({activeChart:panel,ready:true,market:'xau',frame:'1h'}),
    drawingChart:()=>({market:()=>'xau',interval:()=>'1h',bars:()=>bars('xau','1h'),fmt:String,replay:()=>false}),
    candles:bars,engine:b=>({last:{breakIdx:b.length-1,level:100},trend:1,prot:{p:95,i:30},ext:{p:104,i:75}})};
  const ask=q=>M.turn(q,env).run();
  await ask('Do H4 and H1 and M15 agree? Where are support and demand and what invalidates it?');
  assert.match((await ask('what changed in demand overlaps?')).text,/two saved readings/);
  now+=10;
  await ask('what changed?');
  calls=0;
  assert.match((await ask('what changed in demand overlaps?')).text,/Saved XAU demand overlaps/);
  const old=M.turn('show lost overlaps',env);
  assert.ok((await ask('show new overlaps')).ok);
  assert.equal((await old.run()).ok,false);
  assert.match((await ask('what about the other side')).text,/Saved XAU supply overlaps/);
  const next=M.turn('show retained overlaps',env);
  panel++;
  assert.equal((await next.run()).ok,false);
  assert.equal(calls,0);
});
