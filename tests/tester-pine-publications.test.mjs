import {test} from 'node:test';
import assert from 'node:assert/strict';
import tester from '../api/tester.js';
const env={SESSION_SECRET:'fixture-secret-not-used-in-production'};
const update={action:'pinePublish',name:'Break of structure',visibility:'unlisted',
 source:'//@version=6\nstrategy("Test")\nplot(close)\n// <script> opaque source only </script>\n'};
const pin={strategies:[{id:'private-strategy',spec:{test:'owner-private'}}],pine:[{id:'private-script',spec:{source:'PRIVATE'}}]};
function fixture(){
 const db=new Map([['owner',pin]]), reads=[];
 const store={get:async u=>{reads.push(u);return db.get(u);},put:async(u,v)=>db.set(u,v)};
 const post=(body,u,origin='https://aureumdesk.co.uk',method='POST')=>request(body,u,origin,method);
 async function request(body,u,origin,method){
  const res={headers:{},setHeader(k,v){this.headers[k]=v;},status(n){this.code=n;return this;},json(body){this.body=body;return this;}};
  await tester.handle({method,headers:{origin,host:'aureumdesk.co.uk'},body},res,{env,store,deps:{},account:u?{u}:null});
  return res;
 }
 return {db,reads,post};
}
test('unlisted publication exposes only the exact approved snapshot and no account data',async()=>{
 const {db,post}=fixture();
 const created=await post(update,'owner');assert.equal(created.code,201);
 const {publication}=created.body,{token}=publication;
 assert.match(token,/^o\.[\w-]{24}\.[\w-]{22}$/);
 assert.equal(publication.kind,'strategy');assert.equal(publication.source,undefined);
 assert.equal(publication.visibility,'unlisted');
 assert.deepEqual(db.get('owner').pine,pin.pine);assert.deepEqual(db.get('owner').strategies,pin.strategies);
 const result=await post({action:'pinePublicationRead',token});
 assert.equal(result.code,200);assert.equal(result.headers['Cache-Control'],'private, no-store');
 assert.match(result.headers['X-Robots-Tag'],/noindex/);
 assert.deepEqual(result.body,{publication:{...publication,source:update.source}});
 assert.equal((await post({action:'pinePublications'})).code,401);
 assert.deepEqual((await post({action:'pinePublications'},'macro')).body,{publications:[]});
 assert.deepEqual((await post({action:'pinePublications'},'owner')).body,{publications:[publication]});
 assert.equal((await post({},'owner',undefined,'GET')).body.pinePublications,undefined);
 const duplicate=await post(update,'owner');assert.equal(duplicate.code,200);assert.equal(duplicate.body.publication.token,token);
 const changed=await post({...update,source:update.source+'plot(open)\n'},'owner');assert.notEqual(changed.body.publication.token,token);
 assert.equal((await post({action:'pinePublicationRead',token})).body.publication.source,update.source);
 assert.equal((await post({action:'pineUnpublish',token},'macro')).code,404);
 assert.equal((await post({action:'pineUnpublish',token},'owner')).code,200);
 assert.equal((await post({action:'pinePublicationRead',token})).code,404);
 assert.equal((await post({action:'pinePublicationRead',token:changed.body.publication.token})).code,200);
});
test('bad links are rejected without a storage read; publication consent and account boundary hold',async()=>{
 const {reads,post}=fixture();
 const made=await post(update,'owner');
 assert.equal(made.code,201);reads.length=0;
 const token=made.body.publication.token;
 for(const t of ['o.__proto__.x',token.replace(/^o/,'f'),token.slice(0,-1)+(token.endsWith('a')?'b':'a'),'o.'+'x'.repeat(24)+'.'+'x'.repeat(22)]){
  assert.equal((await post({action:'pinePublicationRead',token:t})).code,404);
 }
 assert.deepEqual(reads,[]);
 assert.equal((await post(update)).code,401);
 assert.equal((await post(update,'other')).code,404);
 assert.equal((await post(update,'owner','https://other.invalid')).code,403);
 assert.equal((await post({...update,visibility:'public'},'owner')).code,400);
 assert.equal((await post({...update,source:'plot(close)'},'owner')).code,400);
 assert.equal((await post({...update,source:update.source+'indicator("Two")'},'owner')).code,400);
 assert.equal((await post({...update,source:'x'.repeat(20001)},'owner')).code,400);
 assert.equal((await post({action:'pinePublicationRead',token},null,'https://other.invalid')).code,403);
 assert.equal((await post({action:'pinePublicationRead',token},null,undefined,'GET')).code,401);
});
test('simultaneous edits keep the bounded publication list; the blocked write changes nothing',async()=>{
 const {post}=fixture();
 const results=await Promise.all(Array.from({length:12},(_,i)=>post({...update,name:'Publication '+i},'owner')));
 assert.equal(results.filter(x=>x.code===201).length,10);
 assert.equal(results.filter(x=>x.code===409).length,2);
 assert.equal((await post({action:'pinePublications'},'owner')).body.publications.length,10);
});

test('worker-style adapter delivers a revoked link as 404 without echoing unlisted source',async()=>{
 const {run}=await import('../cloudflare/src/adapter.mjs'),{db,post}=fixture();
 const {publication:{token}}=(await post(update,'owner')).body;
 const url=new URL('https://aureumdesk.co.uk/api/tester');
 const store={get:async u=>db.get(u)};
 const get=()=>run((req,res)=>tester.handle(req,res,{env,store,account:null}),new Request(url,{
  method:'POST',headers:{'content-type':'application/json',origin:url.origin,host:url.host},body:JSON.stringify({action:'pinePublicationRead',token})
 }),url);
 const before=await get();assert.equal(before.status,200);assert.equal((await before.json()).publication.source,update.source);
 await post({action:'pineUnpublish',token},'owner');
 const after=await get();assert.equal(after.status,404);assert.doesNotMatch(await after.text(),/strategy\("Test"\)/);
});

test('secret rotation invalidates links and permits deliberate publishing again',async()=>{
 const {db,post}=fixture();
 const old=(await post(update,'owner')).body.publication.token;
 const rotated={...env,SESSION_SECRET:'replacement-fixture-secret'},store={get:async u=>db.get(u),put:async(u,v)=>db.set(u,v)};
 const send=async(body,account)=>{
  const res={setHeader(){},status(n){this.code=n;return this;},json(r){this.body=r;return this;}};
  await tester.handle({method:'POST',headers:{origin:'https://aureumdesk.co.uk',host:'aureumdesk.co.uk'},body},res,{env:rotated,store,account});
  return res;
 };
 assert.equal((await send({action:'pinePublicationRead',token:old},null)).code,404);
 const next=await send(update,{u:'owner'});assert.equal(next.code,201);assert.notEqual(next.body.publication.token,old);
 assert.equal((await send({action:'pinePublications'},{u:'owner'})).body.publications.length,1);
});
