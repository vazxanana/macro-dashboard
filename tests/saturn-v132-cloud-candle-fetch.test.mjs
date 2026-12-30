import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import S from '../assets/saturn-strategy.js';

const source=readFileSync(new URL('../assets/global-companion.js',import.meta.url),'utf8');
// Exercise the companion adapter without mounting UI or reading any browser state.
function world(fetch){
  const helper=source.slice(source.indexOf(' async function strategyCandles('),source.indexOf(' petWorld={'));
  const methods=source.slice(source.indexOf('  strategyCandles,'),source.indexOf('  async price(k)'));
  return runInNewContext(helper+'\n({'+methods+'})',{fetch,AbortSignal});
}
const now=Date.UTC(2026,1,11,15);
const bars=[{time:now/1000-3600,open:10,low:10,high:11,close:11}];
const study=S.study('1h.\nBuy when the candle closes bullish.');
for(const [name,response,legacy,reason] of [
  ['HTTP error',()=>new Response('private',{status:503}),null,/request failed/],
  ['malformed JSON',()=>new Response('private'),null,/request failed/],
  ['network error',()=>{throw Error('private');},null,/request failed/],
  ['missing bars',()=>Response.json({}),null,/data unavailable/],
  ['empty bars',()=>Response.json({bars:[]}),[],/no candles returned/],
  ['success',()=>Response.json({bars}),bars,/MET on 1h/]
]){
  test('strategy and detached legacy fetch on '+name,async()=>{
    const calls=[];
    const env=world(async url=>{calls.push(url);return response();});
    env.now=()=>now;
    const {candles}=env;
    assert.deepEqual(await candles('btc','1h',1200),legacy);
    const strict=env.strategyCandles;
    let receiver;
    env.strategyCandles=function(...args){receiver=this;return strict(...args);};
    const result=await S.check(study,env,{market:'btc'});
    assert.equal(receiver,env);
    assert.deepEqual(calls,Array(2).fill('/md/bars?sym=btc&tf=1h&n=1200'));
    assert.equal(result.rows[0].status,legacy===bars?'met':'unknown');
    assert.match(S.report(result),reason);
    assert.doesNotMatch(S.report(result),/private/);
  });
}
