import {test} from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';
import {historyPage} from './helpers/setupHistory55.mjs';
function visit(){
 const p=historyPage();
 return {...p,at(ms,q='compare both retests'){p.setNow(ms);return p.ask(q);}};
}
test('rolling window ages out individual observations and explains the prompt',async()=>{
 const p=visit();
 await p.at(1000);await p.at(800000);
 assert.doesNotMatch((await p.at(902000)).text,/remember this comparison/i);
 const offered=await p.at(912000);
 assert.match(tasks.dueSpeechLead(offered,offered.text),/remember this comparison/);
 assert.match((await p.ask('why did you suggest that')).text,/3 times within 15 minutes/);
 assert.match((await p.ask('yes save it')).text,/Saved for this page/);
 assert.equal(p.layers.length,0);
});
test('recent habits rank by visits, age out, and speak the most common comparison',async()=>{
 const p=visit();
 for(const ms of [1000,4000,8000,11000])await p.at(ms);
 for(const ms of [15000,19000])await p.at(ms,'count demand retests');
 const result=await p.ask('which comparisons do I use most');
 assert.match(result.text,/4 runs.*both sides.*2 runs.*demand/);
 assert.doesNotMatch(tasks.dueSpeechLead(result,result.text),/2 runs/);
 assert.match((await p.at(940000,'show my comparison habits')).text,/No repeated/);
});
test('clear observations separately from saved settings and preserve a pause',async()=>{
 const p=visit();
 await p.at(1000);await p.at(6000);
 await p.ask('save this comparison');
 await p.ask('clear comparison habits');
 assert.match((await p.ask('show my comparison habits')).text,/No repeated/);
 assert.equal((await p.ask('run my saved comparison')).ok,true);
 await p.ask('stop suggesting comparisons');
 await p.ask('clear comparison habits');
 assert.match((await p.ask('comparison suggestion status')).text,/off/);
 assert.match((await p.ask('show my comparison habits')).text,/No activity/);
});
test('old consent cannot be applied after changing a follow-up or starting a new offer',async()=>{
 const p=visit();
 await p.at(1000);await p.at(6000);await p.at(11000);
 const accept=tasks.planContext('yes save it',p.env);
 await p.ask('just supply');
 assert.equal((await tasks.run(accept,p.env)).ok,false);
 for(const ms of [15000,19000,23000])await p.at(ms,'count demand retests');
 assert.equal((await tasks.run(accept,p.env)).ok,false);
 assert.equal((await p.ask('show my saved comparison settings')).ok,false);
});
test('activity stays on one page and is dropped on disposal',async()=>{
 const p=visit();
 await p.at(1000);await p.at(6000);
 assert.match((await visit().at(6000,'show my comparison habits')).text,/No repeated/);
 tasks.clearDrawings(p.env);
 assert.match((await p.ask('show my comparison habits')).text,/No repeated/);
});
