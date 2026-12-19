'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {barWindow,barNumber,barTime}=require('../assets/ms-draw.js');

test('only existing chronological candle opens get one-based numbers, with timezone reversed exactly',()=>{
 const utc=[1741305600,1741305615,1741564800], tz=3600;
 const read=barWindow(utc.map(time=>({time:time+tz})),tz);
 assert.deepEqual(read,utc);
 assert.equal(barTime(read,'1'),utc[0]);assert.equal(barTime(read,'3'),utc[2]);
 assert.equal(barNumber(read,utc[1]),2);assert.equal(barNumber(read,utc[1]+1),null);
 for(const invalid of ['','0','4','-1','1.5','1e0','Infinity','9007199254740993']) assert.equal(barTime(read,invalid),null);
 for(const rows of [[{time:9},{time:8}],[{time:8},{time:8}],[{time:1.5}],[],null])assert.deepEqual(barWindow(rows),[]);
});
