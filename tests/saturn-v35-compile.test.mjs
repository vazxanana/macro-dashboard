import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {compileRouteSteps,bridgeSnapshot}=createRequire(import.meta.url)('../assets/pet-tasks.js');
function view(market,frame,indicators){
  const snap=bridgeSnapshot({ready:true,market,frame,indicators}),panel='[1,null]';
  return {...snap,panel,key:panel+snap.fingerprint,state:{indicators}};
}
function fixture(){
  const reference=view('gold','1h',['EMA 20','SMA 10']);
  const views=[null,view('silver','30m',['EMA 42','RSI 14']),view('oil','1h',['EMA 20','SMA 10'])];
  const targets=[reference,...views.slice(1)].map(({market,frame})=>({market,frame}));
  return {index:1,targets,reference,limit:3,spent:2,survey:{index:1,spent:2,views,selected:{tolerance:5,cost:1,counts:[1,0]}}};
}
test('Route compile uses relative counts, absolute destinations and exact before and after fingerprints',()=>{
  const route=fixture(),original=JSON.stringify(route);
  const [,silver,oil]=route.survey.views;
  assert.deepEqual(compileRouteSteps(route),[
    {market:'xag',frame:'30m',before:silver.key,after:view('silver','30m',['EMA 42','SMA 20','RSI 14']).key,list:[{t:'sma',n:20}],kept:1},
    {market:'wtico',frame:'1h',before:oil.key,after:oil.key,list:[],kept:2}
  ]);
  assert.equal(JSON.stringify(route),original);
});
test('Route compile rejects stale survey state, changed targets and inconsistent budgets',()=>{
  for(const mutate of [
    r=>r.limit--,r=>r.spent--,r=>r.index++,r=>r.targets[1].market='xau',r=>r.targets[1].frame='1h',
    r=>r.survey.selected.cost--,r=>r.survey.selected.counts.reverse(),r=>r.survey.selected.counts.pop(),
    r=>r.survey.selected.tolerance=26,r=>r.survey.views[1].state.indicators.push('RSI 7'),
    r=>r.survey.views[1].families.ema.pop(),r=>r.survey.views[1].panel='[2,1]',r=>r.survey.selected=null
  ]){
    const route=fixture();mutate(route);assert.equal(compileRouteSteps(route),null,String(mutate));
  }
});
test('Route compile refuses an overfull destination even if the quoted costs match',()=>{
  const route=fixture();
  route.survey.views[1]=view('silver','30m',['EMA 42',...Array(10).fill('RSI 14')]);
  assert.equal(compileRouteSteps(route),null);
});
