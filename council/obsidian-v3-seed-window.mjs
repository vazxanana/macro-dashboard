// Which archived candles the V3 start-up needs, for any date. The model warms up from 1 December two years back
// (v3-causal-book.mjs). The current part ends at a UTC midnight three days ago, so it is settled history and still
// overlaps the recent candles the start-up checks it against.
const DAY=86400, at=(y,m=0)=>Date.UTC(y,m,1)/1000;
export function archiveWindows(nowMs){
  if(!Number.isSafeInteger(nowMs)||nowMs<=0)throw Error('clock required');
  const y=new Date(nowMs).getUTCFullYear(), end=Math.floor(nowMs/1000/DAY)*DAY-3*DAY;
  return [{year:y-1,start:at(y-2,11),end:at(y)},{year:y,start:at(y-1,11),end}];
}
