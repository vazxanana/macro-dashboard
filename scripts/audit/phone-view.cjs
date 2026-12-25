// The charts open on a phone in the full view since 24 Dec 2026 (charts-pro-full-view.cjs checks that). The other phone audits check the phone
// view, which a visitor chooses in More: `require('./phone-view.cjs')(chromium)` makes that choice in every window they open.
module.exports = (chromium) => { const go = chromium.launch.bind(chromium);
  chromium.launch = async (...a) => { const b = await go(...a), open = b.newContext.bind(b);
    b.newContext = async (...o) => { const c = await open(...o); await c.addInitScript(() => { try { localStorage.setItem('cp-phone', '1'); } catch (e) {} }); return c; }; return b; }; };
