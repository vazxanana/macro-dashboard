import test from 'node:test';
import assert from 'node:assert/strict';
import voice from '../assets/saturn-voice.js';
import tasks from '../assets/pet-tasks.js';
import {historyPage} from './helpers/setupHistory55.mjs';

test('dictated remote scans preserve the exact target and checklist, in either order',async()=>{
  for(const ending of ['without switching panels and explain why','and explain why, without changing the active chart']){
    const p=historyPage(),target=historyPage();
    p.state.layout=2;
    p.state.market='xag';
    p.env.drawingChart=s=>s.activeChart===2?target.cx:p.cx;
    p.cx.bars=()=>{throw Error('must not scan active chart');};
    const fixed=voice.fix('Hey Saturn, could you sho me a trade set up on pannel number two, x ay you you ess dee haitch one '+ending+'?');
    assert.equal(fixed,'show me an opportunity on gold 1h on panel two and explain why without switching');
    const request=tasks.chartRequest(fixed,p.env);
    assert.equal(request.owns(),true);
    const result=await tasks.run(request.review(),p.env);
    assert.match(result.text,/Panel 2.*Passed touch.*Failed touch/s);
    const follow=voice.fix('Which criteria failed in pannel number two?');
    assert.equal(follow,'what failed on panel 2');
    assert.match((await p.ask(follow)).text,/Panel 2.*Failed touch/s);
    assert.equal(p.state.activeChart,1);
    assert.deepEqual([...target.layers,...p.layers],[]);
  }
});

test('decode only complete known letter sequences and supported chart intervals',()=>{
  for(const [request,target] of [
    ['ex ay gee you ess dee em ten','silver 10m'],
    ['ee you are you ess dee haitch two','euro dollar 2h'],
    ['three minute bee tee see you ess dee','bitcoin 3m'],
    ['gee bee pee jay pee why twelve hours','pound yen 12h'],
    ['the six-hour gold chart','gold 6h']
  ])assert.equal(voice.fix('Scan '+request+' for a trade set up'),'show me an opportunity on '+target,request);
});

test('panel readbacks retain both sides, scope, and the common close qualification',()=>{
  assert.equal(voice.fix('Could you tell me the difference between pannels number two and panel number three for de mand checks at the last common close?'),
    'compare panels 2 and 3 on demand at the last common close');
  assert.equal(voice.fix('What time frame did I ask you to scan?'),'repeat the scan request');
  assert.equal(voice.fix('Which panels match my scan?'),'which panels match');
  assert.equal(voice.fix('Are these panels in sync?'),'do the panels agree');
  assert.equal(voice.fix('Update my remote chart scan.'),'refresh the remote scan');
});

test('avoid the extra live listening wait only for fully specified readbacks',()=>{
  for(const q of ['Which panel am I on','What timeframe are we on','Could you tell me where did that value come from','Which panel did I ask for','What is this calculation based on'])
    assert.equal(voice.complete(q),true,q);
  for(const q of ['Which panel am I on and','Where did that value come from,','Where did this come from','What is the calculation of','What timeframe are we on for','Which panel am I on...','Which panel am I on then buy'])
    assert.equal(voice.complete(q),false,q);
});

test('keep partial codes, unclear panel numbers, extra actions and conflicting scopes untouched',()=>{
  for(const q of ['Scan ex ay gee you ess for a trade set up','Scan gold or silver for setups without switching',
    'Show me a trade setup on panel too without switching','Show a trade setup on gold without switching and buy',
    'Scan gold for a trade set up without switching and delete it','Compare pannels one and one',
    'Compare pannels two and three then confirm','Scan gold for a trade set up on panel one in panel two',
    'Scan gold for a trade set up without switching to panel two','Scan gold for a setup without switching without switching'])
    assert.equal(voice.fix(q),q,q);
});
