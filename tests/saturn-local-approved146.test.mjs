import test from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';
import {historyPage} from './helpers/setupHistory55.mjs';

async function marked(drawing='mark all demand retests'){
  const p=historyPage();
  await p.ask('show a trade oppurtunity');
  p.close=(low,close=10)=>{
    const b=p.bars.at(-1);
    Object.assign(b,{open:9,low,close});
    p.bars.push({time:b.time+3600,open:10,high:11,low:9,close:10});
  };
  p.close(7);p.close(9);p.close(8);
  p.say=async(q,re)=>assert.match((await p.ask(q)).text,re,q);
  await p.say('what changed since the scan',/Candle 3 of 3/);
  await p.say(drawing,/Preview/);
  await p.ask('approve drawing');
  assert.equal(p.layers.length,1);
  return p;
}

test('a label overlay keeps its approved selection and a separate cursor',async()=>{
  const p=await marked();
  await p.say('why those candles?',/Approved candles 1, 3.*full retest/);
  await p.say('first marked candle',/Candle 1 is included/);
  await p.say('why did you skip candle two?',/outside the drawing.*touch.*missed the zone/s);
  await p.say('next selected candle',/Candle 3 is included/);
  await p.say('next marked candle',/No further selected candle/);
  await p.say('previous marked candle',/Candle 1 is included/);
  assert.equal(p.layers.length,1);
});

test('new matches exclude original and forming bars, hold their snapshot and stop after a break',async()=>{
  const p=await marked();
  await p.say('what changed since then?',/0 candles completed.*0 new matches/s);
  p.close(7);p.close(9);p.close(7);
  await p.say('any new matches?',/2 new matches/);
  await p.say('explain the first new match',/New match 1 of 2.*Candle 4 closed after approval.*4 of 4/s);
  p.close(8);
  await p.say('next new match',/New match 2 of 2.*Later candles/s);
  p.close(3,4);p.close(7);p.close(7);
  await p.say('what changed since then?',/3 new matches.*broken after approval/s);
  await p.say('latest new match',/New match 3 of 3.*Candle 7 closed after approval/s);
  assert.equal(p.layers.length,1);
});

test('review a manual drawing by number after focus expires',async()=>{
  const p=await marked('box candles 1 to 2');
  p.setNow(121000);
  await p.say('why those candles?',/expired/);
  await p.say('review scan drawing one',/Drawing 1.*candles 1, 2/s);
  await p.say('what changed since then?',/Manual selection/);
  await p.say('first new match',/no saved match rule/);
  p.state.activeChart=2;
  await p.say('review scan drawing 1',/original panel/);
});

test('queued questions cannot follow an unrelated selection or revised data',async()=>{
  const p=await marked();
  const queued=tasks.setupReviewTurn('first marked candle',p.env);
  await p.say('last marked candle',/Candle 3/);
  assert.match((await tasks.run(queued,p.env)).text,/selection changed/);
  p.close(7);
  await p.say('any new matches?',/1 new match/);
  p.bars.at(-2).high=14;
  await p.say('first new match',/saved matches changed/);
  p.bars.at(-3).high=13;
  await p.say('review the last scan drawing',/original candles changed/);
});

test('missing first closing candle prevents comparison',async()=>{
  const p=await marked();
  p.bars.at(-1).time+=3600;
  await p.say('which original zones survived?',/verify the candle sequence/);
});
