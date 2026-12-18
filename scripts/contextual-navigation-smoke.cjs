'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs');
(async()=>{
 const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 try{
 const page=await browser.newPage({viewport:{width:1600,height:900}});
 await page.route('https://nav.test/**',r=>r.fulfill({status:200,contentType:'text/html',body:'<!doctype html><html data-view="home"><head><style>[hidden]{display:none!important}html[data-deny~="obsidian"] [data-hz="obsidian"]{display:none!important}</style></head><body><header class="top"><nav class="hdr-sw hz-on"><a data-hz="home" href="/#home">Home</a><a data-hz="obsidian" href="/#obsidian">Obsidian</a><a data-hz="desks" href="/#ict">Desks</a><a class="hdr-mk" href="/markets">Markets</a><a href="/macro-desk">Macro</a></nav></header><section id="v-obsidian" hidden>Obsidian page</section><section id="v-ict" hidden>Desk page</section><main id="main">Markets page</main></body></html>'}));
 async function load(path){await page.goto('https://nav.test'+path);await page.addStyleTag({content:fs.readFileSync('out/assets/mx-header-refinement.css','utf8')});await page.addScriptTag({content:fs.readFileSync('out/assets/mx-header-refinement.js','utf8')});await page.waitForFunction(()=>document.querySelector('[data-hz="desks"]').classList.contains('mx-context-child'));}
 await load('/');
 assert.equal(await page.locator('header .mx-group-toggle, .mx-header-pop').count(),0);
 assert.equal(await page.locator('header [data-hz="desks"]').isVisible(),false);
 assert.equal(await page.locator('header a[href="/macro-desk"]').isVisible(),false);
 assert.equal(await page.locator('#mx-obsidian-context').isVisible(),false);
 await page.evaluate(()=>{document.documentElement.dataset.view='obsidian';document.getElementById('v-obsidian').hidden=false;});
 await page.locator('#mx-obsidian-context').waitFor({state:'visible'});
 assert.equal(await page.locator('#mx-obsidian-context a').count(),2);
 assert.equal(await page.locator('#mx-obsidian-context a[aria-current="page"]').innerText(),'Obsidian');
 await page.evaluate(()=>{document.documentElement.dataset.view='ict';document.getElementById('v-obsidian').hidden=true;document.getElementById('v-ict').hidden=false;});
 await page.locator('#mx-desks-context').waitFor({state:'visible'});
 assert.equal(await page.locator('#mx-desks-context a[aria-current="page"]').innerText(),'Desks');
 await page.evaluate(()=>{document.documentElement.dataset.deny='obsidian';});
 await page.locator('header [data-hz="desks"]').waitFor({state:'visible'});
 assert.equal(await page.locator('#mx-desks-context').isVisible(),false);
 await page.evaluate(()=>{delete document.documentElement.dataset.deny;});
 await page.setViewportSize({width:900,height:800});
 await page.locator('header [data-hz="desks"]').waitFor({state:'visible'});
 await page.setViewportSize({width:1600,height:900});
 await load('/markets');
 await page.locator('#mx-markets-context').waitFor({state:'visible'});
 assert.equal(await page.locator('#mx-markets-context a[aria-current="page"]').innerText(),'Markets');
 assert.equal(await page.locator('#mx-markets-context a').last().getAttribute('href'),'https://nav.test/macro-desk');
 await page.evaluate(()=>{document.querySelector('header a[href="/macro-desk"]').hidden=true;});
 await page.locator('#mx-markets-context').waitFor({state:'hidden'});
 console.log('Contextual navigation, permissions and responsive fallback passed');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
