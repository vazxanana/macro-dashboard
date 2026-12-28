"""Exploratory exit sensitivity on reused dates, never an independent validation."""
from pathlib import Path
import sys,runpy,json,gzip
import pandas as pd
import numpy as np
from itertools import product
lib=runpy.run_path(str(Path(__file__).with_name('twin-flow-sweep.py')))
cache,out=map(Path,sys.argv[1:3])
early='--earlier' in sys.argv
start,end=('2026-01','2026-04') if early else ('2026-05','2026-12-24')
out.mkdir(exist_ok=True,parents=True)
periods=lib['PHASES']
columns=['open','high','low','close']
def prices(k):
    records=[]
    for f in sorted(cache.glob(k+'USDT-bars-*.gz')):
        with gzip.open(f) as h:records.extend(json.load(h))
    bars=pd.DataFrame(records).drop_duplicates('time').set_index('time')
    bars.index=pd.to_datetime(bars.index,unit='s',utc=True)
    return bars.sort_index().loc[start:end].asfreq('min')

def replay(a,idx,d,delay,width,target,be):
    start=idx+2+delay
    path=ohlc[start[:,None]+np.arange(60)]
    entry=path[:,0,0]
    scale=10000/entry
    unit=ranges[idx]*scale
    risk=unit*width
    move=(path-entry[:,None,None])*(scale*d)[:,None,None]
    low=move[:,:,1:3].min(axis=2)
    high=move[:,:,1:3].max(axis=2)
    stop=-risk[:,None]*np.ones_like(low)
    # Only move the stop on the following bar. Gaps through stops fill at open.
    if be:
        armed=np.maximum.accumulate(high,axis=1)[:,:-1]>=be*risk[:,None]
        stop[:,1:]=np.where(armed,0,stop[:,1:])
    stop_hit=low<=stop
    tgt_hit=high>=target*risk[:,None]
    hit=stop_hit|tgt_hit
    first=hit.argmax(axis=1)
    row=np.arange(len(idx))
    fill=np.where(stop_hit[row,first],np.minimum(move[row,first,0],stop[row,first]),target*risk)
    return np.where(hit.any(axis=1),fill,move[:,-1,3])

all_results=[]
for key in ('XAU','QQQ'):
    flags,t,phase,minute,_=lib['load'](cache,key,start,end)
    a=prices(key)
    ohlc=a[columns].to_numpy()
    ranges=(a.high-a.low).rolling(30).mean().to_numpy()
    cost=lib['COST'][key]
    if key=='XAU':
        x=flags['aggression_1_normal']
        signals={'gold-fade':np.where(x==-flags['exhaustion_1_normal'],-x,0),
                 'gold-strong':np.where(x==-flags['exhaustion_1_strong'],-x,0)}
    else:
        x=flags['absorption_1_normal']
        signals={name:np.where(x==flags[name+'_30_normal'],x,0) for name in ('burst','continuation')}
        signals['either']=np.where(signals['burst']!=0,signals['burst'],signals['continuation'])
        signals['both']=np.where(signals['burst']==signals['continuation'],signals['burst'],0)
    for name,signal in signals.items():
        selected=[]
        for i in np.flatnonzero(signal):
            if not selected or minute[i]>=minute[selected[-1]]+60:selected.append(i)
        ts=t[selected]
        idx=a.index.get_indexer(ts)
        side=signal[selected]
        if name=='gold-fade':gold=(ts,side)
        if name=='gold-strong' and ts.equals(gold[0]) and np.array_equal(side,gold[1]):
            print('Identical gold events confirmed');continue
        valid=(a.close.rolling(63).count().shift(-62).to_numpy()[idx]==63)
        print(name,len(idx),'missing',sum(~valid),flush=True)
        idx=idx[valid];side=side[valid];ts=ts[valid];period=phase[selected][valid]
        base=(a.close.to_numpy()[idx+61]/a.open.to_numpy()[idx+2]-1)*side*10000
        pd.DataFrame({'time':ts,'side':side,'net_bps':base-cost,'period':np.array(periods)[period]}).to_csv(out/(name+'-trades.csv'),index=False)
        if early:
            # Lock May-August exit pick per setup before measuring older data.
            settings={'gold-fade':(8,6,0),'burst':(12,8,1.5),'continuation':(12,2,1),'either':(12,2,0),'both':(12,3,1.5)}
            w,tg,be=settings[name]
            net=replay(a,idx,side,0,w,tg,be)-cost
            chart=np.sign(a.close.diff(30).to_numpy()[idx])
            control=replay(a,idx,chart,0,w,tg,be)-cost
            frame=pd.DataFrame({'time':ts,'side':side,'net':net,'control':control,'double':net-cost})
            frame.to_csv(out/(name+'-early.csv'),index=False)
            print(name,'net/control/stress/trim',np.round([net.mean(),control.mean(),net.mean()-cost,np.sort(net)[:-3].mean()],3),flush=True)
            continue
        for width,target,be in product([1,2,3,5,8,12],[1,1.5,2,3,4,5,6,8],[0,.5,1,1.5,2]):
            if be>=target:continue
            gross,lag=[replay(a,idx,side,j,width,target,be) for j in (0,1)]
            record=dict(symbol=key,setup=name,width=width,target=target,be=be)
            for j,p in enumerate(periods):
                take=period==j
                r=gross[take]-cost
                if len(r)==0:continue
                for stat,value in dict(n=len(r),avg=r.mean(),stress=r.mean()-cost,delayed=lag[take].mean()-cost,
                      trimmed=np.sort(r)[:-3].mean() if len(r)>3 else np.nan,win=(r>0).mean(),fixed=base[take].mean()-cost).items():
                    record[p+'_'+stat]=value
            all_results.append(record)
if early:sys.exit(0)
df=pd.DataFrame(all_results)
df['train_score']=df[['train_stress','train_delayed','train_trimmed']].min(axis=1)
df['all_positive']=df[[p+'_avg' for p in periods]].gt(0).all(axis=1)
df['stable']=df.all_positive&df[[p+'_'+m for p in ['train','check','test'] for m in ['stress','trimmed','delayed']]].gt(0).all(axis=1)
df.to_csv(out/'exit-study.csv',index=False,float_format='%.6f')
print('tested',len(df),'all positive',sum(df.all_positive),'stable',sum(df.stable))
print(df.sort_values('train_score',ascending=False).drop_duplicates('setup')[['setup','width','target','be','train_avg','check_avg','test_avg','fresh_avg','reused_avg']].round(2).to_string(index=False))
