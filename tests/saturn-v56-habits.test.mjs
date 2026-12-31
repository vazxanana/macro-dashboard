import {test} from 'node:test';
import assert from 'node:assert/strict';
import {historyPage} from './helpers/setupHistory55.mjs';

const compare='compare both retests';
const offer=/remember this comparison/i;
async function ask(p,time,command=compare){
 p.setNow(time);
 const response=await p.ask(command);
 assert.ok(response.ok,command+' — '+response.text);
 assert.deepEqual(p.layers,[]);
 return response.text;
}
async function threeVisits(p,start=1000){
 for(let i=0;i<3;i++){
  const text=await ask(p,start+i*10000);
  if(i<2)assert.doesNotMatch(text,offer);
  else assert.match(text,offer);
 }
}
test('Three spaced runs offer to remember a comparison and require explicit acceptance',async()=>{
 const p=historyPage();
 await threeVisits(p);
 assert.match(await ask(p,22000,'remember this comparison'),/saved for this page/i);
 for(const at of [31000,41000,51000])assert.doesNotMatch(await ask(p,at),offer);
});
test('Rapid duplicate requests count as a single visit',async()=>{
 const p=historyPage();
 for(const at of [1000,1000,1200,1800,2900,11000])assert.doesNotMatch(await ask(p,at),offer);
 assert.match(await ask(p,21000),offer);
});
test('A different sample size or outcome horizon cannot inflate the count',async()=>{
 const p=historyPage();
 const commands=[compare,compare+' over the last twenty candles',compare+' after one candle',compare];
 for(const [i,q] of commands.entries())assert.doesNotMatch(await ask(p,1000+i*10000,q),offer);
});
test('No thanks dismisses the suggestion for later matching comparisons',async()=>{
 const p=historyPage();
 await threeVisits(p);
 await ask(p,22000,'no thanks');
 for(const at of [31000,41000,51000,61000])assert.doesNotMatch(await ask(p,at),offer);
});
test('Stopping clears earlier visits and resuming starts a new count',async()=>{
 const p=historyPage();
 await ask(p,1000);await ask(p,11000);
 await ask(p,12000,'stop suggesting comparisons');
 for(const at of [21000,31000,41000])assert.doesNotMatch(await ask(p,at),offer);
 await ask(p,42000,'resume suggesting comparisons');
 await threeVisits(p,51000);
});
