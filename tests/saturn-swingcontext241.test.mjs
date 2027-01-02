import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import api from '../assets/pet-tasks.js';
const src=readFileSync(new URL('../assets/global-companion.js',import.meta.url),'utf8');
const code=src.slice(src.indexOf(' function routineContext('),src.indexOf(' function routedChartRoutine('));
const question='go H4 and mark A and V levels';
const prior={market:null,frame:'4h',drawing:'mark a and v levels'};
function setup(chartPage=true){
 const calls=[],messages=[],log={lastElementChild:{isConnected:true}},who={u:'owner'};
 let time=100,valid=true;
 const state={market:'gbpusd',frame:'4h',layout:1,activeChart:1},cx={series:{},replay:()=>false};
 const world={chartPage,identityReady:true,disposed:false,localOnly:{checked:false},document:{hidden:false,querySelector:()=>null},panel:{hidden:false},
  Date:{now:()=>time},log,who,petWorld:{chartState:()=>state,drawingChart:()=>cx},window:{AureumPetTasks:api},
  chartMarkupTurn:(q,intent)=>calls.push(intent),clearRecovery(){},input:{},status:{},
  message(role,text){messages.push(text);log.lastElementChild={isConnected:true}}};
 const {turn,capture}=vm.runInNewContext(code+';({turn:swingTurn,capture:captureChartRoutine})',world);
 return {calls,messages,log,state,who,ask:q=>turn(q,api),capture:()=>capture(log.lastElementChild,question,prior,()=>valid),
  expire:()=>time+=120000,undo:()=>valid=false};
}
test('active GBP/USD uses H4 and a bare Gold follow-up repeats the confirmed task',()=>{
 const p=setup();p.ask(question);p.capture();p.ask('gold');
 assert.deepEqual(p.calls,[prior,{...prior,market:'xau'}]);
});
test('Desk asks for the missing market and keeps the drawing and interval',()=>{
 const p=setup(false);p.ask(question);assert.match(p.messages.at(-1),/4h.*A and V/);
 p.ask('Gold');assert.deepEqual(p.calls,[{...prior,market:'xau'}]);
});
test('no carry after undo, another message, market switch, account change, expiry or detachment',()=>{
 for(const change of [p=>p.undo(),p=>p.log.lastElementChild={isConnected:true},p=>p.state.market='btc',
 p=>p.who.u='other',p=>p.expire(),p=>p.log.lastElementChild.isConnected=false]){
  const p=setup();p.capture();change(p);p.ask('gold');assert.equal(p.calls.length,0);
 }
});
test('one side, lookback, market and interval may be explicit without a second turn',()=>{
 assert.deepEqual(api.swingChartRequest(question+' on gold'),{...prior,market:'xau'});
 assert.deepEqual(api.swingChartRequest('switch to H1 then plot V levels over 60 candles on bitcoin'),
 {market:'btc',frame:'1h',drawing:'mark v levels over the last 60 candles'});
 assert.deepEqual(api.swingRetarget('now bitcoin',prior),{...prior,market:'btc'});
 for(const q of ['gold or silver','no gold','gold and buy','why gold','gold?','cancel orders'])assert.equal(api.swingRetarget(q,prior),null,q);
 for(const q of [question+' on gold H1',question+' and sell','do not '+question,question+' over 0 candles'])assert.equal(api.swingChartRequest(q),null,q);
});
