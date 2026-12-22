import test from 'node:test';
import assert from 'node:assert/strict';
import {group,stats,welch} from '../research/edge/v3-original-match/report.mjs';
const r=(rule,t,direction,market='gold')=>({rule,t,direction,market});
test('groups: another rule, same market, inside the window, never a later signal',()=>{
  const x=r('a',10000,1);
  assert.equal(group(x,[x,r('a',9000,-1)],1),'alone');
  assert.equal(group(x,[r('b',10000,1)],1),'agree');
  assert.equal(group(x,[r('b',9000,1),r('c',9500,-1)],1),'clash');
  assert.equal(group(x,[r('b',10300,-1),r('b',6000,-1),r('b',9000,-1,'nasdaq')],1),'alone');
});
test('stats and the difference of two groups',()=>{assert.equal(stats([1,2,3]).mean,2);assert.ok(welch([1,2,3],[4,5,6])<0);});
