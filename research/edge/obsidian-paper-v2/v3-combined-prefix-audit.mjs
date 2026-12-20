import assert from 'node:assert/strict';

// Compare archived opportunities with finals erased beyond each event cutoff.
// Candidate discovery and causal feature construction are separate from allocation.
export function auditPrefixes(selected, picks, simulate) {
  let cutoffs=0,hiddenOpenRows=0,compared=0;
  const key=x=>x.record.id;
  for(const group of selected){
    if(!group.length)continue;
    const year=new Date(group[0].t*1000).getUTCFullYear();
    const target=picks.filter(x=>new Date(x.t*1000).getUTCFullYear()===year);
    const clocks=[...new Set(group.flatMap(x=>[x.t,x.end].filter(Number.isFinite)))].sort((a,b)=>a-b);
    for(const at of clocks){
      const visible=group.filter(x=>x.t<=at);
      const hidden=visible.filter(x=>x.end>at).map(x=>[x,x.end,x.net]);
      let result;
      try{
        // Use original object identities so the independently computed feature lookup is unchanged.
        for(const [x] of hidden){x.end=null;x.net=null;}
        result=simulate([visible])[0].map(key);
      }finally{
        for(const [x,end,net] of hidden){x.end=end;x.net=net;}
      }
      assert.deepEqual(result,target.filter(x=>x.t<=at).map(key),'As-of admission mismatch at '+new Date(at*1000).toISOString());
      cutoffs++;hiddenOpenRows+=hidden.length;compared+=result.length;
    }
  }
  return {cutoffs,hiddenOpenRows,compared,releaseRecords:picks.length};
}
