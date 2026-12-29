'use strict';
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const host = 'http://127.0.0.1:' + (process.env.PORT || 8766);
const owner = { u: 'owner', name: 'Owner', role: 'owner' };

(async () => {
  const browser = await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE } : {});
  try {
    for (const [path, account, currentPage, links] of [
      ['markets.html', null, 'Markets', ['Desk', 'Charts', 'Markets']],
      ['backtest.html', null, 'ChronosTrade', ['Desk', 'Charts', 'Markets', 'Macro', 'ChronosTrade']],
      ['edge-lab.html', owner, null, ['Desk', 'Charts', 'Markets', 'Macro', 'ChronosTrade', 'Astraea', 'Studio', 'Journal']],
      ['macro-desk.html', owner, 'Macro', ['Desk', 'Charts', 'Markets', 'Macro', 'ChronosTrade', 'Astraea', 'Studio', 'Journal']],
      ['tester.html', owner, 'Astraea', ['Desk', 'Charts', 'Markets', 'Macro', 'ChronosTrade', 'Astraea', 'Studio', 'Journal']],
      ['live.html', null, null, []],
      ['live.html', owner, 'Journal', ['Desk', 'Charts', 'Markets', 'Macro', 'ChronosTrade', 'Astraea', 'Studio', 'Journal']],
      ['edge-lab.html', { u: 'public', role: 'public', perms: { macro: false } }, null, ['Desk', 'Charts', 'Markets', 'ChronosTrade']],
    ]) {
      const p = await browser.newPage({ viewport: { width: 390, height: 900 }, serviceWorkers: 'block' });
      p.setDefaultTimeout(7500);
      await p.route('**/*', async r => {
        const u = new URL(r.request().url());
        if (u.origin !== host) return r.abort();
        if (u.pathname === '/api/me') return r.fulfill({ json: { account } });
        if (u.pathname === '/api/profile') return r.fulfill({ json: { name: account?.name } });
        if (u.pathname.startsWith('/api/') || u.pathname.startsWith('/md/')) return r.fulfill({ json: {} });
        return r.continue();
      });
      await p.goto(host + '/' + path, { waitUntil: 'domcontentloaded' });
      await p.locator('html[data-signed="' + (account ? 'in' : 'out') + '"]').waitFor({ state: 'attached' });
      const b = p.locator('header.top .mx-sections-toggle');
      const n = p.locator('header.top .mx-sections');
      await b.waitFor({ state: 'attached' });
      assert.equal(await b.isVisible(), !!links.length);
      assert.equal(await n.isVisible(), false);
      if (links.length) {
        assert.equal(await b.getAttribute('aria-expanded'), 'false');
        await b.focus();
        await p.keyboard.press('Enter');
        assert.equal(await b.getAttribute('aria-expanded'), 'true');
        await n.waitFor();
        assert.deepEqual((await n.locator('a:visible').allTextContents()).map(s => s.trim()), links);
        if (currentPage) assert.equal((await n.locator('[aria-current="page"]:visible').innerText()).trim(), currentPage);
        const box = await n.boundingBox();
        assert.ok(box && box.x >= 0 && box.x + box.width <= 391);
        assert.ok((await n.locator('a:visible').first().boundingBox()).height >= 44);
        await p.keyboard.press('Tab');
        assert.equal(await p.locator(':focus').innerText(), links[0]);
        await p.keyboard.press('Escape');
        assert.equal(await b.getAttribute('aria-expanded'), 'false');
        assert.equal(await b.evaluate(el => el === document.activeElement), true);
        await b.click();
        await p.mouse.click(5, 68);
        assert.equal(await b.getAttribute('aria-expanded'), 'false');

        await b.click();
        await p.setViewportSize({ width: 1366, height: 900 });
        await b.waitFor({ state: 'hidden' });
        await n.waitFor();
        // Responsive CSS can settle before the resize listener resets the
        // disclosure. Do not assert the listener's state on that first frame.
        await p.waitForFunction(()=>document.querySelector('header.top .mx-sections-toggle')?.getAttribute('aria-expanded')==='false');
        assert.equal(await b.getAttribute('aria-expanded'), 'false');
        // on a computer Macro is folded under Markets, and the row under the header names it
        if (currentPage) assert.equal((await n.locator('a:is([aria-current="page"], .mx-context-parent-current):visible').first().innerText()).trim(), currentPage === 'Macro' ? 'Markets' : currentPage);
        if (currentPage === 'Macro') assert.equal((await p.locator('.mx-context-nav a[aria-current="page"]:visible').innerText()).trim(), 'Macro desk');
        await p.setViewportSize({ width: 390, height: 900 });
        await b.waitFor();
        assert.equal(await n.isVisible(), false);
      }
      console.log('PASS', path, account?.role || 'guest', links.length ? 'compact/desktop and keyboard' : 'authorization gate');
      await p.close();
    }
  } finally { await browser.close(); }
})().catch(err => { console.error(err); process.exitCode = 1; });
