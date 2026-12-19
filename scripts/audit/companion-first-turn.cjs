'use strict';
// Standalone browser regression: fixture account, in-memory private store, and mocked planner.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const {chromium} = require('playwright');
const {service} = require('../../api/_companion-library');
const path = require('node:path');

(async()=>{
  const browser = await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE
    ? {executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE} : {});
  try {
    for (const [label, legacy, expected] of [['atomic first message',false,2], ['older-server fallback',true,3]]) {
      const ctx = await browser.newContext(), page = await ctx.newPage(), requests = [], writes = [], errors = [];
      const store = {
        values:new Map(),
        async get(p) {return this.values.has(p)?structuredClone(this.values.get(p)):null;},
        async put(p,value,prior) {assert.equal(this.values.get(p)?.etag,prior?.etag);writes.push(p);this.values.set(p,{etag:'"'+writes.length+'"',value:structuredClone(value)});},
      };
      const privateExcerpt = 'Fixture-only Kestrel calibration notes <em>plain text</em>.';
      await service({u:'macro'},{action:'companionUpload',name:'fixture-private.md',
        data:Buffer.from(privateExcerpt).toString('base64')},{},{companionStore:store});
      const initialWrites = writes.length;
      page.on('pageerror', e=>errors.push(e.message));
      await page.route('https://pet-fixture.invalid/**', async route=>{
        const url=new URL(route.request().url());
        if (url.pathname==='/pro') return route.fulfill({contentType:'text/html',body:'<!doctype html><title>Companion test</title><body></body>'});
        if (url.pathname!=='/api/tester') return route.abort();
        const b=route.request().postDataJSON();requests.push(b);
        if (b.action==='hyperionPlan') {
          const slow=b.prompt==='Plan a slow workspace change';
          await new Promise(resolve=>setTimeout(resolve,slow?700:80));
          const json=slow?{reply:'Late response',actions:[{type:'page',route:'/tester'}]}:
            {reply:'I found the historical run.',actions:[],librarySources:['fixture-research.md']};
          return route.fulfill({json}).catch(error=>{if(!slow)throw error;});
        }
        const request = {...b};
        if (legacy && request.action==='companionChatNew') delete request.initialMessage;
        try {return route.fulfill({json:await service({u:'macro'},request,{}, {companionStore:store})});}
        catch(e) {return route.fulfill({status:e.status||500,json:{error:e.message}});}
      });
      await page.goto('https://pet-fixture.invalid/pro');
      await page.evaluate(()=>{
        window.MX_ME=Promise.resolve({u:'macro'});
        window.AureumCompanionAvatar={make:()=>'',attach:()=>({start(){},finish(){},outcome(){}})};
        window.AureumPageCompanion={context:()=>({market:'XAU/USD',frame:'15m'})};
      });
      for(const asset of ['companion-library','global-companion']) {
        await page.addScriptTag({content:fs.readFileSync(path.resolve(__dirname,'../../assets',asset+'.js'),'utf8')});
      }
      await page.getByRole('button',{name:'Open Hyperion assistant'}).click();
      const input=page.getByRole('textbox',{name:'Ask Hyperion'});
      await input.fill('Compare the last research output with my scenario');
      await input.press('Enter');
      await page.getByText('I found the historical run.').waitFor();
      await page.waitForFunction(()=>document.querySelector('.ac-vault-title')?.textContent?.startsWith('Compare'));
      for(let i=0;i<60&&store.values.get('companion/macro/index.json')?.value?.chats[0]?.messages.length!==2;i++) await new Promise(r=>setTimeout(r,20));
      const data=store.values.get('companion/macro/index.json').value.chats[0];
      assert.deepEqual(data.messages.map(x=>x.role),['user','assistant']);
      assert.equal(data.messages[1].text,'I found the historical run.');
      assert.equal(await page.getByText('fixture-research.md',{exact:false}).count(),0);
      assert.equal(await page.getByText(privateExcerpt,{exact:true}).count(),0);
      assert.equal(await page.locator('.ac-message[data-role="user"]').count(),1);
      assert.equal(writes.length-initialWrites,expected);
      assert.equal(requests.filter(b=>b.action==='hyperionPlan').length,1);
      assert.equal(JSON.parse(requests.find(b=>b.action==='hyperionPlan').context).recent.length,0);
      assert.deepEqual(errors,[]);
      console.log(label, writes.length-initialWrites,requests.map(b=>b.action).join(' → '));
      await page.getByRole('button',{name:'Library',exact:true}).click();
      await page.getByText('Search document text',{exact:true}).click();
      await page.getByRole('searchbox',{name:'Search indexed document text'}).fill('Kestrel calibration');
      await page.getByRole('button',{name:'Review indexed text',exact:true}).click();
      const excerpts=page.getByLabel('Private Library excerpts');
      await excerpts.getByText(privateExcerpt,{exact:true}).waitFor();
      await excerpts.getByText('fixture-private.md',{exact:true}).waitFor();
      await excerpts.getByText('Indexed excerpt from character 1',{exact:true}).waitFor();
      assert.equal(await excerpts.locator('em').count(),0);
      assert.equal(requests.filter(b=>b.action==='companionEvidence').length,1);
      assert.deepEqual(requests.find(b=>b.action==='companionEvidence'),{action:'companionEvidence',prompt:'Kestrel calibration'});
      assert.equal(requests.filter(b=>b.action==='hyperionPlan').length,1);
      assert.equal(writes.length-initialWrites,expected);
      assert.equal(await page.locator('.ac-message').filter({hasText:privateExcerpt}).count(),0);
      await page.getByRole('button',{name:'Chats',exact:true}).click();
      assert.equal(await excerpts.isVisible(),false);
      assert.deepEqual(errors,[]);
      if(!legacy){
        await page.getByRole('button',{name:'Chat',exact:true}).click();
        await input.fill('Plan a slow workspace change');
        await input.press('Enter');
        await page.getByRole('button',{name:'Stop planning'}).click();
        await page.getByText('Stopped planning. No workspace actions were applied.').waitFor();
        await input.fill('Chart timeframe');
        await input.press('Enter');
        await page.getByText('Timeframe: 15m').waitFor();
        await page.waitForTimeout(750);
        assert.equal(page.url(),'https://pet-fixture.invalid/pro');
        assert.equal(await page.getByText('Late response').count(),0);
        assert.deepEqual(errors,[]);
        console.log('cancelled planner stayed on the current chart and next local answer worked');
      }
      await ctx.close();
    }
  } finally {await browser.close();}
})().catch(err=>{console.error(err);process.exit(1);});
