"""Prepare local minute windows for an independent JS replay. Do not publish raw feeds."""
from pathlib import Path
import sys,csv,gzip,json
from datetime import datetime,timezone
folder,out=map(Path,sys.argv[1:3])
summary=[]
for k in ('XAU','XAG','QQQ'):
    with (out/(k+'-screen.csv')).open() as f:
        picks=list(csv.DictReader(f))
    picks.sort(key=lambda r:min(float(r[p+'_trim3']) for p in ('jan_aug','sep_oct','nov_dec')),reverse=True)
    for rank,r in enumerate(picks):
        r['selected']=int(rank==0)
        summary.append(r)
    if not picks:continue
    prices={}
    for f in sorted(folder.glob(k+'USDT-bars-*.gz')):
        with gzip.open(f) as g:
            for r in json.load(g):
                prices.setdefault(r['time'],[r[c] for c in ('open','high','low','close')])
    flow={}
    for f in sorted(folder.glob(k+'USDT-flow-*.gz')):
        with gzip.open(f,'rt') as g:
            for r in csv.DictReader(g):
                v=float(r['volume']); buy=float(r['taker_buy_volume'])
                if 0<=buy<=v and v>0:flow[int(r['open_time'])//1000]=[float(r['close']),v,buy]
    with gzip.open(out/(k+'-windows.jsonl.gz'),'wt',compresslevel=1) as g:
        for row in picks:
            minute=int(row['utc_min'])
            for t in sorted(prices):
                if t%86400!=(minute-1)*60 or datetime.fromtimestamp(t,timezone.utc).weekday()>4:continue
                window=range(t-7200,t+1,60)
                if not all(i in flow and i in prices for i in window):continue
                data=[t,minute,int(row['hold']),[flow[i] for i in window],[prices.get(i) for i in range(t-7200,t+60*(int(row['hold'])+3),60)]]
                g.write(json.dumps(data,separators=(',',':'))+'\n')
    print(k,len(prices),len(flow),flush=True)
    del prices,flow
with (out/'summary.csv').open('w',newline='') as f:
    write=csv.DictWriter(f,fieldnames=list(summary[0]))
    write.writeheader();write.writerows(summary)
