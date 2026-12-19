'use strict';
// Run with Playwright available and optionally CHROMIUM_PATH set for system Chromium.
const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium } = require('playwright');
const root = path.join(__dirname, '..');

(async () => {
  const browser = await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
  try {
    for (const width of [1440,390]) {
      const page = await browser.newPage({viewport:{width,height:800}});
      await page.route('https://fib.test/', route => route.fulfill({contentType:'text/html',body:'<!doctype html><style>.ms-dset{position:fixed;inset:0 auto auto 0}#chart{width:100%;height:220px}canvas{pointer-events:none}</style><div id="chart"></div>'}));
      await page.goto('https://fib.test/');
      await page.addStyleTag({path:path.join(root,'assets/mx-header-refinement.css')});
      await page.addStyleTag({path:path.join(root,'assets/charts-pro.css')});
      await page.addScriptTag({path:path.join(root,'assets/backtest-engine.js')});
      await page.addScriptTag({path:path.join(root,'assets/ms-draw.js')});
      await page.evaluate(() => {
        localStorage.setItem('ms-dr-test',JSON.stringify([{type:'f',t1:60,t2:180,p1:100,p2:50,fib:[{r:.5,on:true}]}]));
        window.fibPaint = [];
        const p=CanvasRenderingContext2D.prototype, stroke=p.stroke, fillText=p.fillText;
        p.stroke=function(){window.fibPaint.push(['line',this.lineWidth,this.getLineDash()]);return stroke.call(this);};
        p.fillText=function(t,x,y,...args){window.fibPaint.push(['text',t,x,y,this.font,this.measureText(t).width]);return fillText.call(this,t,x,y,...args);};
        const el=document.querySelector('#chart'), ts={width:()=>el.clientWidth,height:()=>0,logicalToCoordinate:i=>50+i*100};
        window.msCharts.add({el,TZ:0,chart:{timeScale:()=>ts},series:{priceToCoordinate:y=>y},visible:()=>true,market:()=>'test',bars:()=>[60,120,180].map(time=>({time})),sec:()=>60,dec:()=>2,fmt:v=>v.toFixed(2)});
        window.msDrawSettings('test',0);
      });
      const d = page.getByRole('dialog',{name:'Drawing settings'});
      await d.getByText('Level details',{exact:true}).click();
      const label = d.getByRole('textbox',{name:'Level label',exact:true});
      await label.fill('T"<x>');
      await label.press('Tab');
      await d.getByLabel('Level width').selectOption('4');
      await d.getByLabel('Level style').selectOption('dot');
      await d.locator('[data-fib-view=align]').selectOption('center');
      const font = d.getByLabel('Label size');
      await font.fill('17');
      await font.press('Tab');
      await d.getByRole('button',{name:'OK',exact:true}).click();
      const state = await page.evaluate(() => ({
        draw:JSON.parse(localStorage.getItem('ms-dr-test'))[0],
        defaults:JSON.parse(localStorage.getItem('ms-dr-sty')).f,
        lastLabel:window.fibPaint.filter(p=>p[0]==='text').at(-1),
        dotted:window.fibPaint.some(p=>p[0]==='line'&&p[1]===4&&p[2].join(',')==='1,3'),
        htmlUnchecked:!!document.querySelector('#ms-dset x'),
        panelWidth:document.querySelector('#ms-dset').getBoundingClientRect().width
      }));
      for (const d of [state.draw,state.defaults]) {
        assert.equal(d.fib.length,24);
        assert.deepEqual(d.fib.find(level=>level.r===.5),{r:.5,on:true,label:'T"<x>',width:4,style:'dot'});
        assert.equal(d.fibFont,17);assert.equal(d.fibAlign,'center');
      }
      assert.equal(state.lastLabel[1],'T"<x> (75.00)');
      assert.equal(state.lastLabel[4],'600 17px Inter, system-ui, sans-serif');
      // Compare against the browser's real font metrics at the instant of painting;
      // keep this sample short enough that centering cannot enter the clamp path.
      assert.ok(state.lastLabel[5]>0 && state.lastLabel[5]<192, 'Short fixture label must fit the 192 px span');
      assert.ok(Math.abs(state.lastLabel[2]+state.lastLabel[5]/2-150)<.2, JSON.stringify(state.lastLabel));
      assert.equal(state.dotted,true);
      assert.ok(state.panelWidth<=width-16);
      await page.evaluate(() => window.msDrawSettings('test',0));
      await d.getByText('Level details',{exact:true}).click();
      await d.locator('[data-fib-detail]').selectOption({label:'0.5'});
      assert.equal(await label.inputValue(),'T"<x>');
      assert.equal(state.htmlUnchecked,false);
      await label.fill('Wide '.repeat(11));
      await label.press('Tab');
      const longLabel = await page.evaluate(() => window.fibPaint.filter(p=>p[0]==='text').at(-1));
      assert.ok(longLabel[5]>192, 'Long fixture label must exceed the 192 px span');
      assert.ok(Math.abs(longLabel[2]-54)<.2, JSON.stringify(longLabel));
      await d.getByText('Template',{exact:true}).click();
      await d.getByRole('button',{name:'Apply defaults',exact:true}).click();
      await d.getByRole('button',{name:'OK',exact:true}).click();
      const reset = await page.evaluate(() => JSON.parse(localStorage.getItem('ms-dr-test'))[0]);
      assert.equal(reset.fib,undefined);assert.equal(reset.fibAlign,undefined);assert.equal(reset.fibFont,undefined);
      await page.close();
      console.log(`Fibonacci editor, canvas and persistence verified at ${width}px`);
    }
  } finally { await browser.close(); }
})().catch(err=>{console.error(err);process.exitCode=1;});
