// node --test tests/saturn-v128-voice.test.mjs: accented trading words in live talk (assets/saturn-voice.js)
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {talk35} from './helpers/talk.mjs';
const R=createRequire(import.meta.url),V=R('../assets/saturn-voice.js'),Tasks=R('../assets/pet-tasks.js');

test('misheard markets, indicators and codes become requests the page reads',()=>{
  for(const [heard,step] of [
    ['show nas deck on the five minute',{do:'chart',market:'nas100',frame:'5m'}],
    ['switch to you are a dollar 15 minutes',{do:'chart',market:'eurusd',frame:'15m'}],
    ['show pond dollar on H4',{do:'chart',market:'gbpusd',frame:'4h'}],
    ['switch to nasdaq m fifteen',{do:'chart',market:'nas100',frame:'15m'}],
    ['add e may 200',{do:'ind',list:[{t:'ema',n:200}]}],
    ['add ema to hundred',{do:'ind',list:[{t:'ema',n:200}]}],
    ['add our S I 14',{do:'ind',list:[{t:'rsi',n:14}]}],
    ['add mac dee',{do:'ind',list:[{t:'macd',n:null}]}],
  ])assert.deepEqual(Tasks.plan(V.fix(heard))?.[0],step,heard);
});

test('ordinary talk, damaged numbers and study goals stay as heard',()=>{
  for(const q of ['I set a goal for an hour','show my goal on the chart','he may 200 times ask','I will email 200 people','my bowling bands are old',
    'we were in the pond for an hour','show gold on the for hour','show gold fife minutes','show cold one hour','open my usual goal chart',
    'our essay is due','reply to em one','add em a twenty','I waited for hours'])assert.equal(V.fix(q),q);
});

test('nothing that approves, deletes or orders is touched, and no rule writes such a word',()=>{
  for(const q of ['yes','approve drawing','confirm chart switch','delete the e may 200','remove our S I 14','cancel','buy nas deck on the five minute',
    'place an order on pond dollar','set up gold with e may 200','remember the man'])assert.equal(V.fix(q),q);
  const risky=/\b(?:approve|confirm|yes|delete|remove|clear|buy|sell|order|trade|execute)\b/i;
  for(const q of ['show nas deck chart','add resistant level 2000','draw fair value cap','add v wop','add bowling jar bands'])assert.doesNotMatch(V.fix(q),risky);
  assert.equal(V.fix(null),null);
});

async function live(q){
  const p=await talk35(false,{speechChart:()=>({market:'xau',frame:'1h',activeChart:1,layout:1,ready:true}),setup:w=>{w.AureumSaturnVoice=V;}});
  await p.voice(q);p.live.dispose();return p.asked;
}
test('a live sentence is repaired before it is acted on',async()=>{
  assert.deepEqual(await live('add e may 200'),['add EMA 200']);
});
test('a complete switch-it-on sentence goes at once; an unfinished one still waits',async()=>{
  assert.deepEqual(await live('turn markup on'),['turn markup on']);
  assert.deepEqual(await live('zoom in'),['zoom in']);
  assert.deepEqual(await live('put a line on'),[]);
  assert.deepEqual(await live('zoom in on'),[]);
});

test('no ordinary sentence of the corpus is changed',async()=>{
  const {readFileSync}=await import('node:fs');
  const lines=readFileSync(new URL('./fixtures/saturn-ordinary-sentences.txt',import.meta.url),'utf8').trim().split('\n');
  assert.ok(lines.length>=300);
  for(const q of lines)assert.equal(V.fix(q),q,q);
});

test('sound-alikes, split words and spelled letters are matched against the trading words, inside a chart request only',()=>{
  for(const [heard,want] of [['open silwer chart','open silver chart'],['switch to bit coin','switch to bitcoin'],['add the bolinger band','add the Bollinger bands'],
    ['mark the sup port level','mark the support level'],['show me g b p j p y','show me GBPJPY'],['draw a fee bonacci retracement','draw a fibonacci retracement']])assert.equal(V.fix(heard),want,heard);
  for(const q of ['I bought silwer earrings','my sup port is broken','open silwer chart for my aunt','show gold on the for hour'])assert.equal(V.fix(q),q);
});

test('a sentence that sets up, approves, deletes or orders anything stays as heard',()=>{
  for(const q of ['set a alarm at silwer','alert me when bit coin moves','remind me to open silwer chart','do not open silwer chart','remove the are es eye',
    'delete the sup port level','save the bolinger band','send me the silwer chart'])assert.equal(V.fix(q),q);
});

test('a misheard opening verb is repaired only before a known market, study or drawing',()=>{
  for(const [heard,want] of [['sho me gold chart','show me gold chart'],['opun bitcoin','open bitcoin'],['swich to nasdaq','switch to nasdaq'],
    ['ad the rsi','add the rsi'],['drew a trend line','draw a trend line'],['show me de one ower chart','show me the one hour chart'],['zoom owt','zoom out']])
    assert.equal(V.fix(heard),want,heard);
  for(const q of ['sow the seeds in the garden','sho me the money','ad on the daily','drew a blank','she drew a trend line','swich it off for my aunt',
    'sow me gold earrings','ad buy gold','sho me the sell level'])assert.equal(V.fix(q),q,q);
});

test('short complete questions that end on a joining word go at once',async()=>{
  for(const q of ['what am I looking at','where are we at','what can you help me with','is the markup on','are the alerts on'])assert.equal(V.complete(q),true,q);
  for(const q of ['what am I looking at on','where are we at with','is the markup on the','where is gold at'])assert.equal(V.complete(q),false,q);
  assert.deepEqual(await live('where are we at'),['where are we at']);
});

test('an everyday noun that sounds like a study or a period stays as heard',()=>{
  for(const n of ['mac','Mac','mack','maid','mint','dal','daisy'])
    for(const q of ['put on a '+n,'add a '+n,'put the '+n+' on','show me a '+n])assert.equal(V.fix(q),q,q);
  assert.equal(V.fix('add mac dee'),'add MACD');
});
