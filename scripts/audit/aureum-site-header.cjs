'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright');
const pages={'/':'index.html','/market-structure.html':'market-structure.html','/pro':'charts-pro.html','/markets':'markets.html','/macro-desk':'macro-desk.html','/live':'live.html','/tester':'tester.html','/edge-lab':'edge-lab.html','/backtest':'backtest.html'};
const origin='https://aureum-header.fixture.invalid';
(async()=>{
 const {scriptPolicy}=await import('../../cloudflare/build-page-scripts.mjs');
 const {renderSiteHeaders}=await import('../aureum-site-header.mjs');
 renderSiteHeaders(path.resolve('out'));
 const before=Object.values(pages).map(f=>fs.readFileSync('out/'+f,'utf8'));
 renderSiteHeaders(path.resolve('out'));
 assert.deepEqual(Object.values(pages).map(f=>fs.readFileSync('out/'+f,'utf8')),before,'a repeat render must not change the build');
 const browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE});
 try{
  for(const [width,height,theme] of [[1440,900,'dark'],[390,690,'light'],[320,600,'dark']]){
   const page=await browser.newPage({viewport:{width,height},colorScheme:theme,hasTouch:width<500,serviceWorkers:'block'});
   await page.route('**/*',async r=>{
    const u=new URL(r.request().url()),x=u.pathname;
    if(u.origin!==origin)return r.abort();
    if(pages[x]){
     const file=pages[x],body=fs.readFileSync('out/'+file,'utf8');
     return r.fulfill({body,contentType:'text/html',headers:{'Content-Security-Policy':scriptPolicy(file,body)}});
    }
    if(x==='/api/me')return r.fulfill({json:{ok:true,owner:true,account:{u:'owner',role:'owner',name:'Fixture'}}});
    if(x.startsWith('/api/')||x.startsWith('/md/'))return r.fulfill({json:{ok:true,bars:[],data:[]}});
    if(/^\/(assets|fonts)\/[\w./-]+$/.test(x)&&fs.existsSync('out'+x))return r.fulfill({path:'out'+x});
    return r.fulfill({status:204});
   });
   for(const [route,file] of Object.entries(pages)){
    await page.goto(origin+route,{waitUntil:'domcontentloaded'});
    const h=page.locator('.aureum-site-header');
    await h.waitFor({state:'visible',timeout:8000}).catch(async e=>{console.error('Header not visible',route,page.url(),(await page.content()).slice(0,500));throw e;});
    assert.equal(await h.count(),1,file);
    assert.deepEqual(await h.locator('nav a').allTextContents(),['Desk','Charts','Markets']);
    await h.locator('img').evaluate(async img=>{await img.decode();if(!img.naturalWidth)throw Error('Broken Aureum mark')});
    const b=await h.boundingBox();
    assert.ok(b&&b.x>=0&&b.width+b.x<=width+1&&b.height>=44,file+': masthead fits');
    for(const a of await h.locator('a').all()){
     const box=await a.boundingBox();
     assert.ok(box&&box.x>=0&&box.width+box.x<=width+1,file+': header link clipped');
    }
    if(route==='/pro'){
     const toolbar=page.getByRole('toolbar',{name:'Charts'});
     await toolbar.waitFor({state:'visible'});
     assert.equal(await toolbar.locator('#cp-b-sym').count(),1);
     assert.equal(await toolbar.locator('#cp-b-tf').count(),1);
     const t=await toolbar.boundingBox(); assert.ok(t.y>=b.y+b.height-1,'chart controls below the masthead');
     const app=await page.locator('#cp-app').boundingBox();assert.ok(app.y+app.height<=height+1,'chart workspace still fits');
    }
    if(route==='/live')assert.equal(await page.locator('#refresh').count(),1,'account refresh preserved');
   }
   console.log(width+'px '+theme+': identical header, working mark and retained controls on '+Object.keys(pages).length+' routes');
   await page.close();
  }
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
