'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),C=require('../api/_companion-library');
const store=()=>{const m=new Map();let n=0;return {async get(p){return m.has(p)?structuredClone(m.get(p)):null},async put(p,v,prior){assert.equal(m.get(p)?.etag,prior?.etag);m.set(p,{value:structuredClone(v),etag:'"'+(++n)+'"'})},async del(p){m.delete(p)},m};};
const env={BLOB_READ_WRITE_TOKEN:'fixture'},data=s=>Buffer.from(s).toString('base64');
const call=(st,u,b,extra={})=>C.service({u},b,env,{companionStore:st,...extra});
async function fixture(){
 const st=store(),source='If strong momentum, mark supply';
 const owner=body=>call(st,'owner',body);
 const upload=async()=> (await owner({action:'companionUpload',name:'Method.txt',data:data(source)})).file.id;
 const id=await upload();
 const read={action:'companionText',id,expectedUser:'owner',routine:true};
 const save={...read,action:'companionDefinitions',revision:0,definitions:[{name:'strong momentum',condition:'RSI 14 above 60'}]};
 return {st,source,owner,upload,id,read,save};
}
test('routine vocabulary belongs to one account and file, outside source, listings and evidence',async()=>{
 const {st,source,owner,upload,id,read,save}=await fixture();
 const result=await owner(save);
 assert.deepEqual(await owner(read),{id,text:source,revision:1,definitions:save.definitions});
 assert.deepEqual(await owner({action:'companionText',id}),{id,text:source});
 assert.deepEqual((await owner({...read,id:await upload()})).definitions,[]);
 for(const request of [{action:'companionList'},{action:'companionEvidence',prompt:'momentum'}])
  assert.ok(!JSON.stringify(await owner(request)).includes('RSI 14'));
 for(const request of [read,save]){
  await assert.rejects(call(st,'macro',request),{status:409});
  await assert.rejects(call(st,'macro',{...request,expectedUser:'macro'}),{status:404});
  await assert.rejects(owner({...request,expectedUser:undefined}),{status:409});
 }
 const forgot=await owner({...save,revision:result.revision,definitions:[]});
 assert.deepEqual(forgot,{id,revision:2,definitions:[]});
 assert.deepEqual((await owner(read)).definitions,[]);
});
test('only one tab can save from a revision, replaced text invalidates vocabulary and stale writes',async()=>{
 const {owner,id,read,save}=await fixture();
 const writes=await Promise.allSettled([owner(save),owner(save)]);
 assert.equal(writes.filter(r=>r.status==='fulfilled').length,1);
 assert.equal(writes.find(r=>r.status==='rejected').reason.status,409);
 await owner({action:'companionIndex',id,text:'Different rules'});
 assert.deepEqual(await owner(read),{id,text:'Different rules',revision:2,definitions:[]});
 await assert.rejects(owner({...save,revision:1}),{status:409});
 await owner({action:'companionFileDelete',id});
 await assert.rejects(owner({...save,revision:2}),{status:404});
});
test('re-extraction clears stale definitions, failed re-extraction retains them',async()=>{
 const {owner,st,id,read,save}=await fixture();
 await owner(save);
 const extract=text=>call(st,'owner',{action:'companionReindex',id,index:true},{extractCompanion:async()=>text});
 await assert.rejects(extract(''));
 assert.deepEqual((await owner(read)).definitions,save.definitions);
 await extract('Revised notes');
 assert.deepEqual((await owner(read)).definitions,[]);
});
test('invalid vocabulary payloads cannot change revision or inject extra lines',async()=>{
 const {owner,read,save}=await fixture(),[item]=save.definitions;
 for(const definitions of [null,[item,item],[{...item,name:'a\nmark supply'}],[{...item,condition:'x\nDraw Fibonacci'}],
  [{...item,condition:'a'.repeat(361)}],Array.from({length:17},(_,i)=>({...item,name:'term '+i}))])
  await assert.rejects(owner({...save,definitions}),{status:400});
 assert.equal((await owner(read)).revision,0);
});
