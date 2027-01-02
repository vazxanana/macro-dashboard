'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {service,selectEvidence}=require('../api/_companion-library');
async function setup(){
 const db=new Map();
 const store={
  get:async path=>structuredClone(db.get(path)),
  put:async(path,value)=>db.set(path,{value:structuredClone(value),etag:'1'})
 };
 const call=(b,u='owner')=>service({u},b,{BLOB_READ_WRITE_TOKEN:'fixture'},{companionStore:store});
 const {file}=await call({action:'companionUpload',name:'Rules.pdf',data:Buffer.from('%PDF-1.7\n%%EOF').toString('base64'),index:false});
 const id=file.id,text='Timeframe: H4\n\nDraw Fibonacci',pageStarts=[[0,1],[15,12]];
 const index={action:'companionIndex',id,text,pageStarts};
 await call(index);
 return {call,index,read:{action:'companionText',id}};
}
test('PDF page numbers survive skipped pages and are account scoped',async()=>{
 const {call,index,read}=await setup();
 assert.deepEqual((await call(read)).pageStarts,index.pageStarts);
 assert.deepEqual((await call({...read,routine:true,expectedUser:'owner'})).pageStarts,index.pageStarts);
 const q={action:'companionEvidence',prompt:'Fibonacci'};
 assert.deepEqual((await call(q)).references[0].pageStarts,index.pageStarts);
 assert.deepEqual((await call(q,'fred')).references,[]);
 await assert.rejects(call(read,'fred'));
 assert.equal((await call({action:'companionList'})).files[0].pageStarts,undefined);
});
test('invalid page markers cannot overwrite an existing index',async()=>{
 const {call,index,read}=await setup();
 for(const pageStarts of [[],null,[[1,1]],[[0,0]],[[0,1],[15,1]],[[0,1],[15,51]],[[0,2],[15,1]],[[0,1],[16,2]],[[0,1],[150,2]],[[0,'1']]]){
  await assert.rejects(call({...index,pageStarts}));
 }
 assert.deepEqual((await call(read)).pageStarts,index.pageStarts);
 await call({...index,pageStarts:undefined,text:'New personal notes'});
 assert.deepEqual(await call(read),{id:index.id,text:'New personal notes'});
});
test('a late evidence excerpt excludes earlier pages',()=>{
 const prefix='Introduction. '.repeat(300);
 const text=prefix+'\n\n'+'Detail. '.repeat(240)+'Fibonacci';
 const refs=selectEvidence([{name:'Long.pdf',text,pageStarts:[[0,1],[prefix.length+2,19]]}],'Fibonacci');
 assert.ok(refs.length);
 for(const r of refs)assert.deepEqual(r.pageStarts,[[prefix.length+2,19]]);
});
