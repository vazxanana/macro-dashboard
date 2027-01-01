import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import tasks from '../assets/pet-tasks.js';
import CPT from '../assets/cp-types.js';
import C from '../assets/cp-core.js';

const parse=tasks.chartBoxIntent;
const source=readFileSync(new URL('../assets/charts-pro.js',import.meta.url),'utf8');
function section(a,b){
 const i=source.indexOf(a),j=source.indexOf(b,i+1);
 assert.ok(i>=0&&j>i,a);
 return source.slice(i,j);
}
function setup(type='renko'){
 const bars=Array.from({length:60},(_,i)=>({time:1000+i*60,open:100,close:100,high:101,low:99}));
 const cells=['nq','nq','nq'].map((k,i)=>({k,type:i===0?type:i===1?'range':'candles',tf:'1m'}));
 const CELLS=cells.map((_,i)=>({i,key:'nq|1m',bars}));
 const S={n:3,act:0,cells,syn:{type:false}};
 const events=[];
 const ctx={C,window:{CPT},CELLS,S,act:()=>CELLS[S.act],mk:()=>C.BY.nq,ty:c=>cells[c.i].type,
   save:()=>events.push('save'),redrawAll:()=>events.push('draw'),fit:c=>events.push(c.i)};
 const driver=runInNewContext(section('  const built = (c)','  const shown = (c)')+
   section('  function petDriver(){','  // what assets/saturn-control.js reads')+';petDriver()',ctx);
 return {events,S,ctx,run:q=>driver.chartBox(typeof q==='string'?parse(q):q)};
}

test('box size commands keep the requested chart type and consume every word',()=>{
 for(const [s,type,mult] of [['renko brick size to 2x','renko',2],['point and figure box size to very large','pnf',4],
   ['Kagi box size to 0.5×','kagi',0.5],['range bars box size to normal','range',1]]){
  assert.deepEqual(parse('Please set the '+s),{action:'set',type,mult});
 }
 assert.deepEqual(parse('set chart box size to small'),{action:'set',mult:0.5});
 assert.deepEqual(parse('What is my box size?'),{action:'inspect'});
 for(const s of ['set Renko box size to 2x then buy','set chart box size to -2','set box size to 3x',
   'set box size to 2x on panel 2','do not set box size to 4x','draw a box','set box size to 2x?','set box size to 0a5x'])
  assert.equal(parse(s),undefined,s);
});

test('read and set native box multipliers, fit the price-built panes and avoid extra writes',()=>{
 const {run,S,events}=setup();
 assert.match(run('what is the Renko box size?').text,/Renko.*1×/);
 assert.deepEqual(events,[]);
 const result=run('set Renko box size to 2x');
 assert.equal(result.ok,true);
 // Native rounding maps 2x the median range of 2 to the nearest permitted box, 5.
 assert.ok(result.text.includes(C.fmtPx(5,C.BY.nq.dec)));
 assert.equal(S.bx,2);assert.deepEqual(events,['draw',0,1,'save']);
 assert.equal(run('set box size to large').ok,true);
 assert.deepEqual(events,['draw',0,1,'save']);
 assert.equal(run('set chart box size to 0.5x').ok,true);
 assert.equal(S.bx,0.5);
});

test('unsupported units and mismatching charts leave chart type and size untouched',()=>{
 for(const type of ['candles','lbreak','range']){
  const {run,S,events}=setup(type);
  for(const s of ['set Renko box size to 2 ATR','set chart box size to 0.5 ATR','set box size to 4 ticks']){
   assert.deepEqual(parse(s),{action:'units'});assert.match(run(s).text,/median true range/);
  }
  assert.equal(run('set Renko box size to 2x').ok,false);
  if(type!=='range')assert.equal(run('set chart box size to small').ok,false);
  assert.equal(run({action:'set',mult:2,extra:1}).ok,false);
  assert.equal(run({action:'set',mult:'2'}).ok,false);
  assert.equal(S.cells[0].type,type);assert.equal(S.bx,undefined);assert.deepEqual(events,[]);
 }
});

test('a chart that is loading or cannot redraw keeps its existing size',()=>{
 const {ctx,run,S,events}=setup('pnf');
 S.bx=4;
 ctx.CELLS[0].key='es|1m';
 assert.equal(run('set box size to small').ok,false);
 ctx.CELLS[0].key='nq|1m';
 ctx.redrawAll=()=>{throw Error('redraw')};
 assert.equal(run('set box size to small').ok,false);
 assert.equal(S.bx,4);assert.deepEqual(events,[]);
});
