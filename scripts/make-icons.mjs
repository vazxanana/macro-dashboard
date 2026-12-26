// Regenerate the Polaris exports with Playwright from the approved SVG masters.
import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
import {createRequire} from 'node:module'
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_PACKAGE||'playwright')
const root=path.dirname(path.dirname(fileURLToPath(import.meta.url)))
const read=f=>fs.readFileSync(path.join(root,f)).toString('base64')
const svg=name=>'data:image/svg+xml;base64,'+read('assets/polaris/'+name+'.svg')
const browser=await chromium.launch()
try{
 const page=await browser.newPage()
 async function render(file,width,height,content){
  const dest=path.join(root,file)
  fs.mkdirSync(path.dirname(dest),{recursive:true})
  await page.setViewportSize({width,height})
  await page.setContent('<style>*{margin:0}img{width:100%;display:block}</style>'+content)
  await page.evaluate(()=>Promise.all([document.fonts.ready,...Array.from(document.images,i=>i.decode())]))
  await page.screenshot({path:dest,omitBackground:true})
 }
 for(const [name,dir] of [['aureum','icons'],['x-charts','icons/charts']]){
  for(const [size,key,file] of [[512,'app','icon-512'],[192,'app','icon-192'],[512,'square','maskable-512'],[192,'square','maskable-192'],[180,'square','apple-touch-icon'],[96,'mono','badge-96'],[32,'small','favicon-32'],[16,'small','favicon-16']]){
   await render(dir+'/'+file+'.png',size,size,'<img src="'+svg(name+'-'+key)+'">')
   if(!file.startsWith('favicon') && !(name==='x-charts' && key==='mono')){
    fs.copyFileSync(path.join(root,dir,file+'.png'),path.join(root,dir,'polaris-v1-'+file+'.png'))
   }
  }
 }
 for(const size of [192,512])fs.copyFileSync(path.join(root,'icons/maskable-'+size+'.png'),path.join(root,'icon-'+size+'.png'))
 for(const [file,key] of [['aureum-logo','light'],['aureum-logo-silver','gold']])await render('icons/'+file+'.png',1024,1024,'<img src="'+svg('aureum-'+key)+'">')
 for(const dark of [true,false]){
  const style='@font-face{font-family:Inter;src:url(data:font/woff2;base64,'+read('out/welcome/inter.woff2')+')}body{height:100vh;display:flex;align-items:center;justify-content:center;gap:18px;font:615 '+(dark?93:58)+'px Inter;letter-spacing:-.063em;white-space:nowrap;background:'+(dark?'#101116':'transparent')+';color:'+(dark?'#fff9ee':'#171920')+'}img{width:'+(dark?170:94)+'px}'
  await render('icons/'+(dark?'og-card':'email-logo')+'.png',dark?1200:585,dark?630:96,'<style>'+style+'</style><img src="'+svg('aureum-'+(dark?'gold':'light'))+'">Aureum Desk')
 }
}finally{await browser.close()}
