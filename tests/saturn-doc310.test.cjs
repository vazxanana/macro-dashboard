'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {service,parseFile}=require('../api/_companion-library');
// Only the server-side file envelope is exercised here. The desktop parser
// independently validates ZIP records and reads selected worksheet XML.
const data=Buffer.from('PK\x03\x04[Content_Types].xml xl/workbook.xml xl/_rels/workbook.xml.rels').toString('base64');
const upload={action:'companionUpload',name:'Methods.xlsx',data,index:true,wordText:'Unreviewed content'};
test('only selected Excel text is indexed and its source sheet stays private',async()=>{
 const db=new Map();
 const companionStore={get:async key=>structuredClone(db.get(key)),put:async(key,value)=>db.set(key,{value:structuredClone(value),etag:'1'})};
 let conversions=0;
 const call=(b,u='owner')=>service({u},b,{BLOB_READ_WRITE_TOKEN:'fixture'},{companionStore,extractCompanion:()=>{conversions++;}});
 const {file}=await call(upload);
 assert.equal(file.indexed,false);
 assert.equal(conversions,0);
 const index={action:'companionIndex',id:file.id,text:'Setup\tCondition\tIndicators\nBullish\tclose above 1\tEMA 20',worksheet:'Setup A',expectedUser:'owner'};
 await assert.rejects(call({...index,expectedUser:'fred'}));
 await assert.rejects(call({...index,worksheet:'x'.repeat(32)}));
 await assert.rejects(call({...index,text:'x'.repeat(160001)}));
 await assert.rejects(call({action:'companionReindex',index:true,id:file.id}));
 assert.equal(conversions,0);
 const result=await call(index);
 assert.equal(result.file.worksheet,index.worksheet);
 const query={action:'companionEvidence',prompt:'EMA'};
 assert.equal((await call(query)).references[0].worksheet,index.worksheet);
 assert.equal((await call(query,'fred')).references.length,0);
 const read={action:'companionText',id:file.id,expectedUser:'owner',routine:true};
 const first=await call(read);
 assert.equal(first.text,index.text);
 await call({...index,worksheet:'Setup B'});
 assert.equal((await call(read)).revision,first.revision+1);
 await call({...index,worksheet:undefined,text:'New notes'});
 assert.equal((await call(read)).worksheet,undefined);
 assert.equal((await call({action:'companionFileRead',id:file.id})).data,data);
});
test('macro-enabled or renamed files do not become workbooks',()=>{
 assert.throws(()=>parseFile({...upload,name:'Methods.xlsm'}));
 assert.throws(()=>parseFile({...upload,data:Buffer.from('ordinary text').toString('base64')}));
 assert.throws(()=>parseFile({...upload,data:Buffer.concat([Buffer.from(data,'base64'),Buffer.from('vbaProject.bin')]).toString('base64')}));
});
