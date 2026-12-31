"""Export historical inputs for the UI parity test. Compare price-only momentum."""
import runpy,sys,gzip,json
from pathlib import Path
import pandas as pd
import numpy as np
folder,output=map(Path,sys.argv[1:3])
f=runpy.run_path(str(Path(__file__).with_name('twin-flow-sweep.py')))
bars=[]
for file in sorted(folder.glob('QQQUSDT-bars*.gz')):
    with gzip.open(file) as fh:bars.extend(json.load(fh))
a=pd.DataFrame(bars).drop_duplicates('time').set_index('time')
a.index=pd.to_datetime(a.index,unit='s',utc=True)
a=a.sort_index().asfreq('min')
b=pd.concat([pd.read_csv(p,usecols=['open_time','volume','taker_buy_volume','close']) for p in sorted(folder.glob('QQQUSDT-flow*.gz'))])
b.index=pd.to_datetime(b.open_time,unit='ms',utc=True)
b=b.reindex(a.index)
sample=[]
for file in [output/'both-trades.csv',output/'earlier/both-early.csv']:
    for r in pd.read_csv(file).itertuples():
        t=pd.Timestamp(r.time)
        ts=int(t.timestamp())
        selected=pd.date_range(end=t,periods=61,freq='min')
        chart=[[ts+(i-60)*60,*v] for i,v in enumerate(a.loc[selected,['high','low','close']].values.tolist())]
        venue=[[1000*(ts+(i-60)*60),0,0,0,c,v,1000*(ts+(i-60)*60)+59999,0,0,q] for i,(c,v,q) in enumerate(b.loc[selected,['close','volume','taker_buy_volume']].values.tolist())]
        sample.append([ts,r.side,chart,venue])
(output/'parity.json').write_text(json.dumps(sample,allow_nan=False))
unit=(a.high-a.low).rolling(30).mean()
trend=a.close.diff(30)/unit/np.sqrt(30)
side=np.sign(trend)
ok=(a.close.rolling(61).count()==61)&(a.index.minute%5==4)&(a.index.hour<20)&(a.index.dayofweek<5)
ok&=(trend.abs()>.6)&(side*a.close.diff()>-.15*unit)
ok&=(b.volume.gt(0).rolling(61).sum()==61)
result=[]
for start,end in [('2026-04','2026-04'),('2026-05','2026-12-24')]:
    last=None
    for t in ok.loc[start:end][lambda x:x].index:
        if last is not None and (t-last).total_seconds()<3600:continue
        last=t
        path=a.loc[t+pd.Timedelta(minutes=2):t+pd.Timedelta(minutes=61)]
        if len(path)!=60 or path.close.isna().any():continue
        entry=path.open.iloc[0]
        risk=12*unit[t];stop=-risk
        for bar in path.itertuples():
            low,high=sorted([(price-entry)*side[t] for price in (bar.low,bar.high)])
            if low<=stop:gain=min(stop,(bar.open-entry)*side[t]);break
            if high>=3*risk:gain=3*risk;break
            if high>=1.5*risk:stop=0
        else:gain=(bar.close-entry)*side[t]
        result.append([t,gain/entry*10000-2.4])
    print(start,len(result),np.mean([x[1] for x in result]))
    pd.DataFrame(result,columns=['time','net_bps']).to_csv(output/('control-'+start+'.csv'),index=False)
    result=[]
