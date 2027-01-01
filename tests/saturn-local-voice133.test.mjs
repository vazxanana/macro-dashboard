import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import V from '../assets/saturn-voice.js';
import Tasks from '../assets/pet-tasks.js';

test('bounded fuzzy matching retains exact ranking and adjacent swaps at every cutoff',()=>{
  const source=readFileSync(new URL('../assets/saturn-voice.js',import.meta.url),'utf8');
  const start=source.indexOf('function distance('),end=source.indexOf('const LEX=',start);
  const distance=runInNewContext('('+source.slice(start,end).trim()+')');
  function full(a,b){
    const d=Array.from({length:a.length+1},(_,i)=>Array.from({length:b.length+1},(_,j)=>i+j));
    for(let i=1;i<=a.length;i++)for(let j=1;j<=b.length;j++){
      d[i][j]=Math.min(d[i-1][j]+1,d[i][j-1]+1,d[i-1][j-1]+Number(a[i-1]!==b[j-1]));
      if(i>1&&j>1&&a[i-1]===b[j-2]&&a[i-2]===b[j-1])d[i][j]=Math.min(d[i][j],d[i-2][j-2]+1);
    }
    return d[a.length][b.length];
  }
  const words=['','a','ba','ab','baab','baba','vwap','vawp','fibonacci','fibonnaci','economiccalendar','ecomoniccalender'];
  for(const a of words)for(const b of words){
    const exact=full(a,b);
    for(let limit=0;limit<=Math.max(a.length,b.length);limit++){
      const v=distance(a,b,limit);
      if(exact>limit)assert.ok(v>limit);else assert.equal(v,exact);
    }
  }
});
test('the longest spelled code wins without joining across a punctuation boundary',()=>{
  assert.equal(V.fix('show e u r u s d chart'),'show EURUSD chart');
  assert.equal(V.fix('show e-u-r u-s-d chart'),'show EURUSD chart');
  assert.equal(V.fix('show e u r, u s d chart'),'show EUR, USD chart');
  assert.equal(V.fix('add our S I 14'),'add RSI 14');
  assert.equal(V.fix('add e m a 20 and r s i 14'),'add EMA 20 and RSI 14');
});
test('ordinary speech, ambiguous numbers and sensitive input remain unchanged across requests',()=>{
  for(const input of ['open my usual goal chart','show gold fife minutes','yes, add e m a 20','do not add e may 20',
    'buy nas deck on the five minute','remove our S I 14','show nas deck '+'chart '.repeat(31)]){
    assert.equal(V.fix(input),input);
    assert.deepEqual(Tasks.plan(V.fix('show nas deck on the five minute'))?.[0],{do:'chart',market:'nas100',frame:'5m'});
  }
});
