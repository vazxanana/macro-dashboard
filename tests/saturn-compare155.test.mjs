import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import C from '../assets/cp-core.js';

const source=readFileSync(new URL('../assets/charts-pro.js',import.meta.url),'utf8');
function part(a,b){
  const start=source.indexOf(a),end=source.indexOf(b,start);
  assert.ok(start>=0&&end>start,a);
  return source.slice(start,end);
}
const code=[
  part('  const raw =','\n'),
  part('  function exportCsv()','\n'),
  part('  const comparisonStyle =','  async function cmpLoad('),
  part('  function petDriver(){','  // what assets/saturn-control.js reads'),
  'petDriver().chartData'
].join('\n');

function fixture(){
  const S={act:0,n:1,cells:[{k:'nq',tf:'1m'}]};
  const candles=Array.from({length:6},(_,i)=>({time:1700000040+i*60,open:25+i,high:30+i,low:20+i,close:29+i,volume:12+i}));
  const cell={i:0,key:'nq|1m',studyKey:'nq|1m',token:23,bars:candles,fresh:true};
  const lines=new Set(),files=[],queries=[];
  cell.chart={
    addSeries(type,style){
      assert.equal(type,env.LW.LineSeries);
      const line={style,points:[],data(){return this.points;},setData(points){if(env.broken)throw Error('paint');this.points=points;}};
      lines.add(line);
      return line;
    },
    removeSeries(line){lines.delete(line);}
  };
  const env={
    C,S,CELLS:[cell],act:()=>env.CELLS[S.act],ACCT_U:'owner',GUEST:false,VT:'',POP:false,VIEW:null,window:{},
    LW:{LineSeries:{}},setTimeout,clearTimeout,AbortController,applyMode(){env.mode=S.cells[0].cmp?2:0;},
    save(){env.saved=S.cells[0].cmp;},mk:c=>C.BY[S.cells[c.i].k],tfOf:c=>C.TF[S.cells[c.i].tf],
    built:c=>!!c.isBuilt,tzOf:()=>3600,note(){},saveFile(...args){files.push(args);},
    async bars(k,tf,q){queries.push({k,tf,q});return candles;}
  };
  const call=runInNewContext(code,env);
  const go=(action,market,signal)=>call(market===undefined?{action}:{action,market},signal);
  return {go,cell,S,env,lines,files,queries,candles};
}

test('chart comparison paints the requested closes at chart time, reports state, and restores scale on removal',async()=>{
  const {go,cell,S,env,lines,queries,candles}=fixture();
  const added=await go('overlay','ES');
  assert.equal(added.ok,true,added.text);
  assert.equal(queries.length,1);
  assert.equal(queries[0].k,'es');
  assert.equal(queries[0].tf,'1m');
  assert.equal(S.cells[0].cmp,'es');
  assert.equal(env.saved,'es');
  assert.equal(env.mode,2);
  assert.equal(lines.size,1);
  assert.ok(lines.has(cell.cmpS));
  assert.deepEqual(Array.from(cell.cmpS.data(),p=>[p.time,p.value]),candles.map(b=>[b.time+3600,b.close]));
  const current=await go('comparison');
  assert.equal(current.ok,true);
  assert.match(current.text,/\bES\b/i);
  assert.equal(queries.length,1);
  const removed=await go('removeOverlay');
  assert.equal(removed.ok,true,removed.text);
  assert.equal(lines.size,0);
  assert.ok(!cell.cmpS);
  assert.equal(S.cells[0].cmp,undefined);
  assert.equal(env.saved,undefined);
  assert.equal(env.mode,0);
});

test('overlay rejects unknown, same and unsupported market/timeframe pairs before loading',async()=>{
  const {go,cell,S,queries}=fixture();
  for(const name of ['not-a-market','NQ','ES then buy NQ',''])assert.equal((await go('overlay',name)).ok,false,name);
  S.cells[0].tf='2m';cell.key=cell.studyKey='nq|2m';
  assert.equal((await go('overlay','BTC')).ok,false);
  assert.equal(queries.length,0);
  assert.equal(S.cells[0].cmp,undefined);
});

test('no comparison gets painted over replay, price-built or unready charts',async()=>{
  for(const change of [{replay:{bars:[],at:0}},{isBuilt:true},{bars:[]},{key:'es|1m'}]){
    const {go,cell,lines,S}=fixture();
    Object.assign(cell,change);
    assert.equal((await go('overlay','ES')).ok,false,JSON.stringify(change));
    assert.equal(lines.size,0);
    assert.equal(S.cells[0].cmp,undefined);
  }
});

test('failed market fetch, empty result and series error keep the previous comparison intact',async()=>{
  for(const issue of ['fetch','empty','paint']){
    const {go,cell,env,lines,S}=fixture();
    assert.ok((await go('overlay','ES')).ok);
    const prior=cell.cmpS;
    if(issue==='paint')env.broken=true;
    else env.bars=async()=>{if(issue==='fetch')throw Error('offline');return [];};
    assert.equal((await go('overlay','XAU')).ok,false,issue);
    assert.equal(cell.cmpS,prior);
    assert.equal(lines.size,1);
    assert.ok(lines.has(prior));
    assert.equal(S.cells[0].cmp,'es');
    assert.equal(env.saved,'es');
  }
});

