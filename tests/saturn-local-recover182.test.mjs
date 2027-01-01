import test from 'node:test';
import assert from 'node:assert/strict';
import S from '../assets/saturn-recover.js';
import desk from '../assets/pet-desk.js';
function fixture(){
 let now=1000;
 const t=S.create({desk,now:()=>now});
 const say=q=>{t.hear();const result=t.rewrite(q,'');assert.equal(result?.ask,undefined,q);return result?.text||'';};
 return {say,t,expire:()=>now+=300000};
}
test('separate missing input, blocked permission, recognition and silent replies',()=>{
 const {say}=fixture();
 assert.match(say('Help with my microphone'),/Which part/);
 assert.match(say('no transcript'),/permission/);
 assert.match(say('permission denied'),/privacy settings/);
 assert.match(say('meter moves'),/input activity/);
 assert.match(say('wrong words'),/displayed words/);
 assert.match(say('no audio'),/spoken replies/);
 assert.match(say('undo voice report'),/displayed words/);
 assert.match(say('review voice checks'),/Recognition/);
});
test('timings are reported observations and ambiguous intervals do not trigger a retry',()=>{
 const {say}=fixture();
 assert.match(say('you take too long to speak'),/Where is the wait/);
 assert.match(say('transcript 0.5 seconds, answer 1 second, audio 4 seconds'),/transcript 500 ms, answer 500 ms, playback 3000 ms.*first sound/);
 assert.match(say('transcript 3 seconds answer 1 second audio 4 seconds'),/previous report/);
 assert.match(say('transcript 1 second answer 2 seconds audio 3 seconds'),/No single stage/);
 assert.match(say('try again'),/not replayed/);
});
test('protect prior actions and clear troubleshooting after interruption or reset',()=>{
 const {say,t,expire}=fixture();
 t.hear();t.did('private request','do');t.outcome(false,'');
 assert.match(say('your voice sounds robotic'),/numbers/);
 assert.match(say('numbers only'),/characters/);
 assert.doesNotMatch(say('retry that'),/private request/);
 expire();assert.doesNotMatch(say('review voice checks'),/Reported symptoms/);
 say('my mic is not working');t.reset();
 assert.doesNotMatch(say('review voice checks'),/Reported symptoms/);
});
test('compare labelled voice reports in mixed units, then navigate and review advice',()=>{
 const {say}=fixture();
 say('slow reply');
 assert.match(say('first reply: transcript 250ms, answer 1 second, audio 3 seconds'),/playback 2000 ms.*follow-up greeting/);
 assert.match(say('follow-up reply transcript 0.4 s answer 900ms audio 1.5s'),/total 1500 ms faster.*transcript 150 ms slower.*answer 250 ms faster.*playback 1400 ms faster/);
 assert.match(say('is the first reply slower?'),/latest report of each type.*cannot explain/);
 assert.match(say('show sample previous'),/Sample 1/);
 assert.match(say('show sample previous'),/Still on sample 1/);
 assert.match(say('which stage was slowest'),/Longest reported stage • playback/);
 assert.match(say('compare samples 2 and 1'),/total 1500 ms slower/);
});
test('summaries require three observations and previews never add to the sample count',()=>{
 const {say}=fixture();
 say('slow reply');
 say('transcript 1s answer 3s audio 5s');
 say('transcript 1s answer 2s audio 3s');
 assert.match(say('show median timings'),/at least three/);
 assert.match(say('transcript 1s answer 2s audio 3s?'),/Hypothetical only/);
 say('transcript 2s answer 4s audio 4s');
 assert.match(say('show median timings'),/across 3.*total 4000 ms.*transcript 1000 ms.*answer 2000 ms.*playback 1000 ms/);
 assert.match(say('undo last timing'),/remaining • 2/);
 assert.match(say('clear voice timings?'),/Nothing changed/);
 assert.match(say('list voice timings'),/Sample 2/);
 say('clear voice timings');
 assert.match(say('list voice timings'),/No timings reported/);
});
