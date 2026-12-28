import assert from 'node:assert/strict';
import test from 'node:test';
import endpoint from '../api/twin-pressure.js';
import {pressureObservation,paperNote} from '../assets/aureum-twin.mjs';
const time=Date.UTC(2026,11,7,14,4)/1000;
function fixture(dir){
  const venue=[],chart=[];
  for(let i=0;i<=60;i++){
    const t=time+(i-60)*60;
    const v=i<=30?10:i===60?60:30;
    const c=100+dir*i;
    chart.push({time:t,high:c+1,low:c-1,close:c});
    venue.push([t*1000,0,0,0,String(c),String(v),t*1000+59999,0,0,String((i===60?-dir:dir)>0?v:0)]);
  }
  return {venue,chart};
}
test('only the combined condition in a complete timely window produces a paper observation',()=>{
  for(const dir of [-1,1]){
    const {chart,venue}=fixture(dir);
    const result=endpoint.summarize(venue,time);
    assert.deepEqual(result,{time,dir});
    assert.equal(pressureObservation(chart,result,time+63),dir);
    assert.equal(pressureObservation(chart,result,time+59),0);
    assert.equal(pressureObservation(chart,result,time+120),0);
    assert.equal(pressureObservation(chart.slice(1),result,time+65),0);
    assert.equal(endpoint.summarize(venue.slice(1),time),null);
    chart.at(-1).close-=dir*1.5;chart.at(-1).low-=1;chart.at(-1).high+=1;
    assert.equal(pressureObservation(chart,result,time+63),0);
    venue.at(-1)[9]='30';
    assert.equal(endpoint.summarize(venue,time).dir,0);
    venue[5][9]='NaN';
    assert.equal(endpoint.summarize(venue,time),null);
    assert.match(paperNote(dir,-dir),/Conflicts/);
    assert.match(paperNote(dir,dir),/Matches/);
  }
  assert.equal(paperNote(0,1),'');
});
test('no anonymous proxy access or trading methods',async()=>{
  for(const [method,expected] of [['GET',403],['POST',405]]){
    const res={setHeader(){},status(code){this.code=code;return this;},json(){}};
    await endpoint({method,headers:{}},res);
    assert.equal(res.code,expected);
  }
});
