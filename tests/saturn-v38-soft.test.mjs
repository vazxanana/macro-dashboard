import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {hearer}=createRequire(import.meta.url)('../assets/companion-live.js');
const soft=[.006,.008,.007,.009];
test('Soft onset bridges one or two brief dips without counting those frames as speech',()=>{
 for(const pattern of [[...soft,.002,...soft],[...soft,.001,.001,...soft],[.006,.008,.002,.007,.009,.003,...soft]]){
  const {ear,feed}=room();
  assert.deepEqual(feed(pattern,pattern.length-1),[]);
  assert.equal(ear.push(pattern.at(-1)),'start');
  assert.equal(ear.soft(),true);
  assert.equal(ear.voiced(),160);
  assert.deepEqual(feed(soft,8),[]);
  assert.equal(ear.voiced(),320);
  assert.deepEqual(feed([.001],23),['end']);
 }
});
test('Separated sounds, pulsing hum, playback and resets do not complete a quiet onset',()=>{
 for(const pattern of [[...soft,.001,.001,.001],[.008,.008,.008,.008,.002],[.007,.007,.05,.007,.001,.007,.007,.007,.007,.001]])
  assert.deepEqual(room().feed(pattern,100),[]);
 const {ear,feed}=room();
 feed(soft,7);
 assert.equal(ear.push(.002,true),null);
 assert.deepEqual(feed(soft,7),[]);
 ear.rest();
 feed(soft,4);feed([.001],2);ear.rest();
 assert.deepEqual(feed(soft,7),[]);
});
test('A fan after soft speech counts toward the selected pause without padding the spoken duration',()=>{
 for(const [mode,frames] of [[false,23],['quick',15],[true,50]]){
  const ear=hearer(mode);
  for(let i=0;i<30;i++)ear.push(.001);
  for(let i=0;i<32;i++)ear.push(soft[i%4]);
  for(let i=1;i<frames;i++)assert.equal(ear.push(i%2?.0061:.0059),null);
  assert.equal(ear.push(.006),'end');
  assert.equal(ear.voiced(),640);
  assert.equal(ear.tail(),frames);
  for(let i=0;i<200;i++)assert.equal(ear.push(.006),null);
 }
});
test('Speech can resume over a steady background without losing the next syllable',()=>{
 const {ear,feed}=room();
 assert.deepEqual(feed(soft,30),['start']);
 assert.deepEqual(feed([.006],18),[]);
 assert.equal(ear.tail(),18);
 assert.deepEqual(feed([.008,.006,.005,.007],30),[]);
 assert.equal(ear.voiced(),1200);
 assert.deepEqual(feed([.001],23),['end']);
});
function room(noise=.001){
  const ear=hearer();
  const feed=(levels,n,over=false)=>Array.from({length:n},(_,i)=>ear.push(levels[i%levels.length],over)).filter(Boolean);
  assert.deepEqual(feed([noise],30),[]);
  return {ear,feed};
}
test('Soft phrases retain their onset and quieter syllables and close at the usual pause',()=>{
  const {ear,feed}=room();
  assert.deepEqual(feed(soft,7),[]);
  assert.equal(ear.push(.009),'start');
  assert.equal(ear.voiced(),160);
  assert.deepEqual(feed([.0045,.006],32),[]);
  assert.equal(ear.voiced(),800);
  assert.deepEqual(feed([.001],22),[]);
  assert.equal(ear.push(.001),'end');
});
test('Quiet detection rejects steady hum, a single click, brief sounds and louder background noise',()=>{
  for(const levels of [[.008],[.0079,.0081],[.001,.003],[.008,.008,.008,.05,.008,.008,.008,.008]])
    assert.deepEqual(room().feed(levels,100),[]);
  assert.deepEqual(room(.004).feed(soft,100),[]);
  const {feed}=room();
  assert.deepEqual(feed(soft,7),[]);
  assert.deepEqual(feed([.001],25),[]);
});
test('Normal and playback onset thresholds stay unchanged and interrupted quiet runs reset',()=>{
  const {ear,feed}=room();
  feed(soft,7);ear.rest();
  assert.deepEqual(feed(soft,7),[]);
  ear.newVoice();
  assert.deepEqual(feed(soft,32,true),[]);
  assert.deepEqual(feed([.08],12,true),[]);
  assert.equal(ear.push(.08,true),'start');
  ear.rest();
  assert.deepEqual(feed([.05],4),[]);
  assert.equal(ear.push(.05),'start');
  assert.deepEqual(feed(soft,23),['end']);
});
