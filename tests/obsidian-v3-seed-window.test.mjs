import test from 'node:test';
import assert from 'node:assert/strict';
import {archiveWindows} from '../council/obsidian-v3-seed-window.mjs';
const utc=(...a)=>Date.UTC(...a)/1000;
test('the start-up window follows the calendar, across the new year too',()=>{
  assert.deepEqual(archiveWindows(Date.UTC(2026,11,22,1,10)),[
    {year:2025,start:utc(2024,11,1),end:utc(2026,0,1)},{year:2026,start:utc(2025,11,1),end:utc(2026,11,19)}]);
  assert.deepEqual(archiveWindows(Date.UTC(2027,0,1,0,5)),[
    {year:2026,start:utc(2025,11,1),end:utc(2027,0,1)},{year:2027,start:utc(2026,11,1),end:utc(2026,11,29)}]);
  assert.throws(()=>archiveWindows(NaN));
});
