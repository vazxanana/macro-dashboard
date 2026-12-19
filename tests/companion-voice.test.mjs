import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const src=fs.readFileSync('assets/companion-avatar.js','utf8');
const ctx={window:{}};
vm.runInNewContext(src.replace('Object.freeze({make,attach,','Object.freeze({spokenBrief,make,attach,'),ctx);
const {spokenBrief,nextIdea,asksForIdea}=ctx.window.AureumCompanionAvatar;
test('brief preserves percentages and skips code, links and long tails',()=>{
 const line=spokenBrief('XAUUSD M15 · -1.25%. [Details](https://secret.invalid). '+String.fromCharCode(96).repeat(3)+'pine\nstrategy.entry("secret")');
 assert.match(line,/gold against the dollar 15 minute, -1.25 percent/);
 assert.doesNotMatch(line,/secret/);
 assert.ok(spokenBrief('word '.repeat(400)).length<400);
});
test('ideas use the current run state before old metrics',()=>{
 assert.match(nextIdea({running:true,stale:true}),/finish/);
 assert.match(nextIdea({stale:true,count:0}),/changed/);
 assert.match(nextIdea({count:0}),/no closed/);
 assert.match(nextIdea({count:3}),/3 closed/);
 assert.match(nextIdea({page:'Charts Pro',indicators:['EMA']}),/EMA/);
 assert.equal(asksForIdea('What should we do next?'),true);
 assert.equal(asksForIdea('run backtest'),false);
});
