import {test} from 'node:test';
import assert from 'node:assert/strict';
import {timedRead,timedNote} from '../assets/aureum-twin.mjs';
import api from '../api/twin-pressure.js';

for (const [key,minute,hold,n,style] of [['xau',315,120,15,1],['xag',75,30,60,-1],['nas100',1035,180,15,1]]){
  test(key+' timed flow requires aligned windows, prices, volume and direction',()=>{
    for(const dir of [1,-1]){
      const time=Date.UTC(2026,11,28)/1000+(minute-1)*60;
      const bars=[],venue=[];
      for(let i=0;i<=120;i++){
        const t=time+(i-120)*60;
        const v=i>120-n?20:10,c=500+dir*i;
        bars.push({time:t,high:c+1,low:c-1,close:c});
        venue.push([t*1000,0,0,0,String(c),String(v),t*1000+59999,0,0,dir>0?16*(v/20):4*(v/20)]);
      }
      const data=api.clockSummary(venue,time);
      const hit=timedRead(bars,data,key,time+65);
      assert.deepEqual(hit,{side:dir*style,hold,key});
      assert.match(timedNote(hit,-dir*style,hold),/Opposes/);
      assert.doesNotMatch(timedNote(hit,-dir*style,5),/Opposes/);
      assert.equal(timedRead(bars,{...data,side:-data.side},key,time+65),null);
      assert.equal(timedRead(bars,data,key,time+120),null);
      assert.equal(timedRead(bars,data,key,time+59),null);
      assert.equal(timedRead(bars.slice(1),data,key,time+65),null);
      assert.equal(timedRead(bars,{...data,key:'other'},key,time+65),null);
      assert.equal(api.clockSummary(venue.slice(1),time),null);
      assert.equal(api.clockSummary(venue,time+60),null);
      venue.at(-1)[9]=-1;
      assert.equal(api.clockSummary(venue,time),null);
    }
  });
}
