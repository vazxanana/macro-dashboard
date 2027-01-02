'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {service}=require('../api/_companion-library');
const path=require('node:path');
const fs=require('node:fs');
const vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'../assets/global-companion.js'),'utf8');
const lesson=vm.runInNewContext('('+source.match(/^function libraryLesson\([\s\S]*?^\}/m)[0]+')');
test('chat citations stay bound to one file across identical replacements',async()=>{
 const db=new Map(),store={
  get:async k=>structuredClone(db.get(k)),
  put:async(k,v)=>db.set(k,{value:structuredClone(v),etag:'1'}),
  del:async k=>db.delete(k)
 };
 const call=b=>service({u:'owner'},b,{BLOB_READ_WRITE_TOKEN:'fixture'},{companionStore:store});
 const anchor='A fair value gap is an imbalance between three candles.';
 const data=Buffer.from(anchor+' Wait for the third candle to close for confirmation.').toString('base64');
 const upload=()=>call({action:'companionUpload',name:'Playbook.txt',data});
 const q={action:'companionEvidence',prompt:'fair value gap',expectedUser:'owner'};
 const lookup=async()=> (await call({...q,identifySources:true})).references;
 const first=(await upload()).file;
 assert.equal((await call(q)).references[0].fileId,undefined);
 const refs=await lookup();
 assert.equal(refs[0].fileId,first.id);
 const follow={file:first.name,fileId:first.id,offset:0,anchor,seen:[anchor],intent:'confirm'};
 assert.match(lesson('fvg',refs,follow).excerpt,/third candle/);
 const second=(await upload()).file;
 assert.deepEqual(new Set((await lookup()).map(r=>r.fileId)),new Set([first.id,second.id]));
 await call({action:'companionFileDelete',id:first.id});
 assert.equal((await lookup())[0].fileId,second.id);
 assert.equal(lesson('fvg',await lookup(),follow),null);
});
