'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {reviewQueue}=require('../assets/bt-review-queue');
test('queue is stable oldest completed trade first, not current Journal sort order',()=>{
 const rows=[{id:3,closedAt:80},{id:1,closedAt:20},{id:2,closedAt:20},{id:4,closedAt:10,reviewed:true},{id:5,closedAt:15,mistakes:['Late entry']}];
 const q=reviewQueue(rows,[]);
 assert.equal(q.total,5);assert.equal(q.pending,3);assert.equal(q.next,rows[1]);
 assert.equal(reviewQueue(rows.reverse(),[]).next.id,1);
});
test('partial closes count once and remain out of the queue until the whole position closes',()=>{
 const first={id:7,closedAt:5,reviewed:true,mistakes:['Late entry']},last={id:7,closedAt:30}, other={id:2,closedAt:20};
 assert.equal(reviewQueue([first,last,other],[{id:7}]).total,1);
 assert.equal(reviewQueue([first,last,other],[]).next,other);
 const q=reviewQueue([first,last],[]);
 assert.equal(q.total,1);assert.equal(q.pending,1);assert.equal(q.next,first);
 assert.equal(reviewQueue([first,{...last,reviewed:true}],[]).next,null);
});
