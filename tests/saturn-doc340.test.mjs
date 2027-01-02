import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const src=readFileSync(new URL('../assets/global-companion.js',import.meta.url),'utf8');
const {parse,select}=new Function(src.slice(src.indexOf(' function historyFocusRequest('),src.indexOf(' function impactQuestion('))+'return {parse:historyFocusRequest,select:historyFocusRows}')();
const rows=['unknown','lost','kept','lost','added','neither','added'].map((status,i)=>({
 time:i,status,after:{status:['kept','added'].includes(status)?'match':status==='unknown'?'unknown':'miss'}
}));
const times=q=>select(rows,parse(q)).map(r=>r.time);
test('spoken and numeric filters choose most recent verified results in time order',()=>{
 assert.deepEqual(times('Show the last two matches'),[4,6]);
 assert.deepEqual(times('Highlight the lost matches'),[1,3]);
 assert.deepEqual(times('Mark all the changes on my chart'),[1,3,4,6]);
 assert.deepEqual(times('Show me the last 3 changed candles'),[3,4,6]);
 assert.deepEqual(times('Show unchanged matches'),[2]);
 assert.deepEqual(times('Show all misses'),[1,3,5]);
 assert.deepEqual(times('Show the last 50 new signals'),[4,6]);
 assert.equal(parse('Clear highlights'),'clear');
});
test('normal checks use their own statuses and never treat unknowns as lost matches',()=>{
 const history=rows.map(r=>r.after);
 assert.equal(select(history,parse('Show changes on chart')),null);
 assert.deepEqual(select(history,parse('Show matches')),history.filter(r=>r.status==='match'));
 assert.deepEqual(select([{status:'unknown'}],parse('Show misses')),[]);
});
test('extra commands and unsupported counts do not qualify for bulk highlighting',()=>{
 for(const q of ['Show 0 matches','Show the last 51 matches','Mark the last five signals and buy','Show all matches then execute','Delete all marks'])assert.equal(parse(q),null);
});
