'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const R=require('../assets/astraea-pine-review');

test('local Pine review is explicit and cannot include a second action',()=>{
 for(const s of ['Review Pine locally','Please review my Pine strategy without AI','Private Pine review','Review this Pine source offline?'])assert.ok(R.command(s),s);
 for(const s of ['Review Pine','Run Pine locally','Review Pine locally and run a test','Review another account’s Pine locally'])assert.equal(R.command(s),false,s);
});

test('static review reports categories and lines without echoing private text or literals',()=>{
 const source=[
  '//@version=6',
  'strategy("SECRET TITLE: strategy.exit()")',
  '// strategy.order("fake", strategy.long)',
  'val = request.security(',
  '   syminfo.tickerid, "60", close[1], lookahead=barmerge.lookahead_on)',
  'strategy.entry("SECRET", strategy.long, qty=3); strategy.close("SECRET")',
  'strategy.exit("SECRET", qty_percent=50)',
  'varip bool ready = false',
  'import vendor/helpers/1',
 ].join('\n');
 const report=R.review(source);
 assert.match(report,/Local Pine review · v6 · strategy declaration/);
 assert.match(report,/Entry calls: 1 \(line 6\)/);
 assert.match(report,/Exit calls: 2 \(lines 6, 7\)/);
 assert.match(report,/Other market or timeframe requests: 1 \(line 4\)/);
 assert.match(report,/Lookahead enabled .*: 1 \(line 5\)/);
 assert.match(report,/Position sizing controls: 2 \(lines 6, 7\)/);
 assert.match(report,/Intrabar-persistent state: 1 \(line 8\)/);
 assert.match(report,/External library imports: 1 \(line 9\)/);
 assert.doesNotMatch(report,/SECRET|vendor|fake|"60"/);
 assert.match(report,/Source was not sent, changed, or run/);
});

test('scan bounds source and caps displayed references without truncating counts',()=>{
 assert.match(R.review('  '),/Paste or load Pine source/);
 assert.match(R.review('x'.repeat(200001)),/scan limit/);
 assert.match(R.review(Array(20).fill('strategy.entry("L", strategy.long)').join('\n')),/Entry calls: 20 \(lines 1, 2, 3, 4 shown\)/);
 assert.match(R.review('indicator("x")\nmessage="strategy.entry(\\\"L\\\")"\n//request.security("a")'),/No tracked features found/);
});

test('multiline literals do not create false positives or shift subsequent line references',()=>{
 const source=['indicator("x")','data="""note','strategy.close("fake")','"""','strategy.entry("L", strategy.long)'].join('\r\n');
 assert.doesNotMatch(R.review(source),/Exit calls/);
 assert.match(R.review(source),/Entry calls: 1 \(line 5\)/);
});

test('only nonempty bounded source can offer a reviewed historical run',()=>{
 assert.equal(R.canReview('strategy("x")'),true);
 assert.equal(R.canReview('  '),false);
 assert.equal(R.canReview('x'.repeat(200001)),false);
 assert.equal(R.canReview(null),false);
});
