import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const src=readFileSync(new URL('../assets/global-companion.js',import.meta.url),'utf8');
const {utc,session,hit}=new Function(src.slice(src.indexOf(' function routineBars('),src.indexOf(' function historyFocusRequest('))+'return {utc:routineBars,session:routineDisplaySession,hit:historyMarkerHit}')();
test('convert display timestamps to UTC once and return session anchors to chart coordinates',()=>{
 for(const TZ of [0,19800,-14400,20700]){
  const display=[100000,100900,101800].map(t=>({time:t+TZ,close:10}));
  const bars=utc({TZ,bars:()=>display});
  assert.deepEqual(bars.map(b=>b.time),[100000,100900,101800]);
  assert.equal(display[0].time,100000+TZ);
  const range={from:100000,to:101800,high:15,low:4,bars:bars.slice(0,2).map(b=>[b.time,15,4])};
  const mapped=session(range,TZ);
  assert.deepEqual(mapped.bars,display.slice(0,2).map(b=>[b.time,15,4]));
  assert.equal(mapped.from,display[0].time);
  assert.equal(mapped.to,display[2].time);
  assert.equal(range.bars[0][0],100000);
 }
 assert.equal(utc({TZ:NaN,bars:()=>[]}),null);
 assert.equal(utc({TZ:1e9,bars:()=>[]}),null);
});
test('use the nearest marker in the price pane and reject ties and background clicks',()=>{
 const points=[{displayTime:100,close:10},{displayTime:108,close:10}];
 const click=(x,y,paneIndex=0)=>hit({point:{x,y},paneIndex},points,{timeToCoordinate:t=>t},{priceToCoordinate:p=>p*2});
 assert.equal(click(101,21),0);
 assert.equal(click(107,19),1);
 assert.equal(click(104,20),-1);
 assert.equal(click(100,50),-1);
 assert.equal(click(100,20,1),-1);
 assert.equal(click(NaN,20),-1);
});
