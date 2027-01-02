'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),C=require('../api/_companion-library');
const store=()=>{const m=new Map();let n=0;return {async get(p){return m.has(p)?structuredClone(m.get(p)):null},async put(p,v,prior){assert.equal(m.get(p)?.etag,prior?.etag);m.set(p,{value:structuredClone(v),etag:'"'+(++n)+'"'})},async del(p){m.delete(p)},m};};
const env={BLOB_READ_WRITE_TOKEN:'fixture'},data=s=>Buffer.from(s).toString('base64');
const call=(st,u,b,extra={})=>C.service({u},b,env,{companionStore:st,...extra});
const docx='UEsDBBQAAAAIAAEEIl6sbhJanQAAANwAAAATAAAAW0NvbnRlbnRfVHlwZXNdLnhtbF2PMQ7CMAxFr1JlRdSIgQG1XdiBgQtYqdtGxHaUGCi3RwWpA/PXe0+/ub0TlWrmKKV1k1k6AhQ/EWOpNZHMHAfNjFZqzSMk9HccCfa73QG8ipHY1haH65rLk3IOPVVXzHZGptbBS3MPvfoHk1g9c3TV6Yct5dZhSjF4tKACT+n/mlsdhuBp5RdbyuqplCAjx3pdGINsFj10DXxPdR9QSwMEFAAAAAgAAQQiXt2T/Vd6AAAAoAAAABEAAAB3b3JkL2RvY3VtZW50LnhtbEXOQQrDIBAF0KuEHCATuuhCUlel9zBqE8GZkRmLye2L6aKb9+HDh780E9h/MFIdDsykpj3GvdZiANTvEZ1OXCIdmN8s6KpOLBs0llCEfVRNtGGG2zzfAV2i0S7NrBzOnqUjnWqf4trwSiuT8z4t0LuuXJbL3w7+n+wXUEsBAhQAFAAAAAgAAQQiXqxuElqdAAAA3AAAABMAAAAAAAAAAAAAAIABAAAAAFtDb250ZW50X1R5cGVzXS54bWxQSwECFAAUAAAACAABBCJe3ZP9V3oAAACgAAAAEQAAAAAAAAAAAAAAgAHOAAAAd29yZC9kb2N1bWVudC54bWxQSwUGAAAAAAIAAgCAAAAAdwEAAAAA';
const upload={action:'companionUpload',name:'Strategy.docx',data:docx,index:false,wordText:'Draw Fibonacci'};
test('DOCX search text and original bytes stay private and separate',async()=>{
 const st=store();
 const {file}=await call(st,'owner',upload);
 assert.equal(file.indexed,true);
 assert.equal(file.type,'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
 const read={action:'companionText',id:file.id,expectedUser:'owner'};
 assert.equal((await call(st,'owner',read)).text,upload.wordText);
 assert.equal((await call(st,'owner',{action:'companionFileRead',id:file.id})).data,docx);
 assert.equal((await call(st,'owner',{action:'companionEvidence',prompt:'Fibonacci'})).references[0].file,upload.name);
 await assert.rejects(call(st,'fred',read));
 await assert.rejects(call(st,'fred',{...read,expectedUser:'fred'}));
 assert.equal((await call(st,'fred',{action:'companionEvidence',prompt:'Fibonacci'})).references.length,0);
});
test('Word uploads cannot silently drop or truncate the search text',async()=>{
 const st=store();
 for(const wordText of ['',null,'   ','x'.repeat(160001)])await assert.rejects(call(st,'owner',{...upload,wordText}));
 for(const raw of ['not Word','PK missing body','PK\\x03\\x04[Content_Types].xml word/document.xml word/vbaProject.bin'])
  await assert.rejects(call(st,'owner',{...upload,data:data(raw)}));
 assert.equal(st.m.size,0);
});
test('other document types do not use Word text supplied by the client',async()=>{
 const st=store();
 const {file}=await call(st,'owner',{...upload,name:'other.txt',data:data('Actual text')});
 assert.equal((await call(st,'owner',{action:'companionText',id:file.id})).text,'Actual text');
});