test('overlay discards late bars after a market, account or active panel change',async()=>{
  for(const change of ['market','account','panel']){
    const {go,cell,env,lines,S,candles}=fixture();
    let finish;
    env.bars=()=>new Promise(resolve=>{finish=resolve;});
    const job=go('overlay','ES');
    await Promise.resolve();
    if(change==='market'){S.cells[0].k='xau';cell.key=cell.studyKey='xau|1m';cell.token++;}
    if(change==='account')env.ACCT_U='other';
    if(change==='panel'){S.cells.push({k:'xau',tf:'1m'});S.n=2;S.act=1;}
    finish(candles);
    assert.equal((await job).ok,false,change);
    assert.equal(lines.size,0);
    assert.equal(S.cells[0].cmp,undefined);
  }
});

test('CSV uses UTC raw candles including only the known replay prefix and no future candles',async()=>{
  const {go,cell,candles,files}=fixture();
  cell.replay={at:2,bars:candles};
  const result=await go('csv');
  assert.equal(result.ok,true,result.text);
  assert.equal(files.length,1);
  const [csv,name,type]=files[0];
  assert.equal(name,'NQ-1m-3-candles.csv');
  assert.equal(type,'text/csv');
  assert.equal(csv,C.csv(candles.slice(0,3),2));
  assert.match(csv,/^time_utc,open,high,low,close,volume\n2023-11-14 22:14:00,/);
});

test('CSV skips empty data and mismatched panels and reports download exceptions',async()=>{
  for(const issue of ['empty','mismatch','download']){
    const {go,cell,env,files}=fixture();
    if(issue==='empty')cell.bars=[];
    if(issue==='mismatch')cell.key='es|1m';
    if(issue==='download')env.saveFile=()=>{throw Error('blocked');};
    assert.equal((await go('csv')).ok,false,issue);
    assert.equal(files.length,0);
  }
});

test('a timed out comparison or malformed candles cannot replace a valid series',async()=>{
  for(const issue of ['timeout','duplicate','bad close']){
    const {go,cell,env,lines,candles}=fixture();
    assert.ok((await go('overlay','ES')).ok);
    const prior=cell.cmpS;
    if(issue==='timeout'){
      env.setTimeout=fn=>setTimeout(fn,1);
      env.bars=()=>new Promise(()=>{});
    }else if(issue==='duplicate')env.bars=async()=>[candles[0],candles[0]];
    else env.bars=async()=>[{...candles[0],close:NaN}];
    assert.equal((await go('overlay','Gold')).ok,false,issue);
    assert.equal(cell.cmpS,prior);
    assert.equal(lines.size,1);
  }
});

test('repeating a market does not stack lines and selecting another alias replaces the old one',async()=>{
  const {go,cell,lines,queries,S}=fixture();
  assert.ok((await go('overlay','ES')).ok);
  const prior=cell.cmpS;
  assert.ok((await go('overlay','es')).ok);
  assert.equal(queries.length,1);
  assert.equal(cell.cmpS,prior);
  assert.ok((await go('overlay','Gold')).ok);
  assert.equal(S.cells[0].cmp,'xau');
  assert.equal(lines.size,1);
  assert.ok(!lines.has(prior));
});

test('guest, shared and signed-out requests cannot download or alter the chart',async()=>{
  for(const ctx of [{ACCT_U:''},{GUEST:true},{VT:'live'},{VIEW:{}},{POP:true}]){
    const {go,env,files,queries}=fixture();
    Object.assign(env,ctx);
    assert.equal((await go('overlay','ES')).ok,false);
    assert.equal((await go('csv')).ok,false);
    assert.equal(files.length,0);
    assert.equal(queries.length,0);
  }
});

test('stopping an in-flight request prevents a late overlay',async()=>{
  const {go,env,S,lines}=fixture();
  const ctl=new AbortController();
  let deliver;
  env.bars=()=>new Promise(resolve=>{deliver=resolve;});
  const pending=go('overlay','ES',ctl.signal);
  ctl.abort();
  deliver([{time:1,close:20}]);
  assert.equal((await pending).ok,false);
  assert.equal(lines.size,0);
  assert.equal(S.cells[0].cmp,undefined);
});

test('only explicit candle downloads and market overlays are captured',async()=>{
  const parse=(await import('../assets/pet-tasks.js')).default.chartDataIntent;
  assert.deepEqual(parse('overlay ES on this chart'),{action:'overlay',market:'ES'});
  assert.deepEqual(parse('add comparison overlay for EUR/USD'),{action:'overlay',market:'EUR/USD'});
  assert.deepEqual(parse('remove comparison overlay'),{action:'removeOverlay'});
  assert.deepEqual(parse('comparison status'),{action:'comparison'});
  assert.deepEqual(parse('Please download the candles as CSV.'),{action:'csv'});
  for(const q of ['download trades as CSV','export CSV','compare with ES','overlay RSI','overlay ES then buy','download candles as CSV and sell','overlay Fibonacci'])assert.equal(parse(q),null,q);
});
