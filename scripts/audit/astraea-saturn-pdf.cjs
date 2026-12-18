'use strict';
// Built Astraea + the actual account-scoped service and local Chromium PDF.js parser.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {deflateSync}=require('node:zlib');
const {createHash}=require('node:crypto');
const {chromium}=require('playwright');
const {service}=require('../../api/_companion-library.js');
const html=fs.readFileSync('out/tester.html','utf8');
const sandboxHtml=fs.readFileSync('out/assets/saturn-pdf-sandbox.html','utf8');
const sandboxHash=createHash('sha256').update(sandboxHtml.match(/<script>([\s\S]*?)<\/script>/)[1]).digest('base64');
const origin='https://saturn-pdf.fixture.invalid';
const account={u:'owner'};
const store=new Map();
const companionStore={get:async k=>store.has(k)?{value:structuredClone(store.get(k))}:null,put:async(k,v)=>store.set(k,structuredClone(v)),del:async k=>store.delete(k)};
function synthetic(pages=1,{scan=false,long=false}={}){
 const obj=['','<< /Type /Catalog /Pages 2 0 R >>','',
  '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>'];
 const kids=[];
 const stream=(value,dict='')=>{const b=deflateSync(value);return Buffer.concat([Buffer.from('<< '+dict+' /Length '+b.length+' /Filter /FlateDecode >>\nstream\n'),b,Buffer.from('\nendstream')]);};
 if(scan)obj.push(stream(Buffer.from([0,255,255,0,255,0,0,255,0,0,255,255]),'/Type /XObject /Subtype /Image /ColorSpace /DeviceRGB /Width 2 /Height 2 /BitsPerComponent 8'));
 for(let i=0;i<pages;i++){
  const n=obj.length;kids.push(n+' 0 R');
  obj.push('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 640 880] /Resources << /Font << /F1 3 0 R >> '+(scan?'/XObject << /Im1 4 0 R >>':'')+' >> /Contents '+(n+1)+' 0 R >>');
  const text='LOCALPDF-42017: Silver research uses paper fills only. Synthetic page '+(i+1);
  const rows=long?Array.from({length:220},(_,j)=>'1 0 0 1 32 '+(840-j*3)+' Tm ('+text+' Row '+j+') Tj').join('\n'):'50 800 Td ('+text+') Tj';
  obj.push(stream(scan?'q 210 0 0 210 10 20 cm /Im1 Do Q':'BT /F1 8 Tf '+rows+' ET'));
 }
 obj[2]='<< /Type /Pages /Count '+pages+' /Kids ['+kids.join(' ')+'] >>';
 const chunks=[Buffer.from('%PDF-1.6\n')],offsets=[0];let cursor=chunks[0].length;
 for(let i=1;i<obj.length;i++){
  const text=Buffer.concat([Buffer.from(i+' 0 obj\n'),Buffer.from(obj[i]),Buffer.from('\nendobj\n')]);
  offsets.push(cursor);cursor+=text.length;chunks.push(text);
 }
 chunks.push(Buffer.from('xref\n0 '+obj.length+'\n0000000000 65535 f \n'+offsets.slice(1).map(n=>String(n).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size '+obj.length+' /Root 1 0 R >>\nstartxref\n'+cursor+'\n%%EOF\n'));
 return Buffer.concat(chunks);
}
(async()=>{
 const {scriptPolicy}=await import('../../cloudflare/build-page-scripts.mjs');
 const {SATURN_PDF_CSP}=await import('../../cloudflare/src/saturn-pdf-policy.mjs');
 assert.match(SATURN_PDF_CSP,new RegExp("script-src 'sha256-"+sandboxHash.replace(/[+]/g,'\\+')+"'"));
 assert.ok(sandboxHtml.includes("'sha256-"+sandboxHash+"'")&&SATURN_PDF_CSP.includes("connect-src 'none'"));
 const text=synthetic(2),scan=synthetic(1,{scan:true}),many=synthetic(51),long=synthetic(18,{long:true});
 for(const [name,data] of [['Synthetic strategy.pdf',text],['Synthetic scan.pdf',scan],['Synthetic over-limit.pdf',many]])
  await service(account,{action:'companionUpload',name,data:data.toString('base64'),index:false},{},{companionStore});
 const browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE||process.env.CHROMIUM_PATH||undefined});
 try{
  for(const [width,height] of [[1366,860],[390,860]]){
   // Playwright's 'block' injects a navigator.serviceWorker shim into every frame,
   // which throws in the intentionally opaque PDF sandbox. Disable fixture PWA
   // registration at the asset boundary instead; keep all page errors fatal.
   const page=await browser.newPage({viewport:{width,height},reducedMotion:'reduce',serviceWorkers:'allow'}),calls=[],remote=[],errors=[];
   let identity='owner';
   page.setDefaultTimeout(11000);page.on('pageerror',e=>errors.push(e.message));
   await page.route('**/*',async r=>{
    const u=new URL(r.request().url()),p=u.pathname;
    if(u.origin!==origin){remote.push(u.origin);return r.abort();}
    if(p==='/assets/pwa.js')return r.fulfill({body:'/* PWA is outside this fixture. */',contentType:'text/javascript'});
    if(p==='/sw.js')return r.fulfill({status:404});
    if(p==='/tester')return r.fulfill({body:html,contentType:'text/html',headers:{'Content-Security-Policy':scriptPolicy('tester.html',html)}});
    if(p==='/assets/saturn-pdf-sandbox.html')return r.fulfill({body:sandboxHtml,contentType:'text/html',headers:{'Content-Security-Policy':SATURN_PDF_CSP}});
    if(p==='/api/me')return r.fulfill({json:{account:{u:identity}}});
    if(p==='/api/tester'){
     const a=JSON.parse(r.request().postData()||'{}');
     calls.push([identity,a]);
     if(/^companion/.test(a.action||'')){
      assert.ok(['companionList','companionFileRead','companionIndex','companionEvidence'].includes(a.action));
      const j=await service({u:identity},a,{}, {companionStore,extractCompanion:()=>{throw Error('No external extraction permitted');}});
      return r.fulfill({json:j});
     }
     return r.fulfill({json:{strategies:[],pine:[],actions:[],revision:0,history:[]}});
    }
    if(/^\/assets\/[\w./-]+$/.test(p)&&fs.existsSync('out'+p))return r.fulfill({path:'out'+p});
    return r.fulfill({status:204});
   });
   await page.goto(origin+'/tester');
   await page.getByRole('tab',{name:'Saturn Library'}).click();
   const panel=page.locator('#saturnLibraryWorkspace');
   const part=name=>panel.locator('.ac-vault-file').filter({has:page.getByText(name,{exact:true})});
   const extract=name=>part(name).getByRole('button',{name:'Extract PDF text locally'}).click();
   const box=panel.getByRole('textbox',{name:'Extracted PDF text'});
   await extract('Synthetic strategy.pdf');await box.waitFor();
   assert.match(await box.inputValue(),/LOCALPDF-42017.*Synthetic page 1.*Synthetic page 2/s);
   assert.equal(calls.filter(([,a])=>a.action==='companionIndex').length,0,'preview never saves');
   assert.equal(await box.evaluate(e=>document.activeElement===e),true);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   if(width===1366&&process.env.PDF_PREVIEW)await page.screenshot({path:process.env.PDF_PREVIEW});
   await panel.getByRole('button',{name:'Discard preview'}).click();
   assert.equal(await box.isHidden(),true);
   assert.equal(calls.filter(([,a])=>a.action==='companionIndex').length,0);
   await extract('Synthetic strategy.pdf');
   await panel.getByRole('button',{name:'Save to search index'}).click();
   await panel.getByText('Saved local PDF text to this document’s private search index.').waitFor();
   assert.equal(calls.filter(([,a])=>a.action==='companionIndex').length,1);
   await part('Synthetic strategy.pdf').getByRole('button',{name:'Preview indexed text'}).click();
   await panel.getByText(/LOCALPDF-42017/).waitFor();
   await extract('Synthetic scan.pdf');await panel.getByText(/contains no extractable text/).waitFor();
   assert.equal(await box.isHidden(),true);
   await extract('Synthetic over-limit.pdf');await panel.getByText(/exceeds the 50-page local limit/).waitFor();
   const manyChars=await page.evaluate(bytes=>window.AureumSaturnPDF.extract(Uint8Array.from(bytes).buffer),Array.from(long));
   assert.equal(manyChars.state,'ready');assert.equal(manyChars.truncated,true);assert.ok(manyChars.text.length<=160000);
   const lockedBytes=Buffer.from(fs.readFileSync('tests/fixtures/saturn-synthetic-locked-pdf.b64','utf8'),'base64');
   const locked=await page.evaluate(bytes=>window.AureumSaturnPDF.extract(Uint8Array.from(bytes).buffer),Array.from(lockedBytes));
   assert.equal(locked.state,'password');
   const maxBytes=await page.evaluate(()=>window.AureumSaturnPDF.extract(new ArrayBuffer(4194305)));
   assert.equal(maxBytes.state,'size');
   const ownFile=calls.find(([,a])=>a.action==='companionIndex')[1].id;
   await assert.rejects(service({u:'macro'},{action:'companionFileRead',id:ownFile},{},{companionStore}),e=>e.status===404);
   assert.equal((await service({u:'macro'},{action:'companionEvidence',prompt:'LOCALPDF-42017'},{},{companionStore})).references.length,0);
   identity='macro';await page.goto(origin+'/tester?macro=1#saturn-library');await page.locator('#app').waitFor();
   assert.equal(await panel.isHidden(),true);
   assert.equal(calls.filter(([u,a])=>u==='macro'&&a.action==='companionList').length,0);
   assert.deepEqual(page.context().serviceWorkers(),[]);
   assert.deepEqual(remote,[]);assert.deepEqual(errors,[]);
   console.log(width+'px: isolated PDF text preview, consent, account privacy, no OCR, page/byte/text bounds and no remote requests passed.');
   await page.close();
  }
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
