// Only the V3 workflow on main, with a token GitHub signed, is let in. Offline, with a key made here.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {isMarketJob,AUDIENCE,WORKFLOW,_forget} from '../cloudflare/src/github-identity.mjs';
import {githubIdentity,openLine} from '../council/obsidian-v3-demo-job.mjs';
const pair=()=>crypto.generateKeyPairSync('rsa',{modulusLength:2048}), A=pair(), B=pair(), NOW=1797900000000, b=x=>Buffer.from(JSON.stringify(x)).toString('base64url');
const good={iss:'https://token.actions.githubusercontent.com',aud:AUDIENCE,repository:'vazxanana/macro-dashboard',ref:'refs/heads/main',workflow_ref:WORKFLOW,nbf:NOW/1000-5,exp:NOW/1000+300};
const token=(o={},h={},k=A)=>{const s=b({alg:'RS256',kid:'k1',...h})+'.'+b({...good,...o});return 'Bearer '+s+'.'+crypto.sign('sha256',Buffer.from(s),k.privateKey).toString('base64url');};
let asks=0;const get=async()=>{asks++;return {ok:true,json:async()=>({keys:[{...A.publicKey.export({format:'jwk'}),kid:'k1'}]})};};
const ask=t=>isMarketJob(t,{now:NOW,get});
test('the right workflow is let in, everything else is not',async()=>{
  _forget();assert.equal(await ask(token()),true);assert.equal(await ask(token()),true);assert.equal(asks,1);
  for(const o of [{iss:'https://x'},{aud:'other'},{repository:'someone/macro-dashboard'},{ref:'refs/heads/other'},{ref:'refs/pull/1/merge'},
    {workflow_ref:WORKFLOW.replace('obsidian-v3-demo','council')},{exp:NOW/1000-1},{exp:NOW/1000+90000},{nbf:NOW/1000+600}])assert.equal(await ask(token(o)),false,JSON.stringify(o));
  assert.equal(await ask(token({},{},B)),false);assert.equal(await ask(token({},{alg:'none'})),false);assert.equal(await ask(token({},{alg:'HS256'})),false);
  const [h,,s]=token({ref:'refs/heads/other'}).slice(7).split('.');assert.equal(await ask('Bearer '+h+'.'+b(good)+'.'+s),false);
  for(const x of [null,'','Bearer a.b.c','Bearer '+'a'.repeat(9000)])assert.equal(await ask(x),false);
  const n=asks;await ask(token({},{kid:'k9'}));await ask(token({},{kid:'k9'}));assert.equal(asks,n);
});
test('the job asks GitHub for its identity, and a line without one fails cleanly',async()=>{
  assert.throws(()=>githubIdentity({env:{}}));
  const seen=[],id=githubIdentity({env:{ACTIONS_ID_TOKEN_REQUEST_URL:'https://g/t?a=1',ACTIONS_ID_TOKEN_REQUEST_TOKEN:'p'},get:async(u,o)=>{seen.push(u,o.headers.authorization);return {ok:true,json:async()=>({value:'tok'})};}});
  assert.equal(await id(),'Bearer tok');assert.deepEqual(seen,['https://g/t?a=1&audience='+AUDIENCE,'Bearer p']);
  let made=null;class WS{constructor(u,o){made=o.headers.authorization;queueMicrotask(()=>this.onopen());}send(){queueMicrotask(()=>this.onmessage({data:'{"t":"ready"}'}));}close(){}}
  const l=openLine({url:'wss://x',identity:id,WS});assert.equal((await l.ask({t:'open'},500)).t,'ready');assert.equal(made,'Bearer tok');l.close();
  await assert.rejects(openLine({url:'wss://x',identity:async()=>{throw Error('none');},WS}).ask({t:'open'},500));
});
