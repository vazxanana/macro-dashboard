import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const I=createRequire(import.meta.url)('../assets/saturn-indicators.js');
const request='make an indicator of EMA 20 and SMA 20';
const draft=()=>I.parse(request).spec;

test('ordinal edits distinguish equal periods and leave the original intact',()=>{
  const original=draft();
  const changed=I.revise('replace the second plot with HMA 55',original).spec;
  assert.deepEqual(changed.plots.map(x=>[x.type,x.n]),[['ema',20],['hma',55]]);
  assert.equal(original.plots[1].n,20);
  assert.equal(I.revise('set plot two period to 10',changed).spec.plots[1].n,10);
});

test('individual colours travel with a reordered plot and can be reset together',()=>{
  const colored=I.revise('make the first line red',draft()).spec;
  const reordered=I.revise('swap plot one with the last plot',colored).spec;
  assert.equal(reordered.plots[1].type,'ema');
  assert.match(I.build(reordered).code.split('\n').filter(l=>l.startsWith('plot('))[1],/color=color.red/);
  assert.doesNotMatch(I.build(I.revise('make them green',reordered).spec).code,/color.red/);
});

test('flat lines, invalid references and unsupported edits require clarification',()=>{
  const s=I.parse('make an indicator of RSI 14 with lines at 30 and 70').spec;
  for(const phrase of ['remove the first line','remove plot 1','change plot 1 to 201','change plot 1 to EMA 20','make plot 5 red','no, make plot one green','drop plot one and approve']){
    assert.ok(I.revise(phrase,s)?.ask,phrase);
  }
  assert.equal(s.plots[0].n,14);
});

test('listing and removing plots stays in preview until approval',async()=>{
  const env={now:()=>10,desk:()=>assert.fail('unexpected chart access')};
  const send=q=>I.turn(q,env).run();
  await send(request);
  assert.match((await send('which plot is which?')).text,/2\. SMA/i);
  await send('remove the first plot');
  assert.doesNotMatch((await send('list plots')).text,/EMA/i);
  await send('undo');
  assert.match((await send('list plots')).text,/EMA/i);
});
