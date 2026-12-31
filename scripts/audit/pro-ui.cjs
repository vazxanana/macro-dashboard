'use strict';
// X Charts since 28 Dec 2026: on a desktop the less used buttons live in the "Chart" and "···" menus, and the indicators' names fold
// under one chip. The audits reach them as a person does: the button when it is on the screen, else its row in the menu.
const ROWS = { shot: ['#cp-b-more', 'Tools & data'], pine: ['#cp-b-more', 'Pine Editor'], mk: ['#cp-b-more', 'Markup'], type: ['.fd-action[data-fd="view"]', 'Chart type & volume'], sync: ['.fd-action[data-fd="view"]', 'Saved layouts & sync'] };
async function press(p, k) {
  const b = p.locator('#cp-b-' + k).first(); await p.locator('#cp-b-more').first().waitFor({ state: 'attached' });
  const float = await p.locator('#cp-app[data-float]').count();
  if (!float || await b.isVisible()) return b.click();
  const [menu, name] = ROWS[k]; await p.locator(menu).click(); await p.locator('#cp-pop [data-float-row]', { hasText: name }).click();
}
// the indicators' names of every chart, unfolded
// (a panel that closes gives the focus back a moment later, which folds the list again: hence the second look)
async function studies(p) {
  for (let i = 0; i < 4; i++) {
    for (const s of await p.locator('.cp-studies > summary').all()) if (await s.isVisible() && !(await s.evaluate((n) => n.parentElement.open))) await s.click();
    await p.waitForTimeout(120); if (!(await p.locator('.cp-studies:not([open]) > summary').filter({ visible: true }).count())) return;
  }
}
async function named(p, sel) { await p.locator(sel).first().waitFor({ state: 'attached', timeout: 12000 }); await studies(p); await p.locator(sel).first().waitFor(); }
// how many charts: the switch of old, else the tiles of the "Chart" menu
async function charts(p, n) {
  const b = p.locator(`#cp-lay [data-n="${n}"]`); if (await b.isVisible()) return b.click();
  await p.locator('.fd-action[data-fd="view"]').click(); await p.locator('#cp-pop [data-float-row]', { hasText: n === 1 ? /^Single$/ : new RegExp('^' + n + ' charts$') }).click();
}
// a tab of the side panel, opened first when it is closed
async function side(p, t) { const b = p.locator(`#cp-side [data-t="${t}"]`); await b.waitFor({ state: 'attached' }); if (!(await b.isVisible())) await p.locator('#cp-b-wl').click(); await b.click(); }
// a timeframe from the full list: the one on the chart of old, else "All intervals" in the toolbar's menu
async function frame(p, tf) {
  const b = p.locator('.cp-tf').first(); if (await b.isVisible()) await b.click();
  else { await p.locator('#cp-b-tf').click(); await p.locator('#cp-pop [data-float-row]', { hasText: 'All intervals' }).click(); }
  await p.locator(`#cp-pop [data-tf="${tf}"]`).first().click();
}
// the page's own count of open tabs is no write of the reader's
const pulse = (path) => path === '/api/suite-ops';
module.exports = { press, studies, named, charts, side, frame, pulse };
