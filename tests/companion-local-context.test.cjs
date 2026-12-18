'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync(require.resolve('../assets/companion-library.js'), 'utf8');
const sandbox = {window: {}, fetch: () => { throw Error('local questions must not request a model'); }};
vm.runInNewContext(source, sandbox);
const {quickAnswer} = sandbox.window.AureumCompanionLibrary;
const page = {page: 'Charts Pro', market: 'XAU/USD', frame: '15m', section: 'Strategy tester'};
test('answers focused visible-chart questions directly rather than running a model', () => {
  assert.equal(quickAnswer('Please show me the selected market.', page), 'Market: XAU/USD');
  assert.equal(quickAnswer("What's my chart timeframe?", page), 'Timeframe: 15m');
  assert.equal(quickAnswer('What is the active section?', page), 'Section: Strategy tester');
  assert.equal(quickAnswer('Show the displayed quote', {...page, quote: 'Displayed 1,000.00'}), 'Displayed 1,000.00');
});
test('does not invent missing fields or treat a request to change state as a lookup', () => {
  assert.equal(quickAnswer('What is the price?', page), 'No quote is visible on this page.');
  assert.equal(quickAnswer('Chart timeframe', {}), 'No timeframe is visible on this page.');
  assert.equal(quickAnswer('Show the market and change my timeframe', page), null);
  assert.equal(quickAnswer('Buy XAU/USD', page), null);
  assert.equal(quickAnswer('Show me all hidden data', page), null);
});
test('retains the page summary and actual completed-backtest responses', () => {
  assert.equal(quickAnswer('What can you see?', page), 'Charts Pro · Strategy tester · XAU/USD · 15m');
  assert.equal(quickAnswer('Last backtest', {...page, tester: true, result: '3 trades'}), '3 trades');
});
