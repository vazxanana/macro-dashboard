import fs from 'node:fs';
import assert from 'node:assert/strict';
import {foldWeekend} from '../../../council/fills.mjs';
import {combine} from './cross.mjs';

const day = 86400;
const range = b => b.high - b.low;
const mean = a => a.reduce((s,x) => s+x,0)/a.length;
const dow = t => new Date(t*1000).getUTCDay();
const round = x => +x.toFixed(5);

export function readDaily(symbol) {
  const d = JSON.parse(fs.readFileSync('history/research/daily/'+symbol+'.json'));
  assert.ok(d.sym === symbol && d.src === 'OANDA' && d.tf === 'D');
  return foldWeekend(d.rows.map(([time,open,high,low,close],i) => {
    assert.ok(time%day === 0 && (!i || d.rows[i-1][0]<time));
    assert.ok(high>=Math.max(open,close) && low<=Math.min(open,close) && low>0);
    return {time,open,high,low,close};
  }));
}

export function context(bars, t, side) {
  const i = bars.findLastIndex(b => b.time + day <= t);
  assert.ok(i>=21 && t-bars[i].time<6*day && [1,-1].includes(side));
  const b = bars[i], prev = bars[i-1];
  const change = j => bars[j].close/bars[j-1].close-1;
  const prior = Array.from({length:20},(_,k)=>change(i-1-k));
  const avg = mean(prior);
  const sd = Math.sqrt(mean(prior.map(x=>(x-avg)**2)));
  const ibs = range(b) ? (b.close-b.low)/range(b) : 0.5;
  const move = side*(b.close-b.open);
  return {
    reversal: side*(ibs-0.5)>0.3,
    continuation: side*(ibs-0.5)<-0.3,
    chaseStreak: [0,1,2].every(k=>side*change(i-k)>0),
    fightStreak: [0,1,2].every(k=>side*change(i-k)<0),
    narrow: bars.slice(i-6,i).every(x=>range(b)<range(x)),
    priorBreakAgainst: move < -0.5*range(prev),
    priorBreakWith: move > 0.5*range(prev),
    tuesdayShort: dow(t)===2 && dow(b.time)===1 && change(i)<-0.01 && side<0,
    shock: change(i)<-2*sd
  };
}

export function dailyAudit(selected) {
  const gold = readDaily('xau'), nas = readDaily('nas100'), sp = readDaily('spx500');
  const features = new Map();
  for (const x of selected.flat()) {
    const f = context(x.market==='gold'?gold:nas,x.t,x.direction);
    f.havenShort = x.direction<0 && context(sp,x.t,x.direction).shock;
    features.set(x,f);
  }
  function score(groups, accepted=[]) {
    const {n,ordinary,double} = combine(groups,1,accepted);
    return [n,ordinary.net,ordinary.dd,double.net,double.dd];
  }
  const base = [];
  assert.deepEqual(score(selected,base),[2175,405.522,21.49753,319.10469,25.7954]);
  const ids = xs => new Set(xs.map(x=>x.market+':'+x.id));
  const before = ids(base);
  const excludedNet = (xs,other) => round(xs.reduce((n,x)=>n+(other.has(x.market+':'+x.id)?0:x.net),0));
  assert.equal(before.size,base.length);
  for (const weight of [0.25,0.5,0.75]) {
    const groups = selected.map(rows=>rows.map(x=>
      x.market==='gold' && features.get(x).fightStreak && x.net!=null
        ? {...x,net:x.net*weight,cost:x.cost*weight} : x));
    const accepted = [], full = score(groups,accepted);
    assert.deepEqual(ids(accepted),before);
    console.log(JSON.stringify({weight,full,early:score(groups.slice(0,4)),recent:score(groups.slice(4))}));
  }
  for (const market of ['gold','nasdaq']) {
    for (const key of Object.keys(features.values().next().value)) {
      if ((market==='gold' && key==='tuesdayShort') || (market==='nasdaq' && key==='havenShort')) continue;
      const groups = selected.map(rows=>rows.filter(x=>x.market!==market || !features.get(x)[key]));
      const accepted = [], full = score(groups,accepted), after = ids(accepted);
      const delta = (a,b) => {
        const ref = score(selected.slice(a,b));
        return score(groups.slice(a,b)).map((v,i)=>round(v-ref[i]));
      };
      console.log(JSON.stringify({market,key,full,removedR:excludedNet(base,after),addedR:excludedNet(accepted,before),removed:[...before].filter(id=>!after.has(id)).length,
        added:[...after].filter(id=>!before.has(id)).length,early:delta(0,4),recent:delta(4,6),
        annual:groups.map((_,i)=>delta(i,i+1)[1])}));
    }
  }
}
