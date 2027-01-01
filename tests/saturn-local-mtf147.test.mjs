import test from 'node:test';
import assert from 'node:assert/strict';
import M from '../assets/saturn-mtf.js';

function zones(rows,price=110){
  return {market:'xau',price,ref:1800000000,fmt:String,reads:rows.map(([f,d,s,flags])=>({
    f,r:{...flags,relevant:{demand:d&&{low:d[0],high:d[1]},supply:s&&{low:s[0],high:s[1]}}}
  }))};
}
test('chain overlaps remain separate and source edges explain each interval',()=>{
  const d=zones([['4h',[90,96]],['1h',[95,101]],['15m',[100,106]]]);
  const answer=M.sharedZones(d,'demand');
  assert.match(answer.text,/No common price.*H1 \/ M15 share 100 to 101.*H4 \/ H1 share 95 to 96/s);
  assert.match(M.sharedZones(d,'demand','nearest').text,/H1 demand .*upper edge.*M15 demand .*lower edge/s);
  assert.match(M.sharedZones(d,'demand','widest').text,/Tied for widest/);
  assert.equal(M.sharedZones(d,'demand','next',{position:0}).position,1);
  assert.equal(M.sharedZones(d,'demand','previous',{position:0}).ok,false);
});
test('a shared endpoint is not a wide band and stale evidence cannot supply the final frame',()=>{
  const d=zones([['4h',[90,96]],['1h',[95,101]],['15m',[96,106]]]);
  assert.match(M.sharedZones(d,'demand').text,/All requested.*touch only at 96/s);
  d.reads[2].r.delayed=true;
  assert.match(M.sharedZones(d,'demand').text,/M15 delayed.*No common price.*share 95 to 96/s);
  d.reference={delayed:true};
  assert.equal(M.sharedZones(d,'demand').ok,false);
});
test('opposing zones must involve distinct timeframes',()=>{
  const d=zones([['4h',[90,102],[99,105]],['1h',[85,89],[104,107]]],100);
  assert.match(M.sharedZones(d,'opposing').text,/No shared price/);
  d.reads[1].r.relevant.supply.low=100;
  assert.match(M.sharedZones(d,'opposing').text,/H4 demand.*H1 supply.*share 100 to 102.*includes the close/);
});
test('a saved overlap answer refuses stale tickets and changed panels without new candle requests',async()=>{
  let panel=1,calls=0;
  const bars=(_,f)=>{
    calls++;
    const step={'4h':14400,'1h':3600,'15m':900}[f];
    return Array.from({length:80},(_,i)=>({time:1800000000-(80-i)*step,open:101,high:104,low:97,close:102}));
  };
  const env={now:()=>1800000000000,chartState:()=>({activeChart:panel,ready:true,market:'xau',frame:'1h'}),
    drawingChart:()=>({market:()=>'xau',interval:()=>'1h',bars:()=>bars('xau','1h'),fmt:String,replay:()=>false}),
    candles:bars,engine:b=>({last:{breakIdx:b.length-1,level:100},trend:1,prot:{p:95,i:30},ext:{p:104,i:75}})};
  await M.turn('Do H4 and H1 and M15 agree? Where are support and demand and what invalidates it?',env).run();
  calls=0;
  const old=M.turn('show demand overlaps',env);
  assert.match((await M.turn('show supply overlaps',env).run()).text,/Saved XAU supply/);
  assert.equal((await old.run()).ok,false);
  const current=M.turn('what about the other side',env);
  panel++;
  assert.equal((await current.run()).ok,false);
  assert.equal(calls,0);
});
