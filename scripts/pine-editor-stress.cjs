'use strict';
// Reproduce any run with PINE_SEED and PINE_CASES. No market data or external requests.
const assert = require('node:assert/strict');
function* cases(count, seed) {
  let state = seed >>> 0;
  const pick = xs => xs[(state = (Math.imul(state,1664525)+1013904223)>>>0) / 4294967296 * xs.length | 0];
  for(let i=0;i<count;i++){
    const op=pick(['+','-','*']), n=pick([1,2,3,4,5]), offset=pick([0,1,2,3]);
    const value=pick(['.5e+1','1.25','2','3e-1','4.5','0.025']);
    const quote=pick(['"""',"'''"]);
    const gap=pick(['','\n  ','\n    ',' // ) ]\n    ']);
    const text=pick(['ta.sm','fakeVar = 20','plot(','close[1]','] )','// comment']);
    const expression='math.abs('+gap+'close['+offset+'] '+op+' '+value+')';
    const prefix='//@version=6\nindicator("Stress '+i+'")\ns = '+quote+'\n'+text+'\n'+quote+'\n';
    const source=prefix+'x = '+expression+'\nplot(ta.sma(x, '+n+'))';
    const broken=prefix+source.slice(prefix.length).replace('close['+offset+']','close['+offset+')');
    const expected=bars=>bars.map((_,j)=>{
      if(j<offset+n-1)return null;
      let sum=0;
      for(let k=0;k<n;k++){
        const x=bars[j-offset-k].close,y=Number(value);
        sum+=Math.abs(op==='+'?x+y:op==='-'?x-y:x*y);
      }
      return sum/n;
    });
    yield {source,broken,expected,line:source.slice(0,source.indexOf('close[',prefix.length)).split('\n').length};
  }
}
module.exports={cases};
if(require.main===module){
  const P=require('../assets/ms-script'),H=require('../assets/pine-help'),S=require('../assets/cp-pine-syntax');
  const bars=Array.from({length:30},(_,i)=>({time:1704067200+60*i,close:i%17,open:i%17,low:0,high:17,volume:10}));
  const seed=Number(process.env.PINE_SEED||42713), count=Number(process.env.PINE_CASES||1000);
  let edits=0, accepted=0, rejected=0;
  const failures={}, start=performance.now();
  function check(label,source,fn){
    try{fn();}catch(e){
      if(!failures[label]){failures[label]=0;console.error(label,source,e.message.slice(0,180));}
      failures[label]++;
    }
  }
  for(const {source,broken,expected,line} of cases(count,seed)){
    // Arbitrary edits may still be valid. Only controlled script errors are acceptable.
    for(let j=0;j<2;j++){
      const at=(Math.imul(edits+seed,2654435761)>>>0)%source.length;
      const part=['\n','"',"'",'(',']',',','@','/*','//','\\','😀','e+','=>','?','[','\t'][(edits>>>1)%16];
      const draft=j===0?source.slice(0,at):source.slice(0,at)+part+source.slice(at+((edits>>>1)%4));
      edits++;
      check('mutation',draft,()=>{
        assert.equal(S.scan(draft).map(t=>t.value).join(''),draft);
        H.pair(draft,at); H.signature(draft,at); H.suggest(draft,at,false);
        try{P.run('pine',draft,bars,{budget:400000});accepted++;}
        catch(e){if(!e.script)throw e;rejected++;}
      });
    }
    check('calculation',source,()=>{
      const actual=P.run('pine',source,bars).plots[0].v;
      assert.equal(actual.length,bars.length);
      expected(bars).forEach((v,i)=>v===null?assert.equal(actual[i],null):assert.ok(Number.isFinite(actual[i])&&Math.abs(actual[i]-v)<1e-9));
    });
    check('diagnostic',broken,()=>assert.throws(()=>P.run('pine',broken,bars),e=>e.script&&e.line===line&&/Expected "\]"/.test(e.message)));
    check('editor',source,()=>{
      for(const code of [source,broken]){
        const tokens=S.scan(code);
        assert.equal(tokens.map(t=>t.value).join(''),code);
        assert.equal(tokens.filter(t=>t.kind==='invalid').length,code===source?0:2);
      }
      const start=source.indexOf('\n',source.indexOf('s = '))+1,end=source.indexOf('\n',start);
      assert.equal(H.suggest(source,end,true),null);
      for(let i=start;i<end;i++)if('[]()'.includes(source[i]))assert.equal(H.pair(source,i),null);
    });
  }
  console.log({seed,count,edits,accepted,rejected,failures,ms:Math.round(performance.now()-start)});
  if(Object.keys(failures).length)process.exitCode=1;
}
