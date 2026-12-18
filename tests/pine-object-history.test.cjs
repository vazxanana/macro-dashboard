'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const P=require('../assets/ms-script.js');
const bars=Array.from({length:12},(_,i)=>({time:1704067200+i*60,open:100+i,high:102+i,low:99+i,close:101+i,volume:5}));
const declaration='indicator("Historic objects")\ntype Level\n    float price\ntype Record\n    Level level\nRecord record = Record.new(Level.new(close))';
const run=(body,version=6,engine=P,B=bars,opts={})=>engine.run('pine','//@version='+version+'\n'+declaration+'\n'+body,B,{baseSec:60,...opts});
const values=x=>x.plots.map(p=>p.v);

test('v6 historical object lookup before nested field access matches a scalar series history',()=>{
 const body='value = record.level.price\nplot((record[2]).level.price)\nplot(value[2])\nplot((record[0]).level.price)';
 const expected=[[null,null,...bars.slice(0,-2).map(b=>b.close)],[null,null,...bars.slice(0,-2).map(b=>b.close)],bars.map(b=>b.close)];
 assert.deepEqual(values(run(body)),expected);
 const short=values(run(body,6,P,bars.slice(0,7)));
 assert.deepEqual(short,expected.map(row=>row.slice(0,7)));
});
test('v6 rejects direct UDT field history while keeping v5 and namespaced data behavior',()=>{
 const direct='plot(record.level.price[1])';
 assert.deepEqual(values(run(direct,5))[0],[null,...bars.slice(0,-1).map(b=>b.close)]);
 assert.throws(()=>run(direct),/cannot index an object field directly.*line 8/i);
 assert.throws(()=>run('plot((record[1]).level.price[1])'),/cannot index an object field directly.*line 8/i);
 assert.throws(()=>run('plot(record[1].level.price)'),/Wrap an object history reference in parentheses/);
 assert.deepEqual(values(run('plot(barstate.ishistory[1] ? 1 : 0)'))[0],[0,...Array(11).fill(1)]);
});
test('different historical object identities are retained across calls and missing fields are diagnosed',()=>{
 const source='prior(Record item) =>\n    (item[1]).level.price\nplot(prior(record))\nplot(prior(Record.new(Level.new(close + 50))))';
 const plots=values(run(source));
 assert.deepEqual(plots[0],[null,...bars.slice(0,-1).map(b=>b.close)]);
 assert.deepEqual(plots[1],[null,...bars.slice(0,-1).map(b=>b.close+50)]);
 assert.throws(()=>run('plot((record[0]).missing)'),/Unknown object field missing/);
});
test('browser namespace retains the prior confirmed object across provisional updates',()=>{
 const sandbox={window:{}};
 vm.runInNewContext(fs.readFileSync(require.resolve('../assets/ms-script.js'),'utf8'),sandbox);
 const terminal=bars.at(-1);
 const ticks=[
  {...terminal,high:terminal.open,low:terminal.open,close:terminal.open,confirmed:false},
  {...terminal,confirmed:true}
 ];
 const r=run('plot((record[1]).level.price)\nplot((record[0]).level.price)',6,sandbox.window.MS_SCRIPT,bars,{realtimeTicks:ticks});
 assert.deepEqual(JSON.parse(JSON.stringify(r.realtimeTrace.map(t=>t.values))),[[bars.at(-2).close,terminal.open],[bars.at(-2).close,terminal.close]]);
});
